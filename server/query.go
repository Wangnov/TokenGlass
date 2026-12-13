package main

import (
	"container/heap"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type query struct {
	start, end                int64
	days, bins, limit, offset int
	sort, search, where       string
	args                      []any
}

const timeFilter = "e.ts BETWEEN ? AND ?"

func parseQuery(r *http.Request, kind string) (query, error) {
	var f query
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil || len(q) > 32 {
		return f, errors.New("invalid query")
	}
	for _, values := range q {
		if len(values) != 1 || len(values[0]) > 1024 || !utf8.ValidString(values[0]) || strings.ContainsRune(values[0], 0) {
			return f, errors.New("invalid query value")
		}
	}
	for _, pair := range [][2]string{{"start_ts", "start"}, {"end_ts", "end"}, {"cursor", "offset"}} {
		if q.Has(pair[0]) {
			if q.Has(pair[1]) {
				return f, errors.New("duplicate parameter")
			}
			q.Set(pair[1], q.Get(pair[0]))
		}
	}
	number := func(key string, fallback, low, high int64) int64 {
		if !q.Has(key) {
			return fallback
		}
		raw := q.Get(key)
		v, e := strconv.ParseInt(raw, 10, 64)
		if e != nil || v < low || v > high || strings.HasPrefix(raw, "+") || strings.HasPrefix(raw, "-") {
			err = fmt.Errorf("invalid %s", key)
		}
		return v
	}
	f.days = int(number("days", 180, 1, 3660))
	f.bins = int(number("bins", 96, 1, 512))
	f.limit = int(number("limit", 50, 1, 200))
	f.offset = int(number("offset", 0, 0, 10000000))
	span := int64(30 * 86400)
	if kind == "range" {
		span = 86400
	} else if kind == "scrubber" {
		span = 14 * 86400
	}
	f.end = number("end", time.Now().Unix(), 1, maxTimestamp)
	f.start = number("start", max(1, f.end-span), 1, maxTimestamp)
	if err != nil {
		return f, err
	}
	if f.start > f.end || f.end-f.start > 3660*86400 {
		return f, errors.New("invalid time window")
	}
	f.sort = q.Get("sort")
	if f.sort == "" {
		f.sort = "ts_desc"
		if kind == "tasks" {
			f.sort = "cost_desc"
		}
	}
	if !slices.Contains([]string{"ts_desc", "cost_desc", "tokens_desc"}, f.sort) {
		return f, errors.New("invalid sort")
	}
	f.search = strings.ToLower(strings.TrimSpace(q.Get("q")))
	f.where = timeFilter
	f.args = []any{f.start, f.end}
	for _, key := range []string{"machine", "tool", "family", "model", "effort", "sid"} {
		if v := strings.TrimSpace(q.Get(key)); v != "" && v != "all" {
			f.where += " AND e." + key + "=?"
			f.args = append(f.args, v)
		}
	}
	switch tier := strings.ToLower(strings.TrimSpace(q.Get("tier"))); tier {
	case "", "all":
	case "accelerated":
		f.where += " AND e.service_tier IN ('fast','ultrafast')"
	default:
		t := normalizeServiceTier(tier)
		if t == "" || tier == "default" || tier == "auto" {
			return f, errors.New("invalid tier")
		}
		f.where += " AND e.service_tier=?"
		f.args = append(f.args, t)
	}
	if sid := q.Get("root_sid"); sid != "" {
		// UNION bounds recursion on cycles. A parent may have no session metadata.
		f.where += ` AND (e.sid=? OR (e.machine,e.sid) IN (
            WITH RECURSIVE tree(machine,sid) AS (
                SELECT machine,sid FROM sessions WHERE parent_sid=?
                UNION SELECT s.machine,s.sid FROM sessions s JOIN tree t
                ON s.machine=t.machine AND s.parent_sid=t.sid
            ) SELECT machine,sid FROM tree))`
		f.args = append(f.args, sid, sid)
	}
	return f, nil
}

func (s *Server) handleQuery(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimPrefix(r.URL.Path, "/api/")
	f, err := parseQuery(r, kind)
	if err != nil {
		fail(w, 400, err)
		return
	}
	pricing, err := s.loadPricing()
	if err != nil {
		fail(w, 500, err)
		return
	}
	tx, err := s.db.BeginTx(r.Context(), &sql.TxOptions{ReadOnly: true})
	if err != nil {
		fail(w, 500, err)
		return
	}
	defer tx.Rollback()
	var result any
	switch kind {
	case "tasks":
		result, err = queryTasks(tx, f, pricing)
	case "calls":
		result, err = s.calls(tx, f, pricing)
	default:
		result, err = s.timeline(tx, f, pricing, kind)
	}
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		fail(w, 500, err)
		return
	}
	writeJSON(w, 200, result)
}

