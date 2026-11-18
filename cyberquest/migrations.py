"""Migracje pliku plan.json między wersjami (uruchamiane przy starcie, po kopii zapasowej).

Zasada: zmieniamy tylko to, czego użytkownik nie edytował (porównanie z domyślnymi danymi
starej wersji). Identyfikatory istniejących tygodni/dni/kroków zostają, więc postęp się nie gubi.
"""
from __future__ import annotations

import copy

from .plan_gen import CAN_DO, PLAN_VERSION, generate_plan, purchase_step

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


def migrate_plan(plan: dict) -> list[str]:
    """Aktualizuje plan do bieżącej wersji. Zwraca opis zmian (pusta lista = bez zmian)."""
    notes: list[str] = []
    if int(plan.get("version", 1)) < 2:
        notes += _v1_to_v2(plan)
        plan["version"] = 2
    if int(plan.get("version", 1)) < PLAN_VERSION:
        plan["version"] = PLAN_VERSION
    return notes
