"""Sprawdzanie linków w treści kursu (lekcje, plan, słowniczek, README) → raport Markdown.

Użycie:  python3 tools/check_links.py [plik_raportu.md]

Nic nie zmienia w plikach — tylko raport. Kategorie:
  ❌ nie działa (404/410, brak domeny, brak repozytorium),
  ↪️ przekierowanie na stronę główną albo inną domenę (strona mogła zniknąć),
  ❓ nie dało się sprawdzić automatycznie (blokada antybotowa, limit zapytań, timeout, błąd serwera),
  ✅ działa.
Linki-przykłady w komendach (w `kodzie`) i adresy z labów (IP, localhost, example.com) są pomijane.
Wyszukiwania YouTube są poprawne z założenia (sprawdzany jest tylko format); konkretne filmy (watch?v=)
są osobno wypisane, bo zasada kursu to „kanał albo wyszukiwanie”.
"""
from __future__ import annotations

import difflib
import os
import re
import subprocess
import sys
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

import requests

ROOT = Path(__file__).resolve().parent.parent
SOURCES = sorted((ROOT / "cyberquest" / "lessons").glob("*.md")) + sorted((ROOT / "cyberquest" / "reference").glob("*.md")) + [
    ROOT / "cyberquest" / "plan_gen.py", ROOT / "cyberquest" / "course.py", ROOT / "README.md"]
URL_RE = re.compile(r"https?://[^\s)>\"'`|\]}]+")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
SKIP_HOSTS = {"localhost", "127.0.0.1", "example.com", "example.org", "www.example.com", "attacker.com", "evil.com",
              "target.com", "victim.com"}
GITHUB_NON_REPO = {"new", "settings", "features", "topics", "explore", "marketplace", "orgs", "login", "about"}
SITEMAPS = {  # strony, dla których z mapy witryny da się podpowiedzieć nowy adres
    "book.hacktricks.wiki": "https://hacktricks.wiki/en/sitemap.xml",
    "hacktricks.wiki": "https://hacktricks.wiki/en/sitemap.xml",
    "www.thehacker.recipes": "https://www.thehacker.recipes/sitemap.xml",
    "thehacker.recipes": "https://www.thehacker.recipes/sitemap.xml",
}


def extract() -> dict[str, list[tuple[str, int, str]]]:
    """url → [(plik, linia, rodzaj)]; rodzaj: źródło | link w treści | plan | inne."""
    found: dict[str, list[tuple[str, int, str]]] = defaultdict(list)
    for f in SOURCES:
        in_code = False
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if line.strip().startswith("```"):
                in_code = not in_code
                continue
            if in_code:
                continue
            code_spans = [m.span() for m in re.finditer(r"`[^`]*`", line)]
            for m in URL_RE.finditer(line):
                if any(a <= m.start() < b for a, b in code_spans):
                    continue
                url = m.group(0).rstrip(".,;:!?”’")
                host = (urlparse(url).hostname or "").lower()
                if "." not in host or host in SKIP_HOSTS or re.fullmatch(r"[\d.]+", host) or "{" in url:
                    continue
                if f.suffix == ".py":
                    kind = "plan"
                elif re.match(r"\s*- [^:|]+:.*\|\s*https?://", line) or re.match(r"\s*- [^|]+\|\s*https?://", line):
                    kind = "źródło"
                else:
                    kind = "link w treści"
                found[url].append((str(f.relative_to(ROOT)), n, kind))
    return found


_host_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)


def _http(url: str) -> dict:
    host = urlparse(url).hostname or ""
    with _host_locks[host]:  # jedno zapytanie naraz na domenę, z przerwą — bez zalewania serwerów
        res: dict = {}
        for attempt in range(2):
            try:
                r = requests.get(url, headers={"User-Agent": UA, "Accept-Language": "pl,en;q=0.8"}, timeout=25,
                                 allow_redirects=True, stream=True)
                res = {"status": r.status_code, "final": r.url}
                r.close()
                if r.status_code in (429, 503) and attempt == 0:
                    time.sleep(4)
                    continue
                break
            except requests.exceptions.ConnectionError as e:
                msg = str(e)
                res = {"status": None, "error": "brak domeny (DNS)" if "Name or service not known" in msg
                       or "NameResolutionError" in msg or "nodename" in msg else "błąd połączenia"}
            except requests.exceptions.Timeout:
                res = {"status": None, "error": "timeout"}
            except requests.exceptions.RequestException as e:
                res = {"status": None, "error": type(e).__name__}
        time.sleep(0.4)
        return res


