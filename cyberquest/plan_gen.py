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

# 0 pomarańczowy, 1 cyjan, 2 zielony neon, 3 fioletowy, 4 różowo-czerwony, 5 złoty (LLM), 6 różowy (praca)
STAGE_COLORS = ["#ff8c00", "#00e5ff", "#39ff14", "#b15cff", "#ff2e63", "#ffd400", "#ff5fa2"]
PLAN_VERSION = 4

RHYTHM = [  # (dzień tygodnia, typ dnia, minuty)
    ("pon", "lab", 60), ("wt", "lab", 60), ("sr", "kod", 60), ("czw", "lab", 60),
    ("pt", "notatki", 60), ("sob", "maszyna", 120), ("ndz", "portfolio", 120),
]

# Zasada kosztów: wszystko darmowe + JEDEN miesięczny abonament (TryHackMe Premium, tylko tygodnie 25–52,
# potem anulowany). Voucher PNPT (egzamin + 12 miesięcy kursów TCM, kupowany w tygodniu 53) opłacany
# z oszczędności odkładanych co miesiąc. Płatne mają "paid": True.
ALWAYS_MATERIALS = [
    {"title": "HackTricks", "url": "https://book.hacktricks.wiki"},
    {"title": "PayloadsAllTheThings", "url": "https://github.com/swisskyrepo/PayloadsAllTheThings"},
    {"title": "CyberChef", "url": "https://gchq.github.io/CyberChef/"},
]

