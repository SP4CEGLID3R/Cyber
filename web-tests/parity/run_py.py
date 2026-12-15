"""Uruchamia scenariusz żądań na serwerze Pythona (TestClient) i wypisuje odpowiedzi jako JSON.
Użycie: python3 run_py.py scenario.json data_dir_źródłowy > out.json"""
import json
import random
import shutil
import sys
import tempfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from fastapi.testclient import TestClient  # noqa: E402

from cyberquest.server import create_app  # noqa: E402


class SeqRandom(random.Random):
    def __init__(self, seq):
        super().__init__(0)
        self.seq, self.i = seq, 0

    def random(self):
        v = self.seq[self.i % len(self.seq)]
        self.i += 1
        return v


def get_path(obj, path):
    for k in path.split("."):
        obj = obj[int(k)] if isinstance(obj, list) else obj[k]
    return obj


def main():
    scen = json.load(open(sys.argv[1]))
    src = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "-" else None
    tmp = Path(tempfile.mkdtemp())
    (tmp / "data").mkdir()
    if src:
        for n in ("plan.json", "progress.json", "time_log.json", "settings.json"):
            if (Path(src) / n).exists():
                shutil.copy(Path(src) / n, tmp / "data" / n)
    clock = {"now": datetime.fromisoformat(scen["clock"])}
    app = create_app(base_dir=tmp, data_dir=tmp / "data", rng=SeqRandom(scen["rng"]), clock=lambda: clock["now"])
    c = TestClient(app, base_url="http://127.0.0.1:8765")
    saved, out = {}, []
    for st in scen["steps"]:
        if "clock" in st:
            clock["now"] = datetime.fromisoformat(st["clock"])
            continue
        if "note" in st:  # zapis pliku notatki „z zewnątrz” (jak edycja w Obsidianie)
            p = tmp / "vault" / st["note"]
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(st["content"], encoding="utf-8")
            continue
        m, url, body = st["req"]
        for k, v in saved.items():
            url = url.replace("{" + k + "}", str(v))
            if body is not None:
                body = json.loads(json.dumps(body).replace("{" + k + "}", str(v)))
        r = c.request(m, url, json=body) if body is not None else c.request(m, url)
        ct = r.headers.get("content-type", "")
        data = r.json() if "json" in ct else r.text
        if r.status_code >= 400:
            d = data.get("detail") if isinstance(data, dict) else data
            data = {"__status": r.status_code, "detail": d if isinstance(d, str) else "validation"}
        for k, path in (st.get("save") or {}).items():
            try:
                saved[k] = get_path(data, path)
            except Exception:
                saved[k] = None
        out.append(data)
    shutil.rmtree(tmp)
    json.dump(out, sys.stdout, ensure_ascii=False)


main()
