#!/usr/bin/env python3
"""Pre-publish privacy & anti-leak audit for TokenGlass.

Scans tracked source files for accidental personal paths, private IP addresses,
emails, live tokens, SQLite databases, or private internal hostnames.
Exits non-zero if any violation is detected.
"""

import os
import re
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SKIP_DIRS = {".git", "node_modules", "__pycache__", "dist", ".pytest_cache"}
SKIP_EXTS = {".woff2", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".pdf", ".zip", ".gz"}
FORBIDDEN_FILES = (".db", ".sqlite", ".sqlite3", ".token", ".env")

PATTERNS = [
    ("macOS home path", re.compile(r"/Users/[A-Za-z0-9._-]+/")),
    ("Linux user path", re.compile(r"/home/[A-Za-z0-9._-]+/")),
    ("Tailscale CGNAT IP", re.compile(r"\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b")),
    ("Tailscale MagicDNS", re.compile(r"\.tail[0-9a-f]+\.ts\.net\b", re.IGNORECASE)),
    ("Personal email", re.compile(r"[A-Za-z0-9._%+-]+@(?:gmail|outlook|icloud|qq|163|hotmail)\.com", re.IGNORECASE)),
    ("Private API key", re.compile(r"\b(?:sk-ant-|sk-proj-|ghp_|github_pat_)[A-Za-z0-9_-]{12,}\b")),
    ("Private brand/host leak", re.compile(r"\b(?:deltaecho|peelpear|agy-as|jp-aws-nrt)\b", re.IGNORECASE)),
]


def scan_repo(root):
    findings = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fname in filenames:
            full = os.path.join(dirpath, fname)
            rel = os.path.relpath(full, root)
            if rel == os.path.join("scripts", "privacy_audit.py"):
                continue

            low = fname.lower()
            if any(low.endswith(ext) for ext in FORBIDDEN_FILES):
                findings.append((rel, 0, "Forbidden secret/db file", fname))
                continue
            if any(low.endswith(ext) for ext in SKIP_EXTS):
                continue

            try:
                with open(full, "r", encoding="utf-8", errors="ignore") as f:
                    for lineno, line in enumerate(f, start=1):
                        for label, rx in PATTERNS:
                            m = rx.search(line)
                            if m:
                                findings.append((rel, lineno, label, m.group(0)))
            except OSError as exc:
                findings.append((rel, 0, "Read error", str(exc)))
    return findings


def main():
    findings = scan_repo(ROOT_DIR)
    if not findings:
        print("Privacy audit PASSED: 0 leaks detected.")
        return 0

    print(f"Privacy audit FAILED ({len(findings)} finding(s)):", file=sys.stderr)
    for rel, lineno, label, match in findings:
        loc = f"{rel}:{lineno}" if lineno else rel
        print(f"  - [{label}] {loc} -> {match!r}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
