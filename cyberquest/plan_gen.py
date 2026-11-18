"""Generator domyślnego planu nauki (etapy → tygodnie → dni → kroki)."""
from __future__ import annotations

import uuid
from typing import Any

WEEKDAYS = ["pon", "wt", "sr", "czw", "pt", "sob", "ndz"]
WEEKDAY_LABELS = {"pon": "Pon", "wt": "Wt", "sr": "Śr", "czw": "Czw", "pt": "Pt", "sob": "Sob", "ndz": "Ndz"}
WEEKDAY_ALIASES = {
    "pon": "pon", "poniedzialek": "pon", "poniedziałek": "pon", "mon": "pon",
    "wt": "wt", "wto": "wt", "wtorek": "wt", "tue": "wt",
    "sr": "sr", "śr": "sr", "sro": "sr", "śro": "sr", "sroda": "sr", "środa": "sr", "wed": "sr",
    "czw": "czw", "czwartek": "czw", "thu": "czw",
    "pt": "pt", "pia": "pt", "pią": "pt", "piatek": "pt", "piątek": "pt", "fri": "pt",
    "sob": "sob", "sobota": "sob", "sat": "sob",
    "ndz": "ndz", "nd": "ndz", "nie": "ndz", "niedziela": "ndz", "sun": "ndz",
}

DAY_TYPES = {
    "prep": {"label": "PRZYGOTOWANIE", "icon": "🛠️", "color": "#ff9f1c"},
    "lab": {"label": "LAB", "icon": "🧪", "color": "#3a86ff"},
    "kod": {"label": "KOD", "icon": "💻", "color": "#39ff14"},
    "notatki": {"label": "NOTATKI + QUIZ", "icon": "📝", "color": "#ffe600"},
    "maszyna": {"label": "MASZYNA / BUG BOUNTY", "icon": "🎯", "color": "#ff3860"},
    "portfolio": {"label": "PORTFOLIO + PLAN", "icon": "🗂️", "color": "#b15cff"},
}

STEP_TYPES = ["rozgrzewka", "blok", "przerwa", "dziennik", "zadanie"]

STAGE_COLORS = ["#ff8c00", "#00e5ff", "#39ff14", "#b15cff", "#ff2e63"]

RHYTHM = [  # (dzień tygodnia, typ dnia, minuty)
    ("pon", "lab", 60), ("wt", "lab", 60), ("sr", "kod", 60), ("czw", "lab", 60),
    ("pt", "notatki", 60), ("sob", "maszyna", 120), ("ndz", "portfolio", 120),
]

ALWAYS_MATERIALS = [
    {"title": "HackTricks", "url": "https://book.hacktricks.wiki"},
    {"title": "PayloadsAllTheThings", "url": "https://github.com/swisskyrepo/PayloadsAllTheThings"},
]

