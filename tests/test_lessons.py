import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest

from cyberquest import lessons as L
from cyberquest.logic import iter_days
from cyberquest.plan_gen import generate_plan


@pytest.fixture(scope="module")
def plan():
    return generate_plan()


def test_library_loads_all_weeks():
    L.load_library.cache_clear()
    lib = L.load_library()
    nums = sorted(lib["weeks"])
    assert nums[0] == 0 and nums[-1] == 90
    assert set(range(0, 91)) <= set(nums)


def test_every_day_has_lesson(plan):
    L.load_library.cache_clear()
    missing = [d["id"] for _, w, d in iter_days(plan) if not L.lesson_for_day(d, w)]
    assert missing == []


def test_every_block_has_instructions(plan):
    """Każdy krok typu blok/rozgrzewka/zadanie/dziennik ma treść lekcji
    (poza ostatnim blokiem dnia 'maszyna' i doklejonymi krokami zakupu/anulowania abonamentu)."""
    L.load_library.cache_clear()
    allowed_unmapped = {"t24-ndz-kup", "t64-ndz-anuluj"}
    for _, w, d in iter_days(plan):
        les = L.lesson_for_day(d, w)
        m = L.match_sections(les, d["steps"])
        core = [s for s in d["steps"] if s["type"] not in ("przerwa", "dziennik")]
        unmapped = [s for s in core if s["id"] not in m and s["id"] not in allowed_unmapped]
        if d.get("type") == "maszyna" and len(unmapped) == 1 and core and unmapped[0]["id"] == core[-1]["id"]:
            unmapped = []
        assert unmapped == [], f"{d['id']}: brak lekcji dla {[s['text'] for s in unmapped]}"


def test_lessons_have_resources_and_takeaways(plan):
    L.load_library.cache_clear()
    for _, w, d in iter_days(plan):
        les = L.lesson_for_day(d, w)
        assert les["resources"], f"{d['id']} bez źródeł"
        assert les["remember"], f"{d['id']} bez 'Zapamiętaj'"
        assert les["notes"], f"{d['id']} bez 'Zanotuj'"
        for r in les["resources"]:
            assert r["url"].startswith("http"), f"{d['id']}: złe źródło {r}"


def test_resource_parsing():
    r = L.parse_resource("film: Tytuł testowy | https://example.com/x")
    assert r == {"kind": "film", "title": "Tytuł testowy", "url": "https://example.com/x", "paid": False}
    p = L.parse_resource("lab: Płatny 💰 | https://example.com")
    assert p["paid"] and "💰" not in p["title"]
    with pytest.raises(L.LessonError):
        L.parse_resource("bez url")


def test_match_sections_by_name_and_number():
    lesson = {"sections": [
        {"label": "Rozgrzewka", "items": ["a"]},
        {"label": "Blok 1", "items": ["b", "c"]},
        {"label": "Krok 3", "items": ["d"]},
    ]}
    steps = [
        {"id": "s1", "text": "Rozgrzewka", "type": "rozgrzewka"},
        {"id": "s2", "text": "Blok 1", "type": "blok"},
        {"id": "s3", "text": "Przerwa", "type": "przerwa"},
        {"id": "s4", "text": "Blok 2", "type": "blok"},
    ]
    m = L.match_sections(lesson, steps)
    assert m["s1"] == ["a"] and m["s2"] == ["b", "c"] and m["s3"] == ["d"]


def test_custom_lesson_markdown_roundtrip(plan):
    L.load_library.cache_clear()
    _, w, d = next(iter_days(plan))
    les = L.lesson_for_day(d, w)
    md = L.lesson_to_markdown(les)
    reparsed = L.parse_day_body(md.splitlines(), L._new_day())
    assert reparsed["goal"] == les["goal"]
    assert len(reparsed["sections"]) == len(les["sections"])
    assert len(reparsed["resources"]) == len(les["resources"])


def test_week_remember_feeds_quiz():
    L.load_library.cache_clear()
    pts = L.week_remember(1, "Linux nawigacja i pliki")
    assert len(pts) >= 3


def test_all_lesson_files_parse():
    L.load_library.cache_clear()
    for f in sorted(L.LESSONS_DIR.glob("*.md")):
        L.parse_lessons_text(f.read_text(encoding="utf-8"), f.name)  # nie rzuca


def test_optional_goals_and_concepts():
    """Opcjonalne „Umiesz” i „Pojęcia” — bez nich lekcja działa jak dotąd (goals/concepts puste)."""
    from cyberquest.lessons import lesson_to_markdown, parse_day_body
    day = parse_day_body([
        "cel: Skanujesz porty.", "### Blok 1", "1. Uruchom nmap.",
        "### Umiesz", "- Uruchomić skan wersji usług", "- Odczytać wynik nmapa",
        "### Pojęcia", "- Port — numer usługi na hoście", "- Banner — tekst przedstawienia usługi",
    ], {"title": "", "goal": "", "sections": [], "resources": [], "remember": [], "notes": [], "goals": [], "concepts": []})
    assert day["goals"] == ["Uruchomić skan wersji usług", "Odczytać wynik nmapa"]
    assert day["concepts"][0] == "Port — numer usługi na hoście"
    md = lesson_to_markdown(day)
    assert "### Umiesz" in md and "### Pojęcia" in md


def test_library_questions_valid_and_placed():
    """Pytania z biblioteki: komendy przechodzą własne sprawdzenie, a „po:” wskazuje istniejący krok planu."""
    from cyberquest import logic, questions
    from cyberquest.plan_gen import generate_plan
    L.load_library.cache_clear()
    plan = generate_plan()
    total = 0
    for _, week, day in logic.iter_days(plan):
        lesson = L.lesson_for_day(day, week)
        for q in questions.build(lesson, day.get("steps", []), day["id"]):
            if q["kind"] == "note":
                continue
            total += 1
            assert not q.get("after") or q["step_id"], (week["num"], day["weekday"], q["text"])
            if q["kind"] == "cmd":
                assert all(questions.check_cmd(q, a) for a in [q["answer"], *q["accept"]]), q["text"]
    assert total >= 40  # tygodnie 0–1 mają pytania
