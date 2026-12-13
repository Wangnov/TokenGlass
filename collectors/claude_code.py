"""Collect Claude project transcripts and Desktop Cowork audit logs."""

import json
import os
from pathlib import Path

from .common import (
    add_rec, anonymous_id, anonymize_account, clean_session_title, collector_error,
    normalize_model, normalize_service_tier, parse_iso_ts, profile_dirs, register_session, ts_to_date, walk_files,
)

TITLE_KEYS = {"custom-title": "customTitle", "ai-title": "aiTitle",
              "agent-name": "agentName", "summary": "summary"}
TITLE_MARKERS = tuple(f'"{kind}"'.encode() for kind in TITLE_KEYS)


def _metadata(path, notes):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return data
        raise ValueError("invalid metadata")
    except (OSError, ValueError) as exc:
        collector_error(notes, "claude", exc)
        return {}


def _desktop(base, notes, include_titles):
    result = {}
    for path in walk_files(base / "claude-code-sessions", ".json", notes, "claude"):
        row = _metadata(path, notes)
        try:
            updated = parse_iso_ts(row.get("lastActivityAt")) or os.path.getmtime(path)
        except OSError as exc:
            collector_error(notes, "claude", exc)
            continue
        for sid in (row.get("cliSessionId"), row.get("lastAssistantCliSessionId"), row.get("sessionId")):
            if isinstance(sid, str) and sid and (sid not in result or updated >= result[sid][0]):
                result[sid] = (updated, row.get("title") if include_titles else "",
                               (row.get("cwd") or row.get("originCwd")) if include_titles else "")
    return result


def _prompt(obj):
    if obj.get("isMeta") or not isinstance(obj.get("message"), dict):
        return ""
    content = obj["message"].get("content")
    if isinstance(content, list):
        content = " ".join(part["text"] for part in content if isinstance(part, dict)
                           and part.get("type") == "text" and isinstance(part.get("text"), str))
    if not isinstance(content, str) or any(tag in content for tag in ("<local-command", "<command-")):
        return ""
    title = clean_session_title(content)
    if title.startswith(("Caveat:", "[Request interrupted", "The command below was run directly")):
        return ""
    return title


def _tool(hints, desktop):
    ep = str(hints.get("entrypoint", "")).lower()
    if "desktop" in ep:
        return "Claude App"
    if "sdk" in ep:
        return "Claude SDK"
    if ep == "cli":
        return "Claude Code CLI"
    if desktop or "/Application Support/Claude/" in str(hints.get("cwd", "")):
        return "Claude App"
    if any("sdk" in str(hints.get(k)).lower() for k in ("turnOrigin", "promptSource")):
        return "Claude SDK"
    return "Claude Code CLI"


def _read_file(path, cutoff_ts, include_titles, notes):
    hints, titles, rows = {}, {}, []
    with path.open("rb") as stream:
        for pos, line in enumerate(stream):
            # Avoid decoding long tool results and repeated conversation history.
            if not line.startswith(b"{") and not line.lstrip().startswith(b"{"):
                if line.strip():
                    collector_error(notes, "claude", ValueError())
                continue
            if pos >= 40 and b'"usage"' not in line and not (
                include_titles and any(marker in line for marker in TITLE_MARKERS)
            ):
                continue
            try:
                obj = json.loads(line)
                if not isinstance(obj, dict):
                    raise ValueError("invalid transcript")
                for key in ("entrypoint", "turnOrigin", "promptSource", "sessionId", "session_id", "cwd"):
                    if key not in hints and obj.get(key) and (key != "cwd" or include_titles):
                        hints[key] = obj[key]
                kind = obj.get("type")
                if include_titles and kind in TITLE_KEYS:
                    title = clean_session_title(obj.get(TITLE_KEYS[kind]))
                    if title:
                        titles[kind] = title
                elif include_titles and kind == "user" and not titles.get("prompt"):
                    titles["prompt"] = _prompt(obj)

                msg = obj.get("message")
                if not isinstance(msg, dict) or not isinstance(msg.get("usage"), dict):
                    continue
                ts = parse_iso_ts(obj.get("timestamp") or obj.get("_audit_timestamp"))
                model = msg.get("model") or obj.get("model") or "unknown"
                if ts is None:
                    raise ValueError("invalid usage timestamp")
                if ts < cutoff_ts or model == "<synthetic>":
                    continue
                req = obj.get("request_id") or obj.get("requestId")
                key = (str(req or ""), str(msg.get("id") or "")) if req or msg.get("id") else (path, pos)
                tm = obj.get("thinkingMetadata") or {}
                effort = (obj.get("effort") or obj.get("reasoningEffort") or msg.get("effort")
                          or tm.get("effort") or tm.get("budgetTokens"))
                u = msg["usage"]
                tier = normalize_service_tier(u.get("service_tier"), u.get("speed") or obj.get("speed"))
                cc = u.get("cache_creation") or {}
                short = int(cc.get("ephemeral_5m_input_tokens") or 0)
                long = int(cc.get("ephemeral_1h_input_tokens") or 0)
                if not short and not long:
                    short = int(u.get("cache_creation_input_tokens") or 0)
                tokens = (int(u.get("input_tokens") or 0), short, long,
                          int(u.get("cache_read_input_tokens") or 0), int(u.get("output_tokens") or 0),
                          int((u.get("output_tokens_details") or {}).get("thinking_tokens") or 0))
                row_sid = obj.get("sessionId") or obj.get("session_id")
                rows.append((key, ts, model, effort, tokens, tier, obj.get("entrypoint"), row_sid))
            except (ValueError, TypeError, AttributeError, OverflowError) as exc:
                collector_error(notes, "claude", exc)
    return hints, titles, rows


