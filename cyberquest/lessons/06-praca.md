# Tydzień 77: Przykładowy raport
pojęcia: raport pentestowy flagowy, zakres testu, streszczenie zarządcze, znaleziska, dowody, CVSS, rekomendacje, SysReptor, cel z LLM
film: Jak napisać profesjonalny raport z pentestu | https://www.youtube.com/results?search_query=how+to+write+professional+pentest+report
projekt: Rozpoczęty flagowy przykładowy raport (pełny test jednej aplikacji, najlepiej z LLM)

## Pon: Wybór celu i zakresu
cel: Wybierasz cel i definiujesz realistyczny zakres raportu.
### Blok 1
1. Wybierz cel treningowy do pełnego testu: własna aplikacja z LLM (najlepiej — łączy pentest i AI) albo celowo podatna aplikacja (Juice Shop + Twój RAG).
2. Zdefiniuj zakres, zasady, cele testu — tak jak w realnym zleceniu.
### Blok 2
1. Zaplanuj test: co testujesz (web, API, LLM), ile czasu, jakie dowody.
### Źródła
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Flagowy raport to Twój najmocniejszy dokument na rozmowie — wybierz cel, który pokaże pełnię umiejętności.
- Aplikacja z LLM jako cel wyróżnia raport na tle typowych.
### Zanotuj
- Cel, zakres i plan testu.
### Pytania
- zamknięte: Co musi być ustalone przed pierwszym testem?
  - Zakres, zasady i czas testu *
  - Lista znalezisk do raportu
  - Ocena CVSS każdej podatności
  - Data publikacji na blogu
  - wyjaśnienie: Zakres mówi, czego wolno dotknąć. Bez niego nawet dobry test może być naruszeniem prawa.
  - po: Blok 1

## Wt: Test — część 1 (web/API)
cel: Przeprowadzasz testy i zbierasz dowody.
### Blok 1
1. Pełny test web/API celu. Notatki na żywo, zrzuty, komendy.
### Blok 2
1. Dokumentuj każde znalezisko od razu (żądanie, dowód, wpływ).
### Źródła
- docs: OWASP WSTG | https://owasp.org/www-project-web-security-testing-guide/
- narzędzie: Burp Suite | https://portswigger.net/burp
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Dowody zbierane na żywo = raport prawie gotowy po teście.
### Zanotuj
- Znaleziska web/API z dowodami.

## Śr: Test — część 2 (LLM)
cel: Testujesz warstwę LLM celu.
### Blok 1
1. Test LLM: prompt injection, indirect/RAG, output handling, excessive agency. Zmapuj na OWASP LLM.
### Blok 2
1. Dokumentuj znaleziska LLM z dowodami.
### Źródła
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- lab: PortSwigger — Web LLM attacks | https://portswigger.net/web-security/llm-attacks
- docs: MITRE ATLAS | https://atlas.mitre.org
### Zapamiętaj
- Raport łączący klasyczny appsec i LLM pokazuje nowoczesny, pełny zakres kompetencji.
### Zanotuj
- Znaleziska LLM z dowodami.

## Czw: Struktura i streszczenie zarządcze
cel: Budujesz szkielet raportu i piszesz streszczenie dla zarządu.
### Blok 1
1. W SysReptor złóż szkielet: streszczenie, zakres, metodyka, znaleziska, ścieżka, rekomendacje, załączniki.
2. Napisz streszczenie zarządcze: 1 strona, język biznesu, najważniejsze ryzyka i rekomendacje.
### Blok 2
1. Uzupełnij metodykę i zakres.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- docs: PTES — reporting | http://www.pentest-standard.org
### Zapamiętaj
- Streszczenie zarządcze czyta decydent — bez żargonu, z naciskiem na ryzyko i koszt.
### Zanotuj
- Streszczenie zarządcze (wersja 1).
### Pytania
- zamknięte: Które zdanie pasuje do streszczenia zarządczego?
  - „Obca osoba mogła pobrać dane klientów. Naprawa zajmie ok. 2 dni.” *
  - „Endpoint zwraca kod 200 zamiast 403 dla cudzego tokenu.”
  - „Test wykonano w Burp Suite z domyślną konfiguracją.”
  - „Brakuje nagłówka CSP, a ciasteczko sesji nie ma ustawionej flagi SameSite.”
  - wyjaśnienie: Zarząd decyduje o ryzyku i koszcie. Szczegóły techniczne są w opisie znalezisk.
  - po: Blok 1

## Sob: Znaleziska w pełnym formacie
cel: Opisujesz wszystkie znaleziska profesjonalnie.
### Blok 1
1. Każde znalezisko: tytuł, severity (CVSS), opis, kroki, dowód, wpływ, rekomendacja, odniesienie (OWASP/ATLAS).
### Blok 2
1. Uporządkuj od najwyższego do najniższego severity.
### Blok 3
1. Dodaj diagram ścieżki ataku.
### Blok 4
1. Przegląd spójności. Zaznacz, co dokończyć w tygodniu 78.
### Źródła
- narzędzie: CVSS calculator | https://www.first.org/cvss/calculator/3.1
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: OWASP | https://owasp.org/www-project-top-ten/
### Zapamiętaj
- Konsekwentny format znalezisk i sortowanie po severity to znak profesjonalizmu.
### Zanotuj
- Lista znalezisk w pełnym formacie.
### Pytania
- zadanie: Znalezisko ma ocenę CVSS 8.1. Jaki to poziom?
  - odpowiedź: High
  - akceptuj: Wysoki || Wysokie || Wysoka
  - format: jedno słowo
  - wyjaśnienie: Low 0.1–3.9, Medium 4.0–6.9, High 7.0–8.9, Critical 9.0–10.0.
  - po: Blok 1
- otwarte: Z jakich części składa się pełny opis znaleziska?
  - odpowiedź: Tytuł, ocena (CVSS), opis, kroki odtworzenia, dowód, wpływ, rekomendacja i odniesienie, np. do OWASP.
  - po: Blok 1

# Tydzień 78: Przykładowy raport (2) — dopracowanie
pojęcia: rekomendacje, retest, jakość językowa, spójność, wersja publiczna (ocenzurowana), prezentacja, feedback
film: Co odróżnia dobry raport od świetnego | https://www.youtube.com/results?search_query=great+pentest+report+tips
projekt: Ukończony, dopracowany przykładowy raport (wersja publiczna do portfolio)

## Pon: Rekomendacje i priorytety
cel: Piszesz rekomendacje, które zespół może wdrożyć.
### Blok 1
1. Dla każdego znaleziska napisz konkretną, wykonalną rekomendację (nie „popraw”, lecz „zastosuj parametryzację zapytań”).
2. Dodaj priorytetyzację: co naprawić najpierw (wpływ × łatwość).
### Blok 2
1. Dodaj sekcję „quick wins” i „strategiczne”.
### Źródła
- docs: OWASP Cheat Sheets | https://cheatsheetseries.owasp.org
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Rekomendacja warta pieniędzy jest konkretna i wykonalna, z jasnym priorytetem.
### Zanotuj
- Rekomendacje + priorytety.
### Pytania
- zamknięte: Która rekomendacja jest najbardziej użyteczna?
  - „W module wyszukiwania użyj zapytań parametryzowanych” *
  - „Popraw bezpieczeństwo aplikacji i bazy danych”
  - „Przeszkol programistów z dobrych praktyk”
  - „Rozważ zakup lepszej zapory aplikacyjnej”
  - wyjaśnienie: Programista od razu wie, co i gdzie zmienić. Pozostałych nie da się odhaczyć jako zrobione.
  - po: Blok 1
- zamknięte: Co trafia do sekcji „quick wins”?
  - Poprawki o dużym wpływie i małym koszcie *
  - Poprawki, które wymagają nowej architektury
  - Znaleziska o najniższej ocenie CVSS
  - Znaleziska, których nie udało się potwierdzić
  - wyjaśnienie: Priorytet to wpływ razy łatwość. Duże zmiany opisujesz osobno, jako strategiczne.
  - po: Blok 2

## Wt: Jakość językowa i spójność
cel: Raport czyta się profesjonalnie i spójnie.
### Blok 1
1. Przejrzyj całość pod kątem języka: jeden styl, bez błędów, spójna terminologia.
2. Sprawdź, czy osoba spoza projektu zrozumie każdą sekcję.
### Blok 2
1. Poproś AI o korektę językową i o wskazanie niejasności (traktuj jak recenzenta).
### Źródła
- narzędzie: LanguageTool (korekta) | https://languagetool.org
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Niechlujny język podważa wiarygodność nawet świetnego testu — korekta to obowiązek.
### Zanotuj
- Lista poprawek językowych.

