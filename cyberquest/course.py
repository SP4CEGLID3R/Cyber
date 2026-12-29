"""Widok kursu i ekranu „Dziś”: status lekcji i utrwalenia, mapa umiejętności, tempo, prognoza, certyfikaty.

Wszystko liczone z planu i postępu — nic tu nie zapisujemy.
"""
from __future__ import annotations

import re
from datetime import date, datetime, timedelta

from . import lessons as lessons_mod
from . import logic
from . import questions as questions_mod
from . import srs

# Obszary mapy umiejętności. Tydzień należy do obszaru, gdy pasuje tytuł tygodnia
# albo w treści jego lekcji jest dużo słów kluczowych (min_hits); „Obrona” także z sekcji „Obrona” w lekcjach.
AREAS = [
    {"id": "sieci", "label": "Sieci", "icon": "🌐",
     "title": r"sieci|tcp|dns|nmap|pivot",
     "text": r"\btcp\b|\budp\b|\bdns\b|\bport(y|ów|u)?\b|\bnmap\b|\bsubnet|\bmaska\b|\bpivot|\bproxychains|\bwireshark|\bpakiet", "min_hits": 20},
    {"id": "linux", "label": "Linux", "icon": "🐧",
     "title": r"linux|bash",
     "text": r"\bchmod\b|\bsudo\b|\bgrep\b|/etc/|\bbash\b|\bsuid\b|\bcron", "min_hits": 20},
    {"id": "windows", "label": "Windows", "icon": "🪟",
     "title": r"windows",
     "text": r"\bwindows\b|powershell|\bregistry\b|\brejestr|\bwinpeas|\bsmb\b|\bntlm\b", "min_hits": 20},
    {"id": "web", "label": "Web", "icon": "🕸️",
     "title": r"http|www|burp|owasp top|sql|xss|logowanie|ssrf|api|jwt|bug bounty|rekonesans",
     "text": r"\bhttp|\bburp\b|\bxss\b|\bsqli?\b|\bcookie|\bowasp\b|\bendpoint", "min_hits": 20},
    {"id": "krypto", "label": "Kryptografia", "icon": "🔐",
     "title": r"krypto|szyfr|jwt",
     "text": r"\bhash|\bskrót|\bszyfr|\bsha-?\d|\bmd5\b|\btls\b|\bklucz(a|em)? (publiczn|prywatn)|\bbcrypt|\bpodpis", "min_hits": 20},
    {"id": "ad", "label": "Active Directory", "icon": "🏰",
     "title": r"active directory|\bad\b|laboratorium ad",
     "text": r"\bkerbero|\bbloodhound|\bdomen(a|y|ie)\b|\bldap\b|\bkerberoast|\bntds", "min_hits": 20},
    {"id": "obrona", "label": "Obrona", "icon": "🛡️",
     "title": r"obrona|soc\b|siem|detekc",
     "text": r"\bsoc\b|\bsiem\b|\bdetekc|\bsysmon|\blog(i|ów|ach)\b|\bincydent|\bobron|\bpatch|\bwaf\b", "min_hits": 20},
    {"id": "ai", "label": "AI / LLM", "icon": "🤖",
     "title": r"llm|prompt|\bai\b|rag\b|agenci|garak|pyrit|promptfoo|atlas",
     "text": r"\bllm\b|\bprompt|\bjailbreak|\brag\b", "min_hits": 20},
]

# Kamienie milowe: certyfikaty z planu (cel: junior pentester → SOC).
CERTS = [
    {"id": "secplus", "name": "CompTIA Security+ (SY0-801)", "week": 30,
     "why": "Po sieciach, Linuksie i etapie web (tyg. 1–24) znasz już większość zakresu egzaminu; "
            "Security+ pomaga przejść filtr ogłoszeń na stanowiska SOC i juniora. Egzamin jest po angielsku. "
            "Przygotowanie: w piątki od tygodnia 17 kurs Professora Messera, a przed egzaminem 2 tygodnie powtórek z pytań testowych."},
    {"id": "pnpt", "name": "PNPT (TCM Security)", "week": 64,
     "why": "Po eskalacji uprawnień, Active Directory i maszynach (tyg. 25–58): egzamin praktyczny — "
            "pentest sieci z domeną AD i raport, czyli to, co robi junior pentester."},
]
CERT_IDS = {c["id"] for c in CERTS}

