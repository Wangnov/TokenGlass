package main

import (
	"compress/gzip"
	"crypto/subtle"
	"database/sql"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

type ModelPrice struct {
	Family       string  `json:"family"`
	Provider     string  `json:"provider"`
	Display      string  `json:"display"`
	Tier         int     `json:"tier"`
	Input        float64 `json:"input"`
	Output       float64 `json:"output"`
	CacheRead    float64 `json:"cache_read"`
	CacheWrite5m float64 `json:"cache_write_5m"`
	CacheWrite1h float64 `json:"cache_write_1h"`
	SourceURL    string  `json:"source_url"`
	Note         string  `json:"note"`
}

type PricingDoc struct {
	UpdatedAt string                `json:"updated_at"`
	Unit      string                `json:"unit"`
	Models    map[string]ModelPrice `json:"models"`
}

type IngestRecord struct {
	Date          string   `json:"date"`
	Tool          string   `json:"tool"`
	Account       string   `json:"account"`
	Family        string   `json:"family"`
	Model         string   `json:"model"`
	Effort        string   `json:"effort"`
	EffortRaw     string   `json:"effort_raw"`
	Calls         int64    `json:"calls"`
	Sids          []string `json:"sids"`
	InputUncached int64    `json:"input_uncached"`
	CacheWrite5m  int64    `json:"cache_write_5m"`
	CacheWrite1h  int64    `json:"cache_write_1h"`
	CacheRead     int64    `json:"cache_read"`
	Output        int64    `json:"output"`
	Reasoning     int64    `json:"reasoning"`
}

type IngestPayload struct {
	SchemaVersion int            `json:"schema_version"`
	Machine       string         `json:"machine"`
	Label         string         `json:"label"`
	MachineLabel  string         `json:"machine_label"`
	Icon          string         `json:"icon"`
	MinDate       string         `json:"min_date"`
	Notes         []string       `json:"notes"`
	Records       []IngestRecord `json:"records"`
}

type MachineOut struct {
	ID         string `json:"id"`
	Label      string `json:"label"`
	Icon       string `json:"icon"`
	Status     string `json:"status"`
	Records    int64  `json:"records"`
	LastSeenAt string `json:"last_seen_at"`
}

type RecordOut struct {
	Date           string  `json:"date"`
	Tool           string  `json:"tool"`
	Account        string  `json:"account"`
	Family         string  `json:"family"`
	Model          string  `json:"model"`
	Effort         string  `json:"effort"`
	EffortRaw      string  `json:"effort_raw"`
	Calls          int64   `json:"calls"`
	InputUncached  int64   `json:"input_uncached"`
	CacheWrite5m   int64   `json:"cache_write_5m"`
	CacheWrite1h   int64   `json:"cache_write_1h"`
	CacheRead      int64   `json:"cache_read"`
	Output         int64   `json:"output"`
	Reasoning      int64   `json:"reasoning"`
	Machine        string  `json:"machine"`
	MachineLabel   string  `json:"machine_label"`
	SidIDs         []int   `json:"sid_ids"`
	CacheWrite     int64   `json:"cache_write"`
	TotalInput     int64   `json:"total_input"`
	TotalTokens    int64   `json:"total_tokens"`
	Priced         bool    `json:"priced"`
	CostUncached   float64 `json:"cost_uncached"`
	CostCacheWrite float64 `json:"cost_cache_write"`
	CostCacheRead  float64 `json:"cost_cache_read"`
	CostOutput     float64 `json:"cost_output"`
	CostReasoning  float64 `json:"cost_reasoning"`
	CostTotal      float64 `json:"cost_total"`
	CostSaved      float64 `json:"cost_saved"`
}

type UsageResponse struct {
	SchemaVersion int          `json:"schema_version"`
	GeneratedAt   string       `json:"generated_at"`
	Days          int          `json:"days"`
	Dates         []string     `json:"dates"`
	Machines      []MachineOut `json:"machines"`
	Pricing       PricingDoc   `json:"pricing"`
	Records       []RecordOut  `json:"records"`
}

type Server struct {
	db           *sql.DB
	webDir       string
	pricingPath  string
	ingestToken  string
	localRefresh string
	loc          *time.Location
	writeMu      sync.Mutex
	refreshMu    sync.Mutex
}

func round6(v float64) float64 {
	return math.Round(v*1e6) / 1e6
}

func lookupPrice(modelID string, models map[string]ModelPrice) (ModelPrice, bool) {
	if p, ok := models[modelID]; ok {
		return p, true
	}
	low := strings.ToLower(modelID)
	bestKey := ""
	for k := range models {
		if strings.HasPrefix(low, strings.ToLower(k)) {
			if len(k) > len(bestKey) {
				bestKey = k
			}
		}
	}
	if bestKey != "" {
		return models[bestKey], true
	}
	return ModelPrice{}, false
}

func initDB(dbPath string) (*sql.DB, error) {
	if dbPath != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(dbPath), 0o755); err != nil {
			return nil, err
		}
	}
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	pragmas := []string{
		"PRAGMA journal_mode=WAL;",
		"PRAGMA synchronous=NORMAL;",
		"PRAGMA busy_timeout=5000;",
		"PRAGMA temp_store=MEMORY;",
	}
	for _, p := range pragmas {
		if _, err := db.Exec(p); err != nil {
			db.Close()
			return nil, fmt.Errorf("pragma %s: %w", p, err)
		}
	}
	schema := `
	CREATE TABLE IF NOT EXISTS machines (
		id TEXT PRIMARY KEY,
		label TEXT NOT NULL,
		icon TEXT NOT NULL DEFAULT 'linux',
		status TEXT NOT NULL DEFAULT 'ok',
		records_count INTEGER NOT NULL DEFAULT 0,
		last_seen_at TEXT NOT NULL
	);
	CREATE TABLE IF NOT EXISTS daily_usage (
		machine TEXT NOT NULL,
		date TEXT NOT NULL,
		tool TEXT NOT NULL,
		account TEXT NOT NULL,
		family TEXT NOT NULL,
		model TEXT NOT NULL,
		effort TEXT NOT NULL DEFAULT 'unset',
		effort_raw TEXT NOT NULL DEFAULT '',
		calls INTEGER NOT NULL DEFAULT 0,
		sids_json TEXT NOT NULL DEFAULT '[]',
		input_uncached INTEGER NOT NULL DEFAULT 0,
		cache_write_5m INTEGER NOT NULL DEFAULT 0,
		cache_write_1h INTEGER NOT NULL DEFAULT 0,
		cache_read INTEGER NOT NULL DEFAULT 0,
		output INTEGER NOT NULL DEFAULT 0,
		reasoning INTEGER NOT NULL DEFAULT 0,
		updated_at TEXT NOT NULL,
		PRIMARY KEY (machine, date, tool, account, family, model, effort, effort_raw)
	);
	CREATE INDEX IF NOT EXISTS idx_daily_usage_date ON daily_usage(date);
	CREATE INDEX IF NOT EXISTS idx_daily_usage_machine_date ON daily_usage(machine, date);
	`
	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("create schema: %w", err)
	}
	return db, nil
}

