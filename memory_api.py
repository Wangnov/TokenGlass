"""Read-only query engine shared by the local and synthetic dashboards."""

import datetime as dt
import heapq
import re
import time
from bisect import bisect_left, bisect_right
from collections import defaultdict
from urllib.parse import parse_qsl

from collectors.common import (
    COUNTERS, DIMENSIONS, LOCAL_TZ, SERVICE_TIERS, normalize_service_tier, price_record, round6, ts_to_date,
)


def parse_query(kind, raw, default_days=180):
    params = {}
    if re.search(r"%(?![0-9a-fA-F]{2})", raw) or ";" in raw:
        raise ValueError("invalid query")
    for key, value in parse_qsl(raw, keep_blank_values=True, max_num_fields=32, errors="strict"):
        key = {"start_ts": "start", "end_ts": "end", "cursor": "offset"}.get(key, key)
        if key in params or len(value.encode()) > 1024 or "\0" in value:
            raise ValueError("invalid query value")
        params[key] = value

    def number(key, default, low, high):
        value = params.get(key, str(default))
        if not re.fullmatch("[0-9]+", value) or not low <= int(value) <= high:
            raise ValueError(f"invalid {key}")
        return int(value)

    end = number("end", int(time.time()), 1, 253402300799)
    span = {"range": 1, "scrubber": 14}.get(kind, 30) * 86400
    start = number("start", max(1, end - span), 1, 253402300799)
    if not 0 <= end - start <= 3660 * 86400:
        raise ValueError("invalid time window")
    order = params.get("sort") or ("cost_desc" if kind == "tasks" else "ts_desc")
    if order not in ("ts_desc", "cost_desc", "tokens_desc"):
        raise ValueError("invalid sort")
    tier = params.get("tier", "").strip().lower()
    if tier not in (*SERVICE_TIERS, "", "all", "priority", "ultra-fast", "ultra_fast", "accelerated"):
        raise ValueError("invalid tier")
    if tier not in ("", "all", "accelerated"):
        tier = normalize_service_tier(tier)
    filters = {k: params[k].strip() for k in ("machine", "tool", "family", "model", "effort", "sid")
               if params.get(k, "").strip() not in ("", "all")}
    return dict(start=start, end=end, sort=order, filters=filters, tier=tier, q=params.get("q", "").strip().lower(),
                root=params.get("root_sid"), days=number("days", default_days, 1, 3660), bins=number("bins", 96, 1, 512),
                limit=number("limit", 50, 1, 200), offset=number("offset", 0, 0, 10000000))


def _page(q, items, total):
    first, size = q["offset"], q["limit"]
    more = first + size < total
    return dict(start_ts=q["start"], end_ts=q["end"], limit=size, offset=first, has_more=more,
                next_cursor=str(first + size) if more else "", items=items[first:first + size])


def _buckets(start, end, step):
    day = dt.datetime.fromtimestamp(start, LOCAL_TZ).replace(hour=0, minute=0, second=0, microsecond=0, fold=0)
    same = ts_to_date(start) == ts_to_date(end)
    result, seen = [], set()
    while int(day.timestamp()) <= end:
        first = int(day.timestamp())
        day += dt.timedelta(days=1)
        stop = int(day.timestamp())
        for ts in range(first, min(stop, end + 1), stop - first if step == 86400 else step):
            last = (stop if step == 86400 else min(stop, ts + step)) - 1
            if last < start:
                continue
            t = dt.datetime.fromtimestamp(ts, LOCAL_TZ)
            key = t.strftime("%Y-%m-%d")
            label = f"{t.month}/{t.day}"
            if step != 86400:
                key += t.strftime(" %H:%M")
                if key in seen:
                    key += t.strftime(" %z")
                seen.add(key)
                label = ("" if same else label + " ") + t.strftime("%H:%M")
            result.append(dict(key=key, label=label, full_label=key, start_ts=ts, end_ts=last))
    return result


