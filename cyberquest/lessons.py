"""Lekcje krok po kroku dla każdego dnia planu.

Treść leży w plikach Markdown w `cyberquest/lessons/*.md` (łatwe do czytania i edycji w Git).
Format:

    # Tydzień 1: Linux nawigacja i pliki
    pojęcia: pwd, ls, cd, …            (lista pojęć tygodnia – używana w piątek i w quizie)
    film: Tytuł | https://…            (film na piątek)
    projekt: Co ma powstać w niedzielę (portfolio)

    ## Pon: Tytuł lekcji
    cel: Po lekcji umiesz …
    ### Blok 1                          (nazwa sekcji = początek nazwy kroku dnia albo „Krok N”)
    1. …
    ### Źródła
    - film: Tytuł | https://…          (rodzaje: film, lab, ćwiczenie, artykuł, kurs, narzędzie, książka, docs)
    ### Zapamiętaj
    - …
    ### Zanotuj
    - …
    ### Umiesz                         (opcjonalnie: 2–4 cele „Po tej lekcji będziesz umieć…”; bez niej — `cel:`)
    - …
    ### Pojęcia                        (opcjonalnie: „Termin — krótka definicja”, pokazywane przed lekcją)
    - …
    ### Pytania                        (opcjonalnie: pytania otwarte/zamknięte/komendy/zadania — format w questions.py)
    - zamknięte: …
    ### Podpowiedzi                    (opcjonalnie, w labach: krok → kierunek / narzędzie / komenda / rozwiązanie)
    - Blok 2
      - kierunek: …
    ### Omówienie                      (opcjonalnie: „co tu się stało i dlaczego to działa”, po ukończeniu)
    ### Obrona                         (opcjonalnie: jak się przed tym bronić — perspektywa obrońcy)

Piątek (NOTATKI + QUIZ) i niedziela (PORTFOLIO + PLAN) są generowane z danych tygodnia,
chyba że plik zawiera dla nich własną sekcję. Brakujące „Rozgrzewka” i „Dziennik” dostają treść domyślną.
"""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from .plan_gen import WEEKDAY_ALIASES
from .questions import QuestionError, parse_questions, questions_to_markdown

LESSONS_DIR = Path(__file__).resolve().parent / "lessons"

WEEK_RE = re.compile(r"^#\s+Tydzie[ńn]\s+(\d+)\s*(?::\s*(.*))?$", re.IGNORECASE)
DAY_RE = re.compile(r"^##\s+([^\s:—–-]+)\s*(?:[:—–-]\s*(.*))?$")
SECTION_RE = re.compile(r"^###\s+(.+?)\s*$")
ITEM_RE = re.compile(r"^(?:[-*+]|\d+[.)])\s+(.*)$")
RES_RE = re.compile(r"^(?:(\w[\wąćęłńóśźż]*)\s*:\s*)?(.+?)\s*\|\s*(\S+)\s*$", re.IGNORECASE)

SPECIAL = {"źródła": "resources", "zrodla": "resources", "zapamiętaj": "remember", "zapamietaj": "remember",
           "zanotuj": "notes", "umiesz": "goals", "po tej lekcji umiesz": "goals", "pojęcia": "concepts",
           "pojecia": "concepts", "kluczowe pojecia": "concepts", "pytania": "questions",
           "podpowiedzi": "hints", "omowienie": "debrief", "obrona": "defense", "jak sie bronic": "defense"}
HINT_LEVELS = {"kierunek": "kierunek", "narzedzie": "narzędzie", "technika": "narzędzie", "komenda": "komenda",
               "rozwiazanie": "rozwiązanie"}
RESOURCE_KINDS = {"film", "lab", "ćwiczenie", "artykuł", "kurs", "narzędzie", "książka", "docs", "ctf", "blog",
                  "strona", "podcast", "wideo"}

DEFAULT_WARMUP = [
    "Przeczytaj „Zapamiętaj” z poprzedniej lekcji. Zakryj ekran i powiedz na głos każdy punkt jednym zdaniem.",
    "Otwórz w kartach przeglądarki źródła z tej lekcji (lista „Źródła” poniżej), żeby nie szukać ich w trakcie bloku.",
]
DEFAULT_JOURNAL = [
    "Kliknij „Dziennik” i wypełnij 4 pola. W „Czego się nauczyłem” opisz punkty z „Zapamiętaj” własnymi słowami.",
    "W „Następny krok” wpisz jedną konkretną rzecz na jutro (np. „Bandit poziom 5”). Pokaże się rano na ekranie „Dziś”.",
    "Kliknij „Commit”, żeby zapisać notatki w Git.",
]


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c)).replace("ł", "l")
    return re.sub(r"\s+", " ", s).strip()


