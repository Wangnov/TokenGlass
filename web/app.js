import { createTimePanel, dayBounds, localStamp, markNow, nowSec, quickWindow, rangeURL, validWindow } from "./time-window.js";
import { LiquidGlass } from "./liquid-glass.js";
import { renderSharePoster } from "./poster.js";

const CONFIG = Object.assign(
  {
    brandName: "TokenGlass",
    eyebrow: "TOKENGLASS · AI TELEMETRY",
    title: { en: "AI Token Telemetry", zh: "AI Token 消耗与成本看板" },
    posterHandle: "tokenglass.dev",
    defaultPreset: "obsidian-cyan",
    defaultLang: "en",
  },
  window.TOKENGLASS_CONFIG || {}
);

const PRESET_ORDER = ["obsidian-cyan", "swiss-paper", "emerald-mono"];
const PRESET_NAMES = {
  "obsidian-cyan": "Obsidian Cyan",
  "swiss-paper": "Swiss Paper",
  "emerald-mono": "Emerald Mono",
};

const I18N = {
  en: {
    metric: "Display metric",
    theme: "Toggle light or dark mode",
    dates: "Time window",
    filters: "Filters",
    metrics: "Key metrics",
    formula: "Cache hit formula",
    levels: "Activity legend",
    grid: "Activity calendar",
    activity: "Activity summary",
    trend: "Usage trend",
    dimension: "Group by",
    legend: "Series legend",
    ranking: "Rankings and API pricing",
    views: "Detail views",
    ratio: "Poster aspect ratio",
    brightness: "Poster appearance",
    costPrivacy: "Cost visibility",
    preset: "Theme preset",
    backdrop: "Backdrop style",
    preview: "Poster preview",
    language: "Switch language",
    lightMode: "Switch to light mode",
    darkMode: "Switch to dark mode",
    cycleTheme: "Change preset",
    lastSync: "Last sync",
    loading: "Loading…",
    failed: "Unable to load data. Please try again.",
    retry: "Retry",
    copyFail: "Copy unavailable. Use Download PNG.",
    copyLink: "Copy link",
    linkFail: "Unable to copy. Apply the window and copy the address.",
    today: "Today",
    hour3: "3H",
    hour24: "24H",
    hour48: "48H",
    oneDay: "1D",
    zoom14: "14D",
    zoom180: "180D",
    last3: "Last 3H",
    last24: "Last 24H",
    custom: "Custom",
    precise: "Time window",
    pan: "Drag to move this window",
    collapse: "Collapse",
    close: "Close",
    presetNames: PRESET_NAMES,
    defaultAccount: "Default",
    zoom: "Scrubber scale",
    noCalls: "No calls in this interval",
    start: "From",
    end: "To",
    now: "Now",
    apply: "Apply window",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    hour: "Hour",
    minute: "Minute",
    second: "Second",
    cancel: "Cancel",
    setTime: "Set time",
    dayStart: "Start of day",
    dayEnd: "End of day",
    invalidTime: "Choose a valid interval of at most 3,660 days.",
    fallback: "Only daily totals are available for this period.",
    trendLive: "Select a bar to see its calls. Use the legend to toggle series.",
    selectDays: "Select days",
    selectHint: "Drag or Shift-click to extend. On touch screens, select a start and end date.",
    jump: "Jump to this day",
    clear: "Clear selection",
    tier: "Tier",
    groupService: "By Tier",
    supported: "Service tiers",
    tierAll: "All tiers",
    accelerated: "Accelerated",
    standard: "Standard",
    fast: "⚡ Fast",
    ultrafast: "⚡ Ultrafast",
    flex: "Flex",
    batch: "Batch",
    premium: "Speed premium",
    discount: "Tier discount",
    base: "Base cost",
    tierNet: "Net tier adjustment",
    tabTasks: "Tasks",
    tabCalls: "Calls",
    tasksHint: "Root sessions and their subagents",
    callsHint: "Expand a row to see tokens and costs",
    dailyOnly: "This snapshot contains daily totals only. Run a live dashboard with events to inspect tasks and calls.",
    search: "Search titles, folders, models or tools",
    sort: "Sort by",
    cost_desc: "Highest cost",
    tokens_desc: "Most tokens",
    ts_desc: "Most recent",
    mask: "Mask details",
    masked: "Masked",
    maskHint: "Hide session titles and workspace paths on screen",
    privateTitle: "Private session",
    untitled: "Untitled session",
    root: "Root session",
    agent: "Subagent",
    taskTree: "Task tree",
    slice: "Time slice",
    clearDrill: "Clear drill-down",
    viewCalls: "View task call log →",
    loadMore: "Load more",
    reasoning: "Reasoning (in output)",
    input: "Total input",
    tokenUnit: "tokens",
    taskCount: "tasks",
    rowCount: "rows",
    agentShare: "Subagent cost",
    other: "Other",
    unknown: "Unknown model",
    cache5: "5 min",
    cache60: "1 hour",
    priceRatio: "Cache read vs. input",
    contextLimit: "Up to 200K context",
    inspect: (n) => `Inspect ${n} days`,
    agentCount: (n) => `${n} subagent${n === 1 ? "" : "s"}`,
    metricTokens: "Tokens",
    metricCost: "Est. Cost",
    sharePoster: "Poster",
    refresh: "Refresh",
    refreshing: "Syncing...",
    staticSnapshot: "Static",
    filterMachine: "Host",
    filterTool: "Tool",
    filterFamily: "Model",
    filterEffort: "Effort",
    all: "All",
    resetFilters: "Reset Filters",
    cacheHitRate: "Cache Hit Rate",
    cacheHitTooltip: "Cache Hit = Cache Read ÷ (Cache Read + Uncached Input + Cache Write). High hit rates unlock ~90% prompt caching discounts.",
    topModel: "Top Model",
    heatmapTitle: "Activity Matrix",
    less: "Less",
    more: "More",
    trendSub: "Hover or tap bars for breakdown; click legend chips to isolate dimensions",
    groupTool: "By Tool",
    groupMachine: "By Host",
    groupFamily: "By Family",
    groupModel: "By Model",
    groupEffort: "By Effort",
    distTitle: "Token Composition",
    donutLabel: "Cache Hit",
    tabModel: "Models",
    tabTool: "Tools",
    tabMachine: "Hosts",
    tabEffort: "Effort",
    tabDay: "Daily",
    tabPricing: "API Pricing",
    colDate: "Date",
    colCalls: "Requests",
    colTotal: "Total Tokens",
    colCacheRead: "Cache Read",
    colUncached: "Uncached In",
    colCacheWrite: "Cache Write",
    colOutput: "Output (+Thought)",
    colCacheHit: "Cache Hit",
    colCost: "Est. Cost (USD)",
    colModel: "Model",
    colProvider: "Provider",
    colInputPrice: "Input / 1M",
    colCacheReadPrice: "Cache Read / 1M",
    colCacheWritePrice: "Cache Write / 1M",
    colOutputPrice: "Output / 1M",
    colNotes: "Notes & Source",
    posterTitle: "Poster Studio",
    posterSub: "Live high-res PNG renderer synchronized with active filters & date window",
    layoutStory: "9:16 Story",
    layoutPortrait: "3:4 Card",
    layoutWide: "16:10 Wide",
    themeDark: "Dark",
    themeLight: "Light",
    costShow: "Show Cost",
    costHide: "Hide Cost",
    bgRibbon: "Optical Ribbon",
    bgGrid: "Clean Grid",
    bgUpload: "Custom Art…",
    handleLabel: "Footer",
    copyPng: "Copy Image",
    copied: "Copied ✓",
    downloadPng: "Download PNG",
    rangePill: (d) => `Last ${d} Days`,
    dayBtn: (d) => `${d}D`,
    totalTokensLbl: "Total Tokens",
    totalCostLbl: "Est. API Value",
    avgTokensLbl: "Daily Average",
    avgCostLbl: "Daily Est. Cost",
    sessReqs: (s, c) => `${s.toLocaleString()} sessions · ${c.toLocaleString()} reqs`,
    volMini: (t) => `Vol ${t}`,
    savedBadge: (u) => `Saved ${u}`,
    cacheReadSub: (t) => `Cache Read ${t}`,
    outputSub: (t) => `Output ${t}`,
    perDay: (v) => `${v}/day`,
    hmHint: (n, a, b) => `Last ${n} days (${a} ~ ${b}) · synced with filters`,
    hmStatWindow: "Time Window",
    hmStatActive: (n) => `${n}D Active`,
    hmStatActiveRate: (p) => `Active rate ${p}%`,
    hmStatReqs: "Window Requests",
    hmStatSessions: (s) => `${s.toLocaleString()} sessions`,
    hmStatPeak: "Single-Day Peak",
    noData: "No data",
    noRecordsDay: "No requests on this day",
    noFilteredData: "No records match the active filters",
    trendTitle: (d, metric, g) => `${d} · ${metric === "cost" ? "Est. Cost (USD)" : "Token Usage"} Trend (${g})`,
    groupNames: { service_tier: "By Tier", tool: "By Tool", machine: "By Host", family: "By Family", model: "By Model", effort: "By Effort" },
    meanLabel: (v) => `Avg ${v}`,
    distHint: (t, c) => `${t} total · ${c} est. API value`,
    distSaveBadge: (c) => `Cache saved ${c}`,
    distThinkBadge: (p, c) => `Reasoning ${p} of output${c ? ` · ~${c}` : ""}`,
    distParts: { cr: "Cache Read", un: "Uncached Input", cw: "Cache Write", out: "Output & Reasoning" },
    distReasNote: (t, c) => `Includes ${t} reasoning · ~${c}`,
    costShare: (p) => `Cost ${p}`,
    rankHeads: {
      tasks: "Tasks", calls: "Calls",
      model: "Model Rankings",
      tool: "Tool & Profile Breakdown",
      machine: "Host Breakdown",
      effort: "Thinking Effort Spectrum",
      day: "Daily Breakdown",
      pricing: "Official API Pricing Schedule",
    },
    rankSubs: {
      model: (n) => `${n} active models (expand for thinking-effort cost & host breakdown)`,
      tool: (n) => `${n} active tools (expand for host/profile breakdown)`,
      machine: (n) => `${n} hosts (expand for tools & model families)`,
      effort: "5-tier normalized spectrum (XHigh/Max · High · Medium/Auto · Low · Off)",
      day: (n) => `${n} calendar days`,
      pricing: (n) => `${n} priced models (longest-prefix match supported)`,
    },
    tierLabels: { 4: "Flagship", 3: "Pro", 2: "Balanced", 1: "Fast" },
    effortShort: { max: "Max", high: "High", medium: "Medium", low: "Low", off: "Off", unset: "Unset" },
    effortLong: {
      max: "Max (XHigh/Ultra)",
      high: "High",
      medium: "Medium / Auto",
      low: "Low",
      off: "Off / Minimal",
      unset: "Unset",
    },
    cachePct: (p) => `Cache ${p}%`,
    thinkPct: (p) => `Think ${p}%`,
    unpricedBadge: "Unpriced",
    unpricedNotice: (list) => `Notice: ${list.length} model(s) not found in pricing.json (${list.join(", ")}). Their cost is reported as $0.00. Add them to pricing.json or run scripts/sync_pricing.py.`,
    callsFmt: (n) => `${n.toLocaleString()} reqs`,
    profilesFmt: (n) => `${n} profile${n === 1 ? "" : "s"}`,
    effortCompareTitle: "Thinking Effort Comparison (Avg Cost / Request & Reasoning Share)",
    hostToolDist: "Host & Tool Distribution",
    avgPerCall: (t, c) => `Avg ${t} · ${c}/req`,
    noReasoning: "No reasoning",
    rawPrefix: "Raw: ",
    avgCostCall: (c) => `Avg ${c}/req`,
    sameAsInput: "Same as input",
    officialSrc: "[Official Docs]",
    updatedAt: (a, b, g) => `${a} ~ ${b} · Updated ${g}`,
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    weekdaysShort: ["M", "", "W", "", "F", "", "S"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    scopeAll: "All Hosts · All Tools · All Models",
    pricingNote: "USD per million tokens at standard rates. Model rates below override these defaults. Unlisted tiers on restricted models use 1×.",
  },
  zh: {
    metric: "显示指标",
    theme: "切换深浅色",
    dates: "时间窗",
    filters: "筛选",
    metrics: "关键指标",
    formula: "缓存命中率计算方式",
    levels: "活跃度图例",
    grid: "活跃日历",
    activity: "活跃度汇总",
    trend: "消耗趋势",
    dimension: "分组方式",
    legend: "趋势图例",
    ranking: "排行与 API 价格",
    views: "明细视图",
    ratio: "海报画幅",
    brightness: "海报明暗",
    costPrivacy: "费用可见性",
    preset: "主题预设",
    backdrop: "背景样式",
    preview: "海报预览",
    language: "切换语言",
    lightMode: "切换至浅色",
    darkMode: "切换至深色",
    cycleTheme: "切换主题",
    lastSync: "最近同步",
    loading: "加载中…",
    failed: "数据加载失败，请重试。",
    retry: "重试",
    copyFail: "无法复制，请下载 PNG。",
    copyLink: "复制链接",
    linkFail: "复制失败，请应用时间窗后复制地址。",
    today: "今天",
    hour3: "3小时",
    hour24: "24小时",
    hour48: "48小时",
    oneDay: "1天",
    zoom14: "14天",
    zoom180: "180天",
    last3: "近 3 小时",
    last24: "近 24 小时",
    custom: "自定义",
    precise: "精确时间窗",
    pan: "拖动平移时间窗",
    collapse: "收起",
    close: "关闭",
    presetNames: { "obsidian-cyan": "曜石青", "swiss-paper": "瑞士纸白", "emerald-mono": "翡翠绿" },
    defaultAccount: "默认账号",
    zoom: "滑轨范围",
    noCalls: "此时段无调用记录",
    start: "开始",
    end: "结束",
    now: "此刻",
    apply: "应用时间窗",
    prevMonth: "上个月",
    nextMonth: "下个月",
    hour: "时",
    minute: "分",
    second: "秒",
    cancel: "取消",
    setTime: "确定时间",
    dayStart: "当日零点",
    dayEnd: "当日末秒",
    invalidTime: "请选择有效时段，跨度上限为 3660 天。",
    fallback: "此时段仅有日级汇总。",
    trendLive: "点击柱体查看该时段的调用，点击图例切换显示。",
    selectDays: "连选",
    selectHint: "拖动或按住 Shift 点击连选。触屏可依次点选起止日期。",
    jump: "查看当天全局",
    clear: "清除选择",
    tier: "档位",
    groupService: "按服务档位",
    supported: "支持档位",
    tierAll: "全部档位",
    accelerated: "加速",
    standard: "标准",
    fast: "⚡ Fast",
    ultrafast: "⚡ Ultrafast",
    flex: "Flex",
    batch: "Batch",
    premium: "加速溢价",
    discount: "档位折扣",
    base: "基础费用",
    tierNet: "档位净调整",
    tabTasks: "按任务",
    tabCalls: "调用流水",
    tasksHint: "根会话与子 Agent 归并统计",
    callsHint: "展开查看 Token 与费用明细",
    dailyOnly: "当前数据仅含日级汇总。请运行含事件记录的实时看板查看任务与调用流水。",
    search: "搜索标题、目录、模型或工具",
    sort: "排序方式",
    cost_desc: "费用最高",
    tokens_desc: "Token 最多",
    ts_desc: "最近时间",
    mask: "隐私打码",
    masked: "已打码",
    maskHint: "在页面中隐藏会话标题和工作目录",
    privateTitle: "已隐藏会话",
    untitled: "未命名会话",
    root: "根会话",
    agent: "子 Agent",
    taskTree: "任务树",
    slice: "时间切片",
    clearDrill: "清除下钻条件",
    viewCalls: "查看该任务调用流水 →",
    loadMore: "加载更多",
    reasoning: "思考（含在输出中）",
    input: "总输入",
    tokenUnit: "Token",
    taskCount: "个任务",
    rowCount: "条记录",
    agentShare: "子 Agent 费用",
    other: "其他",
    unknown: "未知模型",
    cache5: "5 分钟",
    cache60: "1 小时",
    priceRatio: "缓存读相对输入价",
    contextLimit: "上下文不超过 200K",
    inspect: (n) => `查看所选 ${n} 天`,
    agentCount: (n) => `${n} 个子 Agent`,
    metricTokens: "Token 量",
    metricCost: "估算费用",
    sharePoster: "分享海报",
    refresh: "重新采集",
    refreshing: "采集中...",
    staticSnapshot: "静态快照",
    filterMachine: "机器",
    filterTool: "工具",
    filterFamily: "模型",
    filterEffort: "思考",
    all: "全部",
    resetFilters: "重置筛选",
    cacheHitRate: "缓存命中率",
    cacheHitTooltip: "缓存命中率 = 缓存读取 Token ÷ (缓存读取 + 直传输入 + 缓存写入)。命中越高，输入成本越接近各厂商官方 10% 折扣价。",
    topModel: "主力模型",
    heatmapTitle: "每日活跃热力图",
    less: "少",
    more: "多",
    trendSub: "悬停或轻触柱体查看分项明细，点击图例胶囊隐藏或对比单一维度",
    groupTool: "按工具",
    groupMachine: "按机器",
    groupFamily: "按模型家族",
    groupModel: "按具体模型",
    groupEffort: "按思考强度",
    distTitle: "Token 构成分布",
    donutLabel: "缓存命中",
    tabModel: "按模型",
    tabTool: "按工具",
    tabMachine: "按机器",
    tabEffort: "按思考强度",
    tabDay: "按天",
    tabPricing: "官网 API 单价表",
    colDate: "日期",
    colCalls: "请求数",
    colTotal: "总 Token",
    colCacheRead: "缓存读取",
    colUncached: "直传输入",
    colCacheWrite: "缓存写入",
    colOutput: "输出（含思考）",
    colCacheHit: "缓存命中",
    colCost: "估算费用 (USD)",
    colModel: "模型",
    colProvider: "厂商",
    colInputPrice: "标准输入 / 1M",
    colCacheReadPrice: "缓存读取 / 1M",
    colCacheWritePrice: "缓存写入 / 1M",
    colOutputPrice: "输出 / 1M",
    colNotes: "计费说明与来源",
    posterTitle: "海报工坊",
    posterSub: "跟随当前筛选与时间范围实时渲染高清 PNG",
    layoutStory: "朋友圈 9:16",
    layoutPortrait: "小红书 3:4",
    layoutWide: "横版 16:10",
    themeDark: "深色石墨",
    themeLight: "浅色纸白",
    costShow: "显示费用",
    costHide: "隐藏费用",
    bgRibbon: "光学丝带",
    bgGrid: "极简网格",
    bgUpload: "自定义底图…",
    handleLabel: "页脚署名",
    copyPng: "复制图片",
    copied: "已复制 ✓",
    downloadPng: "下载高清 PNG",
    rangePill: (d) => `近 ${d} 天`,
    dayBtn: (d) => `${d}天`,
    totalTokensLbl: "总消耗 Token",
    totalCostLbl: "估算 API 总费用",
    avgTokensLbl: "日均消耗 Token",
    avgCostLbl: "日均估算费用",
    sessReqs: (s, c) => `${s.toLocaleString()} 会话 · ${c.toLocaleString()} 请求`,
    volMini: (t) => `总量 ${t}`,
    savedBadge: (u) => `省 ${u}`,
    cacheReadSub: (t) => `缓存读 ${t}`,
    outputSub: (t) => `输出 ${t}`,
    perDay: (v) => `${v}/天`,
    hmHint: (n, a, b) => `近 ${n} 天（${a} ~ ${b}）· 随筛选联动`,
    hmStatWindow: "当前统计周期",
    hmStatActive: (n) => `${n} 天活跃`,
    hmStatActiveRate: (p) => `活跃率 ${p}%`,
    hmStatReqs: "周期请求量",
    hmStatSessions: (s) => `${s.toLocaleString()} 个会话`,
    hmStatPeak: "单日峰值",
    noData: "暂无数据",
    noRecordsDay: "当日无调用记录",
    noFilteredData: "当前筛选条件下无数据",
    trendTitle: (d, metric, g) => `${d} · ${metric === "cost" ? "估算费用 (USD)" : "Token 消耗"}趋势（${g}）`,
    groupNames: { service_tier: "按服务档位", tool: "按工具堆叠", machine: "按机器堆叠", family: "按模型家族堆叠", model: "按具体模型堆叠", effort: "按思考强度堆叠" },
    meanLabel: (v) => `均值 ${v}`,
    distHint: (t, c) => `${t} 总量 · ${c} 估算总费用`,
    distSaveBadge: (c) => `缓存累计节省 ${c}`,
    distThinkBadge: (p, c) => `思考占输出 ${p}${c ? ` · 思考约 ${c}` : ""}`,
    distParts: { cr: "缓存读取", un: "直传输入", cw: "缓存写入", out: "输出与思考" },
    distReasNote: (t, c) => `含思考 ${t} · 约 ${c}`,
    costShare: (p) => `费用 ${p}`,
    rankHeads: {
      tasks: "按任务", calls: "调用流水",
      model: "模型消耗排行",
      tool: "工具与账号排行",
      machine: "机器维度排行",
      effort: "思考强度排行",
      day: "按天消耗明细",
      pricing: "各厂商官网 API 单价表",
    },
    rankSubs: {
      model: (n) => `${n} 个活跃模型（点击展开思考强度对比与机器/工具分布）`,
      tool: (n) => `${n} 个活跃工具（点击展开机器与账号明细）`,
      machine: (n) => `${n} 台机器（点击展开工具与模型明细）`,
      effort: "5 级标准桶归一（兼容 XHigh / Max / High / Medium / Auto / Low，点击展开模型分布）",
      day: (n) => `所选 ${n} 天汇总`,
      pricing: (n) => `共 ${n} 个模型（支持最长前缀自动匹配）`,
    },
    tierLabels: { 4: "旗舰", 3: "高阶", 2: "均衡", 1: "轻量" },
    effortShort: { max: "极高", high: "高", medium: "中/自动", low: "低", off: "关/极简", unset: "未标注" },
    effortLong: {
      max: "极高 (XHigh/Max)",
      high: "高 (High)",
      medium: "中/自动 (Medium)",
      low: "低 (Low)",
      off: "关/极简 (Off)",
      unset: "未标注",
    },
    cachePct: (p) => `缓存 ${p}%`,
    thinkPct: (p) => `思考 ${p}%`,
    unpricedBadge: "未定价",
    unpricedNotice: (list) => `提示：检测到 ${list.length} 个模型尚未收录进 pricing.json（${list.join("、")}），其费用按 $0.00 计。可补充 pricing.json 或运行 scripts/sync_pricing.py。`,
    callsFmt: (n) => `${n.toLocaleString()} 次`,
    profilesFmt: (n) => `${n} 个分项`,
    effortCompareTitle: "思考强度对比（单次均耗与思考占比）",
    hostToolDist: "机器与工具分布",
    avgPerCall: (t, c) => `均耗 ${t} · ${c}/次`,
    noReasoning: "无思考项",
    rawPrefix: "原始: ",
    avgCostCall: (c) => `均价 ${c}/次`,
    sameAsInput: "同输入价",
    officialSrc: "[官网定价]",
    updatedAt: (a, b, g) => `${a} ~ ${b} · 更新于 ${g}`,
    weekdays: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
    weekdaysShort: ["一", "", "三", "", "五", "", "日"],
    months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
    scopeAll: "全机器 · 全工具 · 全模型",
    pricingNote: "标准单价以美元计，每百万 Token。模型单独定价优先于下列默认倍率，限制档位的模型对未列出档位按 1× 计费。",
  },
};

const TOOL_COLORS = {
  "Claude App": "var(--c-claude-t4)",
  "Claude Code CLI": "var(--c-claude-t3)",
  "Claude SDK": "var(--c-claude-t1)",
  "Codex App": "var(--c-gpt-t4)",
  "Codex CLI": "var(--c-gpt-t3)",
  "Codex Exec": "var(--c-gpt-t1)",
  "Claude Code": "var(--fam-claude)",
  "Codex": "var(--fam-gpt)",
  "Gemini CLI": "var(--fam-gemini)",
  "OpenCode": "var(--fam-other)",
  "Cursor": "light-dark(oklch(0.56 0.14 232), oklch(0.68 0.14 228))",
  "ccusage": "light-dark(oklch(0.62 0.14 78), oklch(0.74 0.14 80))",
};

const TOOL_ICONS = {
  "Claude App": "icons/claude.svg",
  "Claude Code CLI": "icons/claudecode.svg",
  "Claude SDK": "icons/claude-sdk.svg",
  "Codex App": "icons/codex.svg",
  "Codex CLI": "icons/codex-cli.svg",
  "Codex Exec": "icons/codex-exec.svg",
  "Claude Code": "icons/claudecode.svg",
  "Codex": "icons/codex.svg",
  "Gemini CLI": "icons/gemini.svg",
  "OpenCode": "icons/opencode.svg",
  "Cursor": "icons/cursor.svg",
  "ccusage": "icons/claudecode.svg",
};

const MACHINE_ICON_FILES = {
  macbook: "icons/macbook.svg",
  macmini: "icons/macmini.svg",
  linux: "icons/linux.svg",
  cloud: "icons/cloud.svg",
  aws: "icons/aws.svg",
};

const MACHINE_PALETTE = [
  "light-dark(oklch(0.56 0.16 220), oklch(0.70 0.15 215))",
  "var(--fam-gpt)",
  "light-dark(oklch(0.66 0.15 74), oklch(0.76 0.15 78))",
  "var(--fam-gemini)",
  "var(--fam-claude)",
];

const FAMILY_COLORS = {
  Claude: "var(--fam-claude)",
  GPT: "var(--fam-gpt)",
  Gemini: "var(--fam-gemini)",
  Other: "var(--fam-other)",
};

const FAMILY_ICONS = {
  Claude: "icons/claude.svg",
  GPT: "icons/openai.svg",
  Gemini: "icons/gemini.svg",
  Other: "icons/deepseek.svg",
};

const PROVIDER_ICONS = {
  Anthropic: "icons/claude.svg",
  OpenAI: "icons/openai.svg",
  Google: "icons/google.svg",
  DeepSeek: "icons/deepseek.svg",
};

const EFFORT_ORDER = ["max", "high", "medium", "low", "off", "unset"];
const EFFORT_BARS = { max: 4, high: 3, medium: 2, low: 1, off: 0, unset: -1 };
const EFFORT_COLORS = {
  max: "var(--ef-max)",
  high: "var(--ef-high)",
  medium: "var(--ef-medium)",
  low: "var(--ef-low)",
  off: "var(--ef-off)",
  unset: "var(--ef-unset)",
};

const state = {
  raw: null,
  staticMode: document.documentElement.dataset.static === "true",
  range: null,
  quick: null,
  dailySelection: null,
  selection: null,
  brush: false,
  days: 30,
  metric: "tokens",
  groupBy: "tool",
  rankView: "model",
  scheme: "auto",
  preset: CONFIG.defaultPreset || "obsidian-cyan",
  lang: CONFIG.defaultLang || "en",
  filters: { machine: "all", tool: "all", family: "all", effort: "all", tier: "all" },
  hiddenSeries: new Set(),
  expandedKeys: new Set(),
  selectedDate: null,
};

function t() {
  return I18N[state.lang] || I18N.en;
}

function getModelFamily(modelId) {
  const fam = modelPrice(modelId)?.family;
  if (fam) return fam;
  const low = String(modelId || "").toLowerCase();
  if (low.includes("claude")) return "Claude";
  if (low.includes("gpt") || low.startsWith("o1") || low.startsWith("o3") || low.startsWith("o4") || low.includes("codex")) return "GPT";
  if (low.includes("gemini")) return "Gemini";
  return "Other";
}

function getModelTier(modelId) {
  const explicit = modelPrice(modelId)?.tier;
  if (typeof explicit === "number" && explicit >= 1 && explicit <= 4) return explicit;
  const low = String(modelId || "").toLowerCase();
  const fam = getModelFamily(modelId);
  if (fam === "Claude") {
    if (low.includes("opus")) return 4;
    if (low.includes("sonnet")) return 3;
    if (low.includes("haiku")) return 1;
  } else if (fam === "GPT") {
    if (low.includes("5.4") && !low.includes("mini") && !low.includes("nano")) return 4;
    if (low.includes("pro") || low.startsWith("o3") || low.startsWith("o1")) return 4;
    if (low.includes("codex") || low.includes("gpt-5")) return 3;
    if (low.includes("mini")) return 2;
    if (low.includes("nano")) return 1;
  } else if (fam === "Gemini") {
    if (low.includes("3.1-pro") || low.includes("3-pro") || low.includes("ultra")) return 4;
    if (low.includes("pro")) return 3;
    if (low.includes("flash-lite") || low.includes("lite")) return 1;
    if (low.includes("flash")) return 2;
  }
  const inp = modelPrice(modelId)?.input;
  if (typeof inp === "number") {
    if (inp >= 4) return 4;
    if (inp >= 1.5) return 3;
    if (inp >= 0.4) return 2;
    return 1;
  }
  return 2;
}

function getModelColor(modelId) {
  const fam = getModelFamily(modelId).toLowerCase();
  const tier = getModelTier(modelId);
  const key = ["claude", "gpt", "gemini", "other"].includes(fam) ? fam : "other";
  return `var(--c-${key}-t${tier})`;
}

function makeTierBadge(modelId) {
  const tier = getModelTier(modelId);
  const label = t().tierLabels[tier] || t().tierLabels[2];
  const span = document.createElement("span");
  span.className = "tier-badge";
  span.style.setProperty("--tier-color", getModelColor(modelId));
  const dot = document.createElement("span");
  dot.className = "tier-dot";
  span.append(dot, document.createTextNode(label));
  return span;
}

function getMachineMeta(id) {
  return (state.raw?.machines || []).find((m) => m.id === id) || null;
}

function getMachineIcon(id) {
  const m = getMachineMeta(id);
  if (m && m.icon && MACHINE_ICON_FILES[m.icon]) return MACHINE_ICON_FILES[m.icon];
  const low = String(id || "").toLowerCase();
  if (low.includes("aws")) return MACHINE_ICON_FILES.aws;
  if (low.includes("mini") || low.includes("studio")) return MACHINE_ICON_FILES.macmini;
  if (low.includes("cloud") || low.includes("vps") || low.includes("gcp")) return MACHINE_ICON_FILES.cloud;
  if (low.includes("linux") || low.includes("ubuntu")) return MACHINE_ICON_FILES.linux;
  return MACHINE_ICON_FILES.macbook;
}

function getMachineColor(id) {
  const list = state.raw?.machines || [];
  const idx = list.findIndex((m) => m.id === id);
  return MACHINE_PALETTE[(idx >= 0 ? idx : 0) % MACHINE_PALETTE.length];
}

function makeAwsSvg(cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls + " ico-aws-svg");
  svg.setAttribute("fill-rule", "evenodd");
  svg.setAttribute("aria-hidden", "true");
  const p1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p1.setAttribute("fill", "currentColor");
  p1.setAttribute("d", "M6.763 11.212c0 .296.032.535.088.71.064.176.144.368.256.576.04.063.056.127.056.183 0 .08-.048.16-.152.24l-.503.335a.383.383 0 01-.208.072c-.08 0-.16-.04-.239-.112a2.47 2.47 0 01-.287-.375 6.18 6.18 0 01-.248-.471c-.622.734-1.405 1.101-2.347 1.101-.67 0-1.205-.191-1.596-.574-.39-.384-.59-.894-.59-1.533 0-.678.24-1.23.726-1.644.487-.415 1.133-.623 1.955-.623.272 0 .551.024.846.064.296.04.6.104.918.176v-.583c0-.607-.127-1.03-.375-1.277-.255-.248-.686-.367-1.3-.367-.28 0-.568.031-.863.103-.295.072-.583.16-.862.272a2.4 2.4 0 01-.28.104.488.488 0 01-.127.023c-.112 0-.168-.08-.168-.247v-.391c0-.128.016-.224.056-.28a.597.597 0 01.224-.167 4.577 4.577 0 011.005-.36 4.84 4.84 0 011.246-.151c.95 0 1.644.216 2.091.647.44.43.662 1.085.662 1.963v2.586h.016zm-3.24 1.214c.263 0 .534-.048.822-.144a1.78 1.78 0 00.758-.51 1.27 1.27 0 00.272-.512c.047-.191.08-.423.08-.694v-.335a6.66 6.66 0 00-.735-.136 6.02 6.02 0 00-.75-.048c-.535 0-.926.104-1.19.32-.263.215-.39.518-.39.917 0 .375.095.655.295.846.191.2.47.296.838.296zm6.41.862c-.144 0-.24-.024-.304-.08-.064-.048-.12-.16-.168-.311L7.586 6.726a1.398 1.398 0 01-.072-.32c0-.128.064-.2.191-.2h.783c.151 0 .255.025.31.08.065.048.113.16.16.312l1.342 5.284 1.245-5.284c.04-.16.088-.264.151-.312a.549.549 0 01.32-.08h.638c.152 0 .256.025.32.08.063.048.12.16.151.312l1.261 5.348 1.381-5.348c.048-.16.104-.264.16-.312a.52.52 0 01.311-.08h.743c.127 0 .2.065.2.2 0 .04-.009.08-.017.128a1.137 1.137 0 01-.056.2l-1.923 6.17c-.048.16-.104.263-.168.311a.51.51 0 01-.303.08h-.687c-.15 0-.255-.024-.32-.08-.063-.056-.119-.16-.15-.32L12.32 7.747l-1.23 5.14c-.04.16-.087.264-.15.32-.065.056-.177.08-.32.08l-.686.001zm10.256.215c-.415 0-.83-.048-1.229-.143-.399-.096-.71-.2-.918-.32-.128-.071-.215-.151-.247-.223a.563.563 0 01-.048-.224v-.407c0-.167.064-.247.183-.247.048 0 .096.008.144.024.048.016.12.048.2.08.271.12.566.215.878.279.32.064.63.096.95.096.502 0 .894-.088 1.165-.264a.86.86 0 00.415-.758.777.777 0 00-.215-.559c-.144-.151-.416-.287-.807-.415l-1.157-.36c-.583-.183-1.014-.454-1.277-.813a1.902 1.902 0 01-.4-1.158c0-.335.073-.63.216-.886.144-.255.335-.479.575-.654.24-.184.51-.32.83-.415.32-.096.655-.136 1.006-.136.175 0 .36.008.535.032.183.024.35.056.518.088.16.04.312.08.455.127.144.048.256.096.336.144a.69.69 0 01.24.2.43.43 0 01.071.263v.375c0 .168-.064.256-.184.256a.83.83 0 01-.303-.096 3.652 3.652 0 00-1.532-.311c-.455 0-.815.071-1.062.223-.248.152-.375.383-.375.71 0 .224.08.416.24.567.16.152.454.304.877.44l1.134.358c.574.184.99.44 1.237.767.247.327.367.702.367 1.117 0 .343-.072.655-.207.926a2.157 2.157 0 01-.583.703c-.248.2-.543.343-.886.447-.36.111-.734.167-1.142.167z");
  const p2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p2.setAttribute("fill", "#FF9900");
  p2.setAttribute("d", "M.378 15.475c3.384 1.963 7.56 3.153 11.877 3.153 2.914 0 6.114-.607 9.06-1.852.44-.2.814.287.383.607-2.626 1.94-6.442 2.969-9.722 2.969-4.598 0-8.74-1.7-11.87-4.526-.247-.223-.024-.527.272-.351zm23.531-.2c.287.36-.08 2.826-1.485 4.007-.215.184-.423.088-.327-.151l.175-.439c.343-.88.802-2.198.52-2.555-.336-.43-2.22-.207-3.074-.103-.255.032-.295-.192-.063-.36 1.5-1.053 3.967-.75 4.254-.399z");
  svg.append(p1, p2);
  return svg;
}

