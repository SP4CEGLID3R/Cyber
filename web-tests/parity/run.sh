#!/bin/sh
# Test zgodności Python ↔ JS. Użycie: sh run.sh [katalog_danych|-]   (domyślnie: czyste dane)
set -e
cd "$(dirname "$0")"
SRC="${1:--}"
OUT="${TMPDIR:-/tmp}/cq-parity"
mkdir -p "$OUT"
export TZ=Europe/Warsaw
node -e "import('./scenario.mjs').then(m => process.stdout.write(JSON.stringify(m.default)))" > "$OUT/scenario.json"
python3 run_py.py "$OUT/scenario.json" "$SRC" > "$OUT/py.json"
node run_js.mjs "$OUT/scenario.json" "$SRC" > "$OUT/js.json"
node compare.mjs "$OUT/scenario.json" "$OUT/py.json" "$OUT/js.json"
