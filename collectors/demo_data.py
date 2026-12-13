"""Deterministic, 100% synthetic multi-machine demo dataset for TokenGlass.

Used by `python3 cli.py demo`, `python3 cli.py export --demo`, and README showcase screenshots.
Contains zero real personal usage records or private identifiers.
"""

import datetime
import math
import random
from collections import defaultdict

from .common import (LOCAL_TZ, add_rec, finalize_events, finalize_records, new_bucket,
                     register_session, session_chain)

DEMO_MACHINES = [
    {"id": "macbook-pro", "label": "MacBook Pro", "icon": "macbook", "status": "ok", "ok": True, "notes": []},
    {"id": "mac-studio", "label": "Mac Studio", "icon": "macmini", "status": "ok", "ok": True, "notes": []},
    {"id": "linux-cloud", "label": "Cloud Runner", "icon": "cloud", "status": "ok", "ok": True, "notes": []},
]

# (tool, family, model, base_weight, cache_ratio, effort_weights, reasoning_share)
DEMO_PROFILES = [
    ("Claude App", "Claude", "claude-opus-4-6", 1.35, 0.945, [("max", 0.30), ("high", 0.48), ("medium", 0.17), ("low", 0.05)], 0.34),
    ("Claude Code CLI", "Claude", "claude-sonnet-4-6", 1.05, 0.925, [("high", 0.38), ("medium", 0.44), ("low", 0.14), ("off", 0.04)], 0.22),
    ("Claude SDK", "Claude", "claude-haiku-4-5", 0.38, 0.890, [("low", 0.55), ("off", 0.35), ("unset", 0.10)], 0.06),
    ("Codex App", "GPT", "gpt-5.4", 1.10, 0.935, [("max", 0.28), ("high", 0.44), ("medium", 0.22), ("low", 0.06)], 0.38),
    ("Codex CLI", "GPT", "gpt-5.3-codex", 0.88, 0.920, [("high", 0.42), ("medium", 0.42), ("low", 0.12), ("off", 0.04)], 0.29),
    ("Codex Exec", "GPT", "gpt-5.4-mini", 0.42, 0.880, [("medium", 0.40), ("low", 0.42), ("off", 0.18)], 0.14),
    ("Gemini CLI", "Gemini", "gemini-3.1-pro", 0.72, 0.910, [("high", 0.46), ("medium", 0.36), ("low", 0.14), ("unset", 0.04)], 0.31),
    ("Gemini CLI", "Gemini", "gemini-3-flash", 0.50, 0.885, [("medium", 0.36), ("low", 0.44), ("off", 0.20)], 0.12),
    ("OpenCode", "Other", "deepseek-reasoner", 0.36, 0.865, [("high", 0.58), ("medium", 0.32), ("low", 0.10)], 0.41),
]

EFFORT_OUTPUT_MULT = {
    "max": 1.65,
    "high": 1.25,
    "medium": 0.95,
    "low": 0.65,
    "off": 0.42,
    "unset": 0.75,
}

EFFORT_REAS_MULT = {
    "max": 1.55,
    "high": 1.22,
    "medium": 0.88,
    "low": 0.42,
    "off": 0.0,
    "unset": 0.18,
}


TASKS = [
    ("Refactor SQLite WAL ingest pipeline", ["code-reviewer", "test-runner", "perf-profiler"]),
    ("Upgrade Liquid Glass precision time scrubber", ["interaction-designer", "accessibility-reviewer"]),
    ("Reduce cold starts in the worker pool", ["benchmark-runner"]),
    ("Trace a cache invalidation regression", ["log-analyzer", "test-runner"]),
    ("Make release artifacts reproducible", ["build-verifier"]),
    ("Add keyboard navigation to the call log", []),
    ("Audit query plans for large workspaces", ["index-reviewer"]),
    ("Improve error messages for failed imports", []),
    ("Document the telemetry API", []),
]