THM_PREMIUM = {"title": "TryHackMe Premium — jedyny abonament (miesięczny, tylko tyg. 25–52)",
               "url": "https://tryhackme.com/pricing", "paid": True}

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
            {"title": "TryHackMe (tylko darmowe pokoje)", "url": "https://tryhackme.com"},
            {"title": "HTB Starting Point (darmowy Tier 0)", "url": "https://app.hackthebox.com/starting-point"},
            {"title": "Linux Journey", "url": "https://linuxjourney.com"},
            {"title": "Professor Messer — Network+ (wideo)", "url": "https://www.professormesser.com"},
            {"title": "Automate the Boring Stuff", "url": "https://automatetheboringstuff.com"},
            {"title": "Python for Everybody", "url": "https://www.py4e.com"},
            {"title": "Nmap Network Scanning (książka online)", "url": "https://nmap.org/book/"},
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
            {"title": "OWASP Web Security Testing Guide", "url": "https://owasp.org/www-project-web-security-testing-guide/"},
            {"title": "OWASP API Security Top 10", "url": "https://owasp.org/API-Security/"},
            {"title": "OWASP Juice Shop (lokalny cel)", "url": "https://owasp.org/www-project-juice-shop/"},
            {"title": "HackerOne Hacktivity (raporty do czytania)", "url": "https://hackerone.com/hacktivity"},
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
            dict(THM_PREMIUM),
            {"title": "Wreath — darmowa sieć do pivotingu (TryHackMe)", "url": "https://tryhackme.com/room/wreath"},
            {"title": "Hack The Box (darmowe aktywne maszyny)", "url": "https://app.hackthebox.com"},
            {"title": "VulnHub (darmowe maszyny z publicznymi writeupami)", "url": "https://www.vulnhub.com"},
            {"title": "GOAD — darmowe laboratorium AD", "url": "https://github.com/Orange-Cyberdefense/GOAD"},
            {"title": "TCM Security (darmowe kursy na YouTube)", "url": "https://www.youtube.com/@TCMSecurityAcademy"},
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
            "Rozwiązałem 10 maszyn (HTB, VulnHub) z notatkami; writeupy publikuję tylko z maszyn wycofanych",
        ],
    },
    {
        "title": "Certyfikat PNPT",
        "boss": "Władca Egzaminu",
        "materials": [
            {"title": "Voucher PNPT: egzamin + 12 mies. kursów TCM + 1 darmowa poprawka (opłacany z oszczędności)",
             "url": "https://certifications.tcm-sec.com/pnpt/", "paid": True},
            {"title": "Practical Ethical Hacking (TCM, w voucherze)", "url": "https://tcm-sec.com/academy/practical-ethical-hacking/"},
            {"title": "OSINT Fundamentals (TCM, w voucherze)", "url": "https://tcm-sec.com/academy/open-source-intelligence-osint-fundamentals/"},
            {"title": "External Pentest Playbook (TCM, w voucherze)", "url": "https://tcm-sec.com/academy/external-pentest-playbook/"},
            {"title": "SysReptor — darmowe raportowanie", "url": "https://docs.sysreptor.com"},
            {"title": "Publiczne raporty z pentestów", "url": "https://github.com/juliocesarfort/public-pentesting-reports"},
        ],
        "exam": [
            "Ukończone kursy z pakietu PNPT (Practical Ethical Hacking, eskalacja uprawnień Windows i Linux, OSINT, External Pentest Playbook)",
            "Zdany egzamin PNPT (5 dni testu, 2 dni na raport, 15-minutowe omówienie raportu)",
            "Raport ćwiczeniowy z laboratorium przygotowany w SysReptor",
        ],
    },
    {
        "title": "LLM i AI pentesting",
        "boss": "Zbuntowany Agent",
        "materials": [
            {"title": "PortSwigger: Web LLM attacks (laby)", "url": "https://portswigger.net/web-security/llm-attacks"},
            {"title": "OWASP GenAI / Top 10 for LLM Applications", "url": "https://genai.owasp.org"},
            {"title": "Gandalf (Lakera) — prompt injection", "url": "https://gandalf.lakera.ai"},
            {"title": "Crucible (Dreadnode) — AI CTF", "url": "https://crucible.dreadnode.io"},
            {"title": "Damn Vulnerable LLM Agent", "url": "https://github.com/WithSecureLabs/damn-vulnerable-llm-agent"},
            {"title": "Ollama — lokalne modele", "url": "https://ollama.com"},
            {"title": "garak — skaner podatności LLM", "url": "https://github.com/NVIDIA/garak"},
            {"title": "PyRIT (Microsoft)", "url": "https://github.com/Azure/PyRIT"},
            {"title": "promptfoo — red teaming", "url": "https://www.promptfoo.dev/docs/red-team/"},
            {"title": "MITRE ATLAS", "url": "https://atlas.mitre.org"},
            {"title": "Microsoft AI Red Team", "url": "https://learn.microsoft.com/en-us/security/ai-red-team/"},
            {"title": "Embrace The Red (blog)", "url": "https://embracethered.com/blog/"},
            {"title": "Simon Willison o prompt injection", "url": "https://simonwillison.net/tags/prompt-injection/"},
            {"title": "huntr — bug bounty AI/ML", "url": "https://huntr.com"},
            {"title": "0DIN — bug bounty GenAI", "url": "https://0din.ai"},
        ],
        "exam": [
            "Przechodzę Gandalfa do końca i tłumaczę każdą użytą technikę",
            "Rozwiązuję wszystkie laby „Web LLM attacks” na PortSwigger",
            "Pokazuję indirect prompt injection z wyciekiem danych we własnej aplikacji RAG",
            "Skanuję lokalny model garakiem i interpretuję raport",
            "Mam zgłoszenie podatności LLM (huntr, 0DIN lub Intigriti) albo publiczny writeup",
        ],
    },
    {
        "title": "Raport, portfolio i praca",
        "boss": "Rekruter Ostateczny",
        "materials": [
            {"title": "Publiczne raporty z pentestów", "url": "https://github.com/juliocesarfort/public-pentesting-reports"},
            {"title": "SysReptor", "url": "https://docs.sysreptor.com"},
            {"title": "justjoin.it", "url": "https://justjoin.it"},
            {"title": "No Fluff Jobs", "url": "https://nofluffjobs.com"},
        ],
        "exam": [
            "Gotowy przykładowy raport z pentestu (np. aplikacji z LLM)",
            "CV i portfolio wysłane do co najmniej 20 firm",
            "Przećwiczone rozmowy techniczne",
        ],
    },
]

STAGE_WEEK_PREFIX = {5: "ai"}  # tygodnie etapu LLM mają osobne id (bezpieczna migracja z planu v1)


LLM_TOPICS = ["Jak działają aplikacje z LLM", "Prompt injection i jailbreaki", "Indirect prompt injection i RAG",
              "Agenci, narzędzia i nadmierne uprawnienia", "Automatyzacja: garak, PyRIT, promptfoo",
              "OWASP LLM Top 10, ATLAS i bug bounty AI"]


