"""Powtórka wokół snu: bardzo krótka runda przed snem i te same pytania rano.

Wieczorem przypominasz sobie materiał z dzisiaj i od razu widzisz odpowiedź — nic nowego, bez punktów i bez zmiany
terminów powtórek (karta oceniona parę godzin po lekcji nic nie mówi o pamięci długotrwałej). Dopiero poranna ocena,
już po śnie, trafia do FSRS. Doba nauki zaczyna się o 4:00, więc powtórka o 0:30 należy jeszcze do poprzedniego dnia.

Zapis w `progress["sleep"][data]` (data = doba nauki wieczoru):
    {"ts": ISO, "cards": [{"qid", "day", "ok": bool, "am": 1–4 (dopiero rano)}], "done": bool, "todo": tekst na jutro}
Karta „zap-<dzień>” to przypomnienie całej lekcji (punkty „Zapamiętaj”), gdy pytań jest za mało. Nie ma jej w FSRS.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta

ROUND = 5                  # pytań w rundzie (~2 min)
SEC_PER_CARD = 20
DAY_STARTS = 4             # godzina, o której zaczyna się nowa doba nauki
DEFAULT_FROM = 21          # od tej godziny „Dziś” podpowiada powtórkę przed snem (0 = wyłączone)
FROM_RANGE = (17, 23)
TODO_MAX = 1000
RECAP = "zap-"
WEAK_GRADES = {"wrong", "partial"}


def _parse(ts) -> datetime | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(str(ts))
    except ValueError:
        return None


def study_day(now: datetime) -> date:
    return (now - timedelta(hours=DAY_STARTS)).date()


def _is_day(ts, day: date) -> bool:
    d = _parse(ts)
    return d is not None and study_day(d) == day


def evening_from(settings: dict) -> int:
    """Godzina z ustawień: 0 (wyłączone) albo 17–23."""
    try:
        v = int(settings.get("evening_from", DEFAULT_FROM))
    except (TypeError, ValueError):
        return DEFAULT_FROM
    return 0 if v <= 0 else max(FROM_RANGE[0], min(FROM_RANGE[1], v))


def is_evening(settings: dict, now: datetime) -> bool:
    h = evening_from(settings)
    return bool(h) and (now.hour >= h or now.hour < DAY_STARTS)


def minutes(n: int) -> int:
    return max(1, round(n * SEC_PER_CARD / 60)) if n else 0


# -------------------------------------------------------------- wieczór ----
def evening_record(progress: dict, now: datetime) -> dict:
    return progress.get("sleep", {}).get(study_day(now).isoformat()) or {}


def today_material(progress: dict, now: datetime) -> tuple[list[dict], list[str]]:
    """([{"qid", "day", "weak", "lesson"}], [lekcje ukończone dzisiaj]). lesson = odpowiedź z lekcji, nie z powtórek."""
    day = study_day(now)
    cards = progress.get("srs", {})
    seen: dict[str, dict] = {}

    def add(qid: str, did: str, weak: bool, lesson: bool) -> None:
        c = seen.setdefault(qid, {"day": did, "weak": False, "lesson": False})
        c["weak"] = c["weak"] or weak          # jeden błąd dzisiaj wystarczy, nawet jeśli potem poszło dobrze
        c["lesson"] = c["lesson"] or lesson

    for a in progress.get("answers", []):
        if a.get("qid") and _is_day(a.get("ts"), day):
            add(a["qid"], a.get("day", ""), a.get("grade") in WEAK_GRADES, True)
    for r in progress.get("review_log", []):
        if not r.get("qid") or not _is_day(r.get("ts"), day):
            continue
        weak = int(r.get("rating", 3)) <= 2
        if r.get("ctx") == "rano" and not weak:
            continue  # rano poszło dobrze — nie pytamy o to samo co wieczór, wróci w swoim terminie
        add(r["qid"], (cards.get(r["qid"]) or {}).get("day", ""), weak, False)
    items = [{"qid": q, "day": v["day"], "weak": v["weak"], "lesson": v["lesson"]} for q, v in seen.items() if v["day"]]
    lessons = [d for d, ts in progress.get("days_done", {}).items() if _is_day(ts, day)]
    return items, lessons


def rate_evening(progress: dict, now: datetime, qid: str, day_id: str, ok: bool) -> dict:
    """Pierwsza odpowiedź na kartę zostaje; ponowne pokazanie na końcu rundy jej nie nadpisuje."""
    rec = _open_record(progress, now)
    if not any(c.get("qid") == qid for c in rec["cards"]):
        rec["cards"].append({"qid": qid, "day": day_id, "ok": ok})
    rec["ts"] = now.isoformat(timespec="seconds")
    return rec


def _open_record(progress: dict, now: datetime) -> dict:
    rec = progress.setdefault("sleep", {}).setdefault(study_day(now).isoformat(), {})
    for k, v in (("ts", now.isoformat(timespec="seconds")), ("cards", []), ("done", False), ("todo", "")):
        rec.setdefault(k, v)
    return rec


def close_evening(progress: dict, now: datetime, done: bool | None, todo: str | None) -> dict:
    rec = _open_record(progress, now)
    if done is not None:
        rec["done"] = done
    if todo is not None:
        rec["todo"] = todo.strip()[:TODO_MAX]
    return rec


# ---------------------------------------------------------------- rano ----
def morning_record(progress: dict, now: datetime) -> dict:
    """Wczorajszy wieczór. Starszy przepada bez śladu — jego pytania i tak wrócą w zwykłych powtórkach."""
    return progress.get("sleep", {}).get((study_day(now) - timedelta(days=1)).isoformat()) or {}


def morning_cards(progress: dict, now: datetime) -> list[dict]:
    """Karty z wieczora bez porannej oceny; najpierw te, które wieczorem nie wyszły."""
    rec = morning_record(progress, now)
    since = _parse(rec.get("ts"))
    out = []
    for c in rec.get("cards", []):
        if c.get("am"):
            continue
        last = _parse((progress.get("srs", {}).get(c.get("qid")) or {}).get("last"))
        if since and last and last > since:
            continue  # po wieczorze było już w zwykłej powtórce
        out.append(c)
    return sorted(out, key=lambda c: bool(c.get("ok")))


def score(rec: dict) -> dict:
    cards = [c for c in rec.get("cards", []) if c.get("am")]
    return {"total": len(cards), "evening": sum(1 for c in cards if c.get("ok")), "morning": sum(1 for c in cards if c["am"] >= 2)}


def history(progress: dict, nights: int = 14) -> dict:
    """Ile z ostatnich wieczorów pamiętasz po śnie."""
    recs = [score(r) for _, r in sorted(progress.get("sleep", {}).items(), reverse=True)]
    recs = [r for r in recs if r["total"]][:nights]
    total = sum(r["total"] for r in recs)
    return {"nights": len(recs), "total": total, "morning": sum(r["morning"] for r in recs)}
