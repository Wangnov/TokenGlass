<div align="center">

# TokenGlass

**瑞士编辑风 AI 编程 Token 遥测看板、5 级思考强度成本分析器，以及可分享的 9:16 / 3:4 / 16:10 战报海报工坊。**

[![CI](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml/badge.svg)](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ACDE7.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20零外部依赖-3776AB.svg)](#10-秒快速体验)
[![Go 1.22+](https://img.shields.io/badge/Go%20服务端-~18MB%20内存%20SQLite%20WAL-00ADD8.svg)](deploy/DEPLOY.md)
[![Agent Skill](https://img.shields.io/badge/Agent--Native-SKILL.md-F3B81B.svg)](SKILL.md)

[English](README.md) · **简体中文** · [部署指南](deploy/DEPLOY.md) · [数据规范 Schema v1](SCHEMA.md) · [Agent 定制技能](SKILL.md)

</div>

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="TokenGlass 深色液态玻璃看板" width="49%" />
  <img src="docs/screenshots/dashboard-light.png" alt="TokenGlass 浅色纸白看板" width="49%" />
</p>

> 以上所有截图均由内置的 180 天合成演示数据（`python3 cli.py demo`）渲染生成，仓库中不包含任何真实个人数据。

---

## 为什么做 TokenGlass？

开源社区已有非常优秀的命令行表格统计（`ccusage`）、macOS 菜单栏额度监控（`CodexBar`）与终端 TUI（`tokscale`）。**TokenGlass 与它们互补**，专门填补多机器、多模型重度 AI 编程用户的四个生态空位：

| 核心能力 | 命令行 / TUI 工具 | 菜单栏额度工具 | **TokenGlass** |
| --- | :---: | :---: | :---: |
| **GPU 友好液态玻璃 Web 看板**（桌面 + 移动端、单图标深浅色切换、3 套主题预设、中英切换） | — | — | **支持** |
| **可分享 9:16 / 3:4 / 16:10 战报海报工坊**（隐藏费用隐私模式、自定义页脚署名与底图） | — | — | **支持** |
| **5 级思考强度成本透视**（`极高/高/中/低/关` 归一 + 展开对比单次均价与思考占比） | — | — | **支持** |
| **极轻多机自托管同步**（单 Go 二进制 + SQLite WAL，常驻内存 ~18 MB） | — | — | **支持** |
| **生态互联**（兼容 `ccusage daily --json` 管道导入 + 原生采集 Claude Code / Codex / Gemini CLI / OpenCode） | 部分 | 部分 | **支持** |
| **Agent-Native 定制蓝图**（附带 `SKILL.md`，让你的 AI Agent 按需为你定制私有代理与个人品牌） | — | — | **支持** |

---

## 核心特性

### 1. 5 级思考强度归一与单模型成本下钻
各厂商的思考强度命名经常变动（`xhigh`、`ultrathink`、`max`、`adaptive`、数字 `budgetTokens` 等）。TokenGlass 将所有原始标注统一映射到抗改版的 **5 级标准桶**（`Max` / `High` / `Medium` / `Low` / `Off`），同时保留原始标签，点击任意模型即可展开对比各档位的 **单次均耗 / 单次均价** 与 **思考 Token 占比**。

<p align="center">
  <img src="docs/screenshots/thinking-effort-drilldown.png" alt="Token 构成分布与 5 级思考强度单模型下钻" width="92%" />
</p>

### 2. 瑞士编辑风战报海报工坊
在浏览器端直接渲染并导出防溢出高清 PNG，支持 **朋友圈 9:16（`1080×1920`）**、**小红书 3:4（`1080×1440`）** 与 **桌面横版 16:10（`1280×800`）**：
- **纯 Canvas 2D 光学丝带底景**：零外部版权图片依赖，随三套预设（`Obsidian Cyan` / `Swiss Paper` / `Emerald Mono`）自动变色，也支持切换极简网格或上传你自己的 AI 艺术底图。
- **分享隐私与防误读设计**：一键切换「隐藏费用」、实时修改页脚署名，并以大字号清晰展示 **`近 XX 天`** 时间窗口（拒绝令人误解的连续打卡口径）。

<p align="center">
  <img src="docs/screenshots/poster-story-dark.png" alt="9:16 深色曜石青战报海报" height="440" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/poster-landscape-light.png" alt="16:10 浅色瑞士红蓝横版海报" height="440" />
</p>

### 3. 生产级工程细节打磨
- **GPU 友好液态玻璃**：采用单通道硬件加速 `backdrop-filter` + 纯 CSS/SVG 光学底景，彻底移除耗电卡顿的 SVG 位移滤镜和大面积高斯模糊圆球，流畅 60fps。
- **3 家族 × 4 等级 OKLCH 配色标准**：按 ColorBrewer 顺序明度原则，Claude 暖赤陶橙、GPT 翡翠绿、Gemini 星芒紫、DeepSeek/Other 靛蓝——旗舰模型越深浓、轻量模型越浅淡。
- **零重复计数采集器**：Claude Code 按 `(requestId, message.id)` 流式去重保留最大 `output_tokens`；Codex 按会话累计值精确求差；内置 Python 3.9+ 毫秒 ISO 时间解析修复。
- **macOS TCC 权限保护**：遇到外接磁盘 `PermissionError` 局部扫描时自动省略 `min_date`，Go 服务端执行增量 `UPSERT`，绝不误删云端已有历史数据。
- **官方单价库透明计价**：内置 `pricing.json` 支持最长前缀自动匹配新日期快照（附 `scripts/sync_pricing.py` 一键比对最新单价），未收录模型自动标注「未定价」徽章。

---

## 10 秒快速体验

仅需 Python 3.9+ 标准库，零外部依赖：

```bash
git clone https://github.com/Wangnov/TokenGlass.git
cd TokenGlass

# 1. 一键运行 180 天合成多机演示数据（支持 URL 参数 ?lang=zh 切换中文）
python3 cli.py demo --open

# 2. 或直接扫描本机 Claude Code / Codex / Gemini CLI / OpenCode 真实日志
python3 cli.py serve --open
```

### 一键接管 `ccusage` 数据
如果你已在用 `ccusage`，可以直接通过管道把数据喂给 TokenGlass 看板与海报工坊：

```bash
npx ccusage@latest daily --json | python3 cli.py import-ccusage - --serve --open
```

### 导出纯静态站点（GitHub Pages / Cloudflare Pages / Vercel）
```bash
python3 cli.py export --out dist/
# 或导出合成 Demo 站点：
python3 cli.py export --demo --out dist/
```

---

## 多机器自托管云端部署（~18 MB 内存）

使用零 CGO 的 Go + SQLite WAL 轻量服务端，把你的 MacBook、台式机与云端开发机数据每 10 分钟自动聚合到一个面板：

```bash
# 使用 Docker Compose 启动服务端
export TOKENGLASS_TOKEN=$(openssl rand -hex 32)
docker compose -f deploy/docker-compose.yml up -d --build

# 在每台机器上执行推送（可配 macOS LaunchAgent 或 Linux systemd timer 每 10 分钟执行）
python3 cli.py push \
  --url http://127.0.0.1:8765 \
  --token "$TOKENGLASS_TOKEN" \
  --machine-id macbook-pro \
  --machine-label "MacBook Pro" \
  --machine-icon macbook
```

完整的 `systemd`、macOS `LaunchAgent`、Tailscale HTTPS 内网穿透与 Caddy 自动证书配置，请查看 [deploy/DEPLOY.md](deploy/DEPLOY.md)。

---

## Agent-Native 定制（`SKILL.md`）

如果你用了私有代理、自定义 IDE 插件，或者想接入自己的品牌视觉与配色，可以直接把 [`SKILL.md`](SKILL.md) 喂给 **Claude Code / Codex / Cursor / Antigravity**：

> *“阅读仓库里的 `SKILL.md` 和 `SCHEMA.md`，探测我本机装了哪些 AI 编程工具，帮我新增一个私有工具采集器，把 `web/brand.config.js` 改成我的个人品牌配色，并跑通 `scripts/privacy_audit.py`。”*

仅改品牌名称、默认语言、主题预设和海报署名，只需编辑单文件 [`web/brand.config.js`](web/brand.config.js)：

```js
window.TOKENGLASS_CONFIG = {
  brandName: "TokenGlass",
  eyebrow: "TOKENGLASS · AI TELEMETRY",
  posterHandle: "@yourhandle",
  defaultPreset: "obsidian-cyan", // "obsidian-cyan" | "swiss-paper" | "emerald-mono"
  defaultLang: "zh",              // "auto" | "en" | "zh"
};
```

---

## 隐私边界与发布前自检

TokenGlass **仅读取 Token 计数、模型 ID、时间戳与思考强度元数据**，绝不读取或上传任何对话正文、代码片段或项目路径；含邮箱的目录后缀会自动脱敏哈希。

提交 PR 或发布自己的静态站前，请运行全套测试与隐私防泄露审计：

```bash
python3 -m unittest discover -s tests -v
cd server && go test -v -race ./... && cd ..
python3 scripts/privacy_audit.py
```

---

## 开源协议与致谢

本项目基于 [MIT License](LICENSE) 开源。自托管可变字体（**Hubot Sans** 与 **Mona Sans**，SIL OFL 1.1）及第三方图标声明详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
