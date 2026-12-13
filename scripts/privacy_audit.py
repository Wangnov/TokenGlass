#!/usr/bin/env python3
"""Pre-publish privacy & anti-leak audit for TokenGlass.

Scans tracked source files for accidental personal paths, private IP addresses,
emails, live tokens, SQLite databases, or private internal hostnames.
Exits non-zero if any violation is detected.
"""

import hashlib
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
]


# Compare whole words and hyphenated host names without publishing the denylist.
PRIVATE_DIGESTS = {
    "c5cfa1e541e2794514faaae3a336bcb6784d6e1118f724f081536f3ab0b392be",
    "036e6d2aec141d89487ed3bff6071ed6342db4f2aae9796f43cab6d9b0ef789d",
    "d10426fe8aae9f9b675f4fb488358a07b86d53677cbdfdeb50690de38465ba93",
    "12713fde50b72c62031c1685fc0012c40558c94fc1df65dabe5bfcd7f696e0cf",
    "6956e1dffd6851cfa0b5461772d12f1dd7d22676f5eee2aad3ae7c0b630d5c80",
    "28d79d50ff515a797803c4d5297b8feb12e0bbdb60fd38441aba6ffaf42a0b5f",
    "1b6405d1ef5a816105210b20a8f0fc129869a25876e45c0891e4f6d972bf74c2",
    "09cf980b5ff304ac11b7f6d2c5c263da2a867425798ef5cc5d2ebcf55c4fcd23",
    "693b286515bd1dd00865e7b60e4e53556537bbe4b1cc90ab608d94eb7c56fdc6",
    "8db59feb4d217f26c79d6e76eea6ff80398e8b823e376bb783be870a96cab9e7",
}


NAME_PART = re.compile(r"-[a-z0-9]+\b", re.I)


def private_name(line):
    for word in re.finditer(r"\b[a-z0-9]+\b", line, re.I):
        name = word.group()
        for _ in range(3):
            if hashlib.sha256(name.lower().encode()).hexdigest() in PRIVATE_DIGESTS:
                return name
            part = NAME_PART.match(line, word.start() + len(name))
            if not part:
                break
            name += part.group()
    return None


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
                        if private_name(line):
                            findings.append((rel, lineno, "Private brand/host leak", "[redacted]"))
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
