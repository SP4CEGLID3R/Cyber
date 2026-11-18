import random
from datetime import timedelta

import pytest

from cyberquest import timer
from cyberquest.logic import set_step_done
from conftest import dt

T0 = dt(2026, 11, 16, 18, 0)


def day_t1_mon(plan):
    return plan["stages"][1]["weeks"][0]["days"][0]  # 5,25,5,20,5


def test_session_starts_at_first_undone_step(plan, progress, timelog):
    day = day_t1_mon(plan)
    set_step_done(plan, progress, day["steps"][0]["id"], True, T0)
    a = timer.start(timelog, plan, "session", T0, day["id"], progress=progress)
    assert a["step_index"] == 1
    assert a["week_id"] == "t1" and a["stage_id"] == "e1" and a["day_type"] == "lab"
    with pytest.raises(timer.TimerError):
        timer.start(timelog, plan, "session", T0, day["id"])


def test_pause_resume_elapsed(plan, timelog):
    day = day_t1_mon(plan)
    timer.start(timelog, plan, "session", T0, day["id"])
    timer.pause(timelog, T0 + timedelta(minutes=2))
    v = timer.view(timelog, plan, T0 + timedelta(minutes=30))["active"]
    assert v["elapsed"] == 120 and not v["running"]
    timer.resume(timelog, T0 + timedelta(minutes=30))
    v = timer.view(timelog, plan, T0 + timedelta(minutes=31))["active"]
    assert v["elapsed"] == 180 and v["step_remaining"] == 5 * 60 - 180


def test_advance_marks_step_and_moves(plan, progress, timelog):
    day = day_t1_mon(plan)
    timer.start(timelog, plan, "session", T0, day["id"], progress=progress)
    res = timer.advance(timelog, plan, progress, T0 + timedelta(minutes=5), rng=random.Random(0))
    assert res["completed"]["id"] == day["steps"][0]["id"]
    assert day["steps"][0]["id"] in progress["steps_done"]
    assert timelog["active"]["step_index"] == 1 and timelog["active"]["step_accumulated"] == 0


def test_sync_catches_up_and_finishes(plan, progress, timelog):
    day = day_t1_mon(plan)
    timer.start(timelog, plan, "session", T0, day["id"], progress=progress)
    # przeglądarka zamknięta: minęło 7 minut → rozgrzewka (5) zaliczona, 2 min w bloku 1
    res = timer.sync(timelog, plan, progress, T0 + timedelta(minutes=7), random.Random(0))
    assert len(res) == 1
    v = timer.view(timelog, plan, T0 + timedelta(minutes=7))["active"]
    assert v["step"]["text"] == "Blok 1" and round(v["step_elapsed"]) == 120
    res = timer.sync(timelog, plan, progress, T0 + timedelta(minutes=61), random.Random(0))
    assert res[-1]["finished"] and timelog["active"] is None
    e = timelog["entries"][-1]
    assert e["seconds"] == 61 * 60 and e["day_id"] == day["id"] and e["week_id"] == "t1"
    assert e["stage_id"] == "e1" and e["day_type"] == "lab"
    assert day["id"] in progress["days_done"]


def test_sync_does_nothing_when_paused(plan, progress, timelog):
    day = day_t1_mon(plan)
    timer.start(timelog, plan, "session", T0, day["id"], progress=progress)
    timer.pause(timelog, T0 + timedelta(minutes=1))
    assert timer.sync(timelog, plan, progress, T0 + timedelta(hours=5)) == []


def test_free_mode_and_stop(plan, timelog):
    timer.start(timelog, plan, "free", T0, None, topic="Wireshark")
    e = timer.stop(timelog, T0 + timedelta(minutes=42))
    assert e["seconds"] == 42 * 60 and e["topic"] == "Wireshark" and e["mode"] == "free"
    timer.start(timelog, plan, "free", T0, "t1-pon", topic="x")
    assert timer.stop(timelog, T0 + timedelta(seconds=10)) is None  # za krótki
    assert len(timelog["entries"]) == 1
    with pytest.raises(timer.TimerError):
        timer.stop(timelog, T0)


def test_manual_entries(plan, timelog):
    e = timer.add_manual_entry(timelog, plan, "2026-11-10T10:00:00+01:00", 45, "t2-sr", "Python")
    assert e["seconds"] == 2700 and e["day_type"] == "lab" or e["day_type"] == "kod"
    timer.update_entry(timelog, plan, e["id"], {"minutes": 30, "day_id": "t9-sob", "topic": "Burp"})
    assert e["seconds"] == 1800 and e["stage_id"] == "e2" and e["day_type"] == "maszyna" and e["topic"] == "Burp"
    assert e["end"] == "2026-11-10T10:30:00+01:00"
    with pytest.raises(timer.TimerError):
        timer.update_entry(timelog, plan, e["id"], {"minutes": -1})
    timer.delete_entry(timelog, e["id"])
    assert timelog["entries"] == []
    with pytest.raises(timer.TimerError):
        timer.delete_entry(timelog, "brak")
