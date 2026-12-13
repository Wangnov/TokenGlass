// Calendar boundaries are local midnights. Both API endpoints are inclusive.
export const nowSec = () => Math.floor(Date.now() / 1000);
const pad = (n) => String(n).padStart(2, "0");
export function localStamp(ts) {
  const d = new Date(ts * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
export function dayBounds(first, last = first) {
  const next = new Date(last + "T00:00:00");
  next.setDate(next.getDate() + 1);
  return { start: Date.parse(first + "T00:00:00") / 1000, end: next.getTime() / 1000 - 1 };
}
export function validWindow({ start, end }) {
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start > 0 &&
    end >= start && end <= 253402300799 && end - start <= 3660 * 86400;
}
export function quickWindow(preset) {
  const end = nowSec();
  if (preset === "today") return dayBounds(localStamp(end).slice(0, 10));
  return { start: end - (preset === "3h" ? 3 : 24) * 3600 + 1, end };
}
export function rangeURL(bounds, preset) {
  const url = new URL(location.href);
  for (const key of ["from", "to", "window"]) url.searchParams.delete(key);
  if (bounds) {
    url.searchParams.set("from", bounds.start);
    url.searchParams.set("to", bounds.end);
    if (preset) url.searchParams.set("window", preset);
  }
  return url;
}

const el = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const datePart = (ts) => localStamp(ts).slice(0, 10);

export function markNow(area, fraction, label) {
  area.querySelector(".now-mask")?.remove();
  if (fraction == null || !(fraction >= 0 && fraction <= 1)) return;
  const mask = document.createElement("div");
  mask.className = "now-mask";
  mask.style.left = `${fraction * 100}%`;
  const tag = document.createElement("span");
  tag.dataset.i18n = "now";
  tag.textContent = label;
  if (fraction > 0.75) tag.style.right = "100%";
  mask.append(tag);
  area.append(mask);
}

export function createTimePanel({ t, read, canQuery, getBounds, apply, message, getFilters, metric }) {
  const shell = el("time-range-shell");
  const track = el("scrubber-track");
  const selection = el("scrubber-window");
  let open = false, draft, domain, zoom, bins = [], request, drag;
  const fraction = (ts) => (ts - domain.start) / (domain.end - domain.start);
  const buttons = [...shell.querySelectorAll("[data-zoom]")];

  function updateClock() {
    if (open) markNow(track, fraction(nowSec()), t().now);
  }

  function paint() {
    if (!open) return;
    selection.style.left = `${100 * fraction(draft.start)}%`;
    selection.style.right = `${100 * (1 - fraction(draft.end))}%`;
    for (const handle of selection.children) {
      const key = handle.dataset.bound;
      const ts = draft[key];
      handle.setAttribute("aria-valuemin", key === "start" ? domain.start : draft.start);
      handle.setAttribute("aria-valuemax", key === "end" ? domain.end : draft.end);
      handle.setAttribute("aria-valuenow", ts);
      handle.setAttribute("aria-valuetext", localStamp(ts));
      el("tp-" + key).querySelector("strong").textContent = localStamp(ts);
    }
    updateClock();
    buttons.forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.zoom) === zoom)));
    const ticks = [domain.start, domain.end].map(ts => {
      const span = document.createElement("span");
      span.textContent = localStamp(ts).slice(0, 16);
      return span;
    });
    el("scrubber-ticks").replaceChildren(...ticks);
  }

  function drawBins() {
    const field = metric();
    const max = Math.max(...bins.map(b => b[field]), 1e-8);
    el("scrubber-bars").replaceChildren(...bins.map(b => {
      const bar = document.createElement("i");
      bar.style.height = `${Math.max(2, Math.sqrt(b[field] / max) * 100)}%`;
      return bar;
    }));
  }

  async function loadBins() {
    request?.abort();
    if (!open || !canQuery()) return;
    request = new AbortController();
    const signal = request.signal;
    bins = [];
    drawBins();
    try {
      const data = await read("scrubber", { ...domain, bins: 120, ...getFilters() }, signal);
      if (signal.aborted) return;
      bins = data.bins;
      drawBins();
    } catch (error) {
      if (!signal.aborted) message("failed");
    }
  }

  function fit(scale) {
    const day = dayBounds(datePart(draft.end));
    zoom = scale || (draft.start >= day.start ? 1 : [2, 14, 180].find(n => draft.end - draft.start < n * 86400));
    if (zoom === 1) domain = { start: Math.max(1, day.start), end: day.end };
    else {
      const end = Math.max(draft.end, Math.min(nowSec(), day.end));
      const width = (zoom || 3660) * 86400;
      const right = Math.min(end, draft.end + Math.max(0, width - (draft.end - draft.start + 1)));
      domain = { start: Math.max(1, Math.min(draft.start, right - width + 1)), end: right };
      if (scale) domain.start = Math.max(1, right - width + 1);
      if (!zoom) domain.start = draft.start;
    }
    draft.start = Math.max(domain.start, draft.start);
    paint();
    loadBins();
  }

  function reset() {
    if (!open) return;
    draft = { ...getBounds() };
    fit();
  }
  function setOpen(value) {
    open = value && canQuery();
    shell.inert = !open;
    shell.dataset.open = String(open);
    el("btn-time-range").setAttribute("aria-expanded", String(open));
    if (open) reset();
    else request?.abort();
  }
  el("btn-time-range").onclick = () => setOpen(!open);
  el("btn-tp-close").onclick = () => {
    setOpen(false);
    el("btn-time-range").focus({ preventScroll: true });
  };
  buttons.forEach(b => b.onclick = () => fit(Number(b.dataset.zoom)));
  el("btn-tp-apply").onclick = () => apply({ ...draft });
  el("btn-end-now").onclick = () => setBound("end", nowSec());
  el("btn-copy-range-link").onclick = async () => {
    try {
      await navigator.clipboard.writeText(rangeURL(draft).href);
      message("copied");
    } catch { message("linkFail"); }
  };
  function setBound(key, ts) {
    const next = { ...draft, [key]: ts };
    if (next.start > next.end) {
      if (key === "start") next.end = dayBounds(datePart(ts)).end;
      else next.start = dayBounds(datePart(ts)).start;
    }
    if (!validWindow(next)) { message("invalidTime"); return; }
    draft = next;
    if (next.start < domain.start || next.end > domain.end) fit();
    else paint();
  }
  function moveBound(key, value) {
    draft[key] = key === "start" ? clamp(value, domain.start, draft.end) : clamp(value, draft.start, domain.end);
    paint();
  }
  selection.onkeydown = e => {
    const key = e.target.dataset.bound;
    const step = e.shiftKey ? 60 : 1;
    const values = { ArrowRight: draft[key] + step, ArrowUp: draft[key] + step,
      ArrowLeft: draft[key] - step, ArrowDown: draft[key] - step, Home: domain.start, End: domain.end };
    if (!Object.hasOwn(values, e.key)) return;
    e.preventDefault();
    moveBound(key, values[e.key]);
  };
  track.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    const box = track.getBoundingClientRect();
    const rate = (domain.end - domain.start) / box.width;
    let key = e.target.dataset.bound;
    if (!selection.contains(e.target)) {
      const ts = Math.round(domain.start + (e.clientX - box.left) * rate);
      key = ts < draft.start ? "start" : "end";
      moveBound(key, ts);
    }
    drag = { key, x: e.clientX, rate, ...draft };
    track.setPointerCapture(e.pointerId);
  };
  track.onpointermove = e => {
    if (!drag || !track.hasPointerCapture(e.pointerId)) return;
    const delta = Math.round((e.clientX - drag.x) * drag.rate);
    if (drag.key) moveBound(drag.key, drag[drag.key] + delta);
    else {
      const shift = clamp(delta, domain.start - drag.start, domain.end - drag.end);
      draft = { start: drag.start + shift, end: drag.end + shift };
      paint();
    }
  };
  track.onlostpointercapture = () => { drag = null; };

  const picker = createPicker(t, setBound);
  for (const key of ["start", "end"]) el("tp-" + key).onclick = () => picker(key, draft[key]);
  return { reset, loadBins, updateClock, close: () => setOpen(false), render() { selection.title = t().pan; if (open) { paint(); drawBins(); } } };
}

