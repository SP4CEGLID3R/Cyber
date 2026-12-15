import shutil

import pytest


def test_today_and_step_flow(client):
    t = client.get("/api/today").json()["today"]
    assert t["day"]["id"] == "t0-d1" and t["stage"]["num"] == 0 and t["position"]["index"] == 1
    assert t["always_materials"] and t["day"]["steps"][0]["hint"]
    for st in t["day"]["steps"]:
        r = client.post(f"/api/steps/{st['id']}", json={"done": True}).json()
    assert r["events"]["day_completed"] and r["events"]["xp_gain"] >= 60
    assert r["summary"]["today_id"] == "t0-d2"
    assert client.post("/api/steps/brak", json={"done": True}).status_code == 404
    client.post("/api/steps/t0-d2-k1/what", json={"what": "Opcje zasilania"})
    assert client.get("/api/day/t0-d2").json()["day"]["steps"][0]["what"] == "Opcje zasilania"


def test_timer_flow_and_entries(client):
    clock = client.app_state.clock
    r = client.post("/api/timer/start", json={"mode": "session", "day_id": "t1-pon"}).json()
    assert r["timer"]["active"]["step"]["text"] == "Rozgrzewka"
    assert client.post("/api/timer/start", json={"mode": "free"}).status_code == 400
    clock.tick(minutes=6)
    r = client.get("/api/timer").json()
    assert r["events"]["completed_steps"] == ["Rozgrzewka"]
    assert r["timer"]["active"]["step"]["text"] == "Blok 1"
    r = client.post("/api/timer/advance").json()
    assert r["timer"]["active"]["step"]["text"] == "Przerwa"
    client.post("/api/timer/pause")
    clock.tick(minutes=100)
    assert client.get("/api/timer").json()["timer"]["active"]["running"] is False
    client.post("/api/timer/resume")
    clock.tick(minutes=1)
    r = client.post("/api/timer/stop").json()
    assert r["events"]["entry"]["seconds"] == 7 * 60 and r["timer"]["active"] is None
    assert r["events"]["entry"]["day_type"] == "lab"
    # ręczne wpisy
    e = client.post("/api/time", json={"minutes": 30, "topic": "Wireshark", "day_id": "t3-pon"}).json()["entry"]
    assert client.put(f"/api/time/{e['id']}", json={"minutes": 45}).json()["entry"]["seconds"] == 2700
    assert len(client.get("/api/time").json()["entries"]) == 2
    assert client.delete(f"/api/time/{e['id']}").status_code == 200
    assert client.post("/api/time", json={"minutes": 0}).status_code == 400
    s = client.get("/api/stats").json()
    assert s["total_hours"] == round(7 / 60, 2) and s["xp"]["parts"]["timer"] == 7


def test_journal_next_step_and_notes(client):
    r = client.post("/api/journal", json={"did": "Bandit", "learned": "ls -la", "hard": "", "next": "Bandit 6",
                                          "day_id": "t1-pon"}).json()
    assert r["summary"]["next_step"] == "Bandit 6" and r["path"].startswith("00-Dziennik/")
    assert "first_journal" in [b["id"] for b in r["events"]["new_badges"]]
    assert client.post("/api/journal", json={}).status_code == 400
    n = client.post("/api/notes/new", json={"title": "Bandit 0", "template": "writeup", "plan_day": "t0-d1"}).json()
    assert n["path"] == "30-Writeupy/Bandit 0.md"
    assert {b["id"] for b in n["events"]["new_badges"]} >= {"first_note", "first_writeup"}
    client.put("/api/notes/file", json={"path": n["path"], "content": n["content"] + "\n#ssh tunel\n"})
    assert client.get("/api/notes/search", params={"q": "tunel"}).json()["results"][0]["path"] == n["path"]
    assert any(t["tag"] == "ssh" for t in client.get("/api/notes/tags").json()["tags"])
    assert client.get("/api/notes/for-day/t0-d1").json()["notes"][0]["path"] == n["path"]
    q = client.get("/api/quiz").json()
    assert q["prompt"].startswith("Odpytaj mnie z tych notatek: 5 pytań, po jednym, czekaj na moją odpowiedź.")
    assert q["notes"] >= 2 and "tunel" in q["prompt"]
    assert client.get("/api/notes/file", params={"path": "../data/plan.json"}).status_code == 400


