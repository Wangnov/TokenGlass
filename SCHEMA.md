# TokenGlass Schema v2 · 数据规范

[Dashboard](#dashboard) · [Ingest](#ingest) · [Pricing](#pricing) · [Queries](#queries) · [Privacy](#privacy)

Set `schema_version: 2` on new payloads. Python serves an in-memory snapshot and Go stores the same usage dimensions in SQLite. Both expose the same read API. A v1 daily import still works. Missing service tiers default to `standard`, missing event data leaves the dashboard in daily mode, and migration preserves existing daily rows. Do not manufacture event timestamps from dates.

新数据使用 `schema_version: 2`。Python 从内存快照查询，Go 使用 SQLite 持久化，两者提供相同的读取接口。v1 日级记录可继续导入，缺失档位按 `standard` 处理。迁移保留旧日表记录。没有事件的看板继续按日展示，不能从日期推造调用时间。

## Dashboard

`GET /api/usage?days=180` returns the summary. The built-in default is 180 days on Go and the loaded window on Python. Python can only slice the dates already loaded. `days` accepts 1 to 3660. This abbreviated response shows the envelope and one priced record. Real responses include the model catalog in `pricing.models`.

`GET /api/usage` 返回汇总。Go 默认查询 180 天，Python 默认返回已加载的窗口，缩短窗口时截取最近的日期。参数 `days` 的范围是 1 至 3660。下例省略了实际响应中 `pricing.models` 的模型目录。

```json
{
  "schema_version": 2,
  "generated_at": "2026-01-01T01:00:00Z",
  "days": 1,
  "dates": ["2026-01-01"],
  "has_event_store": true,
  "min_event_ts": 1767225600,
  "max_event_ts": 1767225600,
  "machines": [{"id":"demo","label":"Demo","icon":"linux","status":"ok"}],
  "pricing": {
    "unit": "USD per 1M tokens",
    "service_tiers": {"standard":1,"fast":2,"ultrafast":6,"flex":0.5,"batch":0.5},
    "models": {}
  },
  "records": [{
    "date":"2026-01-01","machine":"demo","machine_label":"Demo",
    "tool":"Codex CLI","account":"default","family":"GPT","model":"gpt-5.4",
    "effort":"high","effort_raw":"high","service_tier":"fast",
    "calls":1,"sid_ids":[0],
    "input_uncached":1000,"cache_write_5m":0,"cache_write_1h":0,"cache_read":2000,
    "output":100,"reasoning":40,"cache_write":0,"total_input":3000,"total_tokens":3100,
    "priced":true,"tier_multiplier":2,
    "cost_uncached":0.005,"cost_cache_write":0,"cost_cache_read":0.001,
    "cost_output":0.003,"cost_reasoning":0.0012,
    "cost_base":0.0045,"cost_tier_extra":0.0045,"cost_total":0.009,"cost_saved":0.009
  }]
}
```

* `dates` is ascending, including empty days. `sid_ids` are response-local integers for distinct-session counts. Never join them across requests. Machine icons are `macbook`, `macmini`, `linux`, `cloud` and `aws`.
* `has_event_store` means at least one event exists, not that every day has events. Empty stores report both timestamp bounds as zero. Neither `events` nor `sessions` is returned by this endpoint.
* `dates` 按时间升序排列，含空白日。`sid_ids` 只用于在同一份响应内去重会话。存在事件时 `has_event_store` 为真，部分日期仍可能只有日级记录。无事件时两个时间边界均为零。汇总接口不返回事件或会话表。

## Ingest

Go accepts JSON via `POST /api/ingest` and the compatible alias `POST /api/v1/ingest`. Use `Authorization: Bearer <token>` when configured. Identity and gzip are accepted, with limits of 32 MiB on the request and 64 MiB after decompression. Example for a single machine in UTC:

Go 的两个写入路径都支持 v2。配置令牌后需要 Bearer 认证。可提交普通 JSON 或 gzip，请求体上限为 32 MiB，解压后为 64 MiB。下面的单机示例按 UTC 计日。

```json
{
  "schema_version": 2, "machine":"demo", "label":"Demo", "icon":"linux", "notes":[],
  "min_date":"2026-01-01", "max_date":"2026-01-01",
  "min_ts":1767225600, "max_ts":1767311999,
  "records":[{
    "date":"2026-01-01","sids":["agent1"],
    "tool":"Codex CLI","account":"default","family":"GPT","model":"gpt-5.4",
    "effort":"high","effort_raw":"high","service_tier":"fast",
    "calls":1,"input_uncached":1000,"cache_write_5m":0,"cache_write_1h":0,
    "cache_read":2000,"output":100,"reasoning":40
  }],
  "events":[{
    "ts":1767225600,"sid":"agent1",
    "tool":"Codex CLI","account":"default","family":"GPT","model":"gpt-5.4",
    "effort":"high","effort_raw":"high","service_tier":"fast",
    "calls":1,"input_uncached":1000,"cache_write_5m":0,"cache_write_1h":0,
    "cache_read":2000,"output":100,"reasoning":40
  }],
  "sessions":[
    {"sid":"root1","parent_sid":"","tool":"Codex CLI","title":"Example task","cwd":""},
    {"sid":"agent1","parent_sid":"root1","tool":"Codex CLI","title":"Check results","cwd":""}
  ]
}
```

All usage keys include `tool, account, family, model, effort, effort_raw, service_tier`. Send nonnegative integer counters. Keep the same opaque session identifiers in all three arrays. Generate daily rows and events from the same deduplicated deltas. Neither store populates the other.

用量记录都包含上述七个维度，计数为非负整数。三组数据使用一致的脱敏会话标识。日表和事件表从同一批去重后的增量生成，服务端不会用一张表自动补齐另一张。

| Input / 输入 | SQLite key / 主键 | Meaning / 含义 |
| --- | --- | --- |
| `records[]` | `daily_usage(machine,date,dimensions…)` | Local calendar date plus unique `sids[]`. 本地自然日与去重会话列表。 |
| `events[]` | `usage_events(machine,ts,dimensions…,sid)` | Unix seconds and a nonempty `sid`. Same-second calls with identical keys are combined before ingest. 秒级事件，同键多次调用先合并计数。 |
| `sessions[]` | `sessions(machine,sid)` | `parent_sid` links to a parent on the same machine. Roots use an empty string. Include ancestors even when they have no in-window events. 仅在同机关联父会话，根的父标识为空，保留窗口外的祖先元数据。 |

**Replacement rules.** Each request is transactional. Supplying an array with its lower bound replaces that machine's inclusive window. Omit the upper bound for an open end. `records` uses `min_date/max_date`, and `events` uses `min_ts/max_ts`. An omitted or null array leaves that collection alone. An explicitly empty array with bounds clears that window. Without lower bounds, matching rows are overwritten by UPSERT, never added to existing counters. Sessions are always upserted. On partial scans omit both sets of bounds. Notes starting with `permission_denied:` or `collector_error:` also suppress deletion.

**覆盖规则。** 每次写入在一个事务内完成。日表与事件表分别使用自己的起止边界，含首尾，省略上界表示一直到末尾。传入数组和下界才会先清理对应机器的窗口。省略数组或传 null 会保留原表，带边界的空数组会清空窗口。无下界时只覆盖同键记录，不累加计数。会话始终按键更新。局部扫描要省略两组边界，带上述错误前缀的记录也会阻止清理。

For `serve --input`, use a dashboard document with optional top-level `events` and `sessions`. Add `machine` and `machine_label` to events, and `machine` to each session in multi-host snapshots. The Python service recalculates event availability. A Go ingest payload alone lacks the dashboard's dates and prices.

`serve --input` 读取看板文档，可另附顶层 `events` 和 `sessions`。事件需要机器标识和显示名，多机快照的会话也要带机器标识。Python 根据事件重新判断可用性。Go 写入包缺少看板文档所需的日期与价格。

## Pricing

`pricing.json` lists USD per million tokens. Match the exact model ID, then the longest case-insensitive prefix. Use `display` for labels. Unknown models have `priced: false`, zero costs and a 1× multiplier. Model capability (`tier`, 1 to 4), thinking effort (`max/high/medium/low/off` or `unset`) and service billing (`service_tier`) are independent.

单价单位为美元每百万 Token。先匹配模型 ID，再按不区分大小写的最长前缀匹配，界面优先展示 `display`。未定价模型费用为零。模型等级、思考强度与服务计费档位彼此独立。

| `service_tier` | Default / 默认 | Normalization / 归一 |
| --- | ---: | --- |
| `standard` | 1× | Missing, default, auto / 缺省、默认、自动 |
| `fast` | 2× | Includes `priority` / 含优先模式 |
| `ultrafast` | 6× | Includes `ultra-fast`, `ultra_fast` / 含两种别名 |
| `flex` | 0.5× | Flexible processing / 弹性处理 |
| `batch` | 0.5× | Batch processing / 批处理 |

Use `tier_multipliers` on the model before global `service_tiers`. With `strict_tiers: true`, unspecified tiers stay at 1×. Standard always uses 1×. Costs are rounded to six decimals for output. The UI sums positive premiums separately from net adjustments.

模型的 `tier_multipliers` 优先于全局倍率。开启 `strict_tiers` 后，未声明的档位按 1× 计费，标准档始终为 1×。费用输出保留六位小数。看板单独汇总正溢价，任务与流水汇总展示含折扣的净调整。

```text
cache_write     = cache_write_5m + cache_write_1h
total_input     = input_uncached + cache_write + cache_read
total_tokens    = total_input + output
cache_hit_rate  = cache_read / total_input  (0 when empty)
cost_base       = sum(counter × standard unit price) / 1,000,000
cost_tier_extra = cost_base × (tier_multiplier - 1)
cost_total      = cost_base × tier_multiplier
cost_saved      = cache_read × max(0, input price - cache read price) × tier_multiplier / 1,000,000
```

`reasoning` is included in `output`. Already adjusted components are `cost_uncached`, `cost_cache_write`, `cost_cache_read` and `cost_output`. Do not add `cost_reasoning` or `cost_tier_extra` again. A negative extra is a discount.

思考量已含在输出中。四项分项费用已应用倍率，不能重复加上思考费用或档位差额。差额为负表示折扣。

### Thinking effort and model labels · 思考强度与模型标签

Keep the original value in `effort_raw` and use `normalize_effort()` for the chart key. Numeric values up to 1 are ratios. Larger values are token budgets. Unrecognized nonempty strings map to `medium`.

原值放入 `effort_raw`，图表使用归一后的 `effort`。不超过 1 的数值按比例解释，更大的数值按 Token 预算解释，未识别的非空字符串归入中档。

| Effort / 强度 | Examples / 示例 | Ratio / 比例 | Budget / 预算 |
| --- | --- | --- | --- |
| `max` | `xhigh`, `ultra`, `ultrathink` | ≥ 0.85 | ≥ 24000 |
| `high` | `high` | [0.65, 0.85) | [12000, 24000) |
| `medium` | `auto`, `adaptive`, `balanced` | [0.40, 0.65) | [4096, 12000) |
| `low` | `light`, `fast` | [0.20, 0.40) | (1, 4096) |
| `off` | `minimal`, `disabled`, `none` | < 0.20 | 0 |
| `unset` | Missing / 未提供 | | |

The UI maps Claude to terracotta, GPT to emerald, Gemini to violet and Other to indigo. Within each family the model's numeric `tier` selects one of four color levels. For example, `effort_raw: "fast"` means low effort and does not imply accelerated billing.

界面使用赤陶色、翡翠绿、紫色和靛蓝分别区分 Claude、GPT、Gemini 和其他模型，模型数字等级控制四级配色。例如思考原值为 `fast` 时归入低强度，不代表服务使用加速档。

## Queries

The four GET endpoints below share these query parameters. Use single values, URL-encoded, at most 1024 bytes per value and 32 parameters. Invalid windows, sort names, tiers or pagination return HTTP 400.

以下四个 GET 端点共用查询参数。每个参数仅传一次，按 URL 编码，每值最多 1024 字节，最多 32 项。无效窗口、排序、档位或分页参数返回 HTTP 400。

| Parameter / 参数 | Contract / 约定 |
| --- | --- |
| `start`, `end` | Inclusive integer Unix seconds from 1 to 253402300799. Aliases `start_ts`, `end_ts`. Maximum difference 3660 days. End defaults to now. 含首尾秒，别名与原名不可同时使用，最大跨度 3660 天。 |
| `machine`, `tool`, `family`, `model`, `effort`, `sid` | Exact filters. Omit or use `all` to clear. 精确匹配，可省略或传 `all`。 |
| `root_sid` | Root and descendants. Pass `machine` to disambiguate. 根会话及全部后代，配合机器参数隔离同名会话。 |
| `tier` | One service tier, `all`, or `accelerated` for Fast and Ultrafast. 单档、全部或两种加速档合计。 |
| `q` | Case-insensitive substring in model ID, tool, session ID, title or cwd. Tasks keep all matching-window members if one member matches. 忽略大小写搜索，任务命中成员后保留该任务窗口内符合筛选的所有成员。 |
| `bins` | Scrubber count, 1 to 512, default 96. 滑轨分箱数。 |
| `sort` | `cost_desc`, `tokens_desc`, `ts_desc`. Tasks default to cost, calls to recency. 任务默认费用降序，流水默认最近优先。 |
| `limit`, `offset` | Page size 1 to 200, default 50. Offset 0 to 10000000, default 0. Use `cursor` as an alias for offset. 分页从零开始，可用响应中的下一页游标替代偏移量。 |

The dashboard URL uses `?from=…&to=…` to restore a fixed window and may include a validated `window` label. The frontend translates these values to API parameters. Calendar controls use the browser's local time. Align the collector, service timezone (Go `-tz`) and browser when comparing day boundaries.

看板用 `from` 和 `to` 恢复固定时间窗，可附带经校验的快捷窗口标签。前端将其转换成 API 参数。日历按浏览器本地时间操作。跨机器对账时应统一采集端、服务端和浏览器时区。

### GET /api/scrubber

Defaults to the preceding 14 days. Returns `start_ts`, `end_ts`, `source` and `bins[]` with `start_ts, end_ts, tokens, cost`. Bins partition the requested seconds without overlap.

默认回看 14 天，按请求时间均匀分箱，每箱返回含首尾的时间边界、Token 和费用。

### GET /api/range

Defaults to the preceding day. Returns `start_ts, end_ts, source, bucket_sec, bucket_unit, buckets[], records[]`. Each bucket has `key, label, full_label, start_ts, end_ts`. Join `records[].bucket` to `key`, not to the display label. Clip drill-down bounds to the query. Steps by increasing window span are 60, 300, 900, 3600, 10800 and 86400 seconds, with thresholds of 15 minutes, 90 minutes, 6 hours, 36 hours and 4 days. Local days can change length at daylight saving transitions.

默认回看一天，按上述跨度自动选取分钟、小时或日级粒度。使用 `bucket` 对应分桶的 `key`，下钻时将首尾桶裁剪至实际查询边界。当地日长可能随夏令时变化。

Both timeline endpoints normally use `source: "events"`. An unfiltered window of at least 43200 inclusive seconds ending before all events can return `daily_fallback` with whole-day data. Calls and tasks never synthesize data for that fallback.

两个时间接口通常返回事件数据。无筛选、含首尾至少 43200 秒且结束时间早于所有事件时，可退回整日汇总。任务和流水不会补造明细。

### GET /api/calls and GET /api/tasks

Both default to the preceding 30 days. Responses contain `start_ts, end_ts, limit, offset, has_more, next_cursor, items` and totals `total_calls, total_tokens, total_cost, total_tier_extra` over the full filtered result. Reuse the same filters and sort with `cursor=next_cursor` until `has_more` is false and the cursor is empty.

两个接口默认回看 30 天。汇总按全部匹配结果计算。翻页保持原筛选与排序，用 `next_cursor` 作为下一次请求的 `cursor`，无下一页时游标为空字符串。

* **Calls / 调用流水** adds `total_rows, accelerated_rows`. Items contain priced counters and dimensions plus `ts, time_str, sid, session_title, session_cwd, cache_hit_rate`. A row may account for more than one request. 同秒同键可合并多次请求，行数与请求数可能不同。
* **Tasks / 按任务** adds `total_tasks, tasks_with_subagents, subagent_tokens, subagent_cost`. Items include `machine, machine_label, root_sid, title, cwd, tool, first_ts, last_ts, models, service_tiers, has_fast, has_ultrafast, calls, total_tokens, cost_base, cost_total, cost_tier_extra, cost_saved, cache_hit_rate, subagent_count, subagent_calls, subagent_tokens, subagent_cost, subagent_share, children`. The share is a fraction of task cost. 子 Agent 费用占比为 0 至 1 的小数，任务总费用已含子会话。
* **Children / 会话分项** includes the root first and a flat list of descendants. Each entry has `sid, parent_sid, title, tool, is_root, calls, tokens, cost` for that session alone. 根会话在前，其余为各级子会话的独立用量，可按父标识重建层级。

## Privacy

* Live `serve` and `push` may include session titles and working directories. A Claude title can fall back to a shortened user message. Pass `--no-titles` to omit that content while retaining opaque IDs and parent links. This flag does not purge previous uploads. The dashboard mask only changes the display. Search terms travel in query strings. Restrict access to read endpoints and logs.
* `scan` and daily imports produce summaries. `export` builds `data/usage.json` from an allowlist, excludes session titles, paths, events, session metadata and raw session IDs, replaces real host labels and accounts, and sets `has_event_store: false`. Export includes the local price catalog, brand settings and aggregate activity. Review these before publishing. A static page never needs an API.
* 实时服务及推送默认可能带有标题与工作目录。Claude 标题可能来自截短的用户消息。使用 `--no-titles` 可保留脱敏标识与父子关系，同时跳过标题和目录，不会自动清除历史上传。页面打码只改变显示。搜索词进入查询字符串，请限制读取接口和日志的访问。
* `scan` 和日级导入生成汇总。`export` 按白名单重建数据，排除会话标题、路径、事件、会话元数据及原始会话标识，替换真实机器名与账号，并关闭事件能力。发布前仍需检查品牌配置、本地价格目录和汇总活动。静态页面无需访问 API。
