"""Powtórki rozłożone w czasie — FSRS (wersja 4.5, domyślne wagi), bez zależności.

Karta = pytanie z lekcji (id jak w `questions.qid`: skrót z dnia i treści, więc edycja planu nie gubi historii).
Stan karty w `progress["srs"][qid]`:
    {"day": id dnia, "state": "learning"|"review"|"relearning", "s": stabilność (dni), "d": trudność (1–10),
     "due": ISO, "last": ISO, "ivl": dni (0 = krótki krok w minutach), "reps": n, "lapses": n}
Historia ocen w `progress["review_log"]`: [{"qid", "rating", "ts", "ctx", "ivl", "xp", "new"}].

Oceny: 1 = Nie pamiętam, 2 = Trudne, 3 = Dobrze, 4 = Łatwo.
„Nie pamiętam” wraca po 10 minutach (jeszcze w tej sesji), pozostałe oceny — za tyle dni, ile wyliczy FSRS
dla docelowej skuteczności 90%.
"""
from __future__ import annotations

import math
from datetime import datetime, timedelta

W = (0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367,
     1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755)
DECAY = -0.5
FACTOR = 19 / 81
RETENTION = 0.9
MAX_IVL = 36500
AGAIN_MINUTES = 10
RATINGS = (1, 2, 3, 4)
RATING_LABEL = {1: "Nie pamiętam", 2: "Trudne", 3: "Dobrze", 4: "Łatwo"}
GRADE_TO_RATING = {"wrong": 1, "partial": 2, "ok": 3, "note": 3}
SRS_KINDS = {"closed", "open", "cmd", "task", "note", "recall"}
XP_REVIEW = {1: 2, 2: 4, 3: 5, 4: 5}   # XP za powtórkę (raz dziennie na kartę)
DEFAULT_NEW_PER_DAY = 10


def _clamp_d(d: float) -> float:
    return min(10.0, max(1.0, d))


def retrievability(elapsed_days: float, s: float) -> float:
    return (1 + FACTOR * max(0.0, elapsed_days) / max(s, 0.01)) ** DECAY


def next_interval(s: float) -> int:
    ivl = s / FACTOR * (RETENTION ** (1 / DECAY) - 1)
    return int(min(MAX_IVL, max(1, round(ivl))))


def init_stability(g: int) -> float:
    return max(W[g - 1], 0.1)


def init_difficulty(g: int) -> float:
    return _clamp_d(W[4] - (g - 3) * W[5])


def next_difficulty(d: float, g: int) -> float:
    nd = d - W[6] * (g - 3)
    return _clamp_d(W[7] * W[4] + (1 - W[7]) * nd)  # powrót do średniej


def next_recall_stability(d: float, s: float, r: float, g: int) -> float:
    hard = W[15] if g == 2 else 1.0
    easy = W[16] if g == 4 else 1.0
    return s * (1 + math.exp(W[8]) * (11 - d) * s ** (-W[9]) * (math.exp(W[10] * (1 - r)) - 1) * hard * easy)


def next_forget_stability(d: float, s: float, r: float) -> float:
    sf = W[11] * d ** (-W[12]) * ((s + 1) ** W[13] - 1) * math.exp(W[14] * (1 - r))
    return min(sf, s)  # po zapomnieniu stabilność nie może wzrosnąć


