package main

import (
	"bytes"
	"compress/gzip"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func newTestServer(t *testing.T, token string) *Server {
	t.Helper()
	db, err := initDB(":memory:")
	if err != nil {
		t.Fatalf("initDB failed: %v", err)
	}
	t.Cleanup(func() { db.Close() })
	return &Server{
		db:          db,
		webDir:      filepath.Join("..", "web"),
		pricingPath: filepath.Join("..", "pricing.json"),
		ingestToken: token,
		loc:         time.UTC,
	}
}

func TestHealthAndAuth(t *testing.T) {
	srv := newTestServer(t, "secret-token-123")
	handler := srv.routes()

	// Health should return 200 without auth
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /api/health, got %d", rec.Code)
	}

	// Ingest without Bearer token must return 401
	req2 := httptest.NewRequest(http.MethodPost, "/api/ingest", bytes.NewBufferString(`{"machine":"m1"}`))
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", rec2.Code)
	}
}

func TestGzipIngestPrefixPricingAndAdditiveUpsert(t *testing.T) {
	srv := newTestServer(t, "tok-xyz")
	handler := srv.routes()

	today := time.Now().UTC().Format("2006-01-02")
	yesterday := time.Now().UTC().AddDate(0, 0, -1).Format("2006-01-02")

	payload1 := IngestPayload{
		SchemaVersion: 1,
		Machine:       "macbook-pro",
		Label:         "MacBook Pro",
		Icon:          "macbook",
		MinDate:       yesterday,
		Records: []IngestRecord{
			{
				Date:          yesterday,
				Tool:          "Claude Code",
				Account:       "default",
				Family:        "Claude",
				Model:         "claude-opus-4-6-20261101", // tests longest-prefix match -> claude-opus-4-6
				Effort:        "high",
				EffortRaw:     "High",
				Calls:         10,
				Sids:          []string{"s1", "s2"},
				InputUncached: 1_000_000,
				CacheRead:     2_000_000,
				Output:        100_000,
				Reasoning:     40_000,
			},
		},
	}

	raw, _ := json.Marshal(payload1)
	var gzBuf bytes.Buffer
	gzw := gzip.NewWriter(&gzBuf)
	_, _ = gzw.Write(raw)
	_ = gzw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/ingest", &gzBuf)
	req.Header.Set("Authorization", "Bearer tok-xyz")
	req.Header.Set("Content-Encoding", "gzip")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("gzip ingest failed (%d): %s", rec.Code, rec.Body.String())
	}

	// Second ingest with empty MinDate (simulating partial scan after PermissionError) must NOT delete yesterday's row!
	payload2 := IngestPayload{
		SchemaVersion: 1,
		Machine:       "macbook-pro",
		Label:         "MacBook Pro",
		Icon:          "macbook",
		MinDate:       "",
		Records: []IngestRecord{
			{
				Date:          today,
				Tool:          "Codex",
				Account:       "default",
				Family:        "GPT",
				Model:         "unknown-future-model",
				Effort:        "max",
				Calls:         2,
				Sids:          []string{"s3"},
				InputUncached: 500_000,
				Output:        50_000,
			},
		},
	}
	raw2, _ := json.Marshal(payload2)
	req2 := httptest.NewRequest(http.MethodPost, "/api/v1/ingest", bytes.NewReader(raw2))
	req2.Header.Set("Authorization", "Bearer tok-xyz")
	rec2 := httptest.NewRecorder()
	handler.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("second ingest failed (%d): %s", rec2.Code, rec2.Body.String())
	}

	// Fetch /api/usage and verify both records exist, pricing prefix worked, and unpriced flag worked
	uReq := httptest.NewRequest(http.MethodGet, "/api/usage?days=7", nil)
	uRec := httptest.NewRecorder()
	handler.ServeHTTP(uRec, uReq)
	if uRec.Code != http.StatusOK {
		t.Fatalf("usage failed (%d): %s", uRec.Code, uRec.Body.String())
	}

	var resp UsageResponse
	if err := json.Unmarshal(uRec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode usage response: %v", err)
	}
	if resp.SchemaVersion != 2 {
		t.Fatalf("expected schema_version=2, got %d", resp.SchemaVersion)
	}
	if len(resp.Records) != 2 {
		t.Fatalf("expected 2 preserved records after empty min_date upsert, got %d", len(resp.Records))
	}

	var sawOpus, sawUnknown bool
	for _, r := range resp.Records {
		if r.Model == "claude-opus-4-6-20261101" {
			sawOpus = true
			if !r.Priced {
				t.Fatalf("expected claude-opus-4-6-20261101 to match via longest-prefix pricing")
			}
			// Input 1M * $5 = $5.00, CacheRead 2M * $0.50 = $1.00, Output 0.1M * $25 = $2.50 => Total $8.50
			if r.CostTotal != 8.5 {
				t.Fatalf("expected CostTotal=8.5, got %v", r.CostTotal)
			}
			if r.CostReasoning != 1.0 {
				t.Fatalf("expected CostReasoning=1.0, got %v", r.CostReasoning)
			}
		}
		if r.Model == "unknown-future-model" {
			sawUnknown = true
			if r.Priced {
				t.Fatalf("expected unknown-future-model to have priced=false")
			}
		}
	}
	if !sawOpus || !sawUnknown {
		t.Fatalf("missing expected records: sawOpus=%v sawUnknown=%v", sawOpus, sawUnknown)
	}
}