class LessonError(ValueError):
    pass


def _new_day(title: str = "") -> dict:
    return {"title": title, "goal": "", "sections": [], "resources": [], "remember": [], "notes": [],
            "goals": [], "concepts": [], "questions": [], "hints": [], "debrief": [], "defense": []}


def parse_resource(text: str) -> dict:
    m = RES_RE.match(text.strip())
    if not m or not m.group(3).startswith("http"):
        raise LessonError(f"Źródło musi mieć format „rodzaj: tytuł | https://…”: {text!r}")
    kind = (m.group(1) or "strona").lower()
    title = m.group(2).strip()
    if kind not in RESOURCE_KINDS:  # dwukropek był częścią tytułu
        title, kind = f"{m.group(1)}: {title}", "strona"
    paid = "💰" in title
    return {"kind": kind, "title": title.replace("💰", "").strip(), "url": m.group(3), "paid": paid}


def parse_day_body(lines: list[str], day: dict) -> dict:
    """Parsuje treść jednego dnia (linie po nagłówku `## …`)."""
    section: dict | None = None
    special: str | None = None
    last: list | None = None
    qlines: list[str] = []
    hlines: list[str] = []
    for raw in lines:
        line = raw.rstrip()
        st = line.strip()
        m = SECTION_RE.match(st)
        if special == "questions" and not m:
            qlines.append(line)  # pytania mają własny parser (wcięcia, bloki kodu)
            continue
        if special == "hints" and not m:
            hlines.append(line)
            continue
        if not line.strip():
            continue
        if m:
            label = m.group(1).strip()
            key = SPECIAL.get(_norm(label)) or SPECIAL.get(label.lower())
            if key:
                special, section = key, None
            else:
                special = None
                section = {"label": label, "items": []}
                day["sections"].append(section)
            last = None
            continue
        if section is None and special is None:
            low = st.lower()
            if low.startswith("cel:"):
                day["goal"] = st[4:].strip()
                continue
            raise LessonError(f"Tekst poza sekcją: {st!r}")
        im = ITEM_RE.match(st)
        if im:
            text = im.group(1).strip()
            if special == "resources":
                day["resources"].append(parse_resource(text))
                last = None
            elif special:
                day[special].append(text)
                last = day[special]
            else:
                section["items"].append(text)
                last = section["items"]
        elif last is not None and raw.startswith((" ", "\t")):
            last[-1] = f"{last[-1]} {st}"  # kontynuacja punktu
        elif section is not None:
            section["items"].append(st)
            last = section["items"]
        else:
            raise LessonError(f"Nieoczekiwana linia: {st!r}")
    if hlines:
        day["hints"] = parse_hints(hlines)
    if qlines:
        try:
            day["questions"] = parse_questions(qlines)
        except QuestionError as e:
            raise LessonError(str(e)) from None
    return day


def parse_hints(lines: list[str]) -> list[dict]:
    """`### Podpowiedzi`: krok (nazwa jak w sekcji kroku), pod nim poziomy odsłaniane po kolei:
    kierunek → narzędzie → komenda → rozwiązanie."""
    out: list[dict] = []
    cur: dict | None = None
    for raw in lines:
        if not raw.strip():
            continue
        m = re.match(r"^(\s*)[-*+]\s+(.*)$", raw.replace("\t", "    "))
        if not m:
            if cur and cur["levels"] and raw.startswith(" "):
                cur["levels"][-1]["text"] += " " + raw.strip()
                continue
            raise LessonError(f"Podpowiedzi: nieoczekiwana linia {raw.strip()!r}")
        indent, text = len(m.group(1)), m.group(2).strip()
        if indent == 0:
            cur = {"label": text.rstrip(":"), "levels": []}
            out.append(cur)
            continue
        if cur is None:
            raise LessonError(f"Podpowiedzi: poziom bez kroku {text!r}")
        k, _, v = text.partition(":")
        level = HINT_LEVELS.get(_norm(k))
        if not level or not v.strip():
            raise LessonError(f"Podpowiedź musi zaczynać się od „kierunek:”, „narzędzie:”, „komenda:” albo „rozwiązanie:”: {text!r}")
        cur["levels"].append({"level": level, "text": v.strip()})
    for h in out:
        if not h["levels"]:
            raise LessonError(f"Podpowiedzi dla „{h['label']}” są puste")
    return out


