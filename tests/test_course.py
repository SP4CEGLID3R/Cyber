"""Etap 5: ekran „Dziś” (karta główna, plan dnia, cel, prognoza) i widok „Kurs”."""
from datetime import date, datetime, timedelta, timezone

from cyberquest import course


def _home(client):
    return client.get("/api/today").json()["home"]


def _finish(client, day_id):
    for s in client.get(f"/api/day/{day_id}").json()["day"]["steps"]:
        client.post(f"/api/steps/{s['id']}", json={"done": True})


def test_main_card_priority_lesson_resume_utr_reviews(client, clock):
    h = _home(client)
    assert h["main"]["kind"] == "lesson" and h["main"]["day"]["id"] == "t0-d1"
    assert [i["kind"] for i in h["plan"]] == ["lesson", "utr", "sleep"] and h["plan"][1]["day"]["utr"]["status"] == "later"
    # lekcja w toku
    first = client.get("/api/day/t0-d1").json()["day"]["steps"][0]["id"]
    client.post(f"/api/steps/{first}", json={"done": True})
    h = _home(client)
    assert h["main"]["kind"] == "resume" and h["main"]["day"]["status"] == "doing"
    # lekcja skończona → utrwalenie przed następną lekcją
    _finish(client, "t0-d1")
    h = _home(client)
    assert h["main"]["kind"] == "utr" and h["main"]["day"]["id"] == "t0-d1" and h["main"]["day"]["utr"]["status"] == "todo"
    assert "lesson" in [i["kind"] for i in h["plan"]] and len(h["plan"]) <= 4
    # błędna odpowiedź → karta wraca za 10 minut → zaległe powtórki wygrywają ze wszystkim
    qs = client.get("/api/questions/t0-d1").json()["questions"]
    closed = next(q for q in qs if q["kind"] == "closed")
    client.post("/api/answers", json={"day_id": "t0-d1", "qid": closed["id"], "grade": "wrong"})
    assert _home(client)["main"]["kind"] == "utr"
    clock.tick(minutes=11)
    h = _home(client)
    assert h["main"]["kind"] == "reviews" and h["main"]["due"] == 1 and h["plan"][0]["kind"] == "reviews"
    # utrwalenie w całości → status „done”, karta wraca do następnej lekcji
    for q in qs:
        client.post("/api/answers", json={"day_id": "t0-d1", "qid": q["id"], "grade": "note" if q["kind"] == "note" else "ok",
                                          "text": "moja odpowiedź własnymi słowami" if q["kind"] in ("note", "open") else q.get("answer", "")})
    client.post(f"/api/reviews/{closed['id']}", json={"rating": 3})
    h = _home(client)
    assert h["main"]["kind"] == "lesson" and h["main"]["day"]["id"] == "t0-d2"


def test_friday_week_review_in_day_plan(client):
    ids = [d["id"] for s in client.get("/api/plan").json()["plan"]["stages"] for w in s["weeks"] for d in w["days"]]
    for i in ids[: ids.index("t1-pt")]:
        client.post(f"/api/days/{i}", json={"done": True})
    h = _home(client)
    assert h["week_review"]["week_num"] == 1
    assert any(i["kind"] == "week" for i in h["plan"]) and len(h["plan"]) <= 4
    # przy remisie czasu ukończenia „ostatnia” lekcja to dalsza w planie
    assert h["main"]["kind"] in ("utr", "lesson")
    if h["main"]["kind"] == "utr":
        assert h["main"]["day"]["id"] == "t1-czw"


def test_daily_goal_minutes_and_settings(client, clock):
    client.post("/api/time", json={"minutes": 25, "topic": "Wireshark", "start": clock().isoformat()})
    g = _home(client)["goal"]
    assert g == {"minutes": 60, "timer": 25, "reviews": 0, "total": 25, "review_count": 0}
    assert client.put("/api/settings", json={"daily_goal_minutes": 5}).json()["summary"]["settings"]["daily_goal_minutes"] == 10
    client.put("/api/settings", json={"daily_goal_minutes": 45})
    assert _home(client)["goal"]["minutes"] == 45


