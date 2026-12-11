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
    trendTitle: (d, metric, g) => `${d}-Day ${metric === "cost" ? "Est. Cost (USD)" : "Token Usage"} Trend (${g})`,
    groupNames: { tool: "By Tool", machine: "By Host", family: "By Family", model: "By Model", effort: "By Effort" },
    meanLabel: (v) => `Avg ${v}`,
    distHint: (t, c) => `${t} total · ${c} est. API value`,
    distSaveBadge: (c) => `Cache saved ${c}`,
    distThinkBadge: (p, c) => `Reasoning ${p} of output${c ? ` · ~${c}` : ""}`,
    distParts: { cr: "Cache Read", un: "Uncached Input", cw: "Cache Write", out: "Output & Reasoning" },
    distReasNote: (t, c) => `Includes ${t} reasoning · ~${c}`,
    costShare: (p) => `Cost ${p}`,
    rankHeads: {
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
      day: (n) => `Latest ${n} days summary`,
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
    unpricedNotice: (list) => `Notice: ${list.length} model(s) not found in pricing.json (${list.join(", ")}). Their cost is reported as $0.00 — add them to pricing.json or run scripts/sync_pricing.py.`,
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
    pricingNote: "Unit: USD / 1M Tokens — Based on official Anthropic, OpenAI, Google Gemini & DeepSeek pricing schedules (excludes subscriptions or Batch 50% discounts).",
  },
  zh: {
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
    trendTitle: (d, metric, g) => `${d}天 ${metric === "cost" ? "估算费用 (USD)" : "Token 消耗"}趋势（${g}）`,
    groupNames: { tool: "按工具堆叠", machine: "按机器堆叠", family: "按模型家族堆叠", model: "按具体模型堆叠", effort: "按思考强度堆叠" },
    meanLabel: (v) => `均值 ${v}`,
    distHint: (t, c) => `${t} 总量 · ${c} 估算总费用`,
    distSaveBadge: (c) => `缓存累计节省 ${c}`,
    distThinkBadge: (p, c) => `思考占输出 ${p}${c ? ` · 思考约 ${c}` : ""}`,
    distParts: { cr: "缓存读取", un: "直传输入", cw: "缓存写入", out: "输出与思考" },
    distReasNote: (t, c) => `含思考 ${t} · 约 ${c}`,
    costShare: (p) => `费用 ${p}`,
    rankHeads: {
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
      day: (n) => `最近 ${n} 天汇总`,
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
    pricingNote: "单价单位：USD / 1M Tokens（依据 Anthropic、OpenAI、Google Gemini、DeepSeek 官方定价文档；不含订阅套餐抵扣或 Batch 5 折）。",
  },
};

const TOOL_COLORS = {
  "Claude Code": "var(--fam-claude)",
  "Codex": "var(--fam-gpt)",
  "Gemini CLI": "var(--fam-gemini)",
  "OpenCode": "var(--fam-other)",
  "Cursor": "light-dark(oklch(0.56 0.14 232), oklch(0.68 0.14 228))",
  "ccusage": "light-dark(oklch(0.62 0.14 78), oklch(0.74 0.14 80))",
};

const TOOL_ICONS = {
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
  staticMode: false,
  days: 30,
  metric: "tokens",
  groupBy: "tool",
  rankView: "model",
  scheme: "auto",
  preset: CONFIG.defaultPreset || "obsidian-cyan",
  lang: CONFIG.defaultLang || "en",
  filters: { machine: "all", tool: "all", family: "all", effort: "all" },
  hiddenSeries: new Set(),
  expandedKeys: new Set(),
  selectedDate: null,
  selectedHeatmapDate: null,
};

function t() {
  return I18N[state.lang] || I18N.en;
}

function getModelFamily(modelId) {
  const fam = state.raw?.pricing?.models?.[modelId]?.family;
  if (fam) return fam;
  const low = String(modelId || "").toLowerCase();
  if (low.includes("claude")) return "Claude";
  if (low.includes("gpt") || low.startsWith("o1") || low.startsWith("o3") || low.startsWith("o4") || low.includes("codex")) return "GPT";
  if (low.includes("gemini")) return "Gemini";
  return "Other";
}

