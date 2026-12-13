"""Google Gemini CLI collector (~/.gemini/tmp/*/chats/session-*.json)."""

import json
import os

from .common import (add_rec, anonymous_id, collector_error, normalize_model, normalize_service_tier,
                     parse_iso_ts, profile_dirs, register_session, walk_files, ts_to_date)


def collect(buckets, cutoff_ts, notes, home_dir=None, *, events=None, sessions=None, include_titles=True):
    home = home_dir or os.path.expanduser("~")
    base = os.path.join(home, ".gemini")
    roots = [os.path.join(base, "chats")]
    tmp = os.path.join(base, "tmp")
    if os.path.isdir(tmp):
        roots.extend(p / "chats" for p in profile_dirs(tmp, "", notes))
    files = [fp for root in roots for fp in walk_files(root, ".json", notes, "gemini")
             if os.path.basename(fp).startswith("session-")]

    for fp in sorted(set(files)):
        try:
            if os.path.getmtime(fp) < cutoff_ts - 86400:
                continue
            with open(fp, "r", encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, ValueError) as exc:
            collector_error(notes, "gemini_cli", exc)
            continue

        if not isinstance(data, dict):
            collector_error(notes, "gemini", ValueError())
            continue
        sid = data.get("sessionId") or os.path.splitext(os.path.basename(fp))[0]
        sid = anonymous_id("gcli", sid)
        register_session(sessions, sid, "Gemini CLI",
                         (data.get("title") or data.get("summary")) if include_titles else "",
                         data.get("cwd") if include_titles else "")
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
                sid, 1, uncached, 0, 0, cr_tok, out_tok + reas_tok if out_tok < reas_tok else out_tok, reas_tok,
                service_tier=normalize_service_tier(m.get("service_tier") or tokens.get("service_tier")
                                                    or data.get("service_tier"), m.get("speed")),
                events=events, ts=ts,
            )