## Śr: Wersja publiczna i etyka
cel: Przygotowujesz ocenzurowaną wersję do portfolio.
### Blok 1
1. Usuń/zanonimizuj wszystko wrażliwe. Jeśli cel to realna aplikacja — upewnij się, że masz prawo publikować (własna aplikacja/lab = OK).
2. Dodaj notę „raport ćwiczeniowy na własnym/testowym środowisku”.
### Blok 2
1. Wyeksportuj PDF (SysReptor) i przygotuj do portfolio.
### Źródła
- docs: disclose.io | https://disclose.io
- narzędzie: SysReptor — export | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
### Zapamiętaj
- Publikuj tylko raporty z własnych/testowych środowisk albo za zgodą — etyka ponad efektem.
### Zanotuj
- Wersja publiczna raportu (PDF).
### Pytania
- zamknięte: Jak bezpiecznie ukryć hasło na zrzucie ekranu do raportu?
  - Zakryć pełnym prostokątem i zapisać jako nowy obraz *
  - Rozmyć lekko, żeby było widać układ ekranu
  - Położyć czarny kształt na zrzucie w edytowalnym pliku
  - Zmniejszyć zrzut, aż tekst będzie nieczytelny
  - wyjaśnienie: Rozmycie bywa odwracalne, a kształt w edytowalnym pliku można po prostu zdjąć.
  - po: Blok 1

## Czw: Prezentacja raportu
cel: Umiesz omówić raport ustnie (jak na spotkaniu z klientem/na rozmowie).
### Blok 1
1. Przygotuj 5-minutowe omówienie: kontekst, 3 najważniejsze ryzyka, rekomendacje, pytania.
2. Przećwicz na głos (nagraj się).
### Blok 2
1. Zapisz najczęstsze pytania, które mógłby zadać klient/rekruter, i odpowiedzi.
### Źródła
- film: Prezentacja wyników pentestu | https://www.youtube.com/results?search_query=presenting+pentest+findings+to+client
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Umiejętność opowiedzenia raportu bywa ważniejsza niż sam raport — ćwicz prezentację.
### Zanotuj
- Scenariusz omówienia + typowe pytania.
### Pytania
- otwarte: Jak ułożysz 5-minutowe omówienie raportu?
  - odpowiedź: Kontekst (co i po co było testowane), trzy najważniejsze ryzyka, co naprawić najpierw, a na końcu czas na pytania.
  - po: Blok 1

## Sob: Publikacja i domknięcie raportu
cel: Flagowy raport jest w portfolio i na blogu.
### Blok 1
1. Dodaj raport (wersja publiczna) do zakładki Portfolio i na blog, z krótkim wprowadzeniem.
### Blok 2
1. Zbierz feedback (Discord/znajomi z branży) i zanotuj uwagi.
### Blok 3
1. Zaktualizuj CV: „Flagowy raport z testu aplikacji (web + LLM)”.
### Blok 4
1. „Umiem po tygodniu”: pełny, profesjonalny raport. Przeczytaj cele tygodnia 79.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: GitHub Pages | https://pages.github.com
- docs: disclose.io | https://disclose.io
### Zapamiętaj
- Flagowy raport to dowód, że umiesz nie tylko znaleźć, ale i zakomunikować — kluczowe w zawodzie.
### Zanotuj
- Link do opublikowanego raportu (Portfolio).

# Tydzień 79: Przykładowy raport (3) — drugi raport i szablon
pojęcia: powtarzalność raportowania, biblioteka szablonów, drugi raport (inny typ celu), automatyzacja raportu, spójny branding
film: Szablony raportów pentestowych | https://www.youtube.com/results?search_query=pentest+report+template+sysreptor
projekt: Drugi raport (inny cel) + dopracowana biblioteka szablonów

## Pon: Drugi cel i szybki test
cel: Testujesz drugi, inny typ celu dla różnorodności portfolio.
### Blok 1
1. Wybierz inny cel (np. maszyna z infrastrukturą/AD albo API). Przeprowadź test z dokumentacją.
### Blok 2
1. Zbierz dowody.
### Źródła
- lab: HTB | https://app.hackthebox.com
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Dwa raporty o różnych celach (web+LLM oraz infra/AD) pokazują pełne spektrum.
### Zanotuj
- Znaleziska drugiego celu.

## Wt: Szybki raport z szablonu
cel: Piszesz drugi raport szybciej dzięki szablonowi.
### Blok 1
1. Użyj szablonu z biblioteki; wklej gotowe opisy typowych podatności i dostosuj.
2. Zmierz czas — powinno iść znacznie szybciej niż pierwszy raport.
### Blok 2
1. Dopracuj szablon na podstawie tego, czego brakowało.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- docs: OWASP Cheat Sheets | https://cheatsheetseries.owasp.org
### Zapamiętaj
- Szablon + biblioteka opisów zamieniają raport z udręki w rutynę.
### Zanotuj
- Czas raportu i ulepszenia szablonu.

## Śr: Biblioteka opisów podatności
cel: Masz gotowe, wysokiej jakości opisy typowych podatności.
### Blok 1
1. Zbierz opisy 15 najczęstszych podatności (web, API, infra, AD, LLM): opis, wpływ, rekomendacja, odniesienia.
2. Trzymaj w SysReptor/repo jako bibliotekę wielokrotnego użytku.
### Blok 2
1. Dodaj warianty severity i kontekstu.
### Źródła
- docs: OWASP Cheat Sheets | https://cheatsheetseries.owasp.org
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Biblioteka opisów to Twój kapitał — raporty piszesz szybciej i spójniej przez całą karierę.
### Zanotuj
- Lista opisów w bibliotece.
### Pytania
- zamknięte: Wklejasz do raportu gotowy opis z biblioteki. Co musisz dopisać za każdym razem?
  - Kroki, dowód i wpływ dla tego systemu *
  - Tylko nazwę klienta i datę testu
  - Nic, bo opis jest już sprawdzony
  - Nową definicję tej podatności
  - wyjaśnienie: Biblioteka oszczędza pisanie teorii. Klient płaci za to, co dotyczy jego systemu.
  - po: Blok 1

## Czw: Branding i prezentacja materiałów
cel: Twoje dokumenty wyglądają spójnie i profesjonalnie.
### Blok 1
1. Ustal prosty, spójny branding raportów (okładka, nagłówki, kolory, stopka). Nic krzykliwego — czytelność.
2. Zastosuj w obu raportach.
### Blok 2
1. Upewnij się, że PDF-y są czytelne i lekkie.
### Źródła
- narzędzie: SysReptor — design | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- narzędzie: draw.io | https://app.diagrams.net
### Zapamiętaj
- Spójny, czytelny branding buduje profesjonalny wizerunek bez zbędnej ozdobności.
### Zanotuj
- Twój standard brandingu raportów.

## Sob: Dwa raporty w portfolio
cel: Masz dwa dopracowane raporty jako flagowe eksponaty.
### Blok 1
1. Dodaj drugi raport (wersja publiczna) do portfolio.
### Blok 2
1. Napisz krótkie wprowadzenia do obu (co pokazują).
### Blok 3
1. Zaktualizuj CV/LinkedIn.
### Blok 4
1. „Umiem po tygodniu”: szybkie, spójne raportowanie. Przeczytaj cele tygodnia 80.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: GitHub Pages | https://pages.github.com
- strona: justjoin.it | https://justjoin.it
### Zapamiętaj
- Dwa różne raporty + biblioteka szablonów = gotowość do realnej pracy raportowej.
### Zanotuj
- Dwa raporty w portfolio.

# Tydzień 80: Przykładowy raport (4) — domknięcie i portfolio zawodowe
pojęcia: finalne portfolio, selekcja najlepszych prac, spójna narracja kariery, przygotowanie do aplikowania, strona-wizytówka
film: Portfolio, które dostaje pracę | https://www.youtube.com/results?search_query=cybersecurity+portfolio+that+gets+job
projekt: Kompletne, uporządkowane portfolio zawodowe gotowe do wysyłania