function getModelTier(modelId) {
  const explicit = state.raw?.pricing?.models?.[modelId]?.tier;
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
  const inp = state.raw?.pricing?.models?.[modelId]?.input;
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
  if (groupBy === "model") return state.raw?.pricing?.models?.[key]?.display || key;
  if (groupBy === "effort") return t().effortLong[key] || key;
  return key;
}

function getActiveDates() {
  return (state.raw?.dates || []).slice(-state.days);
}

function getFilteredRecords(datesOverride = null) {
  const activeDates = new Set(datesOverride || getActiveDates());
  return (state.raw?.records || []).filter((r) => {
    if (!activeDates.has(r.date)) return false;
    if (state.filters.machine !== "all" && r.machine !== state.filters.machine) return false;
    if (state.filters.tool !== "all" && r.tool !== state.filters.tool) return false;
    if (state.filters.family !== "all" && r.family !== state.filters.family) return false;
    if (state.filters.effort !== "all" && (r.effort || "unset") !== state.filters.effort) return false;
    return true;
  });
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
    btn.title = cur === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  }
}

function applyPreset(preset) {
  state.preset = PRESET_ORDER.includes(preset) ? preset : "obsidian-cyan";
  document.documentElement.dataset.brandTheme = state.preset;
  try { localStorage.setItem("tokenglass-preset", state.preset); } catch (e) {}
  const btn = document.getElementById("btn-preset-cycle");
  if (btn) btn.title = `Theme: ${PRESET_NAMES[state.preset]} (click to cycle)`;
  posterOpts.preset = state.preset;
  syncPosterButtons();
}

function applyLanguage(lang) {
  state.lang = lang === "zh" ? "zh" : "en";
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  try { localStorage.setItem("tokenglass-lang", state.lang); } catch (e) {}

  const dict = t();
  const titleStr = typeof CONFIG.title === "object" ? (CONFIG.title[state.lang] || CONFIG.title.en) : CONFIG.title;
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
  state.rankView = view;
  const tablist = document.getElementById("rank-tablist");
  for (const tab of tablist.querySelectorAll('[role="tab"]')) {
    const active = tab.dataset.view === view;
    tab.setAttribute("aria-selected", String(active));
    tab.toggleAttribute("focusgroupstart", active);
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
    btn.addEventListener("click", () => {
      state.filters[filterKey] = item.id;
      state.hiddenSeries.clear();
      state.selectedDate = null;
      state.selectedHeatmapDate = null;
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
      chip.title = `Last sync: ${m.last_seen_at.replace("T", " ").slice(0, 16)}`;
    }
    chip.appendChild(dot);
    metaBar.appendChild(chip);
  }

  const genAt = state.raw?.generated_at ? state.raw.generated_at.replace("T", " ").slice(0, 16) : "";
  const timeInfo = document.createElement("span");
  timeInfo.className = "meta-text";
  timeInfo.textContent = dates.length ? t().updatedAt(dates[0], dates[dates.length - 1], genAt) : "";
  metaBar.appendChild(timeInfo);
  document.getElementById("meta-range-pill").textContent = t().rangePill(state.days);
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
      .map(([tool]) => ({ id: tool, label: tool, icon: TOOL_ICONS[tool] || null, color: TOOL_COLORS[tool] || "var(--accent-primary)" }))
  );

  const famSet = new Set(recs.map((r) => r.family));
  const famOrder = ["Claude", "GPT", "Gemini", "Other"].filter((f) => famSet.has(f));
  const families = [{ id: "all", label: dict.all }].concat(
    famOrder.map((f) => ({ id: f, label: f, icon: FAMILY_ICONS[f], color: FAMILY_COLORS[f] }))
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

  const hasActiveFilter =
    state.filters.machine !== "all" ||
    state.filters.tool !== "all" ||
    state.filters.family !== "all" ||
    state.filters.effort !== "all";
  document.getElementById("btn-reset-filters").hidden = !hasActiveFilter;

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
    costReasoning: 0, costTotal: 0, costSaved: 0,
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
    res.costSaved += r.cost_saved;
  }
  res.sessions = sids.size;
  res.cacheHitRate = res.totalInput > 0 ? res.cacheRead / res.totalInput : 0;
  return res;
}

