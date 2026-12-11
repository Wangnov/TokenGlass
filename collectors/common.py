"""Shared normalization, bucketing, ISO timestamp parsing, and pricing engine."""

import datetime
import json
import os
import re
from collections import defaultdict

LOCAL_TZ = datetime.datetime.now().astimezone().tzinfo or datetime.timezone.utc

EFFORT_ORDER = ("max", "high", "medium", "low", "off", "unset")


def parse_iso_ts(raw):
    """Parse ISO-8601 timestamps reliably across Python 3.9+ (handles arbitrary fractional seconds)."""
    if raw is None or raw == "":
        return None
    if isinstance(raw, (int, float)):
        val = float(raw)
        return val / 1000.0 if val > 1e12 else val
    if not isinstance(raw, str):
        return None
    try:
        s = raw.strip()
        if s.endswith("Z"):
            s = s[:-1] + "+00:00"
        m = re.match(r"^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})(?:\.(\d+))?(.*)$", s)
        if m:
            base, frac, tz = m.groups()
            if frac:
                frac = (frac + "000000")[:6]
                s = f"{base}.{frac}{tz}"
            else:
                s = f"{base}{tz}"
        dt = datetime.datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.timestamp()
    except Exception:
        return None


def ts_to_date(ts, tz=None):
    return datetime.datetime.fromtimestamp(ts, tz or LOCAL_TZ).strftime("%Y-%m-%d")


def normalize_effort(raw_val):
    """Normalize heterogeneous vendor effort names/budgets/ratios into 5 standard tiers + unset."""
    if raw_val is None or raw_val == "":
        return ("unset", "")
    raw_str = str(raw_val).strip()
    low = raw_str.lower()
    if low in ("", "none_set", "unknown", "unset", "null"):
        return ("unset", "")
    if low in ("off", "none", "minimal", "disabled", "false", "0"):
        return ("off", raw_str)
    if low in ("low", "light", "fast"):
        return ("low", raw_str)
    if low in ("medium", "med", "auto", "adaptive", "default", "normal", "balanced", "standard"):
        return ("medium", raw_str)
    if low in ("high",):
        return ("high", raw_str)
    if low in ("xhigh", "extra_high", "extra-high", "extra high", "max", "maximum", "ultra", "ultrathink", "extreme"):
        return ("max", raw_str)
    # Numeric ratio (0..1) or token budget (>1)
    try:
        num = float(low)
        if num <= 0:
            return ("off", raw_str)
        if num <= 1.0:
            if num < 0.2:
                return ("off", raw_str)
            if num < 0.4:
                return ("low", raw_str)
            if num < 0.65:
                return ("medium", raw_str)
            if num < 0.85:
                return ("high", raw_str)
            return ("max", raw_str)
        if num < 4096:
            return ("low", raw_str)
        if num < 12000:
            return ("medium", raw_str)
        if num < 24000:
            return ("high", raw_str)
        return ("max", raw_str)
    except ValueError:
        pass
    return ("medium", raw_str)


def normalize_model(raw_name):
    """Return (family, canonical_model_id) with date-snapshot suffix stripping."""
    if not raw_name:
        return ("Other", "unknown")
    s = str(raw_name).strip()
    # Strip provider prefixes like "anthropic/", "openai/", "google/"
    if "/" in s:
        s = s.split("/")[-1]
    low = s.lower().strip()
    # Strip trailing effort suffix if embedded in model id (e.g. "-high", "-xhigh")
    low = re.sub(r"[-_](xhigh|extra[-_]?high|high|medium|low|minimal)$", "", low)
    # Strip trailing 8-digit snapshot date like -20250929 or -2025-09-29
    canon = re.sub(r"-\d{8}$", "", low)
    canon = re.sub(r"-\d{4}-\d{2}-\d{2}$", "", canon)
    # Normalize dotted Claude versions like claude-opus-4.6 -> claude-opus-4-6
    if "claude" in canon:
        canon = re.sub(r"(claude-[a-z-]+-\d+)\.(\d+)", r"\1-\2", canon)
        # Strip "-preview" suffix if known family
        canon = re.sub(r"-preview$", "", canon)
        return ("Claude", canon)
    if "gpt-" in canon or re.match(r"^o[134](-|$)", canon) or "codex" in canon:
        return ("GPT", canon)
    if "gemini" in canon:
        canon = re.sub(r"-preview(-\d{2}-\d{2})?$", "", canon)
        return ("Gemini", canon)
    return ("Other", canon)


def anonymize_account(dir_name, default_prefix):
    """Keep 'default' clean and hash/alias personal suffix variants so emails/usernames never leak."""
    if not dir_name or dir_name == default_prefix:
        return "default"
    suffix = dir_name[len(default_prefix):].lstrip("-_.")
    if not suffix:
        return "default"
    # Mask email-like strings automatically
    if "@" in suffix or "gmail" in suffix.lower() or "outlook" in suffix.lower():
        return f"profile-{abs(hash(suffix)) % 90 + 10}"
    if len(suffix) > 18:
        return suffix[:16]
    return suffix