def parse_lessons_text(text: str, source: str = "") -> dict:
    """Zwraca {"weeks": {num: meta}, "days": {(num, weekday): lekcja}}."""
    weeks: dict[int, dict] = {}
    days: dict[tuple[int, str], dict] = {}
    week = None
    cur_key = None
    buf: list[str] = []

    def flush():
        nonlocal buf, cur_key
        if cur_key is not None:
            try:
                parse_day_body(buf, days[cur_key])
            except LessonError as e:
                raise LessonError(f"{source} tydzień {cur_key[0]} {cur_key[1]}: {e}") from None
        buf, cur_key = [], None

    for raw in text.splitlines():
        st = raw.strip()
        m = WEEK_RE.match(st)
        if m:
            flush()
            num = int(m.group(1))
            week = {"num": num, "title": (m.group(2) or "").strip(), "concepts": [], "film": None, "project": "", "goal": ""}
            weeks[num] = week
            continue
        m = DAY_RE.match(st) if st.startswith("## ") else None
        if m:
            if week is None:
                raise LessonError(f"{source}: dzień przed nagłówkiem tygodnia")
            flush()
            wd = WEEKDAY_ALIASES.get(m.group(1).lower())
            if not wd:
                raise LessonError(f"{source}: nieznany dzień „{m.group(1)}”")
            cur_key = (week["num"], wd)
            days[cur_key] = _new_day((m.group(2) or "").strip())
            continue
        if cur_key is not None:
            buf.append(raw)
            continue
        if week is not None and st:
            k, _, v = st.partition(":")
            k = _norm(k)
            v = v.strip()
            if k == "pojecia":
                week["concepts"] = [c.strip() for c in v.split(",") if c.strip()]
            elif k == "film":
                week["film"] = parse_resource("film: " + v)
            elif k == "projekt":
                week["project"] = v
            elif k == "cel":
                week["goal"] = v
            else:
                raise LessonError(f"{source} tydzień {week['num']}: nieznane pole „{k}”")
    flush()
    return {"weeks": weeks, "days": days}


@lru_cache(maxsize=1)
def load_library() -> dict:
    lib = {"weeks": {}, "days": {}}
    if LESSONS_DIR.exists():
        for f in sorted(LESSONS_DIR.glob("*.md")):
            part = parse_lessons_text(f.read_text(encoding="utf-8"), f.name)
            lib["weeks"].update(part["weeks"])
            lib["days"].update(part["days"])
    return lib


# ------------------------------------------------------------------ szablony piątku i niedzieli ----

# Piątkowe 20 minut pod rynek pracy: (od tygodnia, do tygodnia, co robisz, źródło). Jeden zasób naraz, bez dodatkowego czasu.
FRIDAY_TRACKS = [
    (5, 16, "logi i SIEM, czyli codzienność analityka SOC. KC7 to gra: szukasz śladów włamania w logach prostymi zapytaniami (KQL)",
     {"kind": "lab", "title": "KC7 — gra na logach (KQL)", "paid": False, "url": "https://kc7cyber.com/modules"}),
    (17, 30, "Security+. Oglądasz kolejne krótkie filmy kursu od miejsca, w którym skończyłeś",
     {"kind": "kurs", "title": "Professor Messer — Security+ SY0-801", "paid": False, "url": "https://www.professormesser.com/sy0-801-certification-course/"}),
    (31, 44, "tożsamość w chmurze (Microsoft Entra ID). To dalszy ciąg Active Directory, które właśnie poznajesz",
     {"kind": "kurs", "title": "Microsoft Learn — wprowadzenie do Entra (po polsku)", "paid": False,
      "url": "https://learn.microsoft.com/pl-pl/training/paths/describe-capabilities-of-microsoft-identity-access/"}),
]


