"""Zamienia log budowania/testów na zwięzłe adnotacje GitHub (najwyżej 10 na krok, po jednej na plik)."""
import re
import sys
from pathlib import Path

ROOT = str(Path(__file__).resolve().parents[2]) + "/"
log = re.sub(r"\x1b\[[0-9;]*m", "", Path(sys.argv[1]).read_text(errors="replace"))
found: dict[str, list[tuple[str, str]]] = {}
for line in log.splitlines():
    m = re.match(r"^\s*(/[^:]+):(\d+)(?::\d+)?: (?:fatal )?error: (.*)", line)
    m2 = re.search(r"(?:✘|✖) (.*?) at (\S+?\.swift):(\d+)(?::\d+)?: (.*)", line)
    if m:
        f, n, msg = m[1].replace(ROOT, ""), m[2], m[3]
    elif m2:
        f, n, msg = m2[2], m2[3], f"{m2[1]}: {m2[4]}"
    elif re.match(r"^\s*(✖ |not ok |error: |xcodebuild: error|Fatal error|.*AssertionError|\s*[+-] (actual|expected))", line) or "Terminating app" in line or "Fatal error" in line:
        f, n, msg = "", "1", line.strip()
    else:
        continue
    row = (n, msg[:2500])
    if row not in found.setdefault(f, []):
        found[f].append(row)
esc = lambda s: s.replace("%", "%25").replace("\r", "").replace("\n", "%0A")
if not found:
    found[""] = [("1", "\n".join(log.splitlines()[-25:])[-3000:])]
for f, rows in list(found.items())[:10]:
    text = "\n".join(f"{n}: {m}" for n, m in rows[:25])
    where = f"file={f},line={rows[0][0]}" if f else "title=log"
    print(f"::error {where}::{esc(text[:20000])}")
