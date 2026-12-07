"""Migracje pliku plan.json między wersjami (uruchamiane przy starcie, po kopii zapasowej).

Zasada: zmieniamy tylko to, czego użytkownik nie edytował (porównanie z domyślnymi danymi
starej wersji). Identyfikatory istniejących tygodni/dni/kroków zostają, więc postęp się nie gubi.
"""
from __future__ import annotations

import copy

from .plan_gen import CAN_DO, PLAN_VERSION, THM_PREMIUM, cancel_step, generate_plan, purchase_step

V1_MATERIAL_URLS = {
    "e1": {"https://overthewire.org/wargames/bandit/", "https://tryhackme.com", "https://automatetheboringstuff.com",
           "https://www.wireshark.org"},
    "e2": {"https://portswigger.net/web-security", "https://owasp.org/www-project-top-ten/", "https://www.intigriti.com"},
    "e3": {"https://academy.hackthebox.com", "https://app.hackthebox.com", "https://gtfobins.github.io",
           "https://lolbas-project.github.io", "https://github.com/SpecterOps/BloodHound", "https://www.youtube.com/@ippsec",
           "https://ippsec.rocks"},
    "e4": {"https://certifications.tcm-sec.com/pnpt/", "https://github.com/juliocesarfort/public-pentesting-reports",
           "https://justjoin.it", "https://nofluffjobs.com"},
}
V1_ALWAYS_URLS = {"https://book.hacktricks.wiki", "https://github.com/swisskyrepo/PayloadsAllTheThings"}
V1_E4_EXAM = ["Zdany egzamin PNPT", "Gotowy przykładowy raport z pentestu", "CV i portfolio wysłane do co najmniej 20 firm",
              "Przećwiczone rozmowy techniczne"]
V1_PNPT_TOPIC = "Kurs i egzamin PNPT"
TEXT_REPLACEMENTS = {
    "Rozwiązałem 10 maszyn HTB z writeupami":
        "Rozwiązałem 10 maszyn (HTB, VulnHub) z notatkami; writeupy publikuję tylko z maszyn wycofanych",
    "Konto HTB Academy": "Konto HTB Academy (darmowe; abonament dopiero w tygodniu 25)",
}


def _urls(items: list[dict]) -> set[str]:
    return {m.get("url", "") for m in items}


def _retopic(week: dict, new_topic: str, old_topic: str) -> None:
    week["title"] = new_topic
    if not week.get("can_do"):
        week["can_do"] = CAN_DO.get(new_topic, "")
    for d in week.get("days", []):
        if old_topic in d.get("title", ""):
            d["title"] = d["title"].replace(old_topic, new_topic)