def test_pause_and_settings(client):
    r = client.post("/api/pause", json={"on": True}).json()
    assert r["summary"]["paused"] and r["summary"]["streak"]["frozen_now"]
    r = client.post("/api/pause", json={"on": False}).json()
    assert not r["summary"]["paused"]
    s = client.put("/api/settings", json={"sounds": False, "font_size": 99, "vault_path": "moj-vault"}).json()
    assert s["summary"]["settings"]["font_size"] == 22 and s["vault_resolved"].endswith("moj-vault")
    assert (client.base / "moj-vault" / "00-Dziennik").is_dir()
    s = client.put("/api/settings", json={"font_size": 12}).json()
    assert s["summary"]["settings"]["font_size"] == 16  # minimum: tekst nie mniejszy niż 14 px


def test_settings_migrate_font_and_stage_accent(client):
    from cyberquest import logic
    assert logic.ensure_settings({"font_size": 16})["font_size"] == 17  # stary domyślny rozmiar → nowy
    assert logic.ensure_settings({"font_size": 16, "ui_version": 2})["font_size"] == 16
    assert logic.ensure_settings({"font_size": 13})["font_size"] == 16
    summ = client.get("/api/today").json()["summary"]
    assert summ["stage_color"].startswith("#") and summ["stage_num"] == 0


def test_plan_put_import_export(client):
    plan = client.get("/api/plan").json()["plan"]
    plan["stages"][0]["weeks"][0]["days"][0]["steps"].pop(0)
    assert client.put("/api/plan", json={"plan": plan}).status_code == 200
    assert len(client.get("/api/day/t0-d1").json()["day"]["steps"]) == 2
    bad = {"stages": [{"id": "a", "weeks": [{"id": "a", "days": []}]}]}
    assert client.put("/api/plan", json={"plan": bad}).status_code == 400
    md = "## Tydzień 2\n### Pon\n- [x] Rozgrzewka (5 min)\n- [ ] Lab (55 min)\n"
    prev = client.post("/api/import/markdown", json={"text": md}).json()
    assert prev["applied"] is False and prev["result"][0]["steps"] == 2
    r = client.post("/api/import/markdown", json={"text": md, "apply": True}).json()
    assert r["applied"] and r["events"]["xp_gain"] >= 10
    assert [s["minutes"] for s in client.get("/api/day/t2-pon").json()["day"]["steps"]] == [5, 55]
    assert client.post("/api/import/markdown", json={"text": "bzdura"}).status_code == 400
    j = client.post("/api/import/json", json={"data": '{"num": 2, "days": [{"weekday": "wt", "steps": ["A (5 min)"]}]}',
                                               "apply": True}).json()
    assert j["applied"]
    exp = client.get("/api/export/markdown")
    assert exp.status_code == 200 and "## Tydzień 2" in exp.text and "attachment" in exp.headers["content-disposition"]
    full = client.get("/api/export/json").json()
    r = client.post("/api/import/json", json={"data": full, "apply": False}).json()
    assert r["kind"] == "plan"


def test_exam_portfolio_badges(client):
    plan = client.get("/api/plan").json()["plan"]
    items = plan["stages"][0]["exam"]
    for q in items:
        r = client.post(f"/api/exam/{q['id']}", json={"done": True}).json()
    assert r["events"]["boss_defeated"] and "boss_1" in [b["id"] for b in r["events"]["new_badges"]]
    port = client.get("/api/portfolio").json()["items"]
    port[0]["status"] = "done"
    r = client.put("/api/portfolio", json={"items": port}).json()
    assert "portfolio_1" in [b["id"] for b in r["events"]["new_badges"]]
    b = client.get("/api/badges").json()
    assert len(b["badges"]) >= 30 and b["bosses"][0]["defeated"]