function makeIcon(src, alt = "", cls = "ico") {
  if (src.includes("aws.svg")) return makeAwsSvg(cls);
  const img = document.createElement("img");
  img.src = src;
  img.alt = alt;
  const invertable = src.includes("openai.svg") || src.includes("cursor.svg") || src.includes("opencode.svg") || src.includes("linux.svg") || src.includes("cloud.svg");
  img.className = cls + (invertable ? " ico-invert-dark" : "");
  img.setAttribute("aria-hidden", alt ? "false" : "true");
  img.decoding = "async";
  return img;
}

function makeChevron() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "rank-chevron");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M4 6l4 4 4-4");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.7");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  return svg;
}

function makeEffortSignal(tier, large = false) {
  const bars = EFFORT_BARS[tier] ?? -1;
  const color = EFFORT_COLORS[tier] || EFFORT_COLORS.unset;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 14 12");
  svg.setAttribute("class", large ? "ef-signal ef-signal-lg" : "ef-signal");
  svg.setAttribute("aria-hidden", "true");
  [3.2, 5.6, 8.2, 11].forEach((h, i) => {
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", String(i * 3.6 + 0.4));
    rect.setAttribute("rx", "1");
    rect.setAttribute("width", "2.4");
    if (bars === -1) {
      rect.setAttribute("y", "8.6");
      rect.setAttribute("height", "2.4");
      rect.setAttribute("fill", "currentColor");
      rect.setAttribute("opacity", "0.28");
    } else {
      rect.setAttribute("y", String(11.5 - h));
      rect.setAttribute("height", String(h));
      const active = i < bars;
      rect.setAttribute("fill", active ? color : "currentColor");
      rect.setAttribute("opacity", active ? "1" : "0.18");
    }
    svg.appendChild(rect);
  });
  return svg;
}

