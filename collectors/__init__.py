"""Public AI coding CLI log collectors for TokenGlass."""

import datetime
import os
import platform
import re
from collections import defaultdict

from . import claude_code, codex, gemini_cli, opencode
from .common import LOCAL_TZ, finalize_records, new_bucket

COLLECTORS = {
    "claude-code": claude_code.collect,
    "codex": codex.collect,
    "gemini-cli": gemini_cli.collect,
    "opencode": opencode.collect,
}


def detect_local_machine(machine_id=None, machine_label=None, machine_icon=None):
    """Detect clean machine id, display label, and icon key."""
    sys_name = platform.system().lower()
    raw_host = platform.node().split(".")[0] or "local"
    clean_id = machine_id or re.sub(r"[^a-zA-Z0-9_-]+", "-", raw_host.lower()).strip("-") or "local"

    if machine_icon:
        icon = machine_icon
    elif sys_name == "darwin":
        icon = "macmini" if "mini" in clean_id or "studio" in clean_id else "macbook"
    elif sys_name == "linux":
        icon = "cloud" if any(k in clean_id for k in ("aws", "ec2", "gcp", "cloud", "vps", "ip-")) else "linux"
    else:
        icon = "linux"

    if machine_label:
        label = machine_label
    elif sys_name == "darwin":
        label = "Mac mini" if icon == "macmini" else "MacBook"
    elif icon == "cloud":
        label = "Cloud Server"
    else:
        label = "Linux Workstation"

    return {"id": clean_id, "label": label, "icon": icon}


def collect_local(days=180, home_dir=None, enabled_tools=None, machine=None):
    """Scan local AI coding CLI logs and return (records, machine_meta, notes, min_date)."""
    now = datetime.datetime.now(LOCAL_TZ)
    cutoff_dt = now - datetime.timedelta(days=days)
    cutoff_ts = cutoff_dt.timestamp()
    min_date = (now - datetime.timedelta(days=days - 1)).strftime("%Y-%m-%d")

    buckets = defaultdict(new_bucket)
    notes = []
    tools = enabled_tools or list(COLLECTORS.keys())

    for name in tools:
        fn = COLLECTORS.get(name)
        if fn is None:
            notes.append(f"unknown_collector:{name}")
            continue
        fn(buckets, cutoff_ts, notes, home_dir=home_dir)

    meta = machine or detect_local_machine()
    records = finalize_records(buckets, min_date)
    for rec in records:
        rec["machine"] = meta["id"]
        rec["machine_label"] = meta["label"]

    return records, meta, notes, min_date
