"""Unit tests for TokenGlass collectors, pricing engine, ccusage adapter, and demo pipeline."""

import contextlib
import datetime
import gzip
import io
import json
import os
import shutil
import sqlite3
import subprocess
import tempfile
import threading
import urllib.error
import urllib.request
from pathlib import Path
import unittest
from collections import defaultdict
from unittest import mock

import cli
from collectors import claude_code, codex, collect_local, collect_local_full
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
    normalize_service_tier,
    register_session,
    session_chain,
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
        proj = os.path.join(self.tmp, ".claude-" + "@".join(("alice", "example.invalid")), "projects", "demo-repo")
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
        self.assertEqual(doc["schema_version"], 2)
        self.assertEqual(len(doc["machines"]), 3)
        self.assertGreater(len(doc["records"]), 50)
        self.assertTrue(all(r["priced"] for r in doc["records"]))


class TestV2(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="tg-fixture-")
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.now = int(datetime.datetime.now(LOCAL_TZ).timestamp())
        self.pricing = load_pricing(ROOT_DIR)

    def write(self, name, data):
        path = self.home / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(data, list):
            text = "".join(json.dumps(obj) + "\n" for obj in data)
        else:
            text = json.dumps(data)
        path.write_text(text, encoding="utf-8")
        return path

    def scan(self, titles=True):
        return collect_local_full(days=7, home_dir=self.home, include_titles=titles,
                                  machine={"id": "test", "label": "Test", "icon": "linux"})

    def test_tiers_and_title_chain(self):
        self.assertEqual(normalize_service_tier("standard", "ultra-fast"), "ultrafast")
        self.assertEqual(normalize_service_tier("priority"), "fast")
        self.assertEqual(normalize_service_tier("unknown"), "standard")
        for model, tier, mult in (("claude-opus-4-6-snapshot", "fast", 6),
                                  ("claude-sonnet-4-6", "fast", 1),
                                  ("gpt-5.4", "fast", 2), ("gpt-5.4", "flex", 0.5),
                                  ("gemini-3-flash", "batch", 0.5)):
            costs = compute_cost(dict(model=model, service_tier=tier, input_uncached=1000000,
                                      cache_read=1000000, reasoning=10000), self.pricing["models"])
            self.assertEqual(costs["tier_multiplier"], mult)
            self.assertAlmostEqual(costs["cost_base"] * mult, costs["cost_total"])
            self.assertAlmostEqual(costs["cost_total"] - costs["cost_base"], costs["cost_tier_extra"])
        costs = compute_cost(dict(model="future", service_tier="fast", output=1), {})
        self.assertFalse(costs["priced"])
        self.assertEqual(costs["cost_base"], 0)
        sessions = {}
        register_session(sessions, "a", "Codex CLI", "Top", parent_sid="b", title_priority=3)
        register_session(sessions, "a", "Codex CLI", "Fallback")
        register_session(sessions, "b", "Codex CLI", parent_sid="a")
        result = session_chain(sessions, ["b"])
        self.assertEqual(len(result), 2)
        self.assertEqual(result[0]["title"], "Top")
        self.assertNotIn("title_priority", result[0])

    def claude(self, name, **kw):
        return dict(sessionId=name, requestId=name, timestamp=self.now, message={
            "model": "claude-opus-4-6", "id": name, "usage": {"speed": "fast", "output_tokens": 10}}, **kw)

    def test_claude_desktop_index_late_titles_subagents_and_cowork(self):
        d = "Library/Application Support/Claude/"
        p = ".claude/projects/sample/"
        self.write(d + "claude-code-sessions/a/b/thread.json",
                   dict(cliSessionId="root", cwd="/work", title="Desktop rename", lastActivityAt=self.now + 100))
        self.write(p + "root.jsonl", [self.claude("root"), dict(type="custom-title", customTitle="Old")])
        self.write(p + "root/subagents/review.jsonl", [self.claude("review"), dict(type="agent-name", agentName="Reviewer")])
        self.write(p + "sessions-index.json", {"entries": [{"sessionId": "index", "summary": "Indexed", "projectPath": "/repo"}]})
        self.write(p + "index.jsonl", [dict(type="user", message=dict(content="prompt")), self.claude("index", promptSource="sdk")])
        for kind, key in (("custom-title", "customTitle"), ("ai-title", "aiTitle"), ("summary", "summary")):
            self.write(p + kind + ".jsonl", [self.claude(kind, entrypoint="cli")] + [{}] * 90 +
                       [{"type": kind, key: "Stale"}, {"type": kind, key: "New " + key}])
        cowork = self.claude("separate")
        cowork["_audit_timestamp"] = cowork.pop("timestamp")
        dup = self.claude("root")
        dup["request_id"] = dup.pop("requestId")
        self.write(d + "local-agent-mode-sessions/room/audit.jsonl", [dup, cowork, cowork])
        data = self.scan()
        self.assertEqual(data["notes"], [])
        self.assertEqual(sum(e["calls"] for e in data["events"]), 7)
        self.assertEqual({e["service_tier"] for e in data["events"]}, {"fast"})
        meta = {s["title"]: s for s in data["sessions"]}
        self.assertEqual(meta["Reviewer"]["parent_sid"], meta["Desktop rename"]["sid"])
        self.assertEqual(meta["Reviewer"]["tool"], "Claude App")
        self.assertEqual(meta["Desktop rename"]["cwd"], "/work")
        self.assertEqual(meta["Indexed"]["tool"], "Claude SDK")
        self.assertEqual(meta["Indexed"]["cwd"], "/repo")
        for field in ("customTitle", "aiTitle", "summary"):
            self.assertEqual(meta["New " + field]["tool"], "Claude Code CLI")
        self.assertEqual(sum(e["account"] == "Cowork" for e in data["events"]), 1)
        hidden = self.scan(False)
        self.assertTrue(all(not m["cwd"] and not m["title"] for m in hidden["sessions"]))
        self.assertEqual({m["sid"]: m["parent_sid"] for m in hidden["sessions"]},
                         {m["sid"]: m["parent_sid"] for m in data["sessions"]})
        self.assertNotIn("review", json.dumps(hidden))

    def test_claude_prompt_guard_and_io_error(self):
        rows = [dict(type="user", isMeta=True, message=dict(content="ignored")),
                dict(type="user", message=dict(content="<command-name>status</command-name>")),
                dict(type="user", message=dict(content="<local-command-stdout>secret")),
                dict(type="user", message=dict(content=[{"type": "text", "text": "A  useful\nprompt"}])),
                self.claude("id", turnOrigin="sdk")]
        self.write(".claude/projects/p/id.jsonl", rows)
        session = self.scan()["sessions"][0]
        self.assertEqual(session["title"], "A useful prompt")
        self.assertEqual(session["tool"], "Claude SDK")
        with mock.patch("os.listdir", side_effect=OSError("interrupted")):
            self.assertTrue(any(n.startswith("collector_error:") for n in self.scan()["notes"]))

    def usage(self, count, last=None):
        info = {}
        for key, value in (("total_token_usage", count), ("last_token_usage", last)):
            if value is not None:
                info[key] = dict(input_tokens=value * 100, cached_input_tokens=value * 60,
                                 cache_write_input_tokens=value * 10, output_tokens=value)
        return dict(type="event_msg", timestamp=self.now, payload=dict(type="token_count", info=info))

    def test_codex_archive_names_parent_chain_and_tier_reset(self):
        self.write(".codex/session_index.jsonl", [
            dict(id="top", thread_name="Before", updated_at=self.now - 5),
            dict(id="top", thread_name="Renamed", updated_at=self.now),
            dict(id="top", thread_name="Stale", updated_at=self.now - 2)])
        with contextlib.closing(sqlite3.connect(self.home / ".codex/state_1.sqlite")) as db:
            db.executescript("""
              CREATE TABLE threads (id TEXT, name TEXT, title TEXT, cwd TEXT, parent_thread_id TEXT,
                                    attached_thread_parent_id TEXT, agent_nickname TEXT, agent_role TEXT, originator TEXT);
              INSERT INTO threads VALUES('top','Old','Prompt','/project','','','','','Codex Desktop');
              INSERT INTO threads VALUES('parent','Named','Prompt','','','top','','','');
              INSERT INTO threads VALUES('leaf','','','','parent','','Runner','','');
            """)
        rows = [dict(type="session_meta", payload=dict(id="leaf", service_tier="priority", model="gpt-5.4")),
                self.usage(20, 2), self.usage(20, 2),
                dict(type="event_msg", payload=dict(type="thread_settings_applied",
                                                    thread_settings=dict(service_tier=None))),
                self.usage(23, 3), self.usage(None, 1)]
        self.write(".codex/archived_sessions/thread.jsonl", rows)
        data = self.scan()
        self.assertEqual(data["notes"], [])
        self.assertEqual(len(data["events"]), 2)
        self.assertEqual(sum(e["calls"] for e in data["events"]), 3)
        self.assertEqual({e["service_tier"]: e["input_uncached"] for e in data["events"]},
                         {"fast": 60, "standard": 120})
        names = {s["title"]: s for s in data["sessions"]}
        self.assertEqual(names["Renamed"]["cwd"], "/project")
        self.assertEqual(names["Runner"]["parent_sid"], names["Named"]["sid"])
        self.assertEqual(names["Named"]["parent_sid"], names["Renamed"]["sid"])
        self.assertEqual({e["tool"] for e in data["events"]}, {"Codex App"})
        hidden = self.scan(False)
        self.assertNotIn("Renamed", json.dumps(hidden))
        self.assertNotIn("/project", json.dumps(hidden))
        self.assertEqual(sum(bool(s["parent_sid"]) for s in hidden["sessions"]), 2)

    def test_codex_zstd_missing_bad_and_valid(self):
        fp = self.write(".codex/sessions/one.jsonl.zst", [])
        with mock.patch("shutil.which", return_value=None):
            self.assertTrue(self.scan()["notes"][0].startswith("collector_error:codex-zstd"))
        if shutil.which("zstd"):
            fp.write_bytes(b"invalid archive")
            self.assertTrue(self.scan()["notes"][0].startswith("collector_error:codex-zstd"))
            for i in range(3):
                rows = [dict(type="session_meta", payload=dict(id=str(i), originator="codex_exec")), self.usage(1)]
                path = self.write(".codex/sessions/" + str(i) + ".jsonl", rows)
                dest = fp if i == 0 else path.with_suffix(".jsonl.zst")
                dest.write_bytes(subprocess.check_output(["zstd", "-qc", str(path)]))
                path.unlink()
            data = self.scan()
            self.assertEqual(data["notes"], [])
            self.assertEqual(len(data["events"]), 3)
            self.assertEqual({e["tool"] for e in data["events"]}, {"Codex Exec"})

    def test_push_segment_boundaries_and_safety(self):
        args = cli.build_parser().parse_args(["push", "--days", "62", "--token", "test", "--no-titles",
                                              "--url", "https://example.com"])
        data = self.scan()
        first = datetime.datetime.now(LOCAL_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
        data.update(min_date=first.date().isoformat(), min_ts=int(first.timestamp()),
                    sessions=[dict(sid="a", parent_sid=""), dict(sid="b", parent_sid="a")])
        for offset in (0, 29, 30, 60):
            day = first + datetime.timedelta(days=offset)
            data["events"].append(dict(ts=int(day.timestamp()), sid="b"))
            data["records"].append(dict(date=day.date().isoformat(), sids=["b"]))
        for note in ("", "permission_denied:test", "collector_error:test"):
            data["notes"] = [note] if note else []
            with mock.patch("cli.collect_local_full", return_value=data) as scan, mock.patch("urllib.request.urlopen") as post, \
                    contextlib.redirect_stderr(io.StringIO()) as stderr, contextlib.redirect_stdout(io.StringIO()):
                post.return_value.__enter__.return_value.read.return_value = b"{}"
                cli.cmd_push(args)
            self.assertFalse(scan.call_args.kwargs["include_titles"])
            chunks = [json.loads(gzip.decompress(call.args[0].data)) for call in post.call_args_list]
            self.assertEqual([len(c["events"]) for c in chunks], [2, 1, 1])
            self.assertTrue(all(len(c["sessions"]) == 2 for c in chunks))
            if note:
                self.assertIn("WARNING", stderr.getvalue())
                for c in chunks:
                    self.assertFalse(set(c) & {"min_date", "max_date", "min_ts", "max_ts"})
            else:
                self.assertEqual(chunks[0]["max_ts"] + 1, chunks[1]["min_ts"])
                self.assertEqual(chunks[1]["min_date"], data["records"][2]["date"])
        data["events"] = [data["events"][0]] * 45001
        self.assertEqual(len(list(cli._push_chunks(data, 32, False))), 2)

    def test_demo_live_http_api(self):
        args = cli.build_parser().parse_args(["serve", "--demo", "--days", "14"])
        doc = cli._load_or_collect(args, self.pricing)
        events = doc["events"]
        self.assertEqual(len({e["tool"] for e in events}), 8)
        self.assertEqual({e["service_tier"] for e in events}, set(self.pricing["service_tiers"]))
        self.assertTrue(0.07 < sum(e["service_tier"] == "fast" for e in events) / len(events) < 0.13)
        self.assertEqual(sum(e["calls"] for e in events), sum(r["calls"] for r in doc["records"]))
        server = cli._make_server(doc, None, "127.0.0.1", 0)
        self.addCleanup(server.server_close)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)

        def get(route, post=False):
            url = f"http://127.0.0.1:{server.server_port}/api/{route}"
            with urllib.request.urlopen(url, data=b"" if post else None, timeout=5) as response:
                return json.load(response)

        self.assertTrue(get("health")["ok"] and get("refresh", True)["ok"])
        usage = get("usage?days=7")
        self.assertTrue(usage["has_event_store"])
        self.assertEqual(len(usage["dates"]), 7)
        self.assertNotIn("sessions", usage)
        end = usage["max_event_ts"]
        window = f"start_ts={end - 10800}&end_ts={end}"
        recent = get("range?" + window)
        self.assertEqual(recent["bucket_sec"], 900)
        scrub = get("scrubber?bins=48&" + window)
        self.assertEqual(len(scrub["bins"]), 48)
        calls = get("calls?sort=cost_desc&limit=2&" + window)
        self.assertGreater(calls["total_calls"], 10)
        self.assertEqual(calls["total_tokens"], sum(b["tokens"] for b in scrub["bins"]))
        self.assertEqual(calls["total_tokens"], sum(r["total_tokens"] for r in recent["records"]))
        self.assertGreaterEqual(calls["items"][0]["cost_total"], calls["items"][1]["cost_total"])
        self.assertEqual(get("calls?cursor=" + calls["next_cursor"])["offset"], 2)
        tasks = get("tasks?q=SQLite&" + window)
        task = next(t for t in tasks["items"] if t["subagent_count"] == 3)
        logged = get("calls?root_sid=" + task["root_sid"] + "&" + window)
        self.assertEqual(task["service_tiers"], sorted({e["service_tier"] for e in logged["items"]}))
        self.assertEqual(logged["total_tokens"], task["total_tokens"])
        self.assertEqual(logged["total_cost"], task["cost_total"])
        for invalid in ("range?start=bad", "calls?limit=0", "tasks?cursor=-1", "calls?tier=invalid",
                        "calls?cursor=1&offset=1", "scrubber?bins=10000", "calls?sort=invalid"):
            with self.assertRaises(urllib.error.HTTPError) as cm:
                get(invalid)
            self.assertEqual(cm.exception.code, 400)
            cm.exception.close()

    def test_local_api_no_titles_and_daily_fallback(self):
        self.write(".gemini/chats/session-1.json", dict(
            sessionId="original", title="Hidden", cwd="/work", messages=[
                dict(timestamp=self.now, service_tier="flex", tokens=dict(input=120, output=40))]))
        self.write(".local/share/opencode/storage/message/s/one.json", dict(
            sessionID="original", title="Hidden", cwd="/work", service_tier="batch",
            timestamp=self.now, modelID="deepseek-chat", tokens=dict(input=17, output=2)))
        args = cli.build_parser().parse_args(["serve", "--no-titles"])
        with mock.patch("os.path.expanduser", return_value=str(self.home)):
            doc = cli._load_or_collect(args, self.pricing)
        self.assertEqual({e["service_tier"] for e in doc["events"]}, {"flex", "batch"})
        self.assertTrue(all(s["title"] == s["cwd"] == "" for s in doc["sessions"]))
        self.assertNotIn("original", json.dumps(doc["events"]))
        api = cli.MemoryAPI(doc)
        self.assertEqual(api.query("calls", "model=deepseek-chat&tier=batch")["total_tokens"], 19)
        self.assertEqual(api.query("tasks")["total_calls"], 2)
        daily = cli.MemoryAPI(api.query("usage"))
        self.assertFalse(daily.query("usage")["has_event_store"])
        self.assertEqual(daily.query("range")["source"], "daily_fallback")
        self.assertEqual(sum(b["tokens"] for b in daily.query("scrubber")["bins"]), 179)
        self.assertFalse(daily.query("range", f"start={self.now}&end={self.now}")["records"])

    def test_memory_api_cycles_and_rounding(self):
        data = self.scan()
        machines = [data["meta"]]
        doc = build_dashboard_document([], machines, self.pricing)
        doc["sessions"] = [dict(sid="a", parent_sid="b"), dict(sid="b", parent_sid="a")]
        doc["events"] = [dict(machine="test", machine_label="Test", sid=sid, ts=self.now, tool="Codex App",
                              account="default", model="gpt-5.4", family="GPT", effort="high", effort_raw="high",
                              service_tier="standard", calls=1, input_uncached=1, cache_read=0, cache_write_5m=0,
                              cache_write_1h=0, output=0, reasoning=0) for sid in ("b", "a")]
        api = cli.MemoryAPI(doc)
        calls = api.query("calls", "root_sid=a&sort=cost_desc")
        self.assertEqual(calls["total_cost"], 0.000005)
        self.assertEqual(calls["items"][0]["cost_total"], 0.000003)
        task = api.query("tasks")["items"][0]
        self.assertEqual(task["root_sid"], "a")
        self.assertEqual(task["cost_total"], calls["total_cost"])
        self.assertEqual(task["subagent_share"], 0.5)

    def test_corrupt_files_do_not_clear_other_collectors(self):
        self.write(".codex/sessions/a.jsonl", [dict(type="session_meta", payload={"id": "ok"}), self.usage(1)])
        self.write(".codex/sessions/b.jsonl", []).write_bytes(b"broken json")
        self.write(".claude/projects/log.jsonl", [self.claude("ok")])
        self.write(".gemini/chats/session-bad.json", {}).write_bytes(b"{")
        data = self.scan()
        self.assertEqual({e["tool"] for e in data["events"]}, {"Codex CLI", "Claude Code CLI"})
        self.assertEqual(len(data["notes"]), 2)
        self.assertTrue(all(n.startswith("collector_error:") for n in data["notes"]))
        self.assertNotIn(str(self.home), json.dumps(data))

    def test_export_protects_unrelated_directories(self):
        other = self.write("existing/file.json", {"preserve": True})
        for out in (other.parent, Path(cli.WEB_DIR) / "nested"):
            args = cli.build_parser().parse_args(["export", "--demo", "--days", "1", "--out", str(out)])
            with self.assertRaises(ValueError):
                cli.cmd_export(args)
        self.assertTrue(other.is_file())

    def test_static_export_allowlist_and_no_titles(self):
        marker = "private-example-value"
        args = cli.build_parser().parse_args(["serve", "--demo", "--days", "1", "--no-titles"])
        doc = cli._load_or_collect(args, self.pricing)
        self.assertTrue(all(not s["title"] and not s["cwd"] for s in doc["sessions"]))
        doc.update(prompt=marker, extra=marker, pricing={"note": marker})
        doc["sessions"][0].update(title=marker, cwd="/work/" + marker)
        doc["machines"][0].update(notes=[marker], label=marker)
        doc["records"][0].update(title=marker, cwd=marker, effort_raw=marker, account=marker, model=marker)
        src = self.write("in.json", doc)
        out = self.home / "dist"
        args = cli.build_parser().parse_args(["export", "--input", str(src), "--out", str(out)])
        with contextlib.redirect_stdout(io.StringIO()):
            cli.cmd_export(args)
        self.assertIn('data-static="true"', (out / "index.html").read_text(encoding="utf-8"))
        raw = (out / "data/usage.json").read_text(encoding="utf-8")
        self.assertNotIn(marker, raw)
        self.assertFalse(json.loads(raw)["has_event_store"])
        self.assertFalse(set(json.loads(raw)) & {"events", "sessions"})


if __name__ == "__main__":
    unittest.main()
