from pathlib import Path
import json

from tools.build_web import build


def test_build_web(tmp_path):
    out = tmp_path / "web"
    build(out)
    html = (out / "index.html").read_text(encoding="utf-8")
    assert "/static/web/boot.js" in html and "/static/js/app.js" not in html
    assert "<script>" not in html and "/static/web/theme.js" in html  # CSP: bez skryptów w treści strony
    import json as _json
    conf = _json.loads((Path(__file__).resolve().parent.parent / "firebase.json").read_text())
    csp = next(h["value"] for h in conf["hosting"]["headers"][0]["headers"] if h["key"] == "Content-Security-Policy")
    assert "script-src 'self' https://apis.google.com;" in csp and "'unsafe-eval'" not in csp and "frame-ancestors 'none'" in csp
    lessons = json.loads((out / "data" / "lessons.json").read_text(encoding="utf-8"))
    assert "53|pon" in lessons["days"] and "0" in lessons["weeks"]
    plan = json.loads((out / "data" / "plan-default.json").read_text(encoding="utf-8"))
    assert plan["version"] >= 4 and len(plan["stages"]) >= 5
    ref = json.loads((out / "data" / "reference.json").read_text(encoding="utf-8"))
    assert ref["glossary"]
    for js in (out / "static" / "vendor" / "firebase").glob("*.js"):
        assert "gstatic.com/firebasejs" not in js.read_text(encoding="utf-8")
    sw = (out / "sw.js").read_text(encoding="utf-8")
    assert "/data/lessons.json" in sw and "/static/web/boot.js" in sw
    # konfiguracja bez Analytics
    assert "measurementId" not in (out / "static" / "web" / "firebase-config.js").read_text(encoding="utf-8")
