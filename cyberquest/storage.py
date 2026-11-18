"""Przechowywanie danych w plikach JSON: zapis atomowy i kopie zapasowe."""
from __future__ import annotations

import json
import os
import shutil
import tempfile
import threading
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

DATA_FILES = ("plan.json", "progress.json", "time_log.json", "settings.json")
MAX_BACKUPS = 10


def atomic_write_text(path: Path, text: str) -> None:
    """Zapisuje tekst atomowo: plik tymczasowy w tym samym katalogu + rename."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def atomic_write_json(path: Path, obj: Any) -> None:
    atomic_write_text(path, json.dumps(obj, ensure_ascii=False, indent=1) + "\n")


class Store:
    """Prosty magazyn dokumentów JSON w katalogu data/."""

    def __init__(self, data_dir: Path):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self._cache: dict[str, Any] = {}

    def path(self, name: str) -> Path:
        return self.data_dir / name

    def read(self, name: str, default: Callable[[], Any]) -> Any:
        with self.lock:
            if name in self._cache:
                return self._cache[name]
            p = self.path(name)
            if p.exists():
                try:
                    obj = json.loads(p.read_text(encoding="utf-8"))
                except (json.JSONDecodeError, UnicodeDecodeError):
                    # Uszkodzony plik: odkładamy go na bok i zaczynamy od domyślnych danych.
                    broken = p.with_suffix(p.suffix + f".broken-{datetime.now():%Y%m%d-%H%M%S}")
                    shutil.copy2(p, broken)
                    obj = default()
                    atomic_write_json(p, obj)
            else:
                obj = default()
                atomic_write_json(p, obj)
            self._cache[name] = obj
            return obj

    def write(self, name: str, obj: Any) -> None:
        with self.lock:
            atomic_write_json(self.path(name), obj)
            self._cache[name] = obj

    def invalidate(self, name: str | None = None) -> None:
        with self.lock:
            if name is None:
                self._cache.clear()
            else:
                self._cache.pop(name, None)

    # ---- kopie zapasowe -------------------------------------------------
    @property
    def backup_dir(self) -> Path:
        return self.data_dir / "backups"

    def backup(self, keep: int = MAX_BACKUPS, now: datetime | None = None) -> Path | None:
        """Kopiuje wszystkie pliki danych do data/backups/<znacznik czasu>/; zostawia `keep` ostatnich."""
        files = [self.path(n) for n in DATA_FILES if self.path(n).exists()]
        if not files:
            return None
        now = now or datetime.now()
        base = now.strftime("%Y%m%d-%H%M%S")
        target = self.backup_dir / base
        i = 1
        while target.exists():
            i += 1
            target = self.backup_dir / f"{base}-{i}"
        target.mkdir(parents=True)
        for f in files:
            shutil.copy2(f, target / f.name)
        self.prune_backups(keep)
        return target

    def list_backups(self) -> list[Path]:
        if not self.backup_dir.exists():
            return []
        return sorted((p for p in self.backup_dir.iterdir() if p.is_dir()), key=lambda p: p.name)

    def prune_backups(self, keep: int = MAX_BACKUPS) -> None:
        backups = self.list_backups()
        for old in backups[: max(0, len(backups) - keep)]:
            shutil.rmtree(old, ignore_errors=True)
