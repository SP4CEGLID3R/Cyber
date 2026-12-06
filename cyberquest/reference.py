"""Słowniczek pojęć i skrótów oraz opis flag narzędzi (pliki w `cyberquest/reference/`).

glossary.md:
    - SSH (Secure Shell) — Szyfrowane logowanie do zdalnego komputera.
    - stderr / strumień 2 — Wyjście z komunikatami o błędach.
  „TERMIN / odmiana / inna nazwa (rozwinięcie) — definicja”. Odmiany po „/” też są wyszukiwane w lekcji.

flags.md:
    ## find — szuka plików i katalogów
    - -type f — tylko zwykłe pliki
    - -size N — rozmiar (`c` = bajty, `k` = KiB)
  Drugi wyraz WIELKIMI LITERAMI (N, PLIK) = flaga bierze argument; małymi (`f`) = dokładnie ta wartość.
  Sekcja `## *` opisuje operatory powłoki (|, >, 2>/dev/null, &&).
"""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

REF_DIR = Path(__file__).resolve().parent / "reference"
SEP_RE = re.compile(r"\s+[—–]\s+")
CODE_RE = re.compile(r"`([^`\n]+)`")


class RefError(ValueError):
    pass


def parse_glossary(text: str) -> list[dict]:
    out = []
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith(">"):
            continue
        if not line.startswith("- "):
            raise RefError(f"glossary.md:{n}: oczekiwano „- TERMIN — definicja”")
        parts = SEP_RE.split(line[2:], maxsplit=1)
        if len(parts) != 2 or not parts[1].strip():
            raise RefError(f"glossary.md:{n}: brak „ — definicji”")
        head, definition = parts
        full = ""
        m = re.match(r"^(.*?)\s*\(([^)]*)\)\s*$", head)
        if m:
            head, full = m.group(1), m.group(2).strip()
        forms = [f.strip() for f in head.split(" / ") if f.strip()]
        out.append({"term": forms[0], "aliases": forms[1:], "full": full, "def": definition.strip()})
    return out


def parse_flags(text: str) -> dict:
    tools: dict[str, dict] = {}
    cur = None
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.rstrip()
        if not line.strip() or line.startswith("# ") or line.strip().startswith(">"):
            continue
        if line.startswith("## "):
            parts = SEP_RE.split(line[3:].strip(), maxsplit=1)
            name = parts[0].strip()
            cur = tools.setdefault(name, {"desc": parts[1].strip() if len(parts) > 1 else "", "flags": []})
            continue
        if cur is None or not line.startswith("- "):
            raise RefError(f"flags.md:{n}: oczekiwano „## narzędzie” albo „- -flaga — opis”")
        parts = SEP_RE.split(line[2:], maxsplit=1)
        if len(parts) != 2:
            raise RefError(f"flags.md:{n}: brak „ — opisu”")
        spec, desc = parts[0].strip().strip("`"), parts[1].strip()
        words = spec.split(" ", 1)
        flag, arg = words[0], (words[1].strip() if len(words) > 1 else "")
        entry = {"flag": flag, "desc": desc}
        if arg:
            if re.fullmatch(r"[A-ZĄĆĘŁŃÓŚŹŻ_]+", arg):
                entry["arg"] = arg          # dowolna wartość
            else:
                entry["literal"] = arg      # dokładnie ta wartość
        cur["flags"].append(entry)
    return tools


@lru_cache(maxsize=1)
def load() -> dict:
    g = REF_DIR / "glossary.md"
    f = REF_DIR / "flags.md"
    return {"glossary": parse_glossary(g.read_text(encoding="utf-8")) if g.exists() else [],
            "flags": parse_flags(f.read_text(encoding="utf-8")) if f.exists() else {}}


def tool_of(cmd: str, flags: dict) -> str | None:
    """Narzędzie z początku komendy (pomija `sudo` i prompt), o ile jest w opisie flag."""
    cmd = re.sub(r"^\s*(?:\$|#|PS(?: [^>]*)?>|C:\\[^>]*>)\s+", "", cmd.strip())
    toks = cmd.split()
    while toks and toks[0] in ("sudo",):
        toks = toks[1:]
    if not toks:
        return None
    two = " ".join(toks[:2])
    if two in flags:
        return two
    name = toks[0].rsplit("/", 1)[-1]
    for key in flags:
        if key != "*" and key.lower() == name.lower():
            return key
    return None


def commands_in(texts: list[str], flags: dict) -> list[str]:
    """Komendy z `kodu w tekście`, które umiemy objaśnić (znane narzędzie, z argumentem albo flagą)."""
    out: list[str] = []
    for t in texts:
        for m in CODE_RE.finditer(t or ""):
            c = m.group(1).strip()
            if " " in c and tool_of(c.split("|")[0], flags) and c not in out:
                out.append(c)
    return out