def _friday(week: dict) -> dict:
    concepts = ", ".join(week.get("concepts") or []) or week.get("title", "")
    film = week.get("film")
    d = _new_day(f"Porządki i quiz: {week.get('title', '')}")
    d["goal"] = f"Masz uporządkowane notatki z tygodnia „{week.get('title', '')}” i sprawdzasz, co naprawdę pamiętasz."
    d["sections"] = [
        {"label": "Porządkowanie", "items": [
            "Otwórz „Notatki” i przejrzyj wszystko, co powstało w tym tygodniu (dziennik + notatki z lekcji).",
            f"Dla każdego pojęcia z listy: {concepts}. Upewnij się, że masz definicję własnymi słowami (1–2 zdania) i jeden przykład (komendę albo zrzut).",
            "Brakujące pojęcia dopisz do notatki-pojęcia w `10-Pojecia`. Komendy przenieś do ściągi w `20-Sciagi`.",
            "Dodaj tagi (np. `#linux`, `#web`) i powiąż notatki z dniami planu, żeby quiz je znalazł.",
        ]},
        {"label": "Quiz", "items": [
            "Zacznij od „Powtórka tygodnia” (Kurs → ten piątek): pytania z całego tygodnia w aplikacji, od razu widzisz wynik. Jeśli to zajmie cały blok, na dziś wystarczy.",
            "Kliknij „🧠 Quiz” na górze, wklej skopiowany prompt do czatu z AI i odpowiadaj na pytania po jednym, bez zaglądania do notatek.",
            "Przy każdej błędnej albo niepewnej odpowiedzi dopisz do notatki sekcję „❓ Do powtórki” z poprawną odpowiedzią.",
            "Na koniec poproś AI: „Podsumuj moje braki w 3 punktach”. Te 3 punkty wpisz do dziennika.",
        ]},
        {"label": "Film", "items": [
            (f"Obejrzyj: [{film['title']}]({film['url']}). Rób pauzę za każdym razem, gdy pada pojęcie z listy tygodnia."
             if film else "Obejrzyj film o temacie tygodnia (IppSec, John Hammond, NetworkChuck albo Sekurak)."),
            "Zanotuj 3 rzeczy, których nie było w Twoich notatkach, i 1 pytanie, na które chcesz znaleźć odpowiedź.",
        ]},
        {"label": "Dziennik", "items": list(DEFAULT_JOURNAL)},
    ]
    track = next((t for t in FRIDAY_TRACKS if t[0] <= int(week.get("num") or 0) <= t[1]), None)
    if track:
        res = track[3]
        items = d["sections"][2]["items"]
        items[0] = f"Wolisz dziś film o temacie tygodnia? Też dobrze. {items[0]}"
        items.insert(0, f"**20 minut pod rynek pracy:** {track[2]}. Otwórz [{res['title']}]({res['url']}) i przerwij, gdy minie czas.")
        d["resources"].append(dict(res))
    if film:
        d["resources"].append(dict(film))
    d["resources"] += [
        {"kind": "artykuł", "title": "Feynman Technique — ucz się tłumacząc", "paid": False, "url": "https://fs.blog/feynman-technique/"},
        {"kind": "artykuł", "title": "Powtórki rozłożone w czasie (spaced repetition)", "paid": False, "url": "https://ncase.me/remember/"},
    ]
    d["remember"] = ["Notatka jest dobra, jeśli za miesiąc zrozumiesz ją bez kontekstu: definicja + przykład + po co to atakującemu.",
                     "Błędne odpowiedzi w quizie to najcenniejsza część tygodnia, bo pokazują, co powtórzyć."]
    d["notes"] = ["Sekcja „❓ Do powtórki” z pytaniami z quizu, na które nie znałeś odpowiedzi.",
                  "3 nowe rzeczy z filmu."]
    return d


APPLY_WEEKS = {*range(31, 53), *range(65, 81)}   # jedna aplikacja w niedzielę; 53–64 to tylko PNPT, od 81 są osobne lekcje


