"""Shared normalization, bucketing, ISO timestamp parsing, and pricing engine."""

import datetime
import hashlib
import json
import math
import os
import re
from pathlib import Path
from zoneinfo import ZoneInfo


def _local_timezone():
    # A fixed UTC offset from astimezone() would misdate records across DST.
    try:
        if os.environ.get("TZ"):
            return ZoneInfo(os.environ["TZ"])
        with open("/etc/localtime", "rb") as f:
            return ZoneInfo.from_file(f)
    except (OSError, ValueError, KeyError):
        return datetime.datetime.now().astimezone().tzinfo or datetime.timezone.utc


LOCAL_TZ = _local_timezone()
SERVICE_TIERS = {"standard": 1.0, "fast": 2.0, "ultrafast": 6.0, "flex": 0.5, "batch": 0.5}
COUNTERS = ("calls", "input_uncached", "cache_write_5m", "cache_write_1h", "cache_read", "output", "reasoning")
DIMENSIONS = ("tool", "account", "family", "model", "effort", "effort_raw", "service_tier")


EFFORT_ORDER = ("max", "high", "medium", "low", "off", "unset")


def parse_iso_ts(raw):
    """Parse ISO-8601 timestamps reliably across Python 3.9+ (handles arbitrary fractional seconds)."""
    if raw is None or raw == "":
        return None
    if isinstance(raw, (int, float)):
        val = float(raw)
        val = val / 1000.0 if val >= 1e12 else val
        return val if 0 < val <= 253402300799 else None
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


def anonymous_id(prefix, *parts):
    digest = hashlib.sha256("\0".join(map(str, parts)).encode()).hexdigest()
    return f"{prefix}:{digest[:24]}"


def anonymize_account(dir_name, default_prefix):
    if not dir_name or dir_name == default_prefix:
        return "default"
    return "profile-" + anonymous_id("", dir_name)[1:13]


def collector_error(notes, tool, exc):
    # Notes can travel to a server. Never include filenames, prompts or paths.
    kind = "permission_denied" if isinstance(exc, PermissionError) else "collector_error"
    notes.append(f"{kind}:{tool}:{type(exc).__name__}")


def profile_dirs(home, prefix, notes):
    # glob silently suppresses directory read failures, which could authorize a destructive backfill.
    try:
        with os.scandir(home) as entries:
            return sorted(Path(e.path) for e in entries if e.name.startswith(prefix) and e.is_dir())
    except OSError as exc:
        collector_error(notes, prefix, exc)
        return []


def walk_files(root, suffixes, notes, tool):
    root = os.fspath(root)

    def on_error(exc):
        if not isinstance(exc, FileNotFoundError) or exc.filename != root:
            collector_error(notes, tool, exc)
    for directory, _, names in os.walk(root, onerror=on_error):
        for name in names:
            if name.endswith(suffixes):
                yield os.path.join(directory, name)


def normalize_service_tier(raw_tier, raw_speed=None):
    for raw in (raw_speed, raw_tier):
        tier = str(raw or "").strip().lower().replace("-", "").replace("_", "")
        if tier in ("priority", "fast"):
            return "fast"
        if tier in ("ultrafast", "flex", "batch"):
            return tier
    return "standard"


def clean_session_title(raw, max_len=92):
    if not isinstance(raw, str) or max_len < 1:
        return ""
    text = re.sub(r"<(CONTEXT_SUMMARY|ADDITIONAL_METADATA)>.*?</\1>", " ", raw, flags=re.S | re.I)
    text = " ".join(re.sub(r"<[^>]{1,60}>", " ", text).split())
    return text if len(text) <= max_len else text[:max_len - 1].rstrip() + "…"


def register_session(sessions, sid, tool, title="", cwd="", parent_sid="", title_priority=1):
    if sessions is None or not sid:
        return
    entry = sessions.setdefault(sid, dict(sid=sid, tool=tool, title="", cwd="", parent_sid="", title_priority=0))
    title = clean_session_title(title)
    if title and title_priority >= entry["title_priority"]:
        entry.update(title=title, title_priority=title_priority)
    entry["cwd"] = entry["cwd"] or str(cwd or "").strip()
    entry["parent_sid"] = entry["parent_sid"] or parent_sid


def session_chain(sessions, sids):
    needed = set(sids)
    pending = list(needed)
    while pending:
        parent = sessions.get(pending.pop(), {}).get("parent_sid")
        if parent and parent not in needed:
            needed.add(parent)
            pending.append(parent)
    return [{k: v for k, v in sessions[sid].items() if k != "title_priority"}
            for sid in sorted(needed) if sid in sessions]


