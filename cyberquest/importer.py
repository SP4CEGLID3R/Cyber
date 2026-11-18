"""Import szczegółów tygodni z Markdown/JSON i eksport planu."""
from __future__ import annotations

import copy
import re
from typing import Any

from .plan_gen import DAY_TYPES, STEP_TYPES, WEEKDAY_ALIASES, WEEKDAY_LABELS, WEEKDAYS, new_id


class ImportError_(ValueError):
    pass


WEEK_RE = re.compile(r"^##\s+Tydzie[ńn]\s+(\d+)\s*(?:[:—–-]\s*(.*))?$", re.IGNORECASE)
DAY_RE = re.compile(r"^###\s+(\S+?)\.?\s*(?:[:—–-]\s*(.*))?$")
STEP_RE = re.compile(r"^[-*+]\s+\[( |x|X)\]\s+(.*)$")
MIN_RE = re.compile(r"\((\d+(?:[.,]\d+)?)\s*min\.?\)")
MDLINK_RE = re.compile(r"\[([^\]]*)\]\((https?://[^)\s]+)\)")
BRLINK_RE = re.compile(r"\[(https?://[^\]\s]+)\]")
URL_RE = re.compile(r"(?<![(\[])(https?://\S+)")
TYPE_RE = re.compile(r"\{(rozgrzewka|blok|przerwa|dziennik|zadanie)\}", re.IGNORECASE)


def guess_step_type(text: str) -> str:
    t = text.lower()
    if t.startswith("rozgrzewka"):
        return "rozgrzewka"
    if t.startswith("przerwa"):
        return "przerwa"
    if t.startswith("dziennik"):
        return "dziennik"
    if t.startswith("blok"):
        return "blok"
    return "zadanie"


def guess_day_type(title: str) -> str | None:
    t = title.lower()
    for key, meta in DAY_TYPES.items():
        if meta["label"].lower().split()[0] in t:
            return key
    return None


def parse_step_line(body: str) -> dict:
    link = ""
    m = MDLINK_RE.search(body)
    if m:
        link = m.group(2)
        body = body[: m.start()] + body[m.end():]
    else:
        m = BRLINK_RE.search(body)
        if m:
            link = m.group(1)
            body = body[: m.start()] + body[m.end():]
        else:
            m = URL_RE.search(body)
            if m:
                link = m.group(1)
                body = body[: m.start()] + body[m.end():]
    minutes = 0
    m = MIN_RE.search(body)
    if m:
        minutes = round(float(m.group(1).replace(",", ".")))
        body = body[: m.start()] + body[m.end():]
    typ = None
    m = TYPE_RE.search(body)
    if m:
        typ = m.group(1).lower()
        body = body[: m.start()] + body[m.end():]
    text = re.sub(r"\s{2,}", " ", body).strip().rstrip("—–-:").strip()
    if not text:
        raise ImportError_("Pusty krok")
    return {"text": text, "minutes": minutes, "link": link, "type": typ or guess_step_type(text), "note": "", "what": ""}


def parse_markdown(text: str) -> list[dict]:
    """Zwraca listę tygodni: {num, title, days: [{weekday, title, steps: [...]}]}."""
    weeks: list[dict] = []
    week = day = step = None
    other_section = False  # np. sekcja „# Etap” z checklistą sprawdzianu w eksporcie
    for lineno, raw in enumerate(text.splitlines(), 1):
        line = raw.rstrip()
        if not line.strip():
            continue
        stripped = line.strip()
        m = WEEK_RE.match(stripped)
        if m:
            week = {"num": int(m.group(1)), "title": (m.group(2) or "").strip(), "days": []}
            weeks.append(week)
            day = step = None
            other_section = False
            continue
        if re.match(r"^#{1,2}\s", stripped):
            week = day = step = None
            other_section = True
            continue
        m = DAY_RE.match(stripped)
        if m and stripped.startswith("### "):
            if week is None and other_section:
                continue
            if week is None:
                raise ImportError_(f"Linia {lineno}: dzień bez nagłówka „## Tydzień N”")
            key = WEEKDAY_ALIASES.get(m.group(1).lower().rstrip(":."))
            if not key:
                raise ImportError_(f"Linia {lineno}: nieznany dzień tygodnia „{m.group(1)}”")
            day = {"weekday": key, "title": (m.group(2) or "").strip(), "steps": [], "done": []}
            week["days"].append(day)
            step = None
            continue
        m = STEP_RE.match(stripped)
        if m and not raw.startswith(("  ", "\t")):
            if day is None and other_section:
                continue
            if day is None:
                raise ImportError_(f"Linia {lineno}: krok poza dniem (brak „### Pon” itp.)")
            try:
                step = parse_step_line(m.group(2))
            except ImportError_:
                raise ImportError_(f"Linia {lineno}: pusty krok") from None
            step["_done"] = m.group(1).lower() == "x"
            day["steps"].append(step)
            continue
        if step is not None and raw.startswith(("  ", "\t", ">")):
            note = stripped.lstrip(">").strip()
            mw = re.match(r"^co (?:konkretnie )?robię\s*:\s*(.*)$", note, flags=re.IGNORECASE)
            if mw:
                step["what"] = mw.group(1).strip()
                continue
            note = re.sub(r"^(notatka|note)\s*:\s*", "", note, flags=re.IGNORECASE)
            step["note"] = (step["note"] + "\n" + note).strip()
            continue
        if stripped.startswith("#"):
            continue  # inne nagłówki (np. # Etap) ignorujemy
        if week is not None and day is None and stripped.lower().startswith(("umiem po tygodniu", "**umiem po tygodniu")):
            week["can_do"] = stripped.split(":", 1)[1].strip().strip("*").strip() if ":" in stripped else ""
            continue
    if not weeks:
        raise ImportError_("Nie znaleziono nagłówka „## Tydzień N”")
    return weeks