def _sunday(week: dict, next_week: dict | None) -> dict:
    project = week.get("project") or f"Krótki wpis do portfolio o temacie „{week.get('title', '')}”"
    d = _new_day(f"Portfolio i plan: {week.get('title', '')}")
    d["goal"] = "Z tygodnia nauki powstaje coś, co można pokazać, a następny tydzień ma konkretny plan."
    d["sections"] = [
        {"label": "Blok 1", "items": [
            f"Zadanie na dziś: {project}.",
            "Zacznij od szkieletu: tytuł, 1 zdanie „co to jest”, lista sekcji. Nie poprawiaj jeszcze stylu.",
        ]},
        {"label": "Blok 2", "items": [
            "Wypełnij sekcje treścią z notatek z tygodnia: komendy, zrzuty ekranu, wnioski.",
            "Usuń z writeupów flagi, hasła i dane z aktywnych maszyn (publikuj tylko materiały, które wolno ujawnić).",
        ]},
        {"label": "Blok 3", "items": [
            "Opublikuj: commit do repozytorium (GitHub) albo wpis na blogu. Dodaj link w zakładce „Portfolio”.",
            "Przeczytaj całość jak rekruter: czy w 30 sekund widać, co umiesz? Popraw pierwszy akapit.",
        ]},
        {"label": "Blok 4", "items": [
            f"Otwórz Plan → tydzień {week.get('num')} i przeczytaj pole „Umiem po tygodniu”. Oceń każde zdanie: ✅ umiem / 🟡 częściowo / ❌ nie.",
            "Rzeczy 🟡 i ❌ wpisz jako zadania do powtórki na sobotę za 2 tygodnie.",
        ]},
        {"label": "Dziennik", "items": list(DEFAULT_JOURNAL)},
        {"label": "Plan", "items": [
            (f"Otwórz tydzień {next_week.get('num')} („{next_week.get('title', '')}”) w zakładce Plan i przeczytaj cele lekcji na każdy dzień."
             if next_week else "To ostatni tydzień planu. Zaplanuj, co dalej (nowy cel, certyfikat, specjalizacja)."),
            "Sprawdź, czy masz konta i narzędzia potrzebne w źródłach lekcji na poniedziałek. Zainstaluj je teraz, nie w trakcie sesji.",
            "Wpisz do kalendarza godziny 7 sesji na przyszły tydzień.",
        ]},
    ]
    num = int(week.get("num") or 0)
    if num == 30:
        d["sections"][5]["items"].insert(0, "Za tydzień zaczynasz aplikować. Zapisz w notatce szkic CV na jedną stronę: 5 umiejętności, 3 linki z portfolio, certyfikat (także „w trakcie”).")
    elif num in APPLY_WEEKS:
        d["sections"][5]["items"].insert(0, "Wyślij jedną aplikację: SOC L1 albo junior pentester. Nic nie pasuje? Zapisz jedno wymaganie, które powtarza się w ogłoszeniach. Oferty: Kurs → Meta.")
    d["resources"] = [
        {"kind": "docs", "title": "Markdown na GitHubie", "paid": False,
         "url": "https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax"},
        {"kind": "docs", "title": "GitHub Pages — darmowy blog", "paid": False, "url": "https://pages.github.com"},
        {"kind": "artykuł", "title": "Jak pisać dobre writeupy z CTF", "paid": False, "url": "https://www.youtube.com/results?search_query=how+to+write+a+good+ctf+writeup"},
    ]
    d["remember"] = ["Portfolio rośnie po trochu: jeden mały, opublikowany element tygodniowo wygrywa z jednym wielkim „kiedyś”.",
                     "Nigdy nie publikuj flag ani rozwiązań aktywnych maszyn i programów bug bounty."]
    d["notes"] = ["Link do opublikowanego elementu (dodaj go też w zakładce Portfolio).",
                  "Ocena „Umiem po tygodniu” (✅/🟡/❌) i lista rzeczy do powtórki."]
    return d


def _fill_defaults(lesson: dict) -> dict:
    labels = {_norm(s["label"]) for s in lesson["sections"]}
    if "rozgrzewka" not in labels:
        lesson["sections"].insert(0, {"label": "Rozgrzewka", "items": list(DEFAULT_WARMUP)})
    if "dziennik" not in labels and not any(l.startswith("krok") for l in labels):
        lesson["sections"].append({"label": "Dziennik", "items": list(DEFAULT_JOURNAL)})
    return lesson


def _titles_match(a: str, b: str) -> bool:
    """Czy tytuł tygodnia z planu pasuje do tytułu lekcji. Odporne na sufiksy („— pogłębienie”)
    i drobne różnice słów; odrzuca tylko tytuły wyraźnie o czymś innym (import obcego planu)."""
    na, nb = _norm(a), _norm(b)
    if na == nb or na.startswith(nb) or nb.startswith(na):
        return True
    def words(t):
        return {w for w in re.split(r"[^\wąćęłńóśźż]+", _norm(re.split(r"[—–-]", t, maxsplit=1)[0])) if len(w) > 3}
    wa, wb = words(a), words(b)
    if not wa or not wb:
        return na == nb
    overlap = len(wa & wb) / min(len(wa), len(wb))
    return overlap >= 0.5


