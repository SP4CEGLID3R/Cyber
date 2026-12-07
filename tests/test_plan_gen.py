import json

from cyberquest.logic import iter_days
from cyberquest.plan_gen import step_hint


def weeks(plan):
    return [(s["num"], w) for s in plan["stages"] for w in s["weeks"]]


def test_structure(plan):
    assert [s["num"] for s in plan["stages"]] == [0, 1, 2, 3, 4, 5, 6]
    nums = [w["num"] for _, w in weeks(plan)]
    assert nums == list(range(0, 91))
    assert [s["color"] for s in plan["stages"]][:5] == ["#ff8c00", "#00e5ff", "#39ff14", "#b15cff", "#ff2e63"]
    assert plan["version"] == 4


def test_week_topics_and_stages(plan):
    by_num = {w["num"]: (st, w) for st, w in weeks(plan)}
    assert by_num[1] == (1, by_num[1][1]) and by_num[1][1]["title"] == "Linux nawigacja i pliki"
    assert by_num[8][1]["title"] == "Pierwsze maszyny"
    assert by_num[9][0] == 2 and by_num[9][1]["title"] == by_num[10][1]["title"] == "Burp Suite i OWASP Top 10"
    assert by_num[24][1]["title"] == "Projekt i porządki w portfolio"
    assert by_num[25][0] == 3 and by_num[31][1]["title"] == "Eskalacja uprawnień Linux i Windows"
    assert by_num[32][1]["title"] == "Active Directory"
    assert by_num[52][1]["title"] == "Maszyny HTB i przygotowanie do certyfikatu"
    assert by_num[53][0] == 4 and by_num[53][1]["title"] == "Kursy PNPT (TCM Academy)"
    assert by_num[64][1]["title"] == "Egzamin PNPT i raport"
    assert by_num[65][0] == 5 and by_num[65][1]["title"] == "Jak działają aplikacje z LLM"
    assert by_num[65][1]["id"] == "ai65" and by_num[76][1]["title"] == "OWASP LLM Top 10, ATLAS i bug bounty AI"
    assert by_num[77][0] == 6 and by_num[77][1]["title"] == by_num[80][1]["title"] == "Przykładowy raport"
    assert by_num[81][1]["title"] == by_num[90][1]["title"] == "Aplikowanie i rozmowy"
    assert all(w["can_do"] for st, w in weeks(plan) if st in (4, 5))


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
    assert "https://nofluffjobs.com" in [m["url"] for m in s[6]["materials"]]
    llm = [m["url"] for m in s[5]["materials"]]
    for u in ["https://portswigger.net/web-security/llm-attacks", "https://genai.owasp.org", "https://gandalf.lakera.ai"]:
        assert u in llm
    assert plan["always_materials"][0]["url"] == "https://book.hacktricks.wiki"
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


def test_cost_policy_single_monthly_subscription(plan):
    """Wszystko darmowe poza jednym miesięcznym abonamentem (TryHackMe Premium, tyg. 25–52)
    i jednorazowym voucherem PNPT (egzamin + kursy TCM) opłacanym z oszczędności."""
    paid = [m for s in plan["stages"] for m in s["materials"] if m.get("paid")]
    assert [m["url"] for m in paid] == ["https://tryhackme.com/pricing", "https://certifications.tcm-sec.com/pnpt/"]
    assert "Silver Annual" not in json.dumps(plan, ensure_ascii=False)
    assert "PT1" not in json.dumps(plan, ensure_ascii=False)
    cancel = [(d["id"], st) for _, _, d in iter_days(plan) for st in d["steps"] if st["id"].endswith("-anuluj")]
    assert len(cancel) == 1 and cancel[0][0] == "t52-ndz" and "Anuluj" in cancel[0][1]["text"]
    save = [st["text"] for _, _, d in iter_days(plan) for st in d["steps"] if st["id"] == "t0-d7-k6"]
    assert "PNPT" in save[0] and "tygodnia 53" in save[0]
    buy = [st for _, _, d in iter_days(plan) for st in d["steps"] if st["id"] == "t24-ndz-kup"]
    assert len(buy) == 1 and "miesięczn" in buy[0]["text"] and "TryHackMe" in buy[0]["text"]
    assert "tyg. 25–52" in paid[0]["title"]
