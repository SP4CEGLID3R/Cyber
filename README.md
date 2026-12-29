# Cyber Quest

Lokalna aplikacja do śledzenia planu nauki cyberbezpieczeństwa (90 tygodni + tydzień przygotowania),
z timerem sesji, dziennikiem, notatkami Markdown (zgodnymi z Obsidianem), statystykami i grywalizacją.
Działa offline, dane trzyma w plikach JSON, które łatwo wersjonować w Git.

## Uruchomienie

Cyber Quest to lokalny serwer (tylko `127.0.0.1`) pod **stałym adresem `http://127.0.0.1:8765/`**.
Otwierasz go w zwykłej przeglądarce (np. Brave) — zakładka i zainstalowana PWA działają też po restarcie
komputera, jeśli włączysz autostart serwera (patrz „Link i telefon” niżej).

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

Domyślnie: **karta w przeglądarce** pod stałym adresem. Gdy serwer już działa (np. z autostartu), kolejne
uruchomienie tylko otwiera ten adres. Gdy port 8765 zajmuje inny program, aplikacja nie wybiera losowego
portu (zepsułoby to zakładkę), tylko pokazuje komunikat — zmień wtedy port w Ustawieniach albo `--port N`.

Osobne okno (opcjonalnie, `--window` wybiera najlepsze dostępne):

1. **Okno natywne (pywebview):** Windows → wbudowany WebView2 (działa bez dodatków); Linux → Qt lub GTK,
   jeśli są w systemie (`sudo pacman -S python-pyqt6 qt6-webengine` **lub** `webkit2gtk python-gobject`;
   bez pacmana: `pip install -r requirements-desktop.txt` — duże).
2. **Okno aplikacji w Chromium** (`--app`, bez paska adresu i kart) — gdy brak backendu natywnego,
   a jest zainstalowana przeglądarka Chromium/Chrome/Edge/Brave. Wygląda jak osobna aplikacja.
3. **Zwykła karta przeglądarki** — gdy nie ma żadnego z powyższych.

Opcje: `--browser` (domyślnie), `--window` (najlepsze okno), `--native`, `--app`, `--no-browser` (sam serwer),
`--port 9000`, `--install-autostart`, `--remove-autostart`, `--install-desktop`.

- **Menu KDE/GNOME:** `python app.py --install-desktop` (albo Ustawienia → „Dodaj do menu KDE”).
- **Windows:** dwuklik na `Cyber Quest.bat` (z kodu) albo na `CyberQuest.exe` (zbudowana aplikacja).
- **PWA:** aplikację webową można też zainstalować z paska adresu w Chrome/Chromium/Edge.

## Wersja web (Firebase)

Cel: aplikacja w karcie przeglądarki, bez programów w tle, z danymi i notatkami na koncie Google.
Hosting i baza: Firebase (projekt `cyber-quest-16e72`), adres https://cyber-quest-16e72.firebaseapp.com.

- `python3 tools/build_web.py` buduje katalog `web/` (lekcje, słowniczek i domyślny plan jako JSON + interfejs).
  Python służy tylko do budowania i testów — aplikacja web działa w całości w przeglądarce.
- Logowanie: tylko Google. Dane widzi wyłącznie konto dodane do listy dozwolonych
  (dokument `allow/{UID}` w Firestore, dodawany ręcznie w konsoli; UID pokazuje ekran logowania).
- Reguły bazy: `firestore.rules` — bez logowania brak dostępu, każde konto widzi tylko swoje dane.
- Testy reguł i zapisu (emulator, wymaga Javy): `cd web-tests && npm install && npm run test:rules`.
- Logika aplikacji działa w przeglądarce: `web-src/static/web/backend/` to przeniesione do JS moduły z `cyberquest/`
  (te same adresy `/api/...`, obsługiwane bez serwera). Zapis: `sync.js` — pliki JSON dzielone na części
  (`users/{UID}/files`), notatki jako dokumenty (`users/{UID}/notes`), foldery (`users/{UID}/dirs`).
  Zmiany idą najpierw do lokalnej kopii Firestore, więc aplikacja działa też offline i wysyła je po połączeniu.
  Wylogowanie usuwa kopię danych z przeglądarki. Zapis z innej karty/urządzenia → ostrzeżenie „Odśwież”.