STAGE_DEFS: list[dict[str, Any]] = [
    {
        "title": "Przygotowanie",
        "boss": "Strażnik Bootloadera",
        "materials": [],
        "exam": [
            "Mam kopię ważnych plików i zapisany klucz BitLocker",
            "CachyOS i Windows uruchamiają się z menu startowego",
            "Kali działa w VirtualBox i ma snapshot „czysty”",
            "Mam konta na platformach i vault w Obsidianie",
        ],
    },
    {
        "title": "Fundamenty",
        "boss": "Demon Roota",
        "materials": [
            {"title": "OverTheWire Bandit", "url": "https://overthewire.org/wargames/bandit/"},
            {"title": "TryHackMe", "url": "https://tryhackme.com"},
            {"title": "Automate the Boring Stuff", "url": "https://automatetheboringstuff.com"},
            {"title": "Wireshark", "url": "https://www.wireshark.org"},
        ],
        "exam": [
            "Przechodzę Bandit do poziomu 20 bez podpowiedzi",
            "Tłumaczę własnymi słowami TCP handshake, DNS i HTTP",
            "Piszę w Pythonie prosty skaner portów",
            "Skanuję maszynę nmapem i interpretuję wynik",
            "Rozwiązuję samodzielnie 3 łatwe maszyny",
        ],
    },
    {
        "title": "Bezpieczeństwo aplikacji webowych",
        "boss": "Hydra Wstrzyknięć",
        "materials": [
            {"title": "PortSwigger Web Security Academy", "url": "https://portswigger.net/web-security"},
            {"title": "OWASP Top 10", "url": "https://owasp.org/www-project-top-ten/"},
            {"title": "Intigriti", "url": "https://www.intigriti.com"},
        ],
        "exam": [
            "Rozwiązuję laby Apprentice z SQLi, XSS i kontroli dostępu",
            "Znajduję i opisuję podatność SSRF lub path traversal",
            "Testuję API i atakuję słabo podpisany JWT",
            "Mam metodykę rekonesansu i spisany pierwszy raport bug bounty",
            "Projekt webowy jest opisany w portfolio",
        ],
    },
    {
        "title": "Infrastruktura i Active Directory",
        "boss": "Lisz Domeny",
        "materials": [
            {"title": "HTB Academy", "url": "https://academy.hackthebox.com"},
            {"title": "Hack The Box", "url": "https://app.hackthebox.com"},
            {"title": "GTFOBins", "url": "https://gtfobins.github.io"},
            {"title": "LOLBAS", "url": "https://lolbas-project.github.io"},
            {"title": "BloodHound", "url": "https://github.com/SpecterOps/BloodHound"},
            {"title": "IppSec (YouTube)", "url": "https://www.youtube.com/@ippsec"},
            {"title": "ippsec.rocks", "url": "https://ippsec.rocks"},
        ],
        "exam": [
            "Eskaluję uprawnienia na Linuxie i Windowsie według własnej checklisty",
            "Tłumaczę Kerberos, NTLM i typowe ataki na AD",
            "Domowe laboratorium AD działa i jest opisane",
            "Rozwiązałem 10 maszyn HTB z writeupami",
        ],
    },
    {
        "title": "Certyfikat i praca",
        "boss": "Władca Egzaminu",
        "materials": [
            {"title": "PNPT (TCM Security)", "url": "https://certifications.tcm-sec.com/pnpt/"},
            {"title": "Publiczne raporty z pentestów", "url": "https://github.com/juliocesarfort/public-pentesting-reports"},
            {"title": "justjoin.it", "url": "https://justjoin.it"},
            {"title": "No Fluff Jobs", "url": "https://nofluffjobs.com"},
        ],
        "exam": [
            "Zdany egzamin PNPT",
            "Gotowy przykładowy raport z pentestu",
            "CV i portfolio wysłane do co najmniej 20 firm",
            "Przećwiczone rozmowy techniczne",
        ],
    },
]


def _weeks_spec() -> list[tuple[int, int, str]]:
    """Lista (etap, numer tygodnia, temat) dla tygodni 1–78."""
    spec: list[tuple[int, int, str]] = []
    s1 = ["Linux nawigacja i pliki", "Linux uprawnienia i procesy", "Sieci TCP/IP i DNS", "HTTP i strony WWW",
          "Python podstawy", "Python sieci", "nmap i Bash", "Pierwsze maszyny"]
    for i, t in enumerate(s1):
        spec.append((1, i + 1, t))
    s2 = ["Burp Suite i OWASP Top 10", "SQL injection", "XSS", "Logowanie i kontrola dostępu",
          "SSRF, path traversal, upload plików", "API i JWT", "Rekonesans do bug bounty", "Projekt i porządki w portfolio"]
    w = 9
    for t in s2:
        for _ in range(2):
            spec.append((2, w, t)); w += 1
    s3 = ["Eskalacja uprawnień Linux i Windows", "Active Directory", "Domowe laboratorium AD",
          "Maszyny HTB i przygotowanie do certyfikatu"]
    for t in s3:
        for _ in range(7):
            spec.append((3, w, t)); w += 1
    for t, n in (("Kurs i egzamin PNPT", 12), ("Przykładowy raport", 4), ("Aplikowanie i rozmowy", 10)):
        for _ in range(n):
            spec.append((4, w, t)); w += 1
    assert w == 79
    return spec