def new_bucket():
    return {
        "calls": 0,
        "sids": set(),
        "input_uncached": 0,
        "cache_write_5m": 0,
        "cache_write_1h": 0,
        "cache_read": 0,
        "output": 0,
        "reasoning": 0,
    }


def add_rec(buckets, date, tool, account, family, model, effort_raw, sid, calls, uncached, cw5, cw1h, cr, out, reas):
    ef_tier, ef_raw = normalize_effort(effort_raw)
    k = (date, tool, account, family, model, ef_tier, ef_raw)
    b = buckets[k]
    b["calls"] += int(calls)
    if sid:
        b["sids"].add(str(sid))
    b["input_uncached"] += max(0, int(uncached))
    b["cache_write_5m"] += max(0, int(cw5))
    b["cache_write_1h"] += max(0, int(cw1h))
    b["cache_read"] += max(0, int(cr))
    b["output"] += max(0, int(out))
    b["reasoning"] += max(0, int(reas))


def lookup_price(model_id, pricing_models):
    """Exact match first, then longest-prefix match so future dated snapshots auto-price."""
    if model_id in pricing_models:
        return pricing_models[model_id]
    low = (model_id or "").lower()
    best_key = None
    for k in pricing_models:
        if low.startswith(k.lower()):
            if best_key is None or len(k) > len(best_key):
                best_key = k
    return pricing_models[best_key] if best_key else None


def compute_cost(rec, pricing_models):
    p = lookup_price(rec["model"], pricing_models)
    if not p:
        return {
            "priced": False,
            "cost_uncached": 0.0,
            "cost_cache_write": 0.0,
            "cost_cache_read": 0.0,
            "cost_output": 0.0,
            "cost_reasoning": 0.0,
            "cost_total": 0.0,
            "cost_saved": 0.0,
        }
    m = 1_000_000.0
    c_in = (rec["input_uncached"] / m) * p["input"]
    c_cw = (rec["cache_write_5m"] / m) * p["cache_write_5m"] + (rec["cache_write_1h"] / m) * p["cache_write_1h"]
    c_cr = (rec["cache_read"] / m) * p["cache_read"]
    c_out = (rec["output"] / m) * p["output"]
    c_reas = (rec["reasoning"] / m) * p["output"]
    c_saved = (rec["cache_read"] / m) * max(0.0, p["input"] - p["cache_read"])
    return {
        "priced": True,
        "cost_uncached": round(c_in, 6),
        "cost_cache_write": round(c_cw, 6),
        "cost_cache_read": round(c_cr, 6),
        "cost_output": round(c_out, 6),
        "cost_reasoning": round(c_reas, 6),
        "cost_total": round(c_in + c_cw + c_cr + c_out, 6),
        "cost_saved": round(c_saved, 6),
    }


def load_pricing(base_dir):
    path = os.path.join(base_dir, "pricing.json")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def finalize_records(buckets, min_date):
    records = []
    for (date, tool, account, family, model, effort, effort_raw), b in sorted(buckets.items()):
        if min_date and date < min_date:
            continue
        records.append({
            "date": date,
            "tool": tool,
            "account": account,
            "family": family,
            "model": model,
            "effort": effort,
            "effort_raw": effort_raw,
            "calls": b["calls"],
            "sids": sorted(b["sids"]),
            "input_uncached": b["input_uncached"],
            "cache_write_5m": b["cache_write_5m"],
            "cache_write_1h": b["cache_write_1h"],
            "cache_read": b["cache_read"],
            "output": b["output"],
            "reasoning": b["reasoning"],
        })
    return records


def build_dashboard_document(raw_records, machines, pricing, days=180, tz=None):
    """Build the canonical TokenGlass JSON payload served by /api/usage and static exports."""
    tz = tz or LOCAL_TZ
    now = datetime.datetime.now(tz)
    dates = [(now - datetime.timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days - 1, -1, -1)]
    date_set = set(dates)
    pricing_models = pricing.get("models", {})

    sid_map = {}
    out_records = []
    for rec in raw_records:
        if rec["date"] not in date_set:
            continue
        r = dict(rec)
        mid = r.get("machine") or "local"
        r["machine"] = mid
        r.setdefault("machine_label", mid)
        int_sids = []
        for s in r.pop("sids", []):
            full = f"{mid}:{s}"
            if full not in sid_map:
                sid_map[full] = len(sid_map)
            int_sids.append(sid_map[full])
        if "sid_ids" not in r:
            r["sid_ids"] = int_sids
        r["cache_write"] = int(r.get("cache_write_5m", 0)) + int(r.get("cache_write_1h", 0))
        r["total_input"] = int(r.get("input_uncached", 0)) + r["cache_write"] + int(r.get("cache_read", 0))
        r["total_tokens"] = r["total_input"] + int(r.get("output", 0))
        r.update(compute_cost(r, pricing_models))
        out_records.append(r)

    return {
        "schema_version": 1,
        "generated_at": now.isoformat(),
        "days": days,
        "dates": dates,
        "machines": machines,
        "pricing": pricing,
        "records": out_records,
    }