- Notatki → „⬇ Eksport .zip”: wszystkie notatki jako folder Markdown (po rozpakowaniu otwierasz go w Obsidianie).
  „⬆ Import”: ZIP (vault Obsidiana, eksport z aplikacji, pełna kopia) albo pliki .md — nic nie jest nadpisywane,
  inna treść pod tą samą nazwą trafia obok jako „… (import).md”. Ustawienia → „Konto i dane” → „⬇ Pełna kopia (.zip)”:
  `data/*.json` (format jak w wersji lokalnej) + `vault/`. ZIP bez bibliotek: `web-src/static/web/zip.js`
  (test zgodności z `zipfile` Pythona: `cd web-tests && npm run test:zip`).
- Przeniesienie danych z wersji lokalnej: lokalnie Ustawienia → Dane → „⬇ Pełna kopia (.zip)” (`/api/export/backup`),
  w wersji web Ustawienia → Konto i dane → „⬆ Wczytaj kopię” (najpierw pobiera kopię obecnego stanu konta,
  potem zastępuje plan/postępy/czas/ustawienia i dodaje notatki bez nadpisywania). Notatki → „⬆ Import” przyjmuje też cały folder vaulta.
- Bezpieczeństwo strony: nagłówki w `firebase.json` (CSP bez skryptów w treści strony, `frame-ancestors 'none'`, nosniff).
- Publikacja: `python3 tools/deploy_bundle.py` → `dist/cyber-quest-deploy.zip` (strona + reguły, bez danych).
  W Google Cloud Shell: Upload paczki, potem komendy z `PUBLIKACJA.txt` w paczce
  (`npx -y firebase-tools@15.40.0 deploy --only firestore:rules,hosting --project cyber-quest-16e72`). Adres: https://cyber-quest-16e72.web.app
- Test zgodności Python ↔ JS (te same ~200 żądań, porównanie odpowiedzi): `cd web-tests && npm run test:parity`.
- Podgląd lokalny na emulatorze: `web-tests/node_modules/.bin/firebase emulators:start --only auth,firestore,hosting`,
  potem http://127.0.0.1:5000/?emu=1 (tryb testowy działa tylko na localhost).

Etapy: 1) budowanie, logowanie, reguły ✓ · 2) logika aplikacji w przeglądarce ✓ · 3) notatki na koncie + eksport .md ✓ ·
4) przeniesienie obecnych danych i publikacja ✓ (publikację uruchamiasz sam w Cloud Shell).

## Link i telefon

Wszystko ustawisz w **Ustawienia → Link i telefon**.

**Na tym komputerze.** Adres `http://127.0.0.1:8765/` dodaj do zakładek w Brave (albo zainstaluj PWA
ikoną w pasku adresu). Włącz „Uruchamiaj serwer po zalogowaniu” (albo `python app.py --install-autostart`):

- Windows: skrót w folderze Autostart (`shell:startup`), serwer startuje bez okna konsoli;
- Linux: usługa użytkownika `systemctl --user` (`~/.config/systemd/user/cyber-quest.service`), a bez
  systemd — wpis w `~/.config/autostart/`. Podgląd logów: `journalctl --user -u cyber-quest`.

**Z telefonu, także poza domem — przez Tailscale.** Serwer nadal słucha tylko na `127.0.0.1`;
`tailscale serve` przyjmuje HTTPS pod adresem `https://<nazwa-pc>.<twoja-sieć>.ts.net/` i przekazuje ruch
do serwera. Adres działa wyłącznie na urządzeniach zalogowanych do Twojej sieci Tailscale — **nie jest
publiczny**. Nigdy nie używaj `tailscale funnel` (to wystawia usługę do internetu). Komputer musi być
włączony.

