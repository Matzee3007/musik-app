#!/usr/bin/env python3
"""Format changed project files from Codex edit events."""

import json
import re
import subprocess
import sys
from pathlib import Path


MODE = sys.argv[1]
ROOT = Path(__file__).resolve().parents[2]
EVENT = json.load(sys.stdin)
INPUT = EVENT.get("tool_input") or {}
paths = []

if isinstance(INPUT.get("file_path"), str):
    paths.append(INPUT["file_path"])
command = INPUT.get("command")
if isinstance(command, str):
    for line in command.splitlines():
        match = re.match(r"\*\*\* (?:Update|Add|Delete) File: (.+)$", line)
        if match:
            paths.append(match.group(1).strip())
            continue
        match = re.match(r"\+\+\+ (?:[ab]/)?(.+)$", line)
        if match and match.group(1) != "/dev/null":
            paths.append(match.group(1).strip())

extensions = {
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".json",
    ".css",
    ".yml",
    ".yaml",
}
files = []
for raw in paths:
    path = Path(raw)
    if not path.is_absolute():
        path = Path(EVENT.get("cwd") or ROOT) / path
    path = path.resolve()
    if path == ROOT or ROOT not in path.parents or path.suffix not in extensions or not path.is_file():
        continue
    if path not in files:
        files.append(path)

for path in files:
    subprocess.run(
        ["npx", "--no-install", "prettier", "--write", "--log-level", "warn", str(path)],
        cwd=ROOT,
        check=True,
    )
    if path.suffix in {".ts", ".tsx", ".js", ".mjs"}:
        subprocess.run(["npx", "--no-install", "eslint", str(path)], cwd=ROOT, check=True)