## Pon: Audyt całego portfolio
cel: Przeglądasz wszystko i wybierasz najlepsze prace.
### Blok 1
1. Przejrzyj zakładkę Portfolio i cały GitHub/blog. Oceń każdy element: pokazuje umiejętność? aktualny? czytelny?
2. Wybierz „top 6”: raporty, projekty (narzędzia, lab AD, AI security), writeupy.
### Blok 2
1. Ukryj/usuń słabe rzeczy. Dokończ prawie-gotowe.
### Źródła
- docs: Make a README | https://www.makeareadme.com
- docs: GitHub profile | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
- film: Portfolio review | https://www.youtube.com/results?search_query=junior+security+portfolio+review
### Zapamiętaj
- Rekruter patrzy 30 sekund — pokaż 6 najlepszych rzeczy, nie wszystko.
### Zanotuj
- Twoje „top 6” prac.
### Pytania
- zamknięte: Masz 20 rzeczy w portfolio. Ile pokazujesz rekruterowi na początku?
  - Około sześciu najlepszych *
  - Wszystkie, od najnowszej do najstarszej
  - Jedną, żeby nie rozpraszać uwagi
  - Wszystkie, pogrupowane według użytych narzędzi
  - wyjaśnienie: Rekruter patrzy kilkadziesiąt sekund. Słaby element obniża ocenę całości.
  - po: Blok 1

## Wt: Strona-wizytówka
cel: Masz jedną stronę zbierającą kim jesteś i co potrafisz.
### Blok 1
1. Zbuduj prostą stronę (GitHub Pages): o mnie, umiejętności, top 6 projektów, certyfikat PNPT, kontakt.
2. Link do bloga i GitHuba.
### Blok 2
1. Zadbaj o czytelność na telefonie i szybkie ładowanie.
### Źródła
- docs: GitHub Pages | https://pages.github.com
- narzędzie: Szablony stron (np. Jekyll) | https://jekyllrb.com
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Jedna strona-wizytówka ułatwia rekruterowi ocenę w minutę.
### Zanotuj
- Link do strony-wizytówki.

## Śr: Spójna narracja kariery
cel: Twoje materiały opowiadają jedną, spójną historię.
### Blok 1
1. Napisz „historię”: od zera, przez web, infrastrukturę, AD, certyfikat, do AI security. Jedno zdanie-motyw przewodni.
2. Upewnij się, że CV, LinkedIn, strona i blog mówią to samo.
### Blok 2
1. Dopasuj nagłówki i opisy do tej narracji.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- film: Personal branding w IT security | https://www.youtube.com/results?search_query=personal+branding+cybersecurity
### Zapamiętaj
- Spójna narracja (pentester + AI security) jest łatwiejsza do zapamiętania przez rekrutera.
### Zanotuj
- Twoja narracja kariery w 3 zdaniach.

## Czw: Materiały aplikacyjne
cel: Masz gotowy zestaw do wysyłania.
### Blok 1
1. Finalne CV (1–2 strony), list motywacyjny-szablon (do personalizacji), lista linków (portfolio, GitHub, certyfikat).
2. Przygotuj wersje PL i EN, jeśli celujesz też w oferty EN.
### Blok 2
1. Poproś o feedback (mentor/Discord) i nanieś poprawki.
### Źródła
- film: CV junior pentester | https://www.youtube.com/results?search_query=junior+penetration+tester+resume
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
### Zapamiętaj
- Gotowy, dopracowany zestaw aplikacyjny pozwala szybko reagować na oferty.
### Zanotuj
- Zestaw aplikacyjny (CV, list, linki).

## Sob: Pokonanie bossa raportu i start aplikowania
cel: Zamykasz blok raportu i wchodzisz w fazę szukania pracy.
### Blok 1
1. Otwórz Plan → Etap 6 → sprawdzian (częściowo: „gotowy przykładowy raport”). Odhacz, co zrobione.
### Blok 2
1. Zrób listę 10 firm/ofert do aplikowania w tygodniu 81.
### Blok 3
1. Wpis blogowy: „Moje portfolio po roku+ nauki”.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 81.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Masz certyfikat, 2 raporty, projekty, lab i AI security — jesteś gotów aplikować.
### Zanotuj
- Lista 10 celów aplikacyjnych.

# Tydzień 81: Aplikowanie i rozmowy
pojęcia: strategia aplikowania, dopasowanie CV do oferty, ATS, tracking aplikacji, networking, LinkedIn, wiadomości do rekruterów
film: Jak szukać pierwszej pracy w cyber | https://www.youtube.com/results?search_query=how+to+get+first+cybersecurity+job
projekt: Wysłane pierwsze aplikacje + system śledzenia (tracker)

## Pon: Strategia i tracker aplikacji
cel: Masz plan aplikowania i sposób śledzenia postępów.
### Blok 1
1. Zbuduj tracker (arkusz): firma, rola, data, status, kontakt, notatki.
2. Strategia: ilość (regularnie) + jakość (dopasowanie). Cel: X aplikacji/tydzień.
### Blok 2
1. Wyselekcjonuj pierwsze 5 ofert i dopasuj CV do każdej (słowa kluczowe z ogłoszenia).
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- film: Job search strategy | https://www.youtube.com/results?search_query=cybersecurity+job+search+strategy
### Zapamiętaj
- Dopasowanie CV do oferty (słowa kluczowe) przechodzi przez filtry ATS i rekrutera.
- Tracker utrzymuje porządek i motywację.
### Zanotuj
- Tracker + pierwsze dopasowania CV.
### Pytania
- zamknięte: Jak dopasowujesz CV do ogłoszenia?
  - Używasz słów z ogłoszenia tam, gdzie są prawdziwe *
  - Wklejasz całe ogłoszenie białą czcionką
  - Dopisujesz wszystkie wymagane technologie
  - Wysyłasz wszędzie to samo CV, ale z innym zdjęciem
  - wyjaśnienie: Filtr i rekruter szukają tych samych słów. Zmyślone wyjdą na rozmowie technicznej.
  - po: Blok 2

## Wt: Pierwsze aplikacje
cel: Wysyłasz pierwsze dopracowane aplikacje.
### Blok 1
1. Wyślij 3–5 aplikacji z dopasowanym CV i krótkim, spersonalizowanym listem.
2. Zapisz w trackerze.
### Blok 2
1. Dla każdej zapisz, czego wymaga rola — to kieruje dalszą nauką.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- strona: LinkedIn Jobs | https://www.linkedin.com/jobs/
### Zapamiętaj
- Lepiej 5 dopasowanych aplikacji niż 50 wysłanych „na kopię” — jakość wygrywa.
### Zanotuj
- Wysłane aplikacje + wymagania ról.

## Śr: Networking i LinkedIn
cel: Budujesz kontakty, które zwiększają szanse.
### Blok 1
1. Napisz do 3 osób z branży (nie o pracę od razu — o radę/ciekawy wpis). Buduj relacje.
2. Opublikuj post pokazujący projekt (np. demo AI security).
### Blok 2
1. Dołącz/aktywizuj się w społecznościach (Discord, lokalne meetupy, OWASP chapter).
### Źródła
- strona: LinkedIn | https://www.linkedin.com
- strona: OWASP Chapters | https://owasp.org/chapters/
- film: Networking w cyber | https://www.youtube.com/results?search_query=networking+for+cybersecurity+jobs
### Zapamiętaj
- Wiele pierwszych prac przychodzi przez kontakty, nie przez formularz — inwestuj w relacje.
### Zanotuj
- Kontakty nawiązane + post.

## Czw: Maszyna/projekt dla formy
cel: Nie tracisz formy technicznej w trakcie szukania pracy.
### Blok 1
1. Jedna maszyna albo mały postęp w projekcie AI security.
### Blok 2
1. Krótki writeup/commit.
### Źródła
- lab: HTB | https://app.hackthebox.com
- strona: huntr | https://huntr.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Forma techniczna w trakcie szukania pracy = pewność siebie na rozmowach.
### Zanotuj
- Co zrobiłeś dla formy.

## Sob: Przegląd tygodnia aplikacji
cel: Analizujesz skuteczność i poprawiasz podejście.
### Blok 1
1. Przejrzyj tracker: ile wysłane, ile odpowiedzi. Co poprawić w CV/liście?
### Blok 2
1. Zaplanuj kolejne aplikacje i ewentualne poprawki materiałów.
### Blok 3
1. Powtórka: przejrzyj fiszki techniczne (nie zapomnij podstaw przed rozmowami).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 82.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Aplikowanie to proces iteracyjny — analizuj odpowiedzi i poprawiaj materiały.
### Zanotuj
- Wnioski z tygodnia aplikacji.
### Pytania
- otwarte: Dziesięć wysłanych aplikacji i zero odpowiedzi. Co sprawdzasz?
  - odpowiedź: Czy CV pasuje do tych ofert, czy najważniejsze rzeczy są na górze i czy linki działają. Zmieniam jedną rzecz naraz i porównuję wyniki w trackerze.
  - po: Blok 1

