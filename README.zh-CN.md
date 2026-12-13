<div align="center">

# TokenGlass

**在同一块双语看板上查看 AI 编程用量、估算费用、追踪任务与子 Agent，并生成可定制的分享海报。**

[![CI](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml/badge.svg)](https://github.com/Wangnov/TokenGlass/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ACDE7.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20零外部依赖-3776AB.svg)](#10-秒快速体验)
[![Go 1.22+](https://img.shields.io/badge/Go%20服务端-~18MB%20内存%20SQLite%20WAL-00ADD8.svg)](deploy/DEPLOY.md)
[![Agent Skill](https://img.shields.io/badge/Agent--Native-SKILL.md-F3B81B.svg)](SKILL.md)

[English](README.md) · **简体中文** · [部署指南](deploy/DEPLOY.md) · [数据规范 Schema v2](SCHEMA.md) · [Agent 定制技能](SKILL.md)

</div>

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="TokenGlass 深色液态玻璃看板" width="49%" />
  <img src="docs/screenshots/dashboard-light.png" alt="TokenGlass 浅色纸白看板" width="49%" />
</p>

> 以上所有截图均由内置的 180 天合成演示数据（`python3 cli.py demo`）渲染生成，仓库中不包含任何真实个人数据。

---

## 功能一览

| 你想了解什么 | 在哪里看 |
| --- | --- |
| 哪个时段用量突增 | 精确时间窗、活跃度滑轨、热力图连选和趋势柱下钻 |
| 哪个客户端产生调用 | Claude App、Claude Code CLI、Claude SDK、Codex App、Codex CLI、Codex Exec 六端细分，另支持 Gemini CLI、OpenCode 和 ccusage 日级导入 |
| 哪部分费用来自加速 | 五档服务筛选、倍率表、基础费用与档位差额 |
| 哪个任务带动了消耗 | 「按任务」归并根会话与子 Agent，「调用流水」展示逐条用量与费用 |
| 如何分享 | 中英切换、三套主题、深浅色单按钮、页面打码、三种画幅与静态导出 |
| 如何接入其他机器和工具 | Go 与 SQLite WAL 同步，[数据规范](SCHEMA.md) 和 [采集器开发指南](SKILL.md) |

## 核心特性

### 1. 从时间窗追到单次调用

在实时看板选择近 3 小时、近 24 小时或今天，也可以展开「自定义」，拖动滑轨两端或整段平移，再用日历和时分秒滚轮微调。应用后，地址中的 `from`、`to` 会记录精确窗口。今天的趋势图用「此刻」和浅色遮罩标出未来时段。

热力图点一天即可查看当天。桌面可拖动或按住 Shift 再点终点，触屏先开启「连选」再点起止日期。确认汇总后可切换整个看板。点击趋势柱可直接查看该时间切片的调用。

「按任务」显示根会话、工作区、子 Agent 数量和费用占比。展开任务可查看各会话用量，再进入整棵任务树的流水。两个列表均支持搜索、档位筛选、费用或 Token 或最近时间排序及分页。点击条件标签可清除下钻限制。

### 2. 分开看服务计费与思考强度

服务档位为 `standard`、`fast`、`ultrafast`、`flex`、`batch`。默认倍率依次为 1×、2×、6×、0.5×、0.5×，具体以模型的定价规则为准。定价表列出各模型支持的倍率。展开流水可核对直传输入、缓存读写、输出、思考量和费用差额。思考量已计入输出。

思考强度另分极高、高、中、低、关五级，保留未标注项与原始值。展开模型排行可比较不同强度的单次均价及思考量占比。

<p align="center">
  <img src="docs/screenshots/thinking-effort-drilldown.png" alt="Token 构成分布与 5 级思考强度单模型下钻" width="92%" />
</p>

### 3. 海报工坊

海报沿用当前筛选与时间窗，标明今天、近 3 小时或自定义起止时间。浏览器可直接生成 9:16（1080×1920）、3:4（1080×1440）和 16:10（1280×800）PNG。使用 Obsidian Cyan、Swiss Paper 或 Emerald Mono 预设，选择光学丝带、网格或上传自定义背景。可编辑页脚署名并隐藏费用。

<p align="center">
  <img src="docs/screenshots/poster-story-dark.png" alt="9:16 深色曜石青战报海报" height="440" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/poster-landscape-light.png" alt="16:10 浅色瑞士红蓝横版海报" height="440" />
</p>

### 4. 数据来源与定价

Claude 流式记录按请求与消息去重，Codex 从累计计数计算增量。Codex 同时读取活跃和归档目录中的 `.jsonl` 与 `.jsonl.zst`，压缩日志需要系统安装 `zstd` 并可从 PATH 调用。部分扫描使用按键更新，避免整段覆盖。

`pricing.json` 按模型 ID 精确匹配，再尝试最长前缀。缺少价格时看板会标注「未定价」。费用是按 API 单价估算的用量价值，实际账单可能不同。

---

## 10 秒快速体验

演示和普通日志采集只需 Python 3.9+ 标准库。

```bash
git clone https://github.com/Wangnov/TokenGlass.git
cd TokenGlass

# 1. 一键运行 180 天合成多机演示数据（支持 URL 参数 ?lang=zh 切换中文）
python3 cli.py demo --open

# 2. 或直接扫描本机 Claude Code / Codex / Gemini CLI / OpenCode 真实日志
python3 cli.py serve --no-titles --open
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

静态包直接读取 `data/usage.json`。保留日级预设、热力图、排行与海报，任务和流水显示日级模式说明。可运行 `python3 -m http.server 8080 --directory dist` 在本地预览。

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
  --no-titles \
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

| 选项 | 保护范围 |
| --- | --- |
| 隐私打码 | 隐藏任务和流水中的会话标题、目录与下钻标题。只影响屏幕显示，查询和响应仍可能包含敏感内容。 |
| `serve --no-titles` 和 `push --no-titles` | 保留父子会话关系，跳过标题和工作目录。默认采集可能用用户消息片段生成 Claude 标题。此开关不会清除历史上传。 |
| `export` | 仅导出白名单日级数据，无会话标题、工作路径、原始会话 ID 或事件明细。真实主机与账号会被替换。 |
| 海报「隐藏费用」 | 隐藏金额，保留 Token、所选范围、机器显示名和署名。 |

请限制实时读取接口和访问日志的可见范围。写入令牌只保护写入端点。发布静态包前检查品牌配置、自定义价格与汇总数据。

提交 PR 或发布自己的静态站前，请运行全套测试与隐私防泄露审计：

```bash
python3 -m unittest discover -s tests -v
cd server && go test -v -race ./... && cd ..
python3 scripts/privacy_audit.py
```

---

## 开源协议与致谢

本项目基于 [MIT License](LICENSE) 开源。自托管可变字体（**Hubot Sans** 与 **Mona Sans**，SIL OFL 1.1）及第三方图标声明详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