1. Zainstaluj Tailscale na komputerze (tailscale.com/download) i zaloguj się.
2. W panelu Tailscale (login.tailscale.com/admin/dns) włącz MagicDNS i „HTTPS Certificates”.
3. Tylko Linux, raz: `sudo tailscale set --operator=$USER`.
4. W Ustawieniach kliknij „Udostępnij telefonowi” (to samo co `tailscale serve --bg http://127.0.0.1:8765`).
5. Na telefonie zainstaluj Tailscale, zaloguj się tym samym kontem, zeskanuj kod QR z Ustawień.
6. Dodaj stronę do ekranu głównego (Android: menu ⋮ → „Dodaj do ekranu głównego”; iPhone/Safari:
   Udostępnij → „Do ekranu początkowego”).

**Ochrona przed innymi stronami.** Serwer przyjmuje tylko zapytania z nagłówkiem `Host` równym adresowi
lokalnemu albo `*.ts.net` (ochrona przed DNS rebinding), a zapytania zmieniające dane (zapis notatek,
commit) odrzuca, jeśli przyszły z obcej strony otwartej w przeglądarce. Dodatkowe nazwy hostów można
dopisać w `data/settings.json` (`"allowed_hosts": ["moj-pc.lan"]`).

## Plan i koszty

90 tygodni w 7 etapach: 0 przygotowanie · 1 fundamenty (1–8) · 2 aplikacje webowe (9–24) ·
3 infrastruktura i AD (25–52) · 4 certyfikat PNPT (53–64) · 5 **LLM i AI pentesting** (65–76) ·
6 raport, portfolio i praca (77–90).

Zasada: bez dużych jednorazowych wydatków. Wszystkie źródła są darmowe plus **jeden miesięczny abonament**:
TryHackMe Premium włączany w tygodniu 24 i anulowany w tygodniu 52 (oba kroki są w planie). Na voucher PNPT
(TCM Security, ok. 500 USD: egzamin + 1 darmowa poprawka + 12 miesięcy kursów, które prowadzą etap 4) odkładasz
co miesiąc stałym zleceniem (krok w tygodniu 0, ok. 170 zł/mies.) i kupujesz go na starcie etapu 4 (tydzień 53),
bo od dnia zakupu liczy się 12 miesięcy dostępu do kursów i ważności vouchera.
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

**Tryb lekcji (skupienie):** „Zacznij lekcję” na ekranie Dziś (albo klawisz `l`, albo Kurs → tytuł lekcji)
pokazuje tylko lekcję — bez menu, paska postępu gry i ozdobników. Obok jest notatnik: piszesz w trakcie
lekcji, a tekst zapisuje się sam (co ~1 s) do pliku `vault/10-Pojecia/T… — tytuł.md`, powiązanego z dniem
(widać go też w Obsidianie i w zakładce Notatki). „＋ Pytania z lekcji” wstawia punkty z sekcji Zanotuj jako
nagłówki. Timer jest w górnym pasku (spacja = pauza). `n` przenosi do notatnika, `Esc` wychodzi.

Każdy dzień planu ma lekcję: **cel**, instrukcje **krok po kroku** przypisane do bloków sesji
(w lekcji przy pasku timera widzisz dokładnie, co robić w danym bloku), **źródła** (filmy na YouTube,
darmowe laby TryHackMe/HTB/PortSwigger, dokumentacja, narzędzia), oraz sekcje **Zapamiętaj**
i **Zanotuj**. Przycisk „Notatka z lekcji" tworzy w vaulcie gotowy szablon notatki.

Treść lekcji to pliki Markdown w `cyberquest/lessons/` — możesz je edytować bezpośrednio albo
w aplikacji (Kurs → „Edytuj plan” → dzień → ✏️ Edytuj). Format: `cel:`, sekcje `### Blok 1` / `### Krok 2`
(nazwa = początek nazwy kroku dnia), `### Źródła` (`- film: Tytuł | https://…`),
`### Zapamiętaj`, `### Zanotuj`. Piątkowy quiz i niedzielne portfolio generują się automatycznie.
Opcjonalnie: `### Umiesz` (cele), `### Pojęcia` (`- Termin — definicja`, pokazywane przed lekcją)
i `### Pytania` (niżej).

### Utrwalenie i pytania

