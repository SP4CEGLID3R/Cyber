"""Logika gry i planu: „Dziś”, XP, poziomy, seria, odznaki, statystyki."""
from __future__ import annotations

import random
from datetime import date, datetime, timedelta
from typing import Any, Iterator

from .plan_gen import DAY_TYPES

# ---------------------------------------------------------------- czas ----

def now_local() -> datetime:
    return datetime.now().astimezone()


def iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def parse_dt(s: str) -> datetime:
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.astimezone()
    return dt


def to_date(s: str) -> date:
    """Data lokalna ze znacznika ISO."""
    if len(s) == 10:
        return date.fromisoformat(s)
    return parse_dt(s).date()


def week_start(d: date) -> date:
    return d - timedelta(days=d.weekday())


# ---------------------------------------------------------- struktury ----

def empty_progress() -> dict:
    return {
        "steps_done": {}, "days_done": {}, "exam_done": {}, "bosses_defeated": {}, "loot": {},
        "notes_created": [], "journal": [], "badges": {}, "pauses": [], "commits": 0,
        "portfolio": default_portfolio(), "lesson_pos": {}, "answers": [], "srs": {}, "review_log": [],
        "sleep": {},
    }


def default_portfolio() -> list[dict]:
    items = [
        ("README profilu GitHub", "https://github.com"), ("Repozytorium z narzędziami", ""),
        ("Blog / writeupy", ""), ("Laboratorium Active Directory", ""), ("Przykładowy raport z pentestu", ""),
        ("Profil Hack The Box", "https://app.hackthebox.com"), ("Profil TryHackMe", "https://tryhackme.com"),
        ("Profil Intigriti", "https://www.intigriti.com"), ("CTF-y", ""),
    ]
    return [{"id": f"p{i + 1}", "title": t, "status": "todo", "link": l, "date": "", "note": ""} for i, (t, l) in enumerate(items)]


def empty_timelog() -> dict:
    return {"active": None, "entries": []}


def default_settings() -> dict:
    return {
        "sounds": True, "calm": False, "font_size": 17, "vault_path": "./vault", "notifications": True,
        "min_days_per_week": 4, "port": 8765, "paused": False,
        "lesson_view": {"read": "seg", "lab": "list"},
        "new_cards_per_day": 10,
        "evening_from": 21,  # od której „Dziś” podpowiada powtórkę przed snem (0 = wyłączone)
        "daily_goal_minutes": 60, "exam_dates": {}, "show_streak": True,
        "theme": "dark",  # dark | light | system (jak w systemie)
    }


def ensure_progress(p: dict) -> dict:
    base = empty_progress()
    for k, v in base.items():
        p.setdefault(k, v)
    from . import srs
    srs.seed_from_answers(p)  # odpowiedzi sprzed powtórek stają się kartami (raz)
    return p


def ensure_settings(s: dict) -> dict:
    for k, v in default_settings().items():
        s.setdefault(k, v)
    if s.get("ui_version", 1) < 2:  # nowa typografia: tekst 17–18 px, minimum 16 px bazy
        if s.get("font_size") == 16:
            s["font_size"] = 17
        s["ui_version"] = 2
    s["font_size"] = min(22, max(16, int(s.get("font_size") or 17)))
    if s.get("theme") not in ("dark", "light", "system"):
        s["theme"] = "dark"
    return s


# ---------------------------------------------------------- iteracja ----

def iter_days(plan: dict) -> Iterator[tuple[dict, dict, dict]]:
    for stage in plan.get("stages", []):
        for week in stage.get("weeks", []):
            for day in week.get("days", []):
                yield stage, week, day


def find_day(plan: dict, day_id: str) -> tuple[dict, dict, dict] | None:
    for s, w, d in iter_days(plan):
        if d["id"] == day_id:
            return s, w, d
    return None


def find_step(plan: dict, step_id: str) -> tuple[dict, dict, dict, dict] | None:
    for s, w, d in iter_days(plan):
        for st in d.get("steps", []):
            if st["id"] == step_id:
                return s, w, d, st
    return None


def is_day_done(progress: dict, day: dict) -> bool:
    return day["id"] in progress.get("days_done", {})


