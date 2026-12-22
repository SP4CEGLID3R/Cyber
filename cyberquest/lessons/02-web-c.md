# Tydzień 21: Rekonesans do bug bounty
pojęcia: pasywny vs aktywny recon, enumeracja subdomen, OSINT, wayback, fingerprinting, odkrywanie treści, pipeline recon, zakres programu
film: Bug bounty recon methodology | https://www.youtube.com/results?search_query=bug+bounty+recon+methodology+2024
projekt: Skrypt `recon-web.sh` (pipeline: subdomeny → żywe hosty → treść) + notatka metodyki recon

## Pon: Zakres, OSINT i rozpoznanie pasywne
cel: Zbierasz informacje o celu bez wysyłania do niego ruchu (pasywnie).
### Blok 1
1. Wybierz program bug bounty z szerokim zakresem (np. `*.example.com`) i DOKŁADNIE przeczytaj zakres — tylko to testujesz.
2. Pasywny recon: `crt.sh` (certyfikaty → subdomeny), Google dorks (`site:example.com`), [Wayback Machine](https://web.archive.org).
### Blok 2
1. Narzędzia pasywne: `subfinder -d example.com` (korzysta z publicznych źródeł), `amass enum -passive -d example.com`.
2. Zapisz różnicę: pasywny recon nie dotyka celu, aktywny tak — kolejność ma znaczenie prawną i wykrywalną.
### Źródła
- narzędzie: subfinder | https://github.com/projectdiscovery/subfinder
- strona: crt.sh (certyfikaty) | https://crt.sh
- lab: TryHackMe — Passive Recon | https://tryhackme.com/room/passiverecon
### Zapamiętaj
- Pasywny recon (crt.sh, wayback, subfinder) nie dotyka celu — bezpieczny i dyskretny start.
- Zakres programu to granica prawna: poza nim nie wysyłasz ani jednego żądania.
### Zanotuj
- Lista źródeł pasywnego recon.
### Pytania
- zamknięte: Zakres programu to `*.example.com`. Znajdujesz ciekawy host `example-sklep.com` tej samej firmy. Co robisz?
  - Nie wysyłam tam żadnego żądania *
  - Testuję, bo to ta sama firma
  - Testuję tylko lekkim skanem portów
  - Testuję i dopisuję to w zgłoszeniu
  - wyjaśnienie: Zgoda obejmuje wyłącznie zakres. Ten sam właściciel jej nie rozszerza. Możesz najwyżej zapytać program.
  - po: Blok 1
- zamknięte: Które źródło nie wysyła żadnego ruchu do celu?
  - Logi certyfikatów w `crt.sh` *
  - Skan portów programem nmap
  - Wejście na stronę celu w przeglądarce
  - Pobranie `robots.txt` z serwera celu
  - wyjaśnienie: `crt.sh` pyta publiczną bazę certyfikatów. Pozostałe trzy zostawiają ślad w logach celu, więc są aktywne.
  - po: Blok 2

## Wt: Enumeracja subdomen i żywych hostów
cel: Budujesz listę subdomen w zakresie i sprawdzasz, które żyją.
### Blok 1
1. Połącz źródła subdomen (subfinder, amass, crt.sh) i odfiltruj duplikaty: `sort -u`.
2. Sprawdź, które odpowiadają: `httpx -l subdomeny.txt -sc -title -tech-detect`.
### Blok 2
1. Dla żywych hostów zrób zrzuty ekranu: `gowitness` albo `aquatone` — szybki przegląd setek stron.
2. Oznacz ciekawe: panele logowania, stare wersje, środowiska dev/staging.
### Źródła
- narzędzie: httpx | https://github.com/projectdiscovery/httpx
- narzędzie: amass | https://github.com/owasp-amass/amass
- narzędzie: gowitness | https://github.com/sensepost/gowitness
### Zapamiętaj
- Duża powierzchnia ataku (subdomeny) to najwięcej szans — stare i dev-owe hosty bywają najsłabsze.
- httpx szybko oddziela żywe hosty i wykrywa technologie.
### Zanotuj
- Pipeline: źródła → sort -u → httpx → zrzuty.

## Śr: Pipeline recon jako skrypt
cel: Automatyzujesz cały rekonesans w jeden powtarzalny skrypt.
### Blok 1
1. `recon-web.sh DOMENA`: tworzy katalog, uruchamia subfinder → httpx → zapisuje żywe hosty i technologie.
2. Dodaj odkrywanie treści dla głównych hostów: `ffuf` z listą z SecLists, wynik do plików.
### Blok 2
1. Dodaj etap „ciekawe”: grep po `admin`, `dev`, `test`, `api`, `staging` w wynikach.
2. Ogranicz tempo (`-rate`) i dodaj nagłówek identyfikujący. Commit — to mocna pozycja do portfolio.
### Źródła
- narzędzie: ffuf | https://github.com/ffuf/ffuf
- narzędzie: SecLists | https://github.com/danielmiessler/SecLists
- film: Budowa pipeline recon | https://www.youtube.com/results?search_query=bug+bounty+recon+automation+bash
### Zapamiętaj
- Powtarzalny pipeline = przewaga: uruchamiasz na nowym celu i masz mapę w minuty.
- Zawsze ograniczaj tempo i trzymaj się zakresu, żeby nie zrobić nieumyślnego DoS.
### Zanotuj
- Kod `recon-web.sh` i schemat pipeline.
### Pytania
- zamknięte: Po co skrypt rekonesansu ma ograniczenie tempa?
  - Żeby nie przeciążyć serwerów celu *
  - Żeby wyniki były posortowane alfabetycznie
  - Żeby nie płacić za ruch w chmurze programu
  - Żeby ominąć konieczność czytania zakresu
  - wyjaśnienie: Zbyt szybki skan może wyłączyć usługę. Większość programów wprost zabrania takich skutków.

## Czw: Fingerprinting i szukanie znanych podatności
cel: Rozpoznajesz technologie i wersje oraz łączysz je ze znanymi lukami.
### Blok 1
1. Fingerprinting: nagłówki, `/robots.txt`, ścieżki charakterystyczne, `whatweb`, Wappalyzer. Zapisz technologię i wersję każdego ciekawego hosta.
2. `nuclei -l zywe.txt -t ~/nuclei-templates/` — skan gotowymi szablonami znanych podatności (tylko w zakresie).
### Blok 2
1. Dla znalezionych technologii sprawdź CVE i publiczne PoC — ale potwierdzaj ostrożnie i etycznie.
2. Zapisz: nuclei daje dużo trafień fałszywych — każde potwierdzasz ręcznie przed zgłoszeniem.
### Źródła
- narzędzie: nuclei | https://github.com/projectdiscovery/nuclei
- narzędzie: whatweb | https://github.com/urbanadventurer/WhatWeb
- strona: CVE / NVD | https://nvd.nist.gov
### Zapamiętaj
- Stara wersja znanego oprogramowania = publiczne CVE = szybka ścieżka do znaleziska.
- Wynik nuclei to lista hipotez — potwierdzasz ręcznie, nie zgłaszasz na ślepo.
### Zanotuj
- Jak przejść od wersji oprogramowania do CVE i PoC.
### Pytania
- zamknięte: Skaner szablonów pokazuje „critical”. Co robisz przed zgłoszeniem?
  - Potwierdzam ręcznie, że problem istnieje *
  - Zgłaszam od razu, żeby wyprzedzić innych
  - Uruchamiam ten sam skan jeszcze trzy razy
  - Wklejam wynik skanera i proszę firmę o sprawdzenie
  - wyjaśnienie: Wynik skanera to hipoteza. Niepotwierdzone zgłoszenia są zamykane i psują reputację na platformie.
  - po: Blok 2

## Sob: Sesja polowania z pełnym recon
cel: Łączysz recon i testowanie w jednej realnej, legalnej sesji.
### Blok 1
1. Na programie w zakresie uruchom swój pipeline recon i wybierz 2–3 najciekawsze hosty.
2. Testuj je metodami z tygodni 9–20 (dostęp, injection, IDOR, API).
### Blok 2
1. Dokumentuj wszystko. Znalezisko → raport zgodny z programem. Brak → notatka, co sprawdziłeś i czego się nauczyłeś o celu.
### Blok 3
1. „Umiem po tygodniu”: masz powtarzalny recon i łączysz go z testowaniem.
2. Zaktualizuj 40-Bug-bounty: pipeline, cele, wyniki.
### Źródła
- docs: Intigriti | https://www.intigriti.com
- docs: HackerOne — Hacktivity | https://hackerone.com/hacktivity
- film: Pełna sesja bug bounty | https://www.youtube.com/results?search_query=bug+bounty+full+recon+to+report
### Zapamiętaj
- Recon bez testowania to tylko listy; wartość powstaje, gdy łączysz jedno z drugim.
- Każda sesja (nawet bez znaleziska) ulepsza Twój proces.
### Zanotuj
- Dziennik sesji: recon, cele, testy, wynik.

# Tydzień 22: Rekonesans do bug bounty — pogłębienie
pojęcia: automatyzacja i monitoring, JS recon (endpointy, sekrety w JS), parametry ukryte, content discovery zaawansowane, triaging, duplikaty, pierwsze zgłoszenie
film: JS recon i szukanie endpointów | https://www.youtube.com/results?search_query=javascript+recon+bug+bounty+endpoints
projekt: Pierwsze realne zgłoszenie (albo pełen writeup z sesji) + ulepszony pipeline

## Pon: Recon w plikach JavaScript
cel: Wyciągasz endpointy, parametry i sekrety z plików JS aplikacji.
### Blok 1
1. Zbierz pliki JS celu (DevTools → Sources, albo `subjs`/`getJS`). Przeszukaj je pod kątem ścieżek API i słów `key`, `token`, `secret`.
2. Narzędzia: `LinkFinder` (endpointy w JS), `nuclei` z szablonami exposures.
### Blok 2
1. Znalezione endpointy dodaj do mapy ataku i testuj (często są nieudokumentowane i słabo chronione).
2. Zapisz: frontend zdradza backend — JS to kopalnia endpointów.
### Źródła
- narzędzie: LinkFinder | https://github.com/GerbenJavado/LinkFinder
- narzędzie: getJS | https://github.com/003random/getJS
- docs: HackTricks — Recon | https://hacktricks.wiki/en/pentesting-web/web-tool-wfuzz.html
### Zapamiętaj
- Pliki JS zawierają ukryte endpointy i czasem sekrety — zawsze je analizuj.
- Nieudokumentowany endpoint z JS bywa najsłabszym punktem aplikacji.
### Zanotuj
- Jak wyciągać endpointy i sekrety z JS.

## Wt: Ukryte parametry i zaawansowane content discovery
cel: Znajdujesz ukryte parametry i ścieżki, których nie widać w interfejsie.
### Blok 1
1. Ukryte parametry: `arjun -u http://CEL/endpoint` albo Param Miner w Burpie. Testuj, co robią (debug, admin, podatności).
2. Content discovery: listy specyficzne dla technologii, rekurencja, rozszerzenia (`-e .php,.bak,.old`).
### Blok 2
1. Szukaj plików kopii/backupów: `.bak`, `.old`, `.zip`, `.git/` (czasem cały kod!). `git-dumper` dla odsłoniętego `.git`.
2. Zapisz: odsłonięty `.git` lub backup = wyciek kodu i sekretów.
### Źródła
- narzędzie: Arjun | https://github.com/s0md3v/Arjun
- narzędzie: git-dumper | https://github.com/arthaud/git-dumper
- narzędzie: SecLists | https://github.com/danielmiessler/SecLists
### Zapamiętaj
- Ukryty parametr (`?debug=true`, `?admin=1`) bywa furtką pominiętą przez twórców.
- Odsłonięty `.git` lub plik `.bak` to częsty i poważny wyciek.
### Zanotuj
- Narzędzia do ukrytych parametrów i plików kopii.

## Śr: Monitoring i automatyzacja ciągła
cel: Ustawiasz monitoring celu, by łapać zmiany (nowe subdomeny, nowe pliki).
### Blok 1
1. Skrypt, który uruchamia recon cyklicznie i porównuje wynik z poprzednim (`diff`), wysyłając powiadomienie o nowościach.
2. Nowa subdomena/endpoint = świeża, niezbadana przez innych powierzchnia — przewaga czasowa.
### Blok 2
1. Dopisz zapis wyników z datą i prosty raport „co nowego od ostatniego razu”.
2. Uruchamiaj rozsądnie (nie za często), zgodnie z zasadami programu. Commit.
### Źródła
- narzędzie: notify (powiadomienia) | https://github.com/projectdiscovery/notify
- film: Monitoring w bug bounty | https://www.youtube.com/results?search_query=bug+bounty+continuous+monitoring+automation
- docs: ProjectDiscovery — dokumentacja | https://docs.projectdiscovery.io
### Zapamiętaj
- Automatyczny monitoring łapie nowe zasoby zanim zrobią to inni — źródło przewagi.
- Automatyzacja musi szanować tempo i zakres programu.
### Zanotuj
- Schemat monitoringu z porównaniem diff.
### Pytania
- zamknięte: Monitoring pokazuje subdomenę, której wczoraj nie było. Dlaczego to cenna informacja?
  - Mało kto zdążył ją sprawdzić *
  - Nowe subdomeny są zawsze poza zakresem
  - Nowe subdomeny nie mają jeszcze certyfikatu
  - Program płaci za samo znalezienie nowej subdomeny
  - wyjaśnienie: Przewaga jest czasowa. Nadal sprawdzasz, czy host mieści się w zakresie.
  - po: Blok 1

## Czw: Triaging, duplikaty i jakość zgłoszeń
cel: Rozumiesz, jak programy oceniają zgłoszenia i jak unikać odrzuceń.
### Blok 1
1. Przeczytaj kilka publicznych zgłoszeń (HackerOne Hacktivity): co dostało nagrodę, co „informational”, co „duplicate”.
2. Zapisz zasady dobrego zgłoszenia: jasny tytuł, kroki odtworzenia, dowód wpływu, brak szumu.
### Blok 2
1. Naucz się oceniać wpływ: czy to realny problem bezpieczeństwa, czy tylko „dziwne zachowanie”?
2. Zapisz, czym jest duplikat i jak go ograniczyć (szukaj mniej oczywistych rzeczy, dokładny recon).
### Źródła
- docs: HackerOne — Hacktivity | https://hackerone.com/hacktivity
- docs: Intigriti — jakość zgłoszeń | https://www.intigriti.com/researchers/blog
- docs: Bugcrowd VRT | https://bugcrowd.com/vulnerability-rating-taxonomy
### Zapamiętaj
- Zgłoszenie oceniane jest po jasności i wpływie, nie po egzotyce techniki.
- Duplikaty są normą na popularnych celach — głębszy recon daje unikalne znaleziska.
### Zanotuj
- Checklista jakości zgłoszenia.
### Pytania
- otwarte: Z czego składa się dobre zgłoszenie?
  - odpowiedź: Jasny tytuł, kroki odtworzenia, dowód wpływu i nic ponadto. Osoba po drugiej stronie ma to powtórzyć bez dopytywania.
  - po: Blok 1
- zamknięte: Zgłoszenie wraca ze statusem „duplicate”. Co to znaczy?
  - Ktoś zgłosił ten sam błąd wcześniej *
  - Zgłoszenie zostało wysłane dwa razy przez pomyłkę
  - Błąd nie jest problemem bezpieczeństwa
  - Firma już naprawiła błąd i zamyka cały program
  - wyjaśnienie: To normalne na popularnych celach. Brak wpływu na bezpieczeństwo ma inny status: „informational”.
  - po: Blok 2

## Sob: Pierwsze zgłoszenie albo pełny writeup
cel: Składasz wszystko: recon, znalezisko i profesjonalne zgłoszenie.
### Blok 1
1. Przeprowadź pełną sesję na programie w zakresie. Celuj w jedno solidne znalezisko.
2. Jeśli znajdziesz — napisz i wyślij zgłoszenie zgodnie z zasadami programu.
### Blok 2
1. Jeśli nie znajdziesz — napisz pełny writeup edukacyjny z sesji (recon, hipotezy, co sprawdziłeś) na blog. To nadal buduje portfolio i metodę.
### Blok 3
1. „Umiem po tygodniu”: masz dojrzały recon, metodę i (ewentualnie) pierwsze zgłoszenie.
2. Podsumuj etap bug bounty w 40-Bug-bounty: proces, narzędzia, wyniki, plany.
### Źródła
- docs: Intigriti | https://www.intigriti.com
- docs: HackerOne | https://hackerone.com/opportunities/all
- film: Od zera do pierwszego zgłoszenia | https://www.youtube.com/results?search_query=first+bug+bounty+finding+beginner
### Zapamiętaj
- Pierwsze zgłoszenie bywa po wielu pustych sesjach — wytrwałość i proces wygrywają.
- Nawet bez wypłaty: udokumentowana metoda to materiał do portfolio i rozmów.
### Zanotuj
- Twoje pierwsze zgłoszenie/writeup (link w Portfolio).

# Tydzień 23: Projekt i porządki w portfolio
pojęcia: projekt narzędziowy, czysty kod, README, licencja, dokumentacja, testy, portfolio dla rekrutera, blog, personal branding
film: Budowanie portfolio w cyberbezpieczeństwie | https://www.youtube.com/results?search_query=cybersecurity+portfolio+github+for+jobs
projekt: Jeden dopracowany projekt (mini-skaner web) z testami i README jako flagowa pozycja portfolio

## Pon: Zaprojektuj flagowy projekt
cel: Planujesz jeden porządny projekt, który pokaże Twoje umiejętności.
### Blok 1
1. Wybierz projekt łączący to, czego się nauczyłeś: np. mini-skaner web (recon + wykrywanie nagłówków bezpieczeństwa + prosty detektor reflekcji).
2. Rozpisz zakres: co robi, czego NIE robi, jak uruchomić, przykładowy wynik. Mniej, ale solidnie.
### Blok 2
1. Zaplanuj strukturę repo: `README.md`, `requirements.txt`, kod w module, `tests/`, `LICENSE` (MIT).
2. Utwórz repo i pierwszy commit ze szkieletem.
### Źródła
- docs: Jak napisać dobry README | https://www.makeareadme.com
- docs: Wybór licencji | https://choosealicense.com
- docs: Struktura projektu Python | https://docs.python-guide.org/writing/structure/
### Zapamiętaj
- Jeden dopracowany projekt bije pięć porzuconych. Jakość > ilość.
- README to pierwsze (często jedyne), co przeczyta rekruter.
### Zanotuj
- Zakres i struktura projektu.
### Pytania
- zamknięte: Masz cztery tygodnie na portfolio. Co zrobi najlepsze wrażenie?
  - Jeden skończony projekt z README i testami *
  - Pięć zaczętych projektów z różnych dziedzin
  - Kopia znanego narzędzia z nową nazwą
  - Prywatne repo z dużą ilością kodu
  - wyjaśnienie: Skończony projekt pokazuje, że umiesz dowieźć całość. Porzucone repo mówią coś odwrotnego.
  - po: Blok 1
- otwarte: Co zapisujesz w zakresie projektu, zanim powstanie pierwsza linia kodu?
  - odpowiedź: Co narzędzie robi, czego NIE robi, jak je uruchomić i jak wygląda przykładowy wynik.
  - po: Blok 1

## Wt: Zbuduj rdzeń narzędzia
cel: Piszesz czysty, modułowy kod głównej funkcji.
### Blok 1
1. Scal wcześniejsze skrypty (recon, nagłówki, reflekcja) w jeden moduł z funkcjami i `argparse`.
2. Czysty kod: krótkie funkcje, nazwy mówiące, docstringi, obsługa błędów sieci.
### Blok 2
1. Dodaj tryb wyjścia JSON i Markdown (raport).
2. Ogranicz tempo i dodaj nagłówek identyfikujący narzędzie.
### Źródła
- docs: PEP 8 — styl kodu | https://peps.python.org/pep-0008/
- narzędzie: ruff/flake8 — linter | https://github.com/astral-sh/ruff
- docs: argparse | https://docs.python.org/3/howto/argparse.html
### Zapamiętaj
- Czytelny kod z docstringami pokazuje, że umiesz pracować w zespole, nie tylko hakować.
- Linter (ruff) wyłapie styl i proste błędy — uruchom przed commitem.
### Zanotuj
- Zasady czystego kodu, których użyłeś.
### Pytania
- zamknięte: Po co skaner ma limit tempa i nagłówek, którym się przedstawia?
  - Żeby nie przeciążyć celu i dać znać, skąd jest ruch *
  - Żeby ominąć zaporę i nie zostawić śladów
  - Żeby serwer odpowiadał szybciej na kolejne zapytania
  - Żeby wynik dało się zapisać jako JSON
  - wyjaśnienie: To zwykła uprzejmość i wymóg wielu programów: właściciel widzi, kto skanuje, a usługa dalej działa.
  - po: Blok 2
- komenda: Sprawdź linterem `ruff` cały bieżący katalog.
  - odpowiedź: ruff check .
  - akceptuj: ruff check || python -m ruff check . || python3 -m ruff check .
  - wyjaśnienie: `ruff check` szuka błędów i złego stylu, a `ruff format` tylko układa kod.

## Śr: Testy i jakość
cel: Dodajesz testy, żeby narzędzie było wiarygodne i łatwe do rozwijania.
### Blok 1
1. Napisz testy pytest dla logiki (parsowanie, wykrywanie), bez realnej sieci (mock odpowiedzi).
2. Uruchom `pytest` i `ruff`. Napraw, co wyjdzie.
### Blok 2
1. Dodaj prosty GitHub Actions: lint + testy przy każdym push (plik `.github/workflows/ci.yml`).
2. Zielony „badge” CI w README robi dobre wrażenie.
### Źródła
- docs: pytest | https://docs.pytest.org
- docs: GitHub Actions dla Pythona | https://docs.github.com/en/actions/automating-builds-and-tests/building-and-testing-python
- docs: unittest.mock | https://docs.python.org/3/library/unittest.mock.html
### Zapamiętaj
- Testy i CI to sygnał dojrzałości inżynierskiej — wyróżniają Cię wśród kandydatów.
- Testuj logikę bez realnej sieci (mock), żeby testy były szybkie i powtarzalne.
### Zanotuj
- Jak ustawiłeś testy i CI.
### Pytania
- zamknięte: Dlaczego w testach parsera podstawiasz przygotowaną odpowiedź (mock) zamiast łączyć się z prawdziwą stroną?
  - Test jest szybki i zawsze daje ten sam wynik *
  - Test sprawdza przy okazji prędkość łącza
  - Bez mocka pytest nie uruchomi żadnego testu
  - Mock sam poprawia błędy w parserze
  - wyjaśnienie: Strona może się zmienić albo nie działać. Test logiki nie powinien od tego zależeć.
  - po: Blok 1
- zadanie: W jakim katalogu repozytorium GitHub szuka plików z workflow (CI)?
  - odpowiedź: .github/workflows
  - akceptuj: .github/workflows/ || /.github/workflows || /.github/workflows/
  - format: ścieżka
  - wyjaśnienie: Każdy plik `.yml` z tego katalogu to osobny workflow, np. `ci.yml` z linterem i testami.
  - po: Blok 2

## Czw: Dokumentacja i prezentacja
cel: Opakowujesz projekt tak, by w 30 sekund było widać, co potrafi.
### Blok 1
1. README: opis, instalacja, użycie, przykładowy wynik (zrzut/gif), ograniczenia, licencja, zasady etyki.
2. Dodaj sekcję „czego się nauczyłem budując to” — pokazuje refleksję.
### Blok 2
1. Nagraj krótki gif z działania (`asciinema` albo `peek`) i wstaw do README.
2. Przypnij repo na profilu GitHub.
### Źródła
- narzędzie: asciinema | https://asciinema.org
- docs: Przypinanie repo na GitHub | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/pinning-items-to-your-profile
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Pokazany wynik (gif/zrzut) przekonuje bardziej niż opis.
- Sekcja „czego się nauczyłem” pokazuje, że myślisz, nie tylko kodujesz.
### Zanotuj
- Link do dopracowanego repo (dodaj w Portfolio).
### Pytania
- otwarte: Rekruter ma 30 sekund na Twoje README. Co musi zobaczyć na samej górze?
  - odpowiedź: Jedno zdanie, co robi narzędzie, zrzut albo gif z prawdziwym wynikiem i krótką instrukcję uruchomienia. Reszta (ograniczenia, licencja, etyka) może być niżej.
  - po: Blok 1

## Sob: Audyt całego portfolio
cel: Przeglądasz wszystko, co zbudowałeś, i podnosisz poziom całości.
### Blok 1
1. Przejdź przez zakładkę Portfolio: README profilu, repo narzędzia, writeupy, blog. Każdy element oceń: czy jest jasny i aktualny?
2. Usuń albo dokończ porzucone rzeczy. Lepszy brak niż niedbały eksponat.
### Blok 2
1. Writeupy: sprawdź, czy nie ma flag/haseł/aktywnych maszyn. Popraw formatowanie i dodaj wnioski.
2. Zaktualizuj README profilu: aktualne projekty, linki, kontakt.
### Blok 3
1. „Umiem po tygodniu”: masz flagowy projekt z testami i uporządkowane portfolio.
2. Lista rzeczy do dokończenia w tygodniu 24.
### Źródła
- film: Jak wygląda dobre portfolio juniora | https://www.youtube.com/results?search_query=junior+pentester+portfolio+review
- docs: GitHub profile README | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
- docs: disclose.io (etyka publikacji) | https://disclose.io
### Zapamiętaj
- Portfolio to Twoja wizytówka — spójne i aktualne znaczy więcej niż obszerne i chaotyczne.
- Nigdy nie publikuj flag ani rozwiązań aktywnych maszyn/programów.
### Zanotuj
- Lista poprawek w portfolio.
### Pytania
- zamknięte: Co możesz spokojnie opublikować na blogu?
  - Opis wycofanej maszyny HTB, bez flag *
  - Opis aktywnej maszyny HTB, bez flag
  - Listę flag z ukończonego kursu
  - Zgłoszenie bug bounty przed zgodą firmy
  - wyjaśnienie: Aktywne maszyny, flagi i nieujawnione zgłoszenia są zakazane w regulaminach. Złamanie zasad widać w portfolio od razu.
  - po: Blok 2

# Tydzień 24: Projekt i porządki — domknięcie etapu 2
pojęcia: podsumowanie web, luki w wiedzy, plan na etap 3, decyzja o abonamencie TryHackMe, CV wstępne, LinkedIn, sieć kontaktów
film: Jak uczyć się infrastruktury i AD | https://www.youtube.com/results?search_query=how+to+learn+active+directory+pentesting
projekt: Zamknięcie etapu 2 + przygotowanie do etapu 3 (konta, narzędzia, włączenie abonamentu)

## Pon: Dokończ projekt i writeupy
cel: Zamykasz wszystkie otwarte elementy portfolio z etapu 2.
### Blok 1
1. Dokończ flagowy projekt: ostatnie poprawki, testy zielone, README kompletne.
2. Dokończ zaległe writeupy z etapu 2 (web).
### Blok 2
1. Opublikuj 1 wpis na blogu podsumowujący, czego nauczyłeś się o bezpieczeństwie web (przegląd OWASP Top 10 własnymi słowami).
### Źródła
- docs: GitHub Pages | https://pages.github.com
- docs: Make a README | https://www.makeareadme.com
- docs: OWASP Top 10 | https://owasp.org/www-project-top-ten/
### Zapamiętaj
- Domknięte projekty budują portfolio; porzucone odejmują mu wiarygodności.
### Zanotuj
- Lista zamkniętych elementów.

## Wt: Samoocena i luki w wiedzy
cel: Uczciwie oceniasz, co umiesz z web, i planujesz powtórki.
### Blok 1
1. Przejdź listę podatności OWASP i oceń każdą: ✅ umiem zrobić i opisać / 🟡 umiem z notatkami / ❌ słabo.
2. Rzeczy 🟡 i ❌ zaplanuj jako krótkie powtórki (1 labka) w wolnych sobotach etapu 3.
### Blok 2
1. Zrób sobie „egzamin wewnętrzny”: 3 labki Practitioner z losowych kategorii bez zaglądania w notatki.
2. Zapisz wynik szczerze — to Twój punkt odniesienia.
### Źródła
- lab: PortSwigger — all labs | https://portswigger.net/web-security/all-labs
- docs: OWASP WSTG | https://owasp.org/www-project-web-security-testing-guide/
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
### Zapamiętaj
- Samoocena bez ściemy pokazuje, co naprawdę powtórzyć — unikasz złudzenia kompetencji.
### Zanotuj
- Mapa ✅/🟡/❌ dla OWASP Top 10.
### Pytania
- zamknięte: Czytasz notatki i wszystko wydaje się jasne. Jak sprawdzisz, czy naprawdę to umiesz?
  - Zrobisz labkę bez zaglądania do notatek *
  - Przeczytasz te same notatki drugi raz
  - Obejrzysz film z rozwiązaniem labki
  - Podkreślisz w notatkach najważniejsze zdania
  - wyjaśnienie: Rozpoznawanie znanego tekstu to nie to samo co odtworzenie z pamięci. Tak powstaje złudzenie kompetencji.
  - po: Blok 1

## Śr: Decyzja o abonamencie i konta na etap 3
cel: Przygotowujesz dostępy i narzędzia na infrastrukturę i AD.
### Blok 1
1. Od tygodnia 25 w planie jest jedyny płatny abonament: TryHackMe Premium (miesięcznie, anulujesz w tyg. 52). Włącz go dopiero, gdy zaczynasz etap 3.
2. Sprawdź stan subkonta „Egzamin” — czy odkładanie idzie zgodnie z planem (cel: ok. 500 USD na voucher PNPT do tyg. 53).
### Blok 2
1. Przygotuj laboratorium: zaktualizuj Kali, zrób nowy snapshot, sprawdź połączenie VPN do HTB/THM.
2. Przejrzyj listę darmowych zasobów etapu 3 (HTB aktywne maszyny, VulnHub, GOAD, TCM na YouTube).
### Źródła
- strona: TryHackMe — plany | https://tryhackme.com/pricing
- lab: TryHackMe — Jr Penetration Tester path | https://tryhackme.com/path/outline/jrpenetrationtester
- strona: VulnHub | https://www.vulnhub.com
### Zapamiętaj
- Abonament włączasz dokładnie wtedy, gdy zaczynasz z niego korzystać — nie wcześniej.
- Snapshot Kali przed nowym etapem oszczędza nerwów.
### Zanotuj
- Stan oszczędności i gotowość laboratorium.

## Czw: CV i LinkedIn — pierwsza wersja
cel: Masz szkic CV i profil LinkedIn, które będziesz rozwijać do etapu pracy.
### Blok 1
1. Szkic CV (1 strona): umiejętności (web, Linux, Python, OWASP), projekty (flagowy + writeupy), platformy (THM/HTB rank), kształcenie.
2. Nie zmyślaj — opisuj, co faktycznie robiłeś. Linkuj do portfolio.
### Blok 2
1. Profil LinkedIn: nagłówek („Aspiring Penetration Tester | Web & Linux”), sekcja projektów, posty o nauce.
2. Zacznij budować sieć: obserwuj researcherów, komentuj merytorycznie.
### Źródła
- docs: CV dla cyberbezpieczeństwa (NCSC/poradniki) | https://www.youtube.com/results?search_query=cybersecurity+resume+junior+pentester
- strona: justjoin.it (zobacz wymagania ofert) | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
### Zapamiętaj
- CV buduj od pierwszego dnia, nie na końcu — łatwiej dopisywać na bieżąco.
- Prawdziwe projekty i rangi na platformach > puste deklaracje.
### Zanotuj
- Szkic CV i link do LinkedIn.
### Pytania
- zamknięte: Który wpis w CV juniora jest najmocniejszy?
  - „Skaner nagłówków HTTP w Pythonie, testy i CI, link do repo” *
  - „Pasjonat bezpieczeństwa, szybko się uczę, praca w zespole”
  - „Kali Linux, Burp Suite, nmap, Metasploit, Wireshark”
  - „Zaawansowana znajomość całego OWASP Top 10”
  - wyjaśnienie: Rekruter może kliknąć i sprawdzić. Lista narzędzi i przymiotniki niczego nie dowodzą.
  - po: Blok 1

## Sob: Zamknięcie etapu 2
cel: Świętujesz pokonanie bossa „Hydra Wstrzyknięć” i wchodzisz w etap 3 z planem.
### Blok 1
1. Otwórz Plan → Etap 2 → sprawdzian (boss). Odhacz punkty, które naprawdę potrafisz. Pokonaj bossa tylko uczciwie.
2. Przejrzyj wszystkie ściągi web i scal je w jeden indeks.
### Blok 2
1. Przeczytaj cele lekcji tygodnia 25 (eskalacja uprawnień Linux/Windows). Przygotuj konta i narzędzia.
2. Zaplanuj sesje na przyszły tydzień.
### Blok 3
1. Napisz krótkie podsumowanie etapu 2 na blogu: co umiesz, czego się nauczyłeś, co dalej.
2. Dziennik + commit wszystkiego.
### Źródła
- lab: HTB — aktywne maszyny (darmowe) | https://app.hackthebox.com
- docs: HackTricks — Linux Privilege Escalation | https://hacktricks.wiki/en/linux-hardening/linux-basics/linux-privilege-escalation/index.html
- film: Wprowadzenie do privesc | https://www.youtube.com/results?search_query=linux+privilege+escalation+for+beginners+tcm
### Zapamiętaj
- Koniec etapu 2 = masz solidne podstawy web i pierwsze portfolio. To realny próg zatrudnialności.
- W etap 3 wchodzisz z planem, kontami i narzędziami gotowymi wcześniej.
### Zanotuj
- Podsumowanie etapu 2 i plan wejścia w etap 3.
