---
name: tokenglass
description: Customize TokenGlass collectors, Schema v2 events and task trees, service pricing, dashboard branding, and PNG posters.
---

# TokenGlass customization guide · 定制指南

Use this guide for local setup, custom collectors, dashboard changes or self-hosted sync. Read [SCHEMA.md](SCHEMA.md) before changing data formats. Keep test fixtures synthetic and never include real session metadata in examples, screenshots or commits.

本指南适用于本机部署、自定义采集器、前端改造和多机同步。先核对 [Schema v2](SCHEMA.md)。测试样本使用合成数据，示例、截图和提交都不能包含真实会话信息。

## 1. Scope and discovery · 确认范围

* Check the requested deployment mode. `demo` uses synthetic data, `serve` reads local or imported usage, `export` creates a daily site, and `push` sends one machine to a Go server. Use `--no-titles` for live or push workflows when names and paths are unnecessary. Ask about deployment or data sharing only when the user's instructions leave those decisions open.
* Check directory presence and supported formats without printing log bodies or secrets. Claude uses `~/.claude*/projects/`, Codex uses `~/.codex*/sessions/` and `archived_sessions/`, Gemini CLI uses `~/.gemini/tmp/*/chats/`, and OpenCode uses `~/.local/share/opencode/storage/message/`. For Codex `.jsonl.zst`, check `command -v zstd`. Daily ccusage JSON can use `import-ccusage`.
* 先区分合成演示、本机实时服务、静态导出与多机推送。仅核对目录、格式和必要的依赖，不输出日志正文或密钥。标题与目录没有必要时，为实时服务和推送添加 `--no-titles`。未经授权不要上传用户数据。

## 2. Collector contract · 采集器约定

Register a function in `collectors/__init__.py` under `COLLECTORS`. Match the signature below and update the CLI help. The orchestration layer supplies shared buckets, adds machine identity, selects ancestors and finalizes records. The example shows a single event after source-specific parsing and deduplication. The adapter must implement `read_deltas` for its own format.

在 `COLLECTORS` 注册采集函数并更新 CLI 帮助。统一入口负责提供共享容器、补机器字段、保留祖先会话并生成输出。下例的 `read_deltas` 由适配器按源格式实现，逐条返回已去重的增量。

```python
from collectors.common import (
    add_rec, anonymous_id, anonymize_account, normalize_model, normalize_service_tier,
    parse_iso_ts, register_session, ts_to_date,
)


def collect(buckets, cutoff_ts, notes, home_dir=None, *, events=None,
            sessions=None, include_titles=True):
    for row in read_deltas(home_dir, notes, include_titles=include_titles):
        ts = parse_iso_ts(row["timestamp"])
        if ts is None or ts < cutoff_ts:
            continue
        account = anonymize_account(row["profile"], "default")
        family, model = normalize_model(row["model"])
        sid = anonymous_id("adapter", account, row["session"])
        parent = row.get("parent")
        parent_sid = anonymous_id("adapter", account, parent) if parent else ""
        tool = row["tool"]
        register_session(sessions, sid, tool,
                         row.get("title", "") if include_titles else "",
                         row.get("cwd", "") if include_titles else "", parent_sid)
        tier = normalize_service_tier(row.get("service_tier"), row.get("speed"))
        add_rec(buckets, ts_to_date(ts), tool, account, family, model,
                row.get("effort"), sid, row.get("calls", 1),
                row["input_uncached"], row["cache_write_5m"], row["cache_write_1h"],
                row["cache_read"], row["output"], row["reasoning"],
                service_tier=tier, events=events, ts=int(ts))
```