# Tydzień 82: Aplikowanie i rozmowy (2) — przygotowanie do rozmów
pojęcia: rodzaje rozmów (HR, techniczna, praktyczna), typowe pytania, STAR, pytania techniczne, zadania praktyczne, autoprezentacja
film: Rozmowa na pentestera — czego się spodziewać | https://www.youtube.com/results?search_query=penetration+tester+interview+questions
projekt: Baza pytań i odpowiedzi + przećwiczona autoprezentacja

## Pon: Autoprezentacja i rozmowa HR
cel: Masz dopracowane „opowiedz o sobie” i odpowiedzi HR.
### Blok 1
1. Napisz i przećwicz 2-minutowe „opowiedz o sobie” (narracja kariery z tygodnia 80).
2. Przygotuj odpowiedzi na typowe HR: dlaczego cyber, dlaczego ta firma, mocne/słabe strony, oczekiwania.
### Blok 2
1. Nagraj się i popraw.
### Źródła
- film: Rozmowa HR w IT | https://www.youtube.com/results?search_query=tech+hr+interview+tell+me+about+yourself
- strona: justjoin.it | https://justjoin.it
- metoda: STAR | https://www.youtube.com/results?search_query=star+method+interview
### Zapamiętaj
- „Opowiedz o sobie” to Twoja wyćwiczona narracja — nie improwizuj.
- Metoda STAR (Sytuacja–Zadanie–Akcja–Rezultat) porządkuje odpowiedzi behawioralne.
### Zanotuj
- Autoprezentacja + odpowiedzi HR.
### Pytania
- otwarte: Co oznacza STAR i kiedy z tego korzystasz?
  - odpowiedź: Sytuacja, Zadanie, Akcja, Rezultat. Układam tak odpowiedź na pytania typu „opowiedz o sytuacji, gdy…”.
  - po: Blok 1

## Wt: Pytania techniczne — web i sieci
cel: Odpowiadasz pewnie na typowe pytania techniczne (web/sieci).
### Blok 1
1. Przygotuj odpowiedzi: jak działa SQLi/XSS/SSRF, co to CSRF, jak działa HTTPS/TLS, model OSI, co robisz po `nmap`.
2. Ćwicz tłumaczenie prosto (jakbyś uczył) — to robi wrażenie.
### Blok 2
1. Mock: poproś AI, żeby zadawało pytania techniczne web/sieci i oceniało odpowiedzi.
### Źródła
- docs: OWASP Top 10 | https://owasp.org/www-project-top-ten/
- film: Pytania techniczne pentest | https://www.youtube.com/results?search_query=junior+pentester+technical+interview+questions
- docs: PortSwigger | https://portswigger.net/web-security
### Zapamiętaj
- Umiejętność prostego wytłumaczenia podatności > wyrecytowanie definicji.
### Zanotuj
- Baza pytań web/sieci + odpowiedzi.

## Śr: Pytania techniczne — infra, AD, LLM
cel: Odpowiadasz na pytania o infrastrukturę, AD i AI security.
### Blok 1
1. Przygotuj: eskalacja Linux/Windows, Kerberoasting, jak przejąć domenę, co to BloodHound; prompt injection, OWASP LLM, jak zabezpieczyć agenta.
2. Ćwicz zwięzłe, konkretne odpowiedzi z przykładem z własnych projektów.
### Blok 2
1. Mock techniczny AD/LLM z AI.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- film: AD interview questions | https://www.youtube.com/results?search_query=active+directory+security+interview+questions
### Zapamiętaj
- Odwołuj się do własnych projektów (lab AD, demo LLM) — konkret przekonuje.
### Zanotuj
- Baza pytań infra/AD/LLM + odpowiedzi.

## Czw: Zadania praktyczne i live hacking
cel: Przygotowujesz się do praktycznej części rozmowy.
### Blok 1
1. Niektóre firmy dają maszynę/CTF na żywo albo zadanie domowe. Przećwicz „myślenie na głos” na maszynie (tłumacz każdy krok).
2. Przygotuj środowisko (Kali snapshot) na wypadek zadania.
### Blok 2
1. Zrób maszynę, komentując na głos jak na rozmowie.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: Live technical interview hacking | https://www.youtube.com/results?search_query=live+hacking+technical+interview
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Na zadaniu praktycznym liczy się metoda i komunikacja, nie tylko wynik — mów, co i czemu robisz.
### Zanotuj
- Notatki z ćwiczenia „myślenia na głos”.
### Pytania
- zamknięte: Zadanie na rozmowie stanęło w miejscu. Co robisz?
  - Mówisz, co wiesz, czego nie wiesz i co sprawdzisz dalej *
  - Pracujesz w ciszy, dopóki nie znajdziesz pełnego rozwiązania
  - Przepraszasz i prosisz o łatwiejsze zadanie
  - Uruchamiasz wszystkie skanery naraz
  - wyjaśnienie: Oceniają sposób myślenia. Cisza nie daje im nic do oceny.
  - po: Blok 1

## Sob: Mock interview pełny
cel: Przechodzisz pełną próbną rozmowę.
### Blok 1
1. Poproś kogoś (mentor/Discord/AI) o pełny mock: HR + techniczna + pytania do firmy.
### Blok 2
1. Zbierz feedback i wypisz 3 rzeczy do poprawy.
### Blok 3
1. Przygotuj pytania, które Ty zadasz firmie (o zespół, rozwój, projekty).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 83.
### Źródła
- film: Mock interview cybersecurity | https://www.youtube.com/results?search_query=cybersecurity+mock+interview
- strona: justjoin.it | https://justjoin.it
- metoda: STAR | https://www.youtube.com/results?search_query=star+method+examples
### Zapamiętaj
- Mock interview redukuje stres i ujawnia luki — przećwicz przed prawdziwą rozmową.
- Dobre pytania do firmy pokazują zaangażowanie.
### Zanotuj
- Feedback z mocka + pytania do firmy.
### Pytania
- otwarte: Podaj dwa pytania, które zadasz firmie na rozmowie.
  - odpowiedź: Np. „Kto będzie mnie wprowadzał przez pierwsze miesiące?” i „Jak wygląda typowy projekt i ile czasu jest na raport?”.
  - po: Blok 3

# Tydzień 83: Aplikowanie i rozmowy (3) — intensywne aplikowanie
cel: Zwiększasz liczbę aplikacji i utrzymujesz formę oraz kontakty.
pojęcia: wolumen aplikacji, personalizacja, follow-up, odrzucenia, nauka z rozmów, utrzymanie formy
film: Radzenie sobie z odrzuceniami | https://www.youtube.com/results?search_query=dealing+with+job+rejection+tech
projekt: Zwiększony wolumen aplikacji + analiza odpowiedzi

## Pon: Kolejna fala aplikacji
cel: Wysyłasz kolejne dopasowane aplikacje.
### Blok 1
1. 5 nowych aplikacji z personalizacją. Zapisz w trackerze.
### Blok 2
1. Follow-up do wcześniejszych (uprzejme przypomnienie po ~tygodniu).
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- strona: LinkedIn Jobs | https://www.linkedin.com/jobs/
### Zapamiętaj
- Follow-up pokazuje zainteresowanie i czasem odblokowuje odpowiedź.
### Zanotuj
- Nowe aplikacje + follow-upy.
### Pytania
- zamknięte: Kiedy przypominasz się po wysłaniu aplikacji?
  - Po około tygodniu, jedną krótką wiadomością *
  - Następnego dnia, telefonem do osoby z rekrutacji
  - Codziennie, aż ktoś odpowie
  - Nigdy, bo to źle wygląda
  - wyjaśnienie: Jedno uprzejme przypomnienie pokazuje zainteresowanie. Kilka zaczyna przeszkadzać.
  - po: Blok 2

## Wt: Nauka z rozmów/odpowiedzi
cel: Każda interakcja Cię ulepsza.
### Blok 1
1. Przeanalizuj odpowiedzi/rozmowy: jakie pytania się powtarzają? Czego brakowało?
2. Zaktualizuj bazę pytań i materiały.
### Blok 2
1. Douczenie słabego tematu z rozmów (1 lab/maszyna).
### Źródła
- film: Interview debrief | https://www.youtube.com/results?search_query=post+interview+debrief+improve
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Powtarzające się pytania pokazują, co doszlifować — traktuj rozmowy jak dane.
### Zanotuj
- Wnioski + douczony temat.