PREP_DAYS: list[tuple[str, list[tuple[str, int, str]]]] = [
    ("Kopie i dyski", [
        ("Kopia ważnych plików (dokumenty, zdjęcia, zapisy gier) na dysk zewnętrzny lub chmurę", 30, ""),
        ("Zapisanie klucza odzyskiwania BitLocker", 10, "https://aka.ms/myrecoverykey"),
        ("Sprawdzenie wolnego miejsca i listy dysków (Zarządzanie dyskami)", 15, ""),
    ]),
    ("Przygotowanie Windowsa i pendrive'a", [
        ("Wyłączenie Szybkiego uruchamiania w Windows (Opcje zasilania)", 10, ""),
        ("Zwolnienie 150–200 GB albo przygotowanie osobnego SSD", 30, ""),
        ("Pobranie CachyOS KDE", 15, "https://cachyos.org"),
        ("Pendrive startowy przez Ventoy", 20, "https://www.ventoy.net"),
    ]),
    ("Instalacja CachyOS", [
        ("Test CachyOS w trybie live (Wi-Fi, dźwięk, grafika)", 20, ""),
        ("Instalacja CachyOS obok Windowsa", 45, ""),
        ("Sprawdzenie menu startowego (oba systemy się uruchamiają)", 10, ""),
        ("Aktualizacja systemu: `sudo pacman -Syu`", 10, ""),
    ]),
    ("Gry na Linuxie", [
        ("Instalacja Steam i włączenie Protona", 20, ""),
        ("Instalacja i test Black Desert", 30, ""),
        ("W razie problemów: GE-Proton przez ProtonUp-Qt", 20, ""),
        ("Sprawdzenie raportów na ProtonDB", 10, "https://www.protondb.com"),
    ]),
    ("Laboratorium: VirtualBox + Kali", [
        ("Instalacja VirtualBox", 20, "https://www.virtualbox.org"),
        ("Obraz Kali dla VirtualBox: import i pierwsze uruchomienie", 30, "https://www.kali.org/get-kali/"),
        ("Snapshot „czysty” maszyny Kali", 5, ""),
    ]),
    ("Konta i społeczności", [
        ("Konto TryHackMe", 5, "https://tryhackme.com"),
        ("Konto PortSwigger Academy", 5, "https://portswigger.net/web-security"),
        ("Konto Hack The Box", 5, "https://app.hackthebox.com"),
        ("Konto HTB Academy", 5, "https://academy.hackthebox.com"),
        ("Konto GitHub", 5, "https://github.com"),
        ("Konto Intigriti", 5, "https://www.intigriti.com"),
        ("Dołączenie do Discordów TryHackMe i Hack The Box", 10, ""),
    ]),
    ("Notatki i plan", [
        ("Instalacja Obsidiana", 10, "https://obsidian.md"),
        ("Vault z folderami 00-Dziennik, 10-Pojecia, 20-Sciagi, 30-Writeupy, 40-Bug-bounty", 15, ""),
        ("Prywatne repo na GitHubie z notatkami", 15, "https://github.com/new"),
        ("README profilu na GitHubie", 20, "https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme"),
        ("Plan tygodnia 1", 15, ""),
    ]),
]

CAN_DO = {
    "Linux nawigacja i pliki": "Poruszam się po systemie plików, wyszukuję pliki (find, grep) i czytam ich zawartość bez myszki.",
    "Linux uprawnienia i procesy": "Czytam i zmieniam uprawnienia (chmod, chown, SUID), zarządzam procesami i usługami.",
    "Sieci TCP/IP i DNS": "Tłumaczę model TCP/IP, handshake, porty i działanie DNS; czytam ruch w Wiresharku.",
    "HTTP i strony WWW": "Rozumiem żądania/odpowiedzi HTTP, nagłówki, ciasteczka i sesje; używam narzędzi deweloperskich.",
    "Python podstawy": "Piszę skrypty z pętlami, funkcjami, plikami i obsługą błędów.",
    "Python sieci": "Używam socket i requests; piszę prosty skaner portów i klienta HTTP.",
    "nmap i Bash": "Skanuję hosty nmapem, interpretuję wyniki i automatyzuję zadania w Bashu.",
    "Pierwsze maszyny": "Przechodzę łatwą maszynę od rekonesansu do roota i piszę writeup.",
}