def _weeks_spec() -> list[tuple[int, int, str]]:
    """Lista (etap, numer tygodnia, temat) dla tygodni 1–90."""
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
    for t, n in (("Kursy PNPT (TCM Academy)", 6), ("Powtórki: AD, pivoting i web", 3),
                 ("Egzamin PNPT i raport", 3)):
        for _ in range(n):
            spec.append((4, w, t)); w += 1
    for t in LLM_TOPICS:
        for _ in range(2):
            spec.append((5, w, t)); w += 1
    for t, n in (("Przykładowy raport", 4), ("Aplikowanie i rozmowy", 10)):
        for _ in range(n):
            spec.append((6, w, t)); w += 1
    assert w == 91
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
        ("Konto HTB Academy (opcjonalnie, darmowe konto)", 5, "https://academy.hackthebox.com"),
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
        ("Zlecenie stałe ~170 zł/mies. na voucher PNPT (cel: ok. 500 USD do tygodnia 53)", 10, ""),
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
    "Kursy PNPT (TCM Academy)": "Przerabiam kursy z pakietu PNPT i mam z nich własne ściągi komend.",
    "Powtórki: AD, pivoting i web": "Bez notatek przechodzę łańcuch: web → foothold → pivot → AD → Domain Admin.",
    "Egzamin PNPT i raport": "Zdaję egzamin PNPT, oddaję raport, który mógłby trafić do klienta, i omawiam go na żywo.",
    "Jak działają aplikacje z LLM": "Tłumaczę tokeny, system prompt, RAG, narzędzia i agentów; uruchamiam lokalny model w Ollamie.",
    "Prompt injection i jailbreaki": "Stosuję bezpośredni prompt injection i jailbreaki oraz wiem, czemu filtry je przepuszczają.",
    "Indirect prompt injection i RAG": "Wstrzykuję instrukcje przez dokumenty i strony, wyciągam dane z RAG i wiem, jak to załatać.",
    "Agenci, narzędzia i nadmierne uprawnienia": "Zamieniam niebezpieczne wywołania narzędzi i output modelu w XSS/SSRF/RCE (excessive agency).",
    "Automatyzacja: garak, PyRIT, promptfoo": "Automatycznie testuję model i aplikację oraz czytam wyniki skanów.",
    "OWASP LLM Top 10, ATLAS i bug bounty AI": "Mapuję znaleziska na OWASP LLM Top 10 i MITRE ATLAS i piszę zgłoszenie bug bounty.",
}