# Meta rynku pracy (Kurs → Meta). Każde „why” opiera się na źródłach z listy na dole. Aktualizacja: raz na pół roku.
META = {
    "checked": "2026-12", "next_check": "2027-06",
    "plan": [
        "Do tygodnia 30: fundamenty, web i Security+.",
        "Od tygodnia 31: jedna aplikacja tygodniowo, na SOC L1 i na junior pentestera.",
        "Tygodnie 53–64: tylko PNPT.",
    ],
    "why_two": "Junior to ok. 4,5% nowych ofert cyber w Polsce (59 z 1306 w październiku 2026). Wśród 22 przeczytanych ofert "
               "juniorskich ok. 6 dotyczyło SOC, a jedna była typowo dla pentestera. Sam pentest to za wąskie wejście.",
    "tiers": [
        {"id": "S", "label": "Fundament: bez tego nie ma rozmowy", "items": [
            {"name": "Linux, sieci, Windows", "why": "Wracają w ofertach SOC i pentestu.", "where": "tyg. 1–8, 25–31"},
            {"name": "Web i API", "why": "Trzon pracy pentestera i najdłuższy etap praktyki w planie przed Security+.", "where": "tyg. 9–24"},
            {"name": "Active Directory", "why": "Potrzebne i w SOC, i w pentestach sieci firmowych.", "where": "od tyg. 32"},
            {"name": "Raport", "why": "Automaty przejmują proste skanowanie. Zostaje ocena, łączenie błędów i jasny opis.", "where": "od tyg. 10, tyg. 77–80"},
        ]},
        {"id": "A", "label": "Wyróżnia juniora", "items": [
            {"name": "Logi i SIEM", "why": "Podstawa pracy w SOC. W 22 przeczytanych ofertach juniorskich SOC było ok. 6 razy, typowy pentest raz.", "where": "piątki, tyg. 5–16"},
            {"name": "Security+", "why": "Dobry sprawdzian podstaw. W polskich ofertach pada rzadko (poza pierwszą piątką certyfikatów), więc sam egzamin jest opcjonalny.", "where": "piątki, tyg. 17–30"},
            {"name": "Chmura i Entra ID", "why": "Chmura jest wśród najbardziej brakujących umiejętności (31% w badaniu ISC2 2026).", "where": "piątki, tyg. 31–44"},
            {"name": "PNPT", "why": "Praktyczny egzamin z raportem. Nazwa jest mniej znana niż OSCP, więc pokazuj też raport.", "where": "tyg. 53–64"},
        ]},
        {"id": "B", "label": "Bonus: przewaga, ale nie wymóg", "items": [
            {"name": "Bezpieczeństwo AI i LLM", "why": "Najbardziej brakująca umiejętność w badaniu ISC2 (41%), ale oferty juniorskie jeszcze jej prawie nie wymagają.", "where": "tyg. 65–76"},
            {"name": "NIS2, KSC, ISO 27001", "why": "Nowa ustawa obowiązuje od 3 kwietnia 2026. Wystarczy wiedzieć, o co chodzi.", "where": "przeczytaj raz przed rozmową"},
            {"name": "Bug bounty", "why": "Dowód praktyki do portfolio, nie źródło dochodu.", "where": "od tyg. 21"},
        ]},
        {"id": "C", "label": "Nie teraz", "items": [
            {"name": "OSCP, CPTS", "why": "OSCP jest najbardziej rozpoznawalny, ale kosztuje ok. 1700 USD. Szkolenia finansuje 31% ofert, więc lepiej zrobić go już w pracy.", "where": "po pierwszej pracy"},
            {"name": "CISSP, CISM", "why": "CISSP to najczęstszy certyfikat w ofertach (4,6%), ale jest dla osób z kilkuletnim stażem.", "where": "za kilka lat"},
        ]},
    ],
    "sources": [
        {"title": "Oferty: security, junior (justjoin.it)", "url": "https://justjoin.it/job-offers/all-locations/security?experience-levels=junior"},
        {"title": "Rynek cyber w Polsce, październik 2026", "url": "https://aniamalenko.substack.com/p/rynek-pracy-w-cybersecurity-podsumowanie"},
        {"title": "Badanie ISC2 2026", "url": "https://www.isc2.org/Insights/2026/12/2026-ISC2-Cybersecurity-Workforce-Study"},
        {"title": "Ustawa o KSC: najważniejsze terminy", "url": "https://samorzad.gov.pl/web/gov/nowelizacja-ustawy-o-krajowym-systemie-cyberbezpieczenstwa-ksc---najwazniejsze-terminy"},
        {"title": "PNPT (TCM Security)", "url": "https://certifications.tcm-sec.com/pnpt/"},
    ],
}

