"""Paczka do publikacji wersji web: buduje web/ i pakuje ją z konfiguracją Firebase do dist/cyber-quest-deploy.zip.

Publikacja bez instalowania czegokolwiek: Google Cloud Shell (przeglądarka) → Upload → komendy z PUBLIKACJA.txt.
"""
from __future__ import annotations

import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_web  # noqa: E402

PROJECT = "cyber-quest-16e72"
CLI = "firebase-tools@15.40.0"

GUIDE = f"""Cyber Quest — publikacja wersji web
====================================

W Google Cloud Shell (https://shell.cloud.google.com, zalogowany na to samo konto Google co Firebase):

1. Menu ⋮ → Upload → wybierz cyber-quest-deploy.zip
2. Wklej i uruchom:

   rm -rf cq && unzip -q cyber-quest-deploy.zip -d cq && cd cq
   npx -y {CLI} deploy --only firestore:rules,hosting --project {PROJECT}

   Jeśli pojawi się „Failed to authenticate” / „firebase login”:
   npx -y {CLI} login --no-localhost
   (otwórz link, zaloguj się, skopiuj kod z powrotem do Cloud Shell) i powtórz deploy.

3. Adres aplikacji: https://{PROJECT}.web.app

Co robi deploy: wgrywa reguły bazy (firestore.rules — dane tylko dla zalogowanego konta z listy allow)
oraz pliki strony (folder web/). Żadne Twoje dane ani notatki nie są w tej paczce.
"""


def main() -> None:
    build_web.build(ROOT / "web")
    out = ROOT / "dist" / "cyber-quest-deploy.zip"
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("PUBLIKACJA.txt", GUIDE)
        for name in ("firebase.json", ".firebaserc", "firestore.rules"):
            z.write(ROOT / name, name)
        for p in sorted((ROOT / "web").rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(ROOT).as_posix())
    names = zipfile.ZipFile(out).namelist()
    bad = [n for n in names if n.startswith(("data/", "vault/")) or n.endswith((".env", ".pem", ".key"))]
    if bad:
        raise SystemExit(f"W paczce są pliki, których nie powinno być: {bad}")
    print(f"{out} ({out.stat().st_size // 1024} KB, {len(names)} plików)")


if __name__ == "__main__":
    main()
