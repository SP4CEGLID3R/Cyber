"""Integracja z pulpitem Linuksa (plik .desktop dla menu KDE/GNOME i ikony na pulpicie)."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path


def _icon_path(app_dir: Path) -> Path:
    for cand in (app_dir / "static" / "icons" / "icon-512.png", app_dir / "icon-512.png",
                 Path(getattr(sys, "_MEIPASS", app_dir)) / "static" / "icons" / "icon-512.png"):
        if cand.exists():
            return cand
    return app_dir / "icon-512.png"


def desktop_dir() -> Path | None:
    """Folder pulpitu użytkownika (obsługuje też polskie „Pulpit” i xdg-user-dir)."""
    env = os.environ.get("XDG_DESKTOP_DIR")
    if env and Path(env).is_dir():
        return Path(env)
    try:
        out = subprocess.run(["xdg-user-dir", "DESKTOP"], capture_output=True, text=True, timeout=5)
        p = Path(out.stdout.strip())
        if out.returncode == 0 and p.is_dir() and p != Path.home():
            return p
    except Exception:
        pass
    for name in ("Desktop", "Pulpit"):
        p = Path.home() / name
        if p.is_dir():
            return p
    return None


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


def install_desktop_entry(app_dir: Path, exec_cmd: str | None = None, on_desktop: bool = True) -> Path:
    """Instaluje skrót w menu aplikacji oraz (opcjonalnie) ikonę na pulpicie. Zwraca ścieżkę wpisu w menu."""
    text = desktop_entry_text(app_dir, exec_cmd=exec_cmd)
    data_home = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    menu = data_home / "applications" / "cyber-quest.desktop"
    menu.parent.mkdir(parents=True, exist_ok=True)
    menu.write_text(text, encoding="utf-8")
    menu.chmod(0o755)
    try:  # odśwież bazę menu (nie wszędzie jest)
        subprocess.run(["update-desktop-database", str(menu.parent)], capture_output=True, timeout=10)
    except Exception:
        pass
    if on_desktop:
        d = desktop_dir()
        if d:
            try:
                icon = d / "Cyber Quest.desktop"
                icon.write_text(text, encoding="utf-8")
                icon.chmod(0o755)
                # KDE Plasma: oznacz launcher jako zaufany, by nie pytał przy pierwszym kliknięciu
                if shutil.which("kioclient5") or shutil.which("kwriteconfig5"):
                    subprocess.run(["kwriteconfig5", "--file", "kdeglobals", "--group", "KDE",
                                    "--key", "AllowExternalPaths", "true"], capture_output=True, timeout=5)
                try:
                    import stat as _stat
                    os.chmod(icon, os.stat(icon).st_mode | _stat.S_IXUSR)
                except Exception:
                    pass
            except Exception:
                pass
    return menu


def autoinstall_once(app_dir: Path, data_dir: Path, exec_cmd: str | None = None) -> bool:
    """Przy pierwszym uruchomieniu GUI zakłada skrót w menu i na pulpicie. Zwraca True, jeśli coś zainstalowano."""
    if sys.platform.startswith("win") or sys.platform == "darwin":
        return False
    marker = Path(data_dir) / ".shortcut-installed"
    if marker.exists():
        return False
    try:
        install_desktop_entry(app_dir, exec_cmd=exec_cmd, on_desktop=True)
        marker.parent.mkdir(parents=True, exist_ok=True)
        marker.write_text("1", encoding="utf-8")
        return True
    except Exception:
        return False
