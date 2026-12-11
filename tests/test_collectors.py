"""Unit tests for TokenGlass collectors, pricing engine, ccusage adapter, and demo pipeline."""

import datetime
import json
import os
import shutil
import tempfile
import unittest
from collections import defaultdict
from unittest import mock

from collectors import claude_code, codex, collect_local, gemini_cli, opencode
from collectors.ccusage_adapter import parse_ccusage_json
from collectors.common import (
    LOCAL_TZ,
    build_dashboard_document,
    compute_cost,
    finalize_records,
    load_pricing,
    lookup_price,
    new_bucket,
    normalize_effort,
    normalize_model,
    parse_iso_ts,
)
from collectors.demo_data import generate_demo_records

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class TestCommonHelpers(unittest.TestCase):
    def test_parse_iso_ts_python39_compatibility(self):
        # Fractional seconds of 1, 3, 6, 9 digits + Z suffix
        t1 = parse_iso_ts("2026-12-01T10:20:30.5Z")
        t3 = parse_iso_ts("2026-12-01T10:20:30.500Z")
        t9 = parse_iso_ts("2026-12-01T10:20:30.500000123+00:00")
        self.assertIsNotNone(t1)
        self.assertAlmostEqual(t1, t3, places=3)
        self.assertAlmostEqual(t1, t9, places=3)
        self.assertIsNone(parse_iso_ts("not-a-timestamp"))

    def test_normalize_effort_five_tiers(self):
        self.assertEqual(normalize_effort("xhigh")[0], "max")
        self.assertEqual(normalize_effort("ultrathink")[0], "max")
        self.assertEqual(normalize_effort("High")[0], "high")
        self.assertEqual(normalize_effort("adaptive")[0], "medium")
        self.assertEqual(normalize_effort("low")[0], "low")
        self.assertEqual(normalize_effort("minimal")[0], "off")
        self.assertEqual(normalize_effort(None)[0], "unset")
        # Numeric token budget mapping
        self.assertEqual(normalize_effort(32000)[0], "max")
        self.assertEqual(normalize_effort(16000)[0], "high")
        self.assertEqual(normalize_effort(8000)[0], "medium")
        self.assertEqual(normalize_effort(2048)[0], "low")

    def test_normalize_model_and_prefix_pricing(self):
        self.assertEqual(normalize_model("anthropic/claude-opus-4.6-20261101"), ("Claude", "claude-opus-4-6"))
        self.assertEqual(normalize_model("gpt-5.3-codex-high"), ("GPT", "gpt-5.3-codex"))
        self.assertEqual(normalize_model("gemini-3.1-pro-preview-11-20"), ("Gemini", "gemini-3.1-pro"))

        pricing = load_pricing(ROOT_DIR)["models"]
        self.assertIsNotNone(lookup_price("claude-opus-4-6-custom-snap", pricing))
        self.assertIsNone(lookup_price("brand-new-unknown-model", pricing))

        c = compute_cost({
            "model": "claude-opus-4-6",
            "input_uncached": 1_000_000,
            "cache_write_5m": 0,
            "cache_write_1h": 0,
            "cache_read": 2_000_000,
            "output": 100_000,
            "reasoning": 40_000,
        }, pricing)
        self.assertTrue(c["priced"])
        self.assertAlmostEqual(c["cost_total"], 8.5, places=4)
        self.assertAlmostEqual(c["cost_reasoning"], 1.0, places=4)
        self.assertAlmostEqual(c["cost_saved"], 9.0, places=4)


