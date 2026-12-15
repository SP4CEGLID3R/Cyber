"""Buduje wersję web Cyber Quest (Firebase Hosting) do katalogu web/.

    python3 tools/build_web.py            # → web/
    python3 tools/build_web.py --out DIR

Python służy tu tylko jako narzędzie budujące: lekcje, słowniczek i domyślny plan
zamieniane są na pliki JSON, a cała aplikacja działa potem w przeglądarce.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cyberquest import lessons, plan_gen, reference  # noqa: E402

STATIC = ROOT / "static"
OVERLAY = ROOT / "web-src"
SDK_URL = re.compile(r"https://www\.gstatic\.com/firebasejs/[\d.]+/(firebase-[a-z]+\.js)")


def dump(path: Path, data) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")
    return len(text.encode())


def lessons_json() -> dict:
    lib = lessons.load_library()
    # klucze dni to krotki (tydzień, dzień) — w JSON zapisane jako "53|pon"
    return {
        "weeks": {str(k): v for k, v in lib["weeks"].items()},
        "days": {f"{w}|{d}": v for (w, d), v in lib["days"].items()},
    }


def build_index(out: Path) -> None:
    html = (STATIC / "index.html").read_text(encoding="utf-8")
    old = '<script type="module" src="/static/js/app.js"></script>'
    if old not in html:
        raise SystemExit("index.html: nie znaleziono skryptu app.js")
    html = html.replace(old, '<script type="module" src="/static/web/boot.js"></script>')
    html = html.replace("<title>Cyber Quest</title>",
                        '<title>Cyber Quest</title>\n  <link rel="stylesheet" href="/static/web/web.css">')
    (out / "index.html").write_text(html, encoding="utf-8")


def build_sw(out: Path) -> None:
    """Service worker wersji web: ta sama powłoka offline + dane lekcji i SDK Firebase."""
    files = sorted(p.relative_to(out).as_posix() for p in out.rglob("*")
                   if p.is_file() and p.name not in {"sw.js"} and not p.name.startswith("."))
    digest = hashlib.sha256()
    for f in files:
        digest.update(f.encode())
        digest.update((out / f).read_bytes())
    version = digest.hexdigest()[:12]
    shell = ["/"] + ["/" + f for f in files if f != "index.html"]
    sw = f"""// Service worker Cyber Quest (wersja web) — generowany przez tools/build_web.py
const CACHE = 'cyber-quest-web-{version}';
const SHELL = {json.dumps(shell, indent=0)};

self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
}});

self.addEventListener('activate', (e) => {{
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
}});

self.addEventListener('fetch', (e) => {{
  const url = new URL(e.request.url);
  // tylko własne pliki aplikacji; logowanie (/__/) i baza Firebase idą zawsze do sieci
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  e.respondWith(fetch(e.request).then((res) => {{
    if (res.ok) {{ const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }}
    return res;
  }}).catch(() => caches.match(e.request, {{ ignoreSearch: true }}).then((r) => r || caches.match('/'))));
}});
"""
    (out / "sw.js").write_text(sw, encoding="utf-8")


def build(out: Path) -> dict:
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    shutil.copytree(STATIC, out / "static", ignore=shutil.ignore_patterns("sw.js", "index.html", "manifest.webmanifest"))
    shutil.copytree(OVERLAY / "static", out / "static", dirs_exist_ok=True)
    # SDK Firebase importuje firebase-app.js z gstatic — podmieniamy na plik lokalny (działa offline)
    for js in (out / "static" / "vendor" / "firebase").glob("*.js"):
        text = js.read_text(encoding="utf-8")
        js.write_text(SDK_URL.sub(r"./\1", text), encoding="utf-8")
    shutil.copy2(STATIC / "manifest.webmanifest", out / "manifest.webmanifest")
    sizes = {
        "lessons.json": dump(out / "data" / "lessons.json", lessons_json()),
        "reference.json": dump(out / "data" / "reference.json", reference.load()),
        "plan-default.json": dump(out / "data" / "plan-default.json", plan_gen.generate_plan()),
    }
    build_index(out)
    build_sw(out)
    leftovers = [p for p in out.rglob("*.js") if "gstatic.com/firebasejs" in p.read_text(encoding="utf-8")]
    if leftovers:
        raise SystemExit(f"Zostały zdalne importy SDK: {leftovers}")
    return sizes


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "web")
    args = ap.parse_args()
    sizes = build(args.out)
    for name, n in sizes.items():
        print(f"  data/{name}: {n // 1024} KB")
    print(f"Gotowe: {args.out}")


if __name__ == "__main__":
    main()