def today_day(plan: dict, progress: dict) -> tuple[dict, dict, dict] | None:
    """Pierwszy nieukończony dzień planu (nie data z kalendarza)."""
    for s, w, d in iter_days(plan):
        if not is_day_done(progress, d):
            return s, w, d
    return None


def day_ref(stage: dict, week: dict, day: dict) -> dict:
    return {"day_id": day["id"], "week_id": week["id"], "stage_id": stage["id"], "day_type": day.get("type", ""),
            "stage_color": stage.get("color", ""),
            "week_num": week.get("num"), "stage_num": stage.get("num"), "day_title": day.get("title", ""),
            "topic": week.get("title", "")}


# ------------------------------------------------------- postęp kroków ----

LOOT_TABLE = [
    # (nazwa, rzadkość, xp, waga)
    ("Zapomniane hasło w notatce", "zwykły", 10, 30),
    ("Ciasteczko sesyjne", "zwykły", 10, 30),
    ("Klucz SSH w backupie", "rzadki", 25, 15),
    ("Token JWT z słabym sekretem", "rzadki", 25, 15),
    ("Flaga user.txt", "epicki", 50, 7),
    ("Hash NTLM", "epicki", 50, 7),
    ("Flaga root.txt", "legendarny", 100, 3),
    ("0-day (legendarny!)", "legendarny", 150, 1),
]
LOOT_CHANCE = 0.12
NO_LOOT_STEPS = {"przerwa", "rozgrzewka", "dziennik"}  # łup tylko za faktyczną pracę, nie za przerwę


def roll_loot(rng: random.Random) -> dict | None:
    if rng.random() >= LOOT_CHANCE:
        return None
    weights = [w for *_, w in LOOT_TABLE]
    name, rarity, xp, _ = rng.choices(LOOT_TABLE, weights=weights, k=1)[0]
    return {"name": name, "rarity": rarity, "xp": xp}


def set_step_done(plan: dict, progress: dict, step_id: str, done: bool, now: datetime,
                  rng: random.Random | None = None) -> dict:
    """Zaznacza krok. Zwraca {'day_completed': bool, 'loot': dict|None}."""
    found = find_step(plan, step_id)
    if not found:
        raise KeyError(step_id)
    _, _, day, _ = found
    res: dict[str, Any] = {"day_completed": False, "day_uncompleted": False, "loot": None, "day_id": day["id"]}
    sd = progress.setdefault("steps_done", {})
    if done:
        if step_id not in sd:
            sd[step_id] = iso(now)
            if step_id not in progress.setdefault("loot", {}) and found[3].get("type") not in NO_LOOT_STEPS:
                loot = roll_loot(rng or random.Random())
                if loot:
                    loot["ts"] = iso(now)
                    progress["loot"][step_id] = loot
                    res["loot"] = loot
        if all(s["id"] in sd for s in day.get("steps", [])) and day["id"] not in progress["days_done"]:
            progress["days_done"][day["id"]] = iso(now)
            res["day_completed"] = True
    else:
        sd.pop(step_id, None)
        if day["id"] in progress["days_done"]:
            progress["days_done"].pop(day["id"])
            res["day_uncompleted"] = True
    return res


def set_day_done(plan: dict, progress: dict, day_id: str, done: bool, now: datetime) -> bool:
    if not find_day(plan, day_id):
        raise KeyError(day_id)
    dd = progress.setdefault("days_done", {})
    if done and day_id not in dd:
        dd[day_id] = iso(now)
        return True
    if not done:
        dd.pop(day_id, None)
    return False


def set_exam_done(plan: dict, progress: dict, item_id: str, done: bool, now: datetime) -> dict:
    stage = next((s for s in plan["stages"] for q in s.get("exam", []) if q["id"] == item_id), None)
    if stage is None:
        raise KeyError(item_id)
    ed = progress.setdefault("exam_done", {})
    res = {"boss_defeated": False, "stage_id": stage["id"]}
    if done:
        ed.setdefault(item_id, iso(now))
    else:
        ed.pop(item_id, None)
    items = stage.get("exam", [])
    all_done = bool(items) and all(q["id"] in ed for q in items)
    bd = progress.setdefault("bosses_defeated", {})
    if all_done and stage["id"] not in bd:
        bd[stage["id"]] = iso(now)
        res["boss_defeated"] = True
    elif not all_done:
        bd.pop(stage["id"], None)
    return res


