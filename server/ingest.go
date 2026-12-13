package main

import (
	"compress/gzip"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

const dimensions = `tool,account,family,model,effort,effort_raw,service_tier`
const measures = `calls,input_uncached,cache_write_5m,cache_write_1h,cache_read,output,reasoning,updated_at`
const usageColumns = `
    tool TEXT NOT NULL, account TEXT NOT NULL, family TEXT NOT NULL, model TEXT NOT NULL,
    effort TEXT NOT NULL DEFAULT 'unset', effort_raw TEXT NOT NULL DEFAULT '',
    service_tier TEXT NOT NULL DEFAULT 'standard',
    calls INTEGER NOT NULL DEFAULT 0, input_uncached INTEGER NOT NULL DEFAULT 0,
    cache_write_5m INTEGER NOT NULL DEFAULT 0, cache_write_1h INTEGER NOT NULL DEFAULT 0,
    cache_read INTEGER NOT NULL DEFAULT 0, output INTEGER NOT NULL DEFAULT 0,
    reasoning INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,`

const dailySchema = `CREATE TABLE IF NOT EXISTS daily_usage (
    machine TEXT NOT NULL, date TEXT NOT NULL, sids_json TEXT NOT NULL DEFAULT '[]',
    ` + usageColumns + ` PRIMARY KEY(machine,date,` + dimensions + `));`

func migrate(db *sql.DB) error {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	_, err = tx.Exec(dailySchema + `
    CREATE TABLE IF NOT EXISTS machines (
        id TEXT PRIMARY KEY,label TEXT NOT NULL,icon TEXT NOT NULL DEFAULT 'linux',
        status TEXT NOT NULL DEFAULT 'ok',records_count INTEGER NOT NULL DEFAULT 0,last_seen_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usage_events (
        machine TEXT NOT NULL, ts INTEGER NOT NULL, sid TEXT NOT NULL,
        ` + usageColumns + ` PRIMARY KEY(machine,ts,` + dimensions + `,sid)
    );
    CREATE TABLE IF NOT EXISTS sessions (
        machine TEXT NOT NULL, sid TEXT NOT NULL, tool TEXT NOT NULL, title TEXT NOT NULL,
        cwd TEXT NOT NULL, parent_sid TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL,
        PRIMARY KEY(machine,sid)
    );`)
	if err != nil {
		return err
	}
	// ALTER alone cannot add the tier to v1's primary key. Copy by name, never by column order.
	var tierPK, hasParent int
	err = tx.QueryRow(`SELECT COALESCE((SELECT pk FROM pragma_table_info('daily_usage') WHERE name='service_tier'),-1),
        EXISTS(SELECT 1 FROM pragma_table_info('sessions') WHERE name='parent_sid')`).Scan(&tierPK, &hasParent)
	if err != nil {
		return err
	}
	if tierPK <= 0 {
		tier := "'standard'"
		if tierPK == 0 {
			tier = "COALESCE(NULLIF(service_tier,''),'standard')"
		}
		_, err = tx.Exec(`ALTER TABLE daily_usage RENAME TO daily_usage_v1;` + dailySchema +
			`INSERT INTO daily_usage(machine,date,sids_json,` + dimensions + `,` + measures + `)
             SELECT machine,date,sids_json,tool,account,family,model,effort,effort_raw,` + tier + `,` + measures + `
             FROM daily_usage_v1;
             DROP TABLE daily_usage_v1;`)
		if err != nil {
			return err
		}
	}
	if hasParent == 0 {
		if _, err = tx.Exec("ALTER TABLE sessions ADD COLUMN parent_sid TEXT NOT NULL DEFAULT ''"); err != nil {
			return err
		}
	}
	_, err = tx.Exec(`
    CREATE INDEX IF NOT EXISTS idx_daily_usage_date ON daily_usage(date);
    CREATE INDEX IF NOT EXISTS idx_usage_events_ts ON usage_events(ts);
    CREATE INDEX IF NOT EXISTS idx_usage_events_sid ON usage_events(sid,machine,ts);
    CREATE INDEX IF NOT EXISTS idx_sessions_parent ON sessions(parent_sid,machine);
    `)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func fail(w http.ResponseWriter, status int, err error) {
	msg := err.Error()
	if status >= 500 {
		log.Print(err)
		msg = "internal error"
	}
	writeJSON(w, status, map[string]string{"error": msg})
}

const maxTimestamp = 253402300799

func (p *IngestPayload) validate() error {
	p.Machine = strings.TrimSpace(p.Machine)
	if p.Machine == "" || len(p.Machine) > 255 || strings.ContainsAny(p.Machine, "\r\n\x00") ||
		p.SchemaVersion < 0 || p.SchemaVersion > 2 {
		return errors.New("invalid machine or schema version")
	}
	for _, date := range []string{p.MinDate, p.MaxDate} {
		if date != "" {
			if _, err := time.Parse(time.DateOnly, date); err != nil {
				return errors.New("invalid date")
			}
		}
	}
	if (p.MaxDate != "" && (p.MinDate == "" || p.MaxDate < p.MinDate)) ||
		p.MinTs < 0 || p.MinTs > maxTimestamp || p.MaxTs > maxTimestamp ||
		(p.MaxTs != 0 && (p.MinTs == 0 || p.MaxTs < p.MinTs)) {
		return errors.New("invalid replacement window")
	}
	for kind, group := range [][]IngestRecord{p.Records, p.Events} {
		for i := range group {
			r := &group[i]
			if kind == 0 {
				if _, err := time.Parse(time.DateOnly, r.Date); err != nil || r.Date < p.MinDate || (p.MaxDate != "" && r.Date > p.MaxDate) {
					return errors.New("invalid record date")
				}
			} else if r.Ts <= 0 || r.Ts > maxTimestamp || r.Ts < p.MinTs || (p.MaxTs > 0 && r.Ts > p.MaxTs) || r.Sid == "" || len(r.Sid) > 1024 {
				return errors.New("invalid event time or sid")
			}
			if r.Account == "" {
				r.Account = "default"
			}
			if r.Effort == "" {
				r.Effort = "unset"
			}
			r.ServiceTier = normalizeServiceTier(r.ServiceTier)
			if r.ServiceTier == "" || r.Tool == "" || r.Model == "" || len(r.Tool)+len(r.Model)+len(r.Account)+len(r.Family)+len(r.Effort)+len(r.EffortRaw) > 4096 {
				return errors.New("invalid usage dimensions")
			}
			for _, value := range []int64{r.Calls, r.InputUncached, r.CacheWrite5m, r.CacheWrite1h, r.CacheRead, r.Output, r.Reasoning} {
				if value < 0 || value > 1<<50 {
					return errors.New("invalid usage counter")
				}
			}
		}
	}
	for _, v := range p.Sessions {
		if v.Sid == "" || len(v.Sid) > 1024 || len(v.ParentSid) > 1024 || len(v.Title) > 4096 || len(v.Cwd) > 16384 {
			return errors.New("invalid session")
		}
	}
	return nil
}

func (s *Server) handleIngest(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		fail(w, 405, errors.New("method not allowed"))
		return
	}
	if !s.checkBearer(r) {
		fail(w, 401, errors.New("unauthorized"))
		return
	}
	var reader io.Reader = http.MaxBytesReader(w, r.Body, 32<<20)
	switch strings.ToLower(strings.TrimSpace(r.Header.Get("Content-Encoding"))) {
	case "gzip":
		gz, err := gzip.NewReader(reader)
		if err != nil {
			fail(w, 400, errors.New("invalid gzip stream"))
			return
		}
		defer gz.Close()
		reader = gz
	case "", "identity":
	default:
		fail(w, 415, errors.New("unsupported encoding"))
		return
	}
	const maxBody = 64 << 20
	// Read to EOF to verify the gzip checksum and reject any trailing bytes.
	body, err := io.ReadAll(io.LimitReader(reader, maxBody+1))
	var tooLarge *http.MaxBytesError
	if len(body) > maxBody || errors.As(err, &tooLarge) {
		fail(w, 413, errors.New("payload too large"))
		return
	}
	var p IngestPayload
	if err != nil || json.Unmarshal(body, &p) != nil {
		fail(w, 400, errors.New("invalid ingest body"))
		return
	}
	if err = p.validate(); err != nil {
		fail(w, 400, err)
		return
	}
	count, err := s.ingest(p)
	if err != nil {
		fail(w, 500, err)
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "machine": p.Machine, "total": count,
		"upserted": len(p.Records), "events": len(p.Events), "sessions": len(p.Sessions)})
}

