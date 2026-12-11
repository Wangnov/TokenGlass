"""Claude Code JSONL collector (~/.claude*/projects/**/*.jsonl).

Key correctness guarantees:
- Streaming deduplication on (requestId, message.id), keeping max output_tokens.
- macOS TCC / external volume PermissionError guard (emits 'permission_denied:' note instead of crashing).
- Anonymizes profile directory suffixes so personal email addresses never leak into telemetry.
"""

import glob
import json
import os

from .common import add_rec, anonymize_account, normalize_model, parse_iso_ts, ts_to_date


def collect(buckets, cutoff_ts, notes, home_dir=None):
    home = home_dir or os.path.expanduser("~")
    for d in sorted(glob.glob(os.path.join(home, ".claude*"))):
        dname = os.path.basename(d)
        if not os.path.isdir(d) or "sync-backup" in dname.lower():
            continue
        proj_dir = os.path.join(d, "projects")
        if not os.path.isdir(proj_dir):
            continue
        try:
            os.listdir(proj_dir)
        except PermissionError:
            notes.append(f"permission_denied:{proj_dir}")
            continue

        account = anonymize_account(dname, ".claude")
        seen = {}

        for fp in glob.glob(os.path.join(proj_dir, "**", "*.jsonl"), recursive=True):
            try:
                if os.path.getmtime(fp) < cutoff_ts - 86400:
                    continue
            except OSError:
                continue

            parts = fp.split(os.sep)
            if "subagents" in parts:
                s_idx = parts.index("subagents")
                sid_base = parts[s_idx - 1] if s_idx > 0 else os.path.basename(fp)
            else:
                sid_base = os.path.splitext(os.path.basename(fp))[0]

            try:
                with open(fp, "r", encoding="utf-8", errors="replace") as f:
                    for idx, line in enumerate(f):
                        if '"usage"' not in line:
                            continue
                        try:
                            obj = json.loads(line)
                        except Exception:
                            continue
                        ts = parse_iso_ts(obj.get("timestamp"))
                        if ts is None or ts < cutoff_ts:
                            continue
                        msg = obj.get("message")
                        if not isinstance(msg, dict):
                            continue
                        usage = msg.get("usage")
                        if not isinstance(usage, dict):
                            continue
                        raw_model = msg.get("model") or obj.get("model") or "unknown"
                        if raw_model == "<synthetic>":
                            continue

                        req_id = obj.get("requestId")
                        msg_id = msg.get("id")
                        dedup_key = (req_id or "", msg_id or "") if (req_id or msg_id) else (fp, idx)
                        out_tok = int(usage.get("output_tokens") or 0)
                        tm = obj.get("thinkingMetadata") if isinstance(obj.get("thinkingMetadata"), dict) else {}
                        raw_ef = (
                            obj.get("effort")
                            or obj.get("reasoningEffort")
                            or msg.get("effort")
                            or tm.get("effort")
                            or tm.get("budgetTokens")
                        )
                        prev = seen.get(dedup_key)
                        if prev is None or out_tok >= prev[0]:
                            seen[dedup_key] = (out_tok, ts, raw_model, usage, obj.get("sessionId") or sid_base, raw_ef)
            except PermissionError:
                notes.append(f"permission_denied:{fp}")
            except Exception as exc:
                notes.append(f"claude_code_err:{os.path.basename(fp)}:{exc}")

        for _, (out_tok, ts, raw_model, usage, sid, raw_ef) in seen.items():
            uncached = int(usage.get("input_tokens") or 0)
            cw_total = int(usage.get("cache_creation_input_tokens") or 0)
            cc = usage.get("cache_creation") if isinstance(usage.get("cache_creation"), dict) else {}
            cw5 = int(cc.get("ephemeral_5m_input_tokens") or 0)
            cw1h = int(cc.get("ephemeral_1h_input_tokens") or 0)
            if cw5 + cw1h == 0 and cw_total > 0:
                cw5 = cw_total
            cr = int(usage.get("cache_read_input_tokens") or 0)
            od = usage.get("output_tokens_details") if isinstance(usage.get("output_tokens_details"), dict) else {}
            reas = int(od.get("thinking_tokens") or 0)
            fam, model = normalize_model(raw_model)
            add_rec(
                buckets, ts_to_date(ts), "Claude Code", account, fam, model, raw_ef,
                f"cc:{account}:{sid}", 1, uncached, cw5, cw1h, cr, out_tok, reas,
            )
