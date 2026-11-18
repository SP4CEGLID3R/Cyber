#!/usr/bin/env python3
"""Cyber Quest — uruchom: python app.py

Sam tworzy środowisko .venv i instaluje zależności (przy pierwszym starcie),
wybiera wolny port, startuje serwer i otwiera przeglądarkę.

Opcje:
  --no-browser        nie otwieraj przeglądarki
  --port N            preferowany port (domyślnie z ustawień, zwykle 8765)
  --install-desktop   dodaj skrót do menu KDE / GNOME (Linux) i zakończ
"""
from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
VENV_DIR = APP_DIR / ".venv"
REQUIREMENTS = APP_DIR / "requirements.txt"
DEFAULT_PORT = 8765


def venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def in_our_venv() -> bool:
    try:
        return Path(sys.prefix).resolve() == VENV_DIR.resolve()
    except OSError:
        return False


def deps_ok() -> bool:
    try:
        import fastapi  # noqa: F401
        import uvicorn  # noqa: F401
        return True
    except ImportError:
        return False


def bootstrap() -> None:
    """Zapewnia zależności: .venv + pip install, a potem ponowne uruchomienie w .venv."""
    if in_our_venv():
        if not deps_ok():
            print("[Cyber Quest] Instaluję zależności w .venv…")
            subprocess.check_call([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "-q",
                                   "-r", str(REQUIREMENTS)])
        return
    if not venv_python().exists():
        if deps_ok() and os.environ.get("CYBERQUEST_NO_VENV"):
            return
        print("[Cyber Quest] Pierwsze uruchomienie: tworzę środowisko .venv…")
        try:
            import venv
            venv.EnvBuilder(with_pip=True, clear=False).create(str(VENV_DIR))
        except Exception as exc:  # np. brak modułu venv/ensurepip
            if deps_ok():
                print(f"[Cyber Quest] Nie udało się utworzyć .venv ({exc}); używam zainstalowanych pakietów.")
                return
            print(f"[Cyber Quest] Nie udało się utworzyć .venv: {exc}\n"
                  "Na Debianie/Ubuntu: sudo apt install python3-venv; na Arch/CachyOS: sudo pacman -S python")
            sys.exit(1)
    py = str(venv_python())
    check = subprocess.run([py, "-c", "import fastapi, uvicorn"], capture_output=True)
    if check.returncode != 0:
        print("[Cyber Quest] Instaluję zależności (fastapi, uvicorn)…")
        subprocess.check_call([py, "-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", str(REQUIREMENTS)])
    # uruchom ponownie w .venv
    args = [py, str(APP_DIR / "app.py"), *sys.argv[1:]]
    if os.name == "nt":
        sys.exit(subprocess.call(args))
    os.execv(py, args)


def port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1) if os.name != "nt" else None
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def is_cyber_quest(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/ping", timeout=1.5) as r:
            return json.loads(r.read().decode()).get("app") == "cyber-quest"
    except Exception:
        return False


def preferred_port() -> int:
    if "--port" in sys.argv:
        try:
            return int(sys.argv[sys.argv.index("--port") + 1])
        except (IndexError, ValueError):
            pass
    try:
        settings = json.loads((APP_DIR / "data" / "settings.json").read_text(encoding="utf-8"))
        return int(settings.get("port") or DEFAULT_PORT)
    except Exception:
        return DEFAULT_PORT


def choose_port(start: int) -> tuple[int, bool]:
    """Zwraca (port, już_działa). Stały port jest ważny dla PWA, więc najpierw próbujemy preferowany."""
    for port in range(start, start + 50):
        if port_free(port):
            return port, False
        if is_cyber_quest(port):
            return port, True
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1], False


def open_browser_when_ready(url: str) -> None:
    def run():
        for _ in range(100):
            try:
                urllib.request.urlopen(url + "api/ping", timeout=0.5)
                break
            except Exception:
                time.sleep(0.1)
        webbrowser.open(url)
    threading.Thread(target=run, daemon=True).start()


def main() -> None:
    if sys.version_info < (3, 9):
        print("Cyber Quest wymaga Pythona 3.9 lub nowszego.")
        sys.exit(1)
    os.chdir(APP_DIR)
    if "--install-desktop" in sys.argv:
        sys.path.insert(0, str(APP_DIR))
        from cyberquest.desktop import install_desktop_entry
        print(f"Zainstalowano skrót: {install_desktop_entry(APP_DIR)}")
        return
    bootstrap()
    sys.path.insert(0, str(APP_DIR))
    port, running = choose_port(preferred_port())
    url = f"http://127.0.0.1:{port}/"
    no_browser = "--no-browser" in sys.argv
    if running:
        print(f"[Cyber Quest] Już działa: {url}")
        if not no_browser:
            webbrowser.open(url)
        return
    import uvicorn
    from cyberquest.server import create_app
    app = create_app(APP_DIR)
    print(f"[Cyber Quest] Działa pod adresem {url}  (Ctrl+C kończy)")
    if not no_browser:
        open_browser_when_ready(url)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