## Śr: Forma techniczna
cel: Utrzymujesz ostrość techniczną.
### Blok 1
1. Maszyna/CTF albo postęp w projekcie.
### Blok 2
1. Writeup/commit.
### Źródła
- lab: HTB | https://app.hackthebox.com
- ctf: Crucible | https://app.dreadnode.io
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Regularna praktyka utrzymuje pewność siebie w trakcie długiego szukania pracy.
### Zanotuj
- Co zrobiłeś dla formy.

## Czw: Networking ciąg dalszy
cel: Rozbudowujesz sieć kontaktów.
### Blok 1
1. Kolejne 3 kontakty/rozmowy. Udział w społeczności (odpowiedz komuś, podziel się wiedzą).
2. Post pokazujący kolejny projekt/writeup.
### Blok 2
1. Sprawdź oferty polecane przez kontakty.
### Źródła
- strona: LinkedIn | https://www.linkedin.com
- strona: OWASP Chapters | https://owasp.org/chapters/
- strona: Discord THM/HTB | https://tryhackme.com
### Zapamiętaj
- Dawanie wartości społeczności (pomoc, wiedza) przyciąga okazje.
### Zanotuj
- Nowe kontakty i okazje.

## Sob: Przegląd i regeneracja
cel: Analizujesz postęp i dbasz o siebie.
### Blok 1
1. Przegląd trackera i strategii. Co działa, co zmienić?
### Blok 2
1. Zadbaj o regenerację — szukanie pracy bywa wyczerpujące. Rozważ „Pauzę”, jeśli trzeba.
### Blok 3
1. Powtórka fiszek.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 84.
### Źródła
- film: Job search burnout | https://www.youtube.com/results?search_query=job+search+burnout+tips
- strona: justjoin.it | https://justjoin.it
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Szukanie pracy to maraton — regeneracja utrzymuje Cię w grze.
### Zanotuj
- Korekty strategii + plan regeneracji.

# Tydzień 84: Aplikowanie i rozmowy (4) — rozmowy w toku
cel: Prowadzisz rozmowy, uczysz się z nich i dalej aplikujesz.
pojęcia: prowadzenie rozmów, negocjacje (wstęp), oferty, przygotowanie do konkretnej firmy, research firmy
film: Negocjacje wynagrodzenia junior | https://www.youtube.com/results?search_query=salary+negotiation+junior+tech
projekt: Przygotowanie pod konkretne rozmowy + ewentualne oferty

## Pon: Research firm z rozmów
cel: Przygotowujesz się pod konkretne firmy.
### Blok 1
1. Dla firm, z którymi masz rozmowy: zbadaj czym się zajmują, stack, zespół, ostatnie newsy.
2. Przygotuj spersonalizowane pytania i powiązania z Twoimi projektami.
### Blok 2
1. Dopasuj narrację do profilu firmy (np. firma robi produkty AI → podkreśl AI security).
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- strona: LinkedIn | https://www.linkedin.com
### Zapamiętaj
- Research firmy pokazuje zaangażowanie i pozwala dopasować przekaz.
### Zanotuj
- Notatki o firmach + pytania.
### Pytania
- otwarte: Czego dowiadujesz się o firmie przed rozmową?
  - odpowiedź: Czym się zajmuje i komu to sprzedaje, jakiej technologii używa, co się u niej ostatnio działo i który mój projekt najlepiej do tego pasuje.
  - po: Blok 1

## Wt: Rozmowa techniczna — powtórka celowana
cel: Szlifujesz tematy pod konkretną rozmowę.
### Blok 1
1. Pod stack/profil firmy powtórz odpowiednie tematy (web / infra / AD / LLM).
2. Mock pod ten profil.
### Blok 2
1. Przygotuj 2–3 historie sukcesu (STAR) pasujące do roli.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- metoda: STAR | https://www.youtube.com/results?search_query=star+method+examples
### Zapamiętaj
- Celowana powtórka pod profil firmy > ogólne przygotowanie.
### Zanotuj
- Tematy + historie STAR.

## Śr: Forma i projekt
cel: Utrzymujesz praktykę.
### Blok 1
1. Maszyna/projekt.
### Blok 2
1. Writeup/commit.
### Źródła
- lab: HTB | https://app.hackthebox.com
- strona: huntr | https://huntr.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Praktyka w tle rozmów = spokój i pewność.
### Zanotuj
- Co zrobiłeś.

## Czw: Negocjacje i oferty (wstęp)
cel: Rozumiesz podstawy ofert i negocjacji.
### Blok 1
1. Poznaj widełki dla juniora (justjoin.it/No Fluff Jobs pokazują zakresy). Zrozum składniki oferty (umowa, benefity, rozwój).
2. Przygotuj się: co jest dla Ciebie ważne poza pensją (mentoring, projekty, zdalność).
3. Porównując umowy, pamiętaj: płatny urlop z mocy prawa daje umowa o pracę. Na B2B i zleceniu wlicz urlop i składki w stawkę.
### Blok 2
1. Przećwicz grzeczną rozmowę o widełkach.
2. Znaj swoje prawa: od 24 grudnia 2025 firma nie może pytać, ile zarabiasz teraz ani ile zarabiałeś wcześniej, i musi podać kwotę albo widełki najpóźniej przed podpisaniem umowy o pracę. O Twoje oczekiwania może zapytać.
### Źródła
- strona: No Fluff Jobs (widełki) | https://nofluffjobs.com
- strona: justjoin.it | https://justjoin.it
- strona: Jawność wynagrodzeń w rekrutacji (Zielona Linia) | https://zielonalinia.gov.pl/nowelizacja-kodeksu-pracy-jawnosc-wynagrodzen-i-rownosc-szans/
- film: Negocjacje junior | https://www.youtube.com/results?search_query=junior+developer+salary+negotiation
### Zapamiętaj
- Dla pierwszej pracy rozwój i mentoring bywają cenniejsze niż maksymalna pensja.
### Zanotuj
- Twoje priorytety w ofercie + widełki.
### Pytania
- zamknięte: Rekruter pyta, ile zarabiasz teraz. Co o tym mówi Kodeks pracy?
  - Nie wolno mu o to pytać *
  - Musisz odpowiedzieć zgodnie z prawdą
  - Może pytać, ale tylko na piśmie
  - Może pytać, jeśli podał widełki
  - wyjaśnienie: Zakaz działa od 24 grudnia 2025. Możesz spokojnie przejść do swoich oczekiwań.
  - po: Blok 2
- zamknięte: Która umowa z mocy prawa daje płatny urlop?
  - Umowa o pracę *
  - Umowa zlecenie
  - Kontrakt B2B
  - Umowa o dzieło
  - wyjaśnienie: Na B2B i zleceniu urlop masz tylko wtedy, gdy wpiszesz go do umowy. Porównuj oferty z tym w głowie.
  - po: Blok 1

## Sob: Przegląd i plan
cel: Analizujesz postęp rozmów i planujesz dalej.
### Blok 1
1. Przegląd trackera i rozmów. Co dalej dla każdej?
### Blok 2
1. Kolejne aplikacje, jeśli trzeba.
### Blok 3
1. Powtórka fiszek + forma.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 85.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Prowadź proces aktywnie: każda rozmowa ma następny krok.
### Zanotuj
- Status rozmów + plan.

# Tydzień 85: Aplikowanie i rozmowy (5) — wytrwałość i rozwój
cel: Utrzymujesz momentum, rozwijasz się i reagujesz na rynek.
pojęcia: wytrwałość, dywersyfikacja ról (pentest/appsec/SOC/AI), staże i junior roles, open source, widoczność
film: Alternatywne ścieżki wejścia do cyber | https://www.youtube.com/results?search_query=entry+level+cybersecurity+roles+paths
projekt: Rozszerzenie zakresu aplikacji + wkład open source

## Pon: Dywersyfikacja ról
cel: Rozszerzasz pole poszukiwań o pokrewne role.
### Blok 1
1. Rozważ: junior pentester, AppSec, SOC/blue (masz lab z detekcją!), AI security, security engineer.
2. Dopasuj CV do 2 dodatkowych typów ról.
### Blok 2
1. Wyślij aplikacje w nowych kategoriach.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- film: Cyber career paths | https://www.youtube.com/results?search_query=cybersecurity+career+paths+entry+level
### Zapamiętaj
- Pokrewne role (AppSec, blue, AI security) poszerzają szanse — masz do nich kompetencje.
### Zanotuj
- Nowe kategorie ról + aplikacje.

