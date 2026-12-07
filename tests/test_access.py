"""Dostęp do serwera: strażnik Host/Origin, autostart i Tailscale (bez uruchamiania prawdziwych programów)."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from cyberquest import autostart, netaccess


# ------------------------------------------------------------ strażnik ----
@pytest.mark.parametrize("host,ok", [
    ("127.0.0.1:8765", True), ("localhost:8765", True), ("[::1]:8765", True), ("testserver", True),
    ("moj-pc.tail1234.ts.net", True), ("MOJ-PC.tail1234.TS.NET", True),
    ("evil.example.com", False), ("127.0.0.1.evil.com:8765", False), ("ts.net.evil.com", False), ("", False),
])
def test_host_allowed(host, ok):
    assert netaccess.host_allowed(host) is ok


def test_extra_hosts_from_settings():
    assert not netaccess.host_allowed("cq.lan:8765")
    assert netaccess.host_allowed("cq.lan:8765", ["cq.lan"])


@pytest.mark.parametrize("method,headers,blocked", [
    ("GET", {"host": "evil.example.com"}, True),                                   # DNS rebinding
    ("GET", {"host": "127.0.0.1:8765", "origin": "https://evil.example.com"}, False),  # odczyt — przeglądarka i tak nie pokaże odpowiedzi
    ("POST", {"host": "127.0.0.1:8765", "origin": "https://evil.example.com"}, True),
    ("PUT", {"host": "127.0.0.1:8765", "origin": "null"}, True),
    ("DELETE", {"host": "127.0.0.1:8765", "sec-fetch-site": "cross-site"}, True),
    ("POST", {"host": "127.0.0.1:8765", "origin": "http://127.0.0.1:8765"}, False),
    ("POST", {"host": "moj-pc.tail1234.ts.net", "origin": "https://moj-pc.tail1234.ts.net",
              "sec-fetch-site": "same-origin"}, False),
    ("POST", {"host": "127.0.0.1:8765"}, False),                                    # curl / testy
])
def test_check_request(method, headers, blocked):
    assert (netaccess.check_request(method, headers) is not None) is blocked


def test_only_own_tailscale_name(monkeypatch):
    monkeypatch.setattr(netaccess, "_own", {"names": {"pc.tail1.ts.net"}, "checked": 1e12})
    assert netaccess.host_allowed("pc.tail1.ts.net", ts_ok=netaccess.own_ts_name)
    assert not netaccess.host_allowed("atak.tail666.ts.net", ts_ok=netaccess.own_ts_name)


def test_own_ts_name_asks_tailscale_rarely(monkeypatch):
    calls = []
    monkeypatch.setattr(netaccess, "_own", {"names": set(), "checked": 0.0})
    monkeypatch.setattr(netaccess, "tailscale_bin", lambda: "/usr/bin/tailscale")
    monkeypatch.setattr(netaccess, "_run", lambda args, timeout=20: calls.append(1) or subprocess.CompletedProcess(
        args, 0, json.dumps({"BackendState": "Running", "Self": {"DNSName": "pc.tail1.ts.net."}}), ""))
    assert netaccess.own_ts_name("PC.tail1.ts.net") and not netaccess.own_ts_name("inny.tail1.ts.net")
    assert len(calls) == 1  # druga nieznana nazwa w ciągu 15 s nie odpala tailscale ponownie


def test_middleware_blocks_foreign_host_and_origin(client, monkeypatch):
    monkeypatch.setattr(netaccess, "_own", {"names": {"pc.tail1.ts.net"}, "checked": 1e12})
    assert client.get("/api/ping", headers={"Host": "evil.example.com"}).status_code == 403
    assert client.get("/api/ping", headers={"Host": "pc.tail1.ts.net"}).status_code == 200
    assert client.get("/api/ping", headers={"Host": "obcy.tail9.ts.net"}).status_code == 403
    r = client.post("/api/timer/pause", headers={"Origin": "https://evil.example.com"})
    assert r.status_code == 403 and "obcej" in r.json()["detail"]
    assert client.post("/api/timer/pause", headers={"Origin": "http://testserver"}).status_code != 403


def test_access_endpoint(client, monkeypatch):
    monkeypatch.setattr(netaccess, "tailscale_bin", lambda: None)
    a = client.get("/api/system/access").json()
    assert a["local_url"].startswith("http://127.0.0.1:") and a["remote"]["tailscale"] is False
    assert "zainstalowany" in a["remote"]["detail"]
    assert client.post("/api/system/remote", json={"on": True}).status_code == 400


# ------------------------------------------------------------ Tailscale ----
def test_parse_tailscale_status():
    st = netaccess.parse_status(json.dumps({"BackendState": "Running",
                                            "Self": {"DNSName": "moj-pc.tail1234.ts.net."}}))
    assert st == {"running": True, "dns_name": "moj-pc.tail1234.ts.net", "https_ready": True}
    assert netaccess.parse_status(json.dumps({"BackendState": "Stopped"}))["running"] is False


def test_serve_proxies():
    data = {"TCP": {"443": {"HTTPS": True}},
            "Web": {"moj-pc.tail1234.ts.net:443": {"Handlers": {"/": {"Proxy": "http://127.0.0.1:8765"}}}}}
    assert netaccess.serve_proxies(json.dumps(data)) == ["http://127.0.0.1:8765"]
    assert netaccess.serve_proxies("") == [] and netaccess.serve_proxies("nie json") == []


def test_remote_status_with_fake_tailscale(monkeypatch):
    calls = []

    def fake_run(args, timeout=20):
        calls.append(args[1:])
        if args[1:] == ["status", "--json"]:
            out = json.dumps({"BackendState": "Running", "Self": {"DNSName": "pc.tail9.ts.net."}})
        else:
            out = json.dumps({"Web": {"pc.tail9.ts.net:443": {"Handlers": {"/": {"Proxy": "http://127.0.0.1:8765"}}}}})
        return subprocess.CompletedProcess(args, 0, out, "")

    monkeypatch.setattr(netaccess, "tailscale_bin", lambda: "/usr/bin/tailscale")
    monkeypatch.setattr(netaccess, "_run", fake_run)
    st = netaccess.remote_status(8765)
    assert st["serving"] and st["url"] == "https://pc.tail9.ts.net/"
    assert netaccess.remote_status(9000)["serving"] is False


def test_enable_remote_explains_operator(monkeypatch):
    monkeypatch.setattr(netaccess, "tailscale_bin", lambda: "/usr/bin/tailscale")
    monkeypatch.setattr(netaccess, "_run", lambda args, timeout=20: subprocess.CompletedProcess(
        args, 1, "", "Access denied: serve config denied"))
    with pytest.raises(RuntimeError, match="--operator"):
        netaccess.enable_remote(8765)


# ------------------------------------------------------------ autostart ----
def test_server_command_source(tmp_path):
    cmd = autostart.server_command(tmp_path)
    assert cmd[-2:] == [str(tmp_path.resolve() / "app.py"), "--no-browser"]


def test_unit_and_xdg_text(tmp_path):
    cmd = ["/usr/bin/python3", str(tmp_path / "my dir" / "app.py"), "--no-browser"]
    unit = autostart.unit_text(tmp_path, cmd)
    assert f'ExecStart=/usr/bin/python3 "{tmp_path / "my dir" / "app.py"}" --no-browser' in unit
    assert "Restart=on-failure" in unit and "WantedBy=default.target" in unit
    assert "127.0.0.1" in unit
    xdg = autostart.xdg_autostart_text(tmp_path, cmd)
    assert "Exec=/usr/bin/python3" in xdg and "NoDisplay=true" in xdg


def test_windows_shortcut_script_quotes_paths():
    s = autostart.win_shortcut_script(Path(r"C:\Users\O'Neil\Startup\Cyber Quest (serwer).lnk"),
                                      [r"C:\Python\pythonw.exe", r"C:\Nauka\cyber quest\app.py", "--no-browser"],
                                      Path(r"C:\Nauka\cyber quest"))
    assert "O''Neil" in s  # apostrof w ścieżce nie łamie skryptu PowerShell
    assert '"C:\\Nauka\\cyber quest\\app.py" --no-browser' in s and "WindowStyle=7" in s


@pytest.mark.skipif(sys.platform != "linux", reason="ścieżki XDG")
def test_xdg_install_and_remove(tmp_path, monkeypatch):
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "cfg"))
    monkeypatch.setattr(autostart, "_systemd_user_ok", lambda: False)
    st = autostart.install(tmp_path, start_now=False)
    assert st["installed"] and st["method"] == "autostart (XDG)"
    assert autostart.xdg_autostart_path().exists()
    assert autostart.remove(tmp_path)["installed"] is False


def test_contrast_tokens():
    """Wszystkie pary kolorów z base.css spełniają WCAG (tekst 4,5:1, elementy UI 3:1)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("contrast", Path(__file__).resolve().parent.parent / "tools" / "contrast.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    css = (Path(__file__).resolve().parent.parent / "static" / "css" / "base.css").read_text(encoding="utf-8")
    for light in (False, True):  # motyw ciemny i jasny
        t = mod.tokens(css, light)
        bad = [(d, round(mod.ratio(f, b), 2)) for d, f, b, need in mod.checks(t, light) if mod.ratio(f, b) < need]
        assert not bad, (light, bad)


def test_theme_setting(tmp_path):
    """Motyw: domyślnie ciemny, PUT przyjmuje dark/light/system, inne wartości ignoruje."""
    from cyberquest import logic
    assert logic.ensure_settings({})["theme"] == "dark"
    assert logic.ensure_settings({"theme": "neon"})["theme"] == "dark"
    assert logic.ensure_settings({"theme": "light"})["theme"] == "light"
