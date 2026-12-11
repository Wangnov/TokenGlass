"""Google Gemini CLI collector (~/.gemini/tmp/*/chats/session-*.json)."""

import glob
import json
import os

from .common import add_rec, normalize_model, parse_iso_ts, ts_to_date


def collect(buckets, cutoff_ts, notes, home_dir=None):
    home = home_dir or os.path.expanduser("~")
    patterns = [
        os.path.join(home, ".gemini", "tmp", "*", "chats", "session-*.json"),
        os.path.join(home, ".gemini", "chats", "session-*.json"),
    ]
    files = []
    for pat in patterns:
        files.extend(glob.glob(pat))

    for fp in sorted(set(files)):
        try:
            if os.path.getmtime(fp) < cutoff_ts - 86400:
                continue
        except OSError:
            continue

        try:
            with open(fp, "r", encoding="utf-8", errors="replace") as f:
                data = json.load(f)
        except PermissionError:
            notes.append(f"permission_denied:{fp}")
            continue
        except Exception as exc:
            notes.append(f"gemini_cli_err:{os.path.basename(fp)}:{exc}")
            continue

        if not isinstance(data, dict):
            continue
        sid = data.get("sessionId") or os.path.splitext(os.path.basename(fp))[0]
        messages = data.get("messages")
        if not isinstance(messages, list):
            continue

        for m in messages:
            if not isinstance(m, dict):
                continue
            tokens = m.get("tokens")
            if not isinstance(tokens, dict):
                continue
            ts = parse_iso_ts(m.get("timestamp") or data.get("lastUpdated") or data.get("startTime"))
            if ts is None or ts < cutoff_ts:
                continue

            in_tok = int(tokens.get("input") or tokens.get("inputTokens") or 0)
            out_tok = int(tokens.get("output") or tokens.get("outputTokens") or 0)
            cr_tok = int(tokens.get("cached") or tokens.get("cachedTokens") or 0)
            reas_tok = int(tokens.get("thoughts") or tokens.get("thinking") or tokens.get("reasoning") or 0)
            if in_tok == 0 and out_tok == 0 and cr_tok == 0:
                continue

            raw_model = m.get("model") or data.get("model") or "gemini-2.5-pro"
            raw_ef = m.get("thinkingLevel") or m.get("thinking_level") or m.get("effort") or tokens.get("thinkingBudget")
            fam, model = normalize_model(raw_model)
            uncached = max(0, in_tok - cr_tok)
            add_rec(
                buckets, ts_to_date(ts), "Gemini CLI", "default", fam, model, raw_ef,
                f"gcli:{sid}", 1, uncached, 0, 0, cr_tok, out_tok + reas_tok if out_tok < reas_tok else out_tok, reas_tok,
            )
