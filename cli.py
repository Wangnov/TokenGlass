#!/usr/bin/env python3
"""TokenGlass zero-dependency CLI.

Commands:
  demo            Launch interactive dashboard with 180-day synthetic multi-machine data
  serve           Scan local AI coding CLIs and launch the local Liquid Glass dashboard
  scan            Scan local logs and write canonical TokenGlass v2 JSON (or print summary)
  push            Push local machine telemetry to a self-hosted TokenGlass Go+SQLite server
  import-ccusage  Import `ccusage daily --json` (file or stdin) into JSON or live dashboard
  export          Export a standalone static site bundle (GitHub Pages / Cloudflare / Vercel)
"""

import argparse
import datetime
import gzip
import json
import os
import shutil
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from collections import defaultdict
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from collectors import COLLECTORS, collect_local_full, detect_local_machine
from collectors.ccusage_adapter import parse_ccusage_json
from collectors.common import (
    COUNTERS, EFFORT_ORDER, LOCAL_TZ, build_dashboard_document, finalize_records,
    load_pricing, new_bucket, normalize_service_tier, price_record, session_chain,
)
from collectors.demo_data import DEMO_PROFILES, generate_demo_data
from memory_api import MemoryAPI

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(ROOT_DIR, "web")


def _fmt_tok(n):
    if n >= 1e9:
        return f"{n / 1e9:.2f}B"
    if n >= 1e6:
        return f"{n / 1e6:.2f}M"
    if n >= 1e3:
        return f"{n / 1e3:.1f}K"
    return str(int(n))


def _collect(args, titles):
    meta = detect_local_machine(args.machine_id, args.machine_label, args.machine_icon)
    tools = [t.strip() for t in args.tools.split(",") if t.strip()] if args.tools else None
    if tools is not None and (not tools or set(tools) - COLLECTORS.keys()):
        raise ValueError("unknown or empty collector selection")
    return collect_local_full(days=args.days, enabled_tools=sorted(set(tools)) if tools else None,
                              machine=meta, include_titles=titles)


def _load_or_collect(args, pricing):
    live = args.command in ("demo", "serve")
    titles = live and not args.no_titles
    if args.demo:
        data = generate_demo_data(days=args.days, include_titles=titles)
        machines = data["machines"]
    elif getattr(args, "input", None):
        with open(args.input, encoding="utf-8") as f:
            doc = json.load(f)
        if "records" not in doc or "dates" not in doc:
            raise ValueError("unsupported input schema")
        doc.setdefault("pricing", pricing)
        if not titles:
            for session in doc.get("sessions", []):
                session.update(title="", cwd="")
        return doc
    else:
        data = _collect(args, titles)
        machines = [dict(data["meta"], status="ok", ok=True, notes=data["notes"])]
    doc = build_dashboard_document(data["records"], machines, pricing, days=args.days)
    if live:
        doc.update(events=data["events"], sessions=data["sessions"])
    return doc


def _make_server(initial_doc, reload_fn, host, port):
    api = MemoryAPI(initial_doc)
    lock = threading.Lock()

    def refresh():
        nonlocal api
        if reload_fn:
            with lock:
                api = MemoryAPI(reload_fn())
        return api.query("health")

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=WEB_DIR, **kw)

        def log_message(self, fmt, *a):
            pass

        def _send_json(self, obj, status=200):
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            if "gzip" in self.headers.get("Accept-Encoding", ""):
                body = gzip.compress(body, compresslevel=5)
                self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            parsed = urlparse(self.path)
            if not parsed.path.startswith("/api/"):
                super().do_GET()
                return
            kind = parsed.path[5:]
            if kind not in ("health", "usage", "range", "scrubber", "calls", "tasks"):
                self.send_error(404)
                return
            try:
                if kind == "usage" and "refresh=1" in parsed.query.split("&"):
                    refresh()
                self._send_json(api.query(kind, parsed.query))
            except (ValueError, OverflowError, OSError):
                self._send_json({"error": "invalid query"}, 400)

        def do_POST(self):
            if urlparse(self.path).path == "/api/refresh":
                self._send_json(refresh())
            else:
                self.send_error(404)

    return ThreadingHTTPServer((host, port), Handler)


def _serve_document(initial_doc, reload_fn, host="127.0.0.1", port=8765, open_browser=False):
    httpd = _make_server(initial_doc, reload_fn, host, port)
    port = httpd.server_port
    url = f"http://{host}:{port}/"
    print(f"TokenGlass listening on {url}", flush=True)
    if open_browser:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down TokenGlass.", flush=True)
    finally:
        httpd.server_close()


