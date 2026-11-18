from cyberquest.logic import iter_days
from cyberquest.plan_gen import step_hint


def weeks(plan):
    return [(s["num"], w) for s in plan["stages"] for w in s["weeks"]]


def test_structure(plan):
    assert [s["num"] for s in plan["stages"]] == [0, 1, 2, 3, 4]
    nums = [w["num"] for _, w in weeks(plan)]
    assert nums == list(range(0, 79))
    assert [s["color"] for s in plan["stages"]][0] == "#ff8c00"


def test_week_topics_and_stages(plan):
    by_num = {w["num"]: (st, w) for st, w in weeks(plan)}
    assert by_num[1] == (1, by_num[1][1]) and by_num[1][1]["title"] == "Linux nawigacja i pliki"
    assert by_num[8][1]["title"] == "Pierwsze maszyny"
    assert by_num[9][0] == 2 and by_num[9][1]["title"] == by_num[10][1]["title"] == "Burp Suite i OWASP Top 10"
    assert by_num[24][1]["title"] == "Projekt i porządki w portfolio"
    assert by_num[25][0] == 3 and by_num[31][1]["title"] == "Eskalacja uprawnień Linux i Windows"
    assert by_num[32][1]["title"] == "Active Directory"
    assert by_num[52][1]["title"] == "Maszyny HTB i przygotowanie do certyfikatu"
    assert by_num[53][0] == 4 and by_num[64][1]["title"] == "Kurs i egzamin PNPT"
    assert by_num[65][1]["title"] == by_num[68][1]["title"] == "Przykładowy raport"
    assert by_num[69][1]["title"] == by_num[78][1]["title"] == "Aplikowanie i rozmowy"


def test_week0_prep(plan):
    w0 = plan["stages"][0]["weeks"][0]
    assert len(w0["days"]) == 7
    assert all(st["type"] == "zadanie" for d in w0["days"] for st in d["steps"])
    links = [st["link"] for d in w0["days"] for st in d["steps"]]
    for url in ["https://aka.ms/myrecoverykey", "https://cachyos.org", "https://www.ventoy.net", "https://www.protondb.com",
                "https://www.virtualbox.org", "https://www.kali.org/get-kali/"]:
        assert url in links
    assert "sudo pacman -Syu" in " ".join(st["text"] for st in w0["days"][2]["steps"])


def test_rhythm(plan):
    w = plan["stages"][1]["weeks"][2]
    mins = {d["weekday"]: sum(s["minutes"] for s in d["steps"]) for d in w["days"]}
    assert mins == {"pon": 60, "wt": 60, "sr": 60, "czw": 60, "pt": 60, "sob": 120, "ndz": 130}
    types = {d["weekday"]: d["type"] for d in w["days"]}
    assert types == {"pon": "lab", "wt": "lab", "sr": "kod", "czw": "lab", "pt": "notatki", "sob": "maszyna", "ndz": "portfolio"}
    mon = w["days"][0]
    assert [(s["text"], s["minutes"], s["type"]) for s in mon["steps"]] == [
        ("Rozgrzewka", 5, "rozgrzewka"), ("Blok 1", 25, "blok"), ("Przerwa", 5, "przerwa"),
        ("Blok 2", 20, "blok"), ("Dziennik + commit", 5, "dziennik")]
    fri = w["days"][4]
    assert [s["minutes"] for s in fri["steps"]] == [20, 15, 20, 5]
    assert "quiz" in fri["steps"][1]["text"].lower()
    sun = w["days"][6]
    assert sun["steps"][-1]["text"] == "Plan następnego tygodnia" and sun["steps"][-1]["minutes"] == 10
    sat = w["days"][5]
    assert [s["minutes"] for s in sat["steps"]] == [5, 25, 5, 25, 5, 25, 5, 15, 10]
    assert w["title"] in mon["title"]


def test_unique_ids(plan):
    ids = [plan_id for s in plan["stages"] for plan_id in [s["id"]] + [q["id"] for q in s["exam"]]]
    for _, _, d in iter_days(plan):
        ids.append(d["id"])
        ids += [st["id"] for st in d["steps"]]
    ids += [w["id"] for _, w in weeks(plan)]
    assert len(ids) == len(set(ids))


def test_materials_and_exam(plan):
    s = plan["stages"]
    assert "https://overthewire.org/wargames/bandit/" in [m["url"] for m in s[1]["materials"]]
    assert "https://ippsec.rocks" in [m["url"] for m in s[3]["materials"]]
    assert "https://nofluffjobs.com" in [m["url"] for m in s[4]["materials"]]
    assert [m["url"] for m in plan["always_materials"]] == ["https://book.hacktricks.wiki",
                                                            "https://github.com/swisskyrepo/PayloadsAllTheThings"]
    assert all(st["exam"] for st in s)
    assert all(w.get("can_do") for _, w in weeks(plan) if 1 <= w["num"] <= 8)


def test_hints(plan):
    w = plan["stages"][1]["weeks"][0]
    lab_block = w["days"][0]["steps"][1]
    assert "Bandit" in step_hint("lab", w["title"], lab_block)
    kod = step_hint("kod", w["title"], w["days"][2]["steps"][1])
    assert kod.startswith("Np.")
    assert "Quiz" in step_hint("notatki", w["title"], w["days"][4]["steps"][1])
    assert step_hint("lab", "Nieznany temat", {"type": "blok", "text": "Blok"}).endswith("Nieznany temat")
