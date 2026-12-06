"""Timer sesji i stoper: stan trzymany na serwerze (time_log.json → "active")."""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from typing import Any

from .logic import day_ref, find_day, iso, parse_dt, set_step_done


class TimerError(ValueError):
    pass


def _running_secs(active: dict, now: datetime) -> float:
    if active.get("running_since"):
        return max(0.0, (now - parse_dt(active["running_since"])).total_seconds())
    return 0.0


def elapsed(active: dict, now: datetime) -> float:
    return float(active.get("accumulated", 0)) + _running_secs(active, now)


def step_elapsed(active: dict, now: datetime) -> float:
    return float(active.get("step_accumulated", 0)) + _running_secs(active, now)


def _session_steps(plan: dict, active: dict) -> list[dict]:
    found = find_day(plan, active.get("day_id") or "")
    return found[2].get("steps", []) if found else []


def start(timelog: dict, plan: dict, mode: str, now: datetime, day_id: str | None = None,
          topic: str = "", start_step: int | None = None, progress: dict | None = None) -> dict:
    if timelog.get("active"):
        raise TimerError("Timer już działa")
    if mode not in ("session", "free"):
        raise TimerError("Nieznany tryb")
    ref: dict[str, Any] = {}
    if day_id:
        found = find_day(plan, day_id)
        if not found:
            raise TimerError("Nie ma takiego dnia")
        ref = day_ref(*found)
    elif mode == "session":
        raise TimerError("Sesja wymaga dnia")
    step_index = 0
    if mode == "session":
        steps = find_day(plan, day_id)[2].get("steps", [])
        if not steps:
            raise TimerError("Ten dzień nie ma kroków")
        if start_step is not None:
            step_index = max(0, min(int(start_step), len(steps) - 1))
        elif progress is not None:
            done = progress.get("steps_done", {})
            step_index = next((i for i, s in enumerate(steps) if s["id"] not in done), 0)
    timelog["active"] = {
        "id": uuid.uuid4().hex[:12], "mode": mode, "started_at": iso(now), "running_since": iso(now),
        "accumulated": 0.0, "step_index": step_index, "step_accumulated": 0.0,
        **ref, "topic": topic or ref.get("topic", ""),  # temat podany przez użytkownika wygrywa z tematem tygodnia
    }
    return timelog["active"]


def pause(timelog: dict, now: datetime) -> dict:
    a = _require(timelog)
    if a.get("running_since"):
        run = _running_secs(a, now)
        a["accumulated"] = float(a.get("accumulated", 0)) + run
        a["step_accumulated"] = float(a.get("step_accumulated", 0)) + run
        a["running_since"] = None
    return a


def resume(timelog: dict, now: datetime) -> dict:
    a = _require(timelog)
    if not a.get("running_since"):
        a["running_since"] = iso(now)
    return a


def _require(timelog: dict) -> dict:
    a = timelog.get("active")
    if not a:
        raise TimerError("Timer nie działa")
    return a


def make_entry(active: dict, now: datetime, seconds: float | None = None) -> dict:
    secs = round(elapsed(active, now) if seconds is None else seconds)
    return {
        "id": uuid.uuid4().hex[:12], "start": active["started_at"], "end": iso(now), "seconds": secs,
        "mode": active.get("mode"), "topic": active.get("topic", ""),
        "day_id": active.get("day_id", ""), "week_id": active.get("week_id", ""),
        "stage_id": active.get("stage_id", ""), "day_type": active.get("day_type", ""), "note": "",
    }


def stop(timelog: dict, now: datetime, min_seconds: int = 30) -> dict | None:
    """Zatrzymuje timer i zapisuje wpis (pomija wpisy krótsze niż `min_seconds`)."""
    a = _require(timelog)
    entry = make_entry(a, now)
    timelog["active"] = None
    if entry["seconds"] >= min_seconds:
        timelog.setdefault("entries", []).append(entry)
        return entry
    return None


def advance(timelog: dict, plan: dict, progress: dict, now: datetime, carry: bool = False, rng=None) -> dict:
    """Kończy bieżący krok sesji (odhacza go) i przechodzi do następnego."""
    a = _require(timelog)
    if a.get("mode") != "session":
        raise TimerError("Tylko w trybie sesji")
    steps = _session_steps(plan, a)
    idx = int(a.get("step_index", 0))
    result: dict[str, Any] = {"completed": None, "finished": False, "entry": None, "step_result": None}
    if idx < len(steps):
        step = steps[idx]
        result["completed"] = step
        result["step_result"] = set_step_done(plan, progress, step["id"], True, now, rng)
        overflow = 0.0
        if carry:
            overflow = max(0.0, step_elapsed(a, now) - step.get("minutes", 0) * 60)
        run = _running_secs(a, now)
        a["accumulated"] = float(a.get("accumulated", 0)) + run
        if a.get("running_since"):
            a["running_since"] = iso(now)
        a["step_accumulated"] = overflow
        # przeskocz kroki już odhaczone
        nxt = idx + 1
        done = progress.get("steps_done", {})
        while nxt < len(steps) and steps[nxt]["id"] in done:
            nxt += 1
        a["step_index"] = nxt
    if int(a.get("step_index", 0)) >= len(steps):
        result["finished"] = True
        result["entry"] = stop(timelog, now)
    return result


