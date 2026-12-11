<div align="center">

# TokenGlass

**Swiss-editorial AI coding token telemetry dashboard, 5-tier thinking-effort cost analyzer, and shareable 9:16 / 3:4 / 16:10 poster studio.**

[![CI](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml/badge.svg)](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ACDE7.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20(Zero%20Deps)-3776AB.svg)](#10-second-quickstart)
[![Go 1.22+](https://img.shields.io/badge/Go%20Server-~18MB%20RAM%20(SQLite%20WAL)-00ADD8.svg)](deploy/DEPLOY.md)
[![Agent Skill](https://img.shields.io/badge/Agent--Native-SKILL.md-F3B81B.svg)](SKILL.md)

**English** · [简体中文](README.zh-CN.md) · [Deploy Guide](deploy/DEPLOY.md) · [Schema v1](SCHEMA.md) · [Agent Skill](SKILL.md)

</div>

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="TokenGlass Liquid Glass Dashboard — Dark Obsidian Cyan" width="49%" />
  <img src="docs/screenshots/dashboard-light.png" alt="TokenGlass Liquid Glass Dashboard — Light Paper" width="49%" />
</p>

> All screenshots above are rendered from TokenGlass's built-in 180-day synthetic dataset (`python3 cli.py demo`). Zero real personal data is bundled in this repository.

---

## Why TokenGlass?

Existing AI coding trackers already excel at CLI tables (`ccusage`), macOS menu-bar quota meters (`CodexBar`), and terminal leaderboards (`tokscale`). **TokenGlass complements them** by filling four gaps for engineers running multi-machine, multi-model AI workflows:

| Capability | Terminal CLI / TUI Trackers | Menu-Bar Quota Meters | **TokenGlass** |
| --- | :---: | :---: | :---: |
| **Swiss-Editorial GPU-Lite Liquid Glass Web UI** (Desktop + Mobile, Dark/Light, 3 Theme Presets) | — | — | **Yes** |
| **Shareable 9:16 / 3:4 / 16:10 PNG Poster Studio** (Hide-Cost privacy toggle, custom handle & art) | — | — | **Yes** |
| **5-Tier Thinking Effort Analytics** (`Max` / `High` / `Medium` / `Low` / `Off` + per-model avg cost/req) | — | — | **Yes** |
| **Multi-Machine Self-Hosted Push Sync** (Single Go binary + SQLite WAL, ~18 MB RAM) | — | — | **Yes** |
| **Ecosystem Interop** (`ccusage daily --json` pipe + Claude Code / Codex / Gemini CLI / OpenCode) | Partial | Partial | **Yes** |
| **Agent-Native Customization Blueprint** (`SKILL.md` for Claude Code / Codex / Cursor / Antigravity) | — | — | **Yes** |

---

## Key Features

### 1. Thinking Effort & Per-Model Cost Drill-Down
Provider naming shifts constantly (`xhigh`, `ultrathink`, `max`, `adaptive`, numeric `budgetTokens`). TokenGlass normalizes every vendor's effort signal into a durable **5-tier spectrum** (`Max`, `High`, `Medium`, `Low`, `Off`) while preserving raw tags, letting you expand any model to compare **average cost per request** and **reasoning token share** across effort tiers.

<p align="center">
  <img src="docs/screenshots/thinking-effort-drilldown.png" alt="Token Composition and 5-Tier Thinking Effort Drill-Down" width="92%" />
</p>

### 2. Swiss-Editorial Shareable Poster Studio
Export crisp, anti-overflow PNG posters directly from the browser in **9:16 Story (`1080×1920`)**, **3:4 Card (`1080×1440`)**, and **16:10 Wide (`1280×800`)** formats:
- **Procedural Canvas 2D Optical Glass Ribbon** — zero external copyrighted assets, automatically tinted to your active preset (`Obsidian Cyan`, `Swiss Paper`, or `Emerald Mono`), plus optional **Clean Grid** or **Custom Art upload**.
- **Privacy-First Controls** — one-click **Hide Cost** mode, customizable footer handle, and an unmistakable **`Last XX Days`** window badge (no misleading streak counters).

<p align="center">
  <img src="docs/screenshots/poster-story-dark.png" alt="TokenGlass 9:16 Story Dark Poster — Obsidian Cyan" height="440" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/poster-landscape-light.png" alt="TokenGlass 16:10 Wide Light Poster — Swiss Paper" height="440" />
</p>

### 3. Production-Hardened Telemetry Engineering
- **GPU-Lite Liquid Glass**: Single-pass hardware-composited `backdrop-filter` + pure CSS/SVG optical geometry — 60 fps scrolling with zero SVG `<feDisplacementMap>` jank.
- **3 Families × 4 Tiers OKLCH Color System**: Monotonic sequential lightness within vendor hue anchors (Claude terracotta orange, GPT emerald green, Gemini violet, DeepSeek/Other indigo) so flagship vs. lightweight models read at a glance.
- **Zero-Double-Counting Collectors**: Deduplicates Claude Code streaming chunks by `(requestId, message.id)` keeping max `output_tokens`; computes exact cumulative deltas for Codex CLI; supports Python 3.9+ ISO timestamps.
- **macOS TCC Safety Guard**: Automatically omits `min_date` on `PermissionError` partial scans so remote Go+SQLite history is updated via additive `UPSERT` instead of wiped.
- **Transparent Official API Pricing**: Ships `pricing.json` with longest-prefix snapshot matching (`scripts/sync_pricing.py` for diffs) and flags any unpriced model explicitly with an `Unpriced` badge.

---

## 10-Second Quickstart

Zero external Python packages required (Python 3.9+ stdlib only):

```bash
git clone https://github.com/Wangnov/TokenGlass.git
cd TokenGlass

# 1. Preview immediately with 180 days of synthetic multi-machine data
python3 cli.py demo --open

# 2. Or scan your own local Claude Code / Codex / Gemini CLI / OpenCode logs
python3 cli.py serve --open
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

TokenGlass reads **only token counters, model IDs, timestamps, and effort metadata** — never prompt text, code snippets, or repository contents. Multi-profile folder names containing email addresses are hashed automatically.

Before publishing a fork or static export, run the built-in test suite and anti-leak privacy audit:

```bash
python3 -m unittest discover -s tests -v
cd server && go test -v -race ./... && cd ..
python3 scripts/privacy_audit.py
```

---

## License & Attributions

Released under the [MIT License](LICENSE). Self-hosted variable fonts (**Hubot Sans** & **Mona Sans**, SIL OFL 1.1) and third-party icons are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