def _github(url: str) -> dict | None:
    p = [x for x in urlparse(url).path.split("/") if x]
    if len(p) < 2 or p[0] in GITHUB_NON_REPO:  # strony GitHuba poza repozytoriami: sieć sesji je blokuje
        return {"status": None, "error": "GitHub (strona poza repozytorium) — do sprawdzenia w przeglądarce"}
    repo = f"https://github.com/{p[0]}/{p[1].removesuffix('.git')}"
    try:
        out = subprocess.run(["git", "ls-remote", repo, "HEAD"], capture_output=True, text=True, timeout=30,
                             env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    except subprocess.TimeoutExpired:
        return {"status": None, "error": "timeout (git)"}
    if out.returncode == 0 and out.stdout.strip():
        extra = len(p) > 2 and p[2] not in ("", "releases", "issues", "wiki")
        return {"status": 200, "final": url, "note": "repozytorium istnieje" + ("; ścieżki w repo nie sprawdzono" if extra else "")}
    return {"status": 404, "final": url, "note": "repozytorium nie istnieje albo jest prywatne"}


def check(url: str) -> dict:
    u = urlparse(url)
    host = (u.hostname or "").lower()
    if host in ("www.youtube.com", "youtube.com", "m.youtube.com") and u.path == "/results":
        return {"cat": "yt-search"}
    if host in ("www.youtube.com", "youtube.com", "youtu.be") and (u.path == "/watch" or host == "youtu.be"):
        r = _http(url)
        r["cat"] = "yt-video"
        return r
    if host == "github.com":
        r = _github(url)
        r["cat"] = classify(url, r)
        return r
    r = _http(url)
    r["cat"] = classify(url, r)
    return r


def classify(url: str, r: dict) -> str:
    st = r.get("status")
    if st is None:
        return "bad" if r.get("error") == "brak domeny (DNS)" else "unknown"
    if st in (404, 410):
        return "bad"
    if st in (401, 403, 429) or st >= 500:
        return "unknown"
    if st >= 400:
        return "bad"
    a, b = urlparse(url), urlparse(r.get("final") or url)
    if (b.hostname or "").startswith("login."):  # strona wymaga zalogowania (np. klucz BitLocker) — to poprawne
        return "ok"
    ha, hb = (a.hostname or "").removeprefix("www."), (b.hostname or "").removeprefix("www.")
    if a.path.strip("/") and not b.path.strip("/"):
        return "redirect"
    if ha != hb and not hb.endswith("." + ha) and not ha.endswith("." + hb):
        return "redirect"
    return "ok"


_sitemaps: dict[str, list[str]] = {}


def suggest(url: str) -> list[str]:
    """Propozycje zamienników z mapy witryny (tylko te, które odpowiadają 200)."""
    host = (urlparse(url).hostname or "").lower()
    sm = SITEMAPS.get(host)
    if not sm:
        return []
    if sm not in _sitemaps:
        try:
            xml = requests.get(sm, headers={"User-Agent": UA}, timeout=30).text
            _sitemaps[sm] = re.findall(r"<loc>([^<]+)</loc>", xml)
        except requests.RequestException:
            _sitemaps[sm] = []
    cands = _sitemaps[sm]
    path = urlparse(url).path.replace("/index.html", "").replace(".html", "").strip("/")
    keys = {c: urlparse(c).path.replace("/index.html", "").replace(".html", "").strip("/") for c in cands}
    last = path.split("/")[-1]
    scored = sorted(cands, key=lambda c: (
        -(keys[c].split("/")[-1] == last),
        -difflib.SequenceMatcher(None, path, keys[c]).ratio()))
    out = []
    for c in scored[:4]:
        if difflib.SequenceMatcher(None, path, keys[c]).ratio() < 0.45 and keys[c].split("/")[-1] != last:
            continue
        r = _http(c)
        if r.get("status") == 200:
            out.append(c)
        if len(out) == 2:
            break
    return out


def where(locs: list[tuple[str, int, str]], limit: int = 4) -> str:
    s = ", ".join(f"`{f.split('/')[-1]}:{n}`" for f, n, _ in locs[:limit])
    return s + (f" i {len(locs) - limit} więcej" if len(locs) > limit else "")


def main() -> None:
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "raport-linkow.md"
    found = extract()
    urls = sorted(found)
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=12) as ex:
        results = dict(zip(urls, ex.map(check, urls)))
    by = defaultdict(list)
    for u in urls:
        by[results[u]["cat"]].append(u)
    for u in by["bad"]:
        results[u]["suggest"] = suggest(u)

    uses = sum(len(v) for v in found.values())
    L = ["# Raport linków — Cyber Quest", "",
         f"Sprawdzono {len(urls)} unikalnych adresów ({uses} wystąpień) w lekcjach, planie, słowniczku i README "
         f"w {time.time() - t0:.0f} s. Skrypt niczego nie zmienia — poprawki dopiero po akceptacji.", "",
         "| Wynik | Liczba |", "|---|---|",
         f"| ❌ Nie działa | {len(by['bad'])} |",
         f"| ↪️ Przekierowanie na stronę główną / inną domenę | {len(by['redirect'])} |",
         f"| ❓ Nie dało się sprawdzić automatycznie | {len(by['unknown'])} |",
         f"| ✅ Działa | {len(by['ok'])} |",
         f"| 🔎 Wyszukiwania YouTube (format poprawny) | {len(by['yt-search'])} |",
         f"| 🎬 Konkretne filmy YouTube (wbrew zasadzie „kanał albo wyszukiwanie”) | {len(by['yt-video'])} |", ""]

    def section(title: str, items: list[str], show_sugg: bool = False, show_final: bool = False) -> None:
        if not items:
            return
        L.extend([f"## {title}", ""])
        for u in sorted(items, key=lambda x: (-len(found[x]), x)):
            r = results[u]
            why = r.get("note") or (f"HTTP {r['status']}" if r.get("status") else r.get("error", ""))
            line = f"- {u} — {why}; {len(found[u])}× ({where(found[u])})"
            if show_final and r.get("final") and r["final"] != u:
                line += f"\n  - trafia na: {r['final']}"
            if show_sugg:
                for s in r.get("suggest", []):
                    line += f"\n  - propozycja: {s}"
                if not r.get("suggest"):
                    line += "\n  - propozycja: brak automatycznej — do znalezienia ręcznie"
            L.append(line)
        L.append("")

    section("❌ Nie działa", by["bad"], show_sugg=True)
    section("↪️ Przekierowanie (strona mogła zniknąć albo zmienić adres)", by["redirect"], show_final=True)
    section("🎬 Konkretne filmy YouTube", by["yt-video"])
    if by["unknown"]:
        L.extend(["## ❓ Nie dało się sprawdzić automatycznie", "",
                  "Te serwisy blokują automatyczne zapytania (ochrona antybotowa albo limit zapytań). To nie znaczy, "
                  "że link nie działa — do sprawdzenia w przeglądarce.", ""])
        per_host = defaultdict(list)
        for u in by["unknown"]:
            per_host[urlparse(u).hostname].append(u)
        for host, us in sorted(per_host.items(), key=lambda kv: -len(kv[1])):
            reasons = sorted({f"HTTP {results[u]['status']}" if results[u].get("status") else results[u].get("error", "?") for u in us})
            L.append(f"### {host} — {len(us)} ({', '.join(reasons)})")
            L.extend(f"- {u} ({where(found[u], 2)})" for u in sorted(us))
            L.append("")
    out_path.write_text("\n".join(L) + "\n", encoding="utf-8")
    print(f"raport: {out_path}")
    print({k: len(v) for k, v in by.items()})


if __name__ == "__main__":
    main()
