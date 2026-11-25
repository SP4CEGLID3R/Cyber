"""Integracja z pulpitem Linuksa (plik .desktop dla menu KDE/GNOME)."""
from __future__ import annotations

import os
import sys
from pathlib import Path


def _icon_path(app_dir: Path) -> Path:
    png = app_dir / "static" / "icons" / "icon-512.png"
    return png if png.exists() else app_dir / "icon-512.png"


def desktop_entry_text(app_dir: Path, python: str | None = None, exec_cmd: str | None = None) -> str:
    """Treść pliku .desktop. Dla zbudowanej aplikacji podaj `exec_cmd` = ścieżka do pliku wykonywalnego."""
    app_dir = Path(app_dir).resolve()
    if exec_cmd is None:
        if getattr(sys, "frozen", False):
            exec_cmd = f'"{Path(sys.executable).resolve()}"'
        else:
            python = python or (sys.executable or "python3")
            if ".venv" in Path(python).parts:  # .desktop ma działać też po usunięciu .venv
                python = "python3"
            exec_cmd = f'{python} "{app_dir / "app.py"}"'
    return (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Version=1.0\n"
        "Name=Cyber Quest\n"
        "GenericName=Plan nauki cyberbezpieczeństwa\n"
        "Comment=Śledzenie planu nauki cyberbezpieczeństwa\n"
        f"Exec={exec_cmd}\n"
        f"Path={app_dir}\n"
        f"Icon={_icon_path(app_dir)}\n"
        "Terminal=false\n"
        "Categories=Education;Development;\n"
        "Keywords=cyber;security;nauka;plan;\n"
        "StartupWMClass=CyberQuest\n"
        "StartupNotify=true\n"
    )


def install_desktop_entry(app_dir: Path, exec_cmd: str | None = None) -> Path:
    data_home = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    target = data_home / "applications" / "cyber-quest.desktop"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(desktop_entry_text(app_dir, exec_cmd=exec_cmd), encoding="utf-8")
    target.chmod(0o755)
    return target
