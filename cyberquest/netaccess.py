"""Kto może rozmawiać z lokalnym serwerem i jak udostępnić go telefonowi przez Tailscale.

Serwer słucha tylko na 127.0.0.1. Dodatkowo:
- nagłówek Host musi być adresem lokalnym albo adresem Tailscale TEGO komputera (*.ts.net) — chroni przed
  „DNS rebinding”, czyli obcą stroną podszywającą się pod lokalny adres,
- zapytania zmieniające dane (POST/PUT/DELETE) z obcej strony (Origin spoza listy) są odrzucane,
  więc żadna otwarta w przeglądarce strona nie zapisze notatek ani nie zrobi commita.
Telefon łączy się przez `tailscale serve`: Tailscale przyjmuje HTTPS na adresie *.ts.net
(widocznym tylko w Twojej sieci Tailscale) i przekazuje ruch do 127.0.0.1:PORT.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1", "[::1]", "testserver"}
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def _hostname(host: str) -> str:
    host = (host or "").strip().lower()
    if host.startswith("["):  # [::1]:8765
        return host.split("]")[0] + "]"
    return host.rsplit(":", 1)[0] if host.count(":") == 1 else host


def host_allowed(host: str, extra: list[str] | tuple[str, ...] = (), ts_ok=None) -> bool:
    """`ts_ok(name)` decyduje o nazwach *.ts.net (domyślnie: każda); serwer podaje own_ts_name."""
    name = _hostname(host)
    if not name:
        return False
    if name in LOCAL_HOSTS:
        return True
    if name.endswith(".ts.net"):
        return ts_ok(name) if ts_ok else True
    return name in {e.strip().lower() for e in extra if e}


def origin_allowed(origin: str | None, extra: list[str] | tuple[str, ...] = (), ts_ok=None) -> bool:
    if not origin:  # brak nagłówka: nie z przeglądarki (curl, testy) albo zwykłe zapytanie tej samej strony
        return True
    if origin == "null":
        return False
    parts = urlsplit(origin)
    if parts.scheme not in ("http", "https"):
        return False
    return host_allowed(parts.netloc, extra, ts_ok)


def check_request(method: str, headers: dict, extra: list[str] | tuple[str, ...] = (), ts_ok=None) -> str | None:
    """Zwraca powód odrzucenia albo None, gdy zapytanie jest w porządku. `headers` z kluczami małymi literami."""
    if not host_allowed(headers.get("host", ""), extra, ts_ok):
        return "Nieznany adres serwera (Host) — dostęp zablokowany."
    if method.upper() not in SAFE_METHODS:
        if headers.get("sec-fetch-site") == "cross-site":
            return "Zapytanie z obcej strony — zablokowane."
        if not origin_allowed(headers.get("origin"), extra, ts_ok):
            return "Zapytanie z obcej strony — zablokowane."
    return None


# --------------------------------------------------------------- Tailscale ----
def tailscale_bin() -> str | None:
    p = shutil.which("tailscale")
    if p:
        return p
    for cand in (r"C:\Program Files\Tailscale\tailscale.exe", r"C:\Program Files (x86)\Tailscale\tailscale.exe",
                 "/Applications/Tailscale.app/Contents/MacOS/Tailscale"):
        if Path(cand).exists():
            return cand
    return None


def _run(args: list[str], timeout: int = 20) -> subprocess.CompletedProcess:
    kw = {}
    if os.name == "nt":
        kw["creationflags"] = 0x08000000  # CREATE_NO_WINDOW
    return subprocess.run(args, capture_output=True, text=True, timeout=timeout, **kw)


def parse_status(status_json: str) -> dict:
    data = json.loads(status_json or "{}")
    self_ = data.get("Self") or {}
    dns = (self_.get("DNSName") or "").rstrip(".")
    return {"running": data.get("BackendState") == "Running", "dns_name": dns,
            "https_ready": bool(data.get("CertDomains")) or dns.endswith(".ts.net")}


def serve_proxies(serve_json: str) -> list[str]:
    """Adresy, do których `tailscale serve` przekazuje ruch (z `tailscale serve status --json`)."""
    try:
        data = json.loads(serve_json or "{}") or {}
    except json.JSONDecodeError:
        return []
    out = []
    for site in (data.get("Web") or {}).values():
        for handler in (site.get("Handlers") or {}).values():
            if handler.get("Proxy"):
                out.append(handler["Proxy"])
    return out


_own = {"names": set(), "checked": 0.0}
_own_lock = threading.Lock()


def _remember(dns_name: str) -> None:
    with _own_lock:
        if dns_name:
            _own["names"].add(dns_name.lower())
        _own["checked"] = time.monotonic()


def own_ts_name(name: str) -> bool:
    """Czy `name` to adres Tailscale tego komputera. Nieznana nazwa → najwyżej raz na 15 s pytamy tailscale."""
    name = name.lower()
    if name in _own["names"]:
        return True
    if time.monotonic() - _own["checked"] < 15:
        return False
    tb = tailscale_bin()
    if tb:
        try:
            st = _run([tb, "status", "--json"], timeout=5)
            _remember(parse_status(st.stdout).get("dns_name", "") if st.stdout.strip().startswith("{") else "")
        except Exception:  # noqa: BLE001
            _remember("")
    else:
        _remember("")
    return name in _own["names"]


def remote_status(port: int) -> dict:
    """Stan dostępu z telefonu: czy jest Tailscale, adres *.ts.net, czy serve wskazuje na ten port."""
    tb = tailscale_bin()
    out = {"tailscale": bool(tb), "running": False, "dns_name": "", "serving": False, "url": "", "detail": ""}
    if not tb:
        out["detail"] = "Tailscale nie jest zainstalowany na tym komputerze."
        return out
    try:
        st = _run([tb, "status", "--json"])
        info = parse_status(st.stdout) if st.stdout.strip().startswith("{") else {}
        out.update({k: info.get(k, out.get(k)) for k in ("running", "dns_name")})
        _remember(out["dns_name"])
        if not out["running"]:
            out["detail"] = "Tailscale jest zainstalowany, ale nie jest połączony — zaloguj się w aplikacji Tailscale."
            return out
        sv = _run([tb, "serve", "status", "--json"])
        proxies = serve_proxies(sv.stdout)
        out["serving"] = any(p.rstrip("/").endswith(f":{port}") for p in proxies)
        if out["dns_name"]:
            out["url"] = f"https://{out['dns_name']}/"
    except Exception as e:  # noqa: BLE001
        out["detail"] = f"Nie udało się odczytać stanu Tailscale: {e}"
    return out


def enable_remote(port: int) -> dict:
    tb = tailscale_bin()
    if not tb:
        raise RuntimeError("Najpierw zainstaluj Tailscale na tym komputerze (tailscale.com/download).")
    r = _run([tb, "serve", "--bg", f"http://127.0.0.1:{port}"], timeout=60)
    if r.returncode != 0:
        msg = (r.stderr or r.stdout).strip()
        hint = ""
        if "operator" in msg or "Access denied" in msg or "permission" in msg.lower():
            hint = "\n\nNa Linuksie wykonaj raz: sudo tailscale set --operator=$USER"
        if "HTTPS" in msg or "https" in msg:
            hint += "\n\nWłącz certyfikaty HTTPS w panelu Tailscale: DNS → HTTPS Certificates → Enable."
        raise RuntimeError(f"tailscale serve: {msg}{hint}")
    return remote_status(port)


def disable_remote(port: int) -> dict:
    tb = tailscale_bin()
    if not tb:
        return remote_status(port)
    r = _run([tb, "serve", "--https=443", "off"], timeout=30)
    if r.returncode != 0:
        raise RuntimeError(f"tailscale serve off: {(r.stderr or r.stdout).strip()}")
    return remote_status(port)