func (s *Server) loadPricing() (PricingDoc, error) {
	b, err := os.ReadFile(s.pricingPath)
	if err != nil {
		return PricingDoc{}, err
	}
	var doc PricingDoc
	if err := json.Unmarshal(b, &doc); err != nil {
		return PricingDoc{}, err
	}
	return doc, nil
}

func (s *Server) checkBearer(r *http.Request) bool {
	if s.ingestToken == "" {
		return true
	}
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	const prefix = "Bearer "
	if !strings.HasPrefix(auth, prefix) {
		return false
	}
	got := strings.TrimSpace(strings.TrimPrefix(auth, prefix))
	return subtle.ConstantTimeCompare([]byte(got), []byte(s.ingestToken)) == 1
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	var machinesCnt, recCnt int64
	var lastSeen sql.NullString
	_ = s.db.QueryRow("SELECT COUNT(*), MAX(last_seen_at) FROM machines").Scan(&machinesCnt, &lastSeen)
	_ = s.db.QueryRow("SELECT COUNT(*) FROM daily_usage").Scan(&recCnt)
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":          true,
		"mode":        "go-sqlite",
		"machines":    machinesCnt,
		"records":     recCnt,
		"last_ingest": lastSeen.String,
	})
}

func (s *Server) handleIngest(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return
	}
	if !s.checkBearer(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var reader io.Reader = io.LimitReader(r.Body, 32<<20)
	if strings.EqualFold(strings.TrimSpace(r.Header.Get("Content-Encoding")), "gzip") {
		gz, err := gzip.NewReader(reader)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid gzip stream"})
			return
		}
		defer gz.Close()
		reader = io.LimitReader(gz, 64<<20)
	}

	body, err := io.ReadAll(reader)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to read body"})
		return
	}
	var payload IngestPayload
	if err := json.Unmarshal(body, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json: " + err.Error()})
		return
	}
	payload.Machine = strings.TrimSpace(payload.Machine)
	if payload.Machine == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "missing machine id"})
		return
	}
	label := strings.TrimSpace(payload.Label)
	if label == "" {
		label = strings.TrimSpace(payload.MachineLabel)
	}
	if label == "" {
		label = payload.Machine
	}
	icon := strings.TrimSpace(payload.Icon)
	if icon == "" {
		icon = "linux"
	}

	nowStr := time.Now().In(s.loc).Format(time.RFC3339)

	s.writeMu.Lock()
	defer s.writeMu.Unlock()

	tx, err := s.db.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	// Atomic window replacement when min_date is supplied; additive UPSERT when empty (e.g. partial scan)
	if payload.MinDate != "" {
		if _, err := tx.Exec("DELETE FROM daily_usage WHERE machine = ? AND date >= ?", payload.Machine, payload.MinDate); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	stmt, err := tx.Prepare(`
		INSERT INTO daily_usage (
			machine, date, tool, account, family, model, effort, effort_raw,
			calls, sids_json, input_uncached, cache_write_5m, cache_write_1h,
			cache_read, output, reasoning, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(machine, date, tool, account, family, model, effort, effort_raw) DO UPDATE SET
			calls = excluded.calls,
			sids_json = excluded.sids_json,
			input_uncached = excluded.input_uncached,
			cache_write_5m = excluded.cache_write_5m,
			cache_write_1h = excluded.cache_write_1h,
			cache_read = excluded.cache_read,
			output = excluded.output,
			reasoning = excluded.reasoning,
			updated_at = excluded.updated_at
	`)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer stmt.Close()

	for _, rec := range payload.Records {
		ef := rec.Effort
		if ef == "" {
			ef = "unset"
		}
		acc := rec.Account
		if acc == "" {
			acc = "default"
		}
		sidsBytes, _ := json.Marshal(rec.Sids)
		if len(rec.Sids) == 0 {
			sidsBytes = []byte("[]")
		}
		if _, err := stmt.Exec(
			payload.Machine, rec.Date, rec.Tool, acc, rec.Family, rec.Model,
			ef, rec.EffortRaw, rec.Calls, string(sidsBytes),
			rec.InputUncached, rec.CacheWrite5m, rec.CacheWrite1h,
			rec.CacheRead, rec.Output, rec.Reasoning, nowStr,
		); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	var totalForMachine int64
	_ = tx.QueryRow("SELECT COUNT(*) FROM daily_usage WHERE machine = ?", payload.Machine).Scan(&totalForMachine)

	if _, err := tx.Exec(`
		INSERT INTO machines (id, label, icon, status, records_count, last_seen_at)
		VALUES (?, ?, ?, 'ok', ?, ?)
		ON CONFLICT(id) DO UPDATE SET
			label = excluded.label,
			icon = excluded.icon,
			status = 'ok',
			records_count = excluded.records_count,
			last_seen_at = excluded.last_seen_at
	`, payload.Machine, label, icon, totalForMachine, nowStr); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	log.Printf("ingest ok: machine=%s min_date=%s upserted=%d total=%d", payload.Machine, payload.MinDate, len(payload.Records), totalForMachine)
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":       true,
		"machine":  payload.Machine,
		"upserted": len(payload.Records),
		"total":    totalForMachine,
	})
}

