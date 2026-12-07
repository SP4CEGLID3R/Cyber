import copy
import json

from cyberquest.logic import find_day, iter_days
from cyberquest.migrations import V1_ALWAYS_URLS, V1_E4_EXAM, V1_MATERIAL_URLS, migrate_plan
from cyberquest.plan_gen import RHYTHM, day_title, generate_plan, session_steps


def v1_plan() -> dict:
    """Plan w układzie wersji 1 (etapy 0–4, etap 4 = PNPT + raport + praca, tygodnie do 78)."""
    p = generate_plan()
    p["version"] = 1
    stages = p["stages"][:4]
    for sid, st in (("e1", stages[1]), ("e2", stages[2]), ("e3", stages[3])):
        st["materials"] = [{"title": u, "url": u} for u in sorted(V1_MATERIAL_URLS[sid])]
    for _, _, d in iter_days({"stages": stages}):
        d["steps"] = [s for s in d["steps"] if s["id"] != "t24-ndz-kup"]
        for s in d["steps"]:
            if s["text"].startswith("Konto HTB Academy"):
                s["text"] = "Konto HTB Academy"
    stages[3]["exam"][-1]["text"] = "Rozwiązałem 10 maszyn HTB z writeupami"
    weeks = []
    for n in range(53, 79):
        topic = "Kurs i egzamin PNPT" if n <= 64 else "Przykładowy raport" if n <= 68 else "Aplikowanie i rozmowy"
        wid = f"t{n}"
        weeks.append({"id": wid, "num": n, "title": topic, "can_do": "", "days": [
            {"id": f"{wid}-{wd}", "weekday": wd, "type": t, "title": day_title(wd, t, topic),
             "steps": session_steps(f"{wid}-{wd}", wd, t, m)} for wd, t, m in RHYTHM]})
    stages.append({"id": "e4", "num": 4, "title": "Certyfikat i praca", "color": "#ff2e63", "boss": "Władca Egzaminu",
                   "materials": [{"title": u, "url": u} for u in sorted(V1_MATERIAL_URLS["e4"])],
                   "exam": [{"id": f"e4-q{i + 1}", "text": t} for i, t in enumerate(V1_E4_EXAM)], "weeks": weeks})
    p["stages"] = stages
    p["always_materials"] = [{"title": u, "url": u} for u in sorted(V1_ALWAYS_URLS)]
    return p


def test_v1_to_latest_structure():
    p = v1_plan()
    notes = migrate_plan(p)
    assert notes and p["version"] == 4
    assert [s["id"] for s in p["stages"]] == ["e0", "e1", "e2", "e3", "e4", "e5", "e6"]
    e4, e5, e6 = p["stages"][4:]
    assert e4["title"] == "Certyfikat PNPT" and [w["num"] for w in e4["weeks"]] == list(range(53, 65))
    assert e4["weeks"][0]["title"] == "Kursy PNPT (TCM Academy)"
    assert "Kurs i egzamin PNPT" not in json.dumps(e4, ensure_ascii=False)
    assert "PT1" not in json.dumps(p, ensure_ascii=False)
    assert e4["weeks"][0]["days"][0]["title"].endswith("Kursy PNPT (TCM Academy)")
    assert [w["id"] for w in e5["weeks"]][0] == "ai65" and len(e5["weeks"]) == 12
    assert [w["num"] for w in e6["weeks"]] == list(range(77, 91))
    assert e6["weeks"][0]["id"] == "t65"  # stare id zostaje → postęp zachowany
    nums = [w["num"] for s in p["stages"] for w in s["weeks"]]
    assert nums == list(range(0, 91))
    assert any(m.get("paid") for m in p["stages"][3]["materials"])
    assert len(p["always_materials"]) == 3
    assert find_day(p, "t24-ndz")[2]["steps"][-1]["id"] == "t24-ndz-kup"
    assert "TryHackMe" in find_day(p, "t24-ndz")[2]["steps"][-1]["text"]
    assert find_day(p, "t52-ndz")[2]["steps"][-1]["id"] == "t52-ndz-anuluj"
    assert not any(s["id"].endswith("anuluj") for s in find_day(p, "t64-ndz")[2]["steps"])
    assert "darmowe" in find_day(p, "t0-d6")[2]["steps"][3]["text"]
    assert "zł/mies" in find_day(p, "t0-d7")[2]["steps"][-1]["text"]
    paid = [m["url"] for s in p["stages"] for m in s["materials"] if m.get("paid")]
    assert paid and all("tryhackme.com" in u or "tcm-sec.com/pnpt" in u for u in paid)
    assert "VulnHub" in p["stages"][3]["exam"][-1]["text"]
    ids = [x["id"] for _, _, d in iter_days(p) for x in [d] + d["steps"]]
    assert len(ids) == len(set(ids))


