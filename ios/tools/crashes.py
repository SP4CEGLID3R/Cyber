"""Raporty awarii aplikacji z symulatora jako zwięzłe adnotacje: rodzaj błędu i górne ramki, bez danych."""
import json
from pathlib import Path

found = sorted(Path.home().glob("Library/Logs/DiagnosticReports/**/*.ips"), key=lambda p: p.stat().st_mtime)
ours = [p for p in found if p.name.startswith("CyberQuest")]
print(f"::notice title=awarie::raporty: {len(found)}, aplikacji: {len(ours)}, inne: {', '.join(sorted({p.name.split('-')[0] for p in found if p not in ours}))[:300]}")
for p in ours[-4:]:
    try:
        d = json.loads(p.read_text(errors="replace").split("\n", 1)[1])
        images = d.get("usedImages", [])
        out = [f"{p.name}: {d.get('exception', {}).get('type')} {d.get('exception', {}).get('signal')} {d.get('termination', {}).get('indicator', '')}"]
        out += [str(x)[:300] for v in d.get("asi", {}).values() for x in v][:3]
        t = d["threads"][d.get("faultingThread", 0)]
        out.append(f"wątek: {t.get('queue') or t.get('name') or '?'}")
        for f in t["frames"][:18]:
            i = f.get("imageIndex", 0)
            out.append(f"  {images[i].get('name', '?') if i < len(images) else '?'} {f.get('symbol', '?')[:160]} {f.get('sourceFile', '')}:{f.get('sourceLine', '')}")
        text = "\n".join(out)
    except Exception as e:  # raport w innym formacie: i tak chcemy wiedzieć, że jest
        text = f"{p.name}: nieczytelny ({type(e).__name__})"
    print("::error title=awaria::" + text.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
