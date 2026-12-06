# Flagi narzędzi

> Format: `## narzędzie — co robi`, pod spodem `- -flaga [ARG] — znaczenie`.
> ARG WIELKIMI LITERAMI = flaga bierze dowolną wartość; małymi literami = dokładnie ta wartość.
> Sekcja `## *` objaśnia operatory powłoki.

## *
- | — potok: wyjście komendy po lewej idzie na wejście komendy po prawej
- > — zapisz wyjście do pliku (nadpisuje plik)
- >> — dopisz wyjście na koniec pliku
- 2>/dev/null — wyrzuć komunikaty o błędach (strumień 2) do „kosza”
- && — uruchom następną komendę tylko, jeśli poprzednia się udała
- $(...) — w to miejsce wstaw wynik komendy ze środka
- ~ — Twój katalog domowy
- ./ — bieżący katalog (np. `./-` to plik o nazwie „-” tutaj)
- * — dowolny ciąg znaków w nazwie pliku

## ls — wypisuje zawartość katalogu
- -l — długi format: uprawnienia, właściciel, rozmiar, data
- -a — pokaż też pliki ukryte (zaczynające się od kropki)
- -la — -l i -a naraz
- -h — rozmiary w KB/MB zamiast bajtów (z -l)
- -R — wejdź też do podkatalogów

## cd — zmienia bieżący katalog
- .. — katalog wyżej
- - — wróć do poprzedniego katalogu
- ~ — katalog domowy

## cat — wypisuje zawartość pliku
- - — czytaj ze standardowego wejścia (dlatego plik „-” trzeba podać jako `./-`)
- -n — numeruj linie
- -A — pokaż znaki niewidoczne (tabulatory, końce linii)

## find — szuka plików i katalogów
- -type f — tylko zwykłe pliki
- -type d — tylko katalogi
- -size N — rozmiar (`c` = bajty, `k` = KiB), np. `1033c`
- ! — zaprzeczenie następnego warunku
- -executable — plik da się uruchomić
- -user U — właścicielem jest użytkownik U
- -group G — należy do grupy G
- -name WZORZEC — nazwa pasuje do wzorca (np. `"*.txt"`)
- -perm P — ma podane uprawnienia

## grep — wypisuje linie pasujące do wzorca
- -i — ignoruj wielkość liter
- -r — szukaj rekursywnie w katalogu
- -v — odwróć: pokaż linie, które NIE pasują
- -n — pokaż numery linii
- -E — rozszerzone wyrażenia regularne (`|`, `+`, `?`)
- -c — tylko policz pasujące linie
- -l — tylko nazwy plików z dopasowaniem

## sort — sortuje linie
- -r — odwrotna kolejność
- -n — sortuj liczbowo
- -h — sortuj rozmiary „ludzkie” (1K, 2M, 3G)
- -rn — liczbowo, od największej
- -rh — rozmiary, od największego
- -u — usuń powtórzenia

## uniq — usuwa powtórzenia w SĄSIEDNICH liniach (dlatego najpierw sort)
- -u — pokaż tylko linie, które wystąpiły raz
- -c — policz wystąpienia każdej linii
- -d — pokaż tylko linie powtórzone

## head — pierwsze linie
- -n N — ile linii (domyślnie 10)
- -5 — skrót od `-n 5`

## wc — liczy linie, słowa, bajty
- -l — tylko linie

## ssh — szyfrowane logowanie na zdalny komputer
- -p PORT — port serwera (domyślnie 22; Bandit używa 2220)
- -i PLIK — użyj tego klucza prywatnego
- -T — bez terminala (np. tylko test połączenia z GitHubem)
- -v — pokaż szczegóły połączenia (do szukania błędów)

## scp — kopiuje pliki przez SSH
- -P PORT — port serwera (uwaga: duże P, w ssh małe)
- -i PLIK — użyj tego klucza prywatnego
- -r — kopiuj katalogi rekursywnie