function renderKPIs(records, dates) {
  const dict = t();
  const sum = summarize(records);
  const dailyMap = new Map(dates.map((d) => [d, 0]));
  const modelTotals = new Map();
  for (const r of records) {
    dailyMap.set(r.date, (dailyMap.get(r.date) || 0) + metricValue(r));
    modelTotals.set(r.model, (modelTotals.get(r.model) || 0) + metricValue(r));
  }

  document.getElementById("kpi-total-label").textContent = state.metric === "cost" ? dict.totalCostLbl : dict.totalTokensLbl;
  document.getElementById("kpi-total-val").textContent = state.metric === "cost" ? fmtUsd(sum.costTotal) : fmtTok(sum.totalTokens);
  document.getElementById("kpi-sessions-reqs").textContent = dict.sessReqs(sum.sessions, sum.calls);
  document.getElementById("kpi-total-cost-mini").textContent = state.metric === "cost" ? dict.volMini(fmtTok(sum.totalTokens)) : fmtUsd(sum.costTotal);

  const svg = document.getElementById("kpi-sparkline");
  svg.replaceChildren();
  const vals = dates.map((d) => dailyMap.get(d) || 0);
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
    topChip.textContent = "—";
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
    name.appendChild(document.createTextNode(toolName));
    const vSpan = document.createElement("span");
    vSpan.textContent = fmtMetric(val);
    row.append(name, vSpan);
    container.appendChild(row);
  }
}

function renderHeatmap() {
  const dict = t();
  const allDates = state.raw?.dates || [];
  if (!allDates.length) return;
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
  const winSum = summarize(getFilteredRecords(activeDates));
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
    { label: dict.hmStatWindow, val: dict.rangePill(state.days), sub: winSpan },
    { label: dict.hmStatActive(allDates.length), val: `${activeDays} / ${allDates.length}`, sub: dict.hmStatActiveRate(activePct) },
    { label: dict.hmStatReqs, val: dict.callsFmt(winSum.calls), sub: dict.hmStatSessions(winSum.sessions) },
    { label: dict.hmStatPeak, val: peakDate ? fmtMetric(peakVal) : "—", sub: peakDate || dict.noData },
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
  const mobileBox = document.getElementById("heatmap-day-detail");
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
    btn.dataset.selected = String(state.selectedHeatmapDate === date);
    btn.setAttribute("aria-label", `${date} ${dict.weekdays[dow]} ${fmtMetric(info?.metric || 0)}`);

    btn.addEventListener("mouseenter", () => { if (!isTouch) { buildHeatmapDayContent(tooltip, date, dow, info); tooltip.hidden = false; positionTooltip(tooltip, btn); } });
    btn.addEventListener("focus", () => { if (!isTouch) { buildHeatmapDayContent(tooltip, date, dow, info); tooltip.hidden = false; positionTooltip(tooltip, btn); } });
    btn.addEventListener("mouseleave", () => { tooltip.hidden = true; });
    btn.addEventListener("blur", () => { tooltip.hidden = true; });
    btn.addEventListener("click", () => {
      if (state.selectedHeatmapDate === date) { state.selectedHeatmapDate = null; mobileBox.hidden = true; }
      else { state.selectedHeatmapDate = date; buildHeatmapDayContent(mobileBox, date, dow, info); mobileBox.hidden = false; }
      for (const c of cellsEl.querySelectorAll(".hm-cell[data-date]")) c.dataset.selected = String(c.dataset.date === state.selectedHeatmapDate);
    });
    cellsEl.appendChild(btn);
  });

  wrap.append(monthsRow, wdCol, cellsEl);
  const scrollBox = document.getElementById("heatmap-scroll");
  requestAnimationFrame(() => { scrollBox.scrollLeft = scrollBox.scrollWidth; });

  if (state.selectedHeatmapDate && allDates.includes(state.selectedHeatmapDate)) {
    const idx = allDates.indexOf(state.selectedHeatmapDate);
    buildHeatmapDayContent(mobileBox, state.selectedHeatmapDate, (firstDow + idx) % 7, dayMap.get(state.selectedHeatmapDate));
    mobileBox.hidden = false;
  } else {
    mobileBox.hidden = true;
  }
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
    empty.textContent = t().noRecordsDay;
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