function createPicker(t, setBound) {
  const dialog = el("datetime-picker");
  const wheels = [];
  let key, month, chosen;
  const step = 34;
  // Padding on each end lets the first and last numbers snap to center.
  for (const count of [24, 60, 60]) {
    const wrap = document.createElement("div");
    const label = document.createElement("span");
    const wheel = document.createElement("div");
    wrap.append(label, wheel);
    el("time-wheels").append(wrap);
    wheel.className = "time-wheel";
    wheel.style.setProperty("--step", step + "px");
    for (let n = 0; n < count; n++) {
      const b = document.createElement("button");
      b.textContent = pad(n);
      b.onclick = () => { wheel.scrollTop = n * step; update(); };
      wheel.append(b);
    }
    const value = () => clamp(Math.round(wheel.scrollTop / step), 0, count - 1);
    function update() {
      const active = wheel.children[value()];
      if (active.tabIndex === 0 && active.hasAttribute("aria-pressed")) return;
      const previous = wheel.querySelector('[aria-pressed="true"]');
      if (previous) { previous.tabIndex = -1; previous.setAttribute("aria-pressed", "false"); }
      active.tabIndex = 0;
      active.setAttribute("aria-pressed", "true");
    }
    for (const b of wheel.children) b.tabIndex = -1;
    wheel.onscroll = update;
    wheel.onkeydown = e => {
      if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      wheel.scrollTop += (e.key === "ArrowDown" ? 1 : -1) * step;
      update();
      wheel.children[value()].focus({ preventScroll: true });
    };
    wheels.push({ wheel, label, value, update });
  }
  function calendar() {
    const year = month.getFullYear(), m = month.getMonth();
    el("picker-title").textContent = `${t()[key]} · ${year} / ${t().months[m]}`;
    const grid = el("picker-calendar");
    grid.replaceChildren();
    for (const name of t().weekdays) {
      const label = document.createElement("span");
      label.textContent = name;
      grid.append(label);
    }
    const size = new Date(year, m + 1, 0).getDate();
    for (let i = 1; i <= size; i++) {
      const date = `${year}-${pad(m + 1)}-${pad(i)}`;
      const b = document.createElement("button");
      b.textContent = i;
      b.setAttribute("aria-label", date);
      b.setAttribute("aria-pressed", String(date === chosen));
      if (i === 1) b.style.gridColumn = String((month.getDay() + 6) % 7 + 1);
      b.onclick = () => { chosen = date; calendar(); };
      grid.append(b);
    }
  }
  for (const [id, delta] of [["month-prev", -1], ["month-next", 1]]) {
    el(id).onclick = () => { month.setMonth(month.getMonth() + delta); calendar(); };
  }
  el("picker-cancel").onclick = () => dialog.close();
  el("picker-set").onclick = () => {
    const time = wheels.map(w => pad(w.value())).join(":");
    setBound(key, Date.parse(chosen + "T" + time) / 1000);
    dialog.close();
  };
  el("picker-edge").onclick = () => { setBound(key, dayBounds(chosen)[key]); dialog.close(); };
  return (bound, ts) => {
    key = bound;
    chosen = datePart(ts);
    month = new Date(chosen.slice(0, 7) + "-01T00:00:00");
    calendar();
    el("picker-edge").textContent = key === "start" ? t().dayStart : t().dayEnd;
    dialog.showModal();
    const parts = localStamp(ts).slice(11).split(":");
    wheels.forEach(({ wheel, label, update }, i) => {
      label.textContent = t()[["hour", "minute", "second"][i]];
      wheel.scrollTop = Number(parts[i]) * step;
      update();
    });
  };
}