def _v1_to_v2(plan: dict) -> list[str]:
    notes: list[str] = []
    new = generate_plan()
    nst = {s["id"]: s for s in new["stages"]}

    for s in plan.get("stages", []):
        sid = s.get("id")
        if sid in V1_MATERIAL_URLS and sid != "e4" and _urls(s.get("materials", [])) == V1_MATERIAL_URLS[sid]:
            s["materials"] = copy.deepcopy(nst[sid]["materials"])
            notes.append(f"Zaktualizowano materiały etapu {s.get('num')}")
        for q in s.get("exam", []):
            q["text"] = TEXT_REPLACEMENTS.get(q.get("text", ""), q.get("text", ""))
        for w in s.get("weeks", []):
            for d in w.get("days", []):
                for st in d.get("steps", []):
                    st["text"] = TEXT_REPLACEMENTS.get(st.get("text", ""), st.get("text", ""))
                if d.get("id") == "t24-ndz" and not any(st.get("id") == "t24-ndz-kup" for st in d.get("steps", [])):
                    d.setdefault("steps", []).append(purchase_step())
                    notes.append("Dodano krok zakupu jedynego abonamentu (tydzień 24)")

    if _urls(plan.get("always_materials", [])) == V1_ALWAYS_URLS:
        plan["always_materials"] = copy.deepcopy(new["always_materials"])

    stages = plan.setdefault("stages", [])
    ids = {s.get("id") for s in stages}
    if "e5" in ids:
        return notes
    llm = copy.deepcopy(nst["e5"])
    e4_idx = next((i for i, s in enumerate(stages) if s.get("id") == "e4"), None)
    if e4_idx is None:
        stages.append(llm)
        notes.append("Dodano etap „LLM i AI pentesting”")
        return notes

    e4 = stages[e4_idx]
    insert = [llm]
    v1_late = [w for w in e4.get("weeks", []) if w.get("num", 0) >= 65]
    if e4.get("title") == "Certyfikat i praca" and "e6" not in ids:
        # podział starego etapu 4: certyfikat zostaje, raport i praca przechodzą do nowego etapu 6
        e4["weeks"] = [w for w in e4["weeks"] if w.get("num", 0) < 65]
        new_by_num = {w["num"]: w for w in nst["e4"]["weeks"]}
        for w in e4["weeks"]:
            if w.get("title") == V1_PNPT_TOPIC and w.get("num") in new_by_num:
                _retopic(w, new_by_num[w["num"]]["title"], V1_PNPT_TOPIC)
        e4["title"] = nst["e4"]["title"]
        if _urls(e4.get("materials", [])) == V1_MATERIAL_URLS["e4"]:
            e4["materials"] = copy.deepcopy(nst["e4"]["materials"])
        if [q.get("text") for q in e4.get("exam", [])] == V1_E4_EXAM:
            e4["exam"] = copy.deepcopy(nst["e4"]["exam"])
        e6 = copy.deepcopy(nst["e6"])
        e6["weeks"] = v1_late
        for w in v1_late:
            w["num"] = w.get("num", 0) + 12
        insert.append(e6)
        notes.append("Etap 4 podzielony: „Certyfikat CPTS” + nowy etap 6 „Raport, portfolio i praca” (tygodnie 77–90)")
    stages[e4_idx + 1:e4_idx + 1] = insert
    notes.append("Dodano etap 5 „LLM i AI pentesting” (tygodnie 65–76)")
    return notes


V2_E4_URLS = {"https://academy.hackthebox.com/path/preview/penetration-tester",
              "https://academy.hackthebox.com/preview/certifications/htb-certified-penetration-testing-specialist",
              "https://docs.sysreptor.com", "https://github.com/juliocesarfort/public-pentesting-reports"}
V2_E4_EXAM = ["Ukończona ścieżka Penetration Tester w HTB Academy", "Zdany egzamin CPTS",
              "Raport z egzaminu przygotowany w SysReptor"]
V2_TOPICS = {"Ścieżka Penetration Tester (HTB Academy)": "Ścieżka Jr Penetration Tester (TryHackMe)",
             "Egzamin CPTS i raport": "Egzamin PT1 i raport"}
V2_TEXTS = {"Konto HTB Academy (darmowe; abonament dopiero w tygodniu 25)": "Konto HTB Academy (opcjonalnie, darmowe konto)"}
V2_PURCHASE_TEXT = "Zakup HTB Academy Silver Annual — jedyny płatny abonament (sprawdź promocje)"


