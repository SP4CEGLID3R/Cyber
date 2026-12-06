"""Pytania do utrwalania: parser sekcji „Pytania”, sprawdzanie komend, zapis odpowiedzi w notatce."""
import pytest

from cyberquest import lessons, questions as Q

SRC = """### Krok 1
1. Sprawdź `manage-bde -status`.
### Krok 2
1. Policz sumę.
### Pytania
- zamknięte: Co oznacza „Protection On”?
  - Dysk jest zaszyfrowany *
  - Secure Boot działa
  - Port: 22 to SSH
  - wyjaśnienie: To stan BitLockera.
  - po: Krok 1
- komenda: Jak policzysz SHA256 pliku a.iso?
  - odpowiedź: Get-FileHash .\\a.iso -Algorithm SHA256
  - akceptuj: certutil -hashfile a.iso SHA256 || Get-FileHash a.iso -Algorithm SHA256
  - kod: |
      PS> dir
          a.iso
- otwarte: Dlaczego sprawdzasz sumę
  kontrolną?
  - odpowiedź: Żeby wiedzieć, że plik nie jest
    uszkodzony ani podmieniony.
  - po: Krok 2
### Zanotuj
- Wynik porównania sumy.
"""


def lesson():
    return lessons.parse_day_body(SRC.splitlines(), lessons._new_day())


def test_parse_kinds_options_and_fields():
    qs = lesson()["questions"]
    assert [q["kind"] for q in qs] == ["closed", "cmd", "open"]
    c = qs[0]
    assert c["options"][2] == "Port: 22 to SSH" and c["correct"] == [0] and c["explain"] and c["after"] == "Krok 1"
    assert qs[1]["code"] == "PS> dir\n    a.iso" and len(qs[1]["accept"]) == 2
    assert qs[2]["text"] == "Dlaczego sprawdzasz sumę kontrolną?" and qs[2]["answer"].endswith("podmieniony.")


def test_markdown_roundtrip():
    l1 = lesson()
    l2 = lessons.parse_day_body(lessons.lesson_to_markdown(l1).splitlines(), lessons._new_day())
    assert l2["questions"] == l1["questions"]


@pytest.mark.parametrize("src,msg", [
    ("- zamknięte: X?\n  - A\n  - B", "gwiazdką"),
    ("- zamknięte: X?\n  - A *", "2 opcji"),
    ("- otwarte: X?", "odpowiedź"),
    ("- pytanie: X?", "zaczynać"),
])
def test_invalid_questions(src, msg):
    with pytest.raises(Q.QuestionError, match=msg):
        Q.parse_questions(src.splitlines())


def test_build_resolves_steps_and_adds_zanotuj():
    steps = [{"id": "s1", "text": "Krok 1"}, {"id": "s2", "text": "Krok 2"}]
    qs = Q.build(lesson(), steps, "t0-d1")
    assert [q["step_id"] for q in qs] == ["s1", None, "s2", None]
    assert qs[-1]["kind"] == "note" and qs[-1]["source"] == "zanotuj"
    assert qs[0]["id"] == Q.qid("t0-d1", "Co oznacza  „protection on”?")  # odporny na wielkość liter i spacje


def test_check_cmd():
    q = lesson()["questions"][1]
    assert Q.check_cmd(q, "PS> get-filehash .\\a.iso   -algorithm sha256")  # PowerShell: bez rozróżniania liter
    assert Q.check_cmd(q, "certutil -hashfile a.iso SHA256")
    assert not Q.check_cmd(q, "sha256sum a.iso")
    assert Q.check_cmd({"answer": "ls -la /tmp", "accept": []}, "$ ls -la /tmp")
    assert not Q.check_cmd({"answer": "ls -la /tmp", "accept": []}, "LS -LA /tmp")  # Linux rozróżnia


def test_copied_vs_own_words():
    src = ["Klucz BitLocker trzymasz poza komputerem, który jest nim zaszyfrowany."]
    assert Q.copied("Klucz BitLocker trzymasz poza komputerem, który jest nim zaszyfrowany", src)
    assert not Q.copied("Mam go w Bitwardenie i na kartce w szufladzie, bo laptop może nie wstać.", src)


def test_upsert_and_read_answer():
    body = "# Lekcja\n\n## Zanotuj\n### Pytanie A\n\nstara\n\n## Komendy\n```bash\n# nie nagłówek\n```\n"
    b = Q.upsert_answer(body, "Zanotuj", "Pytanie A", "nowa")
    assert "stara" not in b and Q.read_answer(b, "pytanie a") == "nowa" and "## Komendy" in b and "# nie nagłówek" in b
    b = Q.upsert_answer(b, "Zanotuj", "Pytanie B", "druga")
    assert b.index("Pytanie B") < b.index("## Komendy")
    b = Q.upsert_answer(b, "Utrwalenie", "Otwarte?", "odp")
    assert b.rstrip().endswith("odp") and "## Utrwalenie" in b
    assert Q.read_answer("## Pytanie z „Zanotuj”\n\ntekst\n", "Pytanie z „Zanotuj”") == "tekst"  # stary format ## z notatnika
    assert Q.upsert_answer("", "Zanotuj", "X", "y").startswith("## Zanotuj")


def test_interleave():
    assert [q for q in Q.interleave([[1, 2, 3], [4], [5, 6]])] == [1, 4, 5, 2, 6, 3]


def test_task_kind_and_check():
    from cyberquest import questions as Q
    qs = Q.parse_questions([
        "- zadanie: Plik z hasłem?",
        "  - odpowiedź: maybehere07/.file2",
        "  - akceptuj: inhere/maybehere07/.file2",
        "  - format: ścieżka względna",
    ])
    q = qs[0]
    assert q["kind"] == "task" and q["format"] == "ścieżka względna"
    assert Q.check_task(q, "./maybehere07/.file2") and Q.check_task(q, "`inhere/maybehere07/.file2`")
    assert not Q.check_task(q, "maybehere07/.file1") and not Q.check_task(q, "  ")
    md = Q.questions_to_markdown(qs)
    assert Q.parse_questions(md) == qs


def test_reference_files_parse():
    from cyberquest import reference as R
    R.load.cache_clear()
    d = R.load()
    terms = {g["term"] for g in d["glossary"]}
    assert {"SSH", "UEFI", "base64", "Hash"} <= terms
    assert R.tool_of("sudo pacman -S steam", d["flags"]) == "pacman"
    assert R.tool_of("git push -u origin main", d["flags"]) == "git push"
    f = {x["flag"]: x for x in d["flags"]["ssh"]["flags"]}
    assert f["-p"]["arg"] == "PORT"
    assert any(x.get("literal") == "f" for x in d["flags"]["find"]["flags"])
    assert R.commands_in(["Wpisz `ls -la` i `pwd`"], d["flags"]) == ["ls -la"]
