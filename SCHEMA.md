# TokenGlass Canonical Schema (v1)

This document defines the canonical data contract shared by:
- Python collectors (`collectors/`)
- `python3 cli.py scan` / `export` (`data/usage.json`)
- Go + SQLite WAL server (`POST /api/ingest` and `GET /api/usage`)
- Frontend renderer (`web/app.js`) and Poster Studio (`web/poster.js`)

Any custom collector or third-party adapter that produces this schema works with the entire TokenGlass UI, heatmap, thinking-effort analyzer, and poster studio automatically.

---

## 1. Dashboard Response Payload (`GET /api/usage` & `data/usage.json`)

```json
{
  "schema_version": 1,
  "generated_at": "2026-12-11T16:00:00+08:00",
  "days": 180,
  "dates": ["2026-06-15", "..."],
  "machines": [
    {
      "id": "macbook-pro",
      "label": "MacBook Pro",
      "icon": "macbook",
      "status": "ok",
      "records": 912,
      "last_seen_at": "2026-12-11T16:00:00+08:00"
    }
  ],
  "pricing": { "updated_at": "2026-12-11", "unit": "USD per 1M tokens", "models": {} },
  "records": [
    {
      "date": "2026-12-11",
      "machine": "macbook-pro",
      "machine_label": "MacBook Pro",
      "tool": "Claude Code",
      "account": "default",
      "family": "Claude",
      "model": "claude-opus-4-6",
      "effort": "high",
      "effort_raw": "High",
      "calls": 18,
      "sid_ids": [0, 1],
      "input_uncached": 84200,
      "cache_write_5m": 124000,
      "cache_write_1h": 18000,
      "cache_write": 142000,
      "cache_read": 2180000,
      "total_input": 2406200,
      "output": 29400,
      "reasoning": 9800,
      "total_tokens": 2435600,
      "priced": true,
      "cost_uncached": 0.421,
      "cost_cache_write": 0.955,
      "cost_cache_read": 1.09,
      "cost_output": 0.735,
      "cost_reasoning": 0.245,
      "cost_total": 3.201,
      "cost_saved": 9.81
    }
  ]
}
```

### Supported `machine.icon` Values
`macbook` · `macmini` · `linux` · `cloud` · `aws`

---

## 2. Ingest Payload (`POST /api/ingest`)

Sent by `python3 cli.py push` (supports optional `Content-Encoding: gzip` and `Authorization: Bearer <token>`):

```json
{
  "schema_version": 1,
  "machine": "macbook-pro",
  "label": "MacBook Pro",
  "icon": "macbook",
  "min_date": "2026-06-15",
  "notes": [],
  "records": [
    {
      "date": "2026-12-11",
      "tool": "Codex",
      "account": "default",
      "family": "GPT",
      "model": "gpt-5.4",
      "effort": "max",
      "effort_raw": "xhigh",
      "calls": 12,
      "sids": ["cx:default:session-1"],
      "input_uncached": 54000,
      "cache_write_5m": 0,
      "cache_write_1h": 0,
      "cache_read": 1420000,
      "output": 19500,
      "reasoning": 8400
    }
  ]
}
```

### Partial-Scan Safety Contract
- When `min_date` is **non-empty**, the server atomically replaces `machine`'s rows for `date >= min_date` inside a single SQLite transaction.
- When `min_date` is **empty (`""`)** (e.g., a collector hit `PermissionError` on an external disk), the server performs an **additive `UPSERT`** so existing rows on the server are never deleted.

---

## 3. 5-Tier Thinking Effort Normalization Standard

AI providers rename thinking effort levels frequently (`xhigh`, `ultrathink`, `max`, `adaptive`, numeric `budgetTokens`, etc.). TokenGlass normalizes every raw value into a durable 5-tier scale + `unset`, while storing `effort_raw` for drill-down inspection:

| Canonical Tier | Signal Bars | Accepted Aliases / Budgets |
| --- | --- | --- |
| `max` | 4 / 4 | `xhigh`, `extra_high`, `max`, `ultra`, `ultrathink`, `extreme`, ratio ≥ 0.85, budget ≥ 24,000 |
| `high` | 3 / 4 | `high`, ratio 0.65–0.84, budget 12,000–23,999 |
| `medium` | 2 / 4 | `medium`, `med`, `auto`, `adaptive`, `default`, `balanced`, ratio 0.40–0.64, budget 4,096–11,999 |
| `low` | 1 / 4 | `low`, `light`, `fast`, ratio 0.20–0.39, budget 1–4,095 |
| `off` | 0 / 4 | `off`, `none`, `minimal`, `disabled`, `false`, `0` |
| `unset` | muted dots | Not reported by the tool/log |

---

## 4. 3 Families × 4 Tiers OKLCH Color Standard

Following ColorBrewer sequential lightness principles, heavier flagship models carry deeper, richer chroma/lightness while lightweight fast models carry softer tints within their vendor hue anchor:

- **Claude (Anthropic)**: Terracotta Orange (`hue 32°–49°`) — Tier 4 Opus → Tier 3 Sonnet → Tier 1 Haiku
- **GPT (OpenAI)**: Emerald Green (`hue 158°–174°`) — Tier 4 GPT-5.4 / o3 → Tier 3 Codex → Tier 2 Mini → Tier 1 Nano
- **Gemini (Google)**: Starlight Violet (`hue 288°–304°`) — Tier 4 Gemini 3.1 Pro → Tier 3 2.5 Pro → Tier 2 Flash → Tier 1 Flash-Lite
- **Other (e.g., DeepSeek)**: Slate Indigo (`hue 250°`)

---

## 5. Privacy Rules for Contributors & Forks

1. Never collect or store prompt text, assistant messages, repository paths, or git branch names.
2. Always anonymize multi-profile suffixes containing email addresses via `anonymize_account()`.
3. Run `python3 scripts/privacy_audit.py` before opening a PR or publishing a static export.