def _normalize_json_week(w: dict) -> dict:
    if "num" not in w:
        raise ImportError_("Tydzień w JSON musi mieć pole „num”")
    days = []
    for d in w.get("days", []):
        key = WEEKDAY_ALIASES.get(str(d.get("weekday", "")).lower())
        if not key:
            raise ImportError_(f"Nieznany dzień tygodnia: {d.get('weekday')!r}")
        steps = []
        for s in d.get("steps", []):
            if isinstance(s, str):
                st = parse_step_line(s)
            else:
                if not str(s.get("text", "")).strip():
                    raise ImportError_("Krok bez tekstu")
                st = {"text": str(s["text"]).strip(), "minutes": int(s.get("minutes") or 0), "link": s.get("link") or "",
                      "type": s.get("type") if s.get("type") in STEP_TYPES else guess_step_type(str(s["text"])),
                      "note": s.get("note") or "", "what": s.get("what") or ""}
                st["_done"] = bool(s.get("done"))
            steps.append(st)
        days.append({"weekday": key, "title": d.get("title", ""), "type": d.get("type"), "steps": steps})
    return {"num": int(w["num"]), "title": w.get("title", ""), "can_do": w.get("can_do"), "days": days}


def parse_json(data: Any) -> dict:
    """Zwraca {'kind': 'plan', 'plan': ...} albo {'kind': 'weeks', 'weeks': [...]}."""
    if isinstance(data, dict) and "stages" in data:
        validate_plan(data)
        return {"kind": "plan", "plan": data}
    if isinstance(data, dict) and "weeks" in data:
        data = data["weeks"]
    if isinstance(data, dict):
        data = [data]
    if not isinstance(data, list) or not data:
        raise ImportError_("Oczekiwano planu ({\"stages\": …}) albo tygodnia/listy tygodni")
    return {"kind": "weeks", "weeks": [_normalize_json_week(w) for w in data]}


def validate_plan(plan: dict) -> None:
    if not isinstance(plan, dict) or not isinstance(plan.get("stages"), list):
        raise ImportError_("Plan musi mieć listę „stages”")
    seen: set[str] = set()

    def check_id(obj: dict, what: str):
        if not isinstance(obj, dict):
            raise ImportError_(f"Nieprawidłowy element: {what}")
        i = obj.get("id")
        if not i or not isinstance(i, str):
            raise ImportError_(f"Brak id w elemencie: {what}")
        if i in seen:
            raise ImportError_(f"Powtórzone id: {i}")
        seen.add(i)

    for s in plan["stages"]:
        check_id(s, "etap")
        for q in s.setdefault("exam", []):
            check_id(q, "sprawdzian")
        s.setdefault("materials", [])
        for w in s.setdefault("weeks", []):
            check_id(w, "tydzień")
            for d in w.setdefault("days", []):
                check_id(d, "dzień")
                for st in d.setdefault("steps", []):
                    check_id(st, "krok")
                    try:
                        st["minutes"] = max(0, int(st.get("minutes") or 0))
                    except (TypeError, ValueError):
                        raise ImportError_(f"Nieprawidłowe minuty w kroku {st['id']}") from None
                    if st.get("type") not in STEP_TYPES:
                        st["type"] = "blok"
                    for k in ("text", "link", "note", "what"):
                        st.setdefault(k, "")
    plan.setdefault("always_materials", [])


def ensure_ids(plan: dict) -> dict:
    """Uzupełnia brakujące id (np. po imporcie całego planu w JSON)."""
    for s in plan.get("stages", []):
        s.setdefault("id", new_id("e"))
        for q in s.get("exam", []):
            q.setdefault("id", new_id("q"))
        for w in s.get("weeks", []):
            w.setdefault("id", new_id("t"))
            for d in w.get("days", []):
                d.setdefault("id", new_id("d"))
                for st in d.get("steps", []):
                    st.setdefault("id", new_id("k"))
    return plan