func (s *Server) handleUsage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return
	}
	days := 180
	if q := r.URL.Query().Get("days"); q != "" {
		if v, err := strconv.Atoi(q); err == nil && v >= 1 && v <= 730 {
			days = v
		}
	}

	pricing, err := s.loadPricing()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "pricing load failed: " + err.Error()})
		return
	}

	now := time.Now().In(s.loc)
	dates := make([]string, days)
	for i := 0; i < days; i++ {
		d := now.AddDate(0, 0, -(days-1-i))
		dates[i] = d.Format("2006-01-02")
	}
	minDate := dates[0]

	machineLabels := map[string]string{}
	machines := []MachineOut{}
	mRows, err := s.db.Query("SELECT id, label, icon, status, records_count, last_seen_at FROM machines")
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m MachineOut
			if err := mRows.Scan(&m.ID, &m.Label, &m.Icon, &m.Status, &m.Records, &m.LastSeenAt); err == nil {
				machines = append(machines, m)
				machineLabels[m.ID] = m.Label
			}
		}
	}
	sort.Slice(machines, func(i, j int) bool {
		if machines[i].Records != machines[j].Records {
			return machines[i].Records > machines[j].Records
		}
		return machines[i].ID < machines[j].ID
	})

	var latestSync string
	for _, m := range machines {
		if m.LastSeenAt > latestSync {
			latestSync = m.LastSeenAt
		}
	}
	if latestSync == "" {
		latestSync = now.Format(time.RFC3339)
	}

	rows, err := s.db.Query(`
		SELECT machine, date, tool, account, family, model, effort, effort_raw,
		       calls, sids_json, input_uncached, cache_write_5m, cache_write_1h,
		       cache_read, output, reasoning
		FROM daily_usage
		WHERE date >= ?
		ORDER BY date ASC, machine ASC, tool ASC, model ASC
	`, minDate)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	sidMap := make(map[string]int, 1024)
	records := make([]RecordOut, 0, 1024)
	const million = 1_000_000.0

	for rows.Next() {
		var r RecordOut
		var sidsJSON string
		if err := rows.Scan(
			&r.Machine, &r.Date, &r.Tool, &r.Account, &r.Family, &r.Model,
			&r.Effort, &r.EffortRaw, &r.Calls, &sidsJSON,
			&r.InputUncached, &r.CacheWrite5m, &r.CacheWrite1h,
			&r.CacheRead, &r.Output, &r.Reasoning,
		); err != nil {
			continue
		}
		if lbl, ok := machineLabels[r.Machine]; ok {
			r.MachineLabel = lbl
		} else {
			r.MachineLabel = r.Machine
		}

		var rawSids []string
		_ = json.Unmarshal([]byte(sidsJSON), &rawSids)
		r.SidIDs = make([]int, 0, len(rawSids))
		for _, sVal := range rawSids {
			full := r.Machine + ":" + sVal
			id, ok := sidMap[full]
			if !ok {
				id = len(sidMap)
				sidMap[full] = id
			}
			r.SidIDs = append(r.SidIDs, id)
		}

		r.CacheWrite = r.CacheWrite5m + r.CacheWrite1h
		r.TotalInput = r.InputUncached + r.CacheWrite + r.CacheRead
		r.TotalTokens = r.TotalInput + r.Output

		if p, ok := lookupPrice(r.Model, pricing.Models); ok {
			r.Priced = true
			cIn := (float64(r.InputUncached) / million) * p.Input
			cCW := (float64(r.CacheWrite5m)/million)*p.CacheWrite5m + (float64(r.CacheWrite1h)/million)*p.CacheWrite1h
			cCR := (float64(r.CacheRead) / million) * p.CacheRead
			cOut := (float64(r.Output) / million) * p.Output
			cReas := (float64(r.Reasoning) / million) * p.Output
			diff := p.Input - p.CacheRead
			if diff < 0 {
				diff = 0
			}
			cSaved := (float64(r.CacheRead) / million) * diff

			r.CostUncached = round6(cIn)
			r.CostCacheWrite = round6(cCW)
			r.CostCacheRead = round6(cCR)
			r.CostOutput = round6(cOut)
			r.CostReasoning = round6(cReas)
			r.CostTotal = round6(cIn + cCW + cCR + cOut)
			r.CostSaved = round6(cSaved)
		}

		records = append(records, r)
	}

	writeJSON(w, http.StatusOK, UsageResponse{
		SchemaVersion: 1,
		GeneratedAt:   latestSync,
		Days:          days,
		Dates:         dates,
		Machines:      machines,
		Pricing:       pricing,
		Records:       records,
	})
}