func (s *Server) ingest(p IngestPayload) (int64, error) {
	s.writeMu.Lock()
	defer s.writeMu.Unlock()
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	now := time.Now().In(s.loc).Format(time.RFC3339)
	// An absent collection (including v1 events) is never a request to erase it.
	partial := false
	for _, note := range p.Notes {
		if strings.HasPrefix(note, "permission_denied:") || strings.HasPrefix(note, "collector_error:") {
			partial = true
		}
	}
	if !partial && p.MinDate != "" && p.Records != nil {
		_, err = tx.Exec("DELETE FROM daily_usage WHERE machine=? AND date>=? AND (?='' OR date<=?)", p.Machine, p.MinDate, p.MaxDate, p.MaxDate)
		if err != nil {
			return 0, err
		}
	}
	if !partial && p.MinTs > 0 && p.Events != nil {
		_, err = tx.Exec("DELETE FROM usage_events WHERE machine=? AND ts>=? AND (?=0 OR ts<=?)", p.Machine, p.MinTs, p.MaxTs, p.MaxTs)
		if err != nil {
			return 0, err
		}
	}
	for kind, group := range [][]IngestRecord{p.Records, p.Events} {
		if len(group) == 0 {
			continue
		}
		target := "daily_usage(machine,date,sids_json,"
		update := "sids_json=excluded.sids_json,"
		if kind == 1 {
			target = "usage_events(machine,ts,sid,"
			update = ""
		}
		stmt, err := tx.Prepare(`INSERT INTO ` + target + dimensions + "," + measures + `)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET ` + update + `
          calls=excluded.calls,input_uncached=excluded.input_uncached,cache_read=excluded.cache_read,
          cache_write_5m=excluded.cache_write_5m,cache_write_1h=excluded.cache_write_1h,
          output=excluded.output,reasoning=excluded.reasoning,updated_at=excluded.updated_at`)
		if err != nil {
			return 0, err
		}
		defer stmt.Close()
		for _, v := range group {
			var when any = v.Ts
			id := v.Sid
			if kind == 0 {
				when = v.Date
				if v.Sids == nil {
					v.Sids = []string{}
				}
				b, _ := json.Marshal(v.Sids)
				id = string(b)
			}
			_, err = stmt.Exec(p.Machine, when, id, v.Tool, v.Account, v.Family, v.Model, v.Effort, v.EffortRaw, v.ServiceTier,
				v.Calls, v.InputUncached, v.CacheWrite5m, v.CacheWrite1h, v.CacheRead, v.Output, v.Reasoning, now)
			if err != nil {
				return 0, err
			}
		}
	}
	stmt, err := tx.Prepare(`INSERT INTO sessions(machine,sid,tool,title,cwd,parent_sid,updated_at)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(machine,sid) DO UPDATE SET tool=excluded.tool,title=excluded.title,
        cwd=excluded.cwd,parent_sid=excluded.parent_sid,updated_at=excluded.updated_at`)
	if err != nil {
		return 0, err
	}
	defer stmt.Close()
	for _, v := range p.Sessions {
		if _, err = stmt.Exec(p.Machine, v.Sid, v.Tool, v.Title, v.Cwd, v.ParentSid, now); err != nil {
			return 0, err
		}
	}
	var count int64
	if err = tx.QueryRow("SELECT COUNT(*) FROM daily_usage WHERE machine=?", p.Machine).Scan(&count); err != nil {
		return 0, err
	}
	if p.Label == "" {
		p.Label = p.MachineLabel
	}
	if p.Label == "" {
		p.Label = p.Machine
	}
	if p.Icon == "" {
		p.Icon = "linux"
	}
	_, err = tx.Exec(`INSERT INTO machines(id,label,icon,records_count,last_seen_at) VALUES(?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET label=excluded.label,icon=excluded.icon,records_count=excluded.records_count,
        last_seen_at=excluded.last_seen_at,status='ok'`, p.Machine, p.Label, p.Icon, count, now)
	if err != nil {
		return 0, fmt.Errorf("machine update: %w", err)
	}
	return count, tx.Commit()
}
