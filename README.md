# Cyber Quest

Lokalna aplikacja do śledzenia planu nauki cyberbezpieczeństwa (78 tygodni + tydzień przygotowania),
z timerem sesji, dziennikiem, notatkami Markdown (zgodnymi z Obsidianem), statystykami i grywalizacją.
Działa offline, dane trzyma w plikach JSON, które łatwo wersjonować w Git.

## Uruchomienie

Cyber Quest otwiera się jako **aplikacja z własnym oknem** (nie karta w przeglądarce). W środku działa
lokalny serwer (tylko `127.0.0.1`), a treść wyświetla natywne okno.

### A. Zbudowana aplikacja do pobrania (bez Pythona) — zalecane

Zbuduj jednorazowo na swoim systemie pojedynczy plik wykonywalny:

```bash
python build_app.py
```

Powstaje `dist/CyberQuest` (Linux/macOS) albo `dist/CyberQuest.exe` (Windows). Skopiuj go gdzie chcesz
i uruchamiaj **dwuklikiem** — nie wymaga Pythona ani instalacji. Dane (`data/`, `vault/`) zapisują się
w folderze obok pliku. Na Linuksie powstaje też gotowy `dist/CyberQuest.desktop` do menu
(albo `./dist/CyberQuest --install-desktop`). Buduj osobno na Linuksie i osobno na Windowsie.

**Windows krok po kroku:** dwuklik na `Zbuduj aplikacje.bat` → po 1–3 minutach otworzy się folder `dist`
→ dwuklik na `CyberQuest.exe` (pierwszy start trwa ~10 s, bo plik się rozpakowuje). Jeśli pojawi się
SmartScreen: „Więcej informacji” → „Uruchom mimo to”. Skrót na pulpit: prawy przycisk na `CyberQuest.exe`
→ „Wyślij do” → „Pulpit (utwórz skrót)”. Gdyby aplikacja nie wystartowała, pokaże okienko z błędem,
a obok pliku powstaną `CyberQuest-error.log` i `CyberQuest.log`. Wersja diagnostyczna z konsolą:
`python build_app.py --debug`.

### B. Uruchomienie z kodu (wymaga Pythona 3.9+)

```bash
python app.py
```

Przy pierwszym starcie aplikacja sama tworzy `.venv` i instaluje zależności (FastAPI, uvicorn oraz
pywebview do okna natywnego — best-effort), a potem otwiera okno aplikacji.

### Jak wyświetlane jest okno

1. **Okno natywne (pywebview):** Windows → wbudowany WebView2 (działa bez dodatków); Linux → Qt lub GTK,
   jeśli są w systemie (`sudo pacman -S python-pyqt6 qt6-webengine` **lub** `webkit2gtk python-gobject`;
   bez pacmana: `pip install -r requirements-desktop.txt` — duże).
2. **Okno aplikacji w Chromium** (`--app`, bez paska adresu i kart) — gdy brak backendu natywnego,
   a jest zainstalowana przeglądarka Chromium/Chrome/Edge/Brave. Wygląda jak osobna aplikacja.
3. **Zwykła karta przeglądarki** — ostateczność.

Opcje: `--native` (wymuś okno natywne), `--app` (wymuś okno Chromium), `--browser` (zwykła karta),
`--no-browser` (sam serwer), `--port 9000`, `--install-desktop`.

- **Menu KDE/GNOME:** `python app.py --install-desktop` (albo Ustawienia → „Dodaj do menu KDE”).
- **Windows:** dwuklik na `Cyber Quest.bat` (z kodu) albo na `CyberQuest.exe` (zbudowana aplikacja).
- **PWA:** aplikację webową można też zainstalować z paska adresu w Chrome/Chromium/Edge.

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

**Tryb lekcji (skupienie):** „📖 Otwórz lekcję” na ekranie Dziś (albo klawisz `l`, albo Plan → dzień → 📖 Otwórz)
pokazuje tylko lekcję — bez menu, paska postępu gry i ozdobników. Obok jest notatnik: piszesz w trakcie
lekcji, a tekst zapisuje się sam (co ~1 s) do pliku `vault/10-Pojecia/T… — tytuł.md`, powiązanego z dniem
(widać go też w Obsidianie i w zakładce Notatki). „＋ Pytania z lekcji” wstawia punkty z sekcji Zanotuj jako
nagłówki. Timer jest w górnym pasku (spacja = pauza). `n` przenosi do notatnika, `Esc` wychodzi.

Każdy dzień planu ma lekcję: **cel**, instrukcje **krok po kroku** przypisane do bloków sesji
(w „Dziś" i w timerze widzisz dokładnie, co robić w danym bloku), **źródła** (filmy na YouTube,
darmowe laby TryHackMe/HTB/PortSwigger, dokumentacja, narzędzia), oraz sekcje **Zapamiętaj**
i **Zanotuj**. Przycisk „Notatka z lekcji" tworzy w vaulcie gotowy szablon notatki.

Treść lekcji to pliki Markdown w `cyberquest/lessons/` — możesz je edytować bezpośrednio albo
w aplikacji (Plan → dzień → 📖 Lekcja). Format: `cel:`, sekcje `### Blok 1` / `### Krok 2`
(nazwa = początek nazwy kroku dnia), `### Źródła` (`- film: Tytuł | https://…`),
`### Zapamiętaj`, `### Zanotuj`. Piątkowy quiz i niedzielne portfolio generują się automatycznie.

## Skróty klawiszowe

`spacja` start/pauza timera · `d` Dziś · `l` lekcja (tryb skupienia) · `n` nowa notatka / notatnik w lekcji · `Esc` wyjście z lekcji · `t` timer · `p` plan · `j` dziennik · `q` quiz · `?` pomoc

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