def new_bucket():
    return dict.fromkeys(COUNTERS, 0) | {"sids": set()}


def add_rec(buckets, date, tool, account, family, model, effort_raw, sid, calls, uncached,
            cw5, cw1h, cr, out, reas, service_tier="standard", events=None, ts=None):
    """Date-only imports deliberately produce no synthetic event timestamps."""
    dims = (tool, account, family, model, *normalize_effort(effort_raw), normalize_service_tier(service_tier))
    values = [max(0, int(v)) for v in (calls, uncached, cw5, cw1h, cr, out, reas)]
    key = (date, *dims)
    if key not in buckets:
        buckets[key] = new_bucket()
    day = buckets[key]
    if sid:
        day["sids"].add(str(sid))
    targets = [day]
    if events is not None and ts is not None:
        event_key = (int(ts), *dims, sid or "")
        if event_key not in events:
            events[event_key] = dict.fromkeys(COUNTERS, 0)
        targets.append(events[event_key])
    for target in targets:
        for field, value in zip(COUNTERS, values):
            target[field] += value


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


def round6(value):
    # Stabilize sub-microdollar ties before rounding half away from zero, as in Go.
    nanos = math.floor(abs(value) * 1e9 + 0.5)
    return math.copysign((nanos + 500) // 1000 / 1e6, value)


def compute_cost(rec, pricing_models, default_mults=None, *, rounded=True):
    price = lookup_price(rec["model"], pricing_models)
    tier = normalize_service_tier(rec.get("service_tier"))
    mult = 1.0
    if price and tier != "standard":
        defaults = {} if price.get("strict_tiers") else (default_mults or SERVICE_TIERS)
        mult = price.get("tier_multipliers", {}).get(tier, defaults.get(tier, 1.0))
    p = price or {}
    inputs = rec.get("input_uncached", 0) * p.get("input", 0)
    writes = sum(rec.get(key, 0) * p.get(key, 0) for key in ("cache_write_5m", "cache_write_1h"))
    reads = rec.get("cache_read", 0) * p.get("cache_read", 0)
    output = rec.get("output", 0) * p.get("output", 0)
    base = inputs + writes + reads + output
    saved = rec.get("cache_read", 0) * max(0, p.get("input", 0) - p.get("cache_read", 0))

    def usd(amount, factor=mult):
        value = amount * factor / 1_000_000
        return round6(value) if rounded else value

    return {
        "priced": bool(price), "tier_multiplier": mult,
        "cost_uncached": usd(inputs), "cost_cache_write": usd(writes),
        "cost_cache_read": usd(reads), "cost_output": usd(output),
        "cost_reasoning": usd(rec.get("reasoning", 0) * p.get("output", 0)),
        "cost_base": usd(base, 1), "cost_tier_extra": usd(base, mult - 1),
        "cost_total": usd(base), "cost_saved": usd(saved),
    }


def price_record(rec, pricing, *, rounded=True):
    rec["cache_write"] = rec["cache_write_5m"] + rec["cache_write_1h"]
    rec["total_input"] = rec["input_uncached"] + rec["cache_write"] + rec["cache_read"]
    rec["total_tokens"] = rec["total_input"] + rec["output"]
    rec["service_tier"] = normalize_service_tier(rec.get("service_tier"))
    rec.update(compute_cost(rec, pricing["models"], pricing.get("service_tiers"), rounded=rounded))
    return rec


def load_pricing(base_dir):
    path = os.path.join(base_dir, "pricing.json")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def finalize_records(buckets, min_date=None):
    return [dict(b, date=date, sids=sorted(b["sids"]), **dict(zip(DIMENSIONS, dims)))
            for (date, *dims), b in sorted(buckets.items()) if not min_date or date >= min_date]


def finalize_events(events, min_ts=0):
    fields = ("ts", *DIMENSIONS, "sid")
    return [dict(zip(fields, key)) | {k: b[k] for k in COUNTERS}
            for key, b in sorted(events.items()) if key[0] >= min_ts]


def build_dashboard_document(raw_records, machines, pricing, days=180, tz=None):
    """Build the canonical TokenGlass JSON payload served by /api/usage and static exports."""
    tz = tz or LOCAL_TZ
    now = datetime.datetime.now(tz)
    dates = [(now - datetime.timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days - 1, -1, -1)]
    date_set = set(dates)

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
        out_records.append(price_record(r, pricing))

    return {
        "schema_version": 2,
        "has_event_store": False,
        "min_event_ts": 0,
        "max_event_ts": 0,
        "generated_at": now.isoformat(),
        "days": days,
        "dates": dates,
        "machines": machines,
        "pricing": pricing,
        "records": out_records,
    }
