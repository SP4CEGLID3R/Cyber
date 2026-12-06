"""Pytania do utrwalania lekcji.

Źródła pytań:
1. Sekcja `### Pytania` w pliku lekcji (opcjonalna, dopisywana tydzień po tygodniu):

       ### Pytania
       - zamknięte: Co oznacza „Protection On” w wyniku `manage-bde -status`?
         - Dysk jest zaszyfrowany BitLockerem i ochrona działa *
         - Włączony jest Secure Boot
         - wyjaśnienie: „Protection On” to stan BitLockera, nie UEFI.
         - po: Krok 2
       - otwarte: Dlaczego klucz BitLocker trzymasz poza komputerem?
         - odpowiedź: Bo gdy Windows poprosi o klucz, zaszyfrowany dysk jest niedostępny.
       - komenda: Jak w PowerShellu policzysz SHA256 pliku `cachy.iso`?
         - odpowiedź: Get-FileHash .\\cachy.iso -Algorithm SHA256
         - akceptuj: Get-FileHash cachy.iso -Algorithm SHA256 || certutil -hashfile cachy.iso SHA256
         - kod: |
             (fragment wyniku narzędzia pokazany w pytaniu — wcięty pod „kod: |”)

   Rodzaje: `otwarte` (pokaż odpowiedź + samoocena), `zamknięte` (poprawne opcje z `*` na końcu,
   wyjaśnienie po odpowiedzi), `komenda` (wpisujesz komendę, sprawdzenie od razu).
   `zadanie` (pole odpowiedzi w labie: port, nazwa pliku…; `format:` podpowiada, jak ją zapisać).
   `po: <nazwa kroku>` wstawia pytanie do lekcji zaraz po tym kroku (pytanie sprawdzające).
2. Punkty „Zanotuj” — pytania otwarte, których odpowiedź zapisuje się w notatce lekcji.
"""
from __future__ import annotations

import difflib
import hashlib
import re
import unicodedata

KINDS = {"otwarte": "open", "zamkniete": "closed", "komenda": "cmd", "zadanie": "task"}
SUBKEYS = {"wyjasnienie": "explain", "odpowiedz": "answer", "po": "after", "kod": "code", "akceptuj": "accept",
           "format": "format"}
KIND_LABEL = {"open": "otwarte", "closed": "zamknięte", "cmd": "komenda", "task": "zadanie"}
SUB_LABEL = {"answer": "odpowiedź", "accept": "akceptuj", "format": "format", "explain": "wyjaśnienie", "after": "po"}

ITEM_RE = re.compile(r"^(\s*)[-*+]\s+(.*)$")
KEY_RE = re.compile(r"^([^\W\d_][\w ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]*?)\s*:\s*(.*)$")


class QuestionError(ValueError):
    pass


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c)).replace("ł", "l")
    return re.sub(r"\s+", " ", s).strip()


def parse_questions(lines: list[str]) -> list[dict]:
    """Parsuje linie sekcji `### Pytania` (z wcięciami)."""
    out: list[dict] = []
    q: dict | None = None
    code_indent: int | None = None
    code_min = 0  # blok kodu musi być wcięty głębiej niż „- kod: |”
    code: list[str] = []

    def end_code():
        nonlocal code_indent, code
        if q is not None and code_indent is not None:
            q["code"] = "\n".join(code).strip("\n")
        code_indent, code = None, []

    for raw in lines:
        line = raw.rstrip().replace("\t", "    ")
        if code_indent is not None:
            ind = len(line) - len(line.lstrip())
            if not line.strip():
                code.append("")
                continue
            if code_indent < 0 and ind > code_min:
                code_indent = ind
            if code_indent >= 0 and ind >= code_indent:
                code.append(line[code_indent:])
                continue
            end_code()
        if not line.strip():
            continue
        m = ITEM_RE.match(line)
        if not m:
            if q is not None and line.startswith(" "):  # kontynuacja ostatniego pola
                _append(q, line.strip())
                continue
            raise QuestionError(f"Pytania: nieoczekiwana linia {line.strip()!r}")
        indent, text = len(m.group(1)), m.group(2).strip()
        km = KEY_RE.match(text)
        if indent == 0:
            kind = KINDS.get(_norm(km.group(1))) if km else None
            if not kind:
                raise QuestionError(f"Pytanie musi zaczynać się od „otwarte:”, „zamknięte:”, „komenda:” albo „zadanie:”: {text!r}")
            q = {"kind": kind, "text": km.group(2).strip(), "options": [], "correct": [], "answer": "", "accept": [],
                 "explain": "", "after": "", "code": "", "format": "", "_last": "text"}
            out.append(q)
            continue
        if q is None:
            raise QuestionError(f"Pytania: punkt bez pytania {text!r}")
        key = SUBKEYS.get(_norm(km.group(1))) if km else None
        if key == "code":
            val = km.group(2).strip()
            if val in ("|", ""):
                code_indent, code_min = -1, indent
                code = []
            else:
                q["code"] = val.strip("`")
            q["_last"] = None
        elif key == "accept":
            q["accept"] += [a.strip().strip("`") for a in km.group(2).split("||") if a.strip()]
            q["_last"] = None
        elif key:
            q[key] = km.group(2).strip()
            q["_last"] = key
        else:  # opcja odpowiedzi w pytaniu zamkniętym
            ok = text.endswith("*") and not text.endswith("\\*")
            opt = text[:-1].rstrip() if ok else text.replace("\\*", "*")
            if ok:
                q["correct"].append(len(q["options"]))
            q["options"].append(opt)
            q["_last"] = "option"
    end_code()
    for q in out:
        q.pop("_last", None)
        _validate(q)
    return out


