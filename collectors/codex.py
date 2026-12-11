"""OpenAI Codex CLI collector (~/.codex*/sessions/**/*.jsonl).

Tracks cumulative token deltas per session and extracts exact reasoning_effort from turn_context.
"""

import glob
import json
import os

from .common import add_rec, anonymize_account, normalize_model, parse_iso_ts, ts_to_date


def collect(buckets, cutoff_ts, notes, home_dir=None):
    home = home_dir or os.path.expanduser("~")
    for d in sorted(glob.glob(os.path.join(home, ".codex*"))):
        if not os.path.isdir(d):
            continue
        dname = os.path.basename(d)
        account = anonymize_account(dname, ".codex")
        files = []
        for sub in ("sessions", "archived_sessions"):
            sp = os.path.join(d, sub)
            if os.path.isdir(sp):
                files.extend(glob.glob(os.path.join(sp, "**", "*.jsonl"), recursive=True))

        seen_sids = set()
        for fp in sorted(set(files)):
            try:
                if os.path.getmtime(fp) < cutoff_ts - 86400:
                    continue
            except OSError:
                continue

            cur_model = "gpt-5.3-codex"
            cur_effort = None
            prev_tot = None
            sess_id = os.path.splitext(os.path.basename(fp))[0]
            dup = False

            try:
                with open(fp, "r", encoding="utf-8", errors="replace") as f:
                    for line in f:
                        try:
                            obj = json.loads(line)
                        except Exception:
                            continue
                        etype = obj.get("type")
                        payload = obj.get("payload")
                        if not isinstance(payload, dict):
                            continue
                        if etype == "session_meta":
                            sid = payload.get("session_id") or payload.get("id")
                            if sid:
                                if sid in seen_sids:
                                    dup = True
                                    break
                                sess_id = sid
                            if payload.get("model"):
                                cur_model = payload["model"]
                            if payload.get("effort") or payload.get("reasoning_effort"):
                                cur_effort = payload.get("effort") or payload.get("reasoning_effort")
                        elif etype == "turn_context":
                            if payload.get("model"):
                                cur_model = payload["model"]
                            cm = payload.get("collaboration_mode")
                            cm_settings = cm.get("settings") if isinstance(cm, dict) else None
                            ef = payload.get("effort") or (
                                cm_settings.get("reasoning_effort") if isinstance(cm_settings, dict) else None
                            )
                            if ef is not None:
                                cur_effort = ef
                        elif etype == "event_msg" and payload.get("type") == "token_count":
                            info = payload.get("info")
                            if not isinstance(info, dict):
                                continue
                            tot = info.get("total_token_usage")
                            if not isinstance(tot, dict):
                                continue
                            ts = parse_iso_ts(obj.get("timestamp"))
                            in_tok = int(tot.get("input_tokens") or 0)
                            cached_tok = int(tot.get("cached_input_tokens") or 0)
                            cwrite_tok = int(tot.get("cache_write_input_tokens") or 0)
                            out_tok = int(tot.get("output_tokens") or 0)
                            reas_tok = int(tot.get("reasoning_output_tokens") or 0)

                            if prev_tot is None:
                                d_in, d_cr, d_cw, d_out, d_reas = in_tok, cached_tok, cwrite_tok, out_tok, reas_tok
                            elif in_tok >= prev_tot[0] and out_tok >= prev_tot[3]:
                                d_in = in_tok - prev_tot[0]
                                d_cr = max(0, cached_tok - prev_tot[1])
                                d_cw = max(0, cwrite_tok - prev_tot[2])
                                d_out = out_tok - prev_tot[3]
                                d_reas = max(0, reas_tok - prev_tot[4])
                            else:
                                d_in, d_cr, d_cw, d_out, d_reas = in_tok, cached_tok, cwrite_tok, out_tok, reas_tok

                            prev_tot = (in_tok, cached_tok, cwrite_tok, out_tok, reas_tok)
                            if (d_in == 0 and d_out == 0) or ts is None or ts < cutoff_ts:
                                continue
                            fam, model = normalize_model(cur_model)
                            uncached = max(0, d_in - d_cr)
                            add_rec(
                                buckets, ts_to_date(ts), "Codex", account, fam, model, cur_effort,
                                f"cx:{account}:{sess_id}", 1, uncached, d_cw, 0, d_cr, d_out, d_reas,
                            )
                if not dup:
                    seen_sids.add(sess_id)
            except PermissionError:
                notes.append(f"permission_denied:{fp}")
            except Exception as exc:
                notes.append(f"codex_err:{os.path.basename(fp)}:{exc}")
