"""Integracja z pulpitem Linuksa (plik .desktop dla menu KDE)."""
from __future__ import annotations

import os
import sys
from pathlib import Path


def desktop_entry_text(app_dir: Path, python: str | None = None) -> str:
    app_dir = Path(app_dir).resolve()
    python = python or ("python3" if not sys.executable else sys.executable)
    # Uruchamiamy systemowym Pythonem; app.py sam przełączy się na .venv.
    if ".venv" in Path(python).parts:
        python = "python3"
    icon = app_dir / "static" / "icons" / "icon-512.png"
    return (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Version=1.0\n"
        "Name=Cyber Quest\n"
        "GenericName=Plan nauki cyberbezpieczeństwa\n"
        "Comment=Śledzenie planu nauki cyberbezpieczeństwa\n"
        f'Exec={python} "{app_dir / "app.py"}"\n'
        f"Path={app_dir}\n"
        f"Icon={icon}\n"
        "Terminal=false\n"
        "Categories=Education;Development;\n"
        "Keywords=cyber;security;nauka;plan;\n"
        "StartupNotify=true\n"
    )


def install_desktop_entry(app_dir: Path) -> Path:
    data_home = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    target = data_home / "applications" / "cyber-quest.desktop"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(desktop_entry_text(app_dir), encoding="utf-8")
    target.chmod(0o755)
    return target
