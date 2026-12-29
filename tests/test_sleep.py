"""Powtórka przed snem i rano: dobór pytań, brak wpływu wieczoru na FSRS, doba nauki od 4:00, karta na „Dziś”."""
from cyberquest import sleep
from conftest import dt


def _finish(client, day_id, grade="ok"):
    client.post(f"/api/days/{day_id}", json={"done": True})
    qs = client.get(f"/api/questions/{day_id}").json()["questions"]
    for q in qs:
        client.post("/api/answers", json={"day_id": day_id, "qid": q["id"], "grade": "note" if q["kind"] == "note" else grade,
                                          "text": "moja odpowiedź własnymi słowami" if q["kind"] in ("note", "open") else q.get("answer", "")})
    return qs


def _home(client):
    return client.get("/api/today").json()["home"]


def _srs(client):
    return client.app_state.progress["srs"]


def test_study_day_starts_at_4():
    assert sleep.study_day(dt(2026, 5, 2, 0, 30)) == dt(2026, 5, 1).date()
    assert sleep.study_day(dt(2026, 5, 2, 4, 0)) == dt(2026, 5, 2).date()
    s = {"evening_from": 21}
    assert sleep.is_evening(s, dt(2026, 5, 2, 23)) and sleep.is_evening(s, dt(2026, 5, 2, 1))
    assert not sleep.is_evening(s, dt(2026, 5, 2, 20, 59)) and not sleep.is_evening({"evening_from": 0}, dt(2026, 5, 2, 23))


def test_nothing_before_first_lesson(client, clock):
    clock.set(2026, 5, 1, 22)
    r = client.get("/api/sleep/evening").json()
    assert r["items"] == [] and not r["done"]
    assert _home(client)["main"]["kind"] == "lesson"


def test_full_night(client, clock):
    clock.set(2026, 5, 1, 18)
    _finish(client, "t1-pon")
    assert _home(client)["main"]["kind"] != "evening"                  # za wcześnie
    clock.set(2026, 5, 1, 22, 30)
    main = _home(client)["main"]
    assert main["kind"] == "evening" and main["count"] == sleep.ROUND
    r = client.get("/api/sleep/evening").json()
    assert r["source"] == "today" and {q["day_id"] for q in r["items"]} == {"t1-pon"}
    before, xp = dict(_srs(client)), client.get("/api/summary").json()["xp"]
    for i, q in enumerate(r["items"]):
        res = client.post("/api/sleep/evening", json={"qid": q["id"], "day_id": q["day_id"], "ok": i < 3}).json()
        assert res["events"]["xp_gain"] == 0
    assert _srs(client) == before and client.get("/api/summary").json()["xp"] == xp   # wieczór nie rusza terminów ani punktów
    clock.set(2026, 5, 2, 0, 20)                                        # po północy to wciąż ten sam wieczór
    client.post("/api/sleep/evening", json={"done": True, "todo": " oddać książkę "})
    h = _home(client)
    assert h["main"]["kind"] == "night" and h["sleep"]["done"]
    assert client.get("/api/sleep/evening").json()["items"] == []
    # rano: te same pytania, najpierw te, które nie wyszły
    clock.set(2026, 5, 2, 7)
    h = _home(client)
    assert h["main"]["kind"] == "morning" and h["main"]["count"] == 5 and h["sleep"]["todo"] == "oddać książkę"
    m = client.get("/api/sleep/morning").json()
    ids = [q["id"] for q in r["items"]]
    assert [q["id"] for q in m["items"]] == ids[3:] + ids[:3]
    for q in m["items"]:
        res = client.post("/api/sleep/morning", json={"qid": q["id"], "rating": 3}).json()
    assert res["score"] == {"total": 5, "evening": 3, "morning": 5}
    assert client.app_state.progress["review_log"][-1]["ctx"] == "rano"
    assert all(_srs(client)[i]["last"].startswith("2026-05-02T07") for i in ids if not i.startswith(sleep.RECAP))
    h = _home(client)
    assert h["main"]["kind"] not in ("morning", "evening", "night") and h["sleep"]["todo"] == "oddać książkę"
    # to, co rano poszło dobrze, nie wraca tego samego dnia wieczorem jako „dzisiejsze”
    clock.set(2026, 5, 2, 22)
    assert client.get("/api/sleep/evening").json()["source"] == "last" and _home(client)["main"]["kind"] != "evening"
    clock.set(2026, 5, 2, 8)
    assert client.get("/api/sleep").json()["history"] == {"nights": 1, "total": 5, "morning": 5}