def _v2_to_v3(plan: dict) -> list[str]:
    """Zamiana rocznego HTB Academy (CPTS) na miesięczne TryHackMe Premium (PT1)."""
    notes: list[str] = []
    new = generate_plan()
    nst = {s["id"]: s for s in new["stages"]}
    for s in plan.get("stages", []):
        mats = s.get("materials", [])
        for i, m in enumerate(mats):
            if m.get("paid") and m.get("url") == "https://academy.hackthebox.com":
                mats[i] = dict(THM_PREMIUM)
                if not any("tryhackme.com/room/wreath" in x.get("url", "") for x in mats):
                    mats.insert(i + 1, next(dict(x) for x in nst["e3"]["materials"] if "wreath" in x["url"]))
                notes.append("Abonament w etapie 3: TryHackMe Premium (miesięcznie) zamiast rocznego HTB Academy")
                break
        if s.get("id") == "e4" and s.get("title") == "Certyfikat CPTS":
            s["title"] = nst["e4"]["title"]
            for w in s.get("weeks", []):
                if w.get("title") in V2_TOPICS:
                    old = w["title"]
                    if w.get("can_do") == CAN_DO_V2.get(old):
                        w["can_do"] = ""
                    _retopic(w, V2_TOPICS[old], old)
            if _urls(s.get("materials", [])) == V2_E4_URLS:
                s["materials"] = copy.deepcopy(nst["e4"]["materials"])
            if [q.get("text") for q in s.get("exam", [])] == V2_E4_EXAM:
                s["exam"] = copy.deepcopy(nst["e4"]["exam"])
            notes.append("Etap 4: certyfikat PT1 (TryHackMe) zamiast CPTS")
        for w in s.get("weeks", []):
            for d in w.get("days", []):
                steps = d.setdefault("steps", [])
                for st in steps:
                    st["text"] = V2_TEXTS.get(st.get("text", ""), st.get("text", ""))
                    if st.get("id") == "t24-ndz-kup" and st.get("text") == V2_PURCHASE_TEXT:
                        st.update({k: v for k, v in purchase_step().items() if k != "id"})
                if d.get("id") == "t0-d7" and not any(x.get("id") == "t0-d7-k6" for x in steps):
                    steps.append(copy.deepcopy(nst["e0"]["weeks"][0]["days"][6]["steps"][5]))
                    notes.append("Dodano krok: miesięczne odkładanie na egzamin (tydzień 0)")
    return notes


CAN_DO_V2 = {
    "Ścieżka Penetration Tester (HTB Academy)": "Przerabiam moduły ścieżki i mam z nich własne ściągi komend.",
    "Egzamin CPTS i raport": "Zdaję egzamin i oddaję raport, który mógłby trafić do klienta.",
}


V3_E4_TITLE = "Certyfikat PT1"
V3_TOPICS = {"Ścieżka Jr Penetration Tester (TryHackMe)": "Kursy PNPT (TCM Academy)",
             "Egzamin PT1 i raport": "Egzamin PNPT i raport"}
CAN_DO_V3 = {
    "Ścieżka Jr Penetration Tester (TryHackMe)": "Przerabiam moduły ścieżki i mam z nich własne ściągi komend.",
    "Egzamin PT1 i raport": "Zdaję egzamin PT1 i potrafię opisać znaleziska w raporcie, który mógłby trafić do klienta.",
}
V3_E4_URLS = {"https://tryhackme.com/path/outline/jrpenetrationtester",
              "https://tryhackme.com/certification/junior-penetration-tester",
              "https://docs.sysreptor.com", "https://github.com/juliocesarfort/public-pentesting-reports"}
V3_E4_EXAM = ["Ukończona ścieżka Jr Penetration Tester na TryHackMe", "Zdany egzamin PT1",
              "Raport ćwiczeniowy z laboratorium przygotowany w SysReptor"]
V3_THM_TITLE = "TryHackMe Premium — jedyny abonament (miesięczny, tylko tyg. 25–64)"
V3_SAVINGS_TEXT = "Zlecenie stałe ~80–90 zł/mies. na egzamin PT1 (cel: ok. 300 USD do tygodnia 60)"
V3_PURCHASE_NOTE = "Płać miesięcznie i anuluj w tygodniu 64. Podczas pauzy (urlop) też możesz go wyłączyć."
V3_CANCEL = ("t64-ndz-anuluj", "Anuluj TryHackMe Premium — dalej wszystko jest darmowe")


