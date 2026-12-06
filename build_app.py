#!/usr/bin/env python3
"""Zbuduj Cyber Quest jako samodzielną aplikację do pobrania (pojedynczy plik).

Uruchom na docelowym systemie (tym, na którym ma działać aplikacja):
    python build_app.py            # pojedynczy plik: dist/CyberQuest (lub CyberQuest.exe)
    python build_app.py --onedir   # folder z plikiem uruchamialnym (szybszy start)

Wynik nie wymaga Pythona — użytkownik odpala plik dwuklikiem. Buduj osobno na
Linuksie i osobno na Windowsie (PyInstaller nie buduje międzyplatformowo).
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
SEP = ";" if os.name == "nt" else ":"
NAME = "CyberQuest"


def ensure(pkg_import: str, pip_name: str) -> None:
    try:
        __import__(pkg_import)
    except ImportError:
        print(f"[build] Instaluję {pip_name}…")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "-q", pip_name])


def main() -> None:
    for imp, name in [("fastapi", "fastapi"), ("uvicorn", "uvicorn"), ("PyInstaller", "pyinstaller")]:
        ensure(imp, name)
    try:
        import webview  # noqa: F401
    except ImportError:
        try:
            subprocess.run([sys.executable, "-m", "pip", "install", "-q", "pywebview"], timeout=300, check=False)
        except Exception:
            pass  # okno natywne opcjonalne; aplikacja użyje trybu --app (Chromium)

    data = [
        (APP_DIR / "static", "static"),
        (APP_DIR / "cyberquest" / "lessons", "cyberquest/lessons"),
        (APP_DIR / "cyberquest" / "reference", "cyberquest/reference"),  # słowniczek i opisy flag
    ]
    icon = APP_DIR / "static" / "icons" / ("icon-512.png")
    debug = "--debug" in sys.argv  # wersja z konsolą: widać logi i błędy
    args = [
        sys.executable, "-m", "PyInstaller", "--noconfirm", "--clean",
        "--name", NAME, "--console" if debug else "--windowed",
        "--collect-submodules", "uvicorn",
        "--hidden-import", "uvicorn.loops.auto", "--hidden-import", "uvicorn.loops.asyncio",
        "--hidden-import", "uvicorn.protocols.http.auto", "--hidden-import", "uvicorn.protocols.http.h11_impl",
        "--hidden-import", "uvicorn.protocols.websockets.auto", "--hidden-import", "uvicorn.lifespan.on",
        "--collect-submodules", "cyberquest",
    ]
    if "--onedir" in sys.argv:
        args.append("--onedir")
    else:
        args.append("--onefile")
    for src, dst in data:
        args += ["--add-data", f"{src}{SEP}{dst}"]
    # Okno natywne: pywebview potrzebuje swoich plików DLL (WebView2 na Windows) — zbierz WSZYSTKO
    for mod in ("webview", "clr_loader", "pythonnet", "proxy_tools", "bottle"):
        try:
            __import__(mod)
            args += ["--collect-all", mod]
        except ImportError:
            pass
    if os.name == "nt" and icon.exists():
        try:  # ikona .exe (PyInstaller sam skonwertuje PNG, jeśli jest Pillow)
            import PIL  # noqa: F401
            args += ["--icon", str(icon)]
        except ImportError:
            pass
    args.append(str(APP_DIR / "app.py"))

    print("[build] PyInstaller…")
    subprocess.check_call(args, cwd=str(APP_DIR))
    dist = APP_DIR / "dist"
    # ikona + gotowy skrót .desktop obok pliku wykonywalnego (Linux)
    try:
        import shutil
        if icon.exists():
            shutil.copy2(icon, dist / "icon-512.png")
        if os.name != "nt" and sys.platform != "darwin":
            sys.path.insert(0, str(APP_DIR))
            from cyberquest.desktop import desktop_entry_text
            exe = dist / NAME
            (dist / "CyberQuest.desktop").write_text(
                desktop_entry_text(dist, exec_cmd=f'"{exe}"'), encoding="utf-8")
    except Exception as e:
        print(f"[build] (pominięto ikonę/.desktop: {e})")
    out = APP_DIR / "dist" / (NAME + (".exe" if os.name == "nt" else ""))
    print("\n[build] Gotowe.")
    print(f"[build] Aplikacja: {out if out.exists() else APP_DIR / 'dist' / NAME}")
    print("[build] Skopiuj ten plik gdzie chcesz i uruchom dwuklikiem. Dane zapiszą się obok niego (folder data/, vault/).")


if __name__ == "__main__":
    main()
