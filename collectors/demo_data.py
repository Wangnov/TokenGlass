"""Deterministic, 100% synthetic multi-machine demo dataset for TokenGlass.

Used by `python3 cli.py demo`, `python3 cli.py export --demo`, and README showcase screenshots.
Contains zero real personal usage records or private identifiers.
"""

import datetime
import math
import random
from collections import defaultdict

from .common import LOCAL_TZ, add_rec, finalize_records, new_bucket

DEMO_MACHINES = [
    {"id": "macbook-pro", "label": "MacBook Pro", "icon": "macbook", "status": "ok", "ok": True, "notes": []},
    {"id": "mac-studio", "label": "Mac Studio", "icon": "macmini", "status": "ok", "ok": True, "notes": []},
    {"id": "linux-cloud", "label": "Cloud Runner", "icon": "cloud", "status": "ok", "ok": True, "notes": []},
]

# (tool, family, model, base_weight, cache_ratio, effort_weights, reasoning_share)
DEMO_PROFILES = [
    ("Claude Code", "Claude", "claude-opus-4-6", 1.35, 0.945, [("max", 0.30), ("high", 0.48), ("medium", 0.17), ("low", 0.05)], 0.34),
    ("Claude Code", "Claude", "claude-sonnet-4-6", 1.05, 0.925, [("high", 0.38), ("medium", 0.44), ("low", 0.14), ("off", 0.04)], 0.22),
    ("Claude Code", "Claude", "claude-haiku-4-5", 0.38, 0.890, [("low", 0.55), ("off", 0.35), ("unset", 0.10)], 0.06),
    ("Codex", "GPT", "gpt-5.4", 1.10, 0.935, [("max", 0.28), ("high", 0.44), ("medium", 0.22), ("low", 0.06)], 0.38),
    ("Codex", "GPT", "gpt-5.3-codex", 0.88, 0.920, [("high", 0.42), ("medium", 0.42), ("low", 0.12), ("off", 0.04)], 0.29),
    ("Codex", "GPT", "gpt-5.4-mini", 0.42, 0.880, [("medium", 0.40), ("low", 0.42), ("off", 0.18)], 0.14),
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


def _weighted_choice(rng, pairs):
    total = sum(w for _, w in pairs)
    r = rng.random() * total
    acc = 0.0
    for val, w in pairs:
        acc += w
        if r <= acc:
            return val
    return pairs[-1][0]


def generate_demo_records(days=180, seed=20261211, tz=None):
    """Return (records, machines) for a crisp, realistic multi-machine AI coding showcase."""
    tz = tz or LOCAL_TZ
    now = datetime.datetime.now(tz)
    rng = random.Random(seed)
    all_records = []

    machine_weights = {
        "macbook-pro": (0.56, ["Claude Code", "Codex", "Gemini CLI", "OpenCode"]),
        "mac-studio": (0.28, ["Claude Code", "Codex", "Gemini CLI"]),
        "linux-cloud": (0.16, ["Claude Code", "Codex", "OpenCode"]),
    }

    for machine in DEMO_MACHINES:
        mid = machine["id"]
        mlabel = machine["label"]
        m_scale, allowed_tools = machine_weights[mid]
        buckets = defaultdict(new_bucket)

        for offset in range(days - 1, -1, -1):
            day_dt = now - datetime.timedelta(days=offset)
            date_str = day_dt.strftime("%Y-%m-%d")
            dow = day_dt.weekday()  # 0=Mon..6=Sun

            # Natural engineering cadence: sprint waves + lighter weekends + steady growth over 180d
            progress = 1.0 - (offset / max(1, days))
            growth = 0.48 + 0.72 * (progress ** 1.15)
            sprint_wave = 0.80 + 0.38 * math.sin((days - offset) * 0.29 + (0.9 if mid == "mac-studio" else 0.0))
            weekend_factor = 0.42 if dow >= 5 else 1.0

            # Occasional quiet day on secondary machines for organic heatmap rhythm
            rest_prob = 0.05 if mid == "macbook-pro" else (0.24 if mid == "mac-studio" else 0.34)
            if dow >= 5:
                rest_prob += 0.16
            if rng.random() < rest_prob and offset > 2:
                continue

            day_intensity = growth * sprint_wave * weekend_factor * m_scale * rng.uniform(0.72, 1.38)
            # Make recent 21 days vibrant for impressive 30d default view
            if offset < 24:
                day_intensity *= 1.18

            for tool, family, model, base_w, cache_r, ef_weights, reas_share in DEMO_PROFILES:
                if tool not in allowed_tools:
                    continue
                # Not every model runs every day on every machine
                active_prob = min(0.95, 0.34 + 0.42 * base_w * (1.1 if mid == "macbook-pro" else 0.78))
                if rng.random() > active_prob:
                    continue

                # Pick 1-2 effort tiers used in this session
                tier_count = 2 if (base_w > 0.8 and rng.random() < 0.48) else 1
                chosen_tiers = set()
                for _ in range(tier_count):
                    chosen_tiers.add(_weighted_choice(rng, ef_weights))

                for ef in chosen_tiers:
                    calls = max(2, int(round(rng.uniform(8, 38) * base_w * day_intensity / tier_count)))
                    total_in = int(calls * rng.uniform(52_000, 145_000) * (0.92 + 0.18 * base_w))
                    cr_ratio = min(0.972, max(0.76, cache_r + rng.uniform(-0.04, 0.025)))
                    cr = int(total_in * cr_ratio)
                    rem_in = max(0, total_in - cr)

                    if family == "Claude":
                        cw5 = int(rem_in * rng.uniform(0.45, 0.68))
                        cw1h = int(rem_in * rng.uniform(0.05, 0.14))
                        uncached = max(0, rem_in - cw5 - cw1h)
                    else:
                        cw5 = 0
                        cw1h = 0
                        uncached = rem_in

                    out_base = int(calls * rng.uniform(620, 1_850) * EFFORT_OUTPUT_MULT[ef])
                    reas_ratio = min(0.72, reas_share * EFFORT_REAS_MULT[ef] * rng.uniform(0.82, 1.18))
                    reas = int(out_base * reas_ratio)
                    out_tok = max(reas + 120, out_base)

                    sess_count = max(1, min(6, calls // 14))
                    for s_i in range(sess_count):
                        share_calls = max(1, calls // sess_count) if s_i < sess_count - 1 else max(1, calls - (calls // sess_count) * (sess_count - 1))
                        frac = share_calls / float(calls)
                        add_rec(
                            buckets,
                            date_str,
                            tool,
                            "default",
                            family,
                            model,
                            ef if ef != "unset" else None,
                            f"demo:{mid}:{tool}:{date_str}:{s_i}",
                            share_calls,
                            int(uncached * frac),
                            int(cw5 * frac),
                            int(cw1h * frac),
                            int(cr * frac),
                            int(out_tok * frac),
                            int(reas * frac),
                        )

        min_date = (now - datetime.timedelta(days=days - 1)).strftime("%Y-%m-%d")
        recs = finalize_records(buckets, min_date)
        for r in recs:
            r["machine"] = mid
            r["machine_label"] = mlabel
        all_records.extend(recs)

    return all_records, [dict(m) for m in DEMO_MACHINES]