def cleanup_progress(plan: dict, progress: dict) -> None:
    """Usuwa z postępu odwołania do kroków/dni, których już nie ma w planie."""
    step_ids = set()
    day_ids = set()
    exam_ids = set()
    stage_ids = set()
    for s in plan.get("stages", []):
        stage_ids.add(s["id"])
        exam_ids.update(q["id"] for q in s.get("exam", []))
    for _, _, d in iter_days(plan):
        day_ids.add(d["id"])
        step_ids.update(st["id"] for st in d.get("steps", []))
    progress["steps_done"] = {k: v for k, v in progress.get("steps_done", {}).items() if k in step_ids}
    progress["days_done"] = {k: v for k, v in progress.get("days_done", {}).items() if k in day_ids}
    progress["exam_done"] = {k: v for k, v in progress.get("exam_done", {}).items() if k in exam_ids}
    progress["bosses_defeated"] = {k: v for k, v in progress.get("bosses_defeated", {}).items() if k in stage_ids}


# ------------------------------------------------------------------ XP ----

XP_STEP = 10
XP_DAY = 50
XP_PER_MINUTE = 1
XP_NOTE = 15
XP_JOURNAL = 20
XP_EXAM_ITEM = 25
XP_BOSS = 250
XP_COMMIT = 5
XP_TIMER_DAY_CAP = 60          # minuty timera dają XP, ale najwyżej tyle dziennie — XP głównie za naukę
XP_ANSWER = {"ok": 10, "partial": 6, "wrong": 4}  # odpowiedź z pamięci (też błędna — to nadal nauka)
XP_NOTE_ANSWER = 15            # odpowiedź w „Zanotuj” własnymi słowami (raz na pytanie)


def answer_xp(progress: dict, qid: str, kind: str, grade: str, now: datetime, own_words: bool = True) -> int:
    """XP za odpowiedź. Za to samo pytanie najwyżej raz dziennie (notatka: raz w ogóle)."""
    answers = progress.get("answers", [])
    if kind == "note":
        if not own_words or any(a.get("qid") == qid and a.get("xp", 0) > 0 for a in answers):
            return 0
        return XP_NOTE_ANSWER
    day = iso(now)[:10]
    if any(a.get("qid") == qid and str(a.get("ts", ""))[:10] == day and a.get("xp", 0) > 0 for a in answers):
        return 0
    return XP_ANSWER.get(grade, 0)


def entry_minutes(e: dict) -> float:
    return max(0.0, float(e.get("seconds", 0)) / 60.0)


def xp_breakdown(plan: dict, progress: dict, timelog: dict) -> dict:
    per_day: dict[str, float] = {}
    for e in timelog.get("entries", []):
        k = str(e.get("start", ""))[:10]
        per_day[k] = per_day.get(k, 0.0) + entry_minutes(e)
    timer_xp = sum(min(XP_TIMER_DAY_CAP, int(m) * XP_PER_MINUTE) for m in per_day.values())
    parts = {
        "kroki": len(progress.get("steps_done", {})) * XP_STEP,
        "dni": len(progress.get("days_done", {})) * XP_DAY,
        "timer": timer_xp,
        "odpowiedzi": sum(int(a.get("xp", 0)) for a in progress.get("answers", [])),
        "powtórki": sum(int(r.get("xp", 0)) for r in progress.get("review_log", [])),
        "notatki": len(progress.get("notes_created", [])) * XP_NOTE,
        "dziennik": len(progress.get("journal", [])) * XP_JOURNAL,
        "sprawdziany": len(progress.get("exam_done", {})) * XP_EXAM_ITEM + len(progress.get("bosses_defeated", {})) * XP_BOSS,
        "loot": sum(int(l.get("xp", 0)) for l in progress.get("loot", {}).values()),
        "commity": int(progress.get("commits", 0)) * XP_COMMIT,
    }
    return {"total": sum(parts.values()), "parts": parts}


LEVEL_TITLES = [
    (1, "Script Kiddie"), (10, "Packet Sniffer"), (20, "Shell Popper"), (30, "Domain Admin"), (40, "Red Team Operator"),
]


def xp_for_level(level: int) -> int:
    """Łączne XP potrzebne, by osiągnąć poziom `level` (poziom 1 = 0 XP)."""
    return 40 * (level - 1) ** 2


