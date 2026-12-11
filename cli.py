#!/usr/bin/env python3
"""TokenGlass zero-dependency CLI.

Commands:
  demo            Launch interactive dashboard with 180-day synthetic multi-machine data
  serve           Scan local AI coding CLIs and launch the local Liquid Glass dashboard
  scan            Scan local logs and write canonical TokenGlass v1 JSON (or print summary)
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
import time
import urllib.error
import urllib.request
import webbrowser
from collections import defaultdict
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from collectors import collect_local, detect_local_machine
from collectors.ccusage_adapter import parse_ccusage_json
from collectors.common import LOCAL_TZ, build_dashboard_document, finalize_records, load_pricing, new_bucket
from collectors.demo_data import generate_demo_records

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


def _load_or_collect(args, pricing):
    if getattr(args, "demo", False):
        raw_recs, machines = generate_demo_records(days=args.days)
        return build_dashboard_document(raw_recs, machines, pricing, days=args.days)

    if getattr(args, "input", None):
        with open(args.input, "r", encoding="utf-8") as f:
            doc = json.load(f)
        if "records" in doc and "dates" in doc:
            return doc
        raise ValueError(f"Unsupported input schema in {args.input}")

    meta = detect_local_machine(
        machine_id=getattr(args, "machine_id", None),
        machine_label=getattr(args, "machine_label", None),
        machine_icon=getattr(args, "machine_icon", None),
    )
    tools = [t.strip() for t in args.tools.split(",") if t.strip()] if getattr(args, "tools", None) else None
    raw_recs, meta, notes, _ = collect_local(days=args.days, enabled_tools=tools, machine=meta)
    machine_info = {**meta, "status": "ok", "ok": True, "notes": notes}
    return build_dashboard_document(raw_recs, [machine_info], pricing, days=args.days)


def _serve_document(initial_doc, reload_fn, host="127.0.0.1", port=8765, open_browser=False):
    state = {"doc": initial_doc, "lock": threading.Lock(), "updated_at": time.time()}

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
            if parsed.path == "/api/health":
                with state["lock"]:
                    rec_count = len(state["doc"].get("records", []))
                self._send_json({"ok": True, "mode": "python-cli", "records": rec_count})
                return
            if parsed.path == "/api/usage":
                qs = parse_qs(parsed.query)
                if qs.get("refresh", ["0"])[0] == "1" and reload_fn is not None:
                    with state["lock"]:
                        state["doc"] = reload_fn()
                        state["updated_at"] = time.time()
                with state["lock"]:
                    doc = state["doc"]
                self._send_json(doc)
                return
            super().do_GET()

        def do_POST(self):
            parsed = urlparse(self.path)
            if parsed.path == "/api/refresh":
                if reload_fn is not None:
                    with state["lock"]:
                        state["doc"] = reload_fn()
                        state["updated_at"] = time.time()
                with state["lock"]:
                    rec_count = len(state["doc"].get("records", []))
                self._send_json({"ok": True, "records": rec_count})
                return
            self.send_error(404)

    httpd = ThreadingHTTPServer((host, port), Handler)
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
    reload_fn = None if (args.demo or args.input) else (lambda: _load_or_collect(args, pricing))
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


def cmd_push(args):
    token = args.token
    if not token and args.token_file:
        with open(os.path.expanduser(args.token_file), "r", encoding="utf-8") as f:
            token = f.read().strip()
    if not token:
        token = os.environ.get("TOKENGLASS_TOKEN", "").strip()
    if not token:
        sys.exit("Error: provide --token, --token-file, or TOKENGLASS_TOKEN env var.")

    meta = detect_local_machine(
        machine_id=args.machine_id,
        machine_label=args.machine_label,
        machine_icon=args.machine_icon,
    )
    tools = [t.strip() for t in args.tools.split(",") if t.strip()] if args.tools else None
    records, meta, notes, min_date = collect_local(days=args.days, enabled_tools=tools, machine=meta)

    # Guard: if any folder raised PermissionError (e.g., macOS TCC), omit min_date so the
    # remote Go+SQLite server performs an additive UPSERT instead of deleting prior rows.
    partial = any(n.startswith("permission_denied:") for n in notes)
    payload = {
        "schema_version": 1,
        "machine": meta["id"],
        "label": meta["label"],
        "icon": meta["icon"],
        "days": args.days,
        "min_date": "" if partial else min_date,
        "notes": notes,
        "records": records,
    }
    url = args.url.rstrip("/") + "/api/ingest"
    raw = gzip.compress(json.dumps(payload, ensure_ascii=False).encode("utf-8"))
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
        with urllib.request.urlopen(req, timeout=args.timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            print(f"Pushed {len(records)} buckets from '{meta['id']}' -> {url} ({resp.status}): {body}")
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


def cmd_export(args):
    pricing = load_pricing(ROOT_DIR)
    doc = _load_or_collect(args, pricing)
    out_dir = os.path.abspath(args.out)
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    shutil.copytree(WEB_DIR, out_dir)
    data_dir = os.path.join(out_dir, "data")
    os.makedirs(data_dir, exist_ok=True)
    with open(os.path.join(data_dir, "usage.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Exported standalone static bundle ({len(doc['records'])} records) to {out_dir}")


def build_parser():
    p = argparse.ArgumentParser(prog="tokenglass", description="TokenGlass AI coding telemetry CLI")
    sub = p.add_subparsers(dest="command", required=True)

    sp = sub.add_parser("demo", help="Launch instant demo dashboard with synthetic 180d data")
    sp.add_argument("--host", default="127.0.0.1")
    sp.add_argument("--port", type=int, default=8765)
    sp.add_argument("--days", type=int, default=180)
    sp.add_argument("--open", action="store_true", help="Open browser automatically")
    sp.set_defaults(func=cmd_demo)

    sp = sub.add_parser("serve", help="Scan local CLI logs and launch dashboard server")
    sp.add_argument("--host", default="127.0.0.1")
    sp.add_argument("--port", type=int, default=8765)
    sp.add_argument("--days", type=int, default=180)
    sp.add_argument("--demo", action="store_true", help="Use synthetic demo data")
    sp.add_argument("--input", help="Serve an existing TokenGlass JSON file")
    sp.add_argument("--tools", help="Comma-separated collectors: claude-code,codex,gemini-cli,opencode")
    sp.add_argument("--machine-id", help="Override local machine id")
    sp.add_argument("--machine-label", help="Override local machine display label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--open", action="store_true")
    sp.set_defaults(func=cmd_serve)

    sp = sub.add_parser("scan", help="Scan local logs and print summary or write JSON")
    sp.add_argument("--days", type=int, default=180)
    sp.add_argument("--demo", action="store_true")
    sp.add_argument("--tools", help="Comma-separated collectors")
    sp.add_argument("--machine-id")
    sp.add_argument("--machine-label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--out", help="Write canonical TokenGlass v1 JSON to path")
    sp.add_argument("--pretty", action="store_true")
    sp.set_defaults(func=cmd_scan)

    sp = sub.add_parser("push", help="Push local telemetry to a TokenGlass Go+SQLite server")
    sp.add_argument("--url", required=True, help="Remote server base URL (e.g. https://stats.example.com)")
    sp.add_argument("--token", help="Bearer ingest token (prefer --token-file or TOKENGLASS_TOKEN)")
    sp.add_argument("--token-file", help="Path to file containing Bearer token")
    sp.add_argument("--days", type=int, default=180)
    sp.add_argument("--tools", help="Comma-separated collectors")
    sp.add_argument("--machine-id")
    sp.add_argument("--machine-label")
    sp.add_argument("--machine-icon", choices=["macbook", "macmini", "linux", "cloud", "aws"])
    sp.add_argument("--timeout", type=int, default=30)
    sp.set_defaults(func=cmd_push)

    sp = sub.add_parser("import-ccusage", help="Import `ccusage daily --json` (file or '-')")
    sp.add_argument("source", nargs="?", default="-", help="JSON file path or '-' for stdin")
    sp.add_argument("--days", type=int, default=180)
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
    sp.add_argument("--days", type=int, default=180)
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
    args.func(args)


if __name__ == "__main__":
    main()
