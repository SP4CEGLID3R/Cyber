"""Opanowanie materiału, najsłabsze tematy i kalendarz aktywności (ekran „Postęp”).

Opanowane pytanie = jego OSTATNIA ocena z przypominania to „Dobrze” albo „Łatwo”
(powtórka 3–4 albo odpowiedź „ok” w lekcji/utrwaleniu). Samo zapisanie notatki („Zanotuj”) to jeszcze nie
przypomnienie — pytanie liczy się jako „widziane”, a opanowane dopiero po powtórce z pamięci.
Nic tu nie zapisujemy; wszystko wynika z `answers`, `review_log` i `srs` w progress.json.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta

from . import lessons as lessons_mod
from . import logic
from . import questions as questions_mod
from . import srs
from .course import AREAS, SEC_PER_REVIEW, week_areas

GRADE_RATING = {"ok": 3, "partial": 2, "wrong": 1}
MIN_FOR_WEAK = 2      # temat trafia na listę najsłabszych, gdy masz przynajmniej tyle przypomnień


def _ts(x) -> str:
    return str(x or "")


def history(progress: dict) -> dict[str, dict]:
    """qid → {"seen": bool, "rating": ostatnia ocena przypomnienia | None, "ts": kiedy, "n": liczba przypomnień}."""
    events: list[tuple[str, str, int | None]] = []
    for a in progress.get("answers", []):
        events.append((_ts(a.get("ts")), a.get("qid", ""), GRADE_RATING.get(a.get("grade", ""))))
    for r in progress.get("review_log", []):
        events.append((_ts(r.get("ts")), r.get("qid", ""), int(r.get("rating") or 0) or None))
    events.sort(key=lambda e: e[0])
    out: dict[str, dict] = {}
    for ts, qid, rating in events:
        if not qid:
            continue
        h = out.setdefault(qid, {"seen": True, "rating": None, "ts": "", "n": 0})
        if rating:
            h.update(rating=rating, ts=ts)
            h["n"] += 1
    for qid in progress.get("srs", {}):
        out.setdefault(qid, {"seen": True, "rating": None, "ts": "", "n": 0})
    return out


def _memory(card: dict | None, now: datetime) -> float | None:
    """Szansa (FSRS), że pamiętasz to pytanie teraz."""
    if not card or not card.get("s"):
        return None
    last = srs._parse(card.get("last"))
    if not last:
        return None
    return srs.retrievability((now - last).total_seconds() / 86400, float(card["s"]))


def _score(qids: list[str], hist: dict, cards: dict, now: datetime) -> dict:
    seen = [q for q in qids if q in hist]
    recalled = [q for q in seen if hist[q]["rating"]]
    mastered = [q for q in recalled if hist[q]["rating"] >= 3]
    weak = [q for q in recalled if hist[q]["rating"] <= 2]
    mem = [m for q in seen if (m := _memory(cards.get(q), now)) is not None]
    return {"total": len(qids), "seen": len(seen), "recalled": len(recalled), "mastered": len(mastered), "weak": len(weak),
            "pct": (len(mastered) / len(qids)) if qids else 0.0,
            "recall_pct": (len(mastered) / len(recalled)) if recalled else None,
            "memory": round(sum(mem) / len(mem), 3) if mem else None,
            "lapses": sum(int(cards.get(q, {}).get("lapses", 0)) for q in seen)}


def overview(plan: dict, progress: dict, now: datetime) -> dict:
    """Opanowanie wg etapów → tygodni (moduły) → lekcji, obszary mapy umiejętności i najsłabsze tematy."""
    hist = history(progress)
    cards = progress.get("srs", {})
    done = progress.get("days_done", {})
    stages, all_q, weak_topics = [], [], []
    area_q: dict[str, list[str]] = {a["id"]: [] for a in AREAS}
    for s in plan.get("stages", []):
        weeks, sq = [], []
        for w in s.get("weeks", []):
            wq, days = [], []
            for d in w.get("days", []):
                lesson = lessons_mod.lesson_for_day(d, w)
                qids = [q["id"] for q in questions_mod.build(lesson, d.get("steps", []), d["id"])]
                sc = _score(qids, hist, cards, now)
                days.append({"id": d["id"], "title": (lesson or {}).get("title") or d.get("title", ""),
                             "weekday": d.get("weekday"), "done": d["id"] in done, **sc})
                if sc["recalled"] >= MIN_FOR_WEAK:
                    weak_topics.append({"day_id": d["id"], "title": days[-1]["title"], "week_id": w["id"],
                                        "week_num": w.get("num"), "week_title": w.get("title", ""), **sc})
                wq += qids
            sc = _score(wq, hist, cards, now)
            for a in week_areas(w):
                area_q[a] += wq
            started = any(x["done"] or x["seen"] for x in days)
            weeks.append({"id": w["id"], "num": w.get("num"), "title": w.get("title", ""), "started": started,
                          "days_done": sum(1 for x in days if x["done"]), "days_total": len(days), "days": days, **sc})
            sq += wq
        sc = _score(sq, hist, cards, now)
        stages.append({"id": s["id"], "num": s.get("num"), "title": s.get("title", ""), "color": s.get("color", ""),
                       "weeks": weeks, "started": any(w["started"] for w in weeks), **sc})
        all_q += sq
    # najsłabsze: najniższy odsetek „Dobrze/Łatwo” wśród przypomnianych, potem więcej zapomnień, potem słabsza pamięć
    weak_topics.sort(key=lambda t: (t["recall_pct"], -t["weak"], -t["lapses"], t["memory"] if t["memory"] is not None else 1))
    weakest = [t for t in weak_topics if t["recall_pct"] < 1 or t["weak"]][:5]
    areas = [{"id": a["id"], "label": a["label"], "icon": a["icon"], **_score(area_q[a["id"]], hist, cards, now)} for a in AREAS]
    return {"total": _score(all_q, hist, cards, now), "stages": stages, "areas": areas, "weakest": weakest,
            "rated_topics": len(weak_topics)}


def calendar(progress: dict, timelog: dict, today: date, days: int = 365) -> dict:
    """Aktywność dzień po dniu: minuty (timer + powtórki ~20 s) i liczba działań (kroki, odpowiedzi, powtórki)."""
    start = logic.week_start(today - timedelta(days=days - 1))
    minutes: dict[str, float] = {}
    for e in timelog.get("entries", []):
        k = logic.to_date(e["start"]).isoformat()
        minutes[k] = minutes.get(k, 0) + logic.entry_minutes(e)
    reviews: dict[str, int] = {}
    for r in progress.get("review_log", []):
        k = _ts(r.get("ts"))[:10]
        reviews[k] = reviews.get(k, 0) + 1
    actions: dict[str, int] = {}
    for ts in list(progress.get("steps_done", {}).values()) + [a.get("ts") for a in progress.get("answers", [])]:
        k = _ts(ts)[:10]
        actions[k] = actions.get(k, 0) + 1
    lessons: dict[str, int] = {}
    for ts in progress.get("days_done", {}).values():
        k = _ts(ts)[:10]
        lessons[k] = lessons.get(k, 0) + 1
    out, d = [], start
    while d <= today:
        k = d.isoformat()
        m = minutes.get(k, 0) + reviews.get(k, 0) * SEC_PER_REVIEW / 60
        out.append({"date": k, "minutes": round(m), "reviews": reviews.get(k, 0), "actions": actions.get(k, 0) + reviews.get(k, 0),
                    "lessons": lessons.get(k, 0)})
        d += timedelta(days=1)
    last30 = [x for x in out if x["date"] > (today - timedelta(days=30)).isoformat()]
    return {"days": out, "active_30": sum(1 for x in last30 if x["minutes"] or x["actions"]),
            "minutes_30": sum(x["minutes"] for x in last30)}
