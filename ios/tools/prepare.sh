#!/bin/sh
# Przygotowuje zasoby aplikacji iPhone: dane lekcji (Python) i silnik JS (Node) → ios/Generated/
set -e
cd "$(dirname "$0")/../.."
python3 tools/build_web.py --out web
node ios/tools/build_engine.mjs --data web/data --out ios/Generated