@pytest.mark.skipif(not shutil.which("git"), reason="brak gita")
def test_git_commit(client):
    st = client.get("/api/git/status").json()
    assert st["is_repo"] is False
    assert client.post("/api/git/init").json()["is_repo"]
    client.post("/api/notes/new", json={"title": "A", "template": "pojecie"})
    st = client.get("/api/git/status").json()
    assert any(c["path"].endswith("A.md") for c in st["changes"])
    r = client.post("/api/git/commit", json={"message": "Notatki"}).json()
    assert r["status"]["changes"] == [] and "first_commit" in [b["id"] for b in r["events"]["new_badges"]]
    assert client.post("/api/git/commit", json={"message": "x"}).status_code == 400


def test_backup_on_start(tmp_path):
    from cyberquest.server import create_app
    create_app(tmp_path, tmp_path / "data")
    create_app(tmp_path, tmp_path / "data")
    backups = list((tmp_path / "data" / "backups").iterdir())
    assert len(backups) == 1 and (backups[0] / "plan.json").exists()


def test_static_pages(client):
    assert client.get("/api/ping").json() == {"app": "cyber-quest"}


def test_lesson_note_autosave(client):
    day_id = client.get("/api/today").json()["today"]["day"]["id"]
    r = client.get(f"/api/lesson-note/{day_id}").json()
    assert r == {"path": None, "body": ""}
    # pusty tekst nie tworzy pliku
    assert client.put(f"/api/lesson-note/{day_id}", json={"body": "  "}).json()["path"] is None
    r = client.put(f"/api/lesson-note/{day_id}", json={"body": "# Moje notatki\nkopia na dysku E:"}).json()
    assert r["created"] and r["path"].endswith(".md")
    path = r["path"]
    # kolejne zapisy trafiają do tego samego pliku, frontmatter zostaje
    r2 = client.put(f"/api/lesson-note/{day_id}", json={"body": "drugi zapis", "path": path}).json()
    assert r2["path"] == path and not r2["created"]
    got = client.get(f"/api/lesson-note/{day_id}").json()
    assert got["path"] == path and got["body"].strip() == "drugi zapis"
    raw = client.get("/api/notes/file", params={"path": path}).json()
    assert raw["plan_day"] == day_id and "lekcja" in raw["tags"]
    # notatka jest widoczna jako notatka tego dnia
    assert any(n["path"] == path for n in client.get(f"/api/notes/for-day/{day_id}").json()["notes"])
    assert client.get("/api/lesson-note/nie-ma-takiego").status_code == 404


def test_lesson_position_and_view(client):
    assert client.put("/api/lesson-pos/t0-d1", json={"pos": 5, "total": 12}).json()["ok"]
    day = client.get("/api/day/t0-d1").json()["day"]
    assert day["lesson_pos"]["pos"] == 5 and day["lesson_pos"]["total"] == 12
    assert client.put("/api/lesson-pos/brak", json={"pos": 1}).status_code == 404
    assert client.put("/api/lesson-pos/t0-d1", json={"pos": "x"}).status_code == 400
    s = client.put("/api/settings", json={"lesson_view": {"lab": "seg", "read": "zly", "inne": "list"}}).json()
    assert s["summary"]["settings"]["lesson_view"] == {"read": "seg", "lab": "seg"}