DEFAULT_DAILY_GOAL = 60
PACE_DAYS = 28            # tempo liczone z ostatnich 4 tygodni
SEC_PER_REVIEW = 20
REVIEW_ROUND = 15         # jedna runda powtórek; po niej główną kartą jest lekcja, nawet gdy zaległości zostały
GAP_DAYS = 5              # po tylu dniach bez nauki „Dziś” wita po przerwie


# ------------------------------------------------------------------ obszary ----
def _week_text(week: dict) -> str:
    parts = []
    for day in week.get("days", []):
        lesson = lessons_mod.lesson_for_day(day, week)
        if not lesson:
            continue
        parts.append(lesson.get("goal", ""))
        for sec in lesson.get("sections", []):
            parts += sec.get("items", [])
        parts += lesson.get("remember", []) + lesson.get("defense", [])
    return " ".join(parts).lower()


def _week_defense(week: dict) -> int:
    return sum(len((lessons_mod.lesson_for_day(d, week) or {}).get("defense", [])) for d in week.get("days", []))


_AREA_CACHE: dict[tuple, list[str]] = {}


def week_areas(week: dict) -> list[str]:
    """Obszary tygodnia: tytuł tygodnia albo dużo słów kluczowych w treści jego lekcji."""
    key = (week.get("num"), week.get("title"), tuple((d.get("weekday"), hash(d.get("lesson_md") or "")) for d in week.get("days", [])))
    if key not in _AREA_CACHE:
        _AREA_CACHE[key] = _week_areas(week)
    return list(_AREA_CACHE[key])


def _week_areas(week: dict) -> list[str]:
    title = (week.get("title") or "").lower()
    text = _week_text(week)
    defense = _week_defense(week)
    out = []
    for a in AREAS:
        if re.search(a["title"], title) or len(re.findall(a["text"], text)) >= a["min_hits"]:
            out.append(a["id"])
        elif a["id"] == "obrona" and defense >= 3:   # lekcje z sekcją „Obrona”
            out.append(a["id"])
    return out


# ------------------------------------------------------------ status lekcji ----
def _answered(progress: dict) -> dict[str, set[str]]:
    """day_id → zbiór qid, na które była już odpowiedź (lekcja, utrwalenie, powtórka tygodnia)."""
    out: dict[str, set[str]] = {}
    for a in progress.get("answers", []):
        out.setdefault(a.get("day", ""), set()).add(a.get("qid", ""))
    return out


def lesson_status(progress: dict, day: dict) -> str:
    if day["id"] in progress.get("days_done", {}):
        return "done"
    sd = progress.get("steps_done", {})
    if any(s["id"] in sd for s in day.get("steps", [])) or progress.get("lesson_pos", {}).get(day["id"], {}).get("pos"):
        return "doing"
    return "new"


def utr_status(total: int, answered: int, lesson: str) -> str:
    if not total:
        return "none"
    if answered >= total:
        return "done"
    if lesson != "done":
        return "later"   # najpierw lekcja
    return "partial" if answered else "todo"


def day_info(stage: dict, week: dict, day: dict, progress: dict, answered: dict[str, set[str]]) -> dict:
    lesson = lessons_mod.lesson_for_day(day, week)
    qs = questions_mod.build(lesson, day.get("steps", []), day["id"])
    ids = {q["id"] for q in qs}
    got = len(ids & answered.get(day["id"], set()))
    sd = progress.get("steps_done", {})
    steps = day.get("steps", [])
    st = lesson_status(progress, day)
    return {
        "id": day["id"], "weekday": day.get("weekday"), "type": day.get("type"),
        "title": (lesson or {}).get("title") or day.get("title", ""),
        "minutes": sum(s.get("minutes", 0) for s in steps),
        "steps_total": len(steps), "steps_done": sum(1 for s in steps if s["id"] in sd),
        "status": st,
        "utr": {"total": len(qs), "answered": got, "status": utr_status(len(qs), got, st)},
    }


# --------------------------------------------------------------- tempo ----
def _ts_date(ts: str) -> date | None:
    try:
        return datetime.fromisoformat(str(ts)).date()
    except ValueError:
        return None


