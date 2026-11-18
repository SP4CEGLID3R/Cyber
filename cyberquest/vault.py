"""Notatki Markdown w folderze vaulta (zgodnym z Obsidianem)."""
from __future__ import annotations

import re
import shutil
from datetime import date, datetime
from pathlib import Path

from .storage import atomic_write_text

STANDARD_FOLDERS = ["00-Dziennik", "10-Pojecia", "20-Sciagi", "30-Writeupy", "40-Bug-bounty"]
JOURNAL_DIR = "00-Dziennik"

TEMPLATES = {
    "pusta": {"label": "Pusta notatka", "folder": "", "tags": [], "body": "# {title}\n\n"},
    "dziennik": {"label": "Dziennik", "folder": JOURNAL_DIR, "tags": ["dziennik"], "body": (
        "# Dziennik {date}\n\n## Co robiłem\n\n\n## Czego się nauczyłem (własnymi słowami)\n\n\n"
        "## Co było trudne\n\n\n## Następny krok\n\n")},
    "pojecie": {"label": "Pojęcie", "folder": "10-Pojecia", "tags": ["pojecie"], "body": (
        "# {title}\n\n## Definicja własnymi słowami\n\n\n## Jak to działa\n\n\n## Przykład\n\n```bash\n\n```\n\n"
        "## Jak to zaatakować / obronić\n\n\n## Powiązane\n\n- \n")},
    "writeup": {"label": "Writeup", "folder": "30-Writeupy", "tags": ["writeup"], "body": (
        "# {title}\n\n**Platforma:** \n**Poziom:** \n**Data:** {date}\n\n## Rekonesans\n\n```bash\nnmap -sC -sV -oN nmap.txt IP\n```\n\n"
        "## Dostęp początkowy\n\n\n## Eskalacja uprawnień\n\n\n## Flagi\n\n- [ ] user\n- [ ] root\n\n"
        "## Czego się nauczyłem\n\n\n## Jak to naprawić\n\n")},
    "sciaga": {"label": "Ściąga", "folder": "20-Sciagi", "tags": ["sciaga"], "body": (
        "# Ściąga: {title}\n\n| Komenda | Co robi |\n|---|---|\n| `` | |\n\n## Przykłady\n\n```bash\n\n```\n")},
}

TAG_RE = re.compile(r"(?<![\w#/&])#([A-Za-zÀ-žĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9_][\w\-/ĄĆĘŁŃÓŚŹŻąćęłńóśźż]*)")
FENCE_RE = re.compile(r"```.*?```", re.DOTALL)
INLINE_CODE_RE = re.compile(r"`[^`\n]*`")


class VaultError(ValueError):
    pass


def slugify_filename(title: str) -> str:
    name = re.sub(r'[\\/:*?"<>|#^\[\]]+', " ", title).strip()
    name = re.sub(r"\s+", " ", name)
    return name[:120] or "Bez tytułu"


