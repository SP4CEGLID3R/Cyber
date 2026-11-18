import random

from cyberquest.logic import set_day_done, set_exam_done, set_step_done, today_day, cleanup_progress
from conftest import dt


def test_today_is_first_unfinished(plan, progress):
    s, w, d = today_day(plan, progress)
    assert d["id"] == "t0-d1"
    set_day_done(plan, progress, "t0-d1", True, dt(2026, 1, 1))
    assert today_day(plan, progress)[2]["id"] == "t0-d2"


def test_skipping_calendar_does_not_matter(plan, progress):
    # dzień 2 zrobiony wcześniej, dzień 1 nadal nie — „Dziś” wraca do dnia 1
    set_day_done(plan, progress, "t0-d2", True, dt(2026, 1, 1))
    assert today_day(plan, progress)[2]["id"] == "t0-d1"


def test_all_steps_complete_day(plan, progress):
    day = plan["stages"][0]["weeks"][0]["days"][0]
    rng = random.Random(0)
    res = None
    for st in day["steps"]:
        res = set_step_done(plan, progress, st["id"], True, dt(2026, 1, 1), rng)
    assert res["day_completed"]
    assert today_day(plan, progress)[2]["id"] == "t0-d2"
    res = set_step_done(plan, progress, day["steps"][0]["id"], False, dt(2026, 1, 1))
    assert res["day_uncompleted"]
    assert today_day(plan, progress)[2]["id"] == "t0-d1"


def test_all_done_returns_none(plan, progress):
    for s in plan["stages"]:
        for w in s["weeks"]:
            for d in w["days"]:
                progress["days_done"][d["id"]] = "2026-01-01T00:00:00+01:00"
    assert today_day(plan, progress) is None


def test_exam_boss(plan, progress):
    stage = plan["stages"][1]
    ids = [q["id"] for q in stage["exam"]]
    for i in ids[:-1]:
        assert not set_exam_done(plan, progress, i, True, dt(2026, 1, 1))["boss_defeated"]
    assert set_exam_done(plan, progress, ids[-1], True, dt(2026, 1, 1))["boss_defeated"]
    set_exam_done(plan, progress, ids[0], False, dt(2026, 1, 1))
    assert stage["id"] not in progress["bosses_defeated"]


def test_cleanup_removes_orphans(plan, progress):
    progress["steps_done"]["nie-ma"] = "x"
    progress["days_done"]["t0-d1"] = "2026-01-01"
    cleanup_progress(plan, progress)
    assert "nie-ma" not in progress["steps_done"] and "t0-d1" in progress["days_done"]