type CallItemOut struct {
	RecordOut
	Ts           int64   `json:"ts"`
	Sid          string  `json:"sid"`
	TimeStr      string  `json:"time_str"`
	SessionTitle string  `json:"session_title"`
	SessionCwd   string  `json:"session_cwd"`
	CacheHitRate float64 `json:"cache_hit_rate"`
}

func match(search string, values ...string) bool {
	if search == "" {
		return true
	}
	for _, v := range values {
		if strings.Contains(strings.ToLower(v), search) {
			return true
		}
	}
	return false
}

func walkEvents(tx *sql.Tx, f query, withMeta bool, visit func(*CallItemOut)) error {
	fields, join := ",'',''", ""
	if withMeta {
		fields = ",COALESCE(s.title,''),COALESCE(s.cwd,'')"
		join = " LEFT JOIN sessions s ON e.machine=s.machine AND e.sid=s.sid "
	}
	rows, err := tx.Query(`SELECT e.machine,COALESCE(m.label,e.machine),e.ts,e.sid,e.tool,e.account,e.family,e.model,
      e.effort,e.effort_raw,e.service_tier,e.calls,e.input_uncached,e.cache_write_5m,e.cache_write_1h,
      e.cache_read,e.output,e.reasoning`+fields+` FROM usage_events e LEFT JOIN machines m ON m.id=e.machine`+join+
		" WHERE "+f.where, f.args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var e CallItemOut
		err = rows.Scan(&e.Machine, &e.MachineLabel, &e.Ts, &e.Sid, &e.Tool, &e.Account, &e.Family, &e.Model,
			&e.Effort, &e.EffortRaw, &e.ServiceTier, &e.Calls, &e.InputUncached, &e.CacheWrite5m, &e.CacheWrite1h,
			&e.CacheRead, &e.Output, &e.Reasoning, &e.SessionTitle, &e.SessionCwd)
		if err != nil {
			return err
		}
		if match(f.search, e.Model, e.Tool, e.SessionTitle, e.SessionCwd, e.Sid) {
			visit(&e)
		}
	}
	return rows.Err()
}

// Only keep the best offset+limit items. The heap's root is the last item on the page.
type callHeap struct {
	items []*CallItemOut
	order string
}

func (h callHeap) Len() int { return len(h.items) }
func (h callHeap) Less(i, j int) bool {
	a, b := h.items[i], h.items[j]
	if h.order == "cost_desc" && a.CostTotal != b.CostTotal {
		return a.CostTotal < b.CostTotal
	}
	if h.order == "tokens_desc" && a.TotalTokens != b.TotalTokens {
		return a.TotalTokens < b.TotalTokens
	}
	if a.Ts != b.Ts {
		return a.Ts < b.Ts
	}
	return slices.Compare([]string{a.Machine, a.Sid, a.Tool, a.Account, a.Family, a.Model, a.Effort, a.EffortRaw, a.ServiceTier},
		[]string{b.Machine, b.Sid, b.Tool, b.Account, b.Family, b.Model, b.Effort, b.EffortRaw, b.ServiceTier}) > 0
}
func (h callHeap) Swap(i, j int) { h.items[i], h.items[j] = h.items[j], h.items[i] }
func (h *callHeap) Push(v any)   { h.items = append(h.items, v.(*CallItemOut)) }
func (h *callHeap) Pop() any     { n := h.Len() - 1; v := h.items[n]; h.items = h.items[:n]; return v }