def pace(plan: dict, progress: dict, today: date) -> dict:
    """Dni planu na tydzień (z ostatnich 4 tygodni) i prognozowana data końca."""
    since = today - timedelta(days=PACE_DAYS)
    recent = sum(1 for ts in progress.get("days_done", {}).values() if (d := _ts_date(ts)) and d > since)
    total = sum(1 for _ in logic.iter_days(plan))
    done = len(progress.get("days_done", {}))
    per_week = round(recent / (PACE_DAYS / 7), 1)
    measured = recent >= 3
    rate = per_week if measured else 7.0      # za mało danych — liczymy rytm planu: tydzień planu na tydzień
    left = max(0, total - done)
    eta = today + timedelta(days=round(left / rate * 7)) if left else today
    return {"days_per_week": per_week, "measured": measured, "rate": rate, "left": left, "done": done,
            "total": total, "pct": (done / total) if total else 0.0, "eta": eta.isoformat()}


def _days_before_week(plan: dict, progress: dict, week_num: int) -> int:
    """Ile nieukończonych dni zostało przed tygodniem o tym numerze."""
    n = 0
    for _, w, d in logic.iter_days(plan):
        if int(w.get("num") or 0) >= week_num:
            break
        if d["id"] not in progress.get("days_done", {}):
            n += 1
    return n


def certs(plan: dict, progress: dict, settings: dict, today: date, p: dict) -> list[dict]:
    exams = settings.get("exam_dates") or {}
    weeks = {int(w.get("num") or 0) for s in plan.get("stages", []) for w in s.get("weeks", [])}
    out = []
    for c in CERTS:
        if c["week"] not in weeks:
            continue
        before = _days_before_week(plan, progress, c["week"])
        reach = today + timedelta(days=round(before / p["rate"] * 7))
        ex = exams.get(c["id"]) or ""
        left = None
        if ex:
            try:
                left = (date.fromisoformat(ex) - today).days
            except ValueError:
                ex = ""
        out.append({**c, "reach": reach.isoformat(), "reached": before == 0, "exam_date": ex, "days_left": left})
    return out


# -------------------------------------------------------------- minuty ----
def minutes_today(progress: dict, timelog: dict, now: datetime) -> dict:
    day = now.date()
    timer_min = sum(logic.entry_minutes(e) for e in timelog.get("entries", []) if logic.to_date(e["start"]) == day)
    n_rev = sum(1 for r in progress.get("review_log", []) if _ts_date(r.get("ts", "")) == day)
    rev_min = n_rev * SEC_PER_REVIEW / 60
    return {"timer": round(timer_min), "reviews": round(rev_min), "total": round(timer_min + rev_min), "review_count": n_rev}


# --------------------------------------------------------------- kurs ----
def course(plan: dict, progress: dict, today_id: str | None) -> dict:
    answered = _answered(progress)
    stages, area_days = [], {a["id"]: [0, 0, []] for a in AREAS}
    for s in plan.get("stages", []):
        weeks = []
        for w in s.get("weeks", []):
            days = [day_info(s, w, d, progress, answered) for d in w.get("days", [])]
            areas = week_areas(w)
            dd = sum(1 for d in days if d["status"] == "done")
            for a in areas:
                area_days[a][0] += dd
                area_days[a][1] += len(days)
                area_days[a][2].append(w.get("num"))
            weeks.append({"id": w["id"], "num": w.get("num"), "title": w.get("title", ""), "can_do": w.get("can_do", ""),
                          "areas": areas, "days": days, "done": dd, "total": len(days),
                          "minutes": sum(d["minutes"] for d in days),
                          "current": any(d["id"] == today_id for d in w.get("days", []))})
        nd = sum(len(w["days"]) for w in weeks)
        sd = sum(w["done"] for w in weeks)
        stages.append({"id": s["id"], "num": s.get("num"), "title": s.get("title", ""), "color": s.get("color", ""),
                       "boss": s.get("boss", ""), "weeks": weeks, "done": sd, "total": nd, "pct": (sd / nd) if nd else 0.0,
                       "current": any(w["current"] for w in weeks)})
    areas = [{"id": a["id"], "label": a["label"], "icon": a["icon"], "done": area_days[a["id"]][0],
              "total": area_days[a["id"]][1], "weeks": area_days[a["id"]][2],
              "pct": (area_days[a["id"]][0] / area_days[a["id"]][1]) if area_days[a["id"]][1] else 0.0} for a in AREAS]
    return {"stages": stages, "areas": areas}