func request(t *testing.T, s *Server, path string, body any, code int) map[string]any {
	t.Helper()
	method := http.MethodGet
	var raw []byte
	if body != nil {
		method = http.MethodPost
		var err error
		raw, err = json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
	}
	w := httptest.NewRecorder()
	s.routes().ServeHTTP(w, httptest.NewRequest(method, path, bytes.NewReader(raw)))
	if w.Code != code {
		t.Fatalf("%s returned %d, want %d: %s", path, w.Code, code, w.Body)
	}
	var result map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	return result
}

func TestMigrateV1AndSessions(t *testing.T) {
	path := filepath.Join(t.TempDir(), "usage.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec(`CREATE TABLE daily_usage(machine TEXT,date TEXT,tool TEXT,account TEXT,family TEXT,model TEXT,
        effort TEXT,effort_raw TEXT,calls INTEGER,sids_json TEXT,input_uncached INTEGER,cache_write_5m INTEGER,
        cache_write_1h INTEGER,cache_read INTEGER,output INTEGER,reasoning INTEGER,updated_at TEXT,
        PRIMARY KEY(machine,date,tool,account,family,model,effort,effort_raw));
        CREATE INDEX idx_daily_usage_date ON daily_usage(date);
        INSERT INTO daily_usage VALUES('m',date('now'),'Codex CLI','default','GPT','gpt-5.4','unset','',4,'["old"]',1000000,0,0,0,0,0,'v1');
        CREATE TABLE sessions(machine TEXT,sid TEXT,tool TEXT,title TEXT,cwd TEXT,updated_at TEXT,PRIMARY KEY(machine,sid));
        INSERT INTO sessions VALUES('m','old','Codex CLI','Original','/work','v1');`)
	if err != nil {
		t.Fatal(err)
	}
	db.Close()
	for i := 0; i < 2; i++ {
		db, err = initDB(path)
		if err != nil {
			t.Fatal(err)
		}
		var parent, title string
		if err = db.QueryRow("SELECT parent_sid,title FROM sessions").Scan(&parent, &title); err != nil || parent != "" || title != "Original" {
			t.Fatalf("session migration: %v %q %q", err, parent, title)
		}
		srv := &Server{db: db, loc: time.UTC, pricingPath: "../pricing.json"}
		row := IngestRecord{Tool: "Codex CLI", Family: "GPT", Model: "gpt-5.4", Calls: 1, Date: time.Now().UTC().Format(time.DateOnly), ServiceTier: "fast", InputUncached: 1000000}
		request(t, srv, "/api/ingest", IngestPayload{SchemaVersion: 2, Machine: "m", Records: []IngestRecord{row}}, 200)
		usage := request(t, srv, "/api/usage?days=7", nil, 200)
		rows := usage["records"].([]any)
		if len(rows) != 2 || usage["has_event_store"] != false {
			t.Fatal(usage["records"])
		}
		for _, it := range rows {
			r := it.(map[string]any)
			if r["service_tier"] == "standard" && (r["calls"] != 4.0 || r["cost_total"] != 2.5 || len(r["sid_ids"].([]any)) != 1) {
				t.Fatal(r)
			}
			if r["service_tier"] == "fast" && (r["cost_total"] != 5.0 || r["cost_tier_extra"] != 2.5) {
				t.Fatal(r)
			}
		}
		res := request(t, srv, "/api/range", nil, 200)
		if res["source"] != "daily_fallback" || len(res["records"].([]any)) != 2 {
			t.Fatal(res)
		}
		db.Close()
	}
}

func TestMigrationFailureRollsBack(t *testing.T) {
	path := filepath.Join(t.TempDir(), "incomplete.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.Exec("CREATE TABLE daily_usage(machine TEXT); INSERT INTO daily_usage VALUES('preserve')")
	if err != nil {
		t.Fatal(err)
	}
	db.Close()
	if _, err = initDB(path); err == nil {
		t.Fatal("expected failed migration")
	}
	db, err = sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	var value string
	if err = db.QueryRow("SELECT machine FROM daily_usage").Scan(&value); err != nil || value != "preserve" {
		t.Fatalf("lost original table: %v", err)
	}
}

func event(ts int64, sid, tier string, n int64) IngestEvent {
	return IngestEvent{Ts: ts, Sid: sid, ServiceTier: tier, Tool: "Codex CLI", Model: "gpt-5.4", Family: "GPT", Calls: 1, Effort: "high", InputUncached: n}
}

func TestBoundedIngestAndNoDeleteGuard(t *testing.T) {
	s := newTestServer(t, "")
	now := time.Now().UTC().Truncate(24 * time.Hour)
	payload := IngestPayload{SchemaVersion: 2, Machine: "m"}
	for i := -2; i <= 0; i++ {
		day := now.AddDate(0, 0, i)
		payload.Records = append(payload.Records, IngestRecord{Date: day.Format(time.DateOnly), Tool: "Codex CLI", Model: "gpt-5.4", Calls: 1})
		payload.Events = append(payload.Events, event(day.Unix(), "s", "standard", 100))
	}
	request(t, s, "/api/v1/ingest", payload, 200)
	middle := now.AddDate(0, 0, -1)
	d := middle.Format(time.DateOnly)
	partial := IngestPayload{Machine: "m", MinDate: d, MaxDate: d, MinTs: middle.Unix(), MaxTs: middle.Unix() + 86399,
		Records: []IngestRecord{}, Events: []IngestEvent{}, Notes: []string{"collector_error:test"}}
	request(t, s, "/api/ingest", partial, 200)
	assertCounts := func(days, events int) {
		t.Helper()
		var a, b int
		if err := s.db.QueryRow("SELECT (SELECT COUNT(*) FROM daily_usage),(SELECT COUNT(*) FROM usage_events)").Scan(&a, &b); err != nil || a != days || b != events {
			t.Fatalf("expected %d/%d stored, got %d/%d (%v)", days, events, a, b, err)
		}
	}
	assertCounts(3, 3)
	partial.Notes = nil
	request(t, s, "/api/ingest", partial, 200)
	assertCounts(2, 2)
	request(t, s, "/api/ingest", IngestPayload{Machine: "m", SchemaVersion: 1, Records: payload.Records}, 200)
	assertCounts(3, 2)
	request(t, s, "/api/ingest", IngestPayload{Machine: "m", Events: payload.Events}, 200)
	assertCounts(3, 3)
	partial.Events = payload.Events
	request(t, s, "/api/ingest", partial, 400)
	assertCounts(3, 3)
	partial.Events = nil
	partial.MaxTs = partial.MinTs - 1
	request(t, s, "/api/ingest", partial, 400)
	assertCounts(3, 3)
}

func TestTimelineAndTimezone(t *testing.T) {
	s := newTestServer(t, "")
	s.loc = time.FixedZone("west", -7*3600)
	ts := time.Date(2026, 1, 2, 1, 2, 3, 0, time.UTC).Unix()
	p := IngestPayload{Machine: "m", Events: []IngestEvent{
		event(ts, "a", "fast", 1000000), event(ts, "b", "standard", 2000000), event(ts+60, "a", "batch", 4000000)}}
	request(t, s, "/api/ingest", p, 200)
	doc := request(t, s, "/api/usage", nil, 200)
	if doc["has_event_store"] != true || doc["min_event_ts"] != float64(ts) || doc["max_event_ts"] != float64(ts+60) {
		t.Fatal("event bounds")
	}
	for span, step := range map[int64]int64{0: 60, 901: 300, 5401: 900, 21601: 3600, 129601: 10800, 345601: 86400} {
		obj := request(t, s, fmt.Sprintf("/api/range?start_ts=%d&end_ts=%d", ts, ts+span), nil, 200)
		if obj["source"] != "events" || obj["bucket_sec"] != float64(step) {
			t.Fatal(obj)
		}
		if span == 0 && len(obj["records"].([]any)) != 2 {
			t.Fatal("point selection expanded")
		}
		for _, it := range obj["records"].([]any) {
			rec := it.(map[string]any)
			if rec["date"] != "2026-01-01" || !strings.HasPrefix(rec["bucket"].(string), "2026-01-01") {
				t.Fatal(rec)
			}
		}
	}
	scrub := request(t, s, fmt.Sprintf("/api/scrubber?start=%d&end=%d&bins=24", ts, ts+60), nil, 200)
	bins := scrub["bins"].([]any)
	if len(bins) != 24 || bins[0].(map[string]any)["cost"] != 10.0 || bins[23].(map[string]any)["tokens"] != 4000000.0 {
		t.Fatal(scrub)
	}
	empty := request(t, s, fmt.Sprintf("/api/range?start=%d&end=%d", ts+61, ts+90000), nil, 200)
	if empty["source"] != "events" || len(empty["records"].([]any)) != 0 {
		t.Fatal(empty)
	}
}

func TestTasksCallsAndCycles(t *testing.T) {
	s := newTestServer(t, "")
	ts := time.Now().Unix() - 20
	p := IngestPayload{Machine: "m", Label: "Test", Sessions: []IngestSession{
		{Sid: "root", Title: "Ingest pipeline"}, {Sid: "agent", ParentSid: "root", Title: "Reviewer"},
		{Sid: "worker", ParentSid: "agent", Title: "Profiler"}, {Sid: "x", ParentSid: "y"}, {Sid: "y", ParentSid: "x"}},
		Events: []IngestEvent{event(ts, "root", "standard", 1500000), event(ts+2, "agent", "priority", 1000000),
			event(ts+3, "worker", "batch", 200000), event(ts, "x", "standard", 100), event(ts, "y", "standard", 200)}}
	request(t, s, "/api/ingest", p, 200)
	request(t, s, "/api/ingest", IngestPayload{Machine: "other", Events: []IngestEvent{event(ts, "worker", "fast", 100)}}, 200)
	calls := request(t, s, "/api/calls?root_sid=root&sort=cost_desc&limit=1", nil, 200)
	first := calls["items"].([]any)[0].(map[string]any)
	if calls["total_rows"] != 3.0 || calls["total_cost"] != 9.0 || calls["has_more"] != true ||
		first["sid"] != "agent" || first["cost_base"] != 2.5 || first["cost_total"] != 5.0 || first["session_title"] != "Reviewer" {
		t.Fatal(calls)
	}
	next := request(t, s, "/api/calls?root_sid=root&sort=cost_desc&cursor="+calls["next_cursor"].(string), nil, 200)
	if next["items"].([]any)[0].(map[string]any)["sid"] != "root" {
		t.Fatal(next)
	}
	filtered := request(t, s, "/api/calls?machine=m&tool=Codex+CLI&family=GPT&model=gpt-5.4&effort=high&tier=fast&sid=agent&q=VIEW", nil, 200)
	if filtered["total_calls"] != 1.0 {
		t.Fatal(filtered)
	}
	tasks := request(t, s, "/api/tasks?q=profile", nil, 200)
	item := tasks["items"].([]any)[0].(map[string]any)
	if fmt.Sprint(item["service_tiers"]) != "[batch fast standard]" {
		t.Fatal(item)
	}
	if item["root_sid"] != "root" || item["subagent_count"] != 2.0 || item["subagent_tokens"] != 1200000.0 ||
		item["subagent_calls"] != 2.0 || item["cost_total"] != 9.0 || item["cost_tier_extra"] != 2.25 ||
		item["subagent_cost"] != 5.25 || item["subagent_share"] != 0.583333 {
		t.Fatal(item)
	}
	tree := request(t, s, fmt.Sprintf("/api/tasks?machine=m&start=%d", ts+3), nil, 200)
	item = tree["items"].([]any)[0].(map[string]any)
	if item["root_sid"] != "root" || len(item["children"].([]any)) != 3 {
		t.Fatal(item)
	}
	cyclic := request(t, s, "/api/calls?root_sid=y", nil, 200)
	if cyclic["total_rows"] != 2.0 {
		t.Fatal(cyclic)
	}
	grouped := request(t, s, "/api/tasks?machine=m&sort=tokens_desc", nil, 200)
	if grouped["total_tasks"] != 2.0 || grouped["items"].([]any)[1].(map[string]any)["root_sid"] != "x" {
		t.Fatal(grouped)
	}

	// Changing the live price book must reorder calls without another ingest.
	book, err := s.loadPricing()
	if err != nil {
		t.Fatal(err)
	}
	book.Models["gpt-5.4"].TierMultipliers["fast"] = 1
	s.pricingPath = filepath.Join(t.TempDir(), "pricing.json")
	data, _ := json.Marshal(book)
	if err = os.WriteFile(s.pricingPath, data, 0600); err != nil {
		t.Fatal(err)
	}
	repriced := request(t, s, "/api/calls?root_sid=root&sort=cost_desc", nil, 200)
	if repriced["items"].([]any)[0].(map[string]any)["sid"] != "root" {
		t.Fatal(repriced)
	}
}

func TestInvalidQueriesAndCorruptGzip(t *testing.T) {
	s := newTestServer(t, "")
	for _, path := range []string{"usage?days=-1", "range?start=abc", "range?start=3&end=1", "calls?cursor=bad", "calls?limit=201",
		"calls?sort=unknown", "calls?offset=3&cursor=2", "calls?start=1&start_ts=2", "tasks?offset=-1", "tasks?tier=invalid",
		"scrubber?bins=99999", "calls?sid=" + strings.Repeat("x", 1025)} {
		request(t, s, "/api/"+path, nil, 400)
	}
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	gz.Write([]byte(`{"machine":"m","records":[]}`))
	gz.Close()
	b := buf.Bytes()
	b[len(b)-1] ^= 1
	req := httptest.NewRequest("POST", "/api/ingest", bytes.NewReader(b))
	req.Header.Set("Content-Encoding", "gzip")
	w := httptest.NewRecorder()
	s.routes().ServeHTTP(w, req)
	if w.Code != 400 {
		t.Fatalf("corrupt gzip returned %d", w.Code)
	}
	if request(t, s, "/api/health", nil, 200)["machines"] != 0.0 {
		t.Fatal("invalid ingest wrote data")
	}
}

func TestDaylightSavingBuckets(t *testing.T) {
	s := newTestServer(t, "")
	loc, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	s.loc = loc
	for _, tc := range []struct {
		month      time.Month
		day, hours int
	}{{time.March, 8, 23}, {time.November, 1, 25}} {
		start := time.Date(2026, tc.month, tc.day, 0, 0, 0, 0, loc)
		q := query{start: start.Unix(), end: start.AddDate(0, 0, 1).Unix() - 1}
		days := s.buckets(q, 86400)
		hours := s.buckets(q, 3600)
		if len(days) != 1 || days[0].EndTs != q.end || len(hours) != tc.hours {
			t.Fatalf("bad local day %v: %v %v", start, days, hours)
		}
		keys := map[string]bool{}
		for _, h := range hours {
			if keys[h.Key] {
				t.Fatal("duplicate local time bucket", h)
			}
			keys[h.Key] = true
		}
	}
}

func TestSubMicrodollarTotals(t *testing.T) {
	s := newTestServer(t, "")
	ts := time.Now().Unix() - 10
	p := IngestPayload{Machine: "m", Events: []IngestEvent{event(ts, "a", "standard", 1), event(ts+1, "a", "standard", 1)}}
	request(t, s, "/api/ingest", p, 200)
	for _, path := range []string{"/api/calls", "/api/tasks"} {
		doc := request(t, s, path, nil, 200)
		if doc["total_cost"] != 0.000005 {
			t.Fatalf("rounded before aggregation: %v", doc)
		}
	}
	res := request(t, s, "/api/scrubber?bins=1", nil, 200)
	if res["bins"].([]any)[0].(map[string]any)["cost"] != 0.000005 {
		t.Fatal(res)
	}
}