func (s *Server) handleRefresh(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return
	}
	if s.localRefresh != "" {
		s.refreshMu.Lock()
		cmd := exec.Command("/bin/sh", "-c", s.localRefresh)
		out, err := cmd.CombinedOutput()
		s.refreshMu.Unlock()
		if err != nil {
			log.Printf("local refresh warning: %v: %s", err, string(out))
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "mode": "go-sqlite"})
}

func (s *Server) handleStatic(w http.ResponseWriter, r *http.Request) {
	cleanPath := filepath.Clean("/" + r.URL.Path)
	if cleanPath == "/" {
		cleanPath = "/index.html"
	}
	if strings.Contains(cleanPath, "/.") {
		http.NotFound(w, r)
		return
	}
	fullPath := filepath.Join(s.webDir, filepath.FromSlash(cleanPath))
	rel, err := filepath.Rel(s.webDir, fullPath)
	if err != nil || strings.HasPrefix(rel, "..") {
		http.NotFound(w, r)
		return
	}
	info, err := os.Stat(fullPath)
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	ext := strings.ToLower(filepath.Ext(fullPath))
	if ext == ".svg" || ext == ".woff2" || ext == ".png" || ext == ".webp" {
		w.Header().Set("Cache-Control", "public, max-age=86400")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFile(w, r, fullPath)
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", s.handleHealth)
	mux.HandleFunc("/api/ingest", s.handleIngest)
	mux.HandleFunc("/api/v1/ingest", s.handleIngest)
	mux.HandleFunc("/api/usage", s.handleUsage)
	mux.HandleFunc("/api/refresh", s.handleRefresh)
	mux.HandleFunc("/", s.handleStatic)
	return mux
}

func main() {
	addr := flag.String("addr", "127.0.0.1:8765", "HTTP listen address")
	dbPath := flag.String("db", "./data/tokenglass.db", "SQLite DB file path")
	webDir := flag.String("web-dir", "../web", "Static web files directory")
	pricingPath := flag.String("pricing", "../pricing.json", "Pricing JSON path")
	tokenFile := flag.String("token-file", "", "Optional file containing ingest bearer token")
	localRefresh := flag.String("local-refresh-cmd", "", "Optional shell command to run on /api/refresh")
	tzName := flag.String("tz", "", "Optional IANA timezone (e.g. UTC, Asia/Tokyo, America/Los_Angeles)")
	flag.Parse()

	token := strings.TrimSpace(os.Getenv("TOKENGLASS_TOKEN"))
	if token == "" {
		token = strings.TrimSpace(os.Getenv("INGEST_TOKEN"))
	}
	if token == "" && *tokenFile != "" {
		if b, err := os.ReadFile(*tokenFile); err == nil {
			token = strings.TrimSpace(string(b))
		}
	}

	loc := time.Local
	if *tzName != "" {
		if loaded, err := time.LoadLocation(*tzName); err == nil {
			loc = loaded
		} else {
			log.Printf("warning: invalid timezone %q (%v), falling back to Local", *tzName, err)
		}
	}

	db, err := initDB(*dbPath)
	if err != nil {
		log.Fatalf("init db failed: %v", err)
	}
	defer db.Close()

	srv := &Server{
		db:           db,
		webDir:       *webDir,
		pricingPath:  *pricingPath,
		ingestToken:  token,
		localRefresh: *localRefresh,
		loc:          loc,
	}

	httpSrv := &http.Server{
		Addr:              *addr,
		Handler:           srv.routes(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       90 * time.Second,
	}

	log.Printf("TokenGlass Go server listening on http://%s (db=%s web=%s)", *addr, *dbPath, *webDir)
	if err := httpSrv.ListenAndServe(); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
