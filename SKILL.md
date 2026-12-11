---
name: tokenglass
description: Build, customize, and deploy a personal AI coding token telemetry dashboard, thinking-effort cost analyzer, and shareable Swiss-editorial poster studio tailored to the user's exact local tools, machines, and personal brand.
---

# TokenGlass Agent-Native Customization Blueprint

Use this skill when a user asks you (Claude Code, Codex, Cursor, Windsurf, or Antigravity) to set up, customize, or deploy **TokenGlass** for their own AI coding stack, custom private proxies/CLI tools, multi-machine sync, or personal visual brand.

Every engineering invariant below was distilled from real production deployments so you do not repeat common pitfalls.

---

## Phase 1 — Discover the User's Local Environment (Read-Only)

Before asking questions, inspect what exists on the current machine (never read or transmit prompt bodies or secrets — only verify folder presence and log schema):

1. Check standard CLI telemetry roots:
   - `~/.claude*/projects/**/*.jsonl` (Claude Code & multi-profile variants)
   - `~/.codex*/sessions/**/*.jsonl` and `archived_sessions/` (OpenAI Codex CLI)
   - `~/.gemini/tmp/*/chats/session-*.json` (Google Gemini CLI)
   - `~/.local/share/opencode/storage/message/**/*.json` (OpenCode)
   - Check if `ccusage` is installed (`command -v ccusage`) for instant import compatibility.
2. Check if the user has any custom/private AI wrappers, IDE extensions, or proxy caches they want tracked.
3. Check runtime availability: `python3 --version`, `go version`, `docker --version`, `tailscale status`.

---

## Phase 2 — Three-Question Alignment

Ask the user only the 3 decisions that actually change architecture:

1. **Deployment Topology**:
   - **Local only** (`python3 cli.py serve`)
   - **Static showcase** (`python3 cli.py export --out dist/` → GitHub Pages / Cloudflare Pages)
   - **Self-hosted multi-machine cloud** (Go + SQLite WAL ~18 MB RAM + 10-minute Push from MacBook / Workstation / Cloud VPS via Tailscale HTTPS or Caddy)
2. **Custom Collectors**:
   - Standard built-ins (`Claude Code`, `Codex`, `Gemini CLI`, `OpenCode`, `ccusage`) or do they want a custom collector added under `collectors/` conforming to `SCHEMA.md`?
3. **Personal Brand & Visual Theme**:
   - Pick a built-in preset (`obsidian-cyan`, `swiss-paper`, `emerald-mono`) OR provide their personal brand hex pair, brand name, poster footer handle, and optional custom poster backdrop art.

---

## Phase 3 — Implement & Customize (Mandatory Engineering Invariants)

Apply the user's choices while strictly enforcing these production invariants:

### 1. Collector Correctness
- **Streaming Deduplication (Claude Code)**: Claude Code emits multiple JSONL chunks per assistant turn. Always deduplicate on `(requestId, message.id)` and retain the entry with maximum `output_tokens`.
- **Cumulative Deltas (Codex)**: Codex `token_count` events report running session totals; compute deltas against the previous event and reset cleanly if a counter restarts.
- **Python 3.9+ Timestamp Safety**: Never pass raw ISO timestamps with 3-digit milliseconds (e.g. `.500Z`) directly into `datetime.fromisoformat()` without normalizing fractional seconds to 6 digits (`collectors.common.parse_iso_ts`).
- **macOS TCC `PermissionError` Guard**: On macOS, `launchd` agents without Full Disk Access may hit `PermissionError` on external volumes. Catch `PermissionError`, append `permission_denied:<path>` to `notes`, and **omit `min_date`** in the push payload so the Go server executes an **additive `UPSERT`** instead of wiping previously synced history.
- **5-Tier Thinking Effort Normalization**: Always normalize vendor-specific effort strings/budgets (`xhigh`, `ultrathink`, `max`, `high`, `adaptive`, `auto`, `medium`, `low`, `minimal`, `off`, numeric budgets) through `collectors.common.normalize_effort()` into the canonical 5 tiers (`max`, `high`, `medium`, `low`, `off`, `unset`) while keeping `effort_raw` for tooltip transparency.
- **Profile Privacy**: Never put raw email addresses or full local file paths into `account` or `machine` fields; route folder suffixes through `anonymize_account()`.

### 2. Frontend Performance & Visual Craft
- **GPU-Lite Liquid Glass**: Never attach multi-pass SVG `<feDisplacementMap>` filters to large scrolling cards, and never use `filter: blur(60px+)` on large animated background orbs. Use single-pass hardware-composited `backdrop-filter: blur(12px) saturate(1.48)` + CSS radial gradients + crisp vector SVG accents.
- **3 Families × 4 Tiers OKLCH Color System**: Keep model family hue anchors intact (Claude terracotta orange, GPT emerald green, Gemini violet purple, Other indigo/slate) with monotonic sequential lightness (Tier 4 flagship darkest/richest → Tier 1 fast lightest).
- **Single-File Rebranding**: Put brand name, eyebrow, default preset, default language, and poster handle in `web/brand.config.js` so upstream updates merge cleanly.
- **Clear Window Semantics (No Misleading Streaks)**: Display `Last XX Days` / `近 XX 天` prominently on the heatmap summary and exported posters — never replace it with an ambiguous streak counter that makes viewers misread total token spend over the wrong time horizon.
- **Anti-Overflow Poster Typography**: Any custom poster edits must route dynamic numbers and model names through `fitFont()` in `web/poster.js` and clamp rightmost heatmap month labels to `x + w - tw`.

### 3. Pricing Integrity
- Keep `pricing.json` as the single source of truth; both Python (`collectors/common.py`) and Go (`server/main.go`) perform exact match first, then **longest-prefix match** so newly dated model snapshots auto-price cleanly.
- Never silently hide unpriced models: emit `"priced": false` so the UI surfaces an explicit `Unpriced` badge.

---

## Phase 4 — Automated Verification Checklist

Before declaring completion, run and verify all four checks:

1. **Unit Tests**:
   ```bash
   python3 -m unittest discover -s tests -v
   cd server && go test -v ./...
   ```
2. **Privacy Audit (Mandatory before pushing to any Git repo)**:
   ```bash
   python3 scripts/privacy_audit.py
   ```
3. **Visual Verification**:
   - Launch `python3 cli.py serve` (or `python3 cli.py demo`) and verify in a real browser:
     - Desktop `1280×800` (Dark + Light, zero console errors, zero horizontal overflow)
     - Mobile `390×844` (touch targets, smooth horizontal scroll on heatmap)
     - Poster Studio (`9:16` Story + `16:10` Wide, both Show Cost & Hide Cost modes, verifying zero text overlap or clipping).
4. **Live Sync Verification (if self-hosting Go server)**:
   - Confirm `GET /api/health` returns `"ok": true`
   - Confirm unauthenticated `POST /api/ingest` returns `401 Unauthorized`
   - Confirm `python3 cli.py push` succeeds and records appear in `GET /api/usage`.
