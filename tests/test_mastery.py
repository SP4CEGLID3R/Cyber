"""Etap 6: opanowanie materiału, najsłabsze tematy, „Ćwicz ten temat”, kalendarz aktywności, seria opcjonalna."""
from datetime import date, datetime, timezone

from cyberquest import mastery


def _finish_and_answer(client, day_id, grade_for):
    for s in client.get(f"/api/day/{day_id}").json()["day"]["steps"]:
        client.post(f"/api/steps/{s['id']}", json={"done": True})
    qs = client.get(f"/api/questions/{day_id}").json()["questions"]
    for i, q in enumerate(qs):
        grade = "note" if q["kind"] == "note" else grade_for(i)
        client.post("/api/answers", json={"day_id": day_id, "qid": q["id"], "grade": grade,
                                          "text": "moja odpowiedź własnymi słowami, krótko"})
    return qs


def test_history_last_recall_rating_wins():
    progress = {"answers": [{"qid": "a", "grade": "wrong", "ts": "2026-12-01T10:00:00"},
                            {"qid": "b", "grade": "note", "ts": "2026-12-01T10:00:00"}],
                "review_log": [{"qid": "a", "rating": 4, "ts": "2026-12-02T10:00:00"},
                               {"qid": "c", "rating": 2, "ts": "2026-12-02T10:00:00"}],
                "srs": {"d": {}}}
    h = mastery.history(progress)
    assert h["a"]["rating"] == 4 and h["a"]["n"] == 2
    assert h["b"]["rating"] is None and h["b"]["seen"]          # notatka = widziane, jeszcze nie opanowane
    assert h["c"]["rating"] == 2 and h["d"]["seen"]


def test_mastery_overview_and_weakest(client):
    m = client.get("/api/mastery").json()
    assert m["total"]["mastered"] == 0 and m["weakest"] == [] and m["rated_topics"] == 0
    assert m["show_streak"] is True and m["calendar"]["active_30"] == 0
    _finish_and_answer(client, "t0-d1", lambda i: "ok" if i % 3 == 0 else "wrong")
    _finish_and_answer(client, "t0-d2", lambda i: "ok")
    m = client.get("/api/mastery").json()
    w0 = m["stages"][0]["weeks"][0]
    assert w0["started"] and w0["days_done"] == 2 and 0 < w0["mastered"] < w0["total"]
    assert m["weakest"][0]["day_id"] == "t0-d1" and m["weakest"][0]["weak"] > 0
    assert all(t["day_id"] != "t0-d2" for t in m["weakest"])     # same „Dobrze” — nie jest słabym tematem
    assert not m["stages"][1]["started"]
    assert {a["id"] for a in m["areas"]} == {"sieci", "linux", "windows", "web", "krypto", "ad", "obrona", "ai"}
    assert m["calendar"]["active_30"] == 1 and m["calendar"]["days"][-1]["actions"] > 0


def test_practice_weakest_first_and_rating_fixes_topic(client):
    qs = _finish_and_answer(client, "t0-d1", lambda i: "wrong" if i == 0 else "ok")
    graded = [q for q in qs if q["kind"] != "note"]
    p = client.get("/api/practice", params={"day": "t0-d1"}).json()
    assert p["items"][0]["id"] == graded[0]["id"] and p["weak"] == 1
    assert all(x["kind"] != "note" for x in p["items"])            # notatki wracają jako „recall”
    assert client.get("/api/practice").status_code == 400
    assert client.get("/api/practice", params={"day": "brak"}).status_code == 404
    assert client.get("/api/practice", params={"week": "t0"}).json()["total"] >= p["total"]
    assert client.get("/api/mastery").json()["weakest"][0]["day_id"] == "t0-d1"
    for it in p["items"]:
        client.post(f"/api/reviews/{it['id']}", json={"rating": 3, "day_id": "t0-d1", "ctx": "cwiczenie"})
    m = client.get("/api/mastery").json()
    assert m["weakest"] == [] and m["rated_topics"] == 1
    assert m["stages"][0]["weeks"][0]["days"][0]["recall_pct"] == 1


def test_calendar_minutes_include_timer_and_reviews():
    progress = {"review_log": [{"ts": "2026-12-05T10:00:00", "rating": 3}] * 6,
                "steps_done": {"k1": "2026-12-04T09:00:00+00:00"}, "answers": [], "days_done": {"d": "2026-12-04T10:00:00+00:00"}}
    timelog = {"entries": [{"start": datetime(2026, 12, 5, 8, tzinfo=timezone.utc).isoformat(),
                            "end": datetime(2026, 12, 5, 8, 30, tzinfo=timezone.utc).isoformat(), "seconds": 1800}]}
    cal = mastery.calendar(progress, timelog, date(2026, 12, 6))
    by = {d["date"]: d for d in cal["days"]}
    assert by["2026-12-05"]["minutes"] == 32 and by["2026-12-05"]["reviews"] == 6
    assert by["2026-12-04"]["actions"] == 1 and by["2026-12-04"]["lessons"] == 1 and by["2026-12-04"]["minutes"] == 0
    assert cal["active_30"] == 2 and cal["days"][-1]["date"] == "2026-12-06"
    assert date.fromisoformat(cal["days"][0]["date"]).weekday() == 0    # kolumny tygodni od poniedziałku


def test_show_streak_setting(client):
    assert client.put("/api/settings", json={"show_streak": False}).json()["summary"]["settings"]["show_streak"] is False
    assert client.get("/api/mastery").json()["show_streak"] is False