def _v3_to_v4(plan: dict) -> list[str]:
    """Etap 4: PNPT (TCM Security) zamiast PT1 (TryHackMe); abonament THM kończy się w tygodniu 52."""
    notes: list[str] = []
    new = generate_plan()
    nst = {s["id"]: s for s in new["stages"]}
    for s in plan.get("stages", []):
        for m in s.get("materials", []):
            if m.get("title") == V3_THM_TITLE:
                m["title"] = THM_PREMIUM["title"]
        if s.get("id") == "e4":
            changed = False
            if s.get("title") == V3_E4_TITLE:
                s["title"] = nst["e4"]["title"]
                changed = True
            for w in s.get("weeks", []):
                if w.get("title") in V3_TOPICS:
                    old = w["title"]
                    if w.get("can_do") == CAN_DO_V3.get(old):
                        w["can_do"] = ""
                    _retopic(w, V3_TOPICS[old], old)
                    changed = True
            if _urls(s.get("materials", [])) == V3_E4_URLS:
                s["materials"] = copy.deepcopy(nst["e4"]["materials"])
                changed = True
            if [q.get("text") for q in s.get("exam", [])] == V3_E4_EXAM:
                s["exam"] = copy.deepcopy(nst["e4"]["exam"])
                changed = True
            if changed:
                notes.append("Etap 4: certyfikat PNPT (TCM Security) zamiast PT1 (TryHackMe)")
        for w in s.get("weeks", []):
            for d in w.get("days", []):
                steps = d.setdefault("steps", [])
                for st in steps:
                    if st.get("text") == V3_SAVINGS_TEXT:
                        st["text"] = nst["e0"]["weeks"][0]["days"][6]["steps"][5]["text"]
                    if st.get("id") == "t24-ndz-kup" and st.get("note") == V3_PURCHASE_NOTE:
                        st["note"] = purchase_step()["note"]
                before = len(steps)
                steps[:] = [x for x in steps if (x.get("id"), x.get("text")) != V3_CANCEL]
                if len(steps) != before:
                    notes.append("Usunięto krok anulowania abonamentu z tygodnia 64")
                if d.get("id") == "t52-ndz" and not any(x.get("id") == "t52-ndz-anuluj" for x in steps):
                    steps.append(cancel_step())
                    notes.append("Abonament TryHackMe Premium anulujesz w tygodniu 52 (kursy etapu 4 są w voucherze PNPT)")
    return notes


# Adresy, które zmieniły się u źródła (stare przekierowują albo nie działają). Stosowane przy każdym starcie,
# niezależnie od wersji — także do materiałów dodanych przez użytkownika.
URL_RENAMES = {
    "https://gtfobins.github.io": "https://gtfobins.org",
    "https://owasp.org/API-Security/": "https://api-security.owasp.org/",
    "https://crucible.dreadnode.io": "https://app.dreadnode.io",  # Crucible przeniesiony do aplikacji Dreadnode
}


def _rename_urls(plan: dict) -> list[str]:
    n = 0
    items = list(plan.get("always_materials", []))
    for s in plan.get("stages", []):
        items += s.get("materials", [])
        items += [st for w in s.get("weeks", []) for d in w.get("days", []) for st in d.get("steps", [])]
    for it in items:
        for key in ("url", "link"):
            if it.get(key) in URL_RENAMES:
                it[key] = URL_RENAMES[it[key]]
                n += 1
    return [f"Zaktualizowano adresy linków, które zmieniły się u źródła ({n})"] if n else []


def migrate_plan(plan: dict) -> list[str]:
    """Aktualizuje plan do bieżącej wersji. Zwraca opis zmian (pusta lista = bez zmian)."""
    notes: list[str] = []
    if int(plan.get("version", 1)) < 2:
        notes += _v1_to_v2(plan)
        plan["version"] = 2
    if int(plan.get("version", 1)) < 3:
        notes += _v2_to_v3(plan)
        plan["version"] = 3
    if int(plan.get("version", 1)) < 4:
        notes += _v3_to_v4(plan)
        plan["version"] = 4
    if int(plan.get("version", 1)) < PLAN_VERSION:
        plan["version"] = PLAN_VERSION
    notes += _rename_urls(plan)
    return notes