function dedupRawEfforts(rawSet) {
  const byLow = new Map();
  for (const r of rawSet) {
    if (!r) continue;
    const low = r.toLowerCase();
    if (!byLow.has(low) || (r[0] === r[0].toUpperCase() && byLow.get(low)[0] !== byLow.get(low)[0].toUpperCase())) {
      byLow.set(low, r);
    }
  }
  return [...byLow.values()];
}

function getModelIcon(modelId) {
  const fam = getModelFamily(modelId);
  if (fam === "Other" && String(modelId).toLowerCase().includes("deepseek")) return "icons/deepseek.svg";
  return FAMILY_ICONS[fam] || null;
}

function getSeriesIcon(groupBy, key) {
  if (groupBy === "machine") return getMachineIcon(key);
  if (groupBy === "tool") return TOOL_ICONS[key] || null;
  if (groupBy === "family") return FAMILY_ICONS[key] || null;
  if (groupBy === "model") return getModelIcon(key);
  return null;
}

function fmtTok(n) {
  if (!n) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (abs >= 1e6) return (n / 1e6).toFixed(abs >= 1e8 ? 0 : abs >= 1e7 ? 1 : 2) + "M";
  if (abs >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(Math.round(n));
}

function fmtUsd(v) {
  if (!v) return "$0.00";
  if (v >= 1000) return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v >= 1) return "$" + v.toFixed(2);
  if (v >= 0.01) return "$" + v.toFixed(3);
  if (v < 0.0001) return "$" + v.toFixed(6);
  return "$" + v.toFixed(4);
}

function fmtPct(ratio) {
  return (ratio * 100).toFixed(1) + "%";
}

function fmtShortDate(iso) {
  const [, m, d] = iso.split("-");
  if (state.lang === "zh") {
    return window.innerWidth < 520 ? `${Number(m)}/${Number(d)}` : `${Number(m)}月${Number(d)}日`;
  }
  return window.innerWidth < 520 ? `${Number(m)}/${Number(d)}` : `${I18N.en.months[Number(m) - 1]} ${Number(d)}`;
}

function getSeriesColor(groupBy, key) {
  if (groupBy === "service_tier") return TIER_COLORS[TIERS.indexOf(key)];
  if (groupBy === "tool") return TOOL_COLORS[key] || "var(--accent-primary)";
  if (groupBy === "machine") return getMachineColor(key);
  if (groupBy === "family") return FAMILY_COLORS[key] || "#64748b";
  if (groupBy === "model") return getModelColor(key);
  if (groupBy === "effort") return EFFORT_COLORS[key] || EFFORT_COLORS.unset;
  return "#64748b";
}

function getSeriesLabel(groupBy, key) {
  if (groupBy === "machine") {
    const found = getMachineMeta(key);
    return found ? found.label : key;
  }
  if (groupBy === "model") return modelPrice(key)?.display || (key === "unknown" ? t().unknown : key);
  if (groupBy === "service_tier") return t()[key];
  if (key === "Other") return t().other;
  if (groupBy === "effort") return t().effortLong[key] || key;
  return key;
}

const $ = id => document.getElementById(id);
const TIERS = ["standard", "fast", "ultrafast", "flex", "batch"];
const TIER_COLORS = ["var(--accent-primary)", "var(--accent-secondary)", "var(--ef-max)", "var(--fam-gpt)", "var(--fam-gemini)"];
const scrollBehavior = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
const canQuery = () => !state.staticMode && state.raw?.has_event_store === true;
const queryFilters = () => Object.fromEntries(Object.entries(state.filters).filter(([, value]) => value !== "all"));

function node(tag, className = "", text = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== "") el.textContent = text;
  return el;
}

function serviceBadge(key, multiplier) {
  const badge = node("span", "service-badge", t()[key] + (multiplier != null ? ` ${multiplier}×` : ""));
  badge.dataset.tier = key;
  return badge;
}

function signedUSD(value) {
  return (value < 0 ? "−" : value > 0 ? "+" : "") + fmtUsd(Math.abs(value));
}

function modelPrice(id) {
  const prices = state.raw?.pricing?.models || {};
  if (Object.hasOwn(prices, id)) return prices[id];
  const low = String(id || "").toLowerCase();
  const match = Object.keys(prices).filter(k => low.startsWith(k.toLowerCase())).sort((a, b) => b.length - a.length)[0];
  return prices[match];
}

function getActiveDates() {
  if (state.range) return [...new Set(state.range.buckets.map(b => b.key.slice(0, 10)))];
  return state.dailySelection || (state.raw?.dates || []).slice(-state.days);
}

function currentBounds() {
  if (state.range) return { start: state.range.start_ts, end: state.range.end_ts };
  const dates = getActiveDates();
  return dayBounds(dates[0], dates.at(-1));
}

function timeLabel(compact = false) {
  const dict = t();
  if (state.quick) return { "3h": dict.last3, "24h": dict.last24, today: dict.today }[state.quick];
  const dates = getActiveDates();
  if (!state.range && !state.dailySelection) return dict.rangePill(Math.min(state.days, dates.length));
  if (!dates.length) return dict.noData;
  const { start, end } = currentBounds();
  const a = localStamp(start), b = localStamp(end);
  const sameDay = a.slice(0, 10) === b.slice(0, 10);
  if (a.endsWith("00:00:00") && b.endsWith("23:59:59")) {
    if (sameDay) return a.slice(0, 10);
    return compact ? `${a.slice(5, 10)} ~ ${b.slice(5, 10)}` : `${a.slice(0, 10)} ~ ${b.slice(0, 10)}`;
  }
  if (compact) return sameDay ? a.slice(11) + " ~ " + b.slice(11) : a.slice(5, 10) + " ~ " + b.slice(5, 10);
  return a + " ~ " + (sameDay ? b.slice(11) : b);
}

function getFilteredRecords(datesOverride = null) {
  const precise = state.range && !datesOverride;
  const dates = new Set(datesOverride || getActiveDates());
  const { machine, tool, family, effort, tier } = state.filters;
  const source = precise ? state.range.records : state.raw?.records || [];
  return source.filter(r => {
    if (!precise && !dates.has(r.date)) return false;
    if (machine !== "all" && r.machine !== machine) return false;
    if (tool !== "all" && r.tool !== tool) return false;
    if (family !== "all" && r.family !== family) return false;
    if (effort !== "all" && (r.effort || "unset") !== effort) return false;
    const service = r.service_tier || "standard";
    return tier === "all" || (tier === "accelerated" ? ["fast", "ultrafast"].includes(service) : service === tier);
  });
}

