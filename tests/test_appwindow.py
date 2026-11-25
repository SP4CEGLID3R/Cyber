import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app as app_module
from cyberquest import appwindow, desktop


def test_window_mode(monkeypatch):
    for flag, mode in [("--native", "native"), ("--app", "app"), ("--browser", "browser")]:
        monkeypatch.setattr(sys, "argv", ["app.py", flag])
        assert app_module.window_mode() == mode
    monkeypatch.setattr(sys, "argv", ["app.py"])
    assert app_module.window_mode() == "auto"
    monkeypatch.setattr(sys, "argv", ["app.py", "--port", "9000"])
    assert app_module.window_mode() == "auto"


def test_pywebview_gui_no_crash():
    # Zwraca nazwę backendu albo None — nie może rzucać niezależnie od środowiska.
    assert appwindow.pywebview_gui() in (None, "gtk", "qt", "edgechromium", "cocoa")


def test_find_chromium_type():
    res = appwindow.find_chromium()
    assert res is None or (isinstance(res, str) and res)


def test_desktop_entry_source(tmp_path):
    txt = desktop.desktop_entry_text(tmp_path, python="/usr/bin/python3")
    assert "Name=Cyber Quest" in txt
    assert f'Exec=/usr/bin/python3 "{tmp_path / "app.py"}"' in txt
    assert "StartupWMClass=CyberQuest" in txt


def test_desktop_entry_frozen(tmp_path):
    txt = desktop.desktop_entry_text(tmp_path, exec_cmd=f'"{tmp_path / "CyberQuest"}"')
    assert f'Exec="{tmp_path / "CyberQuest"}"' in txt


def test_wait_ready_false_on_dead_port():
    # Port, na którym nic nie słucha → szybki False (krótki timeout).
    assert appwindow.wait_ready(1, timeout=0.3) is False
