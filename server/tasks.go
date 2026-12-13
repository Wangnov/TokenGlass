package main

import (
	"database/sql"
	"slices"
	"sort"
)

type sessionKey struct{ machine, sid string }

type TaskChild struct {
	Sid       string  `json:"sid"`
	ParentSid string  `json:"parent_sid"`
	Title     string  `json:"title"`
	Tool      string  `json:"tool"`
	IsRoot    bool    `json:"is_root"`
	Calls     int64   `json:"calls"`
	Tokens    int64   `json:"tokens"`
	Cost      float64 `json:"cost"`
}

type TaskItem struct {
	RootSid        string       `json:"root_sid"`
	Title          string       `json:"title"`
	Tool           string       `json:"tool"`
	Cwd            string       `json:"cwd"`
	Machine        string       `json:"machine"`
	MachineLabel   string       `json:"machine_label"`
	FirstTs        int64        `json:"first_ts"`
	LastTs         int64        `json:"last_ts"`
	Models         []string     `json:"models"`
	ServiceTiers   []string     `json:"service_tiers"`
	HasFast        bool         `json:"has_fast"`
	HasUltrafast   bool         `json:"has_ultrafast"`
	Calls          int64        `json:"calls"`
	TotalTokens    int64        `json:"total_tokens"`
	CostBase       float64      `json:"cost_base"`
	CostTotal      float64      `json:"cost_total"`
	CostTierExtra  float64      `json:"cost_tier_extra"`
	CostSaved      float64      `json:"cost_saved"`
	CacheHitRate   float64      `json:"cache_hit_rate"`
	SubagentCount  int          `json:"subagent_count"`
	SubagentCalls  int64        `json:"subagent_calls"`
	SubagentTokens int64        `json:"subagent_tokens"`
	SubagentCost   float64      `json:"subagent_cost"`
	SubagentShare  float64      `json:"subagent_share"`
	Children       []*TaskChild `json:"children"`
	input, read    int64
	matched        bool
}

// Cache each traversed path, choosing the smallest ID as the root of a cycle.
func taskRoot(k sessionKey, meta map[sessionKey]IngestSession, roots map[sessionKey]sessionKey) sessionKey {
	if root, ok := roots[k]; ok {
		return root
	}
	path := []sessionKey{}
	seen := map[sessionKey]int{}
	for {
		if root, ok := roots[k]; ok {
			k = root
			break
		}
		if i, ok := seen[k]; ok {
			for _, node := range path[i:] {
				k.sid = min(node.sid, k.sid)
			}
			break
		}
		seen[k] = len(path)
		path = append(path, k)
		parent := meta[k].ParentSid
		if parent == "" {
			break
		}
		k.sid = parent
	}
	for _, node := range path {
		roots[node] = k
	}
	return k
}