Po lekcji „Przejdź do utrwalenia” otwiera sesję pytań: jedno pytanie na ekran, bez menu i powiadomień.
- **Zanotuj:** każdy punkt to pytanie otwarte. Odpowiedź zapisuje się w notatce lekcji (pod `### pytanie`
  w sekcji `## Zanotuj`). XP dostajesz, gdy piszesz własnymi słowami, a nie kopiujesz tekst lekcji.
- **Pytania zamknięte:** wybór klawiszem 1–4, od razu poprawna odpowiedź i wyjaśnienie (także gdy trafisz).
- **Pytania otwarte:** „Pokaż odpowiedź” (spacja), potem samoocena 1–3.
- **Komendy:** wpisujesz komendę, sprawdzenie od razu (prompt `$`/`PS>` jest pomijany).
- Na końcu wynik, lista do poprawy z linkiem do fragmentu lekcji i „Powtórz błędne”.
- W piątek „Powtórka tygodnia” miesza pytania ze wszystkich lekcji tygodnia (po 15 na rundę).

Pytania z `po: Krok 2` pojawiają się też w samej lekcji, zaraz po tym kroku (pytanie sprawdzające).
Format w pliku lekcji:

```markdown
### Pytania
- zamknięte: Co oznacza „Protection On” w wyniku `manage-bde -status`?
  - Dysk jest zaszyfrowany BitLockerem *
  - Secure Boot jest włączony
  - wyjaśnienie: To stan BitLockera, nie UEFI.
  - po: Krok 2
- otwarte: Po co sprawdzasz sumę SHA256?
  - odpowiedź: Żeby wiedzieć, że plik nie jest uszkodzony ani podmieniony.
- komenda: Jak zaktualizujesz cały system CachyOS?
  - odpowiedź: sudo pacman -Syu
  - akceptuj: sudo pacman -Suy || sudo pacman -Syyu
  - kod: |
      fragment wyniku narzędzia pokazany w pytaniu
```

XP: odpowiedź 10 (dobrze) / 6 (częściowo) / 4 (błędnie — to też nauka), raz dziennie na pytanie;
odpowiedź w „Zanotuj” 15 (raz). Minuty timera dają najwyżej 60 XP dziennie. Łup wypada rzadziej (~12%)
i tylko za kroki z pracą (nie za przerwę, rozgrzewkę ani dziennik).

### Laby, komendy i słowniczek

- **Komendy w lekcji:** pod punktem z komendą jest ramka „Komendy w tym punkcie”: każda komenda z „Kopiuj”
  i tabelka „flaga → znaczenie”. Opisy flag są w `cyberquest/reference/flags.md`.
- **Słowniczek (`g`):** okno z wyszukiwarką (pojęcia, skróty i narzędzia) oraz zakładka „Ściąga tygodnia”
  (komendy z lekcji tygodnia z objaśnieniem). Hasła są w `cyberquest/reference/glossary.md`.
  Przy pierwszym użyciu w lekcji skrót jest podkreślony — najedź albo Tab, żeby zobaczyć definicję.
- **Widok labu:** zadania z polem odpowiedzi sprawdzanym od razu (z informacją o formacie), podpowiedzi
  odsłaniane po jednej (kierunek → narzędzie → komenda → rozwiązanie), „⧉ Otwórz obok” (okno na pół ekranu),
  stała informacja o legalności w labach i na maszynach. Omówienie i Obrona pokazują się dopiero po ukończeniu.

```markdown
### Pytania
- zadanie: Bandit 6→7: pełna ścieżka pliku z hasłem?
  - odpowiedź: /var/lib/dpkg/info/bandit7.password
  - format: ścieżka bezwzględna, zaczyna się od /
  - po: Blok 2
### Podpowiedzi
- Blok 2
  - kierunek: Przełóż cechy pliku z opisu poziomu na warunki wyszukiwania.
  - narzędzie: `find`
  - komenda: `find / -user bandit7 -group bandit6 -size 33c 2>/dev/null`
  - rozwiązanie: …
### Omówienie
- Co tu się wydarzyło i dlaczego to działa.
### Obrona
- Jak się przed tym chronić.
```