def cmd_serve(args):
    pricing = load_pricing(ROOT_DIR)
    doc = _load_or_collect(args, pricing)
    reload_fn = None if args.input else (lambda: _load_or_collect(args, pricing))
    _serve_document(doc, reload_fn, host=args.host, port=args.port, open_browser=args.open)


def cmd_demo(args):
    args.demo = True
    args.input = None
    args.tools = None
    cmd_serve(args)


def cmd_scan(args):
    pricing = load_pricing(ROOT_DIR)
    doc = _load_or_collect(args, pricing)
    if args.out:
        out_dir = os.path.dirname(os.path.abspath(args.out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=2 if args.pretty else None)
        print(f"Wrote {len(doc['records'])} records to {args.out}")
        return

    tot_tok = sum(r["total_tokens"] for r in doc["records"])
    tot_cost = sum(r["cost_total"] for r in doc["records"])
    tot_calls = sum(r["calls"] for r in doc["records"])
    unpriced = sorted({r["model"] for r in doc["records"] if not r.get("priced", True)})
    print(f"TokenGlass Local Scan ({doc['days']} days)")
    print(f"  Records : {len(doc['records'])}")
    print(f"  Calls   : {tot_calls:,}")
    print(f"  Tokens  : {_fmt_tok(tot_tok)}")
    print(f"  Est Cost: ${tot_cost:,.2f}")
    if unpriced:
        print(f"  Unpriced: {', '.join(unpriced)}")
    for m in doc["machines"]:
        if m.get("notes"):
            print(f"  Notes   : {', '.join(m['notes'])}")


def _push_chunks(data, days, partial):
    meta = data["meta"]
    base = dict(schema_version=2, machine=meta["id"], label=meta["label"], icon=meta["icon"],
                days=days, notes=data["notes"])
    start = datetime.date.fromisoformat(data["min_date"])
    step = 30 if days > 45 or len(data["events"]) > 45000 else days
    sessions = {s["sid"]: s for s in data["sessions"]}
    for offset in range(0, days, step):
        first = start + datetime.timedelta(days=offset)
        stop = start + datetime.timedelta(days=min(days, offset + step))
        lo = int(datetime.datetime.combine(first, datetime.time.min, LOCAL_TZ).timestamp())
        hi = int(datetime.datetime.combine(stop, datetime.time.min, LOCAL_TZ).timestamp()) - 1
        left, right = first.isoformat(), (stop - datetime.timedelta(days=1)).isoformat()
        records = [r for r in data["records"] if left <= r["date"] <= right]
        events = [e for e in data["events"] if lo <= e["ts"] <= hi]
        ids = {e["sid"] for e in events}
        for r in records:
            ids.update(r.get("sids", []))
        chunk = dict(base, records=records, events=events, sessions=session_chain(sessions, ids))
        if not partial:
            chunk.update(min_date=left, max_date=right, min_ts=lo, max_ts=hi)
        yield chunk


def cmd_push(args):
    token = args.token
    if not token and args.token_file:
        with open(os.path.expanduser(args.token_file), "r", encoding="utf-8") as f:
            token = f.read().strip()
    if not token:
        token = os.environ.get("TOKENGLASS_TOKEN", "").strip()
    if not token:
        sys.exit("Error: provide --token, --token-file, or TOKENGLASS_TOKEN env var.")

    target = urlparse(args.url)
    if target.scheme not in ("http", "https") or not target.hostname or target.query or target.fragment or target.username:
        raise ValueError("invalid server URL")
    if args.timeout <= 0:
        raise ValueError("timeout must be positive")
    data = _collect(args, not args.no_titles)
    partial = any(n.startswith(("permission_denied:", "collector_error:")) for n in data["notes"])
    if partial:
        print("WARNING: partial scan, using UPSERT only. " + ", ".join(data["notes"]), file=sys.stderr)
    if args.tools and {t.strip() for t in args.tools.split(",")} != set(COLLECTORS):
        # A limited collector selection is not authoritative for the entire machine.
        partial = True
    url = args.url.rstrip("/") + "/api/ingest"
    for payload in _push_chunks(data, args.days, partial):
        _post_chunk(url, token, payload, args.timeout)


def _post_chunk(url, token, payload, timeout):
    raw = gzip.compress(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    req = urllib.request.Request(
        url,
        data=raw,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Content-Encoding": "gzip",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            print(f"Pushed {len(payload['records'])} buckets and {len(payload['events'])} events "
                  f"from '{payload['machine']}' -> {url} ({resp.status}): {body}")
    except urllib.error.HTTPError as err:
        sys.exit(f"Push failed HTTP {err.code}: {err.read().decode('utf-8', errors='replace')}")
    except Exception as exc:
        sys.exit(f"Push failed: {exc}")


def cmd_import_ccusage(args):
    pricing = load_pricing(ROOT_DIR)
    if args.source == "-":
        raw_text = sys.stdin.read()
    else:
        with open(args.source, "r", encoding="utf-8") as f:
            raw_text = f.read()

    buckets = defaultdict(new_bucket)
    count = parse_ccusage_json(raw_text, buckets, default_tool=args.default_tool)
    now = datetime.datetime.now(LOCAL_TZ)
    min_date = (now - datetime.timedelta(days=args.days - 1)).strftime("%Y-%m-%d")
    records = finalize_records(buckets, min_date)
    for r in records:
        r["machine"] = args.machine_id
        r["machine_label"] = args.machine_label

    machines = [{"id": args.machine_id, "label": args.machine_label, "icon": args.machine_icon, "status": "ok", "ok": True, "notes": []}]
    doc = build_dashboard_document(records, machines, pricing, days=args.days)

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=2)
        print(f"Imported {count} ccusage rows -> {len(doc['records'])} records in {args.out}")

    if args.serve or not args.out:
        print(f"Imported {count} ccusage rows ({len(doc['records'])} in {args.days}d window).")
        _serve_document(doc, None, host=args.host, port=args.port, open_browser=args.open)


def _static_document(doc, pricing, demo=False):
    # Rebuild from a positive field list even for --input. Free-form labels, notes,
    # pricing annotations and raw session IDs can all contain identifying text.
    dates = [datetime.date.fromisoformat(d).isoformat() for d in doc["dates"]]
    machines, records, aliases, ids = [], [], {}, {}
    tools = {p[0] for p in DEMO_PROFILES} | {"Codex", "Claude Code", "ccusage"}
    for m in doc.get("machines", []):
        num = len(machines) + 1
        mid, label = (m["id"], m["label"]) if demo else (f"machine-{num}", f"Machine {num}")
        aliases[m["id"]] = mid, label
        icon = m.get("icon")
        if icon not in ("macbook", "macmini", "linux", "cloud", "aws"):
            icon = "linux"
        machines.append(dict(id=mid, label=label, icon=icon, ok=True, status="ok", notes=[]))
    for r in doc["records"]:
        mid, label = aliases.get(r.get("machine"), ("local", "Local"))
        model = r["model"] if r.get("model") in pricing["models"] else "unknown"
        family = pricing["models"].get(model, {}).get("family", "Other")
        effort = r["effort"] if r.get("effort") in EFFORT_ORDER else "unset"
        tool = r["tool"] if r.get("tool") in tools else "Other"
        row = {k: int(r.get(k, 0)) for k in COUNTERS}
        row.update(date=datetime.date.fromisoformat(r["date"]).isoformat(), machine=mid, machine_label=label,
                   tool=tool, model=model, account="default", family=family, effort=effort, effort_raw=effort,
                   service_tier=normalize_service_tier(r.get("service_tier")),
                   sid_ids=[ids.setdefault((mid, sid), len(ids)) for sid in r.get("sid_ids", [])])
        records.append(price_record(row, pricing))
    return dict(schema_version=2, has_event_store=False, min_event_ts=0, max_event_ts=0,
                generated_at=datetime.datetime.now(LOCAL_TZ).isoformat(), days=len(dates), dates=dates,
                machines=machines, pricing=pricing, records=records)


def cmd_export(args):
    pricing = load_pricing(ROOT_DIR)
    doc = _static_document(_load_or_collect(args, pricing), pricing, args.demo)
    out_dir = os.path.abspath(args.out)
    # Only replace an existing generated bundle. Never recursively delete an arbitrary directory.
    real_out = os.path.realpath(out_dir)
    if (os.path.islink(out_dir) or os.path.commonpath([ROOT_DIR, real_out]) == real_out
            or os.path.commonpath([WEB_DIR, real_out]) == WEB_DIR):
        raise ValueError("unsafe export path")
    if os.path.isdir(out_dir):
        if os.listdir(out_dir) and not os.path.isfile(os.path.join(out_dir, ".tokenglass-export")):
            raise ValueError("export directory is not empty or managed by TokenGlass")
        shutil.rmtree(out_dir)
    shutil.copytree(WEB_DIR, out_dir)
    # Let static pages load the JSON directly, without probing a missing API.
    index = os.path.join(out_dir, "index.html")
    with open(index, encoding="utf-8") as f:
        html = f.read()
    with open(index, "w", encoding="utf-8") as f:
        f.write(html.replace("<html ", '<html data-static="true" ', 1))
    with open(os.path.join(out_dir, ".tokenglass-export"), "w", encoding="utf-8") as f:
        f.write("TokenGlass static export\n")
    data_dir = os.path.join(out_dir, "data")
    os.makedirs(data_dir, exist_ok=True)
    with open(os.path.join(data_dir, "usage.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Exported standalone static bundle ({len(doc['records'])} records) to {out_dir}")


def _days(raw):
    value = int(raw)
    if not 1 <= value <= 3660:
        raise argparse.ArgumentTypeError("days must be between 1 and 3660")
    return value


def build_parser():
    p = argparse.ArgumentParser(prog="tokenglass", description="TokenGlass AI coding telemetry CLI")
    sub = p.add_subparsers(dest="command", required=True)

    sp = sub.add_parser("demo", help="Launch instant demo dashboard with synthetic 180d data")
    sp.add_argument("--host", default="127.0.0.1")
    sp.add_argument("--port", type=int, default=8765)
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--open", action="store_true", help="Open browser automatically")
    sp.add_argument("--no-titles", action="store_true", help="Skip session titles and working directories")
    sp.set_defaults(func=cmd_demo)

    sp = sub.add_parser("serve", help="Scan local CLI logs and launch dashboard server")
    sp.add_argument("--host", default="127.0.0.1")
    sp.add_argument("--port", type=int, default=8765)
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--demo", action="store_true", help="Use synthetic demo data")
    sp.add_argument("--input", help="Serve an existing TokenGlass JSON file")
    sp.add_argument("--tools", help="Comma-separated collectors: claude-code,codex,gemini-cli,opencode")
    sp.add_argument("--machine-id", help="Override local machine id")
    sp.add_argument("--machine-label", help="Override local machine display label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--open", action="store_true")
    sp.add_argument("--no-titles", action="store_true", help="Skip session titles and working directories")
    sp.set_defaults(func=cmd_serve)

    sp = sub.add_parser("scan", help="Scan local logs and print summary or write JSON")
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--demo", action="store_true")
    sp.add_argument("--tools", help="Comma-separated collectors")
    sp.add_argument("--machine-id")
    sp.add_argument("--machine-label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--out", help="Write canonical TokenGlass v2 JSON to path")
    sp.add_argument("--pretty", action="store_true")
    sp.set_defaults(func=cmd_scan)

    sp = sub.add_parser("push", help="Push local telemetry to a TokenGlass Go+SQLite server")
    sp.add_argument("--url", required=True, help="Remote server base URL (e.g. https://stats.example.com)")
    sp.add_argument("--token", help="Bearer ingest token (prefer --token-file or TOKENGLASS_TOKEN)")
    sp.add_argument("--token-file", help="Path to file containing Bearer token")
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--tools", help="Comma-separated collectors")
    sp.add_argument("--machine-id")
    sp.add_argument("--machine-label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--timeout", type=int, default=120)
    sp.add_argument("--no-titles", action="store_true", help="Skip session titles and working directories")
    sp.set_defaults(func=cmd_push)

    sp = sub.add_parser("import-ccusage", help="Import `ccusage daily --json` (file or '-')")
    sp.add_argument("source", nargs="?", default="-", help="JSON file path or '-' for stdin")
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--default-tool", default="Claude Code")
    sp.add_argument("--machine-id", default="ccusage-import")
    sp.add_argument("--machine-label", default="Imported (ccusage)")
    sp.add_argument("--machine-icon", default="macbook", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--out", help="Optional path to save converted TokenGlass JSON")
    sp.add_argument("--serve", action="store_true", help="Launch dashboard after importing")
    sp.add_argument("--host", default="127.0.0.1")
    sp.add_argument("--port", type=int, default=8765)
    sp.add_argument("--open", action="store_true")
    sp.set_defaults(func=cmd_import_ccusage)

    sp = sub.add_parser("export", help="Export static website bundle for GitHub Pages / Cloudflare")
    sp.add_argument("--out", default="dist", help="Output directory")
    sp.add_argument("--days", type=_days, default=180)
    sp.add_argument("--demo", action="store_true", help="Bundle synthetic demo dataset")
    sp.add_argument("--input", help="Bundle an existing TokenGlass JSON file")
    sp.add_argument("--tools", help="Comma-separated collectors")
    sp.add_argument("--machine-id")
    sp.add_argument("--machine-label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.set_defaults(func=cmd_export)

    return p


def main():
    parser = build_parser()
    args = parser.parse_args()
    try:
        args.func(args)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
