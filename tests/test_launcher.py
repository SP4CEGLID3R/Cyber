import socket
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app  # noqa: E402
from cyberquest.desktop import desktop_entry_text, install_desktop_entry  # noqa: E402


def test_choose_port_busy_by_other_program_fails_loudly(monkeypatch):
    """Stały adres: gdy port zajmuje inny program, nie wybieramy losowego portu, tylko mówimy dlaczego."""
    import pytest
    monkeypatch.setattr(app.time, "sleep", lambda *_: None)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        s.listen(1)
        busy = s.getsockname()[1]
        with pytest.raises(app.PortBusy, match=str(busy)):
            app.choose_port(busy)


def test_choose_port_reuses_running_cyber_quest(monkeypatch):
    monkeypatch.setattr(app, "is_cyber_quest", lambda port: True)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        s.listen(1)
        busy = s.getsockname()[1]
        assert app.choose_port(busy) == (busy, True)


def test_choose_port_free():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        free = s.getsockname()[1]
    port, running = app.choose_port(free)
    assert port == free and not running


def test_desktop_entry(tmp_path, monkeypatch):
    text = desktop_entry_text(tmp_path, "/usr/bin/python3")
    assert "Name=Cyber Quest" in text and f'Exec=/usr/bin/python3 "{tmp_path / "app.py"}"' in text
    assert "python3" in desktop_entry_text(tmp_path, str(tmp_path / ".venv" / "bin" / "python"))
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path / "share"))
    p = install_desktop_entry(tmp_path)
    assert p == tmp_path / "share" / "applications" / "cyber-quest.desktop" and p.exists()


def test_crash_is_reported_not_silent(tmp_path, monkeypatch):
    """Błąd startu w .exe bez konsoli ma trafić do CyberQuest-error.log, a nie zniknąć po cichu."""
    import app as launcher
    monkeypatch.setattr(launcher, "APP_DIR", tmp_path)
    monkeypatch.setattr(launcher, "_run", lambda: (_ for _ in ()).throw(RuntimeError("boom")))
    shown = []
    monkeypatch.setattr(launcher, "_show_error", shown.append)
    import pytest
    with pytest.raises(RuntimeError):
        launcher.main()
    assert "boom" in (tmp_path / "CyberQuest-error.log").read_text(encoding="utf-8")
    assert shown and "CyberQuest-error.log" in shown[0]


def test_redirect_output_when_no_console(tmp_path, monkeypatch):
    import sys
    import app as launcher
    monkeypatch.setattr(launcher, "LOG_FILE", tmp_path / "CyberQuest.log")
    monkeypatch.setattr(sys, "stdout", None)
    monkeypatch.setattr(sys, "stderr", None)
    launcher._redirect_output()
    print("hello")
    sys.stdout.flush()
    assert "hello" in (tmp_path / "CyberQuest.log").read_text(encoding="utf-8")