| Check | Implementation | 实现要点 |
| --- | --- | --- |
| Counters | Deduplicate streaming updates before aggregation. Claude groups by request and message, keeping the highest output. For cumulative Codex counters, take deltas per session and handle resets. Reasoning is included in output. | 流式消息先去重，累计值按会话差分并处理重置。思考量已含在输出中。 |
| Daily and event rows | Call `add_rec` once per delta with `events` and integer Unix seconds. It writes both daily and event keys. Date-only imports omit `ts`. | 每个增量只记一次，由公共函数同时写入日表与事件表。日级导入不补造时间戳。 |
| Session graph | Use opaque IDs stable within a profile. Preserve `parent_sid` through every level. Register ancestors from metadata even when outside the selected window. Roots have an empty parent. | 同一配置内使用稳定脱敏 ID，逐层记录父会话。即使父会话在窗口外也保留元数据，根节点父标识为空。 |
| Optional metadata | Honor `include_titles` while reading metadata and registering sessions. When false, skip title extraction and emit empty title and cwd. Never send prompt bodies, source code, file names or secrets in errors. | 读取与登记阶段都遵守标题开关。关闭后跳过标题提取，标题和目录留空，错误中不输出正文、源码、文件名或密钥。 |
| Service tiers | Keep `standard`, `fast`, `ultrafast`, `flex`, `batch` distinct in both keys. Normalize effort separately through `add_rec`. | 服务档位进入日级和事件聚合键。思考强度另行归一，保留原始值。 |
| Client labels | Preserve Claude App, Claude Code CLI, Claude SDK, Codex App, Codex CLI and Codex Exec. Keep legacy names readable. | 根据来源区分六个客户端，兼容旧工具名。 |
| Partial scans | Report failures with `collector_error(notes, tool, exc)`. Omit date and timestamp bounds when coverage is incomplete. Never send an empty bounded replacement on a failed read. | 权限不足或解析失败只记录安全的错误类型。局部扫描省略日期与秒级覆盖边界，防止误清历史。 |

## 3. Billing and UI · 计费与展示

* Let the shared pricing engine compute `cost_base`, `tier_multiplier`, signed `cost_tier_extra` and `cost_total`. Follow model `tier_multipliers` and `strict_tiers` before using global `service_tiers`. Mark missing prices with `priced: false`. Match exact IDs before the longest prefix and prefer the catalog's `display` label.
* Preserve `web/brand.config.js`, all three presets, the single theme toggle and English and Chinese dictionaries. Use the current window for all three posters, fit dynamic text via `fitFont`, and keep prices out of every section when cost is hidden.
* Gate event requests on `has_event_store` and live mode. Use `start` and `end` for API seconds, `from` and `to` in page links. Clip chart buckets to the active interval. Drill into a task with both `machine` and `root_sid`. Masking the screen cannot remove data already on the server.
* 使用公共计价函数，按模型规则和全局默认值处理正溢价或负折扣。保留正式模型名称、白标配置、三主题、中英词条与单图标切换。三个画幅都需反映当前窗口，隐藏费用时检查全部海报文本。
* 仅在实时模式且有事件时发起事件查询。下钻应裁剪至当前窗口，任务下钻同时限定机器与根会话。打码只改变页面显示，不能替代采集端的隐私选项。

## 4. Verification · 验证

```bash
python3 -m unittest discover -s tests -v
python3 cli.py scan --demo
python3 cli.py export --demo --out dist/
(cd server && go test -v -race ./...)
for file in web/*.js; do node --check "$file" || exit 1; done
python3 scripts/privacy_audit.py
```

* Compare tokens and total calls across daily, range, scrubber, task and call views for the same complete event window. Scrubber bins expose tokens and cost only. Allow for six-decimal rounding. Test same-second rows, missing parents, tier discounts, pagination, partial scans and `--no-titles`.
* Check desktop 1440×900 and mobile 390×844 in both languages. Exercise heatmap selection, wheel controls, URL reload, task drill-down, privacy masking, the three poster formats and a static export with zero API requests. For a configured Go test server, verify health, rejection of missing ingest credentials and a synthetic push.
* 对齐同一完整窗口，核对各视图的 Token、调用次数和估算费用。滑轨只提供 Token 与费用，金额比较考虑六位小数舍入。覆盖同秒事件、缺失父会话、折扣、分页、局部扫描及关闭标题。
* 在两种屏宽和语言下验证热力图、滚轮、链接恢复、下钻、打码、海报与静态导出，检查页面零横向溢出和静态零 API 请求。