Zadanie z labu: XP 10 przy pierwszej próbie, 6 po kolejnych, 4 po „Pokaż odpowiedź” (serwer sam sprawdza odpowiedź).

### Powtórki (FSRS)

- Każda odpowiedź w lekcji, utrwaleniu i powtórce tygodnia trafia do powtórek (błędna wraca po 10 minutach).
  Pytania z ukończonych lekcji dochodzą jako nowe — domyślnie najwyżej 10 dziennie (ustawienie na ekranie „Powtórki”).
- Sesja: jedna karta na ekran, pytania z różnych lekcji przemieszane. Zamknięte i komendy sprawdzane od razu,
  otwarte odsłaniasz spacją. Potem ocena 1 Nie pamiętam · 2 Trudne · 3 Dobrze · 4 Łatwo — przy każdym przycisku
  widać, kiedy pytanie wróci. „Nie pamiętam” wraca jeszcze w tej samej rundzie.
- Terminy liczy FSRS 4.5 (domyślne wagi, docelowo 90% zapamiętania), napisany w Pythonie bez zależności
  (`cyberquest/srs.py`). Stan kart: `progress.json` → `srs`, historia ocen → `review_log`.
- Rozgrzewka na początku lekcji to krótka sesja powtórek (do 10 pytań); po niej krok „Rozgrzewka” jest odhaczony.
- Na „Dziś” zaległe powtórki są pierwszą kartą, w menu licznik. Zaległości: „zacznijmy od 15”, reszta w kolejnej rundzie.
- XP: 5 za powtórkę (2 za „Nie pamiętam”), raz dziennie na pytanie.

### Przed snem i rano
Dwie sesje po ~2 minuty (`#/sen`, `cyberquest/sleep.py`):
- **🌙 Przed snem** — do 5 pytań z dzisiaj: dzisiejsza lekcja na przemian z powtórkami, które nie wyszły. Nic nowego,
  bez pisania, bez XP, ciemny ekran. Odpowiedź widać od razu. Na końcu pole „na jutro”, żeby wyrzucić myśli z głowy.
  Gdy lekcja nie ma pytań, zastępuje je jedno przypomnienie całej lekcji (punkty „Zapamiętaj”).
- **☀️ Rano** — te same pytania po śnie, najpierw te, które wieczorem nie wyszły. Dopiero ta ocena trafia do FSRS;
  wieczorna nie zmienia terminów.
- „Dziś” podpowiada wieczór od 21:00 (godzinę zmienisz albo wyłączysz na ekranie „Powtórki”), a po nim pokazuje
  „Na dziś koniec”. Doba nauki zaczyna się o 4:00, więc powtórka po północy należy do poprzedniego dnia.
- Pominięty wieczór albo poranek nie robi zaległości: pytania i tak wrócą w zwykłych powtórkach.
- Badania, na których to stoi, są podlinkowane na ekranie „Powtórki” w „Dlaczego tak”.

## Ekrany

Menu ma pięć pozycji: **Dziś · Kurs · Powtórki · Notatki · Postęp**. Pod nimi ikony: ⚙️ Ustawienia,
📖 Słowniczek (`g`) i ? Skróty. Stare adresy (`#/timer`, `#/statystyki`, `#/odznaki`, `#/portfolio`) przekierowują
w nowe miejsca, więc zakładki w przeglądarce działają dalej.

- **Dziś** — jedna karta główna. Rano i przed snem pierwsza jest krótka powtórka „Sen”, a poza tym kolejność to: zaległe powtórki → lekcja w toku → utrwalenie ostatnio
  ukończonej lekcji → następna lekcja. Pod nią plan dnia (2–4 pozycje z czasem), cel dzienny w minutach
  (timer lekcji, stoper i powtórki ~20 s na pytanie), postęp kursu („Kurs 12% · tydzień 13 z 91”, a z datą
  egzaminu „do egzaminu N dni”), poziom, XP i seria. Stąd uruchamiasz **stoper (tryb wolny)** do nauki poza lekcją.
  W dniu „Notatki + quiz” w planie jest **powtórka tygodnia** w aplikacji; „Kopiuj prompt do AI” zostaje jako dodatek.