def _append(q: dict, text: str) -> None:
    last = q.get("_last")
    if last == "option" and q["options"]:
        q["options"][-1] += " " + text
    elif last in ("text", "answer", "explain", "after", "format"):
        q[last] = f"{q[last]} {text}".strip()


def _validate(q: dict) -> None:
    t = q["text"][:60]
    if not q["text"]:
        raise QuestionError("Puste pytanie")
    if q["kind"] == "closed":
        if len(q["options"]) < 2:
            raise QuestionError(f"Pytanie zamknięte potrzebuje co najmniej 2 opcji: {t!r}")
        if not q["correct"]:
            raise QuestionError(f"Oznacz poprawną odpowiedź gwiazdką * na końcu: {t!r}")
    elif not q["answer"]:
        raise QuestionError(f"Pytanie „{KIND_LABEL[q['kind']]}” potrzebuje pola „odpowiedź:”: {t!r}")


def questions_to_markdown(questions: list[dict]) -> list[str]:
    out = []
    for q in questions:
        out.append(f"- {KIND_LABEL[q['kind']]}: {q['text']}")
        for i, o in enumerate(q.get("options", [])):
            out.append(f"  - {o.replace('*', chr(92) + '*') if o.endswith('*') else o}{' *' if i in q.get('correct', []) else ''}")
        for key in ("answer", "format", "explain", "after"):
            if q.get(key):
                out.append(f"  - {SUB_LABEL[key]}: {q[key]}")
        if q.get("accept"):
            out.append(f"  - akceptuj: {' || '.join(q['accept'])}")
        if q.get("code"):
            out.append("  - kod: |")
            out += [f"      {l}" if l else "" for l in q["code"].split("\n")]
    return out


# ------------------------------------------------------------ pytania dnia ----

def qid(day_id: str, text: str) -> str:
    """Stały identyfikator karty: skrót z dnia i treści pytania (edycja planu nie gubi historii)."""
    return hashlib.sha1(f"{day_id}|{_norm(text)}".encode()).hexdigest()[:12]


def step_for_label(label: str, steps: list[dict]) -> str | None:
    lab = _norm(label)
    if not lab:
        return None
    m = re.match(r"^krok\s+(\d+)$", lab)
    if m:
        i = int(m.group(1)) - 1
        return steps[i]["id"] if 0 <= i < len(steps) else None
    for st in steps:
        if _norm(st.get("text", "")).startswith(lab):
            return st["id"]
    return None


def build(lesson: dict | None, steps: list[dict], day_id: str) -> list[dict]:
    """Pytania dnia: najpierw z „Pytania”, potem z „Zanotuj”."""
    if not lesson:
        return []
    out = []
    for q in lesson.get("questions", []):
        out.append({"id": qid(day_id, q["text"]), "day_id": day_id, "source": "pytania", **q,
                    "step_id": step_for_label(q.get("after", ""), steps)})
    for t in lesson.get("notes", []):
        out.append({"id": qid(day_id, t), "day_id": day_id, "source": "zanotuj", "kind": "note", "text": t,
                    "options": [], "correct": [], "answer": "", "accept": [], "explain": "", "after": "", "code": "",
                    "format": "", "step_id": None})
    return out


def interleave(groups: list[list[dict]]) -> list[dict]:
    """Przeplatanie: po jednym pytaniu z każdej lekcji po kolei."""
    out, i = [], 0
    while any(i < len(g) for g in groups):
        out += [g[i] for g in groups if i < len(g)]
        i += 1
    return out


# ------------------------------------------------------------ sprawdzanie ----

def norm_cmd(s: str) -> str:
    s = s.strip().strip("`").strip()
    s = re.sub(r"^\s*(?:\$|#|PS(?: [^>]*)?>|>>>|C:\\[^>]*>)\s+", "", s)  # prompt nie jest częścią komendy
    s = s.replace("“", '"').replace("”", '"').replace("„", '"').replace("’", "'")
    return re.sub(r"\s+", " ", s).strip()