## ssh-keygen — tworzy parę kluczy SSH
- -t TYP — typ klucza (zalecany `ed25519`)
- -C KOMENTARZ — komentarz dopisany do klucza publicznego
- -f PLIK — gdzie zapisać klucz

## chmod — zmienia uprawnienia pliku
- +x — dodaj prawo uruchamiania
- 600 — tylko właściciel czyta i pisze (wymagane dla klucza prywatnego)
- 755 — właściciel wszystko, inni czytają i uruchamiają

## base64 — koduje i dekoduje base64
- -d — dekoduj (zamień base64 z powrotem na bajty)
- -w 0 — nie łam linii przy kodowaniu

## tr — zamienia znaki na inne
- -d — usuń podane znaki

## xxd — zrzut szesnastkowy pliku
- -r — w drugą stronę: z zapisu szesnastkowego z powrotem na bajty

## file — rozpoznaje typ pliku po zawartości

## strings — wyciąga czytelny tekst z pliku binarnego
- -n N — minimalna długość ciągu (domyślnie 4)

## tar — archiwa .tar (często z kompresją)
- x — rozpakuj
- c — utwórz archiwum
- f — następny argument to nazwa pliku archiwum
- v — wypisuj, co robisz
- -xf — rozpakuj plik archiwum
- xf — to samo co `-xf`

## gzip — kompresja .gz
- -d — rozpakuj

## bzip2 — kompresja .bz2
- -d — rozpakuj

## 7z — archiwa .7z
- x — rozpakuj z zachowaniem katalogów

## du — ile miejsca zajmują pliki
- -a — pokaż też pojedyncze pliki, nie tylko katalogi
- -h — rozmiary w K/M/G
- -s — tylko suma
- -ah — -a i -h naraz

## mkdir — tworzy katalog
- -p — utwórz też katalogi nadrzędne; brak błędu, gdy już istnieje

## echo — wypisuje tekst
- -n — bez znaku nowej linii na końcu
- -e — interpretuj `\n`, `\t`

## uname — informacje o systemie
- -r — wersja jądra
- -a — wszystko

## mktemp — tworzy plik tymczasowy
- -d — utwórz katalog zamiast pliku

## sudo — uruchamia komendę jako administrator (root)

## pacman — menedżer pakietów Arch/CachyOS
- -S — zainstaluj pakiet
- -Syu — odśwież listę pakietów i zaktualizuj cały system
- -Ss — szukaj pakietu
- -R — usuń pakiet
- -Qi — informacje o zainstalowanym pakiecie

## paru — pomocnik AUR (pakiety społeczności); flagi jak w pacmanie
- -S — zainstaluj pakiet (także z AUR)

## apt — menedżer pakietów Debiana/Kali
- update — odśwież listę pakietów
- full-upgrade — zaktualizuj wszystko (może usuwać i dodawać pakiety)
- install — zainstaluj pakiet
- -y — odpowiedz „tak” na pytania

## usermod — zmienia konto użytkownika
- -aG GRUPA — dopisz do grupy (a = dopisz, bez tego usunie z innych grup)

## git push — wysyła commity na serwer
- -u — zapamiętaj gałąź zdalną (potem wystarczy `git push`)

## git remote — zdalne repozytoria
- add — dodaj zdalne repozytorium pod nazwą (zwykle `origin`)

## git branch — gałęzie
- -M — zmień nazwę gałęzi (nadpisując istniejącą)

## manage-bde — BitLocker w wierszu poleceń Windows (jako administrator)
- -status — stan szyfrowania dysków
- -protectors — zabezpieczenia dysku (z `-get` wypisuje klucz odzyskiwania)
- -get — pokaż (z `-protectors`)

## powercfg — ustawienia zasilania Windows
- /h — hibernacja (`off` wyłącza ją i szybkie uruchamianie)

## Get-FileHash — PowerShell: liczy sumę kontrolną pliku
- -Algorithm ALG — algorytm (np. `SHA256`)

## history — lista ostatnich komend

## awk — przetwarza tekst kolumnami (`'{print $2}'` = wypisz drugą kolumnę)
