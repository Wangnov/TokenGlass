"""Read active and archived Codex rollouts, including optional zstd archives."""

import json
import os
import shutil
import sqlite3
import subprocess
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager

from .common import (
    add_rec, anonymous_id, anonymize_account, clean_session_title, collector_error,
    normalize_model, normalize_service_tier, parse_iso_ts, profile_dirs, register_session, ts_to_date, walk_files,
)


def _parent(row):
    src = row.get("source")
    if isinstance(src, str) and src.startswith("{"):
        try:
            src = json.loads(src)
        except ValueError:
            src = None
    for key in ("subagent", "thread_spawn", "parent_thread_id"):
        src = src.get(key) if isinstance(src, dict) else None
    return str(src or row.get("parent_thread_id") or row.get("attached_thread_parent_id") or "")


def _tool(tid, meta):
    visited = set()
    while tid and tid not in visited:
        visited.add(tid)
        row = meta.get(tid, {})
        origin = str(row.get("originator") or "").lower()
        source = str(row.get("source") or "").lower()
        if "desktop" in origin or "app" in origin:
            return "Codex App"
        if "exec" in origin:
            return "Codex Exec"
        if "cli" in origin or "tui" in origin:
            return "Codex CLI"
        if source in ("vscode", "desktop", "app"):
            return "Codex App"
        if source in ("exec", "cli"):
            return "Codex Exec" if source == "exec" else "Codex CLI"
        tid = row.get("parent")
        if not tid and "subagent" in source:
            return "Codex Exec"
    return "Codex CLI"


def _thread_meta(directory, notes, include_titles):
    meta = {}
    fields = ["id", "originator", "source", "parent_thread_id", "attached_thread_parent_id"]
    if include_titles:
        fields.extend(("name", "title", "cwd", "agent_nickname", "agent_role"))
    dbs = [p for p in directory.glob("state_*.sqlite") if ".bak" not in p.name]
    for path in sorted(dbs, key=lambda p: p.stat().st_mtime):
        try:
            uri = path.absolute().as_uri() + "?mode=ro"
            with closing(sqlite3.connect(uri, uri=True, timeout=3)) as db:
                available = {col[1] for col in db.execute("PRAGMA table_info(threads)")}
                if "id" not in available:
                    continue
                columns = [key for key in fields if key in available]
                for values in db.execute("SELECT " + ",".join(columns) + " FROM threads"):
                    row = dict(zip(columns, values))
                    row["parent"] = _parent(row)
                    meta[str(row["id"])] = row
        except (sqlite3.Error, OSError) as exc:
            collector_error(notes, "codex", exc)
    if include_titles:
        try:
            with (directory / "session_index.jsonl").open("rb") as stream:
                for pos, line in enumerate(stream):
                    try:
                        item = json.loads(line)
                        name = clean_session_title(item.get("thread_name"))
                        if not name or not item.get("id"):
                            continue
                        row = meta.setdefault(str(item["id"]), {})
                        order = (parse_iso_ts(item.get("updated_at")) or 0, pos)
                        if order > row.get("order", (-1, -1)):
                            row.update(name=name, order=order)
                    except (ValueError, AttributeError) as exc:
                        collector_error(notes, "codex-index", exc)
        except FileNotFoundError:
            pass
        except OSError as exc:
            collector_error(notes, "codex-index", exc)
    return meta