def sync(timelog: dict, plan: dict, progress: dict, now: datetime, rng=None) -> list[dict]:
    """Nadrabia kroki, których czas minął (np. przy zamkniętej przeglądarce)."""
    results = []
    for _ in range(200):
        a = timelog.get("active")
        if not a or a.get("mode") != "session" or not a.get("running_since"):
            break
        steps = _session_steps(plan, a)
        idx = int(a.get("step_index", 0))
        if idx >= len(steps):
            results.append(advance(timelog, plan, progress, now, carry=True, rng=rng))
            break
        if step_elapsed(a, now) + 0.5 < steps[idx].get("minutes", 0) * 60:
            break
        results.append(advance(timelog, plan, progress, now, carry=True, rng=rng))
        if results[-1]["finished"]:
            break
    return results


def view(timelog: dict, plan: dict, now: datetime) -> dict:
    a = timelog.get("active")
    if not a:
        return {"active": None, "server_now": iso(now)}
    out = dict(a)
    out["elapsed"] = elapsed(a, now)
    out["running"] = bool(a.get("running_since"))
    if a.get("mode") == "session":
        steps = _session_steps(plan, a)
        idx = int(a.get("step_index", 0))
        out["steps"] = [{"id": s["id"], "text": s["text"], "minutes": s.get("minutes", 0), "type": s.get("type")} for s in steps]
        if idx < len(steps):
            out["step"] = out["steps"][idx]
            out["step_elapsed"] = step_elapsed(a, now)
            out["step_remaining"] = steps[idx].get("minutes", 0) * 60 - out["step_elapsed"]
    return {"active": out, "server_now": iso(now)}


# ------------------------------------------------------- wpisy ręczne ----

def add_manual_entry(timelog: dict, plan: dict, start_iso: str, minutes: float, day_id: str = "",
                     topic: str = "", note: str = "") -> dict:
    start_dt = parse_dt(start_iso)
    ref: dict[str, Any] = {}
    if day_id:
        found = find_day(plan, day_id)
        if not found:
            raise TimerError("Nie ma takiego dnia")
        ref = day_ref(*found)
    entry = {
        "id": uuid.uuid4().hex[:12], "start": iso(start_dt), "end": iso(start_dt + timedelta(minutes=float(minutes))),
        "seconds": round(float(minutes) * 60), "mode": "manual", "topic": topic or ref.get("topic", ""),
        "day_id": ref.get("day_id", ""), "week_id": ref.get("week_id", ""), "stage_id": ref.get("stage_id", ""),
        "day_type": ref.get("day_type", ""), "note": note,
    }
    timelog.setdefault("entries", []).append(entry)
    return entry


def update_entry(timelog: dict, plan: dict, entry_id: str, changes: dict) -> dict:
    e = next((x for x in timelog.get("entries", []) if x["id"] == entry_id), None)
    if not e:
        raise TimerError("Brak wpisu")
    if "start" in changes and changes["start"]:
        e["start"] = iso(parse_dt(changes["start"]))
    if "minutes" in changes and changes["minutes"] is not None:
        if float(changes["minutes"]) < 0:
            raise TimerError("Minuty nie mogą być ujemne")
        e["seconds"] = round(float(changes["minutes"]) * 60)
    e["end"] = iso(parse_dt(e["start"]) + timedelta(seconds=e["seconds"]))
    if "day_id" in changes:
        if changes["day_id"]:
            found = find_day(plan, changes["day_id"])
            if not found:
                raise TimerError("Nie ma takiego dnia")
            ref = day_ref(*found)
            for k in ("day_id", "week_id", "stage_id", "day_type"):
                e[k] = ref[k]
        else:
            for k in ("day_id", "week_id", "stage_id", "day_type"):
                e[k] = ""
    for k in ("topic", "note"):
        if k in changes and changes[k] is not None:
            e[k] = str(changes[k])
    return e


def delete_entry(timelog: dict, entry_id: str) -> None:
    before = len(timelog.get("entries", []))
    timelog["entries"] = [x for x in timelog.get("entries", []) if x["id"] != entry_id]
    if len(timelog["entries"]) == before:
        raise TimerError("Brak wpisu")
