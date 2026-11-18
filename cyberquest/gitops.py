"""Operacje Git w folderze vaulta (podgląd + commit)."""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path


class GitError(RuntimeError):
    pass


def _git(root: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
    if not shutil.which("git"):
        raise GitError("Nie znaleziono programu git. Zainstaluj go (np. `sudo pacman -S git`).")
    cp = subprocess.run(["git", *args], cwd=str(root), capture_output=True, text=True, encoding="utf-8",
                        errors="replace", timeout=60)
    if check and cp.returncode != 0:
        raise GitError((cp.stderr or cp.stdout).strip() or f"git {' '.join(args)} zakończył się błędem")
    return cp


def is_repo(root: Path) -> bool:
    if not shutil.which("git") or not Path(root).exists():
        return False
    cp = _git(root, "rev-parse", "--show-toplevel", check=False)
    return cp.returncode == 0 and Path(cp.stdout.strip()).resolve() == Path(root).resolve()


def status(root: Path) -> dict:
    root = Path(root)
    if not shutil.which("git"):
        return {"available": False, "is_repo": False, "changes": [], "branch": ""}
    if not is_repo(root):
        return {"available": True, "is_repo": False, "changes": [], "branch": ""}
    cp = _git(root, "status", "--porcelain=v1", "-uall")
    changes = []
    for line in cp.stdout.splitlines():
        if len(line) < 4:
            continue
        code, path = line[:2], line[3:]
        if path.startswith('"') and path.endswith('"'):
            path = path[1:-1]
        label = {"??": "nowy", " M": "zmieniony", "M ": "zmieniony", "MM": "zmieniony", "A ": "dodany",
                 " D": "usunięty", "D ": "usunięty", "R ": "przeniesiony", "AM": "dodany"}.get(code, code.strip())
        changes.append({"code": code, "status": label, "path": path})
    branch = _git(root, "rev-parse", "--abbrev-ref", "HEAD", check=False).stdout.strip()
    diffstat = _git(root, "diff", "--stat", "HEAD", check=False).stdout.strip() if changes else ""
    last = _git(root, "log", "-1", "--format=%h %s (%cr)", check=False).stdout.strip()
    return {"available": True, "is_repo": True, "changes": changes, "branch": branch if branch != "HEAD" else "",
            "diffstat": diffstat, "last_commit": last}


def init(root: Path) -> dict:
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    if not is_repo(root):
        _git(root, "init")
        gi = root / ".gitignore"
        if not gi.exists():
            gi.write_text(".trash/\n.obsidian/workspace*.json\n", encoding="utf-8")
    return status(root)


def commit(root: Path, message: str) -> dict:
    root = Path(root)
    message = (message or "").strip()
    if not message:
        raise GitError("Podaj opis commita")
    if not is_repo(root):
        raise GitError("Vault nie jest repozytorium Git")
    _git(root, "add", "-A")
    if not _git(root, "status", "--porcelain").stdout.strip():
        raise GitError("Brak zmian do zapisania")
    cp = _git(root, "commit", "-m", message, check=False)
    if cp.returncode != 0 and ("user.email" in cp.stderr or "identity" in cp.stderr.lower()):
        cp = _git(root, "-c", "user.name=Cyber Quest", "-c", "user.email=cyberquest@localhost",
                  "commit", "-m", message, check=False)
    if cp.returncode != 0:
        raise GitError((cp.stderr or cp.stdout).strip())
    return {"output": cp.stdout.strip(), "status": status(root)}
