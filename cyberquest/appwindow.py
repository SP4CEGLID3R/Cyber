"""Uruchamianie Cyber Quest jako aplikacji z własnym oknem (bez przeglądarki).

Kolejność prób:
1. pywebview — prawdziwe okno natywne (Windows: WebView2, macOS: WebKit, Linux: Qt/GTK),
2. przeglądarka z rodziny Chromium w trybie --app (okno bez paska adresu i kart),
3. ostatecznie zwykła karta przeglądarki.

Serwer HTTP (uvicorn) działa w tle, w osobnym wątku, i słucha tylko na 127.0.0.1.
"""
from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

WINDOW_TITLE = "Cyber Quest"


# ---------------------------------------------------------------- serwer ----
SERVER_ERROR: list[str] = []


def serve_in_thread(app, port: int) -> threading.Thread:
    """Startuje uvicorn w wątku demona (nie instaluje handlerów sygnałów poza wątkiem głównym).
    Błąd serwera zapisujemy w SERVER_ERROR, żeby nie przepadł po cichu."""
    import uvicorn

    def run():
        try:
            # log_config=None: bez konfiguracji logów pisanej na konsolę (której w .exe nie ma)
            uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning", log_config=None)
        except BaseException:
            import traceback
            SERVER_ERROR.append(traceback.format_exc())

    t = threading.Thread(target=run, daemon=True, name="cyberquest-server")
    t.start()
    return t


def wait_ready(port: int, timeout: float = 30.0, thread: threading.Thread | None = None) -> bool:
    url = f"http://127.0.0.1:{port}/api/ping"
    deadline = time.time() + timeout
    while time.time() < deadline:
        if SERVER_ERROR or (thread is not None and not thread.is_alive()):
            return False
        try:
            with urllib.request.urlopen(url, timeout=0.5) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.1)
    return False


# ------------------------------------------------------------- pywebview ----
def pywebview_gui() -> str | None:
    """Zwraca nazwę dostępnego backendu pywebview ('edgechromium'/'cocoa'/'qt'/'gtk') albo None."""
    try:
        import webview  # noqa: F401
    except Exception:
        return None
    if os.name == "nt":
        return "edgechromium"
    if sys.platform == "darwin":
        return "cocoa"
    # Linux: potrzebny GTK+WebKit2 albo Qt+QtWebEngine
    for ver in ("4.1", "4.0"):
        try:
            import gi
            gi.require_version("Gtk", "3.0")
            gi.require_version("WebKit2", ver)
            from gi.repository import WebKit2  # noqa: F401
            return "gtk"
        except Exception:
            continue
    for mod in ("PyQt6.QtWebEngineWidgets", "PySide6.QtWebEngineWidgets", "PyQt5.QtWebEngineWidgets"):
        try:
            __import__(mod)
            return "qt"
        except Exception:
            continue
    return None


def run_pywebview(url: str, gui: str) -> bool:
    try:
        import webview
    except Exception:
        return False
    # Na Linuksie/Qt wyłącz sandbox Chromium (zwykle wymagane poza paczką systemową)
    os.environ.setdefault("QTWEBENGINE_CHROMIUM_FLAGS", "--no-sandbox")
    try:
        webview.create_window(WINDOW_TITLE, url, width=1240, height=860, min_size=(360, 560))
        webview.start(gui=None if gui in ("edgechromium", "cocoa") else gui)
        return True
    except Exception as exc:  # pragma: no cover - zależne od środowiska graficznego
        print(f"[Cyber Quest] Okno natywne nie wystartowało ({exc}); próbuję trybu aplikacji przeglądarki.")
        return False


# --------------------------------------------------------- chromium --app ----
def find_chromium() -> str | None:
    names = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable",
             "brave", "brave-browser", "microsoft-edge", "microsoft-edge-stable",
             "vivaldi", "vivaldi-stable", "opera", "thorium-browser"]
    for n in names:
        p = shutil.which(n)
        if p:
            return p
    if os.name == "nt":
        pf = [os.environ.get("PROGRAMFILES", r"C:\Program Files"),
              os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)"),
              os.environ.get("LOCALAPPDATA", "")]
        rel = [r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe",
               r"BraveSoftware\Brave-Browser\Application\brave.exe", r"Chromium\Application\chrome.exe"]
        for base in pf:
            for r in rel:
                cand = Path(base) / r
                if base and cand.exists():
                    return str(cand)
    if sys.platform == "darwin":
        for c in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                  "/Applications/Chromium.app/Contents/MacOS/Chromium",
                  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
                  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]:
            if Path(c).exists():
                return c
    return None


def run_chromium_app(url: str, profile_dir: Path) -> bool:
    binary = find_chromium()
    if not binary:
        return False
    profile_dir.mkdir(parents=True, exist_ok=True)
    args = [binary, f"--app={url}", f"--user-data-dir={profile_dir}", "--no-first-run",
            "--no-default-browser-check", f"--window-size=1240,860", "--class=CyberQuest"]
    try:
        proc = subprocess.Popen(args)
    except Exception as exc:  # pragma: no cover
        print(f"[Cyber Quest] Nie udało się otworzyć okna aplikacji ({exc}).")
        return False
    print(f"[Cyber Quest] Okno aplikacji otwarte ({Path(binary).name}). Zamknięcie okna kończy aplikację.")
    try:
        proc.wait()
    except KeyboardInterrupt:
        proc.terminate()
    return True


# ----------------------------------------------------------------- main ----
def run_app_window(app, port: int, mode: str, data_dir: Path) -> None:
    """mode: 'auto' | 'native' | 'app' | 'browser'. Startuje serwer i otwiera okno."""
    import webbrowser

    thread = serve_in_thread(app, port)
    url = f"http://127.0.0.1:{port}/"
    if not wait_ready(port, thread=thread):
        detail = SERVER_ERROR[0] if SERVER_ERROR else "serwer nie odpowiedział w ciągu 30 s"
        raise RuntimeError(f"Lokalny serwer Cyber Quest nie wystartował (port {port}).\n\n{detail}")

    # Windows: najpierw okno aplikacji Edge/Chrome (Edge jest w każdym Windows 10/11 i nie wymaga
    # dodatkowych bibliotek .NET), dopiero potem pywebview — tak start jest najpewniejszy.
    if mode == "auto" and os.name == "nt":
        if run_chromium_app(url, data_dir / "browser-profile"):
            return

    if mode in ("auto", "native"):
        gui = pywebview_gui()
        if gui and run_pywebview(url, gui):
            return
        if mode == "native":
            print("[Cyber Quest] Brak backendu okna natywnego (zainstaluj zależności desktop) — otwieram okno aplikacji.")

    if mode in ("auto", "native", "app"):
        if run_chromium_app(url, data_dir / "browser-profile"):
            return
        if mode == "app":
            print("[Cyber Quest] Nie znaleziono przeglądarki Chromium do trybu aplikacji — otwieram zwykłą kartę.")

    # ostateczność: zwykła przeglądarka (serwer zostaje w tle; trzymaj proces żywy)
    print(f"[Cyber Quest] Otwieram w przeglądarce: {url}  (Ctrl+C kończy)")
    webbrowser.open(url)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