def test_migration_is_idempotent_and_respects_edits():
    p = v1_plan()
    p["stages"][1]["materials"].append({"title": "Moje", "url": "https://example.org"})
    p["stages"][4]["exam"][0]["text"] = "Mój własny cel"
    migrate_plan(p)
    assert "https://example.org" in [m["url"] for m in p["stages"][1]["materials"]]
    assert p["stages"][4]["exam"][0]["text"] == "Mój własny cel"
    snap = copy.deepcopy(p)
    assert migrate_plan(p) == [] and p == snap


def test_fresh_plan_needs_no_migration():
    p = generate_plan()
    assert migrate_plan(p) == []


def test_server_migrates_on_start(tmp_path):
    from fastapi.testclient import TestClient
    from cyberquest.server import create_app
    data = tmp_path / "data"
    data.mkdir()
    (data / "plan.json").write_text(json.dumps(v1_plan(), ensure_ascii=False), encoding="utf-8")
    (data / "progress.json").write_text(json.dumps({"days_done": {"t65-pon": "2026-01-01T10:00:00+01:00"}}), encoding="utf-8")
    c = TestClient(create_app(tmp_path, data))
    s = c.get("/api/summary").json()
    assert any("LLM" in n for n in s["notices"])
    assert c.get("/api/summary").json()["notices"] == []
    assert json.loads((data / "plan.json").read_text(encoding="utf-8"))["version"] == 4
    assert json.loads((data / "backups" / next((data / "backups").iterdir()).name / "plan.json").read_text(encoding="utf-8"))["version"] == 1
    day = c.get("/api/day/t65-pon").json()
    assert day["stage"]["id"] == "e6" and day["week"]["num"] == 77 and day["day"]["done"]
    assert c.get("/api/day/ai65-pon").json()["stage"]["title"] == "LLM i AI pentesting"


def v2_plan() -> dict:
    """Plan w wersji 2 (HTB Academy Silver Annual + CPTS)."""
    from cyberquest.migrations import V2_E4_EXAM, V2_E4_URLS, V2_PURCHASE_TEXT
    p = generate_plan()
    p["version"] = 2
    e3, e4 = p["stages"][3], p["stages"][4]
    e3["materials"] = [m for m in e3["materials"] if "tryhackme" not in m["url"]]
    e3["materials"].insert(0, {"title": "HTB Academy", "url": "https://academy.hackthebox.com", "paid": True})
    e4["title"] = "Certyfikat CPTS"
    e4["materials"] = [{"title": u, "url": u} for u in sorted(V2_E4_URLS)]
    e4["exam"] = [{"id": f"e4-q{i + 1}", "text": t} for i, t in enumerate(V2_E4_EXAM)]
    for w in e4["weeks"]:
        old = {"Kursy PNPT (TCM Academy)": "Ścieżka Penetration Tester (HTB Academy)",
               "Egzamin PNPT i raport": "Egzamin CPTS i raport"}.get(w["title"])
        if old:
            for d in w["days"]:
                d["title"] = d["title"].replace(w["title"], old)
            w["title"] = old
    for _, _, d in iter_days(p):
        d["steps"] = [s for s in d["steps"] if s["id"] not in ("t52-ndz-anuluj", "t0-d7-k6")]
        for s in d["steps"]:
            if s["id"] == "t24-ndz-kup":
                s["text"] = V2_PURCHASE_TEXT
    return p