def test_questions_from_zanotuj_and_answer_saved_to_note(client):
    q = client.get("/api/questions/t0-d1").json()
    notes = [x for x in q["questions"] if x["kind"] == "note"]
    assert notes and notes[0]["source"] == "zanotuj" and q["note_path"] is None
    qid = notes[0]["id"]
    r = client.post("/api/answers", json={"day_id": "t0-d1", "qid": qid, "grade": "note",
                                          "text": "Kopia leży na dysku USB w szufladzie, klucz w Bitwardenie."}).json()
    assert r["note_path"] and r["own_words"] and r["xp"] == 15 and r["events"]["xp_gain"] >= 15
    body = client.get("/api/lesson-note/t0-d1").json()["body"]
    assert "## Zanotuj" in body and f"### {notes[0]['text']}" in body and "szufladzie" in body
    # druga odpowiedź podmienia pierwszą, bez duplikatu nagłówka i bez drugiego XP
    r2 = client.post("/api/answers", json={"day_id": "t0-d1", "qid": qid, "grade": "note", "text": "Nowa wersja odpowiedzi."}).json()
    body = client.get("/api/lesson-note/t0-d1").json()["body"]
    assert body.count(notes[0]["text"]) == 1 and "Nowa wersja" in body and "szufladzie" not in body and r2["xp"] == 0
    assert client.get("/api/questions/t0-d1").json()["questions"][len(q["questions"]) - len(notes)]["prev"] == "Nowa wersja odpowiedzi."


def test_answer_copied_from_lesson_gets_no_xp(client):
    q = client.get("/api/questions/t0-d1").json()
    note = next(x for x in q["questions"] if x["kind"] == "note")
    lesson = client.get("/api/lesson/t0-d1").json()["lesson"]
    copied = lesson["remember"][0]
    r = client.post("/api/answers", json={"day_id": "t0-d1", "qid": note["id"], "grade": "note", "text": copied}).json()
    assert r["own_words"] is False and r["xp"] == 0


def test_answer_validation(client):
    q = client.get("/api/questions/t0-d1").json()["questions"]
    note = next(x for x in q if x["kind"] == "note")
    assert client.post("/api/answers", json={"day_id": "t0-d1", "qid": note["id"], "grade": "note", "text": " "}).status_code == 400
    assert client.post("/api/answers", json={"day_id": "t0-d1", "qid": "nieistnieje", "grade": "ok"}).status_code == 404
    assert client.post("/api/answers", json={"day_id": "t0-d1", "qid": note["id"], "grade": "super"}).status_code == 400
    assert client.post("/api/answers", json={"day_id": "brak", "qid": note["id"], "grade": "ok"}).status_code == 404


def test_week_questions_interleaved(client):
    day = client.get("/api/day/t0-d1").json()
    wid = day["week"]["id"]
    w = client.get(f"/api/questions/week/{wid}").json()
    assert w["mode"] == "week" and all(x["kind"] != "note" for x in w["questions"])
    note = next(x for x in client.get("/api/questions/t0-d1").json()["questions"] if x["kind"] == "note")
    client.post("/api/answers", json={"day_id": "t0-d1", "qid": note["id"], "grade": "note", "text": "Moja odpowiedź własnymi słowami."})
    w = client.get(f"/api/questions/week/{wid}").json()
    rec = [x for x in w["questions"] if x["kind"] == "recall"]
    assert rec and rec[0]["answer"] == "Moja odpowiedź własnymi słowami."
    r = client.post("/api/answers", json={"day_id": "t0-d1", "qid": rec[0]["id"], "grade": "partial", "recall": True}).json()
    assert r["ok"] and r["xp"] == 0  # tego dnia było już XP za to pytanie (notatka)
    assert client.get("/api/questions/week/brak").status_code == 404


def test_lab_hints_tasks_and_reference(client):
    day = client.get("/api/day/t1-wt").json()
    blok1 = next(s for s in day["day"]["steps"] if s["text"] == "Blok 1")
    assert [h["level"] for h in blok1["hints"]] == ["kierunek", "narzędzie", "komenda", "rozwiązanie"]
    lesson = client.get("/api/lesson/t1-wt").json()["lesson"]
    assert lesson["debrief"] and lesson["defense"]
    tasks = [q for q in day["questions"] if q["kind"] == "task"]
    assert len(tasks) == 3 and all(q["format"] and q["step_id"] for q in tasks)
    t = next(q for q in tasks if q["answer"] == "-file07")
    # serwer sam sprawdza zadanie z labu: „ok” ze złą odpowiedzią → wrong, bez XP za ok
    r = client.post("/api/answers", json={"day_id": "t1-wt", "qid": t["id"], "grade": "ok", "text": "-file03"}).json()
    assert r["xp"] == 4
    assert client.get("/api/questions/t1-wt").json()["last"].get(t["id"]) == "wrong"
    ref = client.get("/api/reference").json()
    assert any(g["term"] == "SSH" for g in ref["glossary"]) and "find" in ref["flags"]
    sheet = client.get(f"/api/cheatsheet/{day['week']['id']}").json()
    cmds = [c["cmd"] for c in sheet["commands"]]
    assert "ls -la" in cmds and any(c.startswith("find /") for c in cmds) and sheet["concepts"]
    assert client.get("/api/cheatsheet/brak").status_code == 404


