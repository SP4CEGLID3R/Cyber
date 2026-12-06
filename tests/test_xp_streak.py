import random
from datetime import date, timedelta

from cyberquest import logic
from cyberquest.logic import (level_info, roll_loot, set_step_done, update_badges, weekly_streak, xp_breakdown,
                              xp_for_level, streak_info)
from conftest import dt


def test_xp_breakdown(plan, progress, timelog):
    assert xp_breakdown(plan, progress, timelog)["total"] == 0
    progress["steps_done"] = {"a": "x", "b": "x"}
    progress["days_done"] = {"d": "x"}
    progress["loot"] = {"a": {"xp": 25}}
    progress["notes_created"] = [{"path": "n.md"}]
    progress["journal"] = [{"date": "2026-01-01"}]
    progress["exam_done"] = {"q": "x"}
    progress["bosses_defeated"] = {"e1": "x"}
    progress["commits"] = 2
    timelog["entries"] = [{"seconds": 30 * 60 + 59}, {"seconds": 600}]
    xp = xp_breakdown(plan, progress, timelog)
    assert xp["parts"] == {"kroki": 20, "dni": 50, "timer": 40, "odpowiedzi": 0, "powtórki": 0, "notatki": 15, "dziennik": 20,
                           "sprawdziany": 25 + 250, "loot": 25, "commity": 10}
    assert xp["total"] == sum(xp["parts"].values())


def test_timer_xp_daily_cap(plan, progress, timelog):
    timelog["entries"] = [{"start": "2026-01-01T10:00:00", "seconds": 50 * 60}, {"start": "2026-01-01T12:00:00", "seconds": 50 * 60},
                          {"start": "2026-01-02T10:00:00", "seconds": 20 * 60}]
    assert xp_breakdown(plan, progress, timelog)["parts"]["timer"] == logic.XP_TIMER_DAY_CAP + 20


def test_answer_xp_once_per_day(progress):
    now = dt(2026, 1, 1)
    assert logic.answer_xp(progress, "q1", "closed", "ok", now) == logic.XP_ANSWER["ok"]
    progress["answers"] = [{"qid": "q1", "ts": logic.iso(now), "xp": 10}]
    assert logic.answer_xp(progress, "q1", "closed", "ok", now) == 0
    assert logic.answer_xp(progress, "q1", "closed", "wrong", dt(2026, 1, 2)) == logic.XP_ANSWER["wrong"]
    assert logic.answer_xp(progress, "n1", "note", "note", now, own_words=False) == 0
    assert logic.answer_xp(progress, "n1", "note", "note", now) == logic.XP_NOTE_ANSWER
    progress["answers"].append({"qid": "n1", "ts": logic.iso(now), "xp": 15})
    assert logic.answer_xp(progress, "n1", "note", "note", dt(2026, 2, 1)) == 0


def test_no_loot_for_breaks(plan, progress):
    class AlwaysLoot(random.Random):
        def random(self):
            return 0.0
    day = plan["stages"][0]["weeks"][0]["days"][0]
    brk = next((s for s in day["steps"] if s.get("type") == "przerwa"), None)
    if brk:
        assert set_step_done(plan, progress, brk["id"], True, dt(2026, 1, 1), AlwaysLoot(1))["loot"] is None


def test_levels():
    assert level_info(0)["level"] == 1 and level_info(0)["title"] == "Script Kiddie"
    assert level_info(39)["level"] == 1 and level_info(40)["level"] == 2
    assert level_info(xp_for_level(10))["title"] == "Packet Sniffer"
    assert level_info(xp_for_level(20) - 1)["level"] == 19
    assert level_info(xp_for_level(20))["title"] == "Shell Popper"
    assert level_info(xp_for_level(30))["title"] == "Domain Admin"
    assert level_info(xp_for_level(40))["title"] == "Red Team Operator"
    li = level_info(xp_for_level(5) + 10)
    assert li["level_xp"] == 10 and 0 < li["progress"] < 1 and li["next_title"] == "Packet Sniffer"
    assert level_info(10 ** 6)["next_title"] is None


def test_loot_once_per_step(plan, progress):
    class AlwaysLoot(random.Random):
        def random(self):
            return 0.0
    rng = AlwaysLoot(3)
    sid = plan["stages"][0]["weeks"][0]["days"][0]["steps"][0]["id"]
    r1 = set_step_done(plan, progress, sid, True, dt(2026, 1, 1), rng)
    assert r1["loot"] and r1["loot"]["xp"] > 0
    set_step_done(plan, progress, sid, False, dt(2026, 1, 1), rng)
    r2 = set_step_done(plan, progress, sid, True, dt(2026, 1, 1), rng)
    assert r2["loot"] is None and len(progress["loot"]) == 1