def check_cmd(q: dict, given: str) -> bool:
    g = norm_cmd(given)
    if not g:
        return False
    for target in [q.get("answer", "")] + list(q.get("accept", [])):
        t = norm_cmd(target)
        if g == t or g.lower() == t.lower() and _case_insensitive(t):
            return True
    return False


def norm_task(s: str) -> str:
    """Odpowiedź do zadania w labie (port, nazwa pliku, usługa): bez cudzysłowów, „./” i wielkości liter."""
    s = s.strip().strip("`'\"„”“ ").strip()
    s = re.sub(r"^\./", "", s)
    return re.sub(r"\s+", " ", s).lower()


def check_task(q: dict, given: str) -> bool:
    g = norm_task(given)
    return bool(g) and any(g == norm_task(t) for t in [q.get("answer", "")] + list(q.get("accept", [])))


def _case_insensitive(cmd: str) -> bool:
    """Komendy Windows (cmd, PowerShell) nie rozróżniają wielkości liter; Linux tak."""
    first = cmd.split(" ", 1)[0].lower()
    return bool(re.match(r"^[a-z]+-[a-z]+$", first)) or first in {
        "manage-bde", "powercfg", "msinfo32", "ipconfig", "netstat", "certutil", "dir", "whoami", "net", "sc",
        "tasklist", "systeminfo", "nslookup", "ping", "tracert", "reg", "wmic", "bcdedit", "diskpart"}


def copied(answer: str, sources: list[str]) -> bool:
    """Czy odpowiedź to skopiowany tekst lekcji, a nie własne słowa."""
    a = _norm(re.sub(r"[`*_\[\]()>#-]", " ", answer))
    if len(a) < 12:
        return False
    for src in sources:
        s = _norm(re.sub(r"[`*_\[\]()>#-]", " ", src))
        if not s:
            continue
        if a in s and len(a) >= 30:
            return True
        if difflib.SequenceMatcher(None, a, s, autojunk=False).ratio() >= 0.8:
            return True
    return False


# ------------------------------------------------------------ notatka ----

HEAD_RE = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")


def _heading_key(t: str) -> str:
    return _norm(re.sub(r"[`*_]", "", t)).rstrip(" ?.:")


def read_answer(body: str, heading: str) -> str | None:
    """Tekst pod nagłówkiem `heading` (dowolny poziom) aż do następnego nagłówka tego samego lub wyższego poziomu."""
    lines = body.split("\n")
    key = _heading_key(heading)
    in_code = False
    for i, l in enumerate(lines):
        if l.lstrip().startswith("```"):
            in_code = not in_code
        m = None if in_code else HEAD_RE.match(l)
        if m and _heading_key(m.group(2)) == key:
            lvl = len(m.group(1))
            end = _section_end(lines, i + 1, lvl)
            return "\n".join(lines[i + 1:end]).strip("\n").strip()
    return None


def _section_end(lines: list[str], start: int, lvl: int) -> int:
    in_code = False
    for j in range(start, len(lines)):
        if lines[j].lstrip().startswith("```"):
            in_code = not in_code
            continue
        m = None if in_code else HEAD_RE.match(lines[j])
        if m and len(m.group(1)) <= lvl:
            return j
    return len(lines)


def upsert_answer(body: str, section: str, heading: str, text: str) -> str:
    """Wstawia albo podmienia odpowiedź pod `### heading` w sekcji `## section`. Resztę notatki zostawia."""
    text = text.strip()
    lines = body.rstrip("\n").split("\n") if body.strip() else []
    key = _heading_key(heading)
    in_code = False
    for i, l in enumerate(lines):
        if l.lstrip().startswith("```"):
            in_code = not in_code
        m = None if in_code else HEAD_RE.match(l)
        if m and _heading_key(m.group(2)) == key:
            end = _section_end(lines, i + 1, len(m.group(1)))
            new = lines[:i + 1] + ["", text, ""] + lines[end:]
            return _tidy(new)
    block = [f"### {heading}", "", text, ""]
    skey = _heading_key(section)
    in_code = False
    for i, l in enumerate(lines):
        if l.lstrip().startswith("```"):
            in_code = not in_code
        m = None if in_code else HEAD_RE.match(l)
        if m and len(m.group(1)) <= 2 and _heading_key(m.group(2)) == skey:
            end = _section_end(lines, i + 1, len(m.group(1)))
            while end > i + 1 and not lines[end - 1].strip():
                end -= 1
            return _tidy(lines[:end] + [""] + block + lines[end:])
    sep = [""] if lines else []
    return _tidy(lines + sep + [f"## {section}", ""] + block)


def _tidy(lines: list[str]) -> str:
    out: list[str] = []
    for l in lines:
        if not l.strip() and out and not out[-1].strip():
            continue
        out.append(l.rstrip())
    while out and not out[0].strip():
        out.pop(0)
    return "\n".join(out).rstrip("\n") + "\n"