func (f query) page(total int) map[string]any {
	more := f.offset+f.limit < total
	cursor := ""
	if more {
		cursor = strconv.Itoa(f.offset + f.limit)
	}
	return map[string]any{"start_ts": f.start, "end_ts": f.end, "offset": f.offset, "limit": f.limit, "has_more": more, "next_cursor": cursor}
}

func (s *Server) calls(tx *sql.Tx, f query, pricing PricingDoc) (any, error) {
	h := &callHeap{order: f.sort}
	var calls, tokens int64
	var count, accelerated int
	var cost, extra float64
	err := walkEvents(tx, f, true, func(e *CallItemOut) {
		e.rawPrice(pricing)
		count++
		tokens += e.TotalTokens
		calls += e.Calls
		cost += e.CostTotal
		extra += e.CostTierExtra
		if e.ServiceTier == "fast" || e.ServiceTier == "ultrafast" {
			accelerated++
		}
		heap.Push(h, e)
		if h.Len() > f.offset+f.limit {
			heap.Pop(h)
		}
	})
	if err != nil {
		return nil, err
	}
	sort.Sort(sort.Reverse(h))
	items := h.items[min(h.Len(), f.offset):]
	if items == nil {
		items = []*CallItemOut{}
	}
	for _, e := range items {
		t := time.Unix(e.Ts, 0).In(s.loc)
		e.Date = t.Format(time.DateOnly)
		e.TimeStr = t.Format(time.DateTime)
		e.SidIDs = []int{}
		e.roundCosts()
		if e.TotalInput > 0 {
			e.CacheHitRate = round6(float64(e.CacheRead) / float64(e.TotalInput))
		}
	}
	out := f.page(count)
	out["total_calls"], out["total_rows"], out["total_tokens"] = calls, count, tokens
	out["total_cost"], out["total_tier_extra"], out["accelerated_rows"] = round6(cost), round6(extra), accelerated
	out["items"] = items
	return out, nil
}

type RangeBucket struct {
	Key       string `json:"key"`
	StartTs   int64  `json:"start_ts"`
	EndTs     int64  `json:"end_ts"`
	Label     string `json:"label"`
	FullLabel string `json:"full_label"`
}
type ScrubberBin struct {
	StartTs int64   `json:"start_ts"`
	EndTs   int64   `json:"end_ts"`
	Tokens  int64   `json:"tokens"`
	Cost    float64 `json:"cost"`
}

func chooseBucket(span int64) (int64, string) {
	switch {
	case span <= 900:
		return 60, "minute"
	case span <= 5400:
		return 300, "minute"
	case span <= 21600:
		return 900, "minute"
	case span <= 129600:
		return 3600, "hour"
	case span <= 345600:
		return 10800, "hour"
	}
	return 86400, "day"
}

func (s *Server) buckets(f query, step int64) []RangeBucket {
	start := time.Unix(f.start, 0).In(s.loc)
	sameDay := start.Format(time.DateOnly) == time.Unix(f.end, 0).In(s.loc).Format(time.DateOnly)
	var bins []RangeBucket
	seen := map[string]bool{}
	// Walk local calendar days; DST transitions can create 23 or 25 hour days.
	for d := time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, s.loc); d.Unix() <= f.end; d = d.AddDate(0, 0, 1) {
		next := d.AddDate(0, 0, 1).Unix()
		for ts := d.Unix(); ts < next && ts <= f.end; ts += step {
			end := min(ts+step, next) - 1
			if step == 86400 {
				end = next - 1
			}
			if end >= f.start {
				t := time.Unix(ts, 0).In(s.loc)
				key, label := t.Format(time.DateOnly), t.Format("1/2")
				if step != 86400 {
					key = t.Format("2006-01-02 15:04")
					if seen[key] {
						key += t.Format(" -0700")
					}
					seen[key] = true
					label = t.Format("15:04")
					if !sameDay {
						label = t.Format("1/2 15:04")
					}
				}
				bins = append(bins, RangeBucket{key, ts, end, label, key})
			}
			if step == 86400 {
				break
			}
		}
	}
	return bins
}

type groupKey struct{ bucket, machine, tool, account, family, model, effort, raw, tier string }
type group struct {
	rec RecordOut
	ids map[int]bool
}