TOPIC_IDEAS: dict[str, dict[str, str]] = {
    "Linux nawigacja i pliki": {"lab": "Bandit poziomy 0–10, pokój THM „Linux Fundamentals”", "kod": "skrypt Bash szukający największych plików", "maszyna": "Bandit dalej bez podpowiedzi", "portfolio": "ściąga komend Linux na GitHubie"},
    "Linux uprawnienia i procesy": {"lab": "Bandit 10–20, pokój THM o uprawnieniach", "kod": "skrypt znajdujący pliki SUID", "maszyna": "łatwy pokój THM z eskalacją przez SUID", "portfolio": "notatka-pojęcie: uprawnienia rwx"},
    "Sieci TCP/IP i DNS": {"lab": "Wireshark: przechwyć i opisz handshake i zapytanie DNS", "kod": "skrypt robiący zapytania DNS (dig/Python)", "maszyna": "pokój THM o sieciach", "portfolio": "diagram modelu TCP/IP w notatkach"},
    "HTTP i strony WWW": {"lab": "curl + narzędzia deweloperskie: nagłówki, ciasteczka", "kod": "skrypt z requests logujący się do strony testowej", "maszyna": "pokój THM „How websites work”", "portfolio": "ściąga kodów i nagłówków HTTP"},
    "Python podstawy": {"lab": "rozdział Automate the Boring Stuff + ćwiczenia", "kod": "program do zmiany nazw plików w katalogu", "maszyna": "zadania programistyczne CTF dla początkujących", "portfolio": "repo z narzędziami: pierwszy skrypt"},
    "Python sieci": {"lab": "socket: klient i serwer echo", "kod": "wielowątkowy skaner portów", "maszyna": "pokój THM z automatyzacją w Pythonie", "portfolio": "skaner portów z README w repo"},
    "nmap i Bash": {"lab": "pokój THM o nmapie: typy skanów", "kod": "skrypt Bash automatyzujący nmap", "maszyna": "skan i wyliczenie usług na łatwej maszynie", "portfolio": "ściąga nmap"},
    "Pierwsze maszyny": {"lab": "łatwa maszyna THM krok po kroku", "kod": "skrypt pomocniczy do rekonesansu", "maszyna": "łatwa maszyna HTB (retired + IppSec)", "portfolio": "pierwszy writeup"},
    "Burp Suite i OWASP Top 10": {"lab": "PortSwigger: konfiguracja Burpa, Repeater, Intruder", "kod": "skrypt wysyłający żądania przez proxy Burpa", "maszyna": "program VDP na Intigriti: obejrzyj zakres", "portfolio": "notatka o OWASP Top 10"},
    "SQL injection": {"lab": "laby SQLi na PortSwigger (UNION, blind)", "kod": "skrypt do blind SQLi opartego na czasie", "maszyna": "maszyna z podatnością SQLi", "portfolio": "writeup laba SQLi"},
    "XSS": {"lab": "laby XSS na PortSwigger (reflected, stored, DOM)", "kod": "własny payload i strona testowa", "maszyna": "polowanie na XSS w programie VDP", "portfolio": "ściąga payloadów XSS"},
    "Logowanie i kontrola dostępu": {"lab": "laby uwierzytelniania i kontroli dostępu", "kod": "skrypt do brute force z limitem", "maszyna": "IDOR w programie bug bounty", "portfolio": "writeup o IDOR"},
    "SSRF, path traversal, upload plików": {"lab": "laby SSRF, path traversal i upload na PortSwigger", "kod": "serwer testowy podatny na upload", "maszyna": "maszyna z uploadem webshella", "portfolio": "ściąga SSRF"},
    "API i JWT": {"lab": "laby API i JWT na PortSwigger", "kod": "skrypt łamiący słaby sekret JWT", "maszyna": "testy API w programie bug bounty", "portfolio": "notatka o JWT"},
    "Rekonesans do bug bounty": {"lab": "subdomeny, wayback, ffuf", "kod": "pipeline rekonesansu w Bashu", "maszyna": "rekonesans wybranego programu Intigriti", "portfolio": "opis metodyki rekonesansu"},
    "Projekt i porządki w portfolio": {"lab": "dokończenie zaległych labów", "kod": "projekt: mały skaner webowy", "maszyna": "pełny test wybranego celu", "portfolio": "porządki w README i repozytoriach"},
    "Eskalacja uprawnień Linux i Windows": {"lab": "moduł HTB Academy o privesc + GTFOBins", "kod": "własny skrypt enumeracyjny", "maszyna": "maszyna HTB z privesc", "portfolio": "checklista privesc"},
    "Active Directory": {"lab": "moduł HTB Academy o AD, Kerberos", "kod": "skrypt parsujący wyniki BloodHound", "maszyna": "maszyna HTB z AD", "portfolio": "mapa ataków na AD"},
    "Domowe laboratorium AD": {"lab": "budowa DC i stacji w VirtualBox", "kod": "skrypt PowerShell tworzący użytkowników", "maszyna": "atak na własne laboratorium", "portfolio": "opis laboratorium AD"},
    "Maszyny HTB i przygotowanie do certyfikatu": {"lab": "maszyna HTB + porównanie z IppSec", "kod": "automatyzacja notatek z maszyny", "maszyna": "średnia maszyna HTB", "portfolio": "writeup maszyny HTB"},
    "Kurs i egzamin PNPT": {"lab": "moduł kursu PNPT", "kod": "skrypty pomocnicze do egzaminu", "maszyna": "symulacja egzaminu", "portfolio": "notatki z kursu"},
    "Przykładowy raport": {"lab": "analiza publicznych raportów z pentestów", "kod": "szablon raportu w Markdown", "maszyna": "test do raportu", "portfolio": "przykładowy raport z pentestu"},
    "Aplikowanie i rozmowy": {"lab": "przegląd ofert i wymagań", "kod": "zadanie rekrutacyjne / poprawki w repo", "maszyna": "maszyna na rozgrzewkę przed rozmową", "portfolio": "CV, LinkedIn, wysłane aplikacje"},
}


