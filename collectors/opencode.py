"""OpenCode CLI collector (~/.local/share/opencode/storage/message/**/*.json)."""

import json
import os

from .common import (add_rec, anonymous_id, collector_error, normalize_model, normalize_service_tier,
                     parse_iso_ts, register_session, ts_to_date, walk_files)


def collect(buckets, cutoff_ts, notes, home_dir=None, *, events=None, sessions=None, include_titles=True):
    home = home_dir or os.path.expanduser("~")
    msg_root = os.path.join(home, ".local", "share", "opencode", "storage", "message")
    for fp in walk_files(msg_root, ".json", notes, "opencode"):
        try:
            if os.path.getmtime(fp) < cutoff_ts - 86400:
                continue
            with open(fp, "r", encoding="utf-8") as f:
                obj = json.load(f)
        except (OSError, ValueError) as exc:
            collector_error(notes, "opencode", exc)
            continue

        if not isinstance(obj, dict):
            collector_error(notes, "opencode", ValueError())
            continue
        tokens = obj.get("tokens")
        if not isinstance(tokens, dict):
            continue
        time_info = obj.get("time") if isinstance(obj.get("time"), dict) else {}
        ts = parse_iso_ts(time_info.get("completed") or time_info.get("created") or obj.get("timestamp"))
        if ts is None or ts < cutoff_ts:
            continue

        cache = tokens.get("cache") if isinstance(tokens.get("cache"), dict) else {}
        in_tok = int(tokens.get("input") or 0)
        out_tok = int(tokens.get("output") or 0)
        reas_tok = int(tokens.get("reasoning") or 0)
        cr_tok = int(cache.get("read") or 0)
        cw_tok = int(cache.get("write") or 0)
        if in_tok == 0 and out_tok == 0 and cr_tok == 0:
            continue

        raw_model = obj.get("modelID") or obj.get("model") or "unknown"
        raw_ef = obj.get("reasoningEffort") or obj.get("effort") or obj.get("variant")
        sid = obj.get("sessionID") or os.path.basename(os.path.dirname(fp))
        sid = anonymous_id("oc", sid)
        register_session(sessions, sid, "OpenCode", obj.get("title") if include_titles else "",
                         (obj.get("cwd") or (obj.get("path") or {}).get("cwd")) if include_titles else "")
        fam, model = normalize_model(raw_model)
        add_rec(
            buckets, ts_to_date(ts), "OpenCode", "default", fam, model, raw_ef,
            sid, 1, in_tok, cw_tok, 0, cr_tok, out_tok + reas_tok, reas_tok,
            service_tier=normalize_service_tier(obj.get("service_tier") or tokens.get("service_tier"), obj.get("speed")),
            events=events, ts=ts,
        )