def test_loot_chance():
    rng = random.Random(42)
    hits = sum(1 for _ in range(5000) if roll_loot(rng))
    assert 480 < hits < 720  # łup jest rzadki (~12%)


def days_of_week(ws: date, n: int):
    return {ws + timedelta(days=i) for i in range(n)}


MON = date(2026, 11, 16)  # poniedziałek


def test_streak_basic():
    dates = set()
    for k in (1, 2, 3):
        dates |= days_of_week(MON - timedelta(days=7 * k), 4)
    s = weekly_streak(dates, [], MON + timedelta(days=2))
    assert s["weeks"] == 3 and not s["this_week_ok"]
    dates |= days_of_week(MON, 4)
    s = weekly_streak(dates, [], MON + timedelta(days=4))
    assert s["weeks"] == 4 and s["this_week_ok"] and s["this_week_days"] == 4


def test_streak_broken_by_gap_and_short_week():
    dates = days_of_week(MON - timedelta(days=21), 5) | days_of_week(MON - timedelta(days=7), 4)
    assert weekly_streak(dates, [], MON)["weeks"] == 1
    dates = days_of_week(MON - timedelta(days=14), 5) | days_of_week(MON - timedelta(days=7), 3)
    s = weekly_streak(dates, [], MON)
    assert s["weeks"] == 0 and s["best"] == 1


def test_streak_frozen_by_pause():
    dates = days_of_week(MON - timedelta(days=21), 4) | days_of_week(MON - timedelta(days=7), 4)
    pause = [(MON - timedelta(days=13), MON - timedelta(days=10))]
    assert weekly_streak(dates, pause, MON)["weeks"] == 2
    assert weekly_streak(dates, [], MON)["weeks"] == 1


def test_streak_min_days_param():
    dates = days_of_week(MON - timedelta(days=7), 3)
    assert weekly_streak(dates, [], MON, min_days=3)["weeks"] == 1
    assert weekly_streak(dates, [], MON, min_days=4)["weeks"] == 0


def test_streak_info_uses_all_sources(progress, timelog):
    timelog["entries"] = [{"start": "2026-11-09T10:00:00+01:00", "seconds": 600}]
    progress["steps_done"] = {"a": "2026-11-10T10:00:00+01:00"}
    progress["days_done"] = {"d": "2026-11-11T10:00:00+01:00"}
    progress["journal"] = [{"date": "2026-11-12"}]
    s = streak_info(progress, timelog, {"min_days_per_week": 4}, MON)
    assert s["weeks"] == 1
    progress["pauses"] = [{"start": "2026-11-16", "end": None}]
    s = streak_info(progress, timelog, {"min_days_per_week": 4}, MON)
    assert s["frozen_now"]


def test_badges_persist(plan, progress, timelog):
    timelog["entries"] = [{"start": "2026-11-09T23:30:00+01:00", "seconds": 130 * 60}]
    new = update_badges(plan, progress, timelog, {}, dt(2026, 11, 16))
    ids = {b["id"] for b in new}
    assert {"first_session", "marathon", "night_owl"} <= ids
    assert update_badges(plan, progress, timelog, {}, dt(2026, 11, 16)) == []
    timelog["entries"] = []
    assert "marathon" in progress["badges"]  # odznaka zostaje na zawsze


def test_stats(plan, progress, timelog):
    timelog["entries"] = [
        {"start": "2026-11-16T10:00:00+01:00", "seconds": 3600, "day_type": "lab", "stage_id": "e1"},
        {"start": "2026-11-10T10:00:00+01:00", "seconds": 1800, "day_type": "kod", "stage_id": "e1"},
    ]
    progress["days_done"] = {"t0-d1": "x"}
    st = logic.compute_stats(plan, progress, timelog, MON + timedelta(days=1))
    assert st["total_hours"] == 1.5 and st["this_week_hours"] == 1.0
    assert st["weekly"][-1]["hours"] == 1.0 and st["weekly"][-2]["hours"] == 0.5
    assert {t["type"] for t in st["by_type"]} == {"lab", "kod"}
    assert st["stages"][0]["done"] == 1 and st["stages"][0]["days"] == 7
    assert st["heatmap"][-1]["date"] == "2026-11-17"
    assert any(h["minutes"] == 60 for h in st["heatmap"])