def new_id(prefix: str = "x") -> str:
    return f"{prefix}{uuid.uuid4().hex[:10]}"


def _step(sid: str, text: str, minutes: int, typ: str, link: str = "", note: str = "") -> dict:
    return {"id": sid, "text": text, "minutes": minutes, "type": typ, "link": link, "note": note, "what": ""}


def session_steps(prefix: str, weekday: str, day_type: str, minutes: int) -> list[dict]:
    """Kroki dnia wg szablonu rytmu."""
    raw: list[tuple[str, int, str]]
    if day_type == "notatki":
        raw = [("Porządkowanie notatek tygodnia", 20, "blok"), ("Quiz z AI z notatek tygodnia", 15, "blok"),
               ("Film / luźna nauka", 20, "blok"), ("Dziennik + commit", 5, "dziennik")]
    elif minutes >= 120:
        raw = [("Rozgrzewka", 5, "rozgrzewka"), ("Blok 1", 25, "blok"), ("Przerwa", 5, "przerwa"),
               ("Blok 2", 25, "blok"), ("Przerwa", 5, "przerwa"), ("Blok 3", 25, "blok"),
               ("Przerwa", 5, "przerwa"), ("Blok 4", 15, "blok"), ("Dziennik + commit", 10, "dziennik")]
        if weekday == "ndz":
            raw.append(("Plan następnego tygodnia", 10, "zadanie"))
    else:
        raw = [("Rozgrzewka", 5, "rozgrzewka"), ("Blok 1", 25, "blok"), ("Przerwa", 5, "przerwa"),
               ("Blok 2", 20, "blok"), ("Dziennik + commit", 5, "dziennik")]
    return [_step(f"{prefix}-k{i + 1}", t, m, ty) for i, (t, m, ty) in enumerate(raw)]


def day_title(weekday: str, day_type: str, topic: str) -> str:
    return f"{DAY_TYPES[day_type]['label']} — {topic}"


