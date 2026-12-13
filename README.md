<div align="center">

# TokenGlass

**Track AI coding usage and estimated cost across machines, trace tasks down to individual calls, and share a branded PNG from a bilingual dashboard.**

[![CI](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml/badge.svg)](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ACDE7.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20(Zero%20Deps)-3776AB.svg)](#10-second-quickstart)
[![Go 1.22+](https://img.shields.io/badge/Go%20Server-~18MB%20RAM%20(SQLite%20WAL)-00ADD8.svg)](deploy/DEPLOY.md)
[![Agent Skill](https://img.shields.io/badge/Agent--Native-SKILL.md-F3B81B.svg)](SKILL.md)

**English** · [简体中文](README.zh-CN.md) · [Deploy Guide](deploy/DEPLOY.md) · [Schema v2](SCHEMA.md) · [Agent Skill](SKILL.md)

</div>

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="TokenGlass Liquid Glass Dashboard · Dark Obsidian Cyan" width="49%" />
  <img src="docs/screenshots/dashboard-light.png" alt="TokenGlass Liquid Glass Dashboard · Light Paper" width="49%" />
</p>

> All screenshots above are rendered from TokenGlass's built-in 180-day synthetic dataset (`python3 cli.py demo`). Zero real personal data is bundled in this repository.

---

## Features at a glance

| Question | Where to look |
| --- | --- |
| When did usage spike? | Precision time window, activity scrubber, multi-day heatmap selection and trend drill-down |
| Which client made the calls? | Six client labels across Claude App, Claude Code CLI, Claude SDK, Codex App, Codex CLI and Codex Exec, plus Gemini CLI, OpenCode and daily ccusage imports |
| What did acceleration cost? | Five service tiers, model multipliers, base cost and tier adjustments |
| Which task drove usage? | Tasks groups roots and subagents. Calls shows token counts and cost for each event. |
| What can I share? | English and Chinese, three presets, a light/dark toggle, display masking, three poster sizes and static export |
| How can I extend it? | Go and SQLite WAL sync, the [data contract](SCHEMA.md) and the [collector guide](SKILL.md) |

## Key features

### 1. Trace a time window down to a call

Choose **3H**, **24H** or **Today** on a live dashboard. Open **Custom** to drag either endpoint, move the entire window, or use the calendar and hour, minute and second wheels. Apply the selection to save its exact bounds in the URL as `from` and `to`. Today's chart marks **Now** and shades future hours.

Select one heatmap cell to jump to that day. Drag or Shift-click to extend the selection on desktop. On touch screens, enable **Select days** and tap the two endpoints. Review the totals before applying the range. Select a trend bar to inspect calls in that bucket.

**Tasks** groups root sessions and subagents by machine. Expand a task to compare session cost shares and open the call log for that tree. Both lists support search, tier filters, pagination and sorting by cost, tokens or recency. Clear the chip to leave the drill-down.

### 2. Compare service prices and reasoning effort

The five billing tiers are `standard`, `fast`, `ultrafast`, `flex` and `batch`. Their defaults are 1×, 2×, 6×, 0.5× and 0.5×. Model-specific pricing takes precedence. See **API Pricing** for supported multipliers. Expand a call to inspect uncached input, cache reads and writes, output, reasoning and the adjustment to base cost. Reasoning is included in output.

Thinking effort has a separate scale of Max, High, Medium, Low and Off. Raw values and unset entries are preserved. Expand a model to compare average cost per request and reasoning share across effort levels.

<p align="center">
  <img src="docs/screenshots/thinking-effort-drilldown.png" alt="Token Composition and 5-Tier Thinking Effort Drill-Down" width="92%" />
</p>

### 3. Poster Studio

The poster follows the active filters and time window, including Today, Last 3H or a custom interval. Render PNGs locally in 9:16 (1080×1920), 3:4 (1080×1440) or 16:10 (1280×800). Choose Obsidian Cyan, Swiss Paper or Emerald Mono with a ribbon, grid or uploaded background. Edit the footer handle and use **Hide Cost** before sharing.

<p align="center">
  <img src="docs/screenshots/poster-story-dark.png" alt="TokenGlass 9:16 Story Dark Poster · Obsidian Cyan" height="440" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/poster-landscape-light.png" alt="TokenGlass 16:10 Wide Light Poster · Swiss Paper" height="440" />
</p>

### 4. Collection and pricing

Claude streaming records are deduplicated by request and message. Codex converts cumulative counters to deltas and reads both active and archived `.jsonl` and `.jsonl.zst` logs. Compressed logs require the `zstd` executable on PATH. Partial scans update matching rows without replacing whole windows.

`pricing.json` uses exact model IDs followed by longest-prefix matching. The dashboard flags unpriced models. Cost represents estimated API value and may differ from a subscription bill.

---

## 10-Second Quickstart

The demo and uncompressed logs need only the Python 3.9+ standard library.

```bash
git clone https://github.com/Wangnov/TokenGlass.git
cd TokenGlass

# 1. Preview immediately with 180 days of synthetic multi-machine data
python3 cli.py demo --open

# 2. Or scan your own local Claude Code / Codex / Gemini CLI / OpenCode logs
python3 cli.py serve --no-titles --open
```

### Pipe Directly from `ccusage`
Already using `ccusage`? Visualize your `ccusage` history in TokenGlass with one command:

```bash
npx ccusage@latest daily --json | python3 cli.py import-ccusage - --serve --open
```

### Export a Static Site (GitHub Pages / Cloudflare Pages / Vercel)
```bash
python3 cli.py export --out dist/
# Or preview with synthetic demo data:
python3 cli.py export --demo --out dist/
```

Static pages load `data/usage.json` directly. They retain daily presets, the heatmap, rankings and posters. Tasks and Calls explain why event details are unavailable. Preview locally with `python3 -m http.server 8080 --directory dist`.

---

## Multi-Machine Self-Hosted Server (~18 MB RAM)

Aggregate telemetry across your laptop, desktop workstation, and cloud servers using the zero-CGO Go + SQLite WAL server:

```bash
# Start server with Docker Compose
export TOKENGLASS_TOKEN=$(openssl rand -hex 32)
docker compose -f deploy/docker-compose.yml up -d --build

# Push from each machine (can be scheduled every 10m via launchd / systemd timer)
python3 cli.py push \
  --url http://127.0.0.1:8765 \
  --token "$TOKENGLASS_TOKEN" \
  --machine-id macbook-pro \
  --machine-label "MacBook Pro" \
  --no-titles \
  --machine-icon macbook
```

See [deploy/DEPLOY.md](deploy/DEPLOY.md) for bare-metal `systemd`, macOS `LaunchAgent`, Tailscale HTTPS, and Caddy reverse-proxy recipes.

---

## Agent-Native Customization (`SKILL.md`)

Want to plug in your own private proxy, custom IDE parser, personal brand palette, or custom artwork without fighting boilerplate? Point **Claude Code**, **Codex**, **Cursor**, or **Antigravity** at [`SKILL.md`](SKILL.md):

> *"Read `SKILL.md` and `SCHEMA.md` in this repo, discover my local AI coding tools, add a collector for my custom proxy, apply my brand colors in `web/brand.config.js`, and verify everything passes `scripts/privacy_audit.py`."*

For simple branding edits, just modify the single file [`web/brand.config.js`](web/brand.config.js):

```js
window.TOKENGLASS_CONFIG = {
  brandName: "TokenGlass",
  eyebrow: "TOKENGLASS · AI TELEMETRY",
  posterHandle: "@yourhandle",
  defaultPreset: "obsidian-cyan", // "obsidian-cyan" | "swiss-paper" | "emerald-mono"
  defaultLang: "en",              // "auto" | "en" | "zh"
};
```

---

## Privacy & Verification

| Control | What it protects |
| --- | --- |
| Mask details | Conceals session titles, folders and task chip titles on screen. Requests and responses may still contain sensitive data. |
| `serve --no-titles` and `push --no-titles` | Keep parent links while skipping titles and working directories. Default collection may derive a Claude title from a user message excerpt. The flag does not erase previous uploads. |
| `export` | Publishes allowlisted daily data without session titles, paths, raw session IDs or event details. Real hosts and accounts are replaced. |
| Hide Cost | Removes poster amounts. Token counts, selected scope, host labels and the footer remain visible. |

Restrict live read endpoints and access logs. The ingest token only protects ingestion. Review branding, custom prices and aggregate activity before publishing a static bundle.

Before publishing a fork or static export, run the built-in test suite and anti-leak privacy audit:

```bash
python3 -m unittest discover -s tests -v
cd server && go test -v -race ./... && cd ..
python3 scripts/privacy_audit.py
```

---

## License & Attributions

Released under the [MIT License](LICENSE). Self-hosted variable fonts (**Hubot Sans** & **Mona Sans**, SIL OFL 1.1) and third-party icons are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