def _tier(rng, model, family):
    n = rng.random()
    if model == "claude-opus-4-6" and n < 0.055:
        return "ultrafast"
    if (family == "GPT" or model == "claude-opus-4-6") and n < 0.20:
        return "fast"
    if family in ("GPT", "Gemini") and n > 0.94:
        return "flex"
    if family != "Other" and 0.90 < n <= 0.94:
        return "batch"
    return "standard"


def generate_demo_data(days=180, seed=20261211, tz=None, include_titles=True):
    """Derive both views from the same individual synthetic calls."""
    tz = tz or LOCAL_TZ
    now = datetime.datetime.now(tz)
    rng = random.Random(seed)
    result = dict(records=[], events=[], sessions=[], machines=[dict(m) for m in DEMO_MACHINES])
    for machine, weight in zip(DEMO_MACHINES, (1.0, 0.55, 0.35)):
        mid = machine["id"]
        buckets, events, sessions = defaultdict(new_bucket), defaultdict(new_bucket), {}
        for offset in range(days):
            day = (now - datetime.timedelta(days=offset)).replace(hour=0, minute=0, second=0, microsecond=0)
            date = day.date().isoformat()
            start = int(day.timestamp())
            end = int((day + datetime.timedelta(days=1)).timestamp()) - 1 if offset else int(now.timestamp())
            intensity = weight * (1 + 0.34 * math.sin(offset * 0.29)) * (1 - 0.45 * offset / days)
            if day.weekday() >= 5:
                intensity *= 0.55
            for i, (tool, family, model, base, hit, efforts, share) in enumerate(DEMO_PROFILES):
                if (offset > 6 or weight < 1) and rng.random() > 0.38 + 0.36 * base * weight:
                    continue
                title, agents = TASKS[(i + offset) % len(TASKS)]
                root = f"demo:{mid}:{date}:{i}"
                for n, name in enumerate([title] + agents):
                    register_session(sessions, f"{root}:{n}" if n else root, tool,
                                     name if include_titles else "", parent_sid=root if n else "")
                count = max(4 + len(agents), int(rng.uniform(12, 32) * base * intensity))
                if offset < 7 and weight == 1:
                    count = max(count, 22)
                effort = rng.choices([k for k, _ in efforts], weights=[w for _, w in efforts])[0]
                for j in range(count):
                    # Active tasks extend to the current second, even just after midnight.
                    if not offset and (j < 5 or j % 3 == 0):
                        ts = max(start, end - (j * 137 if j < 5 else rng.randrange(10800)) - i * 7)
                    else:
                        ts = start + int((end - start) * rng.triangular(0, 1, 0.65))
                    child = j if j <= len(agents) else (rng.randint(0, len(agents)) if rng.random() < 0.55 else 0)
                    sid = f"{root}:{child}" if child else root
                    total = rng.randint(24000, 148000)
                    cr = int(total * (hit + rng.uniform(-0.09, 0.02)))
                    fresh = total - cr
                    cw5, cw1 = (int(fresh * 0.52), int(fresh * 0.11)) if family == "Claude" else (0, 0)
                    out = int(rng.randint(160, 2600) * EFFORT_OUTPUT_MULT[effort])
                    reasoning = int(out * share * EFFORT_REAS_MULT[effort])
                    add_rec(buckets, date, tool, "default", family, model, effort, sid, 1,
                            fresh - cw5 - cw1, cw5, cw1, cr, out, reasoning,
                            service_tier=_tier(rng, model, family), events=events, ts=ts)
        for key, rows in (("records", finalize_records(buckets)), ("events", finalize_events(events)),
                          ("sessions", session_chain(sessions, sessions))):
            for row in rows:
                row["machine"] = mid
                if key != "sessions":
                    row["machine_label"] = machine["label"]
            result[key].extend(rows)
    return result


def generate_demo_records(days=180, seed=20261211, tz=None):
    data = generate_demo_data(days, seed, tz)
    return data["records"], data["machines"]