def title_for_level(level: int) -> str:
    title = LEVEL_TITLES[0][1]
    for lvl, t in LEVEL_TITLES:
        if level >= lvl:
            title = t
    return title


def level_info(xp: int) -> dict:
    level = 1
    while xp >= xp_for_level(level + 1):
        level += 1
    cur, nxt = xp_for_level(level), xp_for_level(level + 1)
    next_title = next((t for lvl, t in LEVEL_TITLES if lvl > level), None)
    next_title_level = next((lvl for lvl, t in LEVEL_TITLES if lvl > level), None)
    return {
        "level": level, "title": title_for_level(level), "xp": xp, "level_xp": xp - cur, "level_span": nxt - cur,
        "progress": (xp - cur) / (nxt - cur), "next_title": next_title, "next_title_level": next_title_level,
    }


# --------------------------------------------------------------- seria ----

def active_dates(progress: dict, timelog: dict) -> set[date]:
    out: set[date] = set()
    for e in timelog.get("entries", []):
        if e.get("seconds", 0) >= 60 and e.get("start"):
            out.add(to_date(e["start"]))
    for ts in progress.get("steps_done", {}).values():
        out.add(to_date(ts))
    for ts in progress.get("days_done", {}).values():
        out.add(to_date(ts))
    for j in progress.get("journal", []):
        if j.get("date"):
            out.add(to_date(j["date"]))
    for key in ("review_log", "answers"):   # dzień z samymi powtórkami też jest dniem nauki
        for r in progress.get(key, []):
            if r.get("ts"):
                out.add(to_date(r["ts"]))
    for r in progress.get("sleep", {}).values():
        if r.get("cards") and r.get("ts"):
            out.add(to_date(r["ts"]))
    return out


def _pause_ranges(progress: dict, today: date) -> list[tuple[date, date]]:
    out = []
    for p in progress.get("pauses", []):
        start = to_date(p["start"])
        end = to_date(p["end"]) if p.get("end") else today
        out.append((start, end))
    return out


def weekly_streak(dates: set[date], pauses: list[tuple[date, date]], today: date, min_days: int = 4) -> dict:
    """Seria tygodniowa: kolejne tygodnie (pon–ndz) z min. `min_days` aktywnymi dniami.

    Bieżący tydzień nie przerywa serii, dopóki trwa. Tygodnie objęte pauzą są zamrożone
    (nie przerywają serii i nie są do niej doliczane, chyba że same spełniają warunek).
    """
    per_week: dict[date, int] = {}
    for d in dates:
        per_week[week_start(d)] = per_week.get(week_start(d), 0) + 1

    def frozen(ws: date) -> bool:
        we = ws + timedelta(days=6)
        return any(a <= we and b >= ws for a, b in pauses)

    cur = week_start(today)
    cur_days = per_week.get(cur, 0)
    streak = 1 if cur_days >= min_days else 0
    earliest = min(per_week) if per_week else cur
    w = cur - timedelta(days=7)
    while w >= earliest:
        if per_week.get(w, 0) >= min_days:
            streak += 1
        elif frozen(w):
            pass
        else:
            break
        w -= timedelta(days=7)
    # najdłuższa seria w historii
    best = run = 0
    if per_week:
        w = earliest
        while w <= cur:
            if per_week.get(w, 0) >= min_days:
                run += 1
                best = max(best, run)
            elif frozen(w) or w == cur:
                pass
            else:
                run = 0
            w += timedelta(days=7)
    return {"weeks": streak, "best": max(best, streak), "this_week_days": cur_days, "min_days": min_days,
            "this_week_ok": cur_days >= min_days, "frozen_now": frozen(cur) and cur_days < min_days}


def streak_info(progress: dict, timelog: dict, settings: dict, today: date | None = None) -> dict:
    today = today or now_local().date()
    return weekly_streak(active_dates(progress, timelog), _pause_ranges(progress, today), today,
                         int(settings.get("min_days_per_week", 4)))


# ------------------------------------------------------------- odznaki ----