def generate_plan() -> dict:
    stages = []
    for si, sd in enumerate(STAGE_DEFS):
        stages.append({
            "id": f"e{si}", "num": si, "title": sd["title"], "color": STAGE_COLORS[si], "boss": sd["boss"],
            "materials": [dict(m) for m in sd["materials"]],
            "exam": [{"id": f"e{si}-q{j + 1}", "text": t} for j, t in enumerate(sd["exam"])],
            "weeks": [],
        })
    # Tydzień 0
    w0 = {"id": "t0", "num": 0, "title": "Przygotowanie", "can_do": "Mam dual boot, laboratorium z Kali, konta na platformach i vault na notatki.", "days": []}
    for di, (title, tasks) in enumerate(PREP_DAYS):
        did = f"t0-d{di + 1}"
        w0["days"].append({
            "id": did, "weekday": WEEKDAYS[di], "type": "prep", "title": f"Dzień {di + 1}: {title}",
            "steps": [_step(f"{did}-k{j + 1}", t, m, "zadanie", link) for j, (t, m, link) in enumerate(tasks)],
        })
    stages[0]["weeks"].append(w0)
    for stage_num, wnum, topic in _weeks_spec():
        wid = f"t{wnum}"
        week = {"id": wid, "num": wnum, "title": topic, "can_do": CAN_DO.get(topic, ""), "days": []}
        for weekday, dtype, minutes in RHYTHM:
            did = f"{wid}-{weekday}"
            week["days"].append({
                "id": did, "weekday": weekday, "type": dtype, "title": day_title(weekday, dtype, topic),
                "steps": session_steps(did, weekday, dtype, minutes),
            })
        stages[stage_num]["weeks"].append(week)
    return {"version": 1, "always_materials": [dict(m) for m in ALWAYS_MATERIALS], "stages": stages}


BLOCK_VERBS = {
    "lab": "Lab", "kod": "Kod", "maszyna": "Cel", "portfolio": "Portfolio", "notatki": "Notatki", "prep": "Zadanie",
}


def step_hint(day_type: str, topic: str, step: dict) -> str:
    """Podpowiedź do pola „Co konkretnie robię” na podstawie typu dnia i tematu tygodnia."""
    typ = step.get("type")
    text = (step.get("text") or "").lower()
    ideas = TOPIC_IDEAS.get(topic, {})
    if typ == "rozgrzewka":
        return "Np. przejrzyj wczorajszy dziennik i 3 fiszki / komendy z poprzedniej sesji"
    if typ == "dziennik":
        return "Np. wypełnij dziennik i zrób commit notatek"
    if typ == "przerwa":
        return "Wstań, woda, rozciąganie — bez telefonu"
    if day_type == "notatki":
        if "quiz" in text:
            return f"Np. kliknij „Quiz” i odpowiedz na 5 pytań o: {topic}"
        if "film" in text:
            return f"Np. film IppSec / John Hammond / NetworkChuck o: {topic}"
        return f"Np. uporządkuj notatki tygodnia i dopisz pojęcia z tematu: {topic}"
    if day_type == "prep":
        return "Np. zrób to zadanie i zanotuj, co poszło nie tak"
    idea = ideas.get(day_type)
    if idea:
        return f"Np. {idea}"
    return f"Np. konkretne ćwiczenie z tematu: {topic}"


def template_day(weekday: str, day_type: str, topic: str) -> dict:
    """Nowy dzień wg szablonu rytmu (z unikalnymi id) — do edytora planu."""
    did = new_id("d")
    minutes = 120 if day_type in ("maszyna", "portfolio") else 60
    steps = session_steps(did, weekday or "pon", day_type, minutes) if day_type != "prep" else []
    for s in steps:
        s["id"] = new_id("k")
    return {"id": did, "weekday": weekday, "type": day_type, "title": day_title(weekday, day_type, topic) if day_type in DAY_TYPES else topic,
            "steps": steps}


def template_week(num: int, topic: str) -> dict:
    """Nowy tydzień wg szablonu rytmu (Pon–Ndz)."""
    return {"id": new_id("t"), "num": num, "title": topic, "can_do": CAN_DO.get(topic, ""),
            "days": [template_day(w, t, topic) for w, t, _ in RHYTHM]}