func queryTasks(tx *sql.Tx, f query, pricing PricingDoc) (any, error) {
	rows, err := tx.Query("SELECT machine,sid,parent_sid,tool,title,cwd FROM sessions")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	meta := map[sessionKey]IngestSession{}
	for rows.Next() {
		var m string
		var v IngestSession
		if err = rows.Scan(&m, &v.Sid, &v.ParentSid, &v.Tool, &v.Title, &v.Cwd); err != nil {
			return nil, err
		}
		meta[sessionKey{m, v.Sid}] = v
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	roots := map[sessionKey]sessionKey{}
	tasks := map[sessionKey]*TaskItem{}
	children := map[sessionKey]*TaskChild{}
	search := f.search
	f.search = "" // Search selects whole tasks, including siblings of a match.
	err = walkEvents(tx, f, false, func(e *CallItemOut) {
		e.rawPrice(pricing)
		key := sessionKey{e.Machine, e.Sid}
		root := taskRoot(key, meta, roots)
		t := tasks[root]
		if t == nil {
			v := meta[root]
			if v.Tool == "" {
				v.Tool = e.Tool
			}
			t = &TaskItem{RootSid: root.sid, Title: v.Title, Cwd: v.Cwd, Tool: v.Tool, Machine: e.Machine,
				MachineLabel: e.MachineLabel, FirstTs: e.Ts, matched: match(search, v.Title, v.Cwd, v.Tool, root.sid)}
			tasks[root] = t
			children[root] = &TaskChild{Sid: root.sid, Title: v.Title, Tool: v.Tool, IsRoot: true}
			t.Children = append(t.Children, children[root])
		}
		// Retain intermediate agents even if they made no calls inside the window.
		for cur := key; children[cur] == nil; cur.sid = meta[cur].ParentSid {
			v := meta[cur]
			if v.Tool == "" {
				v.Tool = e.Tool
			}
			c := &TaskChild{Sid: cur.sid, ParentSid: v.ParentSid, Title: v.Title, Tool: v.Tool}
			children[cur] = c
			t.Children = append(t.Children, c)
			t.matched = t.matched || match(search, c.Sid, v.Title, v.Cwd, v.Tool)
		}
		t.matched = t.matched || match(search, e.Model, e.Tool)
		t.FirstTs = min(t.FirstTs, e.Ts)
		t.LastTs = max(t.LastTs, e.Ts)
		if !slices.Contains(t.Models, e.Model) {
			t.Models = append(t.Models, e.Model)
		}
		if !slices.Contains(t.ServiceTiers, e.ServiceTier) {
			t.ServiceTiers = append(t.ServiceTiers, e.ServiceTier)
		}
		t.HasFast = t.HasFast || e.ServiceTier == "fast"
		t.HasUltrafast = t.HasUltrafast || e.ServiceTier == "ultrafast"
		t.input += e.TotalInput
		t.read += e.CacheRead
		t.Calls += e.Calls
		t.TotalTokens += e.TotalTokens
		t.CostTotal += e.CostTotal
		t.CostBase += e.CostBase
		t.CostSaved += e.CostSaved
		t.CostTierExtra += e.CostTierExtra
		c := children[key]
		c.Calls += e.Calls
		c.Tokens += e.TotalTokens
		c.Cost += e.CostTotal
		if !c.IsRoot {
			t.SubagentCalls += e.Calls
			t.SubagentTokens += e.TotalTokens
			t.SubagentCost += e.CostTotal
		}
	})
	if err != nil {
		return nil, err
	}

	items := []*TaskItem{}
	var calls, tokens, subTokens int64
	var cost, extra, subCost float64
	withAgents := 0
	for _, t := range tasks {
		if !t.matched {
			continue
		}
		t.SubagentCount = len(t.Children) - 1
		if t.SubagentCount > 0 {
			withAgents++
		}
		if t.input > 0 {
			t.CacheHitRate = round6(float64(t.read) / float64(t.input))
		}
		if t.CostTotal > 0 {
			t.SubagentShare = round6(t.SubagentCost / t.CostTotal)
		}
		calls += t.Calls
		tokens += t.TotalTokens
		cost += t.CostTotal
		extra += t.CostTierExtra
		subCost += t.SubagentCost
		subTokens += t.SubagentTokens
		t.CostTotal, t.CostBase, t.CostTierExtra = round6(t.CostTotal), round6(t.CostBase), round6(t.CostTierExtra)
		t.CostSaved, t.SubagentCost = round6(t.CostSaved), round6(t.SubagentCost)
		items = append(items, t)
	}
	sort.Slice(items, func(i, j int) bool {
		a, b := items[i], items[j]
		if f.sort == "cost_desc" && a.CostTotal != b.CostTotal {
			return a.CostTotal > b.CostTotal
		}
		if f.sort == "tokens_desc" && a.TotalTokens != b.TotalTokens {
			return a.TotalTokens > b.TotalTokens
		}
		if a.LastTs != b.LastTs {
			return a.LastTs > b.LastTs
		}
		if a.Machine != b.Machine {
			return a.Machine < b.Machine
		}
		return a.RootSid < b.RootSid
	})
	out := f.page(len(items))
	out["total_tasks"], out["tasks_with_subagents"], out["total_calls"] = len(items), withAgents, calls
	out["total_tokens"], out["total_cost"], out["total_tier_extra"] = tokens, round6(cost), round6(extra)
	out["subagent_tokens"], out["subagent_cost"] = subTokens, round6(subCost)
	items = items[min(f.offset, len(items)):min(f.offset+f.limit, len(items))]
	for _, t := range items {
		sort.Strings(t.Models)
		sort.Strings(t.ServiceTiers)
		for _, c := range t.Children {
			c.Cost = round6(c.Cost)
		}
		sort.Slice(t.Children, func(i, j int) bool {
			a, b := t.Children[i], t.Children[j]
			if a.IsRoot != b.IsRoot {
				return a.IsRoot
			}
			if a.Cost != b.Cost {
				return a.Cost > b.Cost
			}
			return a.Sid < b.Sid
		})
	}
	out["items"] = items
	return out, nil
}
