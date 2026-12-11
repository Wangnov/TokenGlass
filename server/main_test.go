package main

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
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
	if resp.SchemaVersion != 1 {
		t.Fatalf("expected schema_version=1, got %d", resp.SchemaVersion)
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