def test_exam_dates_and_cert_forecast(client, clock):
    assert client.put("/api/settings", json={"exam_dates": {"secplus": "zła data"}}).status_code == 400
    exam = (clock().date() + timedelta(days=100)).isoformat()
    client.put("/api/settings", json={"exam_dates": {"secplus": exam, "nieznany": "2030-01-01"}})
    s = client.get("/api/settings").json()
    assert s["exam_dates"] == {"secplus": exam}
    certs = {c["id"]: c for c in _home(client)["course"]["certs"]}
    assert certs["secplus"]["days_left"] == 100 and certs["secplus"]["week"] == 30 and certs["pnpt"]["week"] == 64
    assert certs["secplus"]["reach"] < certs["pnpt"]["reach"] and certs["secplus"]["why"]
    client.put("/api/settings", json={"exam_dates": {"secplus": ""}})
    assert client.get("/api/settings").json()["exam_dates"] == {}
    meta = client.get("/api/meta").json()
    assert [c["id"] for c in meta["certs"]] == ["secplus", "pnpt"]


def test_course_view_statuses_and_skill_map(client):
    c = client.get("/api/course").json()
    assert len(c["stages"]) == 7 and c["stages"][0]["current"]
    d = c["stages"][0]["weeks"][0]["days"][0]
    assert d["status"] == "new" and d["utr"]["status"] == "later" and d["minutes"] > 0 and d["title"]
    _finish(client, "t0-d1")
    c = client.get("/api/course").json()
    d = c["stages"][0]["weeks"][0]["days"][0]
    assert d["status"] == "done" and d["utr"]["status"] == "todo" and d["steps_done"] == d["steps_total"]
    areas = {a["id"]: a for a in c["areas"]}
    assert set(areas) == {"sieci", "linux", "windows", "web", "krypto", "ad", "obrona", "ai"}
    assert 1 in areas["linux"]["weeks"] and 3 in areas["sieci"]["weeks"] and 32 in areas["ad"]["weeks"]
    assert 65 in areas["ai"]["weeks"] and 9 in areas["web"]["weeks"] and 5 not in areas["krypto"]["weeks"]
    assert c["pace"]["total"] == sum(s["total"] for s in c["stages"]) and c["pace"]["measured"] is False


def test_pace_from_last_four_weeks():
    plan = {"stages": [{"weeks": [{"num": n, "days": [{"id": f"d{n}-{i}"} for i in range(7)]} for n in range(10)]}]}
    today = date(2026, 12, 6)

    def ts(days_ago):
        return datetime(2026, 12, 6, 12, tzinfo=timezone.utc) - timedelta(days=days_ago)

    progress = {"days_done": {f"d0-{i}": ts(i * 2).isoformat() for i in range(7)}}
    progress["days_done"]["d1-0"] = ts(60).isoformat()  # sprzed 4 tygodni — nie liczy się do tempa
    p = course.pace(plan, progress, today)
    assert p["measured"] and p["days_per_week"] == 1.8 and p["left"] == 62
    assert p["eta"] == (today + timedelta(days=round(62 / 1.8 * 7))).isoformat()
    assert course.pace(plan, {"days_done": {}}, today)["rate"] == 7.0


def test_stopwatch_keeps_user_topic_with_day(client):
    r = client.post("/api/timer/start", json={"mode": "free", "topic": "Wireshark", "day_id": "t1-pon"}).json()
    assert r["timer"]["active"]["topic"] == "Wireshark" and r["timer"]["active"]["day_id"] == "t1-pon"
    client.post("/api/timer/stop")
    r = client.post("/api/timer/start", json={"mode": "free", "day_id": "t1-pon"}).json()
    assert r["timer"]["active"]["topic"] == "Linux nawigacja i pliki"