# --------------------------------------------------------------- Dziś ----
def home(plan: dict, progress: dict, timelog: dict, settings: dict, now: datetime, reviews: dict,
         sleep: dict | None = None) -> dict:
    """Karta główna (jedna rzecz do zrobienia), plan dnia, cel dzienny i postęp kursu."""
    today = now.date()
    answered = _answered(progress)
    td = logic.today_day(plan, progress)
    cur = day_info(*td, progress, answered) if td else None
    # ostatnio ukończona lekcja — czy ma nieskończone utrwalenie?
    last = None
    done_map = progress.get("days_done", {})
    if done_map:
        # najpóźniej ukończona; przy tym samym czasie — dalsza w planie
        order = {d["id"]: i for i, (_, _, d) in enumerate(logic.iter_days(plan))}
        last_id = max(done_map, key=lambda k: (str(done_map[k]), order.get(k, -1)))
        found = logic.find_day(plan, last_id)
        if found:
            last = day_info(*found, progress, answered)
            if last["utr"]["status"] not in ("todo", "partial"):
                last = None
    due, new = reviews.get("due", 0), reviews.get("new", 0)
    n_rev = due + new
    rev_min = max(1, round(min(n_rev, REVIEW_ROUND) * SEC_PER_REVIEW / 60)) if n_rev else 0
    reviewed_today = sum(1 for r in progress.get("review_log", []) if _ts_date(r.get("ts", "")) == today)
    phase = (sleep or {}).get("phase", "")
    if phase == "morning" or phase == "night":      # rano 2 minuty przed wszystkim innym; po wieczorze już nic nowego
        main = {"kind": phase, "count": sleep["count"], "minutes": sleep["minutes"]}
    elif phase == "evening" and sleep["source"] == "today" and not (cur and cur["status"] == "doing"):
        main = {"kind": "evening", "count": sleep["count"], "minutes": sleep["minutes"]}
    elif due and (reviewed_today < REVIEW_ROUND or not (cur or last)):
        main = {"kind": "reviews", "due": due, "new": new, "minutes": rev_min}
    elif cur and cur["status"] == "doing":
        main = {"kind": "resume", "day": cur}
    elif last:
        main = {"kind": "utr", "day": last}
    elif cur:
        main = {"kind": "lesson", "day": cur}
    else:
        main = {"kind": "finished"}

    # plan dnia: 2–4 pozycje
    items = []
    if n_rev or reviewed_today:
        items.append({"kind": "reviews", "label": "Powtórki", "count": n_rev, "minutes": rev_min, "done": not n_rev})
    if last and main["kind"] != "utr":
        items.append({"kind": "utr", "label": "Utrwalenie", "day": last, "count": last["utr"]["total"] - last["utr"]["answered"],
                      "minutes": max(1, round((last["utr"]["total"] - last["utr"]["answered"]) * 40 / 60)), "done": False})
    if cur:
        items.append({"kind": "lesson", "label": "Lekcja", "day": cur, "minutes": cur["minutes"], "done": False})
        if cur["utr"]["total"]:
            items.append({"kind": "utr", "label": "Utrwalenie", "day": cur, "count": cur["utr"]["total"],
                          "minutes": max(1, round(cur["utr"]["total"] * 40 / 60)), "done": False})
    week_review = None
    if td and td[2].get("type") == "notatki":   # dzień „Notatki + quiz”: powtórka tygodnia w aplikacji
        week_review = {"week_id": td[1]["id"], "week_num": td[1].get("num"), "title": td[1].get("title", "")}
        if len(items) < 4:
            items.append({"kind": "week", "label": "Powtórka tygodnia", **week_review, "minutes": 10, "done": False})
    items = items[:4]
    if sleep and sleep["from"] and len(items) < 4 and (cur or last) and main["kind"] != "evening":
        items.append({"kind": "sleep", "label": "Przed snem", "from": sleep["from"], "minutes": 2, "done": sleep["done"]})

    p = pace(plan, progress, today)
    all_weeks = [w for s in plan.get("stages", []) for w in s.get("weeks", [])]
    wpos = next((i + 1 for i, w in enumerate(all_weeks) if td and w["id"] == td[1]["id"]), len(all_weeks))
    goal = int(settings.get("daily_goal_minutes") or DEFAULT_DAILY_GOAL)
    active = logic.active_dates(progress, timelog)
    gap = (today - max(active)).days if active else 0
    return {
        "main": main, "sleep": sleep, "plan": items, "week_review": week_review, "gap_days": gap if gap >= GAP_DAYS else 0,
        "goal": {"minutes": goal, **minutes_today(progress, timelog, now)},
        "course": {**p, "week_pos": wpos, "weeks_total": len(all_weeks),
                   "week_num": td[1].get("num") if td else None, "certs": certs(plan, progress, settings, today, p)},
    }
