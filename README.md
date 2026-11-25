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

## Plan i koszty

90 tygodni w 7 etapach: 0 przygotowanie · 1 fundamenty (1–8) · 2 aplikacje webowe (9–24) ·
3 infrastruktura i AD (25–52) · 4 certyfikat PT1 (53–64) · 5 **LLM i AI pentesting** (65–76) ·
6 raport, portfolio i praca (77–90).

Zasada: bez dużych jednorazowych wydatków. Wszystkie źródła są darmowe plus **jeden miesięczny abonament**:
TryHackMe Premium włączany w tygodniu 24 i anulowany w tygodniu 64 (oba kroki są w planie). Na egzamin PT1
odkładasz co miesiąc stałym zleceniem (krok w tygodniu 0).
Płatne materiały mają w aplikacji znaczek 💰. Starszy `plan.json` jest aktualizowany automatycznie przy starcie
(postęp zostaje, kopia ląduje w `data/backups/`).

## Dane

| Plik | Zawartość |
|---|---|
| `data/plan.json` | etapy → tygodnie → dni → kroki, materiały, sprawdziany |
| `data/progress.json` | odhaczone kroki/dni, sprawdziany, odznaki, łupy, dziennik, portfolio, pauzy |
| `data/time_log.json` | wpisy czasu i stan aktywnego timera |
| `data/settings.json` | ustawienia |

Zapis jest atomowy (plik tymczasowy + rename). Przy każdym starcie powstaje kopia w `data/backups/` (ostatnie 10).
Notatki to pliki `.md` w folderze vaulta (domyślnie `./vault`; w Ustawieniach możesz wskazać vault Obsidiana).

## Lekcje krok po kroku

Każdy dzień planu ma lekcję: **cel**, instrukcje **krok po kroku** przypisane do bloków sesji
(w „Dziś" i w timerze widzisz dokładnie, co robić w danym bloku), **źródła** (filmy na YouTube,
darmowe laby TryHackMe/HTB/PortSwigger, dokumentacja, narzędzia), oraz sekcje **Zapamiętaj**
i **Zanotuj**. Przycisk „Notatka z lekcji" tworzy w vaulcie gotowy szablon notatki.

Treść lekcji to pliki Markdown w `cyberquest/lessons/` — możesz je edytować bezpośrednio albo
w aplikacji (Plan → dzień → 📖 Lekcja). Format: `cel:`, sekcje `### Blok 1` / `### Krok 2`
(nazwa = początek nazwy kroku dnia), `### Źródła` (`- film: Tytuł | https://…`),
`### Zapamiętaj`, `### Zanotuj`. Piątkowy quiz i niedzielne portfolio generują się automatycznie.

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