def _match(search, *values):
    return not search or any(search in value.lower() for value in values if value)


class MemoryAPI:
    def __init__(self, doc):
        self.usage = {k: v for k, v in doc.items() if k not in ("events", "sessions")}
        self.pricing = doc["pricing"]
        if doc.get("schema_version", 1) == 1:
            self.usage["records"] = [price_record(dict(r), self.pricing) for r in doc["records"]]
        self.events = sorted(doc.get("events", []), key=lambda e: e["ts"])
        self.stamps = [e["ts"] for e in self.events]
        self.usage.update(schema_version=2, has_event_store=bool(self.events),
                          min_event_ts=self.stamps[0] if self.stamps else 0,
                          max_event_ts=self.stamps[-1] if self.stamps else 0)
        self.meta, self.children = {}, defaultdict(list)
        default_machine = doc["machines"][0]["id"] if doc["machines"] else "local"
        for row in doc.get("sessions", []):
            key = row.get("machine", default_machine), row["sid"]
            self.meta[key] = row
            if row.get("parent_sid"):
                self.children[key[0], row["parent_sid"]].append(key)

    def query(self, kind, raw=""):
        q = parse_query(kind, raw, self.usage.get("days", 180))
        if kind == "health":
            return dict(ok=True, mode="python-cli", machines=len(self.usage["machines"]),
                        records=len(self.usage["records"]), last_ingest=self.usage.get("generated_at", ""))
        if kind == "usage":
            if q["days"] == self.usage.get("days"):
                return self.usage
            dates = self.usage["dates"][-q["days"]:]
            allowed = set(dates)
            return dict(self.usage, days=len(dates), dates=dates,
                        records=[r for r in self.usage["records"] if r["date"] in allowed])
        rows = self._filter(q, kind)
        if kind == "tasks":
            return self._tasks(q, rows)
        if kind == "calls":
            return self._calls(q, rows)
        return self._timeline(q, rows, kind)

    def _filter(self, q, kind):
        descendants = set()
        if q["root"]:
            pending = [(m["id"], q["root"]) for m in self.usage["machines"]]
            while pending:
                key = pending.pop()
                if key not in descendants:
                    descendants.add(key)
                    pending.extend(self.children.get(key, []))
        tier = q["tier"]
        lo, hi = bisect_left(self.stamps, q["start"]), bisect_right(self.stamps, q["end"])
        for i in range(lo, hi):
            row = self.events[i]
            key = row["machine"], row["sid"]
            if descendants and key not in descendants:
                continue
            if any(row[k] != value for k, value in q["filters"].items()):
                continue
            if tier == "accelerated":
                if row["service_tier"] not in ("fast", "ultrafast"):
                    continue
            elif tier not in ("", "all", row["service_tier"]):
                continue
            meta = self.meta.get(key, {})
            if kind != "tasks" and not _match(q["q"], row["model"], row["tool"], row["sid"],
                                               meta.get("title"), meta.get("cwd")):
                continue
            yield row

    def _timeline(self, q, rows, kind):
        start, end = q["start"], q["end"]
        span = end - start + 1
        daily = (span >= 43200 and (not self.stamps or self.stamps[0] > end)
                 and not (q["filters"] or q["root"] or q["q"]) and q["tier"] in ("", "all"))
        result = dict(start_ts=start, end_ts=end, source="daily_fallback" if daily else "events")
        if daily:
            left, right = ts_to_date(start), ts_to_date(end)
            rows = [dict(r, bucket=r["date"]) for r in self.usage["records"] if left <= r["date"] <= right]
        if kind == "scrubber":
            count = min(q["bins"], span)
            bins = [dict(start_ts=start + i * span // count, end_ts=start + (i + 1) * span // count - 1,
                         tokens=0, cost=0.0) for i in range(count)]
            for row in rows:
                if daily:
                    day = dt.datetime.fromisoformat(row["date"]).replace(tzinfo=LOCAL_TZ)
                    ts = max(start, min(end, int(day.timestamp()) + 43200))
                else:
                    ts = row["ts"]
                    row = price_record(dict(row), self.pricing, rounded=False)
                b = bins[((ts - start + 1) * count - 1) // span]
                b["tokens"] += row["total_tokens"]
                b["cost"] += row["cost_total"]
            for b in bins:
                b["cost"] = round6(b["cost"])
            return dict(result, bins=bins)

        step = 86400 if daily else next((size for threshold, size in
            ((900, 60), (5400, 300), (21600, 900), (129600, 3600), (345600, 10800))
            if end - start <= threshold), 86400)
        unit = "minute" if step < 3600 else "hour" if step < 86400 else "day"
        buckets = _buckets(start, end, step)
        if not daily:
            edges = [b["end_ts"] for b in buckets]
            groups, ids = {}, {}
            for row in rows:
                bucket = buckets[bisect_left(edges, row["ts"])]["key"]
                key = (bucket, row["machine"], *(row[k] for k in DIMENSIONS))
                if key not in groups:
                    groups[key] = dict({k: row[k] for k in (*DIMENSIONS, "machine", "machine_label")},
                                       **dict.fromkeys(COUNTERS, 0), bucket=bucket, date=bucket[:10], sid_ids=set())
                g = groups[key]
                for k in COUNTERS:
                    g[k] += row[k]
                g["sid_ids"].add(ids.setdefault((row["machine"], row["sid"]), len(ids)))
            rows = [price_record(dict(g, sid_ids=sorted(g["sid_ids"])), self.pricing) for g in groups.values()]
        rows.sort(key=lambda r: (r["bucket"], -r["total_tokens"]))
        return dict(result, bucket_sec=step, bucket_unit=unit, buckets=buckets, records=rows)

    def _calls(self, q, rows):
        totals = dict(total_rows=0, total_calls=0, total_tokens=0, total_cost=0, total_tier_extra=0, accelerated_rows=0)

        def priced():
            for row in rows:
                e = price_record(dict(row), self.pricing, rounded=False)
                totals["total_rows"] += 1
                totals["total_calls"] += e["calls"]
                totals["total_tokens"] += e["total_tokens"]
                totals["total_cost"] += e["cost_total"]
                totals["total_tier_extra"] += e["cost_tier_extra"]
                totals["accelerated_rows"] += e["service_tier"] in ("fast", "ultrafast")
                yield e

        field = {"cost_desc": "cost_total", "tokens_desc": "total_tokens", "ts_desc": "ts"}[q["sort"]]
        best = heapq.nsmallest(q["offset"] + q["limit"], priced(),
                              key=lambda e: (-e[field], -e["ts"], e["machine"], e["sid"], *(e[k] for k in DIMENSIONS)))
        out = _page(q, best, totals["total_rows"])
        for e in out["items"]:
            for key in e:
                if key.startswith("cost_"):
                    e[key] = round6(e[key])
            m = self.meta.get((e["machine"], e["sid"]), {})
            t = dt.datetime.fromtimestamp(e["ts"], LOCAL_TZ)
            e.update(session_title=m.get("title", ""), session_cwd=m.get("cwd", ""), sid_ids=[],
                     date=t.date().isoformat(), time_str=t.strftime("%Y-%m-%d %H:%M:%S"),
                     cache_hit_rate=round6(e["cache_read"] / max(1, e["total_input"])))
        totals["total_cost"] = round6(totals["total_cost"])
        totals["total_tier_extra"] = round6(totals["total_tier_extra"])
        return dict(out, **totals)

    def _root(self, key, roots):
        path, seen = [], {}
        while key not in roots:
            if key in seen:
                key = min(path[seen[key]:])
                break
            seen[key] = len(path)
            path.append(key)
            parent = self.meta.get(key, {}).get("parent_sid")
            if not parent:
                break
            key = key[0], parent
        root = roots.get(key, key)
        roots.update(dict.fromkeys(path, root))
        return root

    def _tasks(self, q, rows):
        roots, tasks, children, matches = {}, {}, {}, set()
        for row in rows:
            e = price_record(dict(row), self.pricing, rounded=False)
            key = e["machine"], e["sid"]
            root = self._root(key, roots)
            if root not in tasks:
                m = self.meta.get(root, {})
                tasks[root] = dict(root_sid=root[1], machine=root[0], machine_label=e["machine_label"],
                                   title=m.get("title", ""), cwd=m.get("cwd", ""), tool=m.get("tool") or e["tool"],
                                   first_ts=e["ts"], last_ts=e["ts"], models=set(), service_tiers=set(), children=[],
                                   calls=0, total_tokens=0, cost_total=0, cost_base=0, cost_tier_extra=0,
                                   cost_saved=0, subagent_cost=0, subagent_calls=0, subagent_tokens=0,
                                   has_fast=False, has_ultrafast=False, inputs=0, reads=0)
            task = tasks[root]
            if _match(q["q"], e["model"], e["tool"]):
                matches.add(root)
            cur = key
            while cur not in children:
                m = self.meta.get(cur, {})
                parent = "" if cur == root else m.get("parent_sid", "")
                child = dict(sid=cur[1], parent_sid=parent, title=m.get("title", ""), tool=m.get("tool") or e["tool"],
                             is_root=cur == root, calls=0, tokens=0, cost=0)
                children[cur] = child
                task["children"].append(child)
                if _match(q["q"], cur[1], child["title"], child["tool"], m.get("cwd")):
                    matches.add(root)
                if not parent:
                    break
                cur = cur[0], parent
            task["last_ts"] = e["ts"]
            task["models"].add(e["model"])
            task["service_tiers"].add(e["service_tier"])
            task["inputs"] += e["total_input"]
            task["reads"] += e["cache_read"]
            if e["service_tier"] in ("fast", "ultrafast"):
                task["has_" + e["service_tier"]] = True
            for field in ("calls", "total_tokens", "cost_total", "cost_base", "cost_tier_extra", "cost_saved"):
                task[field] += e[field]
            for name, field in (("calls", "calls"), ("tokens", "total_tokens"), ("cost", "cost_total")):
                children[key][name] += e[field]
                if key != root:
                    task["subagent_" + name] += e[field]

        items = [tasks[k] for k in matches]
        cost = round6(sum(t["cost_total"] for t in items))
        extra = round6(sum(t["cost_tier_extra"] for t in items))
        subcost = round6(sum(t["subagent_cost"] for t in items))
        for t in items:
            t["subagent_count"] = len(t["children"]) - 1
            t["subagent_share"] = round6(t["subagent_cost"] / t["cost_total"]) if t["cost_total"] else 0
            t["cache_hit_rate"] = round6(t.pop("reads") / max(1, t.pop("inputs")))
            for field in ("cost_base", "cost_total", "cost_saved", "cost_tier_extra", "subagent_cost"):
                t[field] = round6(t[field])
        field = {"cost_desc": "cost_total", "tokens_desc": "total_tokens", "ts_desc": "last_ts"}[q["sort"]]
        items.sort(key=lambda t: (-t[field], -t["last_ts"], t["machine"], t["root_sid"]))
        out = _page(q, items, len(items))
        for t in out["items"]:
            t["models"] = sorted(t["models"])
            t["service_tiers"] = sorted(t["service_tiers"])
            for c in t["children"]:
                c["cost"] = round6(c["cost"])
            t["children"].sort(key=lambda c: (not c["is_root"], -c["cost"], c["sid"]))
        return dict(out, total_tasks=len(items), total_calls=sum(t["calls"] for t in items),
                    tasks_with_subagents=sum(t["subagent_count"] > 0 for t in items),
                    total_tokens=sum(t["total_tokens"] for t in items),
                    total_cost=cost, total_tier_extra=extra,
                    subagent_tokens=sum(t["subagent_tokens"] for t in items),
                    subagent_cost=subcost)