BADGES: list[dict] = [
    {"id": "first_step", "icon": "👣", "name": "Pierwszy krok", "desc": "Odhacz pierwszy krok planu"},
    {"id": "first_session", "icon": "⏱️", "name": "Pierwsza sesja", "desc": "Zapisz pierwszą sesję w timerze"},
    {"id": "first_day", "icon": "🌅", "name": "Dzień zaliczony", "desc": "Ukończ pierwszy dzień planu"},
    {"id": "days_7", "icon": "📅", "name": "Tydzień w nogach", "desc": "Ukończ 7 dni planu"},
    {"id": "days_30", "icon": "🗓️", "name": "Miesiąc grindu", "desc": "Ukończ 30 dni planu"},
    {"id": "days_100", "icon": "💯", "name": "Setka", "desc": "Ukończ 100 dni planu"},
    {"id": "hours_10", "icon": "🔟", "name": "10 godzin", "desc": "Nauka przez 10 godzin"},
    {"id": "hours_50", "icon": "⚡", "name": "50 godzin", "desc": "Nauka przez 50 godzin"},
    {"id": "hours_100", "icon": "🔥", "name": "100 godzin", "desc": "Nauka przez 100 godzin"},
    {"id": "hours_250", "icon": "🚀", "name": "250 godzin", "desc": "Nauka przez 250 godzin"},
    {"id": "marathon", "icon": "🏃", "name": "Maraton", "desc": "Jedna sesja trwająca min. 2 godziny"},
    {"id": "first_note", "icon": "🗒️", "name": "Pierwsza notatka", "desc": "Utwórz notatkę w aplikacji"},
    {"id": "first_writeup", "icon": "🏴", "name": "Pierwszy writeup", "desc": "Utwórz notatkę typu writeup"},
    {"id": "notes_25", "icon": "📚", "name": "Bibliotekarz", "desc": "Utwórz 25 notatek"},
    {"id": "first_journal", "icon": "📓", "name": "Kronikarz", "desc": "Zapisz pierwszy wpis w dzienniku"},
    {"id": "journal_30", "icon": "🖋️", "name": "Wierny kronikarz", "desc": "Zapisz 30 wpisów w dzienniku"},
    {"id": "streak_4", "icon": "🔥", "name": "Seria 4 tygodni", "desc": "4 tygodnie z rzędu po min. 4 dni nauki"},
    {"id": "streak_12", "icon": "☄️", "name": "Seria 12 tygodni", "desc": "12 tygodni serii"},
    {"id": "streak_26", "icon": "🌋", "name": "Pół roku ognia", "desc": "26 tygodni serii"},
    {"id": "stage_0", "icon": "🧰", "name": "Etap 0 ukończony", "desc": "Ukończ wszystkie dni przygotowania"},
    {"id": "stage_1", "icon": "🐧", "name": "Etap 1 ukończony", "desc": "Ukończ fundamenty"},
    {"id": "stage_2", "icon": "🕸️", "name": "Etap 2 ukończony", "desc": "Ukończ etap aplikacji webowych"},
    {"id": "stage_3", "icon": "🏰", "name": "Etap 3 ukończony", "desc": "Ukończ etap Active Directory"},
    {"id": "stage_4", "icon": "🎓", "name": "Etap 4 ukończony", "desc": "Ukończ etap certyfikatu CPTS"},
    {"id": "stage_5", "icon": "🤖", "name": "Etap 5 ukończony", "desc": "Ukończ etap LLM i AI pentesting"},
    {"id": "stage_6", "icon": "💼", "name": "Etap 6 ukończony", "desc": "Ukończ ostatni etap: raport, portfolio i praca"},
    {"id": "boss_1", "icon": "⚔️", "name": "Pogromca bossa", "desc": "Pokonaj pierwszego bossa (sprawdzian etapu)"},
    {"id": "boss_all", "icon": "👑", "name": "Pogromca wszystkich", "desc": "Pokonaj bossy wszystkich etapów"},
    {"id": "level_10", "icon": "📡", "name": "Packet Sniffer", "desc": "Osiągnij poziom 10"},
    {"id": "level_20", "icon": "🐚", "name": "Shell Popper", "desc": "Osiągnij poziom 20"},
    {"id": "level_30", "icon": "🏛️", "name": "Domain Admin", "desc": "Osiągnij poziom 30"},
    {"id": "level_40", "icon": "🟥", "name": "Red Team Operator", "desc": "Osiągnij poziom 40"},
    {"id": "loot_10", "icon": "🎁", "name": "Zbieracz łupów", "desc": "Zdobądź 10 łupów"},
    {"id": "loot_legend", "icon": "💎", "name": "Legenda", "desc": "Zdobądź legendarny łup"},
    {"id": "night_owl", "icon": "🦉", "name": "Nocny marek", "desc": "Sesja rozpoczęta po 23:00"},
    {"id": "early_bird", "icon": "🐦", "name": "Ranny ptaszek", "desc": "Sesja rozpoczęta przed 7:00"},
    {"id": "first_commit", "icon": "📦", "name": "Pierwszy commit", "desc": "Zrób commit notatek z aplikacji"},
    {"id": "portfolio_1", "icon": "🗂️", "name": "Pierwszy eksponat", "desc": "Oznacz element portfolio jako gotowy"},
    {"id": "portfolio_all", "icon": "🏆", "name": "Kompletne portfolio", "desc": "Wszystkie elementy portfolio gotowe"},
]
BADGE_IDS = [b["id"] for b in BADGES]


