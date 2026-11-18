import json

import pytest

from cyberquest import importer
from cyberquest.logic import find_day

MD = """# Coś na górze
## Tydzień 3: Sieci od podstaw
Umiem po tygodniu: liczę podsieci
### Pon — LAB
- [ ] Rozgrzewka (5 min)
- [ ] Pokój THM Intro to Networking (25 min) [https://tryhackme.com/room/introtonetworking]
  notatka: zrób też zadania dodatkowe
- [x] Przerwa (5 min)
- [ ] Subnetting [ćwiczenia](https://subnettingpractice.com) (20 min)
### Śr
- [ ] Skaner w Pythonie (30 min) {blok} https://docs.python.org/3/library/socket.html
  co robię: socket.connect_ex w pętli
"""


def test_parse_markdown():
    weeks = importer.parse_markdown(MD)
    assert len(weeks) == 1
    w = weeks[0]
    assert w["num"] == 3 and w["title"] == "Sieci od podstaw" and w["can_do"] == "liczę podsieci"
    assert [d["weekday"] for d in w["days"]] == ["pon", "sr"]
    s = w["days"][0]["steps"]
    assert s[0] == {"text": "Rozgrzewka", "minutes": 5, "link": "", "type": "rozgrzewka", "note": "", "what": "", "_done": False}
    assert s[1]["link"] == "https://tryhackme.com/room/introtonetworking" and s[1]["minutes"] == 25
    assert s[1]["note"] == "zrób też zadania dodatkowe" and s[1]["type"] == "zadanie"
    assert s[2]["_done"] and s[2]["type"] == "przerwa"
    assert s[3]["link"] == "https://subnettingpractice.com" and s[3]["text"] == "Subnetting"
    sr = w["days"][1]["steps"][0]
    assert sr["type"] == "blok" and sr["link"].startswith("https://docs.python.org") and sr["what"].startswith("socket")


@pytest.mark.parametrize("bad", ["- [ ] krok", "## Tydzień 2\n- [ ] krok (5 min)", "## Tydzień 2\n### Xyz\n", "nic"])
def test_parse_markdown_errors(bad):
    with pytest.raises(importer.ImportError_):
        importer.parse_markdown(bad)


def test_apply_replaces_existing_week(plan):
    res = importer.apply_weeks(plan, importer.parse_markdown(MD))
    new = res["plan"]
    assert res["summary"][0]["num"] == 3 and not res["summary"][0]["created"] and res["summary"][0]["steps"] == 5
    _, w, d = find_day(new, "t3-pon")
    assert w["title"] == "Sieci od podstaw" and len(d["steps"]) == 4
    assert d["steps"][1]["text"].startswith("Pokój THM")
    assert len(res["done_steps"]) == 1
    assert len(find_day(new, "t3-wt")[2]["steps"]) == 5  # nietknięty dzień zostaje
    assert plan["stages"][1]["weeks"][2]["title"] == "Sieci TCP/IP i DNS"  # oryginał bez zmian


def test_apply_creates_new_week(plan):
    res = importer.apply_weeks(plan, importer.parse_markdown("## Tydzień 95\n### Pt\n- [ ] Bonus (10 min)\n"))
    assert res["summary"][0]["created"]
    last = res["plan"]["stages"][-1]["weeks"][-1]
    assert last["num"] == 95 and last["days"][0]["weekday"] == "pt"


def test_json_week_import(plan):
    data = {"num": 4, "title": "HTTP", "days": [{"weekday": "Pon", "steps": [
        {"text": "Burp", "minutes": 25, "type": "blok", "link": "https://portswigger.net"}, "Notatki (10 min)"]}]}
    parsed = importer.parse_json(data)
    assert parsed["kind"] == "weeks"
    res = importer.apply_weeks(plan, parsed["weeks"])
    steps = find_day(res["plan"], "t4-pon")[2]["steps"]
    assert [s["minutes"] for s in steps] == [25, 10]
    with pytest.raises(importer.ImportError_):
        importer.parse_json({"days": []})
    with pytest.raises(importer.ImportError_):
        importer.parse_json("x")


def test_json_plan_import_and_validation(plan):
    assert importer.parse_json(json.loads(json.dumps(plan)))["kind"] == "plan"
    broken = json.loads(json.dumps(plan))
    broken["stages"][1]["weeks"][0]["days"][0]["steps"][0]["id"] = broken["stages"][1]["weeks"][0]["days"][0]["steps"][1]["id"]
    with pytest.raises(importer.ImportError_):
        importer.validate_plan(broken)
    no_ids = {"stages": [{"title": "X", "weeks": [{"num": 1, "days": [{"weekday": "pon", "steps": [{"text": "a"}]}]}]}]}
    importer.ensure_ids(no_ids)
    importer.validate_plan(no_ids)
    assert no_ids["stages"][0]["weeks"][0]["days"][0]["steps"][0]["type"] == "blok"


def test_export_roundtrip(plan):
    plan["stages"][1]["weeks"][0]["days"][0]["steps"][1]["what"] = "Bandit 0-5"
    plan["stages"][1]["weeks"][0]["days"][0]["steps"][1]["link"] = "https://overthewire.org"
    md = importer.export_markdown(plan, {"steps_done": {"t1-pon-k1": "x"}})
    assert "## Tydzień 1: Linux nawigacja i pliki" in md
    assert "- [x] Rozgrzewka (5 min)" in md
    weeks = importer.parse_markdown(md)
    assert len(weeks) == 91
    w1 = next(w for w in weeks if w["num"] == 1)
    assert w1["title"] == "Linux nawigacja i pliki"
    st = w1["days"][0]["steps"]
    assert st[1]["what"] == "Bandit 0-5" and st[1]["link"] == "https://overthewire.org" and st[1]["type"] == "blok"
    assert st[0]["_done"]
    orig = plan["stages"][1]["weeks"][0]["days"]
    assert [[(s["text"], s["minutes"], s["type"]) for s in d["steps"]] for d in orig] == \
           [[(s["text"], s["minutes"], s["type"]) for s in d["steps"]] for d in w1["days"]]
    w0 = next(w for w in weeks if w["num"] == 0)
    assert w0["days"][0]["steps"][1]["link"] == "https://aka.ms/myrecoverykey"