- **Kurs** — akordeon etapów i tygodni. Każda lekcja: status (ikona + tekst), typ dnia, czas, pasek kroków,
  a pod nią wcięte „Utrwalenie” ze statusem. Przełącznik **Mapa umiejętności** (sieci, Linux, Windows, web,
  kryptografia, AD, obrona, AI/LLM — przypisanie po tytule tygodnia i treści lekcji, `cyberquest/course.py`).
  Zakładka **Meta**: co się dziś opłaca umieć na rynku pracy (S/A/B/C), gdzie to jest w planie, źródła i data
  sprawdzenia. Dane: `META` w `cyberquest/course.py`, do odświeżenia co pół roku.
  Kamienie milowe certyfikatów (Security+ ok. tyg. 30, PNPT ok. tyg. 64) są wpięte między tygodnie.
  „Edytuj plan” otwiera dotychczasowy edytor.
- **Postęp** — zakładki Przegląd, Czas nauki (wpisy z ręczną korektą), Odznaki (odznaki, poziomy i „Skąd XP”),
  Portfolio. Przegląd, od góry: pasek poziomu → podsumowanie → najsłabsze tematy → opanowanie według modułów →
  kalendarz aktywności → czas nauki → tempo i prognoza dat (opis niżej). Mapa umiejętności (Kurs) pokazuje
  opanowanie każdego obszaru, więc widać luki.
- **Notatki** — vault; przycisk „📦 Commit notatek” (git add + commit) jest tutaj.
- **Ustawienia** — m.in. cel dzienny i opcjonalne daty egzaminów.

Timer nie ma już osobnego ekranu: sesja lekcji ma kompaktowy pasek w lekcji (dźwięk przy zmianie kroku,
powiadomienie systemowe tylko, gdy karta jest w tle), a stoper — panel na „Dziś”. Kliknięcie timera w nagłówku
prowadzi tam, gdzie trwa.

### Postęp: opanowanie, najsłabsze tematy, kalendarz

- **Opanowane pytanie** = jego *ostatnia* ocena z pamięci to „Dobrze” albo „Łatwo” (powtórka 3–4 albo odpowiedź
  „ok” w lekcji/utrwaleniu). „Trudne”/„Nie pamiętam” (albo „częściowo”/„źle”) = do poprawy. Samo „Zanotuj” to
  jeszcze nie przypomnienie — pytanie jest „widziane”, a opanowane dopiero po powtórce z pamięci.
  Mianownik = wszystkie pytania lekcji. Nic nie jest zapisywane osobno — wszystko wynika z `answers`,
  `review_log` i `srs` (`cyberquest/mastery.py`, `GET /api/mastery`).
- **Pamięć teraz** — średnia szansa (FSRS), że pamiętasz widziane pytania w tej chwili.
- **Najsłabsze tematy** — lekcje z co najmniej 2 ocenami z pamięci, posortowane wg odsetka „Dobrze/Łatwo”, potem
  liczby pytań do poprawy, zapomnień i pamięci; do 5 pozycji. Przycisk **„Ćwicz ten temat”** otwiera sesję
  ćwiczenia: najpierw słabe pytania, potem jeszcze nieprzećwiczone (`GET /api/practice?day=…`, do 15 pytań).
  Oceny w ćwiczeniu działają jak zwykła powtórka (FSRS, XP raz dziennie na pytanie). Moduł (tydzień) da się
  przećwiczyć linkiem „ćwicz” w tabeli modułów (`?week=…`).
- **Opanowanie według modułów** — etap → rozpoczęte tygodnie; dwa paski: przerobione dni i opanowane pytania.
- **Kalendarz aktywności** — ostatnie 12 miesięcy, od poniedziałku. Kolor = minuty (timer + powtórki ~20 s na
  pytanie); w dymku też liczba działań (kroki, odpowiedzi, powtórki) i ukończone lekcje.
- **Seria** jest opcjonalna (Ustawienia → „Pokazuj serię”) i tygodniowa: liczy tygodnie z min. N dniami nauki,
  więc dni wolne jej nie przerywają. Bez rankingów, bez konfetti — nagrody tylko na ekranach końcowych.