def stage_complete(progress: dict, stage: dict) -> bool:
    days = [d for w in stage.get("weeks", []) for d in w.get("days", [])]
    return bool(days) and all(d["id"] in progress.get("days_done", {}) for d in days)


def badge_context(plan: dict, progress: dict, timelog: dict, settings: dict, today: date | None = None) -> dict:
    entries = timelog.get("entries", [])
    hours = sum(entry_minutes(e) for e in entries) / 60
    xp = xp_breakdown(plan, progress, timelog)["total"]
    starts = [parse_dt(e["start"]) for e in entries if e.get("start")]
    loot = list(progress.get("loot", {}).values())
    notes = progress.get("notes_created", [])
    port = progress.get("portfolio", [])
    return {
        "steps": len(progress.get("steps_done", {})),
        "sessions": len(entries),
        "days": len(progress.get("days_done", {})),
        "hours": hours,
        "max_session_min": max((entry_minutes(e) for e in entries), default=0),
        "notes": len(notes),
        "writeups": sum(1 for n in notes if n.get("kind") == "writeup" or "writeup" in n.get("path", "").lower()),
        "journal": len(progress.get("journal", [])),
        "streak": streak_info(progress, timelog, settings, today)["weeks"],
        "stages": {s.get("num"): stage_complete(progress, s) for s in plan.get("stages", [])},
        "bosses": len(progress.get("bosses_defeated", {})),
        "stage_count": len(plan.get("stages", [])),
        "level": level_info(xp)["level"],
        "loot": len(loot),
        "loot_legend": any(l.get("rarity") == "legendarny" for l in loot),
        "night": any(s.hour >= 23 for s in starts),
        "early": any(s.hour < 7 for s in starts),
        "commits": int(progress.get("commits", 0)),
        "portfolio_done": sum(1 for p in port if p.get("status") == "done"),
        "portfolio_total": len(port),
    }


def badge_checks(c: dict) -> dict[str, bool]:
    return {
        "first_step": c["steps"] >= 1,
        "first_session": c["sessions"] >= 1,
        "first_day": c["days"] >= 1,
        "days_7": c["days"] >= 7, "days_30": c["days"] >= 30, "days_100": c["days"] >= 100,
        "hours_10": c["hours"] >= 10, "hours_50": c["hours"] >= 50, "hours_100": c["hours"] >= 100,
        "hours_250": c["hours"] >= 250,
        "marathon": c["max_session_min"] >= 120,
        "first_note": c["notes"] >= 1, "first_writeup": c["writeups"] >= 1, "notes_25": c["notes"] >= 25,
        "first_journal": c["journal"] >= 1, "journal_30": c["journal"] >= 30,
        "streak_4": c["streak"] >= 4, "streak_12": c["streak"] >= 12, "streak_26": c["streak"] >= 26,
        **{f"stage_{i}": bool(c["stages"].get(i)) for i in range(7)},
        "boss_1": c["bosses"] >= 1, "boss_all": c["stage_count"] > 0 and c["bosses"] >= c["stage_count"],
        "level_10": c["level"] >= 10, "level_20": c["level"] >= 20, "level_30": c["level"] >= 30,
        "level_40": c["level"] >= 40,
        "loot_10": c["loot"] >= 10, "loot_legend": c["loot_legend"],
        "night_owl": c["night"], "early_bird": c["early"],
        "first_commit": c["commits"] >= 1,
        "portfolio_1": c["portfolio_done"] >= 1,
        "portfolio_all": c["portfolio_total"] > 0 and c["portfolio_done"] >= c["portfolio_total"],
    }