function renderTrendChart(records, dates) {
  const dict = t();
  document.getElementById("trend-title").textContent = dict.trendTitle(state.days, state.metric, dict.groupNames[state.groupBy]);

  const seriesTotals = new Map();
  const byDaySeries = new Map(dates.map((d) => [d, new Map()]));
  for (const r of records) {
    const key = state.groupBy === "effort" ? (r.effort || "unset") : (r[state.groupBy] || "unknown");
    const val = metricValue(r);
    seriesTotals.set(key, (seriesTotals.get(key) || 0) + val);
    const dm = byDaySeries.get(r.date);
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

  const visibleSeries = allSeries.filter((k) => !state.hiddenSeries.has(k));
  const dayTotals = dates.map((d) => {
    const dm = byDaySeries.get(d);
    let tot = 0;
    for (const s of visibleSeries) tot += dm.get(s) || 0;
    return tot;
  });
  const maxDay = Math.max(...dayTotals, 1e-6);
  const meanDay = dayTotals.reduce((a, b) => a + b, 0) / Math.max(dates.length, 1);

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

  dates.forEach((d, i) => {
    const dm = byDaySeries.get(d);
    const tot = dayTotals[i];
    const col = document.createElement("div");
    col.className = "day-col";
    col.dataset.date = d;
    col.dataset.selected = String(state.selectedDate === d);
    col.tabIndex = 0;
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
      if (state.selectedDate === d) { state.selectedDate = null; mobileDetail.hidden = true; }
      else { state.selectedDate = d; buildDayBreakdownContent(mobileDetail, d, dm, tot, visibleSeries); mobileDetail.hidden = false; }
      for (const c of barsArea.children) c.dataset.selected = String(c.dataset.date === state.selectedDate);
    });
    barsArea.appendChild(col);
  });

  if (state.selectedDate && byDaySeries.has(state.selectedDate)) {
    const idx = dates.indexOf(state.selectedDate);
    buildDayBreakdownContent(mobileDetail, state.selectedDate, byDaySeries.get(state.selectedDate), dayTotals[idx] || 0, visibleSeries);
    mobileDetail.hidden = false;
  } else {
    mobileDetail.hidden = true;
  }

  const xAxis = document.getElementById("chart-xaxis");
  xAxis.replaceChildren();
  const targetTicks = window.innerWidth < 520 ? 5 : 7;
  const step = Math.max(1, Math.floor((dates.length - 1) / Math.max(1, targetTicks - 1)));
  dates.forEach((d, idx) => {
    if (idx === 0 || idx === dates.length - 1 || (idx % step === 0 && dates.length - 1 - idx >= Math.ceil(step * 0.6))) {
      const sp = document.createElement("span");
      sp.textContent = fmtShortDate(d);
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
        subs: new Map(), efforts: new Map(), rawEfforts: new Set(),
      });
    }
    const item = map.get(k);
    item.tokens += r.total_tokens; item.cost += r.cost_total; item.cacheRead += r.cache_read;
    item.totalInput += r.total_input; item.output += r.output; item.reasoning += r.reasoning || 0;
    item.costReasoning += r.cost_reasoning || 0; item.calls += r.calls;
    if (r.priced === false) item.priced = false;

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
  const topMetric = (state.metric === "cost" ? items[0].cost : items[0].tokens) || 1;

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
    banner.textContent = dict.unpricedNotice([...unpricedSet].sort());
  } else {
    banner.hidden = true;
  }

  const models = state.raw?.pricing?.models || {};
  for (const [id, p] of Object.entries(models)) {
    const tr = document.createElement("tr");
    const th = document.createElement("th"); th.scope = "row";
    const mWrap = document.createElement("span"); mWrap.className = "cell-with-icon";
    const mIco = getModelIcon(id);
    if (mIco) mWrap.appendChild(makeIcon(mIco, "", "ico"));
    mWrap.appendChild(document.createTextNode(`${p.display} (${id})`));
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
      ? `$${p.cache_write_5m} (5m) / $${p.cache_write_1h} (1h)`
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

    const noteTd = document.createElement("td"); noteTd.dataset.label = dict.colNotes;
    noteTd.appendChild(document.createTextNode((p.note || "") + " "));
    if (p.source_url) {
      const a = document.createElement("a"); a.className = "table-link"; a.href = p.source_url;
      a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = dict.officialSrc;
      noteTd.appendChild(a);
    }
    tr.appendChild(noteTd);
    tbody.appendChild(tr);
  }
}