def _parse(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(str(ts))
    except ValueError:
        return None


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def _outcomes(card: dict | None, now: datetime) -> dict[int, tuple[float, float, int]]:
    """Dla każdej oceny: (stabilność, trudność, odstęp w dniach; 0 = za 10 minut)."""
    out: dict[int, tuple[float, float, int]] = {}
    if not card or card.get("state", "new") == "new" or not card.get("s"):
        for g in RATINGS:
            out[g] = (init_stability(g), init_difficulty(g), 0 if g == 1 else next_interval(init_stability(g)))
    else:
        s, d = float(card["s"]), float(card["d"])
        last = _parse(card.get("last")) or now
        r = retrievability((now - last).total_seconds() / 86400, s)
        for g in RATINGS:
            nd = next_difficulty(d, g)
            ns = next_forget_stability(d, s, r) if g == 1 else next_recall_stability(d, s, r, g)
            out[g] = (ns, nd, 0 if g == 1 else next_interval(ns))
    # porządek odstępów: Trudne ≤ Dobrze < Łatwo
    h_, g_, e_ = out[2][2], out[3][2], out[4][2]
    h_ = min(h_, g_)
    g_ = max(g_, h_ + 1)
    e_ = max(e_, g_ + 1)
    out[2] = (*out[2][:2], h_)
    out[3] = (*out[3][:2], g_)
    out[4] = (*out[4][:2], e_)
    return out


def review(card: dict | None, rating: int, now: datetime, day_id: str = "") -> dict:
    """Nowy stan karty po ocenie."""
    if rating not in RATINGS:
        raise ValueError("Ocena musi być 1–4")
    card = dict(card or {})
    was_new = card.get("state", "new") == "new" or not card.get("s")
    s, d, ivl = _outcomes(card, now)[rating]
    if rating == 1:
        card["state"] = "learning" if was_new else "relearning"
        if not was_new:
            card["lapses"] = int(card.get("lapses", 0)) + 1
        due = now + timedelta(minutes=AGAIN_MINUTES)
    else:
        card["state"] = "review"
        due = now + timedelta(days=ivl)
    card.update({"s": round(s, 4), "d": round(d, 4), "ivl": ivl, "due": _iso(due), "last": _iso(now),
                 "reps": int(card.get("reps", 0)) + 1})
    if day_id:
        card["day"] = day_id
    card.setdefault("lapses", 0)
    return card


def is_due(card: dict, now: datetime) -> bool:
    due = _parse(card.get("due"))
    if due is None:
        return True
    if int(card.get("ivl", 0)) == 0:      # krótki krok (10 minut) — co do minuty
        return due <= now
    return due.date() <= now.date()       # zwykła powtórka — cały dzień, w którym przypada


def interval_label(ivl_days: int) -> str:
    if ivl_days <= 0:
        return f"za {AGAIN_MINUTES} min"
    if ivl_days == 1:
        return "jutro"
    if ivl_days < 14:
        return f"za {ivl_days} dni"
    if ivl_days < 60:
        w = round(ivl_days / 7)
        return f"za {w} tyg."
    if ivl_days < 365:
        return f"za {round(ivl_days / 30)} mies."
    y = round(ivl_days / 365, 1)
    return f"za {str(y).rstrip('0').rstrip('.')} r."


def preview(card: dict | None, now: datetime) -> dict:
    """Etykiety „kiedy wróci” dla przycisków 1–4."""
    return {str(g): interval_label(o[2]) for g, o in _outcomes(card, now).items()}


# ------------------------------------------------------------ integracja z odpowiedziami ----
def on_answer(progress: dict, qid: str, day_id: str, kind: str, grade: str, now: datetime) -> dict | None:
    """Odpowiedź w lekcji/utrwaleniu/powtórce tygodnia trafia do powtórek.
    Nowa karta dostaje pierwszą ocenę; karta jeszcze niewymagalna zmienia termin tylko przy błędzie."""
    if kind not in SRS_KINDS or grade not in GRADE_TO_RATING:
        return None
    rating = GRADE_TO_RATING[grade]
    cards = progress.setdefault("srs", {})
    card = cards.get(qid)
    if card and not is_due(card, now) and rating != 1:
        return card
    cards[qid] = review(card, rating, now, day_id)
    return cards[qid]


def seed_from_answers(progress: dict) -> int:
    """Jednorazowo: odpowiedzi sprzed wprowadzenia powtórek stają się kartami (odtwarzane w kolejności)."""
    if progress.get("srs_seeded"):
        return 0
    progress.setdefault("srs", {})
    n = 0
    for a in sorted(progress.get("answers", []), key=lambda x: str(x.get("ts", ""))):
        ts = _parse(a.get("ts"))
        if ts is None or not a.get("qid"):
            continue
        if on_answer(progress, a["qid"], a.get("day", ""), a.get("kind", ""), a.get("grade", ""), ts) is not None:
            n += 1
    progress["srs_seeded"] = True
    return n


def review_xp(progress: dict, qid: str, rating: int, now: datetime) -> int:
    day = _iso(now)[:10]
    if any(r.get("qid") == qid and str(r.get("ts", ""))[:10] == day and r.get("xp", 0) > 0
           for r in progress.get("review_log", [])):
        return 0
    return XP_REVIEW.get(rating, 0)


def new_introduced_today(progress: dict, now: datetime) -> int:
    day = _iso(now)[:10]
    return sum(1 for r in progress.get("review_log", []) if r.get("new") and str(r.get("ts", ""))[:10] == day)


def due_cards(progress: dict, now: datetime) -> list[tuple[str, dict]]:
    """Wymagalne karty, najpierw najbardziej zaległe."""
    items = [(q, c) for q, c in progress.get("srs", {}).items() if is_due(c, now)]
    items.sort(key=lambda x: str(x[1].get("due", "")))
    return items


def forecast(progress: dict, now: datetime, days: int = 7) -> list[dict]:
    """Ile powtórek przypada na kolejne dni (dziś = zaległe i dzisiejsze)."""
    out = []
    today = now.date()
    for i in range(days):
        day = today + timedelta(days=i)
        n = 0
        for c in progress.get("srs", {}).values():
            due = _parse(c.get("due"))
            dd = due.date() if due else today
            if (i == 0 and dd <= today) or (i > 0 and dd == day):
                n += 1
        out.append({"date": day.isoformat(), "count": n})
    return out
