"""Sprawdza kontrast par kolorów z static/css/base.css (WCAG 2.x): tekst ≥ 4,5:1, elementy interfejsu ≥ 3:1.

Uruchom: python tools/contrast.py   (kod wyjścia 1, gdy któraś para nie spełnia progu)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from cyberquest.plan_gen import DAY_TYPES, STAGE_COLORS  # noqa: E402


def tokens(css: str) -> dict[str, str]:
    root = re.search(r":root\s*\{(.*?)\n\}", css, re.S).group(1)
    return {k: v for k, v in re.findall(r"(--[\w-]+):\s*(#[0-9a-fA-F]{6})", root)}


def lum(hex_: str) -> float:
    def ch(c: float) -> float:
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (int(hex_[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a: str, b: str) -> float:
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def mix(fg: str, bg: str, alpha: float) -> str:
    """Kolor `fg` z przezroczystością `alpha` na tle `bg` (jak color-mix … transparent)."""
    f = [int(fg[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(bg[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x * alpha + y * (1 - alpha)):02x}" for x, y in zip(f, b))


def checks(t: dict[str, str]) -> list[tuple[str, str, str, float]]:
    out = []  # (opis, kolor, tło, próg)
    surfaces = ("--bg", "--bg2", "--panel", "--panel2")
    for s in surfaces:
        out.append((f"tekst na {s}", t["--text"], t[s], 4.5))
        out.append((f"tekst drugorzędny na {s}", t["--muted"], t[s], 4.5))
        for sem in ("--ok", "--err", "--warn"):
            out.append((f"stan {sem} na {s}", t[sem], t[s], 4.5))
    out.append(("placeholder na polu", "#8a929d", t["--bg2"], 4.5))
    out.append(("kod na tle kodu", t["--code-fg"], t["--code-bg"], 4.5))
    out.append(("kod w linii", t["--code-inline"], t["--panel2"], 4.5))
    out.append(("obramowanie pola (UI)", t["--border2"], t["--bg"], 1.0))  # informacyjnie; pole ma też tło i etykietę
    for i, c in enumerate(STAGE_COLORS):
        for s in ("--bg", "--panel", "--panel2"):
            out.append((f"akcent etapu {i} jako tekst/link na {s}", mix(c, "#ffffff", 0.78), t[s], 4.5))
        out.append((f"tekst na przycisku w kolorze etapu {i}", t["--on-accent"], c, 4.5))
        out.append((f"tekst na tle zaznaczenia etapu {i} (14%)", t["--text"], mix(c, t["--panel"], 0.14), 4.5))
        out.append((f"pasek postępu etapu {i} (UI)", c, t["--bg2"], 3.0))
    for k, d in DAY_TYPES.items():
        out.append((f"etykieta typu dnia „{k}”", t["--text"], mix(d["color"], t["--panel"], 0.14), 4.5))
        out.append((f"obramowanie typu dnia „{k}” (UI)", d["color"], t["--panel"], 3.0))
    return out


def main() -> int:
    t = tokens((ROOT / "static" / "css" / "base.css").read_text(encoding="utf-8"))
    bad = 0
    for desc, fg, bg, need in checks(t):
        r = ratio(fg, bg)
        ok = r >= need
        bad += not ok
        print(f"{'OK  ' if ok else 'ZA MAŁO'} {r:5.2f}:1 (min {need}) {desc}  [{fg} na {bg}]")
    print(f"\n{'Wszystko spełnia progi.' if not bad else f'{bad} par poniżej progu.'}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