## Wt: Wkład open source
cel: Budujesz widoczność przez kontrybucje.
### Blok 1
1. Znajdź projekt security (narzędzie, dokumentacja, reguły Sigma, szablon SysReptor) i zrób mały wkład (poprawka, dokumentacja, test).
2. To realne doświadczenie i widoczność dla rekruterów.
### Blok 2
1. Udokumentuj wkład w CV/portfolio.
### Źródła
- repo: Sigma | https://github.com/SigmaHQ/sigma
- repo: PayloadsAllTheThings | https://github.com/swisskyrepo/PayloadsAllTheThings
- docs: First Contributions | https://github.com/firstcontributions/first-contributions
### Zapamiętaj
- Wkład open source to dowód umiejętności i zaangażowania — docenią go rekruterzy.
### Zanotuj
- Twój wkład open source.

## Śr: Forma i nowy temat
cel: Rozwijasz się technicznie, nie stoisz w miejscu.
### Blok 1
1. Naucz się czegoś nowego z listy „na przyszłość” (np. chmura/kontenery security) — 1 lab/pokój.
### Blok 2
1. Notatka/writeup.
### Źródła
- lab: TryHackMe — Cloud/Containers | https://tryhackme.com
- docs: HackTricks — Cloud | https://cloud.hacktricks.wiki
- film: Cloud security basics | https://www.youtube.com/results?search_query=cloud+security+for+pentesters+basics
### Zapamiętaj
- Ciągły rozwój (np. chmura, kontenery) zwiększa zatrudnialność i pewność siebie.
### Zanotuj
- Nowy temat + notatka.

## Czw: Widoczność i treści
cel: Zwiększasz zasięg swojej marki.
### Blok 1
1. Opublikuj wartościowy wpis/wątek (np. „5 rzeczy o prompt injection, których nie wiedziałem”).
2. Udostępnij projekt na forach/Discordach (zgodnie z zasadami).
### Blok 2
1. Odpowiedz na pytania innych — buduj reputację.
### Źródła
- strona: LinkedIn | https://www.linkedin.com
- strona: Twitter/X infosec | https://x.com
- strona: dev.to / blog | https://dev.to
### Zapamiętaj
- Regularne, wartościowe treści budują markę, która przyciąga oferty.
### Zanotuj
- Opublikowany wpis + zasięg.

## Sob: Przegląd i wytrwałość
cel: Analizujesz i utrzymujesz motywację.
### Blok 1
1. Przegląd trackera i strategii.
### Blok 2
1. Przypomnij sobie, jak daleko zaszedłeś (od tygodnia 0!). To motywuje w trudnym okresie.
### Blok 3
1. Forma + fiszki.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 86.
### Źródła
- film: Staying motivated job search | https://www.youtube.com/results?search_query=staying+motivated+during+job+search
- strona: justjoin.it | https://justjoin.it
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Wytrwałość wygrywa — większość osób rezygnuje tuż przed sukcesem.
### Zanotuj
- Refleksja + plan.

# Tydzień 86: Aplikowanie i rozmowy (6) — finalizacja i decyzje
cel: Finalizujesz procesy rekrutacyjne i podejmujesz decyzje.
pojęcia: oferty, porównanie ofert, decyzja, onboarding (przygotowanie), ciągłość nauki w pracy, plan pierwszych 90 dni
film: Pierwsze 90 dni w nowej pracy | https://www.youtube.com/results?search_query=first+90+days+new+cybersecurity+job
projekt: Decyzja o ofercie / kontynuacja + plan rozwoju na pracę

## Pon: Finalizacja procesów
cel: Domykasz aktywne rekrutacje.
### Blok 1
1. Dla każdej aktywnej rozmowy ustal następny krok i termin. Dopytaj o status tam, gdzie cisza.
### Blok 2
1. Przygotuj się do końcowych etapów (druga rozmowa, zadanie).
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- film: Final interview tips | https://www.youtube.com/results?search_query=final+round+interview+tips
### Zapamiętaj
- Aktywnie domykaj procesy — jasny następny krok przy każdej rozmowie.
### Zanotuj
- Status finalny każdej rekrutacji.

## Wt: Porównanie ofert (jeśli są)
cel: Oceniasz oferty racjonalnie.
### Blok 1
1. Jeśli masz ofertę(y): porównaj wg swoich priorytetów (rozwój, mentoring, projekty, pensja, zdalność).
2. Jeśli nie — analizuj, co poprawić, i aplikuj dalej (to normalne, że trwa).
### Blok 2
1. Przygotuj grzeczną odpowiedź (akceptacja/negocjacja/podziękowanie).
### Źródła
- film: Evaluating job offers | https://www.youtube.com/results?search_query=how+to+evaluate+tech+job+offer
- strona: No Fluff Jobs | https://nofluffjobs.com
- strona: justjoin.it | https://justjoin.it
### Zapamiętaj
- Oceniaj ofertę całościowo — pierwsza praca ma uczyć i otwierać drzwi.
### Zanotuj
- Analiza ofert lub plan dalszego aplikowania.
### Pytania
- zamknięte: Masz dwie oferty juniorskie: A płaci 10% więcej, B daje opiekuna i różne projekty. Co zwykle lepiej wybrać na start?
  - B, bo szybciej się nauczysz *
  - A, bo pierwsza pensja decyduje o następnych
  - A, bo opiekuna i tak nie da się sprawdzić
  - Żadną, dopóki obie firmy nie podniosą stawek
  - wyjaśnienie: Po roku nauki pod okiem doświadczonej osoby łatwiej o podwyżkę niż po roku bez wsparcia. Twoje priorytety mogą być inne, byle świadome.
  - po: Blok 1

## Śr: Przygotowanie do pracy / forma
cel: Przygotowujesz się do onboardingu albo utrzymujesz pęd.
### Blok 1
1. Jeśli masz pracę: lista rzeczy do ogarnięcia przed startem (narzędzia, podstawy firmowego stacku).
2. Jeśli nie: maszyna/projekt dla formy.
### Blok 2
1. Writeup/commit albo notatki onboardingowe.
### Źródła
- film: Prep for first security job | https://www.youtube.com/results?search_query=prepare+for+first+cybersecurity+job
- lab: HTB | https://app.hackthebox.com
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Dobre przygotowanie do pierwszych dni buduje pewność i dobre pierwsze wrażenie.
### Zanotuj
- Lista onboardingowa albo postęp formy.

## Czw: Plan pierwszych 90 dni / rozwoju
cel: Masz plan rozwoju na nową rolę albo dalszą naukę.
### Blok 1
1. Jeśli masz pracę: rozpisz plan pierwszych 90 dni (poznaj zespół, systemy, dostarcz pierwsze wartości).
2. Jeśli nie: zaplanuj następny temat rozwojowy (chmura, cert, specjalizacja AI).
### Blok 2
1. Zapisz cele na 6 miesięcy.
### Źródła
- film: First 90 days plan | https://www.youtube.com/results?search_query=first+90+days+plan+new+job
- docs: HackTricks | https://book.hacktricks.wiki
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Nauka nie kończy się na pierwszej pracy — plan rozwoju utrzymuje kierunek.
### Zanotuj
- Plan 90 dni / rozwoju.
### Pytania
- otwarte: Co planujesz na pierwsze 90 dni w nowej pracy?
  - odpowiedź: Najpierw poznać ludzi, systemy i zasady, potem samodzielnie dowieźć jedną małą rzecz, a na koniec poprosić o informację zwrotną i ustalić dalsze cele.
  - po: Blok 1

## Sob: Przegląd i kontynuacja
cel: Podsumowujesz i planujesz dalej.
### Blok 1
1. Przegląd całego procesu szukania pracy. Co zadziałało?
### Blok 2
1. Zaktualizuj materiały na podstawie doświadczeń.
### Blok 3
1. Forma + fiszki.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 87.
### Źródła
- strona: justjoin.it | https://justjoin.it
- narzędzie: Anki | https://apps.ankiweb.net
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Niezależnie od etapu — masz kompetencje, portfolio i certyfikat. To kwestia czasu.
### Zanotuj
- Podsumowanie i plan.

# Tydzień 87: Aplikowanie i rozmowy (7) — utrzymanie i specjalizacja
cel: Utrzymujesz proces i pogłębiasz specjalizację (AI security / wybrana).
pojęcia: specjalizacja, głębsze projekty, certyfikaty przyszłości, mentoring, społeczność, długofalowy rozwój
film: Jak zostać ekspertem w niszy security | https://www.youtube.com/results?search_query=becoming+specialist+cybersecurity+niche
projekt: Głębszy projekt w specjalizacji + plan certyfikatów na przyszłość