def test_reviews_queue_rate_and_xp(client, clock):
    # utrwalenie: błędna odpowiedź → karta do powtórki za 10 minut
    qs = client.get("/api/questions/t0-d1").json()["questions"]
    closed = next(q for q in qs if q["kind"] == "closed")
    client.post("/api/answers", json={"day_id": "t0-d1", "qid": closed["id"], "grade": "wrong"})
    r = client.get("/api/reviews").json()
    assert r["due"] == 0 and r["cards"] == 1
    clock.tick(minutes=11)
    r = client.get("/api/reviews").json()
    assert r["due"] == 1 and r["items"][0]["id"] == closed["id"] and r["items"][0]["preview"]["1"] == "za 10 min"
    assert client.get("/api/summary").json()["reviews"]["due"] == 1
    res = client.post(f"/api/reviews/{closed['id']}", json={"rating": 3}).json()
    assert res["xp"] == 5 and res["next"] and res["summary"]["reviews"]["due"] == 0
    assert client.post(f"/api/reviews/{closed['id']}", json={"rating": 3}).json()["xp"] == 0  # raz dziennie
    assert client.post(f"/api/reviews/{closed['id']}", json={"rating": 7}).status_code == 400
    assert client.post("/api/reviews/nieistnieje", json={"rating": 3, "day_id": "t0-d1"}).status_code == 404


def test_reviews_new_cards_from_completed_lessons_with_daily_limit(client):
    day = client.get("/api/day/t0-d1").json()
    for s in day["day"]["steps"]:
        client.post(f"/api/steps/{s['id']}", json={"done": True})
    client.put("/api/settings", json={"new_cards_per_day": 2})
    r = client.get("/api/reviews").json()
    assert r["new"] == 2 and all(x["is_new"] for x in r["items"]) and r["new_left"] == 2
    assert all(x["kind"] != "note" for x in r["items"])
    q = r["items"][0]
    client.post(f"/api/reviews/{q['id']}", json={"rating": 3, "day_id": q["day_id"]})
    r = client.get("/api/reviews").json()
    assert r["new_left"] == 1 and r["new"] == 1
    assert client.get("/api/summary").json()["settings"]["new_cards_per_day"] == 2


def test_export_backup_zip(client):
    import io
    import json as _json
    import zipfile
    st = client.get("/api/today").json()["today"]["day"]["steps"][0]["id"]
    client.post(f"/api/steps/{st}", json={"done": True})
    client.post("/api/notes/new", json={"template": "pojecie", "title": "Łódź SUID"})
    r = client.get("/api/export/backup")
    assert r.status_code == 200 and r.headers["content-type"] == "application/zip"
    assert "cyber-quest-kopia-" in r.headers["content-disposition"]
    z = zipfile.ZipFile(io.BytesIO(r.content))
    names = z.namelist()
    assert {"data/plan.json", "data/progress.json", "data/time_log.json", "data/settings.json", "README.txt"} <= set(names)
    assert "vault/10-Pojecia/Łódź SUID.md" in names and "vault/30-Writeupy/" in names
    assert not any("/." in n or n.startswith("vault/.") for n in names)
    assert st in _json.loads(z.read("data/progress.json"))["steps_done"]