## Skróty klawiszowe

`spacja` start/pauza timera · `d` Dziś · `k` Kurs · `r` Powtórki · `n` nowa notatka / notatnik w lekcji · `p` Postęp · `l` lekcja (tryb skupienia) · `g` słowniczek · `j` dziennik · `q` prompt quizu do AI · `Esc` wyjście z lekcji · `?` pomoc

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

Kontrast kolorów interfejsu (WCAG: tekst ≥ 4,5:1, elementy ≥ 3:1) sprawdza `python tools/contrast.py`
(uruchamiany też w testach). Wszystkie komponenty bazowe są na stronie `#/wzorce`.

## Wygląd

Tokeny i komponenty bazowe są w `static/css/base.css`, a style ekranów w `static/css/app.css`.
Czcionki Inter i JetBrains Mono są dołączone lokalnie (`static/fonts`, licencja SIL OFL 1.1).
Akcent każdego ekranu to kolor bieżącego etapu.

### Motyw: ciemny i jasny

Ustawienia → „Wygląd i efekty” → **Motyw**: 🌙 Ciemny (domyślny) · ☀️ Jasny · 💻 Jak w systemie
(przełącza się sam, gdy system zmieni motyw). Wybór jest zapisany w `settings.json` (`theme`), a dodatkowo
w przeglądarce, żeby po starcie nie mignął zły motyw.

- Tryb jasny to złamana biel (nie `#fff`) i grafitowy tekst. Neonowe kolory etapów i typów dni są w nim
  przyciemniane (`tone()` w `static/js/util.js`) do najjaśniejszego odcienia, który jako tekst i jako tło
  przycisku z białym napisem ma kontrast ≥ 5,5:1 — z zapasem na tła z domieszką akcentu.
- Bloki kodu i wyniki narzędzi zostają ciemne w obu motywach (to „terminal”).
- `python tools/contrast.py` sprawdza pary kolorów w obu motywach (tekst ≥ 4,5:1, elementy interfejsu ≥ 3:1).

### Sprawdzanie linków

`python tools/check_links.py [raport.md]` sprawdza wszystkie linki z lekcji, planu, słowniczka i README
i zapisuje raport (domyślnie `raport-linkow.md`): ❌ nie działa (z propozycją nowego adresu z mapy strony dla
HackTricks i The Hacker Recipes), ↪️ przekierowanie na inną domenę lub stronę główną, ❓ nie dało się sprawdzić
(blokada antybotowa, limit zapytań — np. TryHackMe), ✅ działa. Niczego nie zmienia w plikach. Repozytoria GitHub
sprawdza przez `git ls-remote`, wyszukiwania YouTube tylko pod kątem formatu, linki w `kodzie` pomija.
Adresy materiałów, które zmieniły się u źródła, migracja planu podmienia przy starcie (`URL_RENAMES`
w `cyberquest/migrations.py`).

### Dostępność

- Pełna obsługa klawiatury: każdy element ma widoczny fokus. W oknach modalnych Tab nie wychodzi poza
  okno, a `Esc` zamyka je i wraca fokusem tam, skąd przyszedł. Pierwszy Tab z paska górnego pokazuje
  „Przejdź do treści”.
- W lekcji (widok listy) pole „zrobione” i przycisk rozwijania kroku to dwie osobne kontrolki; Enter/spacja
  rozwija krok, a fokus zostaje na tym samym kroku.
- Każde pole formularza ma nazwę dla czytnika ekranu; nagłówki idą po kolei (h1 → h2 → h3), sesje powtórek
  i utrwalenia mają własny h1.
- Pola wyboru mają min. 24×24 px. Powiększenie 200% (i węższe okno) nie daje przewijania w poziomie —
  szerokie tabele przewijają się w swojej ramce.
- `prefers-reduced-motion` i „Tryb spokojny” wyłączają animacje.
- Audyt: axe-core (WCAG 2.2 AA) na wszystkich ekranach w obu motywach — 0 naruszeń.

Układ na telefon (dolna nawigacja, offline) jest odłożony na później — teraz wszystko jest dopracowane pod komputer.
