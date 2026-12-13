"""Public AI coding CLI log collectors for TokenGlass."""

import datetime
import platform
import re
from collections import defaultdict

from . import claude_code, codex, gemini_cli, opencode
from .common import (LOCAL_TZ, collector_error, finalize_events, finalize_records, new_bucket, session_chain)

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


def collect_local_full(days=180, home_dir=None, enabled_tools=None, machine=None, include_titles=True):
    now = datetime.datetime.now(LOCAL_TZ)
    start = (now - datetime.timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    min_date, min_ts = start.date().isoformat(), int(start.timestamp())
    buckets, events, sessions, notes = defaultdict(new_bucket), defaultdict(new_bucket), {}, []
    for name in enabled_tools or COLLECTORS:
        fn = COLLECTORS.get(name)
        if not fn:
            notes.append("collector_error:unknown_collector")
            continue
        try:
            fn(buckets, min_ts, notes, home_dir=home_dir, events=events, sessions=sessions,
               include_titles=include_titles)
        except (OSError, TypeError, ValueError, OverflowError, AttributeError) as exc:
            collector_error(notes, name, exc)

    meta = machine or detect_local_machine()
    records = finalize_records(buckets, min_date)
    events = finalize_events(events, min_ts)
    for rows in (records, events):
        for rec in rows:
            rec.update(machine=meta["id"], machine_label=meta["label"])
    return dict(records=records, events=events, sessions=session_chain(sessions, (e["sid"] for e in events)),
                meta=meta, notes=sorted(set(notes)), min_date=min_date, min_ts=min_ts)


def collect_local(days=180, home_dir=None, enabled_tools=None, machine=None, include_titles=True):
    """Keep the original daily-only return signature for existing callers."""
    result = collect_local_full(days, home_dir, enabled_tools, machine, include_titles)
    return result["records"], result["meta"], result["notes"], result["min_date"]