class TestCollectorsWithAnonymizedFixtures(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="tokenglass-test-")
        self.now = datetime.datetime.now(LOCAL_TZ)
        self.ts_iso = self.now.isoformat()
        self.today = self.now.strftime("%Y-%m-%d")
        self.cutoff = (self.now - datetime.timedelta(days=7)).timestamp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_claude_code_streaming_dedup_and_anonymize(self):
        proj = os.path.join(self.tmp, ".claude-alice@example.com", "projects", "demo-repo")
        os.makedirs(proj)
        fp = os.path.join(proj, "sess-001.jsonl")
        # Two streaming chunks with the SAME (requestId, message.id): collector must keep max output_tokens (300) only once
        lines = [
            {
                "timestamp": self.ts_iso,
                "requestId": "req_1",
                "sessionId": "sess_a",
                "thinkingMetadata": {"effort": "high"},
                "message": {
                    "id": "msg_1",
                    "model": "claude-opus-4-6-20261101",
                    "usage": {"input_tokens": 1000, "cache_read_input_tokens": 5000, "output_tokens": 120},
                },
            },
            {
                "timestamp": self.ts_iso,
                "requestId": "req_1",
                "sessionId": "sess_a",
                "thinkingMetadata": {"effort": "high"},
                "message": {
                    "id": "msg_1",
                    "model": "claude-opus-4-6-20261101",
                    "usage": {
                        "input_tokens": 1000,
                        "cache_read_input_tokens": 5000,
                        "output_tokens": 300,
                        "output_tokens_details": {"thinking_tokens": 110},
                    },
                },
            },
        ]
        with open(fp, "w", encoding="utf-8") as f:
            for obj in lines:
                f.write(json.dumps(obj) + "\n")

        buckets = defaultdict(new_bucket)
        notes = []
        claude_code.collect(buckets, self.cutoff, notes, home_dir=self.tmp)
        recs = finalize_records(buckets, self.today)
        self.assertEqual(len(recs), 1)
        r = recs[0]
        self.assertEqual(r["calls"], 1)
        self.assertEqual(r["output"], 300)
        self.assertEqual(r["reasoning"], 110)
        self.assertEqual(r["effort"], "high")
        self.assertNotIn("example", r["account"])
        self.assertNotIn("alice", r["account"])

    def test_claude_code_permission_denied_guard(self):
        proj = os.path.join(self.tmp, ".claude", "projects")
        os.makedirs(proj)
        buckets = defaultdict(new_bucket)
        notes = []
        with mock.patch("os.listdir", side_effect=PermissionError("macOS TCC")):
            claude_code.collect(buckets, self.cutoff, notes, home_dir=self.tmp)
        self.assertTrue(any(n.startswith("permission_denied:") for n in notes))

    def test_codex_delta_and_effort_extraction(self):
        sdir = os.path.join(self.tmp, ".codex", "sessions", "2026")
        os.makedirs(sdir)
        fp = os.path.join(sdir, "rollout-1.jsonl")
        events = [
            {"type": "session_meta", "payload": {"session_id": "cx-1", "model": "gpt-5.4"}},
            {"type": "turn_context", "payload": {"collaboration_mode": {"settings": {"reasoning_effort": "xhigh"}}}},
            {
                "type": "event_msg",
                "timestamp": self.ts_iso,
                "payload": {
                    "type": "token_count",
                    "info": {"total_token_usage": {"input_tokens": 10000, "cached_input_tokens": 8000, "output_tokens": 600, "reasoning_output_tokens": 350}},
                },
            },
            {
                "type": "event_msg",
                "timestamp": self.ts_iso,
                "payload": {
                    "type": "token_count",
                    "info": {"total_token_usage": {"input_tokens": 15000, "cached_input_tokens": 12000, "output_tokens": 1000, "reasoning_output_tokens": 600}},
                },
            },
        ]
        with open(fp, "w", encoding="utf-8") as f:
            for e in events:
                f.write(json.dumps(e) + "\n")

        buckets = defaultdict(new_bucket)
        notes = []
        codex.collect(buckets, self.cutoff, notes, home_dir=self.tmp)
        recs = finalize_records(buckets, self.today)
        self.assertEqual(len(recs), 1)
        r = recs[0]
        self.assertEqual(r["calls"], 2)
        self.assertEqual(r["input_uncached"], 3000)  # 15000 total - 12000 cached
        self.assertEqual(r["cache_read"], 12000)
        self.assertEqual(r["output"], 1000)
        self.assertEqual(r["reasoning"], 600)
        self.assertEqual(r["effort"], "max")

    def test_gemini_cli_and_opencode(self):
        gdir = os.path.join(self.tmp, ".gemini", "tmp", "hash1", "chats")
        os.makedirs(gdir)
        with open(os.path.join(gdir, "session-abc.json"), "w", encoding="utf-8") as f:
            json.dump({
                "sessionId": "g-1",
                "messages": [{
                    "timestamp": self.ts_iso,
                    "model": "gemini-3.1-pro",
                    "thinkingLevel": "high",
                    "tokens": {"input": 5000, "cached": 4000, "output": 800, "thoughts": 300},
                }],
            }, f)

        odir = os.path.join(self.tmp, ".local", "share", "opencode", "storage", "message", "ses_1")
        os.makedirs(odir)
        with open(os.path.join(odir, "msg_1.json"), "w", encoding="utf-8") as f:
            json.dump({
                "sessionID": "ses_1",
                "modelID": "deepseek-reasoner",
                "reasoningEffort": "high",
                "time": {"completed": self.ts_iso},
                "tokens": {"input": 2000, "output": 400, "reasoning": 250, "cache": {"read": 8000, "write": 0}},
            }, f)

        recs, _, notes, _ = collect_local(days=7, home_dir=self.tmp)
        self.assertEqual(notes, [])
        tools = {r["tool"] for r in recs}
        self.assertIn("Gemini CLI", tools)
        self.assertIn("OpenCode", tools)

    def test_ccusage_adapter_and_demo_pipeline(self):
        sample = json.dumps({
            "daily": [
                {
                    "date": self.today,
                    "modelBreakdowns": [
                        {
                            "modelName": "claude-sonnet-4-6",
                            "inputTokens": 50000,
                            "outputTokens": 12000,
                            "cacheCreationTokens": 20000,
                            "cacheReadTokens": 400000,
                        }
                    ],
                }
            ]
        })
        buckets = defaultdict(new_bucket)
        n = parse_ccusage_json(sample, buckets)
        self.assertEqual(n, 1)

        pricing = load_pricing(ROOT_DIR)
        demo_recs, demo_machines = generate_demo_records(days=30, seed=42)
        doc = build_dashboard_document(demo_recs, demo_machines, pricing, days=30)
        self.assertEqual(doc["schema_version"], 1)
        self.assertEqual(len(doc["machines"]), 3)
        self.assertGreater(len(doc["records"]), 50)
        self.assertTrue(all(r["priced"] for r in doc["records"]))


if __name__ == "__main__":
    unittest.main()