def collect(buckets, cutoff_ts, notes, home_dir=None, *, events=None, sessions=None, include_titles=True):
    home = home_dir or os.path.expanduser("~")
    base = Path(home) / "Library" / "Application Support" / "Claude"
    desktop = _desktop(base, notes, include_titles)
    seen = {}
    sources = []
    for directory in profile_dirs(home, ".claude", notes):
        name = directory.name
        if "sync-backup" in name.lower():
            continue
        project = os.path.join(directory, "projects")
        try:
            os.listdir(project)
        except FileNotFoundError:
            continue
        except OSError as exc:
            collector_error(notes, "claude", exc)
            continue
        sources.append((project, anonymize_account(name, ".claude")))
    sources.append((str(base / "local-agent-mode-sessions"), "Cowork"))

    for root, account in sources:
        cowork = account == "Cowork"
        parents, index, paths = {}, {}, []
        for fp in walk_files(root, (".jsonl", "sessions-index.json"), notes, "claude"):
            if fp.endswith(".jsonl"):
                paths.append(Path(fp))
            elif include_titles:
                for row in _metadata(fp, notes).get("entries") or []:
                    if isinstance(row, dict) and isinstance(row.get("sessionId"), str):
                        index[row["sessionId"]] = row

        for path in sorted(paths, key=lambda p: ("subagents" in p.parts, p)):
            sub = "subagents" in path.parts
            base_id = path.parts[path.parts.index("subagents") - 1] if sub else (
                path.parent.name if cowork else path.stem)
            try:
                modified = path.stat().st_mtime
                if modified < cutoff_ts - 86400:
                    continue
                hints, titles, rows = _read_file(path, cutoff_ts, include_titles, notes)
            except OSError as exc:
                collector_error(notes, "claude", exc)
                continue

            raw = str(hints.get("sessionId") or hints.get("session_id") or base_id)
            meta = desktop.get(raw) or desktop.get(base_id)
            if cowork and not sub and include_titles:
                sidecar = path.parent.parent / (base_id + ".json")
                if sidecar.is_file():
                    info = _metadata(sidecar, notes)
                    meta = (parse_iso_ts(info.get("lastActivityAt")) or 0, info.get("title"), info.get("cwd"))
            tool = "Claude App" if cowork else _tool(hints, meta)
            parent = ""
            if sub:
                parent, tool = parents.get(base_id, (anonymous_id("cc", account, base_id), tool))
                sid = anonymous_id("cc", parent, path.stem)
                meta = None
            else:
                sid = anonymous_id("cc", account, raw)
                parents[base_id] = parents[raw] = (sid, tool)

            indexed = {} if sub else index.get(raw) or index.get(base_id, {})
            custom = titles.get("custom-title")
            if meta and meta[1] and (not custom or meta[0] > modified):
                custom = meta[1]
            auto = (titles.get("ai-title") or titles.get("agent-name") or titles.get("summary")
                    or indexed.get("customTitle") or indexed.get("summary"))
            cwd = hints.get("cwd") or (meta and meta[2]) or indexed.get("projectPath")
            title = custom or auto or titles.get("prompt")
            priority = 3 if custom else 2 if auto else 1
            register_session(sessions, sid, tool, title, cwd, parent, priority)
            for key, ts, model, effort, tokens, tier, entry, row_sid in rows:
                prior = seen.get(key)
                if prior and (prior[0] > tokens[4] or (cowork and prior[3] != "Cowork")):
                    continue
                row_tool = _tool({"entrypoint": entry}, meta) if entry and not (cowork or sub) else tool
                event_sid = sid
                if not sub and row_sid and row_sid != raw:
                    event_sid = anonymous_id("cc", account, row_sid)
                    register_session(sessions, event_sid, row_tool, title, cwd, parent, priority)
                seen[key] = (tokens[4], ts, row_tool, account, model, effort, event_sid, tokens, tier)

    for _, ts, tool, account, model, effort, sid, tokens, tier in seen.values():
        add_rec(buckets, ts_to_date(ts), tool, account, *normalize_model(model), effort, sid,
                1, *tokens, service_tier=tier, events=events, ts=ts)