let pending = 0;
async function readAPI(kind, params, signal, method = "GET") {
  if (state.staticMode || (!["usage", "refresh"].includes(kind) && !canQuery())) return null;
  const suffix = params ? "?" + new URLSearchParams(params) : "";
  pending++;
  $("load-progress").hidden = false;
  try {
    const response = await fetch("./api/" + kind + suffix, { signal, method, cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    if (--pending === 0) $("load-progress").hidden = true;
  }
}

let messageTimer;
function message(key) {
  const box = $("window-message");
  clearTimeout(messageTimer);
  box.dataset.i18n = key;
  box.textContent = t()[key];
  box.hidden = false;
  messageTimer = setTimeout(() => { box.hidden = true; }, 4200);
}

function resetSeries() {
  state.hiddenSeries.clear();
  state.selectedDate = null;
  state.selection = null;
  $("chart-tooltip").hidden = true;
}

let rangeRequest;
function commitWindow(range, quick, dailySelection = null) {
  state.range = range;
  state.quick = quick;
  state.dailySelection = dailySelection;
  resetSeries();
  invalidateLog();
  history.replaceState(history.state, "", rangeURL(range ? currentBounds() : null, quick));
  renderAll();
  timePanel.reset();
  if ($("poster-dialog").open) redrawPoster();
}

async function applyWindow(bounds, quick = null) {
  if (!canQuery()) return;
  if (!validWindow(bounds)) { message("invalidTime"); return; }
  rangeRequest?.abort();
  rangeRequest = new AbortController();
  const signal = rangeRequest.signal;
  $("btn-share-poster").disabled = true;
  try {
    const result = await readAPI("range", bounds, signal);
    if (!signal.aborted) commitWindow(result, quick);
  } catch (error) {
    if (!signal.aborted) message("failed");
  } finally {
    if (!signal.aborted) $("btn-share-poster").disabled = false;
  }
}

function dailyWindow(days, dates = null) {
  rangeRequest?.abort();
  $("btn-share-poster").disabled = false;
  state.days = days;
  commitWindow(null, null, dates);
}

function renderWindow() {
  for (const button of document.querySelectorAll("[data-quick-range]")) {
    button.hidden = !canQuery();
    button.setAttribute("aria-pressed", String(button.dataset.quickRange === state.quick));
  }
  for (const b of document.querySelectorAll("[data-days]")) {
    b.setAttribute("aria-pressed", String(!state.range && !state.dailySelection && Number(b.dataset.days) === state.days));
  }
  $("btn-time-range").hidden = !canQuery();
  $("btn-time-range").classList.toggle("selected", !!state.range && !state.quick);
  $("trend-sub").textContent = state.range?.source === "daily_fallback" ? t().fallback : canQuery() ? t().trendLive : t().trendSub;
  $("btn-heatmap-brush").title = t().selectHint;
  timePanel.render();
}

function chartKeys(dates) {
  return state.range ? state.range.buckets.map(b => b.key) : dates;
}

function sparkValues(records, dates, valueOf) {
  const values = new Map();
  for (const row of records) {
    const key = row.bucket || row.date;
    values.set(key, (values.get(key) || 0) + valueOf(row));
  }
  return chartKeys(dates).map(key => values.get(key) || 0);
}

function metricValue(r) { return state.metric === "cost" ? r.cost_total : r.total_tokens; }
function fmtMetric(v) { return state.metric === "cost" ? fmtUsd(v) : fmtTok(v); }

function resolveCurrentTheme() {
  if (state.scheme === "light" || state.scheme === "dark") return state.scheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyScheme(scheme) {
  state.scheme = scheme;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = scheme === "auto" ? "light dark" : scheme;
  try {
    if (scheme === "auto") localStorage.removeItem("tokenglass-scheme");
    else localStorage.setItem("tokenglass-scheme", scheme);
  } catch (e) {}
  const btn = document.getElementById("btn-theme-toggle");
  if (btn) {
    const cur = resolveCurrentTheme();
    btn.setAttribute("aria-pressed", String(cur === "dark"));
    btn.title = cur === "dark" ? t().lightMode : t().darkMode;
  }
}

function applyPreset(preset) {
  state.preset = PRESET_ORDER.includes(preset) ? preset : "obsidian-cyan";
  document.documentElement.dataset.brandTheme = state.preset;
  try { localStorage.setItem("tokenglass-preset", state.preset); } catch (e) {}
  const btn = document.getElementById("btn-preset-cycle");
  if (btn) btn.title = t().cycleTheme + " · " + t().presetNames[state.preset];
  posterOpts.preset = state.preset;
  syncPosterButtons();
}

function applyLanguage(lang) {
  state.lang = lang === "zh" ? "zh" : "en";
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  try { localStorage.setItem("tokenglass-lang", state.lang); } catch (e) {}

  const dict = t();
  const titleStr = typeof CONFIG.title === "object" ? (CONFIG.title[state.lang] || CONFIG.title.en) : CONFIG.title;
  $("chart-tooltip").hidden = true;
  $("btn-lang-toggle").title = dict.language;
  for (const btn of document.querySelectorAll("[data-poster-preset]")) {
    btn.textContent = dict.presetNames[btn.dataset.posterPreset];
  }
  $("btn-preset-cycle").title = dict.cycleTheme + " · " + t().presetNames[state.preset];
  $("btn-theme-toggle").title = resolveCurrentTheme() === "dark" ? dict.lightMode : dict.darkMode;
  for (const el of document.querySelectorAll("[data-aria]")) el.setAttribute("aria-label", dict[el.dataset.aria]);
  document.title = `${CONFIG.brandName} · ${titleStr}`;
  document.getElementById("brand-eyebrow-text").textContent = CONFIG.eyebrow;
  document.getElementById("brand-title").textContent = titleStr;
  document.getElementById("lang-label").textContent = state.lang === "zh" ? "EN" : "中";
  document.getElementById("pricing-note").textContent = dict.pricingNote;

  for (const el of document.querySelectorAll("[data-i18n]")) {
    const key = el.dataset.i18n;
    if (typeof dict[key] === "string") el.textContent = dict[key];
  }
  for (const btn of document.querySelectorAll("[data-days]")) {
    btn.textContent = dict.dayBtn(Number(btn.dataset.days));
  }
  if (state.staticMode) {
    document.getElementById("refresh-label").textContent = dict.staticSnapshot;
  }
}

function initModernWebFeatures() {
  const params = new URLSearchParams(window.location.search);
  try {
    logs.masked = localStorage.getItem("tokenglass-masked") === "true";
    const urlTheme = params.get("theme");
    const savedScheme = localStorage.getItem("tokenglass-scheme");
    if (urlTheme === "light" || urlTheme === "dark") applyScheme(urlTheme);
    else if (savedScheme === "light" || savedScheme === "dark") applyScheme(savedScheme);

    const urlPreset = params.get("preset");
    const savedPreset = localStorage.getItem("tokenglass-preset");
    applyPreset(urlPreset || savedPreset || CONFIG.defaultPreset || "obsidian-cyan");

    const urlLang = params.get("lang");
    const savedLang = localStorage.getItem("tokenglass-lang");
    let initLang = urlLang || savedLang || CONFIG.defaultLang || "en";
    if (initLang === "auto") initLang = navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
    applyLanguage(initLang);
  } catch (e) {
    applyPreset(CONFIG.defaultPreset || "obsidian-cyan");
    applyLanguage("en");
  }

  const probe = document.createElement("div");
  probe.popover = "hint";
  if (probe.popover !== "hint") {
    document.addEventListener("beforetoggle", (e) => {
      const target = e.target;
      if (target && target.getAttribute("popover") === "hint" && e.newState === "open") {
        if (document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`)) {
          target.popover = "auto";
        }
      }
    }, true);
  }

  document.addEventListener("toggle", (e) => {
    const pop = e.target;
    if (!pop || !pop.id) return;
    for (const btn of document.querySelectorAll(`[popovertarget="${CSS.escape(pop.id)}"]`)) {
      btn.setAttribute("aria-expanded", String(e.newState === "open"));
    }
  }, true);

  const tablist = document.getElementById("rank-tablist");
  if (tablist) {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    for (const tab of tabs) {
      tab.tabIndex = tab.dataset.view === state.rankView ? 0 : -1;
      tab.setAttribute("aria-controls", "panel-" + tab.dataset.view);
    }
    tablist.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      let next = idx;
      if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      tabs[next].focus();
      selectRankTab(tabs[next].dataset.view);
    });
    for (const tab of tabs) {
      tab.addEventListener("click", () => selectRankTab(tab.dataset.view));
    }
  }
}

function selectRankTab(view) {
  if (state.rankView !== view && ["tasks", "calls"].includes(state.rankView)) {
    invalidateLog(false);
    $("panel-" + state.rankView).replaceChildren();
  }
  state.rankView = view;
  const tablist = document.getElementById("rank-tablist");
  for (const tab of tablist.querySelectorAll('[role="tab"]')) {
    const active = tab.dataset.view === view;
    tab.setAttribute("aria-selected", String(active));
    tab.toggleAttribute("focusgroupstart", active);
    tab.tabIndex = active ? 0 : -1;
    if (active && tablist.scrollWidth > tablist.clientWidth) {
      tablist.scrollLeft = tab.offsetLeft - tablist.offsetLeft - (tablist.clientWidth - tab.offsetWidth) / 2;
    }
    const panel = document.getElementById(`panel-${tab.dataset.view}`);
    if (panel) {
      panel.hidden = !active;
      if (active) panel.setAttribute("tabindex", "0");
      else panel.removeAttribute("tabindex");
    }
  }
  renderRankSection();
}

function buildPillRow(containerId, items, filterKey) {
  const container = document.getElementById(containerId);
  container.replaceChildren();
  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pill-btn";
    btn.setAttribute("aria-pressed", String(state.filters[filterKey] === item.id));
    if (item.effortSignal) btn.appendChild(makeEffortSignal(item.effortSignal));
    else if (item.icon) btn.appendChild(makeIcon(item.icon, "", "ico ico-sm"));
    else if (item.color) {
      const dot = document.createElement("span");
      dot.className = "swatch";
      dot.style.background = item.color;
      btn.appendChild(dot);
    }
    btn.appendChild(document.createTextNode(item.label));
    btn.dataset.value = item.id;
    btn.addEventListener("click", () => {
      state.filters[filterKey] = item.id;
      resetSeries();
      invalidateLog();
      timePanel.loadBins();
      renderAll();
    });
    container.appendChild(btn);
  }
}

function renderHeaderMeta(dates) {
  const metaBar = document.getElementById("meta-machines");
  metaBar.replaceChildren();

  for (const m of state.raw?.machines || []) {
    if (m.status && m.status !== "ok" && m.ok === false) continue;
    const chip = document.createElement("span");
    chip.className = "meta-chip";
    chip.appendChild(makeIcon(getMachineIcon(m.id), "", "ico ico-sm"));
    chip.appendChild(document.createTextNode(m.label || m.id));
    const dot = document.createElement("span");
    dot.className = "meta-dot";
    if (m.last_seen_at) {
      const seenMs = Date.parse(m.last_seen_at);
      const minsAgo = Number.isFinite(seenMs) ? Math.max(0, Math.round((Date.now() - seenMs) / 60000)) : 0;
      if (minsAgo > 45) dot.classList.add("stale");
      chip.title = `${t().lastSync} · ${m.last_seen_at.replace("T", " ").slice(0, 16)}`;
    }
    chip.appendChild(dot);
    metaBar.appendChild(chip);
  }

  const genAt = state.raw?.generated_at ? state.raw.generated_at.replace("T", " ").slice(0, 16) : "";
  const timeInfo = document.createElement("span");
  timeInfo.className = "meta-text";
  timeInfo.textContent = dates.length ? t().updatedAt(dates[0], dates[dates.length - 1], genAt) : "";
  metaBar.appendChild(timeInfo);
  $("meta-range-pill").textContent = timeLabel();
}

function renderFilterBars() {
  const recs = state.raw?.records || [];
  const dict = t();

  const machines = [{ id: "all", label: dict.all }].concat(
    (state.raw?.machines || []).map((m) => ({
      id: m.id,
      label: m.label || m.id,
      icon: getMachineIcon(m.id),
      color: getMachineColor(m.id),
    }))
  );

  const toolCounts = new Map();
  for (const r of recs) toolCounts.set(r.tool, (toolCounts.get(r.tool) || 0) + r.total_tokens);
  const tools = [{ id: "all", label: dict.all }].concat(
    [...toolCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tool]) => ({ id: tool, label: getSeriesLabel("tool", tool), icon: TOOL_ICONS[tool] || null, color: TOOL_COLORS[tool] || "var(--accent-primary)" }))
  );

  const famSet = new Set(recs.map((r) => r.family));
  const famOrder = ["Claude", "GPT", "Gemini", "Other"].filter((f) => famSet.has(f));
  const families = [{ id: "all", label: dict.all }].concat(
    famOrder.map((f) => ({ id: f, label: getSeriesLabel("family", f), icon: FAMILY_ICONS[f], color: FAMILY_COLORS[f] }))
  );

  const presentEfforts = new Set(recs.map((r) => r.effort || "unset"));
  const efforts = [{ id: "all", label: dict.all }].concat(
    EFFORT_ORDER.filter((ef) => presentEfforts.has(ef)).map((ef) => ({
      id: ef,
      label: dict.effortShort[ef],
      effortSignal: ef,
    }))
  );

  buildPillRow("filter-machines", machines, "machine");
  buildPillRow("filter-tools", tools, "tool");
  buildPillRow("filter-families", families, "family");
  buildPillRow("filter-efforts", efforts, "effort");

  buildPillRow("filter-tiers", ["all", "accelerated", ...TIERS].map(id => ({
    id, label: dict[id], color: getSeriesColor("service_tier", id),
  })), "tier");
  $("btn-reset-filters").hidden = !Object.keys(queryFilters()).length;

  if (["Claude", "GPT", "Gemini"].includes(state.filters.family)) {
    document.documentElement.dataset.hmTheme = state.filters.family;
  } else {
    delete document.documentElement.dataset.hmTheme;
  }
}

function summarize(records) {
  const sids = new Set();
  const res = {
    calls: 0, sessions: 0, uncached: 0, cacheWrite: 0, cacheRead: 0,
    totalInput: 0, output: 0, reasoning: 0, totalTokens: 0,
    costUncached: 0, costCacheWrite: 0, costCacheRead: 0, costOutput: 0,
    costReasoning: 0, costTotal: 0, costSaved: 0, premium: 0,
  };
  for (const r of records) {
    res.calls += r.calls;
    for (const sid of r.sid_ids || []) sids.add(sid);
    res.uncached += r.input_uncached;
    res.cacheWrite += r.cache_write;
    res.cacheRead += r.cache_read;
    res.totalInput += r.total_input;
    res.output += r.output;
    res.reasoning += r.reasoning || 0;
    res.totalTokens += r.total_tokens;
    res.costUncached += r.cost_uncached;
    res.costCacheWrite += r.cost_cache_write;
    res.costCacheRead += r.cost_cache_read;
    res.costOutput += r.cost_output;
    res.costReasoning += r.cost_reasoning || 0;
    res.costTotal += r.cost_total;
    res.premium += Math.max(0, r.cost_tier_extra || 0);
    res.costSaved += r.cost_saved;
  }
  res.sessions = sids.size;
  res.cacheHitRate = res.totalInput > 0 ? res.cacheRead / res.totalInput : 0;
  return res;
}

function renderKPIs(records, dates) {
  const dict = t();
  const sum = summarize(records);
  $("kpi-tier-extra").hidden = !sum.premium;
  $("kpi-tier-extra").textContent = "⚡ " + dict.premium + " " + signedUSD(sum.premium);
  const modelTotals = new Map();
  for (const r of records) {
    modelTotals.set(r.model, (modelTotals.get(r.model) || 0) + metricValue(r));
  }

  document.getElementById("kpi-total-label").textContent = state.metric === "cost" ? dict.totalCostLbl : dict.totalTokensLbl;
  document.getElementById("kpi-total-val").textContent = state.metric === "cost" ? fmtUsd(sum.costTotal) : fmtTok(sum.totalTokens);
  document.getElementById("kpi-sessions-reqs").textContent = dict.sessReqs(sum.sessions, sum.calls);
  document.getElementById("kpi-total-cost-mini").textContent = state.metric === "cost" ? dict.volMini(fmtTok(sum.totalTokens)) : fmtUsd(sum.costTotal);

  const svg = document.getElementById("kpi-sparkline");
  svg.replaceChildren();
  const vals = sparkValues(records, dates, metricValue);
  const maxV = Math.max(...vals, 1e-6);
  if (vals.length > 1) {
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    const grad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
    grad.id = "spark-fill";
    grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0");
    grad.setAttribute("x2", "0"); grad.setAttribute("y2", "1");
    const s1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
    s1.setAttribute("offset", "0%"); s1.setAttribute("style", "stop-color:var(--accent-primary);stop-opacity:0.32");
    const s2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
    s2.setAttribute("offset", "100%"); s2.setAttribute("style", "stop-color:var(--accent-primary);stop-opacity:0");
    grad.append(s1, s2); defs.appendChild(grad); svg.appendChild(defs);

    const coords = vals.map((v, i) => [(i / (vals.length - 1)) * 116 + 3, 34 - (v / maxV) * 26]);
    const pts = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const area = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    area.setAttribute("points", `3,37 ${pts} 119,37`); area.setAttribute("fill", "url(#spark-fill)");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", pts); line.setAttribute("fill", "none");
    line.setAttribute("style", "stroke:var(--accent-primary-ink)"); line.setAttribute("stroke-width", "1.8");
    line.setAttribute("stroke-linejoin", "round"); line.setAttribute("stroke-linecap", "round");
    const [lx, ly] = coords[coords.length - 1];
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", lx.toFixed(1)); dot.setAttribute("cy", ly.toFixed(1)); dot.setAttribute("r", "2.8");
    dot.setAttribute("style", "fill:var(--accent-secondary)");
    svg.append(area, line, dot);
  }

  document.getElementById("kpi-cache-rate").textContent = fmtPct(sum.cacheHitRate);
  document.getElementById("kpi-saved-badge").textContent = dict.savedBadge(fmtUsd(sum.costSaved));
  document.getElementById("kpi-cache-sub").textContent = dict.cacheReadSub(fmtTok(sum.cacheRead));
  document.getElementById("kpi-output-sub").textContent = dict.outputSub(fmtTok(sum.output));

  const bar = document.getElementById("kpi-cache-bar");
  bar.replaceChildren();
  const totalT = Math.max(sum.totalTokens, 1);
  for (const [val, color] of [[sum.cacheRead, "#3b82f6"], [sum.uncached, "#10b981"], [sum.cacheWrite, "#f59e0b"], [sum.output, "#8b5cf6"]]) {
    if (val <= 0) continue;
    const seg = document.createElement("div");
    seg.className = "progress-seg";
    seg.style.inlineSize = `${(val / totalT) * 100}%`;
    seg.style.background = color;
    bar.appendChild(seg);
  }

  const avgVal = dates.length ? (state.metric === "cost" ? sum.costTotal : sum.totalTokens) / dates.length : 0;
  document.getElementById("kpi-avg-label").textContent = state.metric === "cost" ? dict.avgCostLbl : dict.avgTokensLbl;
  document.getElementById("kpi-daily-avg").textContent = dict.perDay(fmtMetric(avgVal));
  document.getElementById("kpi-cost-total").textContent = fmtUsd(sum.costTotal);

  const sortedModels = [...modelTotals.entries()].sort((a, b) => b[1] - a[1]);
  const topChip = document.getElementById("kpi-top-model");
  topChip.replaceChildren();
  if (sortedModels.length) {
    const [topId] = sortedModels[0];
    const ico = getModelIcon(topId);
    if (ico) topChip.appendChild(makeIcon(ico, "", "ico ico-sm"));
    topChip.appendChild(document.createTextNode(getSeriesLabel("model", topId)));
  } else {
    topChip.textContent = "…";
  }
}

function positionTooltip(tooltip, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const ttRect = tooltip.getBoundingClientRect();
  let left = rect.right + 10;
  if (left + ttRect.width > window.innerWidth - 12) left = rect.left - ttRect.width - 10;
  left = Math.max(10, left);
  const top = Math.min(window.innerHeight - ttRect.height - 12, Math.max(12, rect.top - 8));
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function buildHeatmapDayContent(container, date, weekdayIdx, dayInfo) {
  const dict = t();
  container.replaceChildren();
  const head = document.createElement("div");
  head.className = "tt-head";
  const dSpan = document.createElement("span");
  dSpan.textContent = `${date} ${dict.weekdays[weekdayIdx]}`;
  const tSpan = document.createElement("span");
  tSpan.textContent = dayInfo ? fmtMetric(dayInfo.metric) : "0";
  head.append(dSpan, tSpan);
  container.appendChild(head);

  if (!dayInfo || dayInfo.tokens === 0) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = dict.noRecordsDay;
    container.appendChild(empty);
    return;
  }

  const sub = document.createElement("div");
  sub.className = "tt-sub";
  sub.textContent = `${fmtTok(dayInfo.tokens)} · ${fmtUsd(dayInfo.cost)} · ${dict.callsFmt(dayInfo.calls)}`;
  container.appendChild(sub);

  for (const [toolName, val] of [...dayInfo.tools.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)) {
    const row = document.createElement("div");
    row.className = "tt-row";
    const name = document.createElement("span");
    name.className = "tt-name";
    if (TOOL_ICONS[toolName]) name.appendChild(makeIcon(TOOL_ICONS[toolName], "", "ico ico-sm"));
    name.appendChild(document.createTextNode(getSeriesLabel("tool", toolName)));
    const vSpan = document.createElement("span");
    vSpan.textContent = fmtMetric(val);
    row.append(name, vSpan);
    container.appendChild(row);
  }
}

function bindHeatmapSelection(grid, dates, dayMap) {
  const box = $("heatmap-day-detail");
  const toggle = $("btn-heatmap-brush");
  const cells = [...grid.querySelectorAll("[data-date]")];
  let gesture;
  function paint() {
    const sel = state.selection;
    const first = sel && Math.min(sel.anchor, sel.end);
    const last = sel && Math.max(sel.anchor, sel.end);
    grid.classList.toggle("brushing", state.brush);
    toggle.setAttribute("aria-pressed", String(state.brush));
    for (const [i, cell] of cells.entries()) {
      const selected = !!sel && i >= first && i <= last;
      cell.dataset.selected = String(selected);
      cell.setAttribute("aria-pressed", String(selected));
    }
    box.hidden = !sel;
    if (!sel) return;
    const range = dates.slice(first, last + 1);
    const sum = { tokens: 0, cost: 0, calls: 0 };
    for (const date of range) {
      const day = dayMap.get(date);
      if (day) { sum.tokens += day.tokens; sum.cost += day.cost; sum.calls += day.calls; }
    }
    const single = first === last;
    const jump = node("button", "pill-btn primary-action", single ? t().jump : t().inspect(range.length));
    jump.onclick = async () => {
      state.brush = false;
      if (canQuery()) await applyWindow(dayBounds(range[0], range.at(-1)));
      else dailyWindow(state.days, range);
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    };
    const clear = node("button", "pill-btn", "×");
    clear.setAttribute("aria-label", t().clear);
    clear.title = t().clear;
    clear.onclick = () => { state.selection = null; paint(); };
    box.replaceChildren(node("strong", "", single ? range[0] : range[0] + " ~ " + range.at(-1)),
      node("span", "", `${tokenCount(sum.tokens)} · ${fmtUsd(sum.cost)} · ${t().callsFmt(sum.calls)}`), jump, clear);
  }
  toggle.onclick = () => { state.brush = !state.brush; state.selection = null; paint(); };
  function choose(index, extend) {
    if (extend && state.selection) state.selection.end = index;
    else state.selection = { anchor: index, end: index };
    $("chart-tooltip").hidden = true;
    paint();
  }
  grid.onpointerdown = e => {
    const i = cells.indexOf(e.target);
    if (i < 0 || e.button || !e.isPrimary || (e.pointerType === "touch" && !state.brush)) return;
    gesture = e.pointerId;
    grid.setPointerCapture(e.pointerId);
    choose(i, e.shiftKey || state.brush);
  };
  grid.onpointermove = e => {
    if (gesture !== e.pointerId) return;
    const index = cells.indexOf(document.elementFromPoint(e.clientX, e.clientY));
    if (index >= 0 && index !== state.selection.end) choose(index, true);
  };
  grid.onlostpointercapture = () => { gesture = null; };
  grid.onclick = e => {
    const i = cells.indexOf(e.target);
    if (i < 0) return;
    // Captured drags end on the grid. Taps and keyboard activation land on a cell.
    if (!e.detail || !e.pointerType || (e.pointerType === "touch" && !state.brush)) {
      choose(i, e.shiftKey || state.brush);
    }
  };
  paint();
}

function renderHeatmap() {
  const dict = t();
  const allDates = state.raw?.dates || [];
  if (!allDates.length) return;
  if (state.selection?.end >= allDates.length || state.selection?.anchor >= allDates.length) state.selection = null;
  const records = getFilteredRecords(allDates);

  const dayMap = new Map();
  for (const r of records) {
    if (!dayMap.has(r.date)) dayMap.set(r.date, { tokens: 0, cost: 0, calls: 0, metric: 0, tools: new Map() });
    const d = dayMap.get(r.date);
    const mv = metricValue(r);
    d.tokens += r.total_tokens; d.cost += r.cost_total; d.calls += r.calls; d.metric += mv;
    d.tools.set(r.tool, (d.tools.get(r.tool) || 0) + mv);
  }

  let activeDays = 0, peakDate = null, peakVal = 0;
  const nonZeroVals = [];
  for (const date of allDates) {
    const v = dayMap.get(date)?.metric || 0;
    if (v > 0) {
      activeDays++; nonZeroVals.push(v);
      if (v > peakVal) { peakVal = v; peakDate = date; }
    }
  }

  const activeDates = getActiveDates();
  const winSum = summarize(getFilteredRecords());
  const winSpan = activeDates.length ? `${activeDates[0].slice(5)} ~ ${activeDates[activeDates.length - 1].slice(5)}` : "";

  nonZeroVals.sort((a, b) => a - b);
  const q = (p) => nonZeroVals.length ? nonZeroVals[Math.min(nonZeroVals.length - 1, Math.floor(nonZeroVals.length * p))] : 0;
  const t1 = q(0.25), t2 = q(0.55), t3 = q(0.82);
  const getLevel = (v) => (!v || v <= 0) ? 0 : (v <= t1 ? 1 : (v <= t2 ? 2 : (v <= t3 ? 3 : 4)));

  document.getElementById("heatmap-range-hint").textContent = dict.hmHint(allDates.length, allDates[0], allDates[allDates.length - 1]);

  const statsEl = document.getElementById("heatmap-stats");
  statsEl.replaceChildren();
  const activePct = allDates.length ? ((activeDays / allDates.length) * 100).toFixed(1) : "0.0";
  const statCards = [
    { label: dict.hmStatWindow, val: timeLabel(true), sub: winSpan },
    { label: dict.hmStatActive(allDates.length), val: `${activeDays} / ${allDates.length}`, sub: dict.hmStatActiveRate(activePct) },
    { label: dict.hmStatReqs, val: dict.callsFmt(winSum.calls), sub: dict.hmStatSessions(winSum.sessions) },
    { label: dict.hmStatPeak, val: peakDate ? fmtMetric(peakVal) : "…", sub: peakDate || dict.noData },
  ];
  for (const item of statCards) {
    const box = document.createElement("div");
    box.className = "hm-stat-card";
    const lbl = document.createElement("span"); lbl.className = "hm-stat-label"; lbl.textContent = item.label;
    const val = document.createElement("span"); val.className = "hm-stat-val"; val.textContent = item.val;
    const sub = document.createElement("span"); sub.className = "hm-stat-sub"; sub.textContent = item.sub;
    box.append(lbl, val, sub);
    statsEl.appendChild(box);
  }

  const parseUtc = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const firstDow = (parseUtc(allDates[0]).getUTCDay() + 6) % 7;
  const weekCount = Math.ceil((firstDow + allDates.length) / 7);

  const wrap = document.getElementById("heatmap-grid-wrap");
  const scrollBox = $("heatmap-scroll");
  const scrollLeft = wrap.childElementCount ? scrollBox.scrollLeft : null;
  wrap.replaceChildren();

  const monthsRow = document.createElement("div");
  monthsRow.className = "hm-months";
  let lastMonth = -1;
  for (let w = 0; w < weekCount; w++) {
    const cellIdx = w * 7 - firstDow;
    const sampleDate = allDates[Math.max(0, Math.min(allDates.length - 1, cellIdx >= 0 ? cellIdx : 0))];
    const monthNum = Number(sampleDate.split("-")[1]);
    const lbl = document.createElement("span");
    lbl.className = "hm-month-label";
    if (w === 0 || monthNum !== lastMonth) {
      lbl.textContent = dict.months[monthNum - 1];
      lastMonth = monthNum;
    }
    monthsRow.appendChild(lbl);
  }

  const wdCol = document.createElement("div");
  wdCol.className = "hm-weekdays";
  dict.weekdaysShort.forEach((txt) => {
    const sp = document.createElement("span");
    sp.textContent = txt;
    wdCol.appendChild(sp);
  });

  const cellsEl = document.createElement("div");
  cellsEl.className = "hm-cells";
  const tooltip = document.getElementById("chart-tooltip");
  const isTouch = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;

  for (let pad = 0; pad < firstDow; pad++) {
    const sp = document.createElement("span");
    sp.className = "hm-cell hm-pad";
    sp.setAttribute("aria-hidden", "true");
    cellsEl.appendChild(sp);
  }

  allDates.forEach((date, idx) => {
    const dow = (firstDow + idx) % 7;
    const info = dayMap.get(date);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hm-cell";
    btn.dataset.date = date;
    btn.dataset.level = String(getLevel(info?.metric || 0));
    btn.setAttribute("aria-label", `${date} ${dict.weekdays[dow]} ${fmtMetric(info?.metric || 0)}`);

    btn.addEventListener("mouseenter", () => { if (!isTouch) { buildHeatmapDayContent(tooltip, date, dow, info); tooltip.hidden = false; positionTooltip(tooltip, btn); } });
    btn.addEventListener("focus", () => { if (!isTouch) { buildHeatmapDayContent(tooltip, date, dow, info); tooltip.hidden = false; positionTooltip(tooltip, btn); } });
    btn.addEventListener("mouseleave", () => { tooltip.hidden = true; });
    btn.addEventListener("blur", () => { tooltip.hidden = true; });
    cellsEl.appendChild(btn);
  });

  wrap.append(monthsRow, wdCol, cellsEl);
  requestAnimationFrame(() => { scrollBox.scrollLeft = scrollLeft ?? scrollBox.scrollWidth; });

  bindHeatmapSelection(cellsEl, allDates, dayMap);
}

function buildDayBreakdownContent(container, date, dm, tot, visibleSeries) {
  container.replaceChildren();
  const head = document.createElement("div");
  head.className = "tt-head";
  const dSpan = document.createElement("span"); dSpan.textContent = date;
  const tSpan = document.createElement("span"); tSpan.textContent = fmtMetric(tot);
  head.append(dSpan, tSpan);
  container.appendChild(head);

  const items = visibleSeries
    .map((s) => [s, dm.get(s) || 0, getSeriesColor(state.groupBy, s)])
    .filter((x) => x[1] > 0)
    .sort((a, b) => b[1] - a[1]);

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = t().noCalls;
    container.appendChild(empty);
    return;
  }

  for (const [s, val, col] of items.slice(0, 10)) {
    const row = document.createElement("div");
    row.className = "tt-row";
    const name = document.createElement("span");
    name.className = "tt-name";
    if (state.groupBy === "effort") {
      name.appendChild(makeEffortSignal(s));
    } else {
      const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = col;
      name.appendChild(dot);
      const ico = getSeriesIcon(state.groupBy, s);
      if (ico) name.appendChild(makeIcon(ico, "", "ico ico-sm"));
    }
    name.appendChild(document.createTextNode(getSeriesLabel(state.groupBy, s)));
    const vSpan = document.createElement("span"); vSpan.textContent = fmtMetric(val);
    row.append(name, vSpan);
    container.appendChild(row);
  }
}

function updateChartClock() {
  const range = state.range;
  if (!range || range.bucket_unit === "day") return;
  const now = nowSec();
  const buckets = range.buckets;
  const index = buckets.findIndex(b => b.start_ts <= now && now <= b.end_ts);
  let fraction = null;
  if (index >= 0 && range.start_ts <= now && (state.quick || now <= range.end_ts)) {
    const b = buckets[index];
    fraction = (index + (now - b.start_ts) / (b.end_ts + 1 - b.start_ts)) / buckets.length;
  }
  markNow($("chart-bars"), fraction, t().now);
}

function renderTrendChart(records, dates) {
  const dict = t();
  const keys = chartKeys(dates);
  const buckets = state.range?.buckets;
  const live = canQuery() && state.range?.source !== "daily_fallback";
  document.getElementById("trend-title").textContent = dict.trendTitle(timeLabel(), state.metric, dict.groupNames[state.groupBy]);

  const seriesTotals = new Map();
  const byDaySeries = new Map(keys.map((d) => [d, new Map()]));
  for (const r of records) {
    const key = r[state.groupBy] || ({ effort: "unset", service_tier: "standard" }[state.groupBy] || "unknown");
    const val = metricValue(r);
    seriesTotals.set(key, (seriesTotals.get(key) || 0) + val);
    const dm = byDaySeries.get(r.bucket || r.date);
    if (dm) dm.set(key, (dm.get(key) || 0) + val);
  }

  const allSeries = state.groupBy === "effort"
    ? EFFORT_ORDER.filter((ef) => seriesTotals.has(ef))
    : [...seriesTotals.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);

  const legendBar = document.getElementById("trend-legend");
  legendBar.replaceChildren();
  allSeries.forEach((sKey) => {
    const color = getSeriesColor(state.groupBy, sKey);
    const ico = getSeriesIcon(state.groupBy, sKey);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "legend-pill";
    btn.setAttribute("aria-pressed", String(!state.hiddenSeries.has(sKey)));
    if (state.groupBy === "effort") btn.appendChild(makeEffortSignal(sKey));
    else if (ico) btn.appendChild(makeIcon(ico, "", "ico ico-sm"));
    btn.appendChild(document.createTextNode(getSeriesLabel(state.groupBy, sKey)));
    const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = color;
    btn.appendChild(dot);

    btn.addEventListener("click", () => {
      if (state.hiddenSeries.has(sKey)) state.hiddenSeries.delete(sKey);
      else if (state.hiddenSeries.size + 1 < allSeries.length) state.hiddenSeries.add(sKey);
      else state.hiddenSeries.clear();
      renderTrendChart(records, dates);
    });
    legendBar.appendChild(btn);
  });

  for (const key of state.hiddenSeries) if (!seriesTotals.has(key)) state.hiddenSeries.delete(key);
  const visibleSeries = allSeries.filter((k) => !state.hiddenSeries.has(k));
  const dayTotals = keys.map((d) => {
    const dm = byDaySeries.get(d);
    let tot = 0;
    for (const s of visibleSeries) tot += dm.get(s) || 0;
    return tot;
  });
  const maxDay = Math.max(...dayTotals, 1e-6);
  const meanDay = dayTotals.reduce((a, b) => a + b, 0) / Math.max(keys.length, 1);

  const yAxis = document.getElementById("chart-yaxis");
  yAxis.replaceChildren();
  for (const frac of [1, 2 / 3, 1 / 3, 0]) {
    const sp = document.createElement("span");
    sp.textContent = frac === 0 ? "0" : fmtMetric(maxDay * frac);
    yAxis.appendChild(sp);
  }

  const meanLine = document.getElementById("chart-mean-line");
  if (meanDay > 0) {
    meanLine.hidden = false;
    meanLine.style.insetBlockEnd = `${Math.min(98, Math.max(2, (meanDay / maxDay) * 100))}%`;
    document.getElementById("chart-mean-label").textContent = dict.meanLabel(fmtMetric(meanDay));
  } else {
    meanLine.hidden = true;
  }

  const barsArea = document.getElementById("chart-bars");
  barsArea.replaceChildren();
  const tooltip = document.getElementById("chart-tooltip");
  const mobileDetail = document.getElementById("mobile-day-detail");
  const isTouch = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;

  keys.forEach((d, i) => {
    const dm = byDaySeries.get(d);
    const tot = dayTotals[i];
    const col = document.createElement("div");
    col.className = "day-col";
    col.dataset.date = d;
    col.dataset.selected = String(state.selectedDate === d);
    col.tabIndex = 0;
    col.setAttribute("role", "button");
    col.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); col.click(); }
    };
    col.setAttribute("aria-label", `${d} ${fmtMetric(tot)}`);

    const stack = document.createElement("div");
    stack.className = "bar-stack";
    stack.style.blockSize = tot > 0 ? `${Math.max(1.8, (tot / maxDay) * 100)}%` : "0%";
    visibleSeries.forEach((sKey) => {
      const v = dm.get(sKey) || 0;
      if (v <= 0) return;
      const seg = document.createElement("div");
      seg.className = "bar-seg";
      seg.style.blockSize = `${(v / tot) * 100}%`;
      seg.style.background = getSeriesColor(state.groupBy, sKey);
      stack.appendChild(seg);
    });
    col.appendChild(stack);
    col.addEventListener("mouseenter", (e) => { if (!isTouch) { buildDayBreakdownContent(tooltip, d, dm, tot, visibleSeries); tooltip.hidden = false; positionTooltip(tooltip, e.currentTarget); } });
    col.addEventListener("focus", (e) => { if (!isTouch) { buildDayBreakdownContent(tooltip, d, dm, tot, visibleSeries); tooltip.hidden = false; positionTooltip(tooltip, e.currentTarget); } });
    col.addEventListener("mouseleave", () => { tooltip.hidden = true; });
    col.addEventListener("blur", () => { tooltip.hidden = true; });
    col.addEventListener("click", () => {
      if (live) {
        tooltip.hidden = true;
        const active = currentBounds();
        const bucket = buckets?.[i];
        const bounds = bucket ? { start: Math.max(active.start, bucket.start_ts), end: Math.min(active.end, bucket.end_ts) } : dayBounds(d);
        drillToCalls({ ...bounds, label: localStamp(bounds.start) + " ~ " + localStamp(bounds.end).slice(11) });
        return;
      }
      if (state.selectedDate === d) { state.selectedDate = null; mobileDetail.hidden = true; }
      else { state.selectedDate = d; buildDayBreakdownContent(mobileDetail, d, dm, tot, visibleSeries); mobileDetail.hidden = false; }
      for (const c of barsArea.children) c.dataset.selected = String(c.dataset.date === state.selectedDate);
    });
    barsArea.appendChild(col);
  });

  updateChartClock();
  if (state.selectedDate && byDaySeries.has(state.selectedDate)) {
    const idx = keys.indexOf(state.selectedDate);
    buildDayBreakdownContent(mobileDetail, state.selectedDate, byDaySeries.get(state.selectedDate), dayTotals[idx] || 0, visibleSeries);
    mobileDetail.hidden = false;
  } else {
    mobileDetail.hidden = true;
  }

  const xAxis = document.getElementById("chart-xaxis");
  xAxis.replaceChildren();
  const targetTicks = window.innerWidth < 520 ? (buckets ? 3 : 5) : 7;
  const step = Math.max(1, Math.ceil((keys.length - 1) / Math.max(1, targetTicks - 1)));
  keys.forEach((d, idx) => {
    if (idx === 0 || idx === keys.length - 1 || (idx % step === 0 && keys.length - 1 - idx >= Math.ceil(step * 0.6))) {
      const sp = document.createElement("span");
      sp.textContent = buckets?.[idx].label || fmtShortDate(d);
      xAxis.appendChild(sp);
    }
  });
}

function renderDistribution(records) {
  const dict = t();
  const sum = summarize(records);
  document.getElementById("dist-total-hint").textContent = dict.distHint(fmtTok(sum.totalTokens), fmtUsd(sum.costTotal));
  document.getElementById("dist-save-badge").textContent = dict.distSaveBadge(fmtUsd(sum.costSaved));
  const reasRatio = sum.output > 0 ? sum.reasoning / sum.output : 0;
  document.getElementById("dist-thinking-badge").textContent = dict.distThinkBadge(fmtPct(reasRatio), sum.costReasoning > 0 ? fmtUsd(sum.costReasoning) : "");
  document.getElementById("donut-pct").textContent = fmtPct(sum.cacheHitRate);

  const parts = [
    { label: dict.distParts.cr, tok: sum.cacheRead, cost: sum.costCacheRead, color: "#3b82f6" },
    { label: dict.distParts.un, tok: sum.uncached, cost: sum.costUncached, color: "#10b981" },
    { label: dict.distParts.cw, tok: sum.cacheWrite, cost: sum.costCacheWrite, color: "#f59e0b" },
    {
      label: dict.distParts.out, tok: sum.output, cost: sum.costOutput, color: "#8b5cf6",
      subnote: sum.reasoning > 0 ? dict.distReasNote(fmtTok(sum.reasoning), fmtUsd(sum.costReasoning)) : "",
    },
  ];

  const donut = document.getElementById("dist-donut");
  donut.replaceChildren();
  const r = 52, circ = 2 * Math.PI * r, totTok = Math.max(sum.totalTokens, 1);
  let offset = 0;

  const bgCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  bgCircle.setAttribute("cx", "70"); bgCircle.setAttribute("cy", "70"); bgCircle.setAttribute("r", String(r));
  bgCircle.setAttribute("fill", "none"); bgCircle.setAttribute("stroke", "currentColor");
  bgCircle.setAttribute("stroke-opacity", "0.09"); bgCircle.setAttribute("stroke-width", "16");
  donut.appendChild(bgCircle);

  for (const p of parts) {
    if (p.tok <= 0) continue;
    const len = (p.tok / totTok) * circ;
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("cx", "70"); c.setAttribute("cy", "70"); c.setAttribute("r", String(r));
    c.setAttribute("fill", "none"); c.setAttribute("stroke", p.color); c.setAttribute("stroke-width", "16");
    c.setAttribute("stroke-dasharray", `${len} ${circ}`); c.setAttribute("stroke-dashoffset", String(-offset));
    donut.appendChild(c);
    offset += len;
  }

  const cardsWrap = document.getElementById("dist-cards");
  cardsWrap.replaceChildren();
  const totCost = Math.max(sum.costTotal, 1e-9);
  for (const p of parts) {
    const card = document.createElement("div"); card.className = "dist-subcard";
    const head = document.createElement("div"); head.className = "dist-subhead";
    const lbl = document.createElement("span"); lbl.className = "tt-name";
    const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = p.color;
    lbl.append(dot, document.createTextNode(p.label));
    const pctSpan = document.createElement("span"); pctSpan.textContent = fmtPct(p.tok / totTok);
    head.append(lbl, pctSpan);

    const val = document.createElement("div"); val.className = "dist-subval"; val.textContent = fmtTok(p.tok);
    const costRow = document.createElement("div"); costRow.className = "dist-subcost";
    const c1 = document.createElement("span"); c1.textContent = fmtUsd(p.cost);
    const c2 = document.createElement("span"); c2.textContent = dict.costShare(fmtPct(p.cost / totCost));
    costRow.append(c1, c2);

    const barBg = document.createElement("div"); barBg.className = "rank-bar-bg";
    const barFill = document.createElement("div"); barFill.className = "rank-bar-fill";
    barFill.style.inlineSize = `${(p.tok / totTok) * 100}%`; barFill.style.background = p.color;
    barBg.appendChild(barFill);

    card.append(head, val, costRow);
    if (p.subnote) {
      const sn = document.createElement("div"); sn.className = "dist-subnote"; sn.textContent = p.subnote;
      card.appendChild(sn);
    }
    card.appendChild(barBg);
    cardsWrap.appendChild(card);
  }
}

function aggregateRank(records, keyFn, subObjFn) {
  const map = new Map();
  for (const r of records) {
    const k = keyFn(r);
    if (!map.has(k)) {
      map.set(k, {
        key: k, tokens: 0, cost: 0, cacheRead: 0, totalInput: 0, output: 0,
        reasoning: 0, costReasoning: 0, calls: 0, priced: true,
        subs: new Map(), efforts: new Map(), rawEfforts: new Set(), services: new Map(),
      });
    }
    const item = map.get(k);
    item.tokens += r.total_tokens; item.cost += r.cost_total; item.cacheRead += r.cache_read;
    item.totalInput += r.total_input; item.output += r.output; item.reasoning += r.reasoning || 0;
    item.costReasoning += r.cost_reasoning || 0; item.calls += r.calls;
    if (r.priced === false) item.priced = false;
    const tier = r.service_tier || "standard";
    const service = item.services.get(tier) || { calls: 0, tokens: 0, cost: 0 };
    service.calls += r.calls;
    service.tokens += r.total_tokens;
    service.cost += r.cost_total;
    item.services.set(tier, service);

    const ef = r.effort || "unset";
    if (r.effort_raw) item.rawEfforts.add(r.effort_raw);
    if (!item.efforts.has(ef)) item.efforts.set(ef, { tier: ef, tokens: 0, cost: 0, calls: 0, output: 0, reasoning: 0, raws: new Set() });
    const eb = item.efforts.get(ef);
    eb.tokens += r.total_tokens; eb.cost += r.cost_total; eb.calls += r.calls;
    eb.output += r.output; eb.reasoning += r.reasoning || 0;
    if (r.effort_raw) eb.raws.add(r.effort_raw);

    const subMeta = subObjFn(r);
    if (!item.subs.has(subMeta.id)) item.subs.set(subMeta.id, { ...subMeta, tokens: 0, cost: 0, calls: 0 });
    const sub = item.subs.get(subMeta.id);
    sub.tokens += r.total_tokens; sub.cost += r.cost_total; sub.calls += r.calls;
  }
  const sortField = state.metric === "cost" ? "cost" : "tokens";
  return [...map.values()].sort((a, b) => b[sortField] - a[sortField]);
}

function renderRankList(containerId, items, colorFn, iconFn, labelFn, badgeFn) {
  const dict = t();
  const wrap = document.getElementById(containerId);
  wrap.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("div"); empty.className = "empty-state"; empty.textContent = dict.noFilteredData;
    wrap.appendChild(empty);
    return;
  }

  const grandMetric = items.reduce((a, b) => a + (state.metric === "cost" ? b.cost : b.tokens), 0) || 1;
  const topMetric = Math.max(...items.map(item => state.metric === "cost" ? item.cost : item.tokens)) || 1;

  items.forEach((item, idx) => {
    const mVal = state.metric === "cost" ? item.cost : item.tokens;
    const share = mVal / grandMetric;
    const barW = (mVal / topMetric) * 100;
    const cacheRate = item.totalInput > 0 ? item.cacheRead / item.totalInput : 0;
    const color = colorFn(item.key, idx);
    const ico = iconFn ? iconFn(item.key) : null;

    const box = document.createElement("div"); box.className = "rank-item";
    const expandId = `${containerId}:${item.key}`;
    const isOpen = state.expandedKeys.has(expandId);

    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "rank-item-btn"; btn.setAttribute("aria-expanded", String(isOpen));

    const top = document.createElement("div"); top.className = "rank-top";
    const left = document.createElement("div"); left.className = "rank-left";
    if (containerId === "rank-list-effort") {
      const badge = document.createElement("span"); badge.className = "ico-badge";
      badge.appendChild(makeEffortSignal(item.key, true)); left.appendChild(badge);
    } else if (ico) {
      const badge = document.createElement("span"); badge.className = "ico-badge";
      badge.appendChild(makeIcon(ico, "", "ico")); left.appendChild(badge);
    } else {
      const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = color; left.appendChild(dot);
    }

    const name = document.createElement("span"); name.className = "rank-name"; name.textContent = labelFn(item.key);
    left.appendChild(name);
    if (containerId === "rank-list-model") left.appendChild(makeTierBadge(item.key));

    for (const tier of TIERS) {
      if (tier !== "standard" && item.services.has(tier)) left.append(serviceBadge(tier));
    }
    const cacheBadge = document.createElement("span"); cacheBadge.className = "rank-badge";
    cacheBadge.textContent = dict.cachePct(Math.round(cacheRate * 100));
    left.appendChild(cacheBadge);

    if (item.reasoning > 0 && item.output > 0 && (containerId === "rank-list-model" || containerId === "rank-list-effort")) {
      const rb = document.createElement("span"); rb.className = "rank-badge";
      rb.textContent = dict.thinkPct(Math.round((item.reasoning / item.output) * 100));
      left.appendChild(rb);
    }
    if (containerId === "rank-list-model" && !item.priced) {
      const ub = document.createElement("span"); ub.className = "rank-badge rank-badge-warn";
      ub.textContent = dict.unpricedBadge;
      left.appendChild(ub);
    }
    if (badgeFn) {
      const extra = badgeFn(item);
      if (extra) {
        const eb = document.createElement("span"); eb.className = "rank-badge"; eb.textContent = extra;
        left.appendChild(eb);
      }
    }

    const right = document.createElement("div"); right.className = "rank-right";
    const costEl = document.createElement("span"); costEl.className = "rank-cost"; costEl.textContent = fmtUsd(item.cost);
    const tokEl = document.createElement("span"); tokEl.className = "rank-tok"; tokEl.textContent = fmtTok(item.tokens);
    const pctEl = document.createElement("span"); pctEl.className = "rank-pct"; pctEl.textContent = `${Math.round(share * 100)}%`;
    right.append(costEl, tokEl, pctEl, makeChevron());
    top.append(left, right);

    const barBg = document.createElement("div"); barBg.className = "rank-bar-bg";
    const barFill = document.createElement("div"); barFill.className = "rank-bar-fill";
    barFill.style.inlineSize = `${barW}%`; barFill.style.background = color;
    barBg.appendChild(barFill);

    btn.append(top, barBg);
    box.appendChild(btn);

    const detailWrap = document.createElement("div");
    detailWrap.className = "rank-detail-wrap"; detailWrap.dataset.open = String(isOpen);
    const detailInner = document.createElement("div"); detailInner.className = "rank-detail-inner";

    if (containerId === "rank-list-model" && item.efforts && item.efforts.size > 0) {
      const efSec = document.createElement("div"); efSec.className = "rank-detail-section";
      const efTitle = document.createElement("div"); efTitle.className = "rank-detail-title"; efTitle.textContent = dict.effortCompareTitle;
      const efGrid = document.createElement("div"); efGrid.className = "effort-compare-grid";

      for (const tierKey of EFFORT_ORDER.filter((tk) => item.efforts.has(tk))) {
        const eb = item.efforts.get(tierKey);
        const card = document.createElement("div"); card.className = "effort-chip-card";
        const head = document.createElement("div"); head.className = "effort-chip-head";
        const nm = document.createElement("span"); nm.className = "effort-chip-name";
        nm.append(makeEffortSignal(eb.tier), document.createTextNode(dict.effortShort[eb.tier]));
        head.appendChild(nm);

        const rawList = dedupRawEfforts(eb.raws);
        if (rawList.length) {
          const rTag = document.createElement("span"); rTag.className = "effort-raw-tag";
          rTag.textContent = rawList.slice(0, 2).join(" / ");
          head.appendChild(rTag);
        }

        const nums = document.createElement("div"); nums.className = "effort-chip-nums";
        const n1 = document.createElement("span"); n1.textContent = `${fmtTok(eb.tokens)} · ${fmtUsd(eb.cost)}`;
        const n2 = document.createElement("span"); n2.className = "muted"; n2.textContent = dict.callsFmt(eb.calls);
        nums.append(n1, n2);

        const metaRow = document.createElement("div"); metaRow.className = "effort-chip-meta";
        const avgTok = eb.calls > 0 ? eb.tokens / eb.calls : 0;
        const avgCost = eb.calls > 0 ? eb.cost / eb.calls : 0;
        const m1 = document.createElement("span"); m1.textContent = dict.avgPerCall(fmtTok(avgTok), fmtUsd(avgCost));
        const m2 = document.createElement("span"); m2.style.whiteSpace = "nowrap";
        const rPct = eb.output > 0 ? Math.round((eb.reasoning / eb.output) * 100) : 0;
        m2.textContent = eb.reasoning > 0 ? dict.thinkPct(rPct) : dict.noReasoning;
        metaRow.append(m1, m2);

        card.append(head, nums, metaRow);
        efGrid.appendChild(card);
      }
      efSec.append(efTitle, efGrid);
      detailInner.appendChild(efSec);
    }

    const tiers = node("div", "rank-detail-section");
    tiers.append(node("strong", "rank-detail-title", dict.groupService));
    for (const tier of TIERS) {
      const totals = item.services.get(tier);
      if (!totals) continue;
      const row = node("div", "rank-subrow");
      row.append(serviceBadge(tier), `${dict.callsFmt(totals.calls)} · ${tokenCount(totals.tokens)} · ${fmtUsd(totals.cost)}`);
      tiers.append(row);
    }
    detailInner.append(tiers);
    const subSec = document.createElement("div"); subSec.className = "rank-detail-section";
    if (containerId === "rank-list-model") {
      const subTitle = document.createElement("div"); subTitle.className = "rank-detail-title"; subTitle.textContent = dict.hostToolDist;
      subSec.appendChild(subTitle);
    }
    const detail = document.createElement("div"); detail.className = "rank-detail";
    for (const sv of [...item.subs.values()].sort((a, b) => b.tokens - a.tokens)) {
      const sr = document.createElement("div"); sr.className = "rank-subrow";
      const sLeft = document.createElement("span"); sLeft.className = "rank-sub-left";
      for (const sIco of sv.icons || []) if (sIco) sLeft.appendChild(makeIcon(sIco, "", "ico ico-sm"));
      sLeft.appendChild(document.createTextNode(sv.label));
      const sRight = document.createElement("span"); sRight.className = "rank-sub-right";
      sRight.textContent = `${fmtTok(sv.tokens)} · ${fmtUsd(sv.cost)} (${dict.callsFmt(sv.calls)})`;
      sr.append(sLeft, sRight);
      detail.appendChild(sr);
    }
    subSec.appendChild(detail);
    detailInner.appendChild(subSec);
    detailWrap.appendChild(detailInner);
    box.appendChild(detailWrap);

    btn.addEventListener("click", () => {
      if (state.expandedKeys.has(expandId)) state.expandedKeys.delete(expandId);
      else state.expandedKeys.add(expandId);
      const openNow = state.expandedKeys.has(expandId);
      btn.setAttribute("aria-expanded", String(openNow));
      detailWrap.dataset.open = String(openNow);
    });

    wrap.appendChild(box);
  });
}

function renderDayTable(records, dates) {
  const dict = t();
  const tbody = document.getElementById("day-table-body");
  tbody.replaceChildren();
  if (!records.length) {
    const row = node("tr");
    const empty = node("td", "empty-state", dict.noFilteredData);
    empty.colSpan = 9;
    row.append(empty);
    tbody.append(row);
    return;
  }
  const byDay = new Map();
  for (const r of records) {
    if (!byDay.has(r.date)) byDay.set(r.date, { calls: 0, total: 0, cr: 0, uncached: 0, cw: 0, out: 0, tin: 0, cost: 0 });
    const d = byDay.get(r.date);
    d.calls += r.calls; d.total += r.total_tokens; d.cr += r.cache_read; d.uncached += r.input_uncached;
    d.cw += r.cache_write; d.out += r.output; d.tin += r.total_input; d.cost += r.cost_total;
  }
  for (const date of [...dates].reverse()) {
    const d = byDay.get(date);
    if (!d) continue;
    const tr = document.createElement("tr");
    const th = document.createElement("th"); th.scope = "row"; th.textContent = date;
    tr.appendChild(th);
    for (const [label, text] of [
      [dict.colCalls, d.calls.toLocaleString()],
      [dict.colTotal, fmtTok(d.total)],
      [dict.colCacheRead, fmtTok(d.cr)],
      [dict.colUncached, fmtTok(d.uncached)],
      [dict.colCacheWrite, fmtTok(d.cw)],
      [dict.colOutput, fmtTok(d.out)],
      [dict.colCacheHit, fmtPct(d.tin > 0 ? d.cr / d.tin : 0)],
      [dict.colCost, fmtUsd(d.cost)],
    ]) {
      const td = document.createElement("td"); td.dataset.label = label; td.textContent = text;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
}

function renderPricingTable() {
  const dict = t();
  const tbody = document.getElementById("pricing-table-body");
  tbody.replaceChildren();
  const unpricedSet = new Set((state.raw?.records || []).filter((r) => r.priced === false).map((r) => r.model));
  const banner = document.getElementById("unpriced-banner");
  if (unpricedSet.size > 0) {
    banner.hidden = false;
    banner.textContent = dict.unpricedNotice([...unpricedSet].sort().map(id => getSeriesLabel("model", id)));
  } else {
    banner.hidden = true;
  }

  const models = state.raw?.pricing?.models || {};
  const defaults = state.raw?.pricing?.service_tiers || { standard: 1 };
  $("price-defaults").replaceChildren(...TIERS.filter(k => defaults[k]).map(k => serviceBadge(k, defaults[k])));
  for (const [id, p] of Object.entries(models)) {
    const tr = document.createElement("tr");
    const th = document.createElement("th"); th.scope = "row";
    const mWrap = document.createElement("span"); mWrap.className = "cell-with-icon";
    const mIco = getModelIcon(id);
    if (mIco) mWrap.appendChild(makeIcon(mIco, "", "ico"));
    mWrap.appendChild(document.createTextNode(getSeriesLabel("model", id)));
    mWrap.appendChild(makeTierBadge(id));
    th.appendChild(mWrap);
    tr.appendChild(th);

    const provTd = document.createElement("td"); provTd.dataset.label = dict.colProvider;
    const pWrap = document.createElement("span"); pWrap.className = "cell-with-icon";
    if (PROVIDER_ICONS[p.provider]) pWrap.appendChild(makeIcon(PROVIDER_ICONS[p.provider], "", "ico ico-sm"));
    pWrap.appendChild(document.createTextNode(p.provider));
    provTd.appendChild(pWrap);
    tr.appendChild(provTd);

    const cwText = p.cache_write_5m !== p.cache_write_1h
      ? `$${p.cache_write_5m} (${dict.cache5}) / $${p.cache_write_1h} (${dict.cache60})`
      : (p.cache_write_5m === p.input ? dict.sameAsInput : `$${p.cache_write_5m}`);

    for (const [label, text] of [
      [dict.colInputPrice, `$${p.input.toFixed(2)}`],
      [dict.colCacheReadPrice, `$${p.cache_read}`],
      [dict.colCacheWritePrice, cwText],
      [dict.colOutputPrice, `$${p.output.toFixed(2)}`],
    ]) {
      const td = document.createElement("td"); td.dataset.label = label; td.textContent = text;
      tr.appendChild(td);
    }

    const tiers = { ...(p.strict_tiers ? {} : defaults), ...p.tier_multipliers, standard: 1 };
    const serviceTd = node("td");
    serviceTd.dataset.label = dict.supported;
    const tierList = node("div", "service-list");
    for (const tier of TIERS) if (tiers[tier]) tierList.append(serviceBadge(tier, tiers[tier]));
    serviceTd.append(tierList);
    tr.append(serviceTd);
    const noteTd = document.createElement("td"); noteTd.dataset.label = dict.colNotes;
    const note = state.lang === "zh" ? p.note_zh : p.note;
    if (note) noteTd.append(note + " ");
    else {
      if (p.note?.includes("≤200K")) noteTd.append(dict.contextLimit + " · ");
      if (p.input > 0) noteTd.append(dict.priceRatio + " " + fmtPct(p.cache_read / p.input) + " ");
    }
    if (/^https?:\/\//i.test(p.source_url)) {
      const a = document.createElement("a"); a.className = "table-link"; a.href = p.source_url;
      a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = dict.officialSrc;
      noteTd.appendChild(a);
    }
    tr.appendChild(noteTd);
    tbody.appendChild(tr);
  }
}

/* Tasks and calls share the same global filters and privacy switch. */
const logs = {
  tasks: { sort: "cost_desc", q: "" },
  calls: { sort: "ts_desc", q: "" },
  masked: false, drill: null, key: "", request: null, page: null,
};

function invalidateLog(clearDrill = true) {
  logs.request?.abort();
  clearTimeout(logs.tasks.timer);
  clearTimeout(logs.calls.timer);
  logs.key = "";
  logs.page = null;
  if (clearDrill) logs.drill = null;
}

function drillToCalls(drill) {
  logs.drill = drill;
  logs.calls.q = "";
  logs.calls.sort = "ts_desc";
  invalidateLog(false);
  selectRankTab("calls");
  $("tab-calls").focus({ preventScroll: true });
  document.querySelector(".rank-card").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

function eventTitle(value) {
  return logs.masked ? t().privateTitle : value || t().untitled;
}

function eventCard(item, task, index) {
  const dict = t();
  const card = node("details", "event-card");
  const summary = node("summary");
  const body = node("div", "event-main");
  const meta = node("div", "event-meta");
  const title = node("strong", "event-title", eventTitle(task ? item.title : item.session_title));
  const cwd = task ? item.cwd : item.session_cwd;
  if (TOOL_ICONS[item.tool]) meta.append(makeIcon(TOOL_ICONS[item.tool], "", "ico ico-sm"));
  meta.append(item.tool, makeIcon(getMachineIcon(item.machine), "", "ico ico-sm"), item.machine_label || item.machine);
  meta.append(node("time", "", task ? localStamp(item.last_ts) : item.time_str));
  if (cwd && !logs.masked) {
    const parts = cwd.split(/[\\/]/).filter(Boolean);
    meta.append(node("span", "event-cwd", (parts.length > 2 ? "…/" : "") + parts.slice(-2).join("/")));
  }
  const tags = node("div", "service-list");
  for (const model of task ? item.models : [item.model]) {
    tags.append(node("span", "model-chip", getSeriesLabel("model", model)));
  }
  if (task) {
    const known = item.service_tiers || [item.has_fast && "fast", item.has_ultrafast && "ultrafast",
      state.filters.tier].filter(k => TIERS.includes(k));
    for (const tier of TIERS) if (known.includes(tier)) tags.append(serviceBadge(tier));
    tags.append(node("span", "agent-count", `${dict.agentCount(item.subagent_count)} · ${dict.agentShare} ${fmtPct(item.subagent_share)}`));
  } else {
    tags.append(serviceBadge(item.service_tier, item.tier_multiplier), makeEffortSignal(item.effort), dict.effortShort[item.effort] || dict.effortShort.unset);
  }
  body.append(meta, title, tags);
  const stats = node("div", "event-figures");
  stats.append(node("span", "", dict.callsFmt(item.calls)), node("span", "", tokenCount(item.total_tokens)), node("strong", "", fmtUsd(item.cost_total)));
  summary.append(body, stats, makeChevron());
  card.append(summary);
  function fill() {
    const details = node("div", "event-details");
    if (task) {
      let n = 0;
      for (const child of item.children) {
        const entry = node("div", "agent-row");
        const share = item.cost_total ? child.cost / item.cost_total : 0;
        const kind = child.is_root ? dict.root : `${dict.agent} ${++n}`;
        const bar = node("div", "rank-bar-bg");
        const fill = node("div", "rank-bar-fill");
        fill.style.width = Math.min(100, share * 100) + "%";
        bar.append(fill);
        entry.append(node("strong", "", !logs.masked && child.title ? kind + " · " + child.title : kind),
          node("span", "", `${dict.callsFmt(child.calls)} · ${tokenCount(child.tokens)} · ${fmtUsd(child.cost)} (${fmtPct(share)})`), bar);
        details.append(entry);
      }
      const button = node("button", "pill-btn primary-action", dict.viewCalls);
      button.onclick = () => drillToCalls({ root_sid: item.root_sid, machine: item.machine, title: item.title });
      details.append(button);
    } else {
      const breakdown = node("dl", "call-breakdown");
      const values = [
        [dict.input, item.total_input], [dict.colUncached, item.input_uncached],
        [dict.colCacheRead, item.cache_read], [dict.colCacheWrite, item.cache_write],
        [dict.colOutput, item.output], [dict.reasoning, item.reasoning],
        [dict.base, fmtUsd(item.cost_base)], [item.cost_tier_extra < 0 ? dict.discount : dict.premium, signedUSD(item.cost_tier_extra)],
        [dict.colCost, fmtUsd(item.cost_total)],
      ];
      for (const [key, value] of values) {
        const pair = node("div");
        pair.append(node("dt", "", key), node("dd", "", value.toLocaleString()));
        breakdown.append(pair);
      }
      details.append(breakdown);
    }
    card.append(details);
  }
  const expanded = logs.page.open;
  card.ontoggle = () => {
    if (card.open && card.children.length === 1) fill();
    if (card.open) expanded.add(index);
    else expanded.delete(index);
  };
  if (expanded.has(index)) { fill(); card.open = true; }
  return card;
}

function tokenCount(n) { return fmtTok(n) + " " + t().tokenUnit; }

function drawEvents(panel, task, appendFrom = 0) {
  const dict = t();
  const page = logs.page;
  const list = panel.querySelector(".event-list");
  const totals = panel.querySelector(".event-totals");
  const more = panel.querySelector(".load-more");
  more.hidden = !page?.has_more;
  more.disabled = false;
  more.textContent = dict.loadMore;
  if (!page) {
    totals.textContent = dict.loading;
    list.replaceChildren(...Array.from({ length: 3 }, () => node("div", "skeleton")));
    return;
  }
  const parts = [task ? page.total_tasks.toLocaleString() + " " + dict.taskCount : page.total_rows.toLocaleString() + " " + dict.rowCount,
    dict.callsFmt(page.total_calls), tokenCount(page.total_tokens), fmtUsd(page.total_cost)];
  if (task) parts.push(dict.agentShare + " " + fmtUsd(page.subagent_cost));
  if (page.total_tier_extra) parts.push(dict.tierNet + " " + signedUSD(page.total_tier_extra));
  totals.replaceChildren(...parts.map(v => node("span", "", v)));
  if (!appendFrom) list.replaceChildren();
  if (!page.items.length) list.append(node("div", "empty-state", dict.noFilteredData));
  for (let i = appendFrom; i < page.items.length; i++) list.append(eventCard(page.items[i], task, i));
}

function renderEventView(view) {
  const panel = $("panel-" + view);
  const task = view === "tasks";
  const dict = t();
  $("rank-sub").textContent = canQuery() ? (task ? dict.tasksHint : dict.callsHint) : "";
  if (!canQuery() || state.range?.source === "daily_fallback") {
    panel.replaceChildren(node("div", "empty-state", dict.dailyOnly));
    return;
  }
  const config = logs[view];
  const drill = task ? null : logs.drill;
  if (!panel.querySelector(".event-toolbar")) panel.replaceChildren($("event-view").content.cloneNode(true));
  const search = panel.querySelector("input");
  search.placeholder = dict.search;
  search.setAttribute("aria-label", dict.search);
  if (search.value !== config.q) search.value = config.q;
  search.type = logs.masked ? "password" : "search";
  search.oninput = () => {
    config.q = search.value;
    clearTimeout(config.timer);
    config.timer = setTimeout(() => { if (state.rankView === view) renderEventView(view); }, 260);
  };
  function select(selector, options, value, label, change) {
    const menu = panel.querySelector(selector);
    menu.setAttribute("aria-label", label);
    menu.replaceChildren(...options.map(k => new Option(k === "all" ? dict.tierAll : dict[k], k)));
    menu.value = value;
    menu.onchange = () => change(menu.value);
  }
  select(".event-sort", ["cost_desc", "tokens_desc", "ts_desc"], config.sort, dict.sort, sort => {
    config.sort = sort;
    renderEventView(view);
  });
  select(".event-tier", ["all", "accelerated", ...TIERS], state.filters.tier, dict.tier, tier => {
    state.filters.tier = tier;
    resetSeries();
    timePanel.loadBins();
    renderAll();
  });
  const mask = panel.querySelector(".privacy-toggle");
  mask.textContent = logs.masked ? dict.masked : dict.mask;
  mask.title = dict.maskHint;
  mask.setAttribute("aria-pressed", String(logs.masked));
  mask.onclick = () => {
    logs.masked = !logs.masked;
    try { localStorage.setItem("tokenglass-masked", String(logs.masked)); } catch {}
    renderEventView(view);
  };
  const chip = panel.querySelector(".drill-chip");
  chip.hidden = !drill;
  if (!drill) chip.textContent = "";
  if (drill) {
    chip.textContent = (drill.root_sid ? `${dict.taskTree} · ${eventTitle(drill.title)}` : `${dict.slice} · ${drill.label}`) + " ×";
    chip.title = dict.clearDrill;
    chip.onclick = () => { logs.drill = null; renderEventView(view); };
  }
  const params = { ...currentBounds(), ...queryFilters(), sort: config.sort, limit: 30 };
  if (drill?.root_sid) Object.assign(params, { machine: drill.machine, root_sid: drill.root_sid });
  else if (drill) Object.assign(params, { start: drill.start, end: drill.end });
  const query = config.q.trim();
  if (query) {
    const match = Object.entries(state.raw.pricing.models).find(([, p]) => p.display?.toLowerCase() === query.toLowerCase());
    params.q = match ? match[0] : query;
  }
  const key = JSON.stringify([view, params]);
  const more = panel.querySelector(".load-more");
  async function fetchPage(cursor) {
    logs.request?.abort();
    logs.request = new AbortController();
    const signal = logs.request.signal;
    more.disabled = true;
    more.textContent = t().loading;
    panel.setAttribute("aria-busy", "true");
    try {
      const result = await readAPI(view, cursor ? { ...params, cursor } : params, signal);
      if (signal.aborted) return;
      const prev = cursor ? logs.page.items : [];
      logs.page = { ...result, items: prev.concat(result.items), open: logs.page?.open || new Set() };
      drawEvents(panel, task, prev.length);
    } catch (error) {
      if (signal.aborted) return;
      logs.key = "";
      if (!cursor) panel.querySelector(".event-list").replaceChildren();
      panel.querySelector(".event-totals").textContent = t().failed;
      more.hidden = false;
      more.disabled = false;
      more.textContent = t().retry;
    } finally {
      if (!signal.aborted) panel.setAttribute("aria-busy", "false");
    }
  }
  more.onclick = () => fetchPage(logs.page?.next_cursor);
  const changed = logs.key !== key;
  if (changed) { invalidateLog(false); logs.key = key; }
  drawEvents(panel, task);
  if (changed) fetchPage();
}

function renderRankSection() {
  if (!state.raw) return;
  if (state.rankView === "tasks" || state.rankView === "calls") {
    $("rank-heading").textContent = t().rankHeads[state.rankView];
    renderEventView(state.rankView);
    return;
  }
  const dict = t();
  const records = getFilteredRecords();
  const dates = getActiveDates();
  document.getElementById("rank-heading").textContent = dict.rankHeads[state.rankView];

  if (state.rankView === "model") {
    const items = aggregateRank(records, (r) => r.model, (r) => ({
      id: `${r.machine}|${r.tool}`,
      label: `${getSeriesLabel("machine", r.machine)} · ${r.tool}`,
      icons: [getMachineIcon(r.machine), TOOL_ICONS[r.tool]],
    }));
    document.getElementById("rank-sub").textContent = dict.rankSubs.model(items.length);
    renderRankList("rank-list-model", items, (k) => getModelColor(k), (k) => getModelIcon(k), (k) => getSeriesLabel("model", k), (it) => dict.callsFmt(it.calls));
  } else if (state.rankView === "tool") {
    const items = aggregateRank(records, (r) => r.tool, (r) => ({
      id: `${r.machine}|${r.account}`,
      label: `${getSeriesLabel("machine", r.machine)} · ${r.account === "default" ? dict.defaultAccount : r.account}`,
      icons: [getMachineIcon(r.machine)],
    }));
    document.getElementById("rank-sub").textContent = dict.rankSubs.tool(items.length);
    renderRankList("rank-list-tool", items, (k) => getSeriesColor("tool", k), (k) => TOOL_ICONS[k] || null, (k) => getSeriesLabel("tool", k), (it) => dict.profilesFmt(it.subs.size));
  } else if (state.rankView === "machine") {
    const items = aggregateRank(records, (r) => r.machine, (r) => ({
      id: `${r.tool}|${r.family}`,
      label: `${getSeriesLabel("tool", r.tool)} · ${getSeriesLabel("family", r.family)}`,
      icons: [TOOL_ICONS[r.tool], FAMILY_ICONS[r.family]],
    }));
    document.getElementById("rank-sub").textContent = dict.rankSubs.machine(items.length);
    renderRankList("rank-list-machine", items, (k) => getSeriesColor("machine", k), (k) => getMachineIcon(k), (k) => getSeriesLabel("machine", k), (it) => dict.callsFmt(it.calls));
  } else if (state.rankView === "effort") {
    const rawItems = aggregateRank(records, (r) => r.effort || "unset", (r) => ({
      id: `${r.model}|${r.tool}`,
      label: `${getSeriesLabel("model", r.model)} · ${r.tool}`,
      icons: [getModelIcon(r.model), TOOL_ICONS[r.tool]],
    }));
    const items = rawItems.sort((a, b) => EFFORT_ORDER.indexOf(a.key) - EFFORT_ORDER.indexOf(b.key));
    document.getElementById("rank-sub").textContent = dict.rankSubs.effort;
    renderRankList("rank-list-effort", items, (k) => getSeriesColor("effort", k), null, (k) => getSeriesLabel("effort", k), (it) => {
      const avgCost = it.calls > 0 ? it.cost / it.calls : 0;
      const raws = dedupRawEfforts(it.rawEfforts);
      const rawNote = raws.length ? `${dict.rawPrefix}${raws.slice(0, 3).join("/")} · ` : "";
      return `${rawNote}${dict.avgCostCall(fmtUsd(avgCost))}`;
    });
  } else if (state.rankView === "day") {
    document.getElementById("rank-sub").textContent = dict.rankSubs.day(dates.length);
    renderDayTable(records, dates);
  } else if (state.rankView === "pricing") {
    document.getElementById("rank-sub").textContent = dict.rankSubs.pricing(Object.keys(state.raw?.pricing?.models || {}).length);
    renderPricingTable();
  }
}

function renderAll() {
  if (!state.raw) return;
  const dates = getActiveDates();
  const records = getFilteredRecords();
  renderWindow();
  renderHeaderMeta(dates);
  renderFilterBars();
  renderKPIs(records, dates);
  renderHeatmap();
  renderTrendChart(records, dates);
  renderDistribution(records);
  renderRankSection();
}

/* =====================================================================
   Poster Studio Controller
   ===================================================================== */
const posterOpts = {
  layout: "story",
  theme: "dark",
  preset: CONFIG.defaultPreset || "obsidian-cyan",
  showCost: true,
  backdrop: "ribbon", // "ribbon" | "grid" | "custom"
  customArtImg: null,
  handle: CONFIG.posterHandle || "tokenglass.dev",
};

function buildPosterData() {
  const dict = t();
  const dates = getActiveDates();
  const records = getFilteredRecords();
  const sum = summarize(records);

  const sparkline = sparkValues(records, dates, r => r.total_tokens);

  const allDates = state.raw?.dates || dates;
  const hmRecords = getFilteredRecords(allDates);
  const hmDayMap = new Map();
  for (const r of hmRecords) hmDayMap.set(r.date, (hmDayMap.get(r.date) || 0) + r.total_tokens);

  let activeDays = 0, peakVal = 0, peakDate = "";
  const nonZero = [];
  for (const d of allDates) {
    const v = hmDayMap.get(d) || 0;
    if (v > 0) {
      activeDays++; nonZero.push(v);
      if (v > peakVal) { peakVal = v; peakDate = d; }
    }
  }
  nonZero.sort((a, b) => a - b);
  const q = (p) => nonZero.length ? nonZero[Math.min(nonZero.length - 1, Math.floor(nonZero.length * p))] : 0;
  const t1 = q(0.25), t2 = q(0.55), t3 = q(0.82);
  const lvl = (v) => (!v || v <= 0) ? 0 : (v <= t1 ? 1 : (v <= t2 ? 2 : (v <= t3 ? 3 : 4)));

  const parseUtc = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const firstDow = allDates.length ? (parseUtc(allDates[0]).getUTCDay() + 6) % 7 : 0;
  const hmWeeks = Math.ceil((firstDow + allDates.length) / 7);
  const hmMonthLabels = [];
  let lastM = -1;
  for (let w = 0; w < hmWeeks; w++) {
    const ci = w * 7 - firstDow;
    const sample = allDates[Math.max(0, Math.min(allDates.length - 1, ci >= 0 ? ci : 0))];
    const mn = Number(sample.split("-")[1]);
    if (w === 0 || mn !== lastM) {
      hmMonthLabels.push({ week: w, text: dict.months[mn - 1] });
      lastM = mn;
    }
  }
  const hmCells = allDates.map((d, idx) => ({
    week: Math.floor((firstDow + idx) / 7),
    dow: (firstDow + idx) % 7,
    level: lvl(hmDayMap.get(d) || 0),
  }));

  const modelMap = new Map();
  for (const r of records) {
    if (!modelMap.has(r.model)) modelMap.set(r.model, { model: r.model, family: r.family, tokens: 0, cost: 0 });
    const m = modelMap.get(r.model);
    m.tokens += r.total_tokens; m.cost += r.cost_total;
  }
  const grandTok = Math.max(sum.totalTokens, 1);
  const topModels = [...modelMap.values()]
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 5)
    .map((m) => {
      const tier = getModelTier(m.model);
      return {
        display: getSeriesLabel("model", m.model),
        family: m.family,
        tier,
        tierLabel: dict.tierLabels[tier] || dict.tierLabels[2],
        tokensFmt: fmtTok(m.tokens),
        costFmt: fmtUsd(m.cost),
        share: m.tokens / grandTok,
      };
    });

  const efMap = new Map();
  for (const r of records) {
    const ef = r.effort || "unset";
    efMap.set(ef, (efMap.get(ef) || 0) + r.total_tokens);
  }
  const effortShares = EFFORT_ORDER.filter((k) => efMap.has(k)).map((k) => ({
    key: k, label: dict.effortShort[k], share: (efMap.get(k) || 0) / grandTok,
  }));

  const scopeParts = [];
  if (state.filters.machine !== "all") scopeParts.push(getSeriesLabel("machine", state.filters.machine));
  if (state.filters.tool !== "all") scopeParts.push(getSeriesLabel("tool", state.filters.tool));
  if (state.filters.family !== "all") scopeParts.push(getSeriesLabel("family", state.filters.family));
  if (state.filters.effort !== "all") scopeParts.push(dict.effortShort[state.filters.effort]);
  if (state.filters.tier !== "all") scopeParts.push(dict[state.filters.tier]);
  const scopeLabel = scopeParts.length ? scopeParts.join(" · ") : dict.scopeAll;

  const machines = (state.raw?.machines || []).map((m) => m.label || m.id);
  const reasRatio = sum.output > 0 ? sum.reasoning / sum.output : 0;
  const activePct = allDates.length ? ((activeDays / allDates.length) * 100).toFixed(1) + "%" : "0%";
  const genShort = (state.raw?.generated_at || new Date().toISOString()).replace("T", " ").slice(0, 16);
  const { start, end } = currentBounds();
  const dateRange = dates.length ? (state.range ? localStamp(start) + " ~ " + localStamp(end) : dates[0] + " ~ " + dates.at(-1)) : "";
  const shortRange = state.range ? localStamp(start).slice(11) + " ~ " + localStamp(end).slice(11) : dateRange.slice(5).replace(/~ \d{4}-/, "~ ");
  return {
    dateRange, shortRange, windowTitle: timeLabel(), windowValue: state.quick || !state.range ? timeLabel(true) :
      (dates.length === 1 ? dates[0] : timeLabel(true)),
    lang: state.lang,
    scopeLabel,
    machines,
    totalTokensFmt: fmtTok(sum.totalTokens),
    sessionsFmt: sum.sessions.toLocaleString(),
    callsFmt: sum.calls.toLocaleString(),
    sparkline,
    cacheRateFmt: fmtPct(sum.cacheHitRate),
    cacheReadFmt: fmtTok(sum.cacheRead),
    costSavedFmt: fmtUsd(sum.costSaved),
    costTotalFmt: fmtUsd(sum.costTotal),
    dailyAvgFmt: dict.perDay(fmtTok(sum.totalTokens / Math.max(dates.length, 1))),
    thinkingPctFmt: fmtPct(reasRatio),
    activeDays,
    hmTotalDays: allDates.length,
    activePctFmt: activePct,
    peakFmt: peakDate ? `${fmtTok(peakVal)} (${peakDate.slice(5)})` : "…",
    hmTheme: ["Claude", "GPT", "Gemini"].includes(state.filters.family) ? state.filters.family : "default",
    hmWeeks,
    hmMonthLabels,
    hmCells,
    topModels,
    effortShares,
    generatedShort: genShort,
  };
}

async function redrawPoster() {
  if (!state.raw) return;
  const canvas = document.getElementById("poster-canvas");
  await renderSharePoster(canvas, buildPosterData(), {
    ...posterOpts,
    brandName: CONFIG.brandName,
    lang: state.lang,
  });
}

function syncPosterButtons() {
  for (const b of document.querySelectorAll("[data-poster-layout]")) b.setAttribute("aria-pressed", String(b.dataset.posterLayout === posterOpts.layout));
  for (const b of document.querySelectorAll("[data-poster-theme]")) b.setAttribute("aria-pressed", String(b.dataset.posterTheme === posterOpts.theme));
  for (const b of document.querySelectorAll("[data-poster-cost]")) b.setAttribute("aria-pressed", String((b.dataset.posterCost === "show") === posterOpts.showCost));
  for (const b of document.querySelectorAll("[data-poster-preset]")) b.setAttribute("aria-pressed", String(b.dataset.posterPreset === posterOpts.preset));
  for (const b of document.querySelectorAll("[data-poster-backdrop]")) b.setAttribute("aria-pressed", String(b.dataset.posterBackdrop === posterOpts.backdrop));
  const upBtn = document.getElementById("btn-poster-upload-bg");
  if (upBtn) upBtn.setAttribute("aria-pressed", String(posterOpts.backdrop === "custom"));
}

function openPosterDialog() {
  if (!state.raw) return;
  posterOpts.theme = resolveCurrentTheme();
  posterOpts.preset = state.preset;
  const handleInput = document.getElementById("input-poster-handle");
  if (handleInput && !handleInput.value) handleInput.value = posterOpts.handle;
  syncPosterButtons();
  const dlg = document.getElementById("poster-dialog");
  if (!dlg.open) dlg.showModal();
  redrawPoster();
}

function bindPosterControls() {
  const dlg = document.getElementById("poster-dialog");
  document.getElementById("btn-poster-close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  for (const b of document.querySelectorAll("[data-poster-layout]")) {
    b.addEventListener("click", () => { posterOpts.layout = b.dataset.posterLayout; syncPosterButtons(); redrawPoster(); });
  }
  for (const b of document.querySelectorAll("[data-poster-theme]")) {
    b.addEventListener("click", () => { posterOpts.theme = b.dataset.posterTheme; syncPosterButtons(); redrawPoster(); });
  }
  for (const b of document.querySelectorAll("[data-poster-cost]")) {
    b.addEventListener("click", () => { posterOpts.showCost = b.dataset.posterCost === "show"; syncPosterButtons(); redrawPoster(); });
  }
  for (const b of document.querySelectorAll("[data-poster-preset]")) {
    b.addEventListener("click", () => { posterOpts.preset = b.dataset.posterPreset; syncPosterButtons(); redrawPoster(); });
  }
  for (const b of document.querySelectorAll("[data-poster-backdrop]")) {
    b.addEventListener("click", () => { posterOpts.backdrop = b.dataset.posterBackdrop; syncPosterButtons(); redrawPoster(); });
  }

  const fileInput = document.getElementById("input-poster-bg");
  document.getElementById("btn-poster-upload-bg").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => URL.revokeObjectURL(url);
    img.onload = () => {
      URL.revokeObjectURL(url);
      posterOpts.customArtImg = img;
      posterOpts.backdrop = "custom";
      syncPosterButtons();
      redrawPoster();
    };
    img.src = url;
  });

  const handleInput = document.getElementById("input-poster-handle");
  try {
    const savedHandle = localStorage.getItem("tokenglass-handle");
    if (savedHandle) posterOpts.handle = savedHandle;
  } catch (e) {}
  handleInput.value = posterOpts.handle;
  handleInput.addEventListener("input", () => {
    posterOpts.handle = handleInput.value.trim() || CONFIG.posterHandle || "tokenglass.dev";
    try { localStorage.setItem("tokenglass-handle", posterOpts.handle); } catch (e) {}
    redrawPoster();
  });

  document.getElementById("btn-poster-download").addEventListener("click", () => {
    const canvas = document.getElementById("poster-canvas");
    const today = (state.raw?.dates || []).slice(-1)[0] || "poster";
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tokenglass-${today}-${posterOpts.layout}-${posterOpts.theme}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  });

  const copyBtn = document.getElementById("btn-poster-copy");
  copyBtn.addEventListener("click", async () => {
    const canvas = document.getElementById("poster-canvas");
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob || !navigator.clipboard || !window.ClipboardItem) {
        throw new Error(t().copyFail);
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      copyBtn.textContent = t().copied;
      setTimeout(() => { copyBtn.textContent = t().copyPng; }, 1800);
    } catch (err) {
      alert(t().copyFail);
    }
  });
}

function bindGlobalControls() {
  document.getElementById("btn-theme-toggle")?.addEventListener("click", () => {
    applyScheme(resolveCurrentTheme() === "dark" ? "light" : "dark");
  });
  applyScheme(state.scheme);

  document.getElementById("btn-preset-cycle")?.addEventListener("click", () => {
    const nextIdx = (PRESET_ORDER.indexOf(state.preset) + 1) % PRESET_ORDER.length;
    applyPreset(PRESET_ORDER[nextIdx]);
  });

  document.getElementById("btn-lang-toggle")?.addEventListener("click", () => {
    applyLanguage(state.lang === "zh" ? "en" : "zh");
    renderAll();
    if (document.getElementById("poster-dialog")?.open) redrawPoster();
  });

  for (const btn of document.querySelectorAll("[data-metric]")) {
    btn.addEventListener("click", () => {
      state.metric = btn.dataset.metric;
      for (const b of document.querySelectorAll("[data-metric]")) b.setAttribute("aria-pressed", String(b === btn));
      renderAll();
    });
  }

  for (const btn of document.querySelectorAll("[data-days]")) {
    btn.onclick = () => dailyWindow(Number(btn.dataset.days));
  }
  for (const btn of document.querySelectorAll("[data-quick-range]")) {
    btn.onclick = () => applyWindow(quickWindow(btn.dataset.quickRange), btn.dataset.quickRange);
  }

  for (const btn of document.querySelectorAll("[data-groupby]")) {
    btn.addEventListener("click", () => {
      state.groupBy = btn.dataset.groupby;
      state.hiddenSeries.clear();
      for (const b of document.querySelectorAll("[data-groupby]")) b.setAttribute("aria-pressed", String(b === btn));
      renderTrendChart(getFilteredRecords(), getActiveDates());
    });
  }

  document.getElementById("btn-reset-filters").addEventListener("click", () => {
    state.filters = { machine: "all", tool: "all", family: "all", effort: "all", tier: "all" };
    resetSeries();
    invalidateLog();
    timePanel.loadBins();
    renderAll();
  });

  document.getElementById("btn-share-poster").addEventListener("click", openPosterDialog);
  bindPosterControls();

  const refreshBtn = document.getElementById("btn-refresh");
  refreshBtn.addEventListener("click", async () => {
    if (state.staticMode) return;
    const dot = document.getElementById("refresh-dot");
    const lbl = document.getElementById("refresh-label");
    refreshBtn.disabled = true;
    dot.classList.add("loading");
    lbl.textContent = t().refreshing;
    try {
      await readAPI("refresh", null, undefined, "POST");
      await loadUsage();
    } catch (err) {
      message("failed");
    } finally {
      refreshBtn.disabled = false;
      dot.classList.remove("loading");
      lbl.textContent = t().refresh;
    }
  });

  setInterval(() => {
    if (document.hidden) return;
    updateChartClock();
    timePanel.updateClock();
  }, 30000);

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.raw) renderTrendChart(getFilteredRecords(), getActiveDates());
    }, 150);
  });
}

async function loadUsage() {
  const first = !state.raw;
  if (state.staticMode) {
    $("btn-refresh").disabled = true;
    $("refresh-label").textContent = t().staticSnapshot;
    const resp = await fetch("./data/usage.json");
    if (!resp.ok) throw new Error(String(resp.status));
    state.raw = await resp.json();
  } else {
    state.raw = await readAPI("usage");
  }
  invalidateLog();
  if (state.staticMode) $("load-progress").hidden = true;
  if (!canQuery()) {
    rangeRequest?.abort();
    $("btn-share-poster").disabled = false;
    timePanel.close();
    state.range = state.quick = null;
  }
  renderAll();
  document.body.classList.add("ready");
  if (canQuery()) {
    const params = new URLSearchParams(location.search);
    const from = params.get("from"), to = params.get("to");
    if (!first && state.quick) await applyWindow(quickWindow(state.quick), state.quick);
    else if (from !== null || to !== null) {
      const bounds = { start: Number(from), end: Number(to) };
      if (/^\d+$/.test(from) && /^\d+$/.test(to) && validWindow(bounds)) {
        const quick = params.get("window");
        const span = bounds.end - bounds.start + 1;
        const matches = (quick === "3h" && span === 10800) || (quick === "24h" && span === 86400) ||
          (quick === "today" && bounds.start === quickWindow("today").start && bounds.end === quickWindow("today").end);
        await applyWindow(bounds, matches ? quick : null);
      } else message("invalidTime");
    }
  }
  requestAnimationFrame(() => LiquidGlass.refreshAll());
}

const timePanel = createTimePanel({ t, read: readAPI, canQuery, getBounds: currentBounds,
  apply: applyWindow, message, getFilters: queryFilters, metric: () => state.metric });
initModernWebFeatures();
bindGlobalControls();
LiquidGlass.init();
loadUsage().catch(() => {
  $("load-progress").hidden = true;
  document.body.classList.add("ready");
  message("failed");
  const subtitle = $("meta-subtitle");
  if (subtitle) { subtitle.dataset.i18n = "failed"; subtitle.textContent = t().failed; }
});
