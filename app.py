#!/usr/bin/env python3
"""Cyber Quest — uruchom: python app.py

Cyber Quest działa pod stałym adresem http://127.0.0.1:8765/ (zakładka w przeglądarce / PWA).
Serwer słucha tylko na 127.0.0.1. Jeśli już działa (np. z autostartu), uruchomienie tylko otwiera
przeglądarkę. Przy pierwszym starcie z kodu źródłowego sam tworzy .venv i instaluje zależności.

Opcje:
  --no-browser        sam serwer w tle, bez otwierania czegokolwiek (tak startuje autostart)
  --window            otwórz we własnym oknie aplikacji zamiast w karcie przeglądarki
  --native / --app    okno natywne (pywebview) / okno aplikacji Chromium
  --port N            inny stały port (domyślnie z ustawień, zwykle 8765)
  --install-autostart serwer startuje sam po zalogowaniu (Windows: Autostart, Linux: systemd --user)
  --remove-autostart  wyłącz autostart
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

FROZEN = getattr(sys, "frozen", False)
APP_DIR = Path(sys.executable).resolve().parent if FROZEN else Path(__file__).resolve().parent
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


def _ensure_pywebview(py: str) -> None:
    """Okno natywne (pywebview) — instalacja best-effort; brak nie przerywa startu
    (wtedy używamy okna aplikacji w Chromium)."""
    try:
        if subprocess.run([py, "-c", "import webview"], capture_output=True).returncode == 0:
            return
        print("[Cyber Quest] Instaluję obsługę okna natywnego (pywebview)…")
        subprocess.run([py, "-m", "pip", "install", "--disable-pip-version-check", "-q", "pywebview"],
                       timeout=300, check=False)
    except Exception:
        pass


def bootstrap() -> None:
    """Zapewnia zależności: .venv + pip install, a potem ponowne uruchomienie w .venv."""
    if FROZEN:  # w zbudowanej aplikacji zależności są w środku
        return
    if in_our_venv():
        if not deps_ok():
            print("[Cyber Quest] Instaluję zależności w .venv…")
            subprocess.check_call([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "-q",
                                   "-r", str(REQUIREMENTS)])
            _ensure_pywebview(sys.executable)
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
    _ensure_pywebview(py)
    # uruchom ponownie w .venv
    args = [py, str(Path(__file__).resolve()), *sys.argv[1:]]
    if os.name == "nt":
        sys.exit(subprocess.call(args))
    os.execv(py, args)


def port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if os.name != "nt":
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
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


class PortBusy(RuntimeError):
    pass


def choose_port(port: int) -> tuple[int, bool]:
    """Zwraca (port, już_działa). Port jest STAŁY (zakładka i PWA muszą działać po restarcie) —
    nigdy nie losujemy innego. Zajęty przez inny program → czytelny błąd."""
    if port_free(port):
        return port, False
    for _ in range(3):  # świeżo startujący serwer może jeszcze nie odpowiadać
        if is_cyber_quest(port):
            return port, True
        time.sleep(0.5)
    raise PortBusy(
        f"Port {port} jest zajęty przez inny program, więc Cyber Quest nie może wystartować pod stałym adresem "
        f"http://127.0.0.1:{port}/.\n\nZamknij ten program albo ustaw inny port w pliku data/settings.json "
        f"(pole \"port\") lub uruchom z opcją --port N. Pamiętaj, że zmiana portu zmienia adres zakładki.")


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


def window_mode() -> str:
    """Domyślnie zwykła karta przeglądarki pod stałym adresem; okno aplikacji na życzenie."""
    for flag, mode in (("--native", "native"), ("--app", "app"), ("--window", "auto"), ("--browser", "browser")):
        if flag in sys.argv:
            return mode
    return "browser"


LOG_FILE = APP_DIR / "CyberQuest.log"


def _redirect_output() -> None:
    """W zbudowanej aplikacji bez konsoli (Windows --windowed) sys.stdout/stderr to None — wtedy każde
    print() i logi uvicorna wywracają program po cichu. Kierujemy je do pliku logu obok .exe."""
    if sys.stdout is not None and sys.stderr is not None:
        return
    try:
        logf = open(LOG_FILE, "a", encoding="utf-8", buffering=1)
    except Exception:
        import io
        logf = io.StringIO()
    if sys.stdout is None:
        sys.stdout = logf
    if sys.stderr is None:
        sys.stderr = logf


def _show_error(message: str) -> None:
    """Pokaż okienko z błędem (Windows) — żeby awaria nie była „cicha”."""
    if os.name == "nt":
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(
                0, message[-1800:], "Cyber Quest — błąd uruchomienia", 0x10)
            return
        except Exception:
            pass


def main() -> None:
    _redirect_output()
    try:
        _run()
    except SystemExit:
        raise
    except BaseException:
        import traceback
        err = traceback.format_exc()
        try:
            (APP_DIR / "CyberQuest-error.log").write_text(err, encoding="utf-8")
        except Exception:
            pass
        print(err)
        _show_error("Aplikacja nie mogła wystartować.\n\nSzczegóły zapisano w pliku CyberQuest-error.log "
                    "obok programu.\n\n" + err)
        raise


def _run() -> None:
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
    if not FROZEN:
        sys.path.insert(0, str(APP_DIR))

    if "--install-autostart" in sys.argv or "--remove-autostart" in sys.argv:
        from cyberquest import autostart
        if "--remove-autostart" in sys.argv:
            print(f"Autostart wyłączony: {autostart.remove(APP_DIR)}")
        else:
            busy = not port_free(preferred_port())
            st = autostart.install(APP_DIR, start_now=not busy)
            print(f"Autostart włączony ({st['method']}): {st['path']}")
            print(f"Adres do zakładki: http://127.0.0.1:{preferred_port()}/")
        return

    try:
        port, running = choose_port(preferred_port())
    except PortBusy as e:
        print(f"[Cyber Quest] {e}")
        _show_error(str(e))
        sys.exit(2)
    url = f"http://127.0.0.1:{port}/"
    mode = window_mode()

    # Przy pierwszym uruchomieniu GUI załóż skrót w menu i na pulpicie (Linux) — bez wiersza poleceń.
    if "--no-browser" not in sys.argv:
        try:
            from cyberquest.desktop import autoinstall_once
            if autoinstall_once(APP_DIR, APP_DIR / "data"):
                print("[Cyber Quest] Dodałem skrót do menu aplikacji i na pulpit.")
        except Exception:
            pass

    # Druga instancja: serwer już działa — tylko otwórz okno/kartę do niego.
    if running:
        print(f"[Cyber Quest] Już działa: {url}")
        if "--no-browser" in sys.argv:
            return
        if mode == "browser":
            webbrowser.open(url)
            return
        from cyberquest.appwindow import pywebview_gui, run_chromium_app, run_pywebview
        data_dir = APP_DIR / "data"
        gui = pywebview_gui() if mode in ("auto", "native") else None
        if gui and run_pywebview(url, gui):
            return
        if mode in ("auto", "native", "app") and run_chromium_app(url, data_dir / "browser-profile"):
            return
        webbrowser.open(url)
        return

    from cyberquest.server import create_app
    app = create_app(APP_DIR)
    app.state.port = port

    if "--no-browser" in sys.argv:
        import uvicorn
        print(f"[Cyber Quest] Serwer: {url}  (Ctrl+C kończy)")
        uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning", log_config=None)
        return

    if mode == "browser":
        import uvicorn
        print(f"[Cyber Quest] Działa pod adresem {url}  (Ctrl+C kończy)")
        open_browser_when_ready(url)
        uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning", log_config=None)
        return

    # Tryb okna aplikacji (domyślny): serwer w tle + natywne okno / okno Chromium.
    from cyberquest.appwindow import run_app_window
    print(f"[Cyber Quest] Uruchamiam jako aplikację (okno). Serwer lokalny: {url}")
    run_app_window(app, port, mode, APP_DIR / "data")


if __name__ == "__main__":
    main()
