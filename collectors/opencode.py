"""OpenCode CLI collector (~/.local/share/opencode/storage/message/**/*.json)."""

import glob
import json
import os

from .common import add_rec, normalize_model, parse_iso_ts, ts_to_date


def collect(buckets, cutoff_ts, notes, home_dir=None):
    home = home_dir or os.path.expanduser("~")
    msg_root = os.path.join(home, ".local", "share", "opencode", "storage", "message")
    if not os.path.isdir(msg_root):
        return

    for fp in glob.glob(os.path.join(msg_root, "**", "*.json"), recursive=True):
        try:
            if os.path.getmtime(fp) < cutoff_ts - 86400:
                continue
        except OSError:
            continue

        try:
            with open(fp, "r", encoding="utf-8", errors="replace") as f:
                obj = json.load(f)
        except PermissionError:
            notes.append(f"permission_denied:{fp}")
            continue
        except Exception as exc:
            notes.append(f"opencode_err:{os.path.basename(fp)}:{exc}")
            continue

        if not isinstance(obj, dict):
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
        fam, model = normalize_model(raw_model)
        add_rec(
            buckets, ts_to_date(ts), "OpenCode", "default", fam, model, raw_ef,
            f"oc:{sid}", 1, in_tok, cw_tok, 0, cr_tok, out_tok + reas_tok, reas_tok,
        )
