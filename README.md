# Cyber Quest

Lokalna aplikacja do śledzenia planu nauki cyberbezpieczeństwa (78 tygodni + tydzień przygotowania),
z timerem sesji, dziennikiem, notatkami Markdown (zgodnymi z Obsidianem), statystykami i grywalizacją.
Działa offline, dane trzyma w plikach JSON, które łatwo wersjonować w Git.

## Uruchomienie

Wymagany Python 3.9+ (na CachyOS jest domyślnie). Git jest potrzebny tylko do przycisku „Commit”.

```bash
python app.py
```

Przy pierwszym starcie aplikacja sama tworzy `.venv` i instaluje zależności (FastAPI, uvicorn), potem
uruchamia serwer na `http://127.0.0.1:8765` (albo na najbliższym wolnym porcie) i otwiera przeglądarkę.
Jeśli Cyber Quest już działa, komenda po prostu otworzy przeglądarkę.

Opcje: `--no-browser`, `--port 9000`, `--install-desktop`.

- **Menu KDE:** `python app.py --install-desktop` (albo Ustawienia → „Dodaj do menu KDE”).
  Serwer uruchomiony z menu zatrzymasz w Ustawieniach przyciskiem „Zamknij serwer”.
- **Windows:** dwuklik na `Cyber Quest.bat` albo `py app.py`.
- **PWA:** w Chrome/Chromium/Edge kliknij ikonę instalacji w pasku adresu (albo Ustawienia → „Zainstaluj jako aplikację”).

## Dane

| Plik | Zawartość |
|---|---|
| `data/plan.json` | etapy → tygodnie → dni → kroki, materiały, sprawdziany |
| `data/progress.json` | odhaczone kroki/dni, sprawdziany, odznaki, łupy, dziennik, portfolio, pauzy |
| `data/time_log.json` | wpisy czasu i stan aktywnego timera |
| `data/settings.json` | ustawienia |

Zapis jest atomowy (plik tymczasowy + rename). Przy każdym starcie powstaje kopia w `data/backups/` (ostatnie 10).
Notatki to pliki `.md` w folderze vaulta (domyślnie `./vault`; w Ustawieniach możesz wskazać vault Obsidiana).

## Skróty klawiszowe

`spacja` start/pauza timera · `d` Dziś · `n` nowa notatka · `t` timer · `p` plan · `j` dziennik · `q` quiz · `?` pomoc

## Import planu z Markdown

```markdown
## Tydzień 5: nmap i Bash
### Pon
- [ ] Rozgrzewka (5 min)
- [ ] Pokój THM Nmap (25 min) [https://tryhackme.com/room/furthernmap]
  notatka: opcjonalny opis kroku
- [ ] Skrypt w Bashu (20 min) {blok}
### Wt
- [ ] …
```

Dni z importu zastępują kroki tych samych dni tygodnia. Można też importować JSON (tydzień albo cały plan)
i eksportować cały plan do Markdown/JSON.

## Testy

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest
```