def default_lesson(week_num: int, week_title: str, weekday: str) -> dict | None:
    """Domyślna lekcja dla dnia, jeśli temat tygodnia zgadza się z biblioteką."""
    lib = load_library()
    meta = lib["weeks"].get(week_num)
    if not meta:
        return None
    if week_title and not _titles_match(meta["title"], week_title):
        return None
    day = lib["days"].get((week_num, weekday))
    if day is None:
        if weekday == "pt":
            day = _friday(meta)
        elif weekday == "ndz":
            day = _sunday(meta, lib["weeks"].get(week_num + 1))
        else:
            return None
    import copy
    lesson = copy.deepcopy(day)
    if week_num == 0:
        return lesson
    return _fill_defaults(lesson)


SPILL_NOTE = "**Dalsza część.** Masz siłę? Idź dalej. Jeśli nie, na dziś wystarczy, a resztę dokończ w sobotę."


def match_sections(lesson: dict, steps: list[dict]) -> dict[str, list[str]]:
    """Przypisuje sekcje lekcji do kroków dnia. Zwraca {id_kroku: [punkty]}.

    Blok bez własnego kroku (np. „Blok 3” w dniu z dwoma blokami) trafia na koniec ostatniego bloku."""
    out: dict[str, list[str]] = {}
    last_block = None
    spilled = False
    for sec in lesson.get("sections", []):
        label = _norm(sec["label"])
        target = None
        m = re.match(r"^krok\s+(\d+)$", label)
        if m:
            i = int(m.group(1)) - 1
            if 0 <= i < len(steps):
                target = steps[i]
        else:
            for st in steps:
                if st["id"] in out:
                    continue
                if _norm(st.get("text", "")).startswith(label):
                    target = st
                    break
        if target is not None:
            out.setdefault(target["id"], []).extend(sec["items"])
            if label.startswith("blok"):
                last_block = target["id"]
        elif label.startswith("blok") and last_block is not None:
            if not spilled:
                out[last_block].append(SPILL_NOTE)
                spilled = True
            out[last_block].extend(sec["items"])
    return out


def lesson_for_day(day: dict, week: dict) -> dict | None:
    """Lekcja dnia: własna (`lesson_md` w planie) albo domyślna z biblioteki."""
    if day.get("lesson_md"):
        try:
            lesson = parse_day_body(day["lesson_md"].splitlines(), _new_day(day.get("title", "")))
            lesson["custom"] = True
            return lesson
        except LessonError:
            return None
    lesson = default_lesson(int(week.get("num") or 0), week.get("title", ""), day.get("weekday") or "")
    if lesson:
        lesson["custom"] = False
    return lesson


def lesson_to_markdown(lesson: dict) -> str:
    out = []
    if lesson.get("goal"):
        out.append(f"cel: {lesson['goal']}")
    for sec in lesson.get("sections", []):
        out.append(f"\n### {sec['label']}")
        out += [f"{i + 1}. {t}" for i, t in enumerate(sec["items"])]
    if lesson.get("resources"):
        out.append("\n### Źródła")
        out += [f"- {r['kind']}: {r['title']}{' 💰' if r.get('paid') else ''} | {r['url']}" for r in lesson["resources"]]
    for key, label in (("remember", "Zapamiętaj"), ("notes", "Zanotuj"), ("goals", "Umiesz"), ("concepts", "Pojęcia")):
        if lesson.get(key):
            out.append(f"\n### {label}")
            out += [f"- {t}" for t in lesson[key]]
    for key, label in (("debrief", "Omówienie"), ("defense", "Obrona")):
        if lesson.get(key):
            out.append(f"\n### {label}")
            out += [f"- {t}" for t in lesson[key]]
    if lesson.get("hints"):
        out.append("\n### Podpowiedzi")
        for hnt in lesson["hints"]:
            out.append(f"- {hnt['label']}")
            out += [f"  - {lv['level']}: {lv['text']}" for lv in hnt["levels"]]
    if lesson.get("questions"):
        out.append("\n### Pytania")
        out += questions_to_markdown(lesson["questions"])
    return "\n".join(out).strip() + "\n"


def week_remember(week_num: int, week_title: str) -> list[str]:
    """Punkty „Zapamiętaj” z lekcji całego tygodnia (do quizu)."""
    out = []
    for wd in ("pon", "wt", "sr", "czw", "sob"):
        lesson = default_lesson(week_num, week_title, wd)
        if lesson:
            out += lesson.get("remember", [])
    return out