def test_backlog_after_break_does_not_block_lesson(client, clock):
    """Po przerwie: powitanie, jedna runda powtórek, a potem główną kartą jest lekcja — nawet gdy kolejka jest długa."""
    ids = [d["id"] for s in client.get("/api/plan").json()["plan"]["stages"] for w in s["weeks"] for d in w["days"]]
    for i in ids[:21]:
        client.post(f"/api/days/{i}", json={"done": True})
        for q in client.get(f"/api/questions/{i}").json()["questions"]:
            client.post("/api/answers", json={"day_id": i, "qid": q["id"], "grade": "note" if q["kind"] == "note" else "ok",
                                              "text": "moja odpowiedź własnymi słowami"})
    clock.tick(days=60)
    h = _home(client)
    assert h["gap_days"] == 60 and h["main"]["kind"] == "reviews" and h["main"]["due"] > 30
    for r in client.get("/api/reviews?limit=15").json()["items"]:
        client.post(f"/api/reviews/{r['id']}", json={"rating": 3})
    h = _home(client)
    assert h["main"]["kind"] == "lesson" and h["gap_days"] == 0
    assert h["plan"][0]["kind"] == "reviews" and h["plan"][0]["count"] > 15 and not h["plan"][0]["done"]


def test_day_with_only_reviews_counts_as_active(client, clock):
    qs = client.get("/api/questions/t0-d1").json()["questions"]
    closed = next(q for q in qs if q["kind"] == "closed")
    assert client.get("/api/today").json()["summary"]["streak"]["this_week_days"] == 0
    client.post("/api/answers", json={"day_id": "t0-d1", "qid": closed["id"], "grade": "ok"})
    assert client.get("/api/today").json()["summary"]["streak"]["this_week_days"] == 1


def test_market_meta_visible_and_wired_into_plan(client):
    """Meta rynku jest w API kursu, a jej obietnice (piątki, aplikowanie) naprawdę są w lekcjach."""
    from cyberquest import lessons
    m = client.get("/api/course").json()["market"]
    assert [t["id"] for t in m["tiers"]] == ["S", "A", "B", "C"] and m["checked"] < m["next_check"]
    assert all(i["name"] and i["why"] and i["where"] for t in m["tiers"] for i in t["items"])
    plan = client.get("/api/plan").json()["plan"]
    weeks = {w["num"]: w for s in plan["stages"] for w in s["weeks"]}

    def steps(num, wd):
        d = next(x for x in weeks[num]["days"] if x["weekday"] == wd)
        les = lessons.lesson_for_day(d, weeks[num])
        return " ".join(i for v in lessons.match_sections(les, d["steps"]).values() for i in v)   # tylko to, co widać w krokach

    assert "kc7cyber.com" in steps(5, "pt") and "kc7cyber.com" in steps(16, "pt")
    assert "professormesser.com" in steps(17, "pt") and "professormesser.com" in steps(30, "pt")
    assert "identity-access" in steps(31, "pt") and "rynek pracy" not in steps(53, "pt") + steps(4, "pt")
    assert "CV" in steps(30, "ndz")
    assert "Wyślij jedną aplikację" in steps(31, "ndz") and "Wyślij jedną aplikację" in steps(80, "ndz")
    assert "Wyślij jedną aplikację" not in steps(29, "ndz") + steps(53, "ndz") + steps(64, "ndz") + steps(81, "ndz")


def test_no_lesson_section_is_invisible(client):
    """Każda sekcja lekcji trafia do jakiegoś kroku — inaczej treść jest w pliku, ale nie w aplikacji."""
    from cyberquest import lessons
    plan = client.get("/api/plan").json()["plan"]
    lost = []
    for s in plan["stages"]:
        for w in s["weeks"]:
            for d in w["days"]:
                les = lessons.lesson_for_day(d, w)
                if not les:
                    continue
                shown = {i for v in lessons.match_sections(les, d["steps"]).values() for i in v}
                lost += [(d["id"], sec["label"]) for sec in les["sections"] if not set(sec["items"]) <= shown
                         and not (sec["label"] == "Rozgrzewka" and d["weekday"] == "pt")]   # piątek celowo bez rozgrzewki
    assert not lost, lost[:20]