func (s *Server) timeline(tx *sql.Tx, f query, pricing PricingDoc, kind string) (any, error) {
	result := map[string]any{"start_ts": f.start, "end_ts": f.end, "source": "events"}
	span := f.end - f.start + 1
	var fallback bool
	if span >= 43200 && f.search == "" && f.where == timeFilter {
		if err := tx.QueryRow("SELECT NOT EXISTS(SELECT 1 FROM usage_events WHERE ts<=?)", f.end).Scan(&fallback); err != nil {
			return nil, err
		}
	}
	step, unit := chooseBucket(span - 1)
	records := []RecordOut{}
	if fallback {
		step, unit = 86400, "day"
		result["source"] = "daily_fallback"
		date := func(ts int64) string { return time.Unix(ts, 0).In(s.loc).Format(time.DateOnly) }
		var err error
		records, err = readDaily(tx, date(f.start), date(f.end), pricing)
		if err != nil {
			return nil, err
		}
		for i := range records {
			records[i].Bucket = records[i].Date
		}
	}
	if kind == "scrubber" {
		n := min(span, int64(f.bins))
		bins := make([]ScrubberBin, n)
		for i := int64(0); i < n; i++ {
			bins[i].StartTs = f.start + i*span/n
			bins[i].EndTs = f.start + (i+1)*span/n - 1
		}
		add := func(ts int64, r *RecordOut) {
			i := ((min(f.end, max(ts, f.start))-f.start+1)*n - 1) / span
			bins[i].Tokens += r.TotalTokens
			bins[i].Cost += r.CostTotal
		}
		if fallback {
			for _, r := range records {
				day, _ := time.ParseInLocation(time.DateOnly, r.Date, s.loc)
				add(day.Add(12*time.Hour).Unix(), &r)
			}
		} else if err := walkEvents(tx, f, f.search != "", func(e *CallItemOut) {
			e.rawPrice(pricing)
			add(e.Ts, &e.RecordOut)
		}); err != nil {
			return nil, err
		}
		for i := range bins {
			bins[i].Cost = round6(bins[i].Cost)
		}
		result["bins"] = bins
		return result, nil
	}

	buckets := s.buckets(f, step)
	if !fallback {
		groups := map[groupKey]*group{}
		ids := map[sessionKey]int{}
		err := walkEvents(tx, f, f.search != "", func(e *CallItemOut) {
			i := sort.Search(len(buckets), func(i int) bool { return buckets[i].EndTs >= e.Ts })
			b := buckets[i]
			key := groupKey{b.Key, e.Machine, e.Tool, e.Account, e.Family, e.Model, e.Effort, e.EffortRaw, e.ServiceTier}
			g := groups[key]
			if g == nil {
				g = &group{e.RecordOut, map[int]bool{}}
				g.rec.Bucket, g.rec.Date = b.Key, b.Key[:10]
				groups[key] = g
			} else {
				r := &g.rec
				r.Calls += e.Calls
				r.InputUncached += e.InputUncached
				r.CacheRead += e.CacheRead
				r.CacheWrite5m += e.CacheWrite5m
				r.CacheWrite1h += e.CacheWrite1h
				r.Output += e.Output
				r.Reasoning += e.Reasoning
			}
			k := sessionKey{e.Machine, e.Sid}
			if _, ok := ids[k]; !ok {
				ids[k] = len(ids)
			}
			g.ids[ids[k]] = true
		})
		if err != nil {
			return nil, err
		}
		for _, g := range groups {
			for id := range g.ids {
				g.rec.SidIDs = append(g.rec.SidIDs, id)
			}
			sort.Ints(g.rec.SidIDs)
			g.rec.price(pricing)
			records = append(records, g.rec)
		}
	}
	sort.Slice(records, func(i, j int) bool {
		a, b := records[i], records[j]
		if a.Bucket != b.Bucket {
			return a.Bucket < b.Bucket
		}
		return a.TotalTokens > b.TotalTokens
	})
	result["bucket_sec"], result["bucket_unit"], result["buckets"], result["records"] = step, unit, buckets, records
	return result, nil
}