function renderRankSection() {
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
      label: `${getSeriesLabel("machine", r.machine)} · ${r.account}`,
      icons: [getMachineIcon(r.machine)],
    }));
    document.getElementById("rank-sub").textContent = dict.rankSubs.tool(items.length);
    renderRankList("rank-list-tool", items, (k) => getSeriesColor("tool", k), (k) => TOOL_ICONS[k] || null, (k) => k, (it) => dict.profilesFmt(it.subs.size));
  } else if (state.rankView === "machine") {
    const items = aggregateRank(records, (r) => r.machine, (r) => ({
      id: `${r.tool}|${r.family}`,
      label: `${r.tool} · ${r.family}`,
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

  const dailyMap = new Map(dates.map((d) => [d, 0]));
  for (const r of records) dailyMap.set(r.date, (dailyMap.get(r.date) || 0) + r.total_tokens);
  const sparkline = dates.map((d) => dailyMap.get(d) || 0);

  const allDates = state.raw?.dates || dates;
  const hmRecords = getFilteredRecords(allDates);
  const hmDayMap = new Map();
  for (const r of hmRecords) hmDayMap.set(r.date, (hmDayMap.get(r.date) || 0) + metricValue(r));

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
  if (state.filters.tool !== "all") scopeParts.push(state.filters.tool);
  if (state.filters.family !== "all") scopeParts.push(state.filters.family);
  if (state.filters.effort !== "all") scopeParts.push(dict.effortShort[state.filters.effort]);
  const scopeLabel = scopeParts.length ? scopeParts.join(" · ") : dict.scopeAll;

  const machines = (state.raw?.machines || []).map((m) => m.label || m.id);
  const reasRatio = sum.output > 0 ? sum.reasoning / sum.output : 0;
  const activePct = allDates.length ? ((activeDays / allDates.length) * 100).toFixed(1) + "%" : "0%";
  const genShort = (state.raw?.generated_at || new Date().toISOString()).replace("T", " ").slice(0, 16);
  const shortRange = dates.length ? `${dates[0].slice(5).replace("-", ".")} — ${dates[dates.length - 1].slice(5).replace("-", ".")}` : "";

  return {
    days: state.days,
    dateRange: dates.length ? `${dates[0]} ~ ${dates[dates.length - 1]}` : "",
    shortRange,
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
    peakFmt: peakDate ? `${fmtMetric(peakVal)} (${peakDate.slice(5)})` : "—",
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
    img.onload = () => {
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
        throw new Error("Clipboard image copy is unavailable in this browser — please use Download PNG.");
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      const prev = copyBtn.textContent;
      copyBtn.textContent = t().copied;
      setTimeout(() => { copyBtn.textContent = prev; }, 1800);
    } catch (err) {
      alert(err.message || "Copy failed — please download PNG.");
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
    btn.addEventListener("click", () => {
      state.days = Number(btn.dataset.days);
      state.selectedDate = null;
      for (const b of document.querySelectorAll("[data-days]")) b.setAttribute("aria-pressed", String(b === btn));
      renderAll();
    });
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
    state.filters = { machine: "all", tool: "all", family: "all", effort: "all" };
    state.hiddenSeries.clear();
    state.selectedDate = null;
    state.selectedHeatmapDate = null;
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
      const resp = await fetch("./api/refresh", { method: "POST" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      await loadUsage();
    } catch (err) {
      alert(`Sync failed: ${err.message}`);
    } finally {
      refreshBtn.disabled = false;
      dot.classList.remove("loading");
      lbl.textContent = t().refresh;
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.raw) renderTrendChart(getFilteredRecords(), getActiveDates());
    }, 150);
  });
}

async function loadUsage() {
  let resp = null;
  try {
    resp = await fetch("./api/usage");
    if (!resp.ok) resp = null;
  } catch (e) {
    resp = null;
  }

  if (!resp) {
    // Seamless static export fallback (GitHub Pages / Cloudflare Pages / Vercel)
    resp = await fetch("./data/usage.json");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.staticMode = true;
    const refreshBtn = document.getElementById("btn-refresh");
    if (refreshBtn) {
      refreshBtn.disabled = true;
      document.getElementById("refresh-label").textContent = t().staticSnapshot;
    }
  }

  state.raw = await resp.json();
  renderAll();
  requestAnimationFrame(() => LiquidGlass.refreshAll());
}

initModernWebFeatures();
bindGlobalControls();
LiquidGlass.init();
loadUsage().catch((err) => {
  document.getElementById("meta-subtitle").textContent = `Load error: ${err.message}`;
});