def test_weak_first_and_interrupted_round(client, clock):
    clock.set(2026, 5, 1, 20)
    qs = _finish(client, "t1-pon")
    weak = [q for q in qs if q["kind"] != "note"][-1]
    clock.set(2026, 5, 1, 20, 30)
    client.post(f"/api/reviews/{weak['id']}", json={"rating": 1, "day_id": "t1-pon"})
    clock.set(2026, 5, 1, 23)
    items = client.get("/api/sleep/evening").json()["items"]
    assert items[0]["id"] == weak["id"]
    for ok in (False, True):   # powrót karty na końcu rundy nie zmienia pierwszej odpowiedzi
        client.post("/api/sleep/evening", json={"qid": weak["id"], "day_id": "t1-pon", "ok": ok})
    r = client.get("/api/sleep/evening").json()
    assert r["rated"] == 1 and len(r["items"]) == 4 and weak["id"] not in [q["id"] for q in r["items"]]
    for q in r["items"]:
        client.post("/api/sleep/evening", json={"qid": q["id"], "day_id": "t1-pon", "ok": True})
    assert _home(client)["main"]["kind"] == "night"            # karta zamknięta przed ekranem końcowym
    client.app_state.progress["sleep"]["2026-05-01"]["cards"] = [{"qid": weak["id"], "day": "t1-pon", "ok": False}]
    clock.set(2026, 5, 2, 8)   # runda przerwana — rano pytamy tylko o to, co było
    m = client.get("/api/sleep/morning").json()
    assert [q["id"] for q in m["items"]] == [weak["id"]] and m["score"]["evening"] == 0


def test_morning_skips_cards_already_reviewed_and_old_nights(client, clock):
    clock.set(2026, 5, 1, 22)
    _finish(client, "t1-pon")
    items = client.get("/api/sleep/evening").json()["items"]
    for q in items:
        client.post("/api/sleep/evening", json={"qid": q["id"], "day_id": q["day_id"], "ok": True})
    clock.set(2026, 5, 2, 7)
    real = next(q for q in items if not q["id"].startswith(sleep.RECAP))
    client.post(f"/api/reviews/{real['id']}", json={"rating": 3})
    assert real["id"] not in [q["id"] for q in client.get("/api/sleep/morning").json()["items"]]
    clock.set(2026, 5, 3, 7)   # dzień przerwy: poranek nie wisi jako zaległość
    assert client.get("/api/sleep/morning").json()["items"] == [] and _home(client)["main"]["kind"] != "morning"


def test_fallback_to_last_lesson_is_only_a_hint(client, clock):
    clock.set(2026, 5, 1, 18)
    _finish(client, "t1-pon")
    clock.set(2026, 5, 4, 22)
    r = client.get("/api/sleep/evening").json()
    assert r["source"] == "last" and len(r["items"]) == 5
    h = _home(client)
    assert h["sleep"]["phase"] == "evening" and h["main"]["kind"] != "evening"


def test_recap_fills_lessons_without_questions(client, clock):
    clock.set(2026, 5, 1, 22)
    client.post("/api/days/t26-pon", json={"done": True})   # lekcja z samym „Zanotuj”, bez notatek
    items = client.get("/api/sleep/evening").json()["items"]
    assert [q["id"] for q in items] == ["zap-t26-pon"] and items[0]["ref"] and not items[0]["is_new"]
    client.post("/api/sleep/evening", json={"qid": "zap-t26-pon", "day_id": "t26-pon", "ok": True})
    clock.set(2026, 5, 2, 7)
    r = client.post("/api/sleep/morning", json={"qid": "zap-t26-pon", "rating": 3}).json()
    assert r["xp"] == 0 and "zap-t26-pon" not in _srs(client)


def test_every_lesson_can_fill_an_evening(client, clock):
    from cyberquest import lessons, plan_gen
    empty = [d["id"] for s in plan_gen.generate_plan()["stages"] for w in s["weeks"] for d in w["days"]
             if not (lessons.lesson_for_day(d, w) or {}).get("remember")]
    assert empty == []


def test_errors_and_settings(client, clock):
    clock.set(2026, 5, 1, 22)
    assert client.post("/api/sleep/evening", json={"qid": "zly", "day_id": "t1-pon", "ok": True}).status_code == 404
    assert client.post("/api/sleep/morning", json={"qid": "zly", "rating": 3}).status_code == 404
    assert client.post("/api/sleep/morning", json={"qid": "zly", "rating": 9}).status_code == 400
    for given, kept in ((3, 17), (30, 23), (0, 0), (20, 20)):
        client.put("/api/settings", json={"evening_from": given})
        assert client.get("/api/settings").json()["evening_from"] == kept
    client.put("/api/settings", json={"evening_from": 0})
    _finish(client, "t1-pon")
    h = _home(client)
    assert h["sleep"]["phase"] == "" and "sleep" not in [i["kind"] for i in h["plan"]]


def test_evening_counts_as_study_day(client, clock):
    clock.set(2026, 5, 1, 18)
    _finish(client, "t1-pon")
    clock.set(2026, 5, 4, 22)
    q = client.get("/api/sleep/evening").json()["items"][0]
    client.post("/api/sleep/evening", json={"qid": q["id"], "day_id": q["day_id"], "ok": True})
    from cyberquest import logic
    A = client.app_state
    assert dt(2026, 5, 4).date() in logic.active_dates(A.progress, A.timelog)