def find_week(plan: dict, num: int) -> tuple[dict, dict] | None:
    for s in plan.get("stages", []):
        for w in s.get("weeks", []):
            if w.get("num") == num:
                return s, w
    return None


def apply_weeks(plan: dict, weeks: list[dict]) -> dict:
    """Wstawia zaimportowane tygodnie do planu. Dni z importu zastępują kroki istniejących dni
    (ten sam dzień tygodnia); brakujące tygodnie trafiają do ostatniego etapu.
    Zwraca {'plan': nowy_plan, 'summary': [...], 'done_steps': [id, ...]}."""
    plan = copy.deepcopy(plan)
    summary = []
    done_steps: list[str] = []
    for wk in weeks:
        found = find_week(plan, wk["num"])
        created = False
        if not found:
            if not plan["stages"]:
                raise ImportError_("Plan nie ma etapów")
            stage = plan["stages"][-1]
            week = {"id": new_id("t"), "num": wk["num"], "title": wk.get("title") or f"Tydzień {wk['num']}", "can_do": "", "days": []}
            stage["weeks"].append(week)
            stage["weeks"].sort(key=lambda w: w.get("num", 0))
            created = True
        else:
            stage, week = found
        if wk.get("title"):
            week["title"] = wk["title"]
        if wk.get("can_do"):
            week["can_do"] = wk["can_do"]
        nsteps = 0
        for dd in wk["days"]:
            day = next((d for d in week["days"] if d.get("weekday") == dd["weekday"]), None)
            if day is None:
                day = {"id": new_id("d"), "weekday": dd["weekday"], "type": dd.get("type") or guess_day_type(dd.get("title", "")) or "lab",
                       "title": dd.get("title") or WEEKDAY_LABELS[dd["weekday"]], "steps": []}
                week["days"].append(day)
                week["days"].sort(key=lambda d: WEEKDAYS.index(d["weekday"]) if d.get("weekday") in WEEKDAYS else 9)
            if dd.get("title"):
                day["title"] = dd["title"]
                gt = dd.get("type") or guess_day_type(dd["title"])
                if gt:
                    day["type"] = gt
            new_steps = []
            for st in dd["steps"]:
                s2 = {k: v for k, v in st.items() if not k.startswith("_")}
                s2["id"] = new_id("k")
                if st.get("_done"):
                    done_steps.append(s2["id"])
                new_steps.append(s2)
            day["steps"] = new_steps
            nsteps += len(new_steps)
        summary.append({"num": wk["num"], "title": week["title"], "days": len(wk["days"]), "steps": nsteps,
                        "created": created, "stage": stage.get("title")})
    return {"plan": plan, "summary": summary, "done_steps": done_steps}


# ------------------------------------------------------------- eksport ----

def export_markdown(plan: dict, progress: dict | None = None) -> str:
    done = (progress or {}).get("steps_done", {})
    exam_done = (progress or {}).get("exam_done", {})
    out = ["# Cyber Quest — plan nauki", ""]
    if plan.get("always_materials"):
        out.append("Materiały zawsze pod ręką:")
        out += [f"- [{m.get('title') or m['url']}]({m['url']})" for m in plan["always_materials"]]
        out.append("")
    for s in plan.get("stages", []):
        out.append(f"# Etap {s.get('num')}: {s.get('title', '')}")
        out.append("")
        if s.get("materials"):
            out.append("Materiały:")
            out += [f"- [{m.get('title') or m['url']}]({m['url']}){' 💰 płatne' if m.get('paid') else ''}" for m in s["materials"]]
            out.append("")
        if s.get("exam"):
            out.append(f"Sprawdzian (boss: {s.get('boss', '')}):")
            out += [f"- [{'x' if q['id'] in exam_done else ' '}] {q['text']}" for q in s["exam"]]
            out.append("")
        for w in s.get("weeks", []):
            out.append(f"## Tydzień {w.get('num')}: {w.get('title', '')}")
            if w.get("can_do"):
                out.append(f"Umiem po tygodniu: {w['can_do']}")
            out.append("")
            for d in w.get("days", []):
                label = WEEKDAY_LABELS.get(d.get("weekday"), d.get("weekday") or "Dzień")
                out.append(f"### {label} — {d.get('title', '')}")
                for st in d.get("steps", []):
                    line = f"- [{'x' if st['id'] in done else ' '}] {st['text']} ({st.get('minutes', 0)} min)"
                    if st.get("type") and st["type"] != guess_step_type(st["text"]):
                        line += f" {{{st['type']}}}"
                    if st.get("link"):
                        line += f" [{st['link']}]"
                    out.append(line)
                    for nl in (st.get("note") or "").splitlines():
                        out.append(f"  notatka: {nl}")
                    if st.get("what"):
                        out.append(f"  co robię: {st['what']}")
                out.append("")
    return "\n".join(out).rstrip() + "\n"