## Pon: Wybór głębszej specjalizacji
cel: Pogłębiasz obszar, który Cię wyróżnia.
### Blok 1
1. Wybierz specjalizację (AI security to Twój naturalny wyróżnik) i zaplanuj głębszy projekt.
2. Zrób research: co jest na topie, czego brakuje na rynku.
### Blok 2
1. Rozpocznij projekt (np. kompleksowy audyt bezpieczeństwa aplikacji LLM z narzędziem i raportem).
### Źródła
- docs: OWASP GenAI | https://genai.owasp.org
- docs: MITRE ATLAS | https://atlas.mitre.org
- narzędzie: garak/promptfoo/PyRIT | https://www.promptfoo.dev
### Zapamiętaj
- Głęboka specjalizacja + szeroka baza pentesterska = rzadki, cenny profil.
### Zanotuj
- Wybrana specjalizacja + projekt.

## Wt: Praca nad projektem specjalizacyjnym
cel: Posuwasz głębszy projekt do przodu.
### Blok 1
1. Realizuj kolejny etap projektu. Dokumentuj.
### Blok 2
1. Commit + notatki.
### Źródła
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- narzędzie: promptfoo | https://www.promptfoo.dev
- repo: Damn Vulnerable LLM Agent | https://github.com/WithSecureLabs/damn-vulnerable-llm-agent
### Zapamiętaj
- Jeden głęboki projekt specjalizacyjny bije wiele powierzchownych.
### Zanotuj
- Postęp projektu.

## Śr: Plan certyfikatów na przyszłość
cel: Masz mapę certyfikatów po PNPT.
### Blok 1
1. Zbadaj następne certy (np. praktyczne, pod specjalizację). Oceń koszt/wartość i timing (po pierwszej pracy często łatwiej).
2. Zapisz plan 1–2 letni.
### Blok 2
1. Zaplanuj, jak sfinansować (pracodawca często pokrywa certy!).
### Źródła
- strona: Certyfikaty TCM Security (pełna lista w menu strony PNPT; po PNPT np. web lub AI) | https://certifications.tcm-sec.com/pnpt/
- strona: Certyfikaty TryHackMe | https://tryhackme.com/certifications
- strona: HTB certs | https://academy.hackthebox.com/preview/certifications
- film: Cert roadmap | https://www.youtube.com/results?search_query=cybersecurity+certification+roadmap+2026
### Zapamiętaj
- Po pierwszej pracy certy często finansuje pracodawca — planuj z tym.
### Zanotuj
- Plan certyfikatów.
### Pytania
- zamknięte: Kiedy najlepiej podejść do drogiego certyfikatu, np. OSCP?
  - Po pierwszej pracy, gdy może zapłacić firma *
  - Przed pierwszą aplikacją, bo bez niego nikt nie odpisze
  - Zaraz po PNPT, zanim cokolwiek zapomnisz
  - Nigdy, bo certyfikaty nie mają znaczenia
  - wyjaśnienie: Wiele firm finansuje szkolenia. Zapytaj o budżet szkoleniowy już na rozmowie o ofercie.
  - po: Blok 2

## Czw: Mentoring i społeczność
cel: Dajesz i bierzesz od społeczności.
### Blok 1
1. Pomóż komuś na starcie (odpowiedz na pytania, podziel się notatkami). Uczysz się, ucząc.
2. Poszukaj mentora/mentoringu w społeczności.
### Blok 2
1. Udział w wydarzeniu/CTF zespołowym.
### Źródła
- strona: OWASP Chapters | https://owasp.org/chapters/
- strona: Discord THM/HTB | https://tryhackme.com
- strona: CTFtime | https://ctftime.org
### Zapamiętaj
- Uczenie innych utrwala Twoją wiedzę i buduje reputację.
### Zanotuj
- Twój wkład w społeczność.

## Sob: Przegląd i plan
cel: Podsumowujesz i planujesz.
### Blok 1
1. Przegląd procesu i projektu specjalizacyjnego.
### Blok 2
1. Kolejne aplikacje, jeśli szukasz.
### Blok 3
1. Forma + fiszki.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 88.
### Źródła
- strona: justjoin.it | https://justjoin.it
- docs: OWASP GenAI | https://genai.owasp.org
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Specjalizacja + społeczność przyspieszają karierę bardziej niż kolejne aplikacje na ślepo.
### Zanotuj
- Podsumowanie + plan.

# Tydzień 88: Aplikowanie i rozmowy (8) — konsolidacja
cel: Konsolidujesz wszystko, co zbudowałeś, i utrzymujesz proces.
pojęcia: przegląd całej drogi, aktualizacja wszystkich materiałów, długofalowy system nauki, rutyna zawodowa
film: Jak się uczyć security przez całą karierę | https://www.youtube.com/results?search_query=continuous+learning+cybersecurity+career
projekt: Zaktualizowane, spójne portfolio + ustalony system ciągłej nauki

## Pon: Wielki przegląd materiałów
cel: Wszystkie Twoje materiały są aktualne i spójne.
### Blok 1
1. Przejdź przez: notatki, ściągi, playbooki, repo, portfolio, CV. Zaktualizuj przestarzałe.
2. Usuń duplikaty, popraw linki.
### Blok 2
1. Zrób kopię zapasową wszystkiego.
### Źródła
- narzędzie: Obsidian | https://obsidian.md
- docs: GitHub | https://github.com
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Aktualne, uporządkowane materiały to Twój kapitał na całą karierę.
### Zanotuj
- Co zaktualizowałeś.

## Wt: System ciągłej nauki
cel: Masz zrównoważoną rutynę nauki na po-planie.
### Blok 1
1. Zaprojektuj lekką, trwałą rutynę: np. 1 maszyna/tydzień, 1 artykuł/dzień, 1 projekt/kwartał, fiszki.
2. Dopasuj do życia/pracy — ma być do utrzymania latami.
### Blok 2
1. Zapisz swoje źródła „na bieżąco” (newslettery, blogi, podcasty).
### Źródła
- strona: tl;dr sec (newsletter) | https://tldrsec.com
- blog: Embrace The Red | https://embracethered.com/blog/
- strona: The DFIR Report | https://thedfirreport.com
### Zapamiętaj
- Zrównoważona rutyna bije zrywy — bezpieczeństwo to nauka na całe życie.
### Zanotuj
- Twój system ciągłej nauki.

## Śr: Forma i projekt
cel: Utrzymujesz praktykę.
### Blok 1
1. Maszyna/projekt.
### Blok 2
1. Writeup/commit.
### Źródła
- lab: HTB | https://app.hackthebox.com
- ctf: Crucible | https://app.dreadnode.io
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Praktyka to nawyk — utrzymuj go niezależnie od etapu kariery.
### Zanotuj
- Co zrobiłeś.

## Czw: Aplikacje / rozwój
cel: Kontynuujesz proces zawodowy.
### Blok 1
1. Aplikacje/rozmowy albo rozwój specjalizacji (zależnie od sytuacji).
### Blok 2
1. Dokumentacja/commit.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Konsekwencja w procesie zawodowym przynosi efekty.
### Zanotuj
- Postęp.

## Sob: Przegląd i wdzięczność
cel: Doceniasz drogę i planujesz dalej.
### Blok 1
1. Przeczytaj swój pierwszy dziennik (tydzień 1) i porównaj z dziś. Zobacz, jak urosłeś.
### Blok 2
1. Zaplanuj kolejne tygodnie.
### Blok 3
1. Forma + fiszki.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 89.
### Źródła
- narzędzie: Obsidian | https://obsidian.md
- film: Reflecting on growth | https://www.youtube.com/results?search_query=reflecting+on+learning+journey+tech
- strona: justjoin.it | https://justjoin.it
### Zapamiętaj
- Porównanie „ja z tygodnia 1 vs dziś” to najlepsza motywacja — przeszedłeś ogromną drogę.
### Zanotuj
- Refleksja o wzroście.

# Tydzień 89: Aplikowanie i rozmowy (9) — domknięcie i przyszłość
cel: Domykasz plan i ustalasz, co dalej po nim.
pojęcia: bilans całego roku+, plan po planie, utrzymanie portfolio, długofalowe cele, ewentualna praca
film: Co po roadmapie — dalszy rozwój | https://www.youtube.com/results?search_query=what+next+after+learning+pentesting
projekt: Plan „życie po Cyber Quest” + domknięcie otwartych spraw

