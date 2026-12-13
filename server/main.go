package main

import (
	"crypto/subtle"
	"database/sql"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"math"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

type ModelPrice struct {
	TierMultipliers map[string]float64 `json:"tier_multipliers"`
	StrictTiers     bool               `json:"strict_tiers"`
	Family          string             `json:"family"`
	Provider        string             `json:"provider"`
	Display         string             `json:"display"`
	Tier            int                `json:"tier"`
	Input           float64            `json:"input"`
	Output          float64            `json:"output"`
	CacheRead       float64            `json:"cache_read"`
	CacheWrite5m    float64            `json:"cache_write_5m"`
	CacheWrite1h    float64            `json:"cache_write_1h"`
	SourceURL       string             `json:"source_url"`
	Note            string             `json:"note"`
}

type PricingDoc struct {
	ServiceTiers map[string]float64    `json:"service_tiers"`
	UpdatedAt    string                `json:"updated_at"`
	Unit         string                `json:"unit"`
	Models       map[string]ModelPrice `json:"models"`
}

type IngestRecord struct {
	Ts            int64    `json:"ts,omitempty"`
	Sid           string   `json:"sid,omitempty"`
	ServiceTier   string   `json:"service_tier"`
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

type IngestEvent = IngestRecord

type IngestSession struct {
	Sid       string `json:"sid"`
	ParentSid string `json:"parent_sid"`
	Tool      string `json:"tool"`
	Title     string `json:"title"`
	Cwd       string `json:"cwd"`
}

type IngestPayload struct {
	MaxDate       string          `json:"max_date,omitempty"`
	MinTs         int64           `json:"min_ts,omitempty"`
	MaxTs         int64           `json:"max_ts,omitempty"`
	Events        []IngestEvent   `json:"events"`
	Sessions      []IngestSession `json:"sessions"`
	SchemaVersion int             `json:"schema_version"`
	Machine       string          `json:"machine"`
	Label         string          `json:"label"`
	MachineLabel  string          `json:"machine_label"`
	Icon          string          `json:"icon"`
	MinDate       string          `json:"min_date"`
	Notes         []string        `json:"notes"`
	Records       []IngestRecord  `json:"records"`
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
	Bucket         string  `json:"bucket,omitempty"`
	ServiceTier    string  `json:"service_tier"`
	TierMultiplier float64 `json:"tier_multiplier"`
	CostBase       float64 `json:"cost_base"`
	CostTierExtra  float64 `json:"cost_tier_extra"`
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
	HasEventStore bool         `json:"has_event_store"`
	MinEventTs    int64        `json:"min_event_ts"`
	MaxEventTs    int64        `json:"max_event_ts"`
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
	// Round half away from zero after stabilizing sub-microdollar ties.
	return math.Round(math.Round(v*1e9)/1000) / 1e6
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

var tierDefaults = map[string]float64{"standard": 1, "fast": 2, "ultrafast": 6, "batch": 0.5, "flex": 0.5}

func normalizeServiceTier(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "", "standard", "default", "auto":
		return "standard"
	case "priority", "fast":
		return "fast"
	case "ultrafast", "ultra-fast", "ultra_fast":
		return "ultrafast"
	case "flex":
		return "flex"
	case "batch":
		return "batch"
	}
	return ""
}

func (r *RecordOut) price(doc PricingDoc) {
	r.rawPrice(doc)
	r.roundCosts()
}

func (r *RecordOut) roundCosts() {
	r.CostBase, r.CostTotal, r.CostTierExtra = round6(r.CostBase), round6(r.CostTotal), round6(r.CostTierExtra)
	r.CostUncached, r.CostCacheWrite, r.CostCacheRead = round6(r.CostUncached), round6(r.CostCacheWrite), round6(r.CostCacheRead)
	r.CostOutput, r.CostReasoning, r.CostSaved = round6(r.CostOutput), round6(r.CostReasoning), round6(r.CostSaved)
}

func (r *RecordOut) rawPrice(doc PricingDoc) {
	r.CacheWrite = r.CacheWrite5m + r.CacheWrite1h
	r.TotalInput = r.InputUncached + r.CacheRead + r.CacheWrite
	r.TotalTokens = r.TotalInput + r.Output
	p, ok := lookupPrice(r.Model, doc.Models)
	r.Priced, r.TierMultiplier = ok, 1
	if !ok {
		return
	}
	if tier := r.ServiceTier; tier != "standard" {
		if mult, found := p.TierMultipliers[tier]; found {
			r.TierMultiplier = mult
		} else if !p.StrictTiers {
			r.TierMultiplier = tierDefaults[tier]
			if mult, found := doc.ServiceTiers[tier]; found {
				r.TierMultiplier = mult
			}
		}
	}
	inputs := float64(r.InputUncached) * p.Input
	writes := float64(r.CacheWrite5m)*p.CacheWrite5m + float64(r.CacheWrite1h)*p.CacheWrite1h
	reads := float64(r.CacheRead) * p.CacheRead
	output := float64(r.Output) * p.Output
	base := inputs + writes + reads + output
	usd := func(v float64) float64 { return v * r.TierMultiplier / 1e6 }
	r.CostBase = base / 1e6
	r.CostTierExtra = base * (r.TierMultiplier - 1) / 1e6
	r.CostTotal = usd(base)
	r.CostUncached, r.CostCacheRead, r.CostCacheWrite, r.CostOutput = usd(inputs), usd(reads), usd(writes), usd(output)
	r.CostSaved = usd(float64(r.CacheRead) * max(0, p.Input-p.CacheRead))
	r.CostReasoning = usd(float64(r.Reasoning) * p.Output)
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
	if err := migrate(db); err != nil {
		db.Close()
		return nil, fmt.Errorf("migrate: %w", err)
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
	err := s.db.QueryRowContext(r.Context(), "SELECT COUNT(*), MAX(last_seen_at), (SELECT COUNT(*) FROM daily_usage) FROM machines").Scan(&machinesCnt, &lastSeen, &recCnt)
	if err != nil {
		fail(w, 500, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":          true,
		"mode":        "go-sqlite",
		"machines":    machinesCnt,
		"records":     recCnt,
		"last_ingest": lastSeen.String,
	})
}

func (s *Server) handleUsage(w http.ResponseWriter, r *http.Request) {
	q, err := parseQuery(r, "usage")
	if err != nil {
		fail(w, 400, err)
		return
	}
	pricing, err := s.loadPricing()
	if err != nil {
		fail(w, 500, err)
		return
	}
	now := time.Now().In(s.loc)
	resp := UsageResponse{SchemaVersion: 2, Days: q.days, Pricing: pricing, Machines: []MachineOut{}, Records: []RecordOut{}}
	for i := q.days - 1; i >= 0; i-- {
		resp.Dates = append(resp.Dates, now.AddDate(0, 0, -i).Format(time.DateOnly))
	}
	tx, err := s.db.BeginTx(r.Context(), &sql.TxOptions{ReadOnly: true})
	if err != nil {
		fail(w, 500, err)
		return
	}
	defer tx.Rollback()
	rows, err := tx.Query("SELECT id,label,icon,status,records_count,last_seen_at FROM machines ORDER BY records_count DESC,id")
	if err != nil {
		fail(w, 500, err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var m MachineOut
		if err = rows.Scan(&m.ID, &m.Label, &m.Icon, &m.Status, &m.Records, &m.LastSeenAt); err != nil {
			fail(w, 500, err)
			return
		}
		resp.Machines = append(resp.Machines, m)
		if m.LastSeenAt > resp.GeneratedAt {
			resp.GeneratedAt = m.LastSeenAt
		}
	}
	if err = rows.Err(); err != nil {
		fail(w, 500, err)
		return
	}
	if resp.GeneratedAt == "" {
		resp.GeneratedAt = now.Format(time.RFC3339)
	}
	err = tx.QueryRow("SELECT COALESCE((SELECT min(ts) FROM usage_events),0), COALESCE((SELECT max(ts) FROM usage_events),0)").Scan(&resp.MinEventTs, &resp.MaxEventTs)
	if err != nil {
		fail(w, 500, err)
		return
	}
	resp.HasEventStore = resp.MinEventTs > 0
	resp.Records, err = readDaily(tx, resp.Dates[0], resp.Dates[q.days-1], pricing)
	if err != nil {
		fail(w, 500, err)
		return
	}
	if err = tx.Commit(); err != nil {
		fail(w, 500, err)
		return
	}
	writeJSON(w, 200, resp)
}

func readDaily(tx *sql.Tx, start, end string, pricing PricingDoc) ([]RecordOut, error) {
	rows, err := tx.Query(`SELECT d.machine,COALESCE(m.label,d.machine),d.date,d.tool,d.account,d.family,d.model,d.effort,d.effort_raw,d.service_tier,
      d.calls,d.input_uncached,d.cache_write_5m,d.cache_write_1h,d.cache_read,d.output,d.reasoning,d.sids_json
      FROM daily_usage d LEFT JOIN machines m ON d.machine=m.id WHERE d.date BETWEEN ? AND ?
      ORDER BY d.date,d.machine,d.tool,d.model,d.service_tier`, start, end)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := map[sessionKey]int{}
	records := []RecordOut{}
	for rows.Next() {
		var rec RecordOut
		var raw string
		if err = rows.Scan(&rec.Machine, &rec.MachineLabel, &rec.Date, &rec.Tool, &rec.Account, &rec.Family, &rec.Model, &rec.Effort, &rec.EffortRaw, &rec.ServiceTier,
			&rec.Calls, &rec.InputUncached, &rec.CacheWrite5m, &rec.CacheWrite1h, &rec.CacheRead, &rec.Output, &rec.Reasoning, &raw); err != nil {
			return nil, err
		}
		var sids []string
		if err = json.Unmarshal([]byte(raw), &sids); err != nil {
			return nil, err
		}
		rec.SidIDs = make([]int, 0, len(sids))
		for _, sid := range sids {
			key := sessionKey{rec.Machine, sid}
			if _, ok := ids[key]; !ok {
				ids[key] = len(ids)
			}
			rec.SidIDs = append(rec.SidIDs, ids[key])
		}
		sort.Ints(rec.SidIDs)
		rec.price(pricing)
		records = append(records, rec)
	}
	return records, rows.Err()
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
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
		return
	}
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
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("/api/ingest", s.handleIngest)
	mux.HandleFunc("/api/v1/ingest", s.handleIngest)
	mux.HandleFunc("GET /api/usage", s.handleUsage)
	for _, name := range []string{"range", "scrubber", "calls", "tasks"} {
		mux.HandleFunc("GET /api/"+name, s.handleQuery)
	}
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
		b, err := os.ReadFile(*tokenFile)
		if err != nil || strings.TrimSpace(string(b)) == "" {
			log.Fatal("ingest token file is unreadable or empty")
		}
		token = strings.TrimSpace(string(b))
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
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       90 * time.Second,
	}

	log.Printf("TokenGlass Go server listening on http://%s (db=%s web=%s)", *addr, *dbPath, *webDir)
	if err := httpSrv.ListenAndServe(); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
