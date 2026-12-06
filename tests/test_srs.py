from datetime import timedelta

from cyberquest import srs
from conftest import dt


def test_fsrs_first_review_and_order():
    now = dt(2026, 12, 6, 10)
    p = srs.preview(None, now)
    assert p == {"1": "za 10 min", "2": "jutro", "3": "za 4 dni", "4": "za 2 tyg."}
    c = srs.review(None, 3, now, "d1")
    assert c["state"] == "review" and c["ivl"] == 4 and c["day"] == "d1" and c["reps"] == 1
    assert not srs.is_due(c, now + timedelta(days=3)) and srs.is_due(c, now + timedelta(days=4, hours=-9))
    # po udanej powtórce w terminie odstęp rośnie, Trudne ≤ Dobrze < Łatwo
    later = now + timedelta(days=4)
    outs = srs._outcomes(c, later)
    assert outs[2][2] <= outs[3][2] < outs[4][2] and outs[3][2] > 4
    c2 = srs.review(c, 3, later)
    assert c2["s"] > c["s"]


def test_fsrs_lapse_relearning_short_step():
    now = dt(2026, 12, 6, 10)
    c = srs.review(srs.review(None, 3, now), 1, now + timedelta(days=4))
    assert c["state"] == "relearning" and c["lapses"] == 1 and c["ivl"] == 0
    assert not srs.is_due(c, now + timedelta(days=4, minutes=5))
    assert srs.is_due(c, now + timedelta(days=4, minutes=10))
    assert c["s"] <= 3.7145  # po zapomnieniu stabilność nie rośnie


def test_on_answer_and_seed():
    now = dt(2026, 12, 6, 10)
    p = {"answers": [{"qid": "a", "day": "d", "kind": "closed", "grade": "wrong", "ts": "2026-12-01T10:00:00+01:00"},
                     {"qid": "b", "day": "d", "kind": "note", "grade": "note", "ts": "2026-12-01T10:00:00+01:00"},
                     {"qid": "c", "day": "d", "kind": "recall", "grade": "skip", "ts": "2026-12-01T10:00:00+01:00"}]}
    assert srs.seed_from_answers(p) == 2 and p["srs_seeded"]
    assert p["srs"]["a"]["state"] == "learning" and p["srs"]["b"]["ivl"] == 4 and "c" not in p["srs"]
    assert srs.seed_from_answers(p) == 0
    # karta niewymagalna: dobra odpowiedź nie przesuwa terminu, błędna — tak
    due_before = p["srs"]["b"]["due"]
    srs.on_answer(p, "b", "d", "note", "note", dt(2026, 12, 2, 10))
    assert p["srs"]["b"]["due"] == due_before
    srs.on_answer(p, "b", "d", "recall", "wrong", dt(2026, 12, 2, 10))
    assert p["srs"]["b"]["state"] == "relearning"
    assert [q for q, _ in srs.due_cards(p, now)] == ["a", "b"]


def test_interval_labels_and_forecast():
    assert srs.interval_label(0) == "za 10 min" and srs.interval_label(1) == "jutro"
    assert srs.interval_label(5) == "za 5 dni" and srs.interval_label(21) == "za 3 tyg."
    assert srs.interval_label(90) == "za 3 mies." and srs.interval_label(400) == "za 1.1 r."
    now = dt(2026, 12, 6, 10)
    p = {"srs": {"x": srs.review(None, 2, now), "y": srs.review(None, 1, now)}}
    fc = srs.forecast(p, now, 3)
    assert [f["count"] for f in fc] == [1, 1, 0]