## Pon: Bilans całej drogi
cel: Podsumowujesz wszystko, czego się nauczyłeś.
### Blok 1
1. Przejdź przez wszystkie etapy (0–6). Wypisz najważniejsze umiejętności i osiągnięcia.
2. Zbierz liczby (godziny, maszyny, writeupy) ze Statystyk.
### Blok 2
1. Napisz „historię sukcesu” — od zera do pentestera z AI security.
### Źródła
- narzędzie: Cyber Quest — Statystyki | https://tryhackme.com
- docs: GitHub profile | https://docs.github.com/en/account-and-profile
- strona: LinkedIn | https://www.linkedin.com
### Zapamiętaj
- Masz udokumentowaną, kompletną drogę — to rzadkość i realny atut.
### Zanotuj
- Bilans + historia sukcesu.

## Wt: Plan „po planie”
cel: Wiesz, co robić po ukończeniu Cyber Quest.
### Blok 1
1. Ustal cele długofalowe: rola docelowa, certy, specjalizacja, może własne treści/narzędzia.
2. Rozpisz plan na 6–12 miesięcy.
### Blok 2
1. Zdecyduj, jak utrzymasz portfolio i blog aktywne.
### Źródła
- docs: OWASP GenAI | https://genai.owasp.org
- strona: HTB / TryHackMe certs | https://academy.hackthebox.com/preview/certifications
- film: Long term cyber career | https://www.youtube.com/results?search_query=long+term+cybersecurity+career+plan
### Zapamiętaj
- Plan „po planie” utrzymuje kierunek, gdy znika struktura Cyber Quest.
### Zanotuj
- Plan długofalowy.

## Śr: Domknięcie otwartych spraw
cel: Kończysz zaległe projekty/writeupy.
### Blok 1
1. Przejrzyj listę niedokończonych rzeczy. Dokończ 1–2 najważniejsze.
### Blok 2
1. Zarchiwizuj resztę z notatką „do ewentualnego powrotu”.
### Źródła
- docs: GitHub | https://github.com
- narzędzie: Obsidian | https://obsidian.md
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Domknięte sprawy dają poczucie ukończenia i czyste pole na nowe cele.
### Zanotuj
- Co domknąłeś.

## Czw: Aplikacje / rozwój
cel: Kontynuujesz proces zawodowy lub rozwój.
### Blok 1
1. Aplikacje/rozmowy albo projekt specjalizacyjny.
### Blok 2
1. Commit/dokumentacja.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Proces trwa — konsekwencja popłaca.
### Zanotuj
- Postęp.

## Sob: Przygotowanie do finału
cel: Szykujesz się do domknięcia całego Cyber Quest.
### Blok 1
1. Przejrzyj, czy wszystkie sprawdziany etapów są odhaczone uczciwie.
### Blok 2
1. Przygotuj materiał na finałowy wpis blogowy (tydzień 90).
### Blok 3
1. Forma + fiszki.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 90.
### Źródła
- narzędzie: Cyber Quest | https://tryhackme.com
- docs: GitHub Pages | https://pages.github.com
- strona: justjoin.it | https://justjoin.it
### Zapamiętaj
- Zbliżasz się do mety planu — ale to start, nie koniec, Twojej kariery.
### Zanotuj
- Przygotowanie do finału.

# Tydzień 90: Aplikowanie i rozmowy (10) — meta i nowy początek
cel: Kończysz Cyber Quest, świętujesz i wyznaczasz nowy kierunek.
pojęcia: finał planu, celebracja, nowy początek, utrzymanie nawyków, dzielenie się drogą, dalsze cele
film: Twój pierwszy rok w cyber — co dalej | https://www.youtube.com/results?search_query=first+year+cybersecurity+what+i+learned
projekt: Finałowy wpis blogowy + pokonanie ostatniego bossa + plan nowego rozdziału

## Pon: Finałowy przegląd
cel: Patrzysz na całość osiągnięć.
### Blok 1
1. Otwórz Statystyki i Odznaki w Cyber Quest. Zobacz pełną podróż.
2. Przejrzyj portfolio — to Twój dorobek od zera.
### Blok 2
1. Wypisz 10 rzeczy, z których jesteś dumny.
### Źródła
- narzędzie: Cyber Quest | https://tryhackme.com
- docs: GitHub profile | https://docs.github.com/en/account-and-profile
- strona: LinkedIn | https://www.linkedin.com
### Zapamiętaj
- Przeszedłeś drogę od podstaw Linuksa do AI security i certyfikatu — to ogromne osiągnięcie.
### Zanotuj
- 10 powodów do dumy.

## Wt: Finałowy wpis blogowy
cel: Dzielisz się swoją drogą, by pomóc innym i pokazać siebie.
### Blok 1
1. Napisz wpis „Jak w ~1,5 roku przeszedłem od zera do pentestera z AI security”: etapy, zasoby, błędy, rady.
2. Bądź szczery o trudnościach — to najbardziej pomaga innym.
### Blok 2
1. Opublikuj i udostępnij w społeczności.
### Źródła
- docs: GitHub Pages | https://pages.github.com
- strona: dev.to | https://dev.to
- strona: LinkedIn | https://www.linkedin.com
### Zapamiętaj
- Podzielenie się drogą pomaga innym i wzmacnia Twoją markę — to częsty początek rozpoznawalności.
### Zanotuj
- Link do finałowego wpisu.

## Śr: Nawyki na przyszłość
cel: Ustalasz, co zostaje po zakończeniu planu.
### Blok 1
1. Wybierz 3 nawyki z Cyber Quest, które utrzymasz (np. dziennik, maszyna/tydzień, fiszki).
2. Ustaw je w kalendarzu/aplikacji.
### Blok 2
1. Zdecyduj, czy używasz Cyber Quest dalej (możesz dodać własny plan kontynuacji w zakładce Plan!).
### Źródła
- narzędzie: Cyber Quest (dodaj własny plan) | https://tryhackme.com
- narzędzie: Anki | https://apps.ankiweb.net
- strona: tl;dr sec | https://tldrsec.com
### Zapamiętaj
- Nawyki, nie zrywy, budują karierę — zabierz najlepsze z Cyber Quest dalej.
- Możesz rozbudować plan w aplikacji o kolejny rozdział (chmura, OSCP, głębsze AI security).
### Zanotuj
- 3 nawyki do utrzymania + decyzja o kontynuacji.

## Czw: Nowy kierunek
cel: Wyznaczasz następny wielki cel.
### Blok 1
1. Wybierz następny „boss fight” kariery: wymarzona rola, trudniejszy certyfikat, głęboka specjalizacja, własny produkt/treści.
2. Rozpisz pierwszy krok, który zrobisz w przyszłym tygodniu.
### Blok 2
1. Dodaj go jako nowy etap/plan w Cyber Quest, jeśli chcesz kontynuować tu.
### Źródła
- docs: OWASP GenAI | https://genai.owasp.org
- strona: HTB certs | https://academy.hackthebox.com/preview/certifications
- film: Next goals in security | https://www.youtube.com/results?search_query=next+goals+cybersecurity+career
### Zapamiętaj
- Koniec planu to początek nowego rozdziału — wyznacz kolejny cel, póki masz rozpęd.
### Zanotuj
- Następny wielki cel + pierwszy krok.

## Sob: Pokonanie ostatniego bossa i celebracja
cel: Zamykasz Cyber Quest z pełnym osiągnięciem.
### Blok 1
1. Otwórz Plan → Etap 6 → sprawdzian („Rekruter Ostateczny”). Odhacz uczciwie (raport gotowy, aplikacje wysłane, rozmowy przećwiczone).
### Blok 2
1. Zdobądź ostatnie odznaki i zobacz pełną kolekcję.
### Blok 3
1. ŚWIĘTUJ. Serio — przeszedłeś kompletną, trudną drogę. Zrób coś miłego dla siebie.
### Blok 4
1. Ostatni wpis w dzienniku: podziękuj sobie i zapisz, kim jesteś teraz. Commit. Zacznij nowy rozdział.
### Źródła
- narzędzie: Cyber Quest | https://tryhackme.com
- strona: justjoin.it | https://justjoin.it
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Od „nie wiem, czym jest terminal” do pentestera z AI security i certyfikatem — zrobiłeś to.
- To nie koniec. To start kariery w cyberbezpieczeństwie. Gratulacje. 🎉
### Zanotuj
- Ostatni wpis w dzienniku: kim jesteś teraz i dokąd zmierzasz.