def test_v2_to_v3_switches_to_monthly_subscription():
    p = v2_plan()
    notes = migrate_plan(p)
    assert p["version"] == 4 and any("TryHackMe" in n for n in notes)
    fresh = generate_plan()
    assert p["stages"][3]["materials"] == fresh["stages"][3]["materials"]
    assert p["stages"][4]["title"] == "Certyfikat PNPT"
    assert p["stages"][4]["materials"] == fresh["stages"][4]["materials"]
    assert [w["title"] for w in p["stages"][4]["weeks"]] == [w["title"] for w in fresh["stages"][4]["weeks"]]
    assert p["stages"][4]["weeks"][-1]["days"][0]["title"].endswith("Egzamin PNPT i raport")
    assert "CPTS" not in json.dumps(p, ensure_ascii=False)
    assert "HTB Academy Silver" not in json.dumps(p, ensure_ascii=False)
    assert migrate_plan(p) == []


def v3_plan() -> dict:
    """Plan w wersji 3 (TryHackMe Premium do tygodnia 64 + certyfikat PT1)."""
    from cyberquest.migrations import (CAN_DO_V3, V3_CANCEL, V3_E4_EXAM, V3_E4_TITLE, V3_E4_URLS, V3_PURCHASE_NOTE,
                                       V3_SAVINGS_TEXT, V3_THM_TITLE, V3_TOPICS)
    p = generate_plan()
    p["version"] = 3
    for m in p["stages"][3]["materials"]:
        if m.get("paid"):
            m["title"] = V3_THM_TITLE
    e4 = p["stages"][4]
    e4["title"] = V3_E4_TITLE
    e4["materials"] = [{"title": u, "url": u, "paid": "tryhackme" in u} for u in sorted(V3_E4_URLS)]
    e4["exam"] = [{"id": f"e4-q{i + 1}", "text": t} for i, t in enumerate(V3_E4_EXAM)]
    back = {v: k for k, v in V3_TOPICS.items()}
    for w in e4["weeks"]:
        if w["title"] in back:
            old = back[w["title"]]
            for d in w["days"]:
                d["title"] = d["title"].replace(w["title"], old)
            w["title"], w["can_do"] = old, CAN_DO_V3[old]
    for _, _, d in iter_days(p):
        d["steps"] = [s for s in d["steps"] if s["id"] != "t52-ndz-anuluj"]
        for s in d["steps"]:
            if s["id"] == "t0-d7-k6":
                s["text"] = V3_SAVINGS_TEXT
            if s["id"] == "t24-ndz-kup":
                s["note"] = V3_PURCHASE_NOTE
        if d["id"] == "t64-ndz":
            d["steps"].append({"id": V3_CANCEL[0], "text": V3_CANCEL[1], "minutes": 5, "type": "zadanie",
                               "link": "https://tryhackme.com/pricing", "note": "", "what": ""})
    return p


def test_v3_to_v4_switches_to_pnpt():
    p = v3_plan()
    assert "PT1" in json.dumps(p, ensure_ascii=False)
    notes = migrate_plan(p)
    assert p["version"] == 4 and any("PNPT" in n for n in notes)
    assert p == generate_plan()
    assert "PT1" not in json.dumps(p, ensure_ascii=False)
    assert migrate_plan(p) == []


def test_v3_to_v4_keeps_user_edits():
    p = v3_plan()
    p["stages"][4]["exam"][1]["text"] = "Mój cel egzaminacyjny"
    p["stages"][4]["weeks"][0]["can_do"] = "Moje własne „umiem”"
    p["stages"][4]["materials"].append({"title": "Moje", "url": "https://example.org"})
    migrate_plan(p)
    e4 = p["stages"][4]
    assert e4["title"] == "Certyfikat PNPT" and e4["weeks"][0]["title"] == "Kursy PNPT (TCM Academy)"
    assert e4["exam"][1]["text"] == "Mój cel egzaminacyjny"
    assert e4["weeks"][0]["can_do"] == "Moje własne „umiem”"
    assert "https://example.org" in [m["url"] for m in e4["materials"]]


def test_url_renames_apply_once():
    from cyberquest.migrations import URL_RENAMES
    p = generate_plan()
    old, new = next(iter(URL_RENAMES.items()))
    for m in p["stages"][3]["materials"]:
        if m["url"] == new:
            m["url"] = old
    p["stages"][1]["materials"].append({"title": "Moje", "url": old})
    notes = migrate_plan(p)
    assert any("adresy" in n for n in notes)
    assert old not in json.dumps(p) and migrate_plan(p) == []