def update_badges(plan: dict, progress: dict, timelog: dict, settings: dict, now: datetime) -> list[dict]:
    """Odblokowuje nowe odznaki (zostają na zawsze). Zwraca listę nowych."""
    checks = badge_checks(badge_context(plan, progress, timelog, settings, now.date()))
    owned = progress.setdefault("badges", {})
    new = []
    for b in BADGES:
        if checks.get(b["id"]) and b["id"] not in owned:
            owned[b["id"]] = iso(now)
            new.append(b)
    return new


# ---------------------------------------------------------- statystyki ----

def stage_completion(plan: dict, progress: dict) -> list[dict]:
    out = []
    dd = progress.get("days_done", {})
    for s in plan.get("stages", []):
        days = [d for w in s.get("weeks", []) for d in w.get("days", [])]
        done = sum(1 for d in days if d["id"] in dd)
        out.append({"id": s["id"], "num": s.get("num"), "title": s.get("title"), "color": s.get("color"),
                    "days": len(days), "done": done, "pct": (done / len(days)) if days else 0.0})
    return out


def compute_stats(plan: dict, progress: dict, timelog: dict, today: date | None = None, weeks: int = 16) -> dict:
    today = today or now_local().date()
    entries = timelog.get("entries", [])
    by_day: dict[str, float] = {}
    by_type: dict[str, float] = {}
    by_stage: dict[str, float] = {}
    by_week: dict[str, float] = {}
    for e in entries:
        m = entry_minutes(e)
        d = to_date(e["start"])
        by_day[d.isoformat()] = by_day.get(d.isoformat(), 0) + m
        ws = week_start(d).isoformat()
        by_week[ws] = by_week.get(ws, 0) + m
        t = e.get("day_type") or "inne"
        by_type[t] = by_type.get(t, 0) + m
        st = e.get("stage_id") or "inne"
        by_stage[st] = by_stage.get(st, 0) + m
    cur = week_start(today)
    weekly = []
    for i in range(weeks - 1, -1, -1):
        ws = cur - timedelta(days=7 * i)
        weekly.append({"week_start": ws.isoformat(), "hours": round(by_week.get(ws.isoformat(), 0) / 60, 2)})
    stages = {s["id"]: s for s in plan.get("stages", [])}
    total_min = sum(by_day.values())
    heat_start = week_start(today - timedelta(days=364))
    heat = []
    d = heat_start
    while d <= today:
        heat.append({"date": d.isoformat(), "minutes": round(by_day.get(d.isoformat(), 0))})
        d += timedelta(days=1)
    total_steps = sum(len(d.get("steps", [])) for _, _, d in iter_days(plan))
    total_days = sum(1 for _ in iter_days(plan))
    return {
        "total_hours": round(total_min / 60, 2),
        "this_week_hours": round(by_week.get(cur.isoformat(), 0) / 60, 2),
        "sessions": len(entries),
        "weekly": weekly,
        "by_type": [{"type": k, "label": DAY_TYPES.get(k, {}).get("label", "Inne"),
                     "color": DAY_TYPES.get(k, {}).get("color", "#888"), "hours": round(v / 60, 2)}
                    for k, v in sorted(by_type.items(), key=lambda kv: -kv[1])],
        "by_stage": [{"stage_id": k, "title": stages.get(k, {}).get("title", "Inne"), "num": stages.get(k, {}).get("num"),
                      "color": stages.get(k, {}).get("color", "#888"), "hours": round(v / 60, 2)}
                     for k, v in sorted(by_stage.items(), key=lambda kv: (stages.get(kv[0], {}).get("num", 99)))],
        "stages": stage_completion(plan, progress),
        "heatmap": heat,
        "days_done": len(progress.get("days_done", {})), "days_total": total_days,
        "steps_done": len(progress.get("steps_done", {})), "steps_total": total_steps,
    }


def next_step_banner(progress: dict) -> str:
    for j in reversed(progress.get("journal", [])):
        if (j.get("next") or "").strip():
            return j["next"].strip()
    return ""