TOPIC_IDEAS: dict[str, dict[str, str]] = {
    "Linux nawigacja i pliki": {"lab": "Bandit poziomy 0–10, pokój THM „Linux Fundamentals”", "kod": "skrypt Bash szukający największych plików", "maszyna": "Bandit dalej bez podpowiedzi", "portfolio": "ściąga komend Linux na GitHubie"},
    "Linux uprawnienia i procesy": {"lab": "Bandit 10–20, pokój THM o uprawnieniach", "kod": "skrypt znajdujący pliki SUID", "maszyna": "łatwy pokój THM z eskalacją przez SUID", "portfolio": "notatka-pojęcie: uprawnienia rwx"},
    "Sieci TCP/IP i DNS": {"lab": "Wireshark: przechwyć i opisz handshake i zapytanie DNS", "kod": "skrypt robiący zapytania DNS (dig/Python)", "maszyna": "pokój THM o sieciach", "portfolio": "diagram modelu TCP/IP w notatkach"},
    "HTTP i strony WWW": {"lab": "curl + narzędzia deweloperskie: nagłówki, ciasteczka", "kod": "skrypt z requests logujący się do strony testowej", "maszyna": "pokój THM „How websites work”", "portfolio": "ściąga kodów i nagłówków HTTP"},
    "Python podstawy": {"lab": "rozdział Automate the Boring Stuff + ćwiczenia", "kod": "program do zmiany nazw plików w katalogu", "maszyna": "zadania programistyczne CTF dla początkujących", "portfolio": "repo z narzędziami: pierwszy skrypt"},
    "Python sieci": {"lab": "socket: klient i serwer echo", "kod": "wielowątkowy skaner portów", "maszyna": "pokój THM z automatyzacją w Pythonie", "portfolio": "skaner portów z README w repo"},
    "nmap i Bash": {"lab": "Nmap Network Scanning (darmowa książka): typy skanów", "kod": "skrypt Bash automatyzujący nmap", "maszyna": "skan i wyliczenie usług na łatwej maszynie", "portfolio": "ściąga nmap"},
    "Pierwsze maszyny": {"lab": "łatwa maszyna THM krok po kroku", "kod": "skrypt pomocniczy do rekonesansu", "maszyna": "HTB Starting Point Tier 0 albo łatwa maszyna VulnHub", "portfolio": "pierwszy writeup"},
    "Burp Suite i OWASP Top 10": {"lab": "PortSwigger: konfiguracja Burpa, Repeater, Intruder", "kod": "skrypt wysyłający żądania przez proxy Burpa", "maszyna": "program VDP na Intigriti: obejrzyj zakres", "portfolio": "notatka o OWASP Top 10"},
    "SQL injection": {"lab": "laby SQLi na PortSwigger (UNION, blind)", "kod": "skrypt do blind SQLi opartego na czasie", "maszyna": "maszyna z podatnością SQLi", "portfolio": "writeup laba SQLi"},
    "XSS": {"lab": "laby XSS na PortSwigger (reflected, stored, DOM)", "kod": "własny payload i strona testowa", "maszyna": "polowanie na XSS w programie VDP", "portfolio": "ściąga payloadów XSS"},
    "Logowanie i kontrola dostępu": {"lab": "laby uwierzytelniania i kontroli dostępu", "kod": "skrypt do brute force z limitem", "maszyna": "IDOR w programie bug bounty", "portfolio": "writeup o IDOR"},
    "SSRF, path traversal, upload plików": {"lab": "laby SSRF, path traversal i upload na PortSwigger", "kod": "serwer testowy podatny na upload", "maszyna": "maszyna z uploadem webshella", "portfolio": "ściąga SSRF"},
    "API i JWT": {"lab": "laby API i JWT na PortSwigger", "kod": "skrypt łamiący słaby sekret JWT", "maszyna": "testy API w programie bug bounty", "portfolio": "notatka o JWT"},
    "Rekonesans do bug bounty": {"lab": "subdomeny, wayback, ffuf", "kod": "pipeline rekonesansu w Bashu", "maszyna": "rekonesans wybranego programu Intigriti", "portfolio": "opis metodyki rekonesansu"},
    "Projekt i porządki w portfolio": {"lab": "dokończenie zaległych labów", "kod": "projekt: mały skaner webowy", "maszyna": "pełny test wybranego celu", "portfolio": "porządki w README i repozytoriach"},
    "Eskalacja uprawnień Linux i Windows": {"lab": "pokoje TryHackMe Linux PrivEsc / Windows PrivEsc + GTFOBins", "kod": "własny skrypt enumeracyjny", "maszyna": "aktywna maszyna HTB (darmowa) lub VulnHub z privesc", "portfolio": "checklista privesc"},
    "Active Directory": {"lab": "pokoje TryHackMe o AD (Active Directory Basics, Attacking Kerberos)", "kod": "skrypt parsujący wyniki BloodHound", "maszyna": "darmowa aktywna maszyna HTB z AD albo GOAD", "portfolio": "mapa ataków na AD"},
    "Domowe laboratorium AD": {"lab": "budowa DC i stacji w VirtualBox (albo GOAD-Light)", "kod": "skrypt PowerShell tworzący użytkowników", "maszyna": "atak na własne laboratorium", "portfolio": "opis laboratorium AD"},
    "Maszyny HTB i przygotowanie do certyfikatu": {"lab": "maszyna VulnHub/aktywna HTB + film IppSec o tej technice", "kod": "automatyzacja notatek z maszyny", "maszyna": "średnia aktywna maszyna HTB (darmowa)", "portfolio": "writeup maszyny wycofanej lub VulnHub"},
    "Kursy PNPT (TCM Academy)": {"lab": "kolejna sekcja kursu Practical Ethical Hacking (albo kursu privesc/OSINT)", "kod": "własne skrypty do enumeracji z kursów", "maszyna": "maszyna z capstone kursu albo własne laboratorium AD", "portfolio": "ściągi komend z kursów"},
    "Powtórki: AD, pivoting i web": {"lab": "powtórka modułu, który szedł najgorzej", "kod": "pivoting: ligolo-ng / chisel w swoim laboratorium", "maszyna": "sieć Wreath (pivoting) albo pełny łańcuch na GOAD", "portfolio": "uzupełnienie checklisty egzaminacyjnej"},
    "Egzamin PNPT i raport": {"lab": "próbny egzamin: pełny test w limicie czasu", "kod": "porządkowanie dowodów i zrzutów", "maszyna": "egzamin PNPT", "portfolio": "raport w SysReptor"},
    "Jak działają aplikacje z LLM": {"lab": "Ollama: lokalny model, system prompt, temperatura", "kod": "mini-czatbot z RAG w Pythonie na lokalnym modelu", "maszyna": "Gandalf — pierwsze poziomy", "portfolio": "notatka: architektura aplikacji z LLM"},
    "Prompt injection i jailbreaki": {"lab": "Gandalf: kolejne poziomy + notatka o technice", "kod": "skrypt testujący listę payloadów na lokalnym modelu", "maszyna": "Crucible — wyzwania prompt injection", "portfolio": "ściąga technik prompt injection"},
    "Indirect prompt injection i RAG": {"lab": "PortSwigger: laby indirect prompt injection", "kod": "podatna aplikacja RAG + atak przez dokument", "maszyna": "Crucible — wyzwania z wyciekiem danych", "portfolio": "writeup ataku na własny RAG"},
    "Agenci, narzędzia i nadmierne uprawnienia": {"lab": "PortSwigger: excessive agency i insecure output handling", "kod": "Damn Vulnerable LLM Agent lokalnie", "maszyna": "DVLA: przejęcie narzędzi agenta", "portfolio": "mapa ataków na agentów"},
    "Automatyzacja: garak, PyRIT, promptfoo": {"lab": "garak na modelu z Ollamy", "kod": "konfiguracja promptfoo red team dla własnej aplikacji", "maszyna": "PyRIT: automatyczna kampania na swoim czatbocie", "portfolio": "repo z konfiguracjami testów LLM"},
    "OWASP LLM Top 10, ATLAS i bug bounty AI": {"lab": "OWASP LLM Top 10: mapowanie znalezisk", "kod": "PoC do zgłoszenia", "maszyna": "polowanie na huntr / 0DIN / programy AI na Intigriti", "portfolio": "zgłoszenie lub publiczny writeup"},
    "Przykładowy raport": {"lab": "analiza publicznych raportów z pentestów (np. testu aplikacji z LLM)", "kod": "szablon raportu w Markdown", "maszyna": "test do raportu", "portfolio": "przykładowy raport z pentestu"},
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


def purchase_step() -> dict:
    return _step("t24-ndz-kup", "Włącz TryHackMe Premium (płatność miesięczna) — jedyny abonament", 10, "zadanie",
                 "https://tryhackme.com/pricing",
                 "Płać miesięcznie i anuluj w tygodniu 52. Podczas pauzy (urlop) też możesz go wyłączyć.")


def cancel_step() -> dict:
    return _step("t52-ndz-anuluj", "Anuluj TryHackMe Premium — w etapie 4 uczysz się z kursów w voucherze PNPT", 5,
                 "zadanie", "https://tryhackme.com/pricing")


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
        wid = f"{STAGE_WEEK_PREFIX.get(stage_num, 't')}{wnum}"
        week = {"id": wid, "num": wnum, "title": topic, "can_do": CAN_DO.get(topic, ""), "days": []}
        for weekday, dtype, minutes in RHYTHM:
            did = f"{wid}-{weekday}"
            week["days"].append({
                "id": did, "weekday": weekday, "type": dtype, "title": day_title(weekday, dtype, topic),
                "steps": session_steps(did, weekday, dtype, minutes),
            })
        stages[stage_num]["weeks"].append(week)
    extra = {"t24-ndz": purchase_step(), "t52-ndz": cancel_step()}
    for st in stages:
        for w in st["weeks"]:
            for d in w["days"]:
                if d["id"] in extra:
                    d["steps"].append(extra[d["id"]])
    return {"version": PLAN_VERSION, "always_materials": [dict(m) for m in ALWAYS_MATERIALS], "stages": stages}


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
