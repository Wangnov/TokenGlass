"""Adapter for importing `ccusage` JSON exports (`ccusage daily --json` / `ccusage --json`).

Enables instant compatibility with the entire ccusage ecosystem (Claude Code, Codex, OpenCode,
Cline, Amp, Droid, GitHub Copilot CLI, etc.) without duplicating brittle log parsers.
"""

import json
import re

from .common import add_rec, normalize_model


def _infer_tool(model_id, default_tool):
    low = (model_id or "").lower()
    if "claude" in low:
        return "Claude Code CLI"
    if "gpt-" in low or "codex" in low or re.match(r"^o[134](-|$)", low):
        return "Codex CLI"
    if "gemini" in low:
        return "Gemini CLI"
    return default_tool


def parse_ccusage_json(raw_text, buckets, default_tool="ccusage"):
    """Parse `ccusage daily --json` payload into TokenGlass buckets. Returns record count."""
    data = json.loads(raw_text)
    rows = []
    if isinstance(data, dict):
        if isinstance(data.get("daily"), list):
            rows = data["daily"]
        elif isinstance(data.get("blocks"), list):
            rows = data["blocks"]
        elif isinstance(data.get("sessions"), list):
            rows = data["sessions"]
    elif isinstance(data, list):
        rows = data

    imported = 0
    for row in rows:
        if not isinstance(row, dict):
            continue
        date = str(row.get("date") or row.get("startTime") or "")[:10]
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
            continue

        breakdowns = row.get("modelBreakdowns")
        if isinstance(breakdowns, list) and breakdowns:
            for mb in breakdowns:
                if not isinstance(mb, dict):
                    continue
                raw_m = mb.get("modelName") or mb.get("model") or "unknown"
                fam, model = normalize_model(raw_m)
                in_tok = int(mb.get("inputTokens") or 0)
                out_tok = int(mb.get("outputTokens") or 0)
                cw_tok = int(mb.get("cacheCreationTokens") or 0)
                cr_tok = int(mb.get("cacheReadTokens") or 0)
                reas_tok = int(mb.get("reasoningTokens") or 0)
                tool = mb.get("tool") or _infer_tool(model, default_tool)
                add_rec(
                    buckets, date, tool, "ccusage", fam, model, mb.get("effort"),
                    f"ccusage:{date}:{model}", int(mb.get("requests") or 1),
                    in_tok, cw_tok, 0, cr_tok, out_tok, reas_tok, service_tier=mb.get("service_tier") or row.get("service_tier"),
                )
                imported += 1
        else:
            models = row.get("modelsUsed") or [row.get("model") or "claude-sonnet-4-5"]
            raw_m = models[0] if isinstance(models, list) and models else "claude-sonnet-4-5"
            fam, model = normalize_model(raw_m)
            in_tok = int(row.get("inputTokens") or 0)
            out_tok = int(row.get("outputTokens") or 0)
            cw_tok = int(row.get("cacheCreationTokens") or 0)
            cr_tok = int(row.get("cacheReadTokens") or 0)
            reas_tok = int(row.get("reasoningTokens") or 0)
            tool = _infer_tool(model, default_tool)
            add_rec(
                buckets, date, tool, "ccusage", fam, model, row.get("effort"),
                f"ccusage:{date}:{model}", int(row.get("requests") or 1),
                in_tok, cw_tok, 0, cr_tok, out_tok, reas_tok, service_tier=row.get("service_tier"),
            )
            imported += 1
    return imported
