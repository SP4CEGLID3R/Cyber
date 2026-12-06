"""Autostart lokalnego serwera po zalogowaniu — żeby zakładka w przeglądarce i PWA działały po restarcie PC.

Windows: skrót w folderze Autostart (bez uprawnień administratora, bez okna konsoli).
Linux:   usługa użytkownika systemd (`systemctl --user`), a bez systemd — wpis w ~/.config/autostart.
Serwer startuje z opcją --no-browser: słucha na 127.0.0.1 i niczego nie otwiera.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

SERVICE = "cyber-quest.service"
WIN_LINK = "Cyber Quest (serwer).lnk"


def server_command(app_dir: Path) -> list[str]:
    """Polecenie startu serwera w tle: zbudowana aplikacja albo Python + app.py."""
    app_dir = Path(app_dir).resolve()
    if getattr(sys, "frozen", False):
        return [str(Path(sys.executable).resolve()), "--no-browser"]
    py = Path(sys.executable)
    if os.name == "nt":
        pyw = py.with_name("pythonw.exe")  # bez okna konsoli
        if pyw.exists():
            py = pyw
    return [str(py), str(app_dir / "app.py"), "--no-browser"]


# ------------------------------------------------------------------ Linux ----
def _config_home() -> Path:
    return Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")


def unit_path() -> Path:
    return _config_home() / "systemd" / "user" / SERVICE


def xdg_autostart_path() -> Path:
    return _config_home() / "autostart" / "cyber-quest-server.desktop"


def _quote(arg: str) -> str:
    return f'"{arg}"' if any(c in arg for c in ' "\\') else arg


def unit_text(app_dir: Path, cmd: list[str] | None = None) -> str:
    cmd = cmd or server_command(app_dir)
    return (
        "[Unit]\n"
        "Description=Cyber Quest — lokalny serwer nauki (tylko 127.0.0.1)\n"
        "After=network.target\n\n"
        "[Service]\n"
        f"ExecStart={' '.join(_quote(c) for c in cmd)}\n"
        f"WorkingDirectory={Path(app_dir).resolve()}\n"
        "Restart=on-failure\n"
        "RestartSec=30\n\n"
        "[Install]\n"
        "WantedBy=default.target\n"
    )


def xdg_autostart_text(app_dir: Path, cmd: list[str] | None = None) -> str:
    cmd = cmd or server_command(app_dir)
    return (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Cyber Quest (serwer)\n"
        "Comment=Lokalny serwer Cyber Quest, startuje po zalogowaniu\n"
        f"Exec={' '.join(_quote(c) for c in cmd)}\n"
        f"Path={Path(app_dir).resolve()}\n"
        "Terminal=false\n"
        "NoDisplay=true\n"
        "X-GNOME-Autostart-enabled=true\n"
    )


def _systemd_user_ok() -> bool:
    if not shutil.which("systemctl"):
        return False
    try:
        r = subprocess.run(["systemctl", "--user", "is-system-running"], capture_output=True, text=True, timeout=5)
        return r.stdout.strip() not in ("", "offline") or r.returncode == 0
    except Exception:  # noqa: BLE001
        return False


def _systemctl(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True, timeout=20)


# ---------------------------------------------------------------- Windows ----
def startup_dir() -> Path:
    appdata = os.environ.get("APPDATA") or str(Path.home() / "AppData" / "Roaming")
    return Path(appdata) / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup"


def win_link_path() -> Path:
    return startup_dir() / WIN_LINK


def win_shortcut_script(link: Path, cmd: list[str], workdir: Path) -> str:
    """Skrypt PowerShell tworzący skrót .lnk (okno zminimalizowane, bez konsoli dla pythonw/exe)."""
    def ps(s: str) -> str:
        return "'" + s.replace("'", "''") + "'"
    args = " ".join(_quote(c) for c in cmd[1:])
    return (f"$s=(New-Object -ComObject WScript.Shell).CreateShortcut({ps(str(link))});"
            f"$s.TargetPath={ps(cmd[0])};$s.Arguments={ps(args)};"
            f"$s.WorkingDirectory={ps(str(workdir))};$s.WindowStyle=7;"
            f"$s.Description='Cyber Quest - lokalny serwer';$s.Save()")


# ------------------------------------------------------------------- API ----
def status(app_dir: Path) -> dict:
    if os.name == "nt":
        p = win_link_path()
        return {"supported": True, "installed": p.exists(), "method": "Autostart Windows", "path": str(p)}
    if sys.platform == "darwin":
        return {"supported": False, "installed": False, "method": "", "path": ""}
    if unit_path().exists():
        enabled = False
        try:
            enabled = _systemctl("is-enabled", SERVICE).stdout.strip() == "enabled"
        except Exception:  # noqa: BLE001
            pass
        return {"supported": True, "installed": enabled, "method": "systemd --user", "path": str(unit_path())}
    p = xdg_autostart_path()
    return {"supported": True, "installed": p.exists(), "method": "autostart (XDG)" if p.exists() else "",
            "path": str(p) if p.exists() else ""}


def install(app_dir: Path, start_now: bool = True) -> dict:
    """Włącza autostart. `start_now`: od razu uruchom serwer w tle (tylko gdy port jest wolny)."""
    app_dir = Path(app_dir).resolve()
    cmd = server_command(app_dir)
    if os.name == "nt":
        link = win_link_path()
        link.parent.mkdir(parents=True, exist_ok=True)
        r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command",
                            win_shortcut_script(link, cmd, app_dir)], capture_output=True, text=True, timeout=30)
        if r.returncode != 0 or not link.exists():
            raise RuntimeError(f"Nie udało się utworzyć skrótu w Autostarcie: {r.stderr.strip() or r.stdout.strip()}")
        return status(app_dir)
    if sys.platform == "darwin":
        raise RuntimeError("Autostart na macOS nie jest obsługiwany.")
    if _systemd_user_ok():
        up = unit_path()
        up.parent.mkdir(parents=True, exist_ok=True)
        up.write_text(unit_text(app_dir, cmd), encoding="utf-8")
        _systemctl("daemon-reload")
        r = _systemctl("enable", *(["--now"] if start_now else []), SERVICE)
        if r.returncode != 0:
            raise RuntimeError(f"systemctl --user enable: {r.stderr.strip()}")
        return status(app_dir)
    p = xdg_autostart_path()
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(xdg_autostart_text(app_dir, cmd), encoding="utf-8")
    return status(app_dir)


def remove(app_dir: Path) -> dict:
    if os.name == "nt":
        try:
            win_link_path().unlink()
        except FileNotFoundError:
            pass
        return status(app_dir)
    if unit_path().exists():
        try:
            _systemctl("disable", SERVICE)  # bez --now: nie zatrzymuj serwera, z którego właśnie korzystasz
        except Exception:  # noqa: BLE001
            pass
        unit_path().unlink()
        try:
            _systemctl("daemon-reload")
        except Exception:  # noqa: BLE001
            pass
    try:
        xdg_autostart_path().unlink()
    except FileNotFoundError:
        pass
    return status(app_dir)