@contextmanager
def _open_rollout(path):
    if not path.endswith(".zst"):
        with open(path, "rb") as stream:
            yield stream
        return
    binary = shutil.which("zstd")
    if not binary:
        raise FileNotFoundError("zstd")
    with subprocess.Popen([binary, "-dc", "--", path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        with proc.stdout as stream:
            yield stream
        if proc.wait():
            raise ValueError("zstd decode failed")


def _tokens(row):
    return tuple(int(row.get(k) or 0) for k in ("input_tokens", "cached_input_tokens",
                 "cache_write_input_tokens", "output_tokens", "reasoning_output_tokens"))


def _parse(path, include_titles):
    rows, errors = [], []
    try:
        with _open_rollout(path) as stream:
            for line in stream:
                if not line.startswith(b"{") and not line.lstrip().startswith(b"{"):
                    if line.strip():
                        collector_error(errors, "codex", ValueError())
                    continue
                if not any(k in line for k in (b'"token_count"', b'"session_meta"', b'"turn_context"',
                                                 b'"thread_settings_applied"')):
                    continue
                try:
                    obj = json.loads(line)
                    data = obj.get("payload")
                    if not isinstance(data, dict):
                        continue
                    kind = data.get("type") if obj.get("type") == "event_msg" else obj.get("type")
                    if kind == "token_count":
                        info = data.get("info")
                        if not isinstance(info, dict):
                            continue
                        total, last = info.get("total_token_usage"), info.get("last_token_usage")
                        ts = parse_iso_ts(obj.get("timestamp"))
                        if ts is None and (total or last):
                            raise ValueError("invalid usage timestamp")
                        rows.append((kind, ts, _tokens(total) if total else None, _tokens(last) if last else None))
                    elif kind in ("session_meta", "turn_context", "thread_settings_applied"):
                        if kind == "thread_settings_applied":
                            data = data.get("thread_settings", data)
                        cm = (data.get("collaboration_mode") or {}).get("settings") or {}
                        effort = data.get("effort") or data.get("reasoning_effort") or cm.get("reasoning_effort")
                        tier = normalize_service_tier(data["service_tier"]) if "service_tier" in data else None
                        rows.append((kind, data.get("id") or data.get("session_id"), data.get("originator"),
                                     data.get("source"), _parent(data), data.get("model"), effort, tier,
                                     data.get("cwd") if include_titles else None))
                except (ValueError, TypeError, AttributeError, OverflowError) as exc:
                    collector_error(errors, "codex", exc)
    except (OSError, ValueError) as exc:
        collector_error(errors, "codex-zstd" if path.endswith(".zst") else "codex", exc)
        return [], errors
    return rows, errors


def _files(directory, cutoff_ts, notes):
    newest = {}
    for sub in ("sessions", "archived_sessions"):
        for path in walk_files(str(directory / sub), (".jsonl", ".jsonl.zst"), notes, "codex"):
            try:
                mtime = os.path.getmtime(path)
            except OSError as exc:
                collector_error(notes, "codex", exc)
                continue
            if mtime < cutoff_ts - 86400:
                continue
            name = os.path.basename(path).removesuffix(".zst")
            rank = (mtime, not path.endswith(".zst"), path)
            newest[name] = max(newest.get(name, rank), rank)
    return [newest[name][2] for name in sorted(newest)]


def _delta(previous, total, last):
    if not total:
        return last
    if not previous or total[0] < previous[0] or total[3] < previous[3]:
        # The first snapshot may include inherited context from before this rollout.
        return last if last and (last[0] or last[3]) else total
    return tuple(max(0, a - b) for a, b in zip(total, previous))


def collect(buckets, cutoff_ts, notes, home_dir=None, *, events=None, sessions=None, include_titles=True):
    home = home_dir or os.path.expanduser("~")
    for directory in profile_dirs(home, ".codex", notes):
        files = _files(directory, cutoff_ts, notes)
        if not files:
            continue
        account = anonymize_account(directory.name, ".codex")
        meta = _thread_meta(directory, notes, include_titles)
        state, active = {}, set()

        def sid(tid):
            return anonymous_id("cx", account, tid)

        # zstd runs in separate processes. Consume the results in rollout order.
        with ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 2)) as pool:
            parsed = pool.map(lambda p: _parse(p, include_titles), files)
            for path, (rows, errors) in zip(files, parsed):
                notes.extend(errors)
                tid = os.path.basename(path).split(".jsonl")[0]
                cfg = state.setdefault(tid, {})
                for row in rows:
                    if row[0] != "token_count":
                        kind, raw_id, origin, source, parent, model, effort, tier, cwd = row
                        if kind == "session_meta" and raw_id:
                            tid = str(raw_id)
                            cfg = state.setdefault(tid, {})
                        info = meta.setdefault(tid, {})
                        for key, value in (("originator", origin), ("source", source), ("parent", parent)):
                            if value:
                                info[key] = value
                        if cwd and not info.get("cwd"):
                            info["cwd"] = cwd
                        for key, value in (("model", model), ("effort", effort), ("tier", tier)):
                            if value is not None:
                                cfg[key] = value
                        continue

                    _, ts, total, last = row
                    delta = _delta(cfg.get("previous"), total, last)
                    if total:
                        cfg["previous"] = total
                    elif last and cfg.get("previous"):
                        cfg["previous"] = tuple(a + b for a, b in zip(cfg["previous"], last))
                    if not delta or ts is None or ts < cutoff_ts:
                        continue
                    inputs, cr, cw, out, reasoning = delta
                    if not (inputs or out):
                        continue
                    active.add(tid)
                    add_rec(buckets, ts_to_date(ts), _tool(tid, meta), account,
                            *normalize_model(cfg.get("model") or "gpt-5.3-codex"), cfg.get("effort"),
                            sid(tid), 1, max(0, inputs - cr - cw), cw, 0, cr, out, reasoning,
                            service_tier=cfg.get("tier"), events=events, ts=ts)

        visited = set()
        while active:
            tid = active.pop()
            visited.add(tid)
            info = meta.get(tid, {})
            parent = info.get("parent")
            title = info.get("name") or info.get("title") or info.get("agent_nickname") or info.get("agent_role")
            register_session(sessions, sid(tid), _tool(tid, meta), title, info.get("cwd"), sid(parent) if parent else "")
            if parent and parent not in visited:
                active.add(parent)