def parse_frontmatter(text: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        return {}, text
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, text
    fm: dict = {}
    key = None
    for i in range(1, len(lines)):
        line = lines[i]
        if line.strip() == "---":
            body = "\n".join(lines[i + 1:])
            return fm, body
        m = re.match(r"^([A-Za-z0-9_\-]+)\s*:\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            if val.startswith("[") and val.endswith("]"):
                fm[key] = [v.strip().strip("'\"") for v in val[1:-1].split(",") if v.strip()]
            elif val == "":
                fm[key] = []
            else:
                fm[key] = val.strip("'\"")
        elif key and re.match(r"^\s*-\s+", line):
            if not isinstance(fm.get(key), list):
                fm[key] = [] if fm.get(key) in (None, "") else [fm[key]]
            fm[key].append(re.sub(r"^\s*-\s+", "", line).strip().strip("'\""))
    return {}, text  # brak zamknięcia — traktujemy jak zwykły tekst


def dump_frontmatter(fm: dict) -> str:
    lines = ["---"]
    for k, v in fm.items():
        if isinstance(v, list):
            lines.append(f"{k}: [{', '.join(str(x) for x in v)}]")
        else:
            lines.append(f"{k}: {v}")
    lines.append("---")
    return "\n".join(lines) + "\n"


def set_frontmatter_key(text: str, key: str, value) -> str:
    fm, body = parse_frontmatter(text)
    if value in (None, "", []):
        fm.pop(key, None)
    else:
        fm[key] = value
    if not fm:
        return body.lstrip("\n") if text.startswith("---") else body
    return dump_frontmatter(fm) + body.lstrip("\n")


def extract_tags(text: str) -> list[str]:
    fm, body = parse_frontmatter(text)
    tags: list[str] = []
    ft = fm.get("tags") or fm.get("tag") or []
    if isinstance(ft, str):
        ft = [t.strip() for t in re.split(r"[,\s]+", ft) if t.strip()]
    tags += [t.lstrip("#") for t in ft]
    clean = INLINE_CODE_RE.sub("", FENCE_RE.sub("", body))
    tags += TAG_RE.findall(clean)
    seen, out = set(), []
    for t in tags:
        t = t.strip().rstrip("/")
        if t and t.lower() not in seen and not t.isdigit():
            seen.add(t.lower())
            out.append(t)
    return out


class Vault:
    def __init__(self, root: Path | str, base_dir: Path | None = None):
        root = Path(root).expanduser()
        if not root.is_absolute() and base_dir is not None:
            root = Path(base_dir) / root
        self.root = root.resolve()

    def ensure(self) -> None:
        fresh = not self.root.exists() or not any(self.root.iterdir())
        self.root.mkdir(parents=True, exist_ok=True)
        if fresh:
            for f in STANDARD_FOLDERS:
                (self.root / f).mkdir(exist_ok=True)

    # ------------------------------------------------------- ścieżki ----
    def safe(self, rel: str) -> Path:
        rel = (rel or "").replace("\\", "/").strip("/")
        if any(part.startswith(".") for part in rel.split("/") if part):
            raise VaultError("Niedozwolona ścieżka")
        p = (self.root / rel).resolve()
        if p != self.root and self.root not in p.parents:
            raise VaultError("Ścieżka poza vaultem")
        return p

    def rel(self, p: Path) -> str:
        return p.resolve().relative_to(self.root).as_posix()

    def iter_notes(self):
        if not self.root.exists():
            return
        for p in sorted(self.root.rglob("*.md")):
            relp = p.relative_to(self.root)
            if any(part.startswith(".") for part in relp.parts):
                continue
            yield p

    # ---------------------------------------------------------- drzewo ----
    def tree(self) -> dict:
        def walk(d: Path) -> dict:
            node = {"name": d.name if d != self.root else self.root.name, "path": "" if d == self.root else self.rel(d),
                    "type": "dir", "children": []}
            try:
                items = sorted(d.iterdir(), key=lambda x: (x.is_file(), x.name.lower()))
            except OSError:
                items = []
            for it in items:
                if it.name.startswith(".") or it.name in ("node_modules", "__pycache__"):
                    continue
                if it.is_dir():
                    node["children"].append(walk(it))
                elif it.suffix.lower() == ".md":
                    node["children"].append({"name": it.stem, "path": self.rel(it), "type": "file",
                                             "mtime": it.stat().st_mtime})
            return node
        self.root.mkdir(parents=True, exist_ok=True)
        return walk(self.root)

    # ----------------------------------------------------------- pliki ----
    def read(self, rel: str) -> dict:
        p = self.safe(rel)
        if not p.is_file():
            raise VaultError("Nie ma takiej notatki")
        text = p.read_text(encoding="utf-8", errors="replace")
        fm, _ = parse_frontmatter(text)
        return {"path": self.rel(p), "content": text, "mtime": p.stat().st_mtime, "tags": extract_tags(text),
                "plan_day": fm.get("plan_day", "") if isinstance(fm.get("plan_day", ""), str) else ""}

    def write(self, rel: str, content: str) -> dict:
        p = self.safe(rel)
        if p.suffix.lower() != ".md":
            raise VaultError("Notatki muszą mieć rozszerzenie .md")
        atomic_write_text(p, content)
        return {"path": self.rel(p), "mtime": p.stat().st_mtime, "tags": extract_tags(content)}

    def unique_path(self, folder: str, title: str) -> Path:
        d = self.safe(folder)
        name = slugify_filename(title)
        p = d / f"{name}.md"
        i = 2
        while p.exists():
            p = d / f"{name} {i}.md"
            i += 1
        return p

    def create(self, folder: str | None, title: str, template: str = "pusta", plan_day: str = "",
               today: date | None = None) -> dict:
        tpl = TEMPLATES.get(template) or TEMPLATES["pusta"]
        today = today or date.today()
        title = (title or "").strip() or (today.isoformat() if template == "dziennik" else "Nowa notatka")
        folder = tpl["folder"] if folder is None else folder
        p = self.unique_path(folder, title)
        p.parent.mkdir(parents=True, exist_ok=True)
        fm: dict = {}
        if tpl["tags"]:
            fm["tags"] = list(tpl["tags"])
        if plan_day:
            fm["plan_day"] = plan_day
        fm["created"] = today.isoformat()
        body = tpl["body"].format(title=title, date=today.isoformat())
        content = dump_frontmatter(fm) + "\n" + body
        atomic_write_text(p, content)
        return {"path": self.rel(p), "content": content}

    def mkdir(self, rel: str) -> str:
        p = self.safe(rel)
        p.mkdir(parents=True, exist_ok=True)
        return self.rel(p)

    def rename(self, old: str, new: str) -> str:
        src, dst = self.safe(old), self.safe(new)
        if not src.exists():
            raise VaultError("Nie ma takiego pliku")
        if src.is_file() and dst.suffix.lower() != ".md":
            dst = dst.with_name(dst.name + ".md")
        if dst.exists():
            raise VaultError("Plik o tej nazwie już istnieje")
        dst.parent.mkdir(parents=True, exist_ok=True)
        src.rename(dst)
        return self.rel(dst)

    def delete(self, rel: str) -> str:
        """Przenosi do .trash (jak Obsidian), nie kasuje na stałe."""
        p = self.safe(rel)
        if not p.exists() or p == self.root:
            raise VaultError("Nie ma takiego pliku")
        trash = self.root / ".trash"
        trash.mkdir(exist_ok=True)
        dst = trash / p.name
        i = 2
        while dst.exists():
            dst = trash / f"{p.stem} {i}{p.suffix}"
            i += 1
        shutil.move(str(p), str(dst))
        return dst.name

    def set_plan_day(self, rel: str, day_id: str) -> dict:
        p = self.safe(rel)
        text = p.read_text(encoding="utf-8")
        atomic_write_text(p, set_frontmatter_key(text, "plan_day", day_id))
        return self.read(rel)

    # ------------------------------------------------------- wyszukiwanie ----
    def search(self, q: str, limit: int = 50) -> list[dict]:
        q = (q or "").strip()
        if not q:
            return []
        results = []
        if q.startswith("#") and " " not in q:
            tag = q[1:].lower()
            for p in self.iter_notes():
                text = p.read_text(encoding="utf-8", errors="replace")
                if any(t.lower() == tag or t.lower().startswith(tag + "/") for t in extract_tags(text)):
                    results.append({"path": self.rel(p), "name": p.stem, "snippet": _first_line(text), "score": 1})
            return results[:limit]
        terms = [t.lower() for t in q.split() if t]
        for p in self.iter_notes():
            text = p.read_text(encoding="utf-8", errors="replace")
            low = text.lower()
            name = p.stem.lower()
            if not all(t in low or t in name for t in terms):
                continue
            score = sum(low.count(t) for t in terms) + sum(5 for t in terms if t in name)
            idx = low.find(terms[0])
            snippet = _snippet(text, idx) if idx >= 0 else _first_line(text)
            results.append({"path": self.rel(p), "name": p.stem, "snippet": snippet, "score": score})
        results.sort(key=lambda r: -r["score"])
        return results[:limit]

    def all_tags(self) -> list[dict]:
        counts: dict[str, int] = {}
        for p in self.iter_notes():
            for t in extract_tags(p.read_text(encoding="utf-8", errors="replace")):
                counts[t] = counts.get(t, 0) + 1
        return [{"tag": t, "count": c} for t, c in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0].lower()))]

    def notes_for_days(self, day_ids: set[str]) -> list[dict]:
        out = []
        for p in self.iter_notes():
            text = p.read_text(encoding="utf-8", errors="replace")
            fm, _ = parse_frontmatter(text)
            if fm.get("plan_day") in day_ids:
                out.append({"path": self.rel(p), "name": p.stem, "plan_day": fm.get("plan_day"), "content": text})
        return out

    def notes_modified_since(self, since: datetime) -> list[dict]:
        ts = since.timestamp()
        out = []
        for p in self.iter_notes():
            if p.stat().st_mtime >= ts:
                out.append({"path": self.rel(p), "name": p.stem, "content": p.read_text(encoding="utf-8", errors="replace")})
        return out

    # ---------------------------------------------------------- dziennik ----
    def write_journal(self, entry: dict, d: date, day_title: str = "", day_id: str = "") -> str:
        p = self.safe(f"{JOURNAL_DIR}/{d.isoformat()}.md")
        p.parent.mkdir(parents=True, exist_ok=True)
        now = datetime.now().strftime("%H:%M")
        section = (
            f"## Sesja {now}" + (f" — {day_title}" if day_title else "") + "\n\n"
            f"### Co robiłem\n{entry.get('did', '').strip()}\n\n"
            f"### Czego się nauczyłem (własnymi słowami)\n{entry.get('learned', '').strip()}\n\n"
            f"### Co było trudne\n{entry.get('hard', '').strip()}\n\n"
            f"### Następny krok\n{entry.get('next', '').strip()}\n"
        )
        if p.exists():
            text = p.read_text(encoding="utf-8").rstrip() + "\n\n" + section
        else:
            fm = {"tags": ["dziennik"], "date": d.isoformat()}
            if day_id:
                fm["plan_day"] = day_id
            text = dump_frontmatter(fm) + f"\n# Dziennik {d.isoformat()}\n\n" + section
        atomic_write_text(p, text)
        return self.rel(p)


def _first_line(text: str) -> str:
    _, body = parse_frontmatter(text)
    for line in body.splitlines():
        if line.strip():
            return line.strip()[:160]
    return ""


def _snippet(text: str, idx: int, width: int = 70) -> str:
    start = max(0, idx - width)
    end = min(len(text), idx + width)
    s = text[start:end].replace("\n", " ")
    return ("…" if start > 0 else "") + s.strip() + ("…" if end < len(text) else "")
