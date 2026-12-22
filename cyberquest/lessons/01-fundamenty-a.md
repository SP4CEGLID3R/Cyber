# Tydzień 1: Linux nawigacja i pliki
pojęcia: terminal i powłoka, ścieżka względna i bezwzględna, katalog domowy, pliki ukryte, man, find, grep, potok |, przekierowanie >, SSH
film: NetworkChuck — Linux for Hackers | https://www.youtube.com/results?search_query=networkchuck+linux+for+hackers
projekt: Ściąga „Linux: nawigacja i pliki” (`20-Sciagi/linux-nawigacja.md`) + writeup poziomów Bandit 0–10 w publicznym repo (bez haseł)

## Pon: Terminal, SSH i pierwsze poziomy Bandit
cel: Łączysz się przez SSH, poruszasz się po katalogach (`pwd`, `ls`, `cd`) i czytasz pliki o dziwnych nazwach.
### Blok 1
1. Otwórz terminal w Kali. Wpisz `pwd` (gdzie jestem), `ls` (co tu jest), `ls -la` (wszystko, także ukryte, z uprawnieniami).
2. Przejdź: `cd /etc`, `cd ..`, `cd ~`, `cd -`. Po każdej komendzie `pwd`. Zrozum różnicę: `/etc` (bezwzględna) vs `Dokumenty` (względna).
3. Otwórz instrukcję: `man ls`. Wyszukaj w niej `/hidden` (Enter, `n` = następne, `q` = wyjście).
4. Przeczytaj stronę [Bandit Level 0](https://overthewire.org/wargames/bandit/bandit0.html) i połącz się: `ssh bandit0@bandit.labs.overthewire.org -p 2220` (hasło `bandit0`).
### Blok 2
1. Poziom 0→1 ([opis](https://overthewire.org/wargames/bandit/bandit1.html)): `ls`, `cat readme`. Hasło skopiuj do notatki (prywatnej).
2. Wyloguj się (`exit`) i zaloguj jako `bandit1`. Poziom 1→2: plik nazywa się `-`. Dlaczego `cat -` nie działa? Użyj `cat ./-`.
3. Poziom 2→3: nazwa ze spacjami. Wpisz pierwsze litery i naciśnij Tab (autouzupełnianie) albo użyj cudzysłowu.
4. Po każdym poziomie zapisz jedną linijkę: „problem → komenda → czego się nauczyłem”.
### Źródła
- ćwiczenie: OverTheWire Bandit | https://overthewire.org/wargames/bandit/
- lab: TryHackMe — Linux Fundamentals Part 1 (darmowy) | https://tryhackme.com/room/linuxfundamentalspart1
- kurs: Linux Journey — Command Line | https://linuxjourney.com
- film: Bandit 0–5 omówienie (po samodzielnej próbie!) | https://www.youtube.com/results?search_query=overthewire+bandit+level+0+1+2+3+walkthrough
### Zapamiętaj
- `./plik` oznacza „plik w bieżącym katalogu” — tak obchodzisz nazwy zaczynające się od `-`.
- Tab uzupełnia nazwy i oszczędza literówek. Dwa razy Tab pokazuje możliwości.
- `man komenda` to pierwsze miejsce, gdzie szukasz odpowiedzi.
### Zanotuj
- Tabelka: komenda | co robi | przykład (pwd, ls -la, cd, cat, man, ssh -p).
- Różnica między ścieżką względną a bezwzględną własnymi słowami.
### Pojęcia
- Powłoka (shell) — program, który czyta i uruchamia Twoje komendy (np. bash, zsh).
- Ścieżka bezwzględna — zaczyna się od `/`, np. `/etc`; działa z każdego miejsca.
- Ścieżka względna — liczona od bieżącego katalogu, np. `Dokumenty`.
- SSH — szyfrowane logowanie do zdalnego komputera.
- man — wbudowana instrukcja komend (`man ls`).
### Pytania
- komenda: Pokaż wszystkie pliki w bieżącym katalogu, także ukryte, z uprawnieniami.
  - odpowiedź: ls -la
  - akceptuj: ls -al || ls -l -a || ls -a -l
- komenda: Połącz się z Bandit jako `bandit0` (serwer `bandit.labs.overthewire.org`, port 2220).
  - odpowiedź: ssh bandit0@bandit.labs.overthewire.org -p 2220
  - akceptuj: ssh -p 2220 bandit0@bandit.labs.overthewire.org
  - wyjaśnienie: `-p` podaje port. Bez niego SSH łączy się z domyślnym portem 22.
  - po: Blok 1
- zamknięte: Plik nazywa się `-`. Która komenda wypisze jego treść?
  - `cat ./-` *
  - `cat -`
  - `cat "-"`
  - `less -`
  - wyjaśnienie: Samo `-` (także w cudzysłowie) `cat` rozumie jako „czytaj z klawiatury”. `./-` to ścieżka do pliku w bieżącym katalogu.
  - po: Blok 2
- zamknięte: Która ścieżka jest bezwzględna?
  - `/etc/ssh` *
  - `Dokumenty/notatki`
  - `../etc`
  - `./skrypt.sh`
  - wyjaśnienie: Ścieżka bezwzględna zaczyna się od `/`, czyli od korzenia systemu plików.
- otwarte: Jak szybko znajdziesz w `man ls` informację o plikach ukrytych?
  - odpowiedź: W `man` wpisuję `/hidden` i Enter. `n` przechodzi do następnego wyniku, `q` zamyka instrukcję.
- zadanie: Na którym porcie serwer Bandit przyjmuje połączenia SSH?
  - odpowiedź: 2220
  - format: sama liczba, np. 22
  - wyjaśnienie: Bandit używa portu 2220, nie domyślnego 22 — dlatego w `ssh` potrzebujesz `-p 2220`.
  - po: Blok 1
### Podpowiedzi
- Blok 1
  - kierunek: Login to nazwa poziomu (`bandit0`). Adres serwera i port są na stronie Level 0.
  - narzędzie: `ssh` z flagą portu `-p`.
  - komenda: `ssh bandit0@bandit.labs.overthewire.org -p 2220`
  - rozwiązanie: Hasło to `bandit0`. Przy pierwszym połączeniu wpisz `yes` (akceptujesz odcisk serwera). Podczas wpisywania hasła nic nie widać — to normalne.
- Blok 2
  - kierunek: Dla `cat` sam znak `-` znaczy „czytaj z klawiatury”, a nie „plik o nazwie -”. Nazwę trzeba zapisać jak ścieżkę.
  - narzędzie: Ścieżka względna `./` oraz Tab albo cudzysłów dla nazw ze spacjami.
  - komenda: `cat ./-`
  - rozwiązanie: 1→2: `cat ./-`. 2→3: wpisz `cat ./` i pierwsze litery nazwy, naciśnij Tab — powłoka sama doda ukośniki przed spacjami. Działa też cała nazwa w cudzysłowie.
### Omówienie
- Każdy poziom Bandit to inne ograniczenie powłoki: nazwa `-`, spacje, ukrycie. Rozwiązanie to zawsze „jak podać tę nazwę tak, żeby komenda zrozumiała”.
- `./` przed nazwą to uniwersalny trik: zamienia dziwną nazwę na zwykłą ścieżkę.
- Tab robi za Ciebie escapowanie spacji i znaków specjalnych — używaj go zawsze.
### Obrona
- Nazwy zaczynające się od `-` potrafią udawać opcje komend (tzw. wstrzykiwanie argumentów). W skryptach pisz `--` przed listą plików (`rm -- *`) albo `./*` zamiast `*`.
- SSH na niestandardowym porcie (jak 2220) zmniejsza szum w logach, ale nie jest zabezpieczeniem — chronią klucze, a nie numer portu.

## Wt: Pliki ukryte, typy plików i wyszukiwanie
cel: Znajdujesz ukryte pliki, rozpoznajesz typ pliku i wyszukujesz pliki po rozmiarze i właścicielu.
### Blok 1
1. Bandit 3→4 ([opis](https://overthewire.org/wargames/bandit/bandit4.html)): katalog `inhere`. `ls` nic nie pokazuje? `ls -la` — pliki zaczynające się od kropki są ukryte.
2. Bandit 4→5: tylko jeden plik zawiera tekst. Zamiast otwierać każdy: `file ./*`. Szukaj „ASCII text”.
3. Zrozum gwiazdkę `*`: powłoka rozwija ją na listę plików ZANIM komenda się uruchomi. Sprawdź: `echo ./*`.
### Blok 2
1. Bandit 5→6: plik ma 1033 bajty, jest czytelny i niewykonywalny. `find . -type f -size 1033c ! -executable`.
2. Rozbierz komendę: `.` = szukaj tutaj, `-type f` = pliki, `-size 1033c` = 1033 bajty (`c`), `!` = negacja.
3. Bandit 6→7: plik gdzieś na serwerze, właściciel `bandit7`, grupa `bandit6`, 33 bajty. `find / -user bandit7 -group bandit6 -size 33c 2>/dev/null`.
4. Co robi `2>/dev/null`? Wyrzuca błędy („Permission denied”) do kosza. Uruchom bez tego i porównaj.
### Źródła
- docs: find — strona man | https://man7.org/linux/man-pages/man1/find.1.html
- lab: TryHackMe — Linux Fundamentals Part 2 (darmowy) | https://tryhackme.com/room/linuxfundamentalspart2
- ćwiczenie: Bandit 5→6 | https://overthewire.org/wargames/bandit/bandit6.html
### Zapamiętaj
- Pliki ukryte zaczynają się od `.`; zawsze używaj `ls -la`.
- `file` mówi, czym plik naprawdę jest, niezależnie od rozszerzenia.
- `find` + `2>/dev/null` to podstawa szukania plików na cudzym serwerze (przyda się w eskalacji uprawnień).
### Zanotuj
- 3 przykłady `find` (po nazwie, po rozmiarze, po właścicielu) z wyjaśnieniem każdego przełącznika.
- Co oznaczają strumienie 0, 1, 2 (stdin, stdout, stderr).
### Pojęcia
- Plik ukryty — plik, którego nazwa zaczyna się od kropki; widać go dopiero w `ls -a`.
- `file` — rozpoznaje typ pliku po zawartości, a nie po rozszerzeniu.
- stderr (strumień 2) — wyjście z komunikatami o błędach.
- `/dev/null` — „kosz”, który połyka wszystko, co do niego wyślesz.
### Pytania
- zamknięte: Masz taki wynik `file ./*`. Który plik czytasz?
  - `./-file07` *
  - `./-file00`
  - `./-file08`
  - Wszystkie trzy
  - kod: |
      ./-file00: data
      ./-file07: ASCII text
      ./-file08: data
  - wyjaśnienie: „ASCII text” to czytelny tekst. „data” to dane binarne.
  - po: Blok 1
- komenda: Znajdź w bieżącym katalogu pliki o rozmiarze dokładnie 1033 bajty, które nie są wykonywalne.
  - odpowiedź: find . -type f -size 1033c ! -executable
  - akceptuj: find . -size 1033c -type f ! -executable || find . -type f -size 1033c -not -executable || find . -type f ! -executable -size 1033c
  - wyjaśnienie: `c` w `-size 1033c` oznacza bajty, a `!` neguje następny warunek.
- zamknięte: Co robi `2>/dev/null` na końcu komendy?
  - Wyrzuca komunikaty o błędach (stderr) do kosza *
  - Zapisuje wynik komendy do pliku o nazwie „null”
  - Uruchamia komendę dwa razy
  - Ukrywa zwykły wynik (stdout)
  - wyjaśnienie: `2>` przekierowuje strumień 2 (błędy). Dzięki temu nie widzisz setek „Permission denied”.
  - po: Blok 2
- otwarte: Co oznaczają strumienie 0, 1 i 2?
  - odpowiedź: 0 to stdin (wejście), 1 to stdout (zwykły wynik), 2 to stderr (błędy).
- zadanie: Bandit 4→5: w którym pliku w katalogu `inhere` jest czytelny tekst?
  - odpowiedź: -file07
  - akceptuj: inhere/-file07
  - format: nazwa pliku, np. -file03
  - wyjaśnienie: `file ./*` pokazuje „ASCII text” tylko przy jednym pliku. Czytasz go przez `cat ./-file07`.
  - po: Blok 1
- zadanie: Bandit 5→6: jaka jest ścieżka pliku z hasłem (względem katalogu `inhere`)?
  - odpowiedź: maybehere07/.file2
  - akceptuj: inhere/maybehere07/.file2
  - format: ścieżka względna, np. katalog/plik
  - wyjaśnienie: `find . -type f -size 1033c ! -executable` zwraca dokładnie jeden plik — ukryty (kropka na początku).
  - po: Blok 2
- zadanie: Bandit 6→7: pełna ścieżka pliku z hasłem do `bandit7`?
  - odpowiedź: /var/lib/dpkg/info/bandit7.password
  - format: ścieżka bezwzględna, zaczyna się od /
  - wyjaśnienie: `find / -user bandit7 -group bandit6 -size 33c 2>/dev/null` — bez `2>/dev/null` wynik ginie wśród „Permission denied”.
  - po: Blok 2
### Podpowiedzi
- Blok 1
  - kierunek: `ls` nie pokazuje plików, których nazwa zaczyna się od kropki. A przy wielu plikach nie otwieraj każdego — zapytaj system, czym są.
  - narzędzie: `ls -la` (ukryte pliki) i `file` (typ po zawartości).
  - komenda: `ls -la inhere` oraz `file ./inhere/*`
  - rozwiązanie: 3→4: wyświetl ukryty plik z `inhere` (Tab uzupełni nazwę). 4→5: `cd inhere`, `file ./*`, potem `cat` pliku z „ASCII text”, czyli `cat ./-file07`.
- Blok 2
  - kierunek: Opis poziomu podaje cechy pliku (rozmiar, właściciel, grupa). Przełóż każdą cechę na warunek wyszukiwania.
  - narzędzie: `find` z warunkami `-type`, `-size`, `-user`, `-group` i negacją `!`.
  - komenda: `find . -type f -size 1033c ! -executable` oraz `find / -user bandit7 -group bandit6 -size 33c 2>/dev/null`
  - rozwiązanie: 5→6: `cat ./maybehere07/.file2`. 6→7: `cat /var/lib/dpkg/info/bandit7.password`.
### Omówienie
- Ukrycie pliku (kropka) to tylko wygoda, nie ochrona — `ls -la` widzi wszystko.
- `file` czyta pierwsze bajty pliku („magic bytes”), dlatego nie da się go oszukać rozszerzeniem.
- `find` z warunkami to zamiana opisu („33 bajty, właściciel bandit7”) na zapytanie. Tę samą technikę użyjesz przy eskalacji uprawnień (np. szukając plików SUID).
### Obrona
- Sekrety chroni się uprawnieniami (`chmod 600`, właściwy właściciel), nie ukrywaniem nazwy ani schowaniem w nietypowym katalogu.
- Obrońca robi to samo co atakujący: okresowo przeszukuje serwer `find` (np. pliki czytelne dla wszystkich z hasłami w nazwie) i poprawia uprawnienia, zanim ktoś je znajdzie.

## Śr: Pierwsze skrypty w Bashu
cel: Piszesz i uruchamiasz prosty skrypt Bash ze zmienną, pętlą i warunkiem.
### Blok 1
1. Utwórz plik `nano ~/skrypty/info.sh` (wcześniej `mkdir -p ~/skrypty`). Pierwsza linia: `#!/bin/bash`.
2. Dodaj: `echo "Użytkownik: $USER"`, `echo "Katalog: $(pwd)"`, `echo "Plików tutaj: $(ls | wc -l)"`.
3. Nadaj prawo wykonywania `chmod +x info.sh` i uruchom `./info.sh`. Zrozum: `$(...)` wstawia wynik komendy.
4. Dodaj argument: `KATALOG=${1:-.}` i licz pliki w `$KATALOG`. Uruchom `./info.sh /etc`.
### Blok 2
1. Napisz `najwieksze.sh`: wypisz 5 największych plików w katalogu z argumentu: `du -ah "$1" 2>/dev/null | sort -rh | head -5`.
2. Dodaj warunek: jeśli brak argumentu, wypisz instrukcję i zakończ: `if [ -z "$1" ]; then echo "Użycie: $0 katalog"; exit 1; fi`.
3. Pętla: `for plik in "$1"/*; do echo "== $plik"; done`. Dlaczego zmienne w cudzysłowie? Spróbuj katalogu ze spacją w nazwie.
4. Wrzuć oba skrypty do publicznego repo `narzedzia` na GitHubie (pierwszy commit w portfolio!).
### Źródła
- kurs: Bash Guide for Beginners | https://tldp.org/LDP/Bash-Beginners-Guide/html/
- narzędzie: ShellCheck — sprawdza błędy w skryptach | https://www.shellcheck.net
- film: Bash scripting dla początkujących | https://www.youtube.com/results?search_query=bash+scripting+tutorial+for+beginners
### Zapamiętaj
- Shebang `#!/bin/bash` mówi, czym uruchomić skrypt; `chmod +x` pozwala go uruchomić.
- Zmienne zawsze w cudzysłowie: `"$plik"`.
- `$1` to pierwszy argument, `$0` nazwa skryptu, `$?` kod wyjścia poprzedniej komendy.
### Zanotuj
- Szablon skryptu (shebang, sprawdzenie argumentów, pętla) jako blok kodu.
- Wynik ShellCheck dla Twojego skryptu i co poprawiłeś.
### Pojęcia
- Shebang — pierwsza linia skryptu, np. `#!/bin/bash`; mówi, czym go uruchomić.
- `$1` — pierwszy argument przekazany do skryptu.
- `$(...)` — podstawienie: w to miejsce trafia wynik komendy.
- Kod wyjścia — liczba zwracana przez komendę (0 = sukces), odczytasz ją z `$?`.
### Pytania
- zamknięte: Co wstawi `$(pwd)` w `echo "Katalog: $(pwd)"`?
  - Wynik komendy `pwd`, czyli bieżący katalog *
  - Napis „pwd”
  - Wartość zmiennej o nazwie `pwd`
  - Nic, bo w cudzysłowie nic się nie rozwija
  - wyjaśnienie: W podwójnym cudzysłowie `$(...)` działa: powłoka uruchamia komendę i wstawia jej wynik.
  - po: Blok 1
- komenda: Nadaj plikowi `info.sh` prawo wykonywania.
  - odpowiedź: chmod +x info.sh
  - akceptuj: chmod u+x info.sh || chmod 755 info.sh || chmod 700 info.sh
- zamknięte: Dlaczego piszesz zmienną w cudzysłowie, np. `"$plik"`?
  - Żeby nazwa ze spacjami była jednym argumentem *
  - Żeby skrypt działał szybciej
  - Bo bez cudzysłowu zmienna jest zawsze pusta
  - Żeby wypisać nazwę zmiennej zamiast wartości
  - wyjaśnienie: Bez cudzysłowu Bash dzieli wartość na spacjach, więc `moj plik.txt` staje się dwoma osobnymi plikami.
  - po: Blok 2
- otwarte: Co oznaczają `$0`, `$1` i `$?`?
  - odpowiedź: `$0` to nazwa skryptu, `$1` pierwszy argument, a `$?` kod wyjścia poprzedniej komendy.

## Czw: grep, sort, uniq i potoki
cel: Łączysz komendy potokiem i wyciągasz z dużych plików dokładnie to, czego szukasz.
### Blok 1
1. Bandit 7→8: hasło jest obok słowa „millionth” w `data.txt`. `grep millionth data.txt`.
2. Bandit 8→9: jedyna linia, która występuje raz. `sort data.txt | uniq -u`. Dlaczego najpierw `sort`? (`uniq` porównuje tylko sąsiednie linie.)
3. Rozpisz w notatce, co płynie przez potok `|`: wyjście jednej komendy staje się wejściem następnej.
### Blok 2
1. Bandit 9→10: czytelne ciągi poprzedzone kilkoma `=`. `strings data.txt | grep '=='`.
2. Poćwicz na własnym systemie: `grep -i error /var/log/*.log 2>/dev/null | head`, `grep -r "password" /etc 2>/dev/null | head` (na Kali).
3. Przełączniki grep: `-i` (bez wielkości liter), `-r` (rekurencyjnie), `-n` (numery linii), `-v` (odwróć), `-E` (wyrażenia regularne).
4. Zbuduj potok: 10 najczęstszych komend z historii: `history | awk '{print $2}' | sort | uniq -c | sort -rn | head`.
### Źródła
- ćwiczenie: Bandit 7→8 | https://overthewire.org/wargames/bandit/bandit8.html
- docs: grep — strona man | https://man7.org/linux/man-pages/man1/grep.1.html
- lab: TryHackMe — Linux Fundamentals Part 3 (darmowy) | https://tryhackme.com/room/linuxfundamentalspart3
### Zapamiętaj
- `sort | uniq -c | sort -rn` = ranking najczęstszych wartości. Używa się tego do logów i wyników skanów.
- `strings` wyciąga tekst z plików binarnych.
- `grep -r` po konfiguracjach to klasyczne szukanie haseł na przejętej maszynie.
### Zanotuj
- 5 przydatnych potoków z opisem (np. ranking z `uniq -c`).
- Przełączniki grep z przykładami.
### Pojęcia
- Potok `|` — wyjście jednej komendy staje się wejściem następnej.
- `uniq` — usuwa powtórzenia, ale tylko w sąsiednich liniach.
- `strings` — wyciąga czytelny tekst z plików binarnych.
### Pytania
- zamknięte: Dlaczego przed `uniq -u` używasz `sort`?
  - `uniq` porównuje tylko sąsiednie linie *
  - `uniq` działa tylko na liczbach
  - `sort` usuwa puste linie
  - Bez `sort` `uniq` nie otworzy pliku
  - wyjaśnienie: Takie same linie rozrzucone po pliku nie sąsiadują ze sobą, więc bez `sort` `uniq` ich nie połączy.
  - po: Blok 1
- komenda: Wypisz linie z `data.txt`, które występują dokładnie raz.
  - odpowiedź: sort data.txt | uniq -u
  - akceptuj: cat data.txt | sort | uniq -u
- zamknięte: Który przełącznik `grep` ignoruje wielkość liter?
  - `-i` *
  - `-v`
  - `-r`
  - `-n`
  - wyjaśnienie: `-v` odwraca dopasowanie, `-r` szuka rekurencyjnie, `-n` dodaje numery linii.
  - po: Blok 2
- otwarte: Co robi potok `sort | uniq -c | sort -rn`?
  - odpowiedź: Robi ranking najczęstszych wartości: zlicza powtórzenia każdej linii i sortuje od największej liczby.
### Podpowiedzi
- Blok 1
  - kierunek: Plik jest za duży, żeby go czytać. Każ komputerowi znaleźć linię z danym słowem albo linię bez powtórek.
  - narzędzie: `grep` (szukanie słowa), `sort` + `uniq -u` (linie występujące raz).
  - komenda: `grep millionth data.txt` oraz `sort data.txt | uniq -u`
  - rozwiązanie: 7→8: hasło stoi w tej samej linii co „millionth”. 8→9: `uniq` porównuje tylko sąsiednie linie, więc najpierw `sort` ustawia identyczne linie obok siebie — `uniq -u` zostawia jedyną unikalną.
- Blok 2
  - kierunek: Plik jest binarny. Wyciągnij z niego tylko czytelne fragmenty, a potem odfiltruj te z kilkoma `=`.
  - narzędzie: `strings` i `grep` połączone potokiem.
  - komenda: `strings data.txt | grep '=='`
  - rozwiązanie: Hasło to ostatni, najdłuższy ciąg w liniach zaczynających się od kilku znaków `=`.
### Omówienie
- Potok `|` pozwala złożyć małe narzędzia w jedno zapytanie — to podstawa pracy z logami i wynikami skanów.
- `sort | uniq -c | sort -rn` to ranking: tak liczysz najczęstsze IP w logach albo najczęstsze błędy.
- `strings` to pierwszy krok przy każdym nieznanym pliku binarnym (malware, firmware, zadania CTF).
### Obrona
- Analityk SOC używa tych samych potoków na logach: `grep "Failed password" auth.log | awk ... | sort | uniq -c | sort -rn` pokazuje adresy próbujące zgadywać hasła.
- `grep -r password /etc` atakujący zrobi po przejęciu maszyny. Zrób to pierwszy na swoim serwerze i usuń hasła z plików konfiguracyjnych.

## Sob: Kodowanie, kompresja i klucze SSH
cel: Rozpoznajesz base64, ROT13, hexdump i archiwa, a także logujesz się kluczem SSH.
### Blok 1
1. Bandit 10→11: `base64 -d data.txt`. Sprawdź sam: `echo -n "test" | base64`, potem odkoduj wynik.
2. Bandit 11→12: ROT13. `cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'`. Zrozum, dlaczego to szyfr tylko z nazwy.
3. Zanotuj różnicę: kodowanie (base64) ≠ szyfrowanie (wymaga klucza) ≠ hashowanie (jednokierunkowe).
### Blok 2
1. Bandit 12→13: plik to hexdump wielokrotnie skompresowanego pliku. Zrób katalog roboczy `cd $(mktemp -d)`, skopiuj plik.
2. `xxd -r data.txt > dane`. Potem w pętli: `file dane` → zmień rozszerzenie → rozpakuj (`gzip -d`, `bzip2 -d`, `tar xf`).
3. Powtarzaj, aż `file` powie „ASCII text”. Zapisz kolejność formatów, na które trafiłeś.
### Blok 3
1. Bandit 13→14: dostajesz prywatny klucz SSH. Skopiuj go na Kali: `scp -P 2220 bandit13@bandit.labs.overthewire.org:sshkey.private .`
2. `chmod 600 sshkey.private` (SSH odrzuca klucze dostępne dla innych) i `ssh -i sshkey.private bandit14@bandit.labs.overthewire.org -p 2220`.
3. Zrozum parę kluczy: prywatny zostaje u Ciebie, publiczny ląduje w `~/.ssh/authorized_keys` na serwerze.
### Blok 4
1. Spróbuj CyberChef: wklej tekst, przeciągnij „From Base64”, „ROT13”, „From Hex”. Użyj „Magic”, gdy nie wiesz, co to za kodowanie.
2. Przejdź 3 darmowe zadania z kategorii General Skills na [picoGym](https://play.picoctf.org/practice) (np. „Obedient Cat”, „Bases”).
3. Przejrzyj notatki z tygodnia i dopisz brakujące komendy do ściągi.
### Źródła
- ćwiczenie: Bandit 12→13 | https://overthewire.org/wargames/bandit/bandit13.html
- narzędzie: CyberChef | https://gchq.github.io/CyberChef/
- ctf: picoGym (darmowe zadania) | https://play.picoctf.org/practice
- film: Kodowanie vs szyfrowanie vs hashowanie | https://www.youtube.com/results?search_query=encoding+vs+encryption+vs+hashing+explained
### Zapamiętaj
- base64 rozpoznasz po znakach A–Z, a–z, 0–9, `+`, `/` i często `=` na końcu.
- `file` + rozpakowywanie w pętli to standard przy zagadkach „matrioszkach”.
- Klucz prywatny SSH musi mieć uprawnienia `600`.
### Zanotuj
- Tabela: kodowanie / szyfrowanie / hash — definicja, przykład, czy da się odwrócić.
- Komendy rozpakowywania dla gzip, bzip2, tar i jak je rozpoznać przez `file`.
### Pojęcia
- Kodowanie — zmiana zapisu bez klucza (np. base64); odwróci je każdy.
- Szyfrowanie — zmiana, którą odwrócisz tylko z kluczem.
- Hash — jednokierunkowy skrót; nie da się go odwrócić.
- Hexdump — zapis bajtów pliku w systemie szesnastkowym.
### Pytania
- zamknięte: Jakie to kodowanie?
  - base64 *
  - ROT13
  - hexdump
  - SHA256
  - kod: dGVzdAo=
  - wyjaśnienie: base64 używa znaków A–Z, a–z, 0–9, `+`, `/` i często kończy się `=`.
  - po: Blok 1
- komenda: Odkoduj base64 z pliku `data.txt`.
  - odpowiedź: base64 -d data.txt
  - akceptuj: base64 --decode data.txt || cat data.txt | base64 -d
- zamknięte: Czym różni się kodowanie od szyfrowania?
  - Kodowanie odwróci każdy, szyfrowanie wymaga klucza *
  - Niczym, to dwie nazwy tego samego
  - Kodowanie jest jednokierunkowe
  - Szyfrowania nie da się odwrócić nawet z kluczem
  - wyjaśnienie: Base64 odczyta każdy jedną komendą, więc niczego nie chroni. Szyfrogramu bez klucza nie odczytasz.
- komenda: Ustaw kluczowi `sshkey.private` uprawnienia, których wymaga SSH.
  - odpowiedź: chmod 600 sshkey.private
  - akceptuj: chmod u=rw,go= sshkey.private || chmod 400 sshkey.private
  - wyjaśnienie: SSH odrzuca klucz prywatny, który mogą czytać inni użytkownicy.
  - po: Blok 3
- otwarte: Gdzie zostaje klucz prywatny SSH, a gdzie trafia publiczny?
  - odpowiedź: Prywatny zostaje u Ciebie. Publiczny trafia na serwer do `~/.ssh/authorized_keys`.
### Podpowiedzi
- Blok 1
  - kierunek: Rozpoznaj zapis po znakach: litery, cyfry i `=` na końcu to base64; zwykłe słowa z „przestawionymi” literami to ROT13.
  - narzędzie: `base64 -d` i `tr` (zamiana liter).
  - komenda: `base64 -d data.txt` oraz `cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'`
  - rozwiązanie: Oba poziomy to odwrócenie zapisu bez klucza — wynik zawiera zdanie z hasłem.
- Blok 2
  - kierunek: To matrioszka: zrzut szesnastkowy, a w środku kolejne warstwy kompresji. Pracuj w osobnym katalogu i po każdym kroku pytaj `file`, co dostałeś.
  - narzędzie: `xxd -r`, `file`, `gzip -d`, `bzip2 -d`, `tar xf`.
  - komenda: `xxd -r data.txt > dane`, potem w kółko `file dane` → `mv` na właściwe rozszerzenie → rozpakowanie.
  - rozwiązanie: gzip wymaga końcówki `.gz` (`mv dane dane.gz && gzip -d dane.gz`), bzip2 — `.bz2`, „POSIX tar archive” rozpakuj `tar xf`. Kończysz, gdy `file` pokaże „ASCII text”.
- Blok 3
  - kierunek: Zamiast hasła dostajesz klucz prywatny. Przenieś go na Kali i zaloguj się nim na następny poziom.
  - narzędzie: `scp` (kopiowanie przez SSH), `chmod`, `ssh -i`.
  - komenda: `scp -P 2220 bandit13@bandit.labs.overthewire.org:sshkey.private .`
  - rozwiązanie: `chmod 600 sshkey.private`, potem `ssh -i sshkey.private bandit14@bandit.labs.overthewire.org -p 2220`. Zwróć uwagę: `scp` ma duże `-P`, a `ssh` małe `-p`.
### Omówienie
- Kodowanie (base64, ROT13, hex) nie chroni danych — odwróci je każdy bez klucza. Gdy coś „wygląda na zaszyfrowane”, najpierw sprawdź, czy nie jest tylko zakodowane.
- `file` w pętli to sposób na każdą matrioszkę: nie zgadujesz formatu, tylko pytasz.
- Klucz prywatny daje dostęp tak samo jak hasło. Kto go ma, ten się loguje.
### Obrona
- Nie trzymaj sekretów w base64 i nie nazywaj tego szyfrowaniem — w logach i repozytoriach to wciąż jawny tekst.
- Klucze prywatne: uprawnienia `600`, hasło do klucza (passphrase), a na serwerze w `authorized_keys` tylko klucze, których używasz. Wyciekły klucz usuwasz z `authorized_keys` od razu.

# Tydzień 2: Linux uprawnienia i procesy
pojęcia: użytkownik i grupa, rwx, chmod (ósemkowo), chown, SUID, SGID, sticky bit, sudo, proces i PID, systemd, cron, netcat
film: Uprawnienia w Linuxie (rwx, SUID) | https://www.youtube.com/results?search_query=linux+file+permissions+suid+sgid+sticky+bit+explained
projekt: Notatka-pojęcie „Uprawnienia w Linuxie” z przykładami + writeup Bandit 11–24 w repo

## Pon: Użytkownicy, grupy i uprawnienia rwx
cel: Czytasz uprawnienia z `ls -l`, zmieniasz je `chmod` (literowo i ósemkowo) i wiesz, gdzie Linux trzyma użytkowników.
### Blok 1
1. `id` i `groups`: kim jesteś i w jakich grupach. `cat /etc/passwd | head` — rozbierz jedną linię (login:x:UID:GID:opis:dom:powłoka).
2. `ls -l /etc/shadow` — dlaczego zwykły użytkownik nie może tego czytać? Co tam jest? (hashe haseł).
3. Utwórz plik `test.txt` i odczytaj `-rw-r--r--`: typ, właściciel (rw-), grupa (r--), inni (r--).
4. Zmień: `chmod g+w test.txt`, `chmod 640 test.txt`, `chmod u+x`. Po każdej zmianie `ls -l`. Policz ósemkowo: r=4, w=2, x=1.
### Blok 2
1. Przejdź zadania 1–5 w [Linux Fundamentals Part 2](https://tryhackme.com/room/linuxfundamentalspart2) (uprawnienia, użytkownicy, katalogi systemowe).
2. Utwórz użytkownika testowego: `sudo useradd -m test2`, `sudo passwd test2`, `su - test2`. Spróbuj czytać swój plik `640` — działa?
3. Uprawnienia katalogu: `x` na katalogu = możesz do niego wejść. Sprawdź `chmod 600 katalog` i spróbuj `cd`.
4. Usuń użytkownika: `sudo userdel -r test2`.
### Źródła
- lab: TryHackMe — Linux Fundamentals Part 2 | https://tryhackme.com/room/linuxfundamentalspart2
- docs: Uprawnienia plików (ArchWiki) | https://wiki.archlinux.org/title/File_permissions_and_attributes
- narzędzie: Kalkulator chmod | https://chmod-calculator.com
### Zapamiętaj
- `755` = rwxr-xr-x (programy, katalogi), `644` = rw-r--r-- (zwykłe pliki), `600` = tylko właściciel (klucze, sekrety).
- `/etc/passwd` jest czytelny dla wszystkich; hashe haseł są w `/etc/shadow` (tylko root).
- `x` na katalogu to prawo wejścia, `r` to prawo listowania.
### Zanotuj
- Tabela ósemkowa rwx (0–7) i 4 typowe zestawy uprawnień z zastosowaniem.
- Rozbiór linii z `/etc/passwd`.
### Pytania
- komenda: Ustaw plikowi `test.txt` uprawnienia: właściciel czyta i pisze, grupa tylko czyta, inni nic (zapis ósemkowy).
  - odpowiedź: chmod 640 test.txt
  - akceptuj: chmod 0640 test.txt
  - wyjaśnienie: 6 = rw- (4+2), 4 = r--, 0 = brak dostępu.
  - po: Blok 1
- zamknięte: Katalog ma uprawnienia `600`. Dlaczego jego właściciel nie może zrobić do niego `cd`?
  - Brakuje `x`, czyli prawa wejścia do katalogu *
  - Brakuje `r`, czyli prawa listowania
  - Do `cd` zawsze potrzebny jest root
  - Katalog musi mieć ustawiony bit SUID
  - wyjaśnienie: Na katalogu `x` oznacza wejście, a `r` listowanie zawartości. `600` daje rw-, bez `x`.
  - po: Blok 2
- zamknięte: Gdzie Linux trzyma hashe haseł użytkowników?
  - W `/etc/shadow`, czytelnym tylko dla roota *
  - W `/etc/passwd`, czytelnym dla wszystkich
  - W `/etc/group`
  - W `~/.ssh/authorized_keys`
  - wyjaśnienie: `/etc/passwd` opisuje konta i jest czytelny dla każdego, dlatego hashe przeniesiono do `/etc/shadow`.

## Wt: Procesy, usługi i logi
cel: Widzisz, co działa w systemie, zarządzasz usługami przez systemd i szukasz zdarzeń w logach.
### Blok 1
1. `ps aux | head`, `ps aux | grep ssh`, `top` (wyjście `q`). Kolumny: USER, PID, %CPU, COMMAND.
2. Uruchom `sleep 300 &`, znajdź jego PID (`jobs`, `pgrep sleep`) i zakończ `kill PID`. Różnica: `kill` (SIGTERM) vs `kill -9` (SIGKILL).
3. Przejdź zadania o procesach w [Linux Fundamentals Part 3](https://tryhackme.com/room/linuxfundamentalspart3).
### Blok 2
1. systemd: `systemctl status ssh`, `sudo systemctl start ssh`, `sudo systemctl enable ssh`. Co robi `enable` w porównaniu do `start`?
2. Logi: `journalctl -u ssh --since "1 hour ago"`. Zaloguj się do siebie `ssh localhost` i znajdź ten wpis.
3. Porty nasłuchujące: `ss -tulpn`. Które procesy czekają na połączenia z sieci?
4. Wyłącz SSH, jeśli go nie potrzebujesz: `sudo systemctl disable --now ssh`.
### Źródła
- lab: TryHackMe — Linux Fundamentals Part 3 | https://tryhackme.com/room/linuxfundamentalspart3
- docs: systemd (ArchWiki) | https://wiki.archlinux.org/title/Systemd
- film: Procesy i sygnały w Linuxie | https://www.youtube.com/results?search_query=linux+processes+signals+ps+kill+tutorial
### Zapamiętaj
- `ss -tulpn` = jakie usługi nasłuchują. Pierwsza rzecz po wejściu na serwer i przed skanem z zewnątrz.
- Usługa działająca jako root, którą można przejąć, to droga do eskalacji uprawnień.
- `journalctl -u usługa` pokazuje logi konkretnej usługi.
### Zanotuj
- Ściąga: ps, top, kill, systemctl (status/start/enable), journalctl, ss.
- Lista portów nasłuchujących na Twoim Kali i co je otworzyło.
### Pytania
- komenda: Pokaż porty nasłuchujące (TCP i UDP) razem z procesami, bez zamiany numerów na nazwy.
  - odpowiedź: ss -tulpn
  - akceptuj: ss -tulnp || ss -lntup || ss -plunt || sudo ss -tulpn || sudo ss -tulnp
  - wyjaśnienie: t = TCP, u = UDP, l = nasłuch, p = proces, n = numery zamiast nazw.
  - po: Blok 2
- zamknięte: Czym różni się `systemctl enable ssh` od `systemctl start ssh`?
  - `enable` włącza usługę przy starcie systemu, `start` uruchamia ją teraz *
  - `enable` uruchamia usługę teraz, `start` przy starcie systemu
  - Niczym, to dwie nazwy tego samego polecenia
  - `enable` działa tylko dla roota, a `start` może wpisać każdy użytkownik
  - wyjaśnienie: Jedno nie zastępuje drugiego. Oba naraz: `systemctl enable --now ssh`.
  - po: Blok 2
- otwarte: Kiedy użyjesz `kill`, a kiedy `kill -9`?
  - odpowiedź: `kill` (SIGTERM) prosi proces o zakończenie i pozwala mu posprzątać. `kill -9` (SIGKILL) ubija go natychmiast — tylko gdy nie reaguje na SIGTERM.
  - po: Blok 1

## Śr: Skrypt szukający niebezpiecznych uprawnień
cel: Piszesz skrypt, który znajduje pliki SUID i katalogi zapisywalne dla wszystkich — prototyp narzędzia do eskalacji uprawnień.
### Blok 1
1. Przetestuj ręcznie: `find / -perm -4000 -type f 2>/dev/null` (SUID) i `find / -writable -type d 2>/dev/null | head` (zapisywalne katalogi).
2. Utwórz `~/skrypty/perm-audit.sh` z funkcjami: `suid() { find / -perm -4000 -type f 2>/dev/null; }` i analogiczną `writable`.
3. Dodaj nagłówki sekcji: `echo -e "\n[+] Pliki SUID"`. Kolory: `\e[32m` zielony, `\e[0m` reset.
### Blok 2
1. Dodaj sekcję `sudo -l 2>/dev/null` i `cat /etc/crontab`.
2. Zapisz wynik do pliku z datą: `./perm-audit.sh | tee audit-$(date +%F).txt`.
3. Porównaj listę SUID z [GTFOBins](https://gtfobins.org) — które programy z Twojej listy tam są?
4. Commit do repo `narzedzia` z README: co robi skrypt i przykład wyniku.
### Źródła
- narzędzie: GTFOBins | https://gtfobins.org
- narzędzie: ShellCheck | https://www.shellcheck.net
- artykuł: Basic Linux Privilege Escalation (g0tmi1k) | https://blog.g0tmi1k.com/2011/08/basic-linux-privilege-escalation/
### Zapamiętaj
- `-perm -4000` szuka bitu SUID, `-perm -2000` SGID.
- Funkcje w Bashu porządkują skrypt i pozwalają uruchamiać części osobno.
- `tee` pokazuje wynik na ekranie i jednocześnie zapisuje go do pliku.
### Zanotuj
- Kod skryptu z komentarzami w notatce i link do repo.
### Pytania
- komenda: Znajdź w całym systemie zwykłe pliki z bitem SUID i ukryj komunikaty o błędach.
  - odpowiedź: find / -perm -4000 -type f 2>/dev/null
  - akceptuj: find / -type f -perm -4000 2>/dev/null || find / -perm -u=s -type f 2>/dev/null || find / -type f -perm -u=s 2>/dev/null
  - wyjaśnienie: `-perm -4000` = ustawiony bit SUID, `2>/dev/null` wyrzuca „Permission denied”.
  - po: Blok 1

## Czw: SUID, sudo i połączenia sieciowe w Bandit
cel: Rozumiesz SUID i sudo, łączysz się z usługami przez netcat i openssl.
### Blok 1
1. Teoria: SUID na pliku = program działa z uprawnieniami WŁAŚCICIELA pliku (np. `passwd` jako root). Sprawdź `ls -l /usr/bin/passwd` (litera `s`).
2. `sudo -l` pokazuje, co możesz uruchomić jako root. Zapisz wynik na Kali.
3. Bandit 14→15: wyślij hasło na port 30000: `echo HASLO | nc localhost 30000` albo `nc localhost 30000` i wklej.
4. Bandit 15→16: to samo, ale przez SSL na porcie 30001: `openssl s_client -connect localhost:30001` (wklej hasło).
### Blok 2
1. Bandit 16→17: znajdź porty 31000–32000 z SSL: `nmap -sV -p31000-32000 localhost`. Jeden zwraca klucz SSH. Zapisz go i użyj jak w poziomie 13.
2. Bandit 17→18: `diff passwords.old passwords.new`.
3. Bandit 18→19: `.bashrc` Cię wylogowuje. Uruchom komendę przez SSH bez powłoki: `ssh bandit18@... -p 2220 cat readme`.
### Źródła
- ćwiczenie: Bandit 14→15 | https://overthewire.org/wargames/bandit/bandit15.html
- docs: netcat (ncat) | https://nmap.org/ncat/guide/
- film: Netcat w praktyce | https://www.youtube.com/results?search_query=netcat+tutorial+for+beginners
### Zapamiętaj
- `nc host port` to „ręczny” klient TCP: do testowania usług, przesyłania danych i reverse shelli.
- `openssl s_client -connect host:port` to netcat dla usług z TLS.
- Komenda dopisana do `ssh` wykonuje się zamiast interaktywnej powłoki.
### Zanotuj
- Różnica SUID vs sudo własnymi słowami.
- Komendy nc i openssl s_client z przykładami.
### Pytania
- zamknięte: Plik `/usr/bin/passwd` ma bit SUID i należy do roota. Z czyimi uprawnieniami działa, gdy uruchomi go zwykły użytkownik?
  - Z uprawnieniami roota, bo root jest właścicielem pliku *
  - Z uprawnieniami użytkownika, który go uruchomił
  - Z uprawnieniami grupy użytkownika
  - Z uprawnieniami konta `nobody`
  - wyjaśnienie: SUID znaczy: „działaj jako właściciel pliku”. Dlatego błąd w programie SUID roota bywa drogą do przejęcia systemu.
  - po: Blok 1
- komenda: Otwórz „ręczne” połączenie z usługą TLS na porcie 30001 hosta `localhost`.
  - odpowiedź: openssl s_client -connect localhost:30001
  - akceptuj: openssl s_client localhost:30001 || ncat --ssl localhost 30001
  - wyjaśnienie: Zwykły `nc` nie umie TLS — `openssl s_client` zestawia szyfrowane połączenie i oddaje Ci klawiaturę.
  - po: Blok 1
- otwarte: Czym różni się SUID od sudo?
  - odpowiedź: SUID to cecha pliku: każdy, kto go uruchomi, działa jako właściciel pliku. sudo to reguły w `/etc/sudoers`: określone osoby mogą uruchamiać określone polecenia jako inny użytkownik.

## Sob: SUID w praktyce, nasłuch i cron
cel: Wykorzystujesz plik SUID, uruchamiasz nasłuch netcat i czytasz zadania cron — trzy klasyczne techniki eskalacji.
### Blok 1
1. Bandit 19→20: plik `bandit20-do` ma SUID. Uruchom `./bandit20-do` bez argumentów, potem `./bandit20-do cat /etc/bandit_pass/bandit20`.
2. Zapisz, dlaczego to działa: program wykonał `cat` z uprawnieniami właściciela (bandit20).
### Blok 2
1. Bandit 20→21: potrzebujesz dwóch terminali. Użyj `tmux`: `tmux`, `Ctrl+b` potem `%` (podział), `Ctrl+b` i strzałka (przełączanie).
2. W jednym: `echo HASLO_BANDIT20 | nc -lvnp 4444`. W drugim: `./suconnect 4444`.
3. Rozbierz `nc -lvnp`: l = nasłuch, v = gadatliwie, n = bez DNS, p = port. To samo zrobisz przy reverse shellach.
### Blok 3
1. Bandit 21→22: `ls /etc/cron.d/`, `cat /etc/cron.d/cronjob_bandit22`, przeczytaj skrypt, który uruchamia, i plik, do którego zapisuje hasło.
2. Bandit 22→23: skrypt liczy nazwę pliku z md5. Uruchom fragment skryptu ręcznie, podstawiając `bandit23`.
3. Naucz się czytać wpis cron: `* * * * *` = minuta, godzina, dzień miesiąca, miesiąc, dzień tygodnia.
### Blok 4
1. Bandit 23→24: cron uruchamia skrypty z `/var/spool/bandit24/foo`. Napisz własny skrypt, który kopiuje `/etc/bandit_pass/bandit24` do Twojego katalogu w `/tmp`.
2. Pamiętaj o `chmod 777` dla katalogu w `/tmp` i `chmod +x` dla skryptu. Poczekaj minutę.
3. Zapisz w notatce: „cron uruchamia jako inny użytkownik skrypt z katalogu, do którego mogę pisać” = eskalacja uprawnień.
### Źródła
- ćwiczenie: Bandit 19→20 | https://overthewire.org/wargames/bandit/bandit20.html
- narzędzie: crontab.guru — tłumaczy wpisy cron | https://crontab.guru
- docs: tmux — ściąga | https://tmuxcheatsheet.com
### Zapamiętaj
- SUID + program, który wykona dowolną komendę = komenda z uprawnieniami właściciela.
- Cron uruchamiający zapisywalny skrypt to jedna z najczęstszych dróg do roota na maszynach CTF.
- tmux pozwala mieć kilka terminali w jednym oknie i przetrwać zerwane połączenie.
### Zanotuj
- Writeup Bandit 19–24: problem, komenda, dlaczego działa.
- Ściąga tmux (5 skrótów).
### Pytania
- zamknięte: Cron roota co minutę uruchamia `/opt/backup.sh`, a Ty możesz pisać do tego pliku. Co to oznacza?
  - Dopisane przez Ciebie polecenie wykona się jako root *
  - Polecenie wykona się z Twoimi uprawnieniami
  - Cron odmówi uruchomienia zmienionego pliku
  - Nic, dopóki nie znasz hasła roota
  - wyjaśnienie: Proces crona działa jako właściciel zadania. Zapisywalny skrypt w cronie roota to klasyczna eskalacja uprawnień.
  - po: Blok 4
- komenda: Uruchom netcat w trybie nasłuchu na porcie 4444 (gadatliwie, bez DNS).
  - odpowiedź: nc -lvnp 4444
  - akceptuj: nc -nlvp 4444 || nc -nvlp 4444 || nc -lnvp 4444
  - wyjaśnienie: l = nasłuch, v = więcej informacji, n = bez DNS, p = port. Tak samo odbierzesz reverse shella.
  - po: Blok 2

# Tydzień 3: Sieci TCP/IP i DNS
pojęcia: model OSI i TCP/IP, adres IP, maska i CIDR, brama, port, TCP vs UDP, three-way handshake, flagi TCP, DNS i typy rekordów, Wireshark
film: Professor Messer — Network+ (wybrane lekcje o TCP/IP) | https://www.youtube.com/results?search_query=professor+messer+network%2B+n10-009+tcp+udp
projekt: Notatka „Sieci w pigułce” z diagramem modelu TCP/IP + kalkulator podsieci w Pythonie w repo `narzedzia`

## Pon: Model TCP/IP, adresy IP i podsieci
cel: Tłumaczysz warstwy modelu, liczysz podsieć z zapisu CIDR i znasz najważniejsze porty.
### Blok 1
1. Obejrzyj lekcje Professora Messera o modelu OSI i adresacji IPv4 (darmowe wideo). Narysuj w notatce 4 warstwy TCP/IP i do każdej wpisz przykład (Ethernet, IP, TCP, HTTP).
2. `ip a` na Kali: znajdź swój adres, maskę (`/24`) i interfejs. `ip route`: znajdź bramę domyślną.
3. CIDR: `/24` = 256 adresów (254 hostów), `/16` = 65 536. Policz ręcznie, ile hostów ma `/26` i `/28`.
### Blok 2
1. Zrób 10 zadań na [subnettingpractice.com](https://subnettingpractice.com). Nie używaj kalkulatora — chodzi o zrozumienie.
2. Zapamiętaj zakresy prywatne: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, plus `127.0.0.0/8` (loopback).
3. Lista portów do zapamiętania: 21 FTP, 22 SSH, 23 Telnet, 25 SMTP, 53 DNS, 80 HTTP, 110 POP3, 139/445 SMB, 143 IMAP, 443 HTTPS, 3306 MySQL, 3389 RDP. Zrób z nich fiszki.
### Źródła
- kurs: Professor Messer — Network+ (darmowy) | https://www.professormesser.com
- ćwiczenie: Subnetting Practice | https://subnettingpractice.com
- lab: TryHackMe — What is Networking? | https://tryhackme.com/room/whatisnetworking
### Zapamiętaj
- Adres IP + maska mówi, które adresy są „w mojej sieci” (komunikacja bez routera).
- Port identyfikuje usługę na hoście: IP to budynek, port to numer mieszkania.
- Prywatne adresy nie są widoczne w internecie (NAT).
### Zanotuj
- Diagram warstw z przykładami protokołów.
- Tabela portów i jak policzyć liczbę hostów z CIDR (wzór 2^(32−n) − 2).
### Pytania
- zadanie: Ile adresów dla hostów ma podsieć `/26`?
  - odpowiedź: 62
  - format: sama liczba
  - wyjaśnienie: 2^(32−26) = 64 adresy, minus adres sieci i broadcast = 62.
  - po: Blok 1
- zamknięte: Który adres jest prywatny (niewidoczny w internecie)?
  - `172.20.5.4` *
  - `172.40.5.4`
  - `11.0.0.7`
  - `193.168.1.10`
  - wyjaśnienie: Zakresy prywatne: 10.0.0.0/8, 172.16.0.0/12 (czyli 172.16–172.31) i 192.168.0.0/16.
  - po: Blok 2
- zamknięte: Skan pokazuje otwarte porty 139 i 445. Jaka to usługa?
  - SMB — udziały plików Windows *
  - RDP — zdalny pulpit
  - MySQL — baza danych
  - IMAP — poczta
  - wyjaśnienie: 445 to SMB, 139 to jego starszy wariant przez NetBIOS. RDP działa na 3389, MySQL na 3306.
  - po: Blok 2

## Wt: TCP, UDP i handshake w Wiresharku
cel: Widzisz na własne oczy three-way handshake i rozumiesz różnicę między TCP a UDP.
### Blok 1
1. Teoria: TCP = połączenie, potwierdzenia, kolejność (SYN → SYN/ACK → ACK). UDP = bez połączenia, szybko, bez gwarancji (DNS, streaming).
2. Uruchom Wireshark na Kali (`sudo wireshark`), wybierz interfejs `eth0`, start.
3. W terminalu: `curl http://example.com`. Zatrzymaj przechwytywanie.
4. Filtr `tcp.port == 80`. Znajdź 3 pierwsze pakiety: SYN, SYN-ACK, ACK. Zrób zrzut ekranu do notatki.
### Blok 2
1. Prawy klik na pakiet HTTP → Follow → TCP Stream. Zobacz pełne żądanie i odpowiedź jako tekst.
2. Filtr `dns`: znajdź zapytanie o example.com i odpowiedź (to UDP, port 53).
3. Pobierz `http.cap` z [Wireshark Sample Captures](https://wiki.wireshark.org/SampleCaptures) i odpowiedz: jaki serwer WWW, jaki plik pobrano?
4. Zakończenie połączenia: znajdź pakiety z flagą FIN albo RST.
### Źródła
- narzędzie: Wireshark | https://www.wireshark.org
- ćwiczenie: Wireshark Sample Captures | https://wiki.wireshark.org/SampleCaptures
- film: TCP three-way handshake w Wiresharku | https://www.youtube.com/results?search_query=tcp+three+way+handshake+wireshark
### Zapamiętaj
- Skanowanie portów opiera się na handshake: odpowiedź SYN-ACK = port otwarty, RST = zamknięty.
- Follow TCP Stream to najszybszy sposób na odczytanie nieszyfrowanej rozmowy.
- HTTP bez S widać w Wiresharku jako zwykły tekst — dlatego HTTPS.
### Zanotuj
- Zrzut handshake z opisem flag.
- 5 filtrów Wiresharka: `ip.addr ==`, `tcp.port ==`, `http`, `dns`, `tcp.flags.syn == 1`.
### Pytania
- zamknięte: Jaka jest kolejność pakietów w three-way handshake?
  - SYN → SYN/ACK → ACK *
  - SYN → ACK → SYN/ACK
  - ACK → SYN → FIN
  - SYN/ACK → SYN → ACK
  - wyjaśnienie: Klient zaczyna SYN, serwer potwierdza i zaczyna swoją stronę (SYN/ACK), klient potwierdza (ACK).
  - po: Blok 1
- zamknięte: Wysyłasz SYN na port i dostajesz RST. Co to znaczy?
  - Port jest zamknięty *
  - Port jest otwarty
  - Zapora po cichu odrzuciła pakiet
  - Host nie istnieje
  - wyjaśnienie: RST = host odpowiada, ale nic tam nie nasłuchuje. Cisza oznacza zwykle filtrowanie.

## Śr: Kalkulator podsieci w Pythonie
cel: Piszesz pierwszy przydatny program w Pythonie z modułem `ipaddress`.
### Blok 1
1. Uruchom `python3`. Wpisz: `import ipaddress`, `n = ipaddress.ip_network("192.168.1.0/26")`, potem `n.num_addresses`, `n.netmask`, `n.broadcast_address`.
2. `list(n.hosts())[:3]` — pierwsze hosty. `ipaddress.ip_address("192.168.1.70") in n` — czy adres jest w sieci?
3. Utwórz plik `podsiec.py` i przenieś te linie do funkcji `info(cidr)`, która wypisuje: sieć, maskę, broadcast, liczbę hostów, pierwszy i ostatni host.
### Blok 2
1. Pobierz argument z linii poleceń: `import sys`, `info(sys.argv[1])`. Uruchom `python3 podsiec.py 10.10.0.0/20`.
2. Obsłuż błąd: `try: ... except ValueError: print("Zły zapis CIDR")`.
3. Dodaj opcję: jeśli podano drugi argument (adres IP), wypisz, czy należy do sieci.
4. Commit do repo `narzedzia` z przykładem użycia w README.
### Źródła
- docs: Moduł ipaddress | https://docs.python.org/3/library/ipaddress.html
- kurs: Python — oficjalny tutorial | https://docs.python.org/3/tutorial/
- kurs: Automate the Boring Stuff — rozdział 1 | https://automatetheboringstuff.com/2e/chapter1/
### Zapamiętaj
- Biblioteka standardowa Pythona ma gotowe moduły do sieci, nie musisz liczyć bitów ręcznie.
- `sys.argv` to lista argumentów (`[0]` to nazwa skryptu).
- `try/except` chroni program przed błędnym wejściem.
### Zanotuj
- Kod programu i przykładowy wynik.
### Pytania
- zamknięte: Co zwróci `ipaddress.ip_address("192.168.1.70") in ipaddress.ip_network("192.168.1.0/26")`?
  - `False`, bo /26 kończy się na .63 *
  - `True`, bo zgadzają się trzy pierwsze oktety
  - Błąd `ValueError`
  - `True`, bo /26 obejmuje cały zakres .0–.255
  - wyjaśnienie: `/26` to 64 adresy: od .0 do .63. Adres .70 należy już do następnej podsieci.
  - po: Blok 1

## Czw: DNS w szczegółach
cel: Wiesz, jak działa rozwiązywanie nazw, znasz typy rekordów i odpytujesz DNS przez `dig`.
### Blok 1
1. Przejdź pokój [DNS in Detail](https://tryhackme.com/room/dnsindetail) (darmowy): hierarchia, typy rekordów, jak działa zapytanie.
2. Narysuj drogę zapytania: przeglądarka → cache → resolver → serwer root → TLD (.pl) → serwer autorytatywny.
### Blok 2
1. `dig example.com`, `dig example.com MX`, `dig example.com TXT`, `dig example.com NS`. Rozpoznaj sekcje ANSWER i AUTHORITY.
2. `dig +short` daje sam wynik. `dig @1.1.1.1 example.com` pyta konkretny serwer.
3. Rekord PTR (odwrotny): `dig -x 1.1.1.1`.
4. Ćwiczenie dla pentestera: sprawdź rekordy TXT kilku dużych firm — znajdziesz SPF, weryfikacje usług (np. Google, Microsoft). Co zdradzają o używanych usługach?
### Źródła
- lab: TryHackMe — DNS in Detail (darmowy) | https://tryhackme.com/room/dnsindetail
- artykuł: How DNS works (komiks) | https://dnsimple.com/comics/how-dns-works/
- docs: dig — strona man | https://linux.die.net/man/1/dig
### Zapamiętaj
- A = IPv4, AAAA = IPv6, CNAME = alias, MX = poczta, TXT = tekst (SPF, weryfikacje), NS = serwery nazw, PTR = odwrotny.
- DNS to pierwsze źródło informacji w rekonesansie: subdomeny, dostawcy poczty i chmury.
- DNS używa UDP/53 (TCP/53 przy dużych odpowiedziach i transferach stref).
### Zanotuj
- Tabela typów rekordów z przykładem z `dig`.
- Diagram rozwiązywania nazwy.
### Pytania
- komenda: Zapytaj serwer DNS `1.1.1.1` o rekordy MX domeny `example.com`.
  - odpowiedź: dig @1.1.1.1 example.com MX
  - akceptuj: dig example.com MX @1.1.1.1 || dig MX example.com @1.1.1.1 || dig @1.1.1.1 MX example.com
  - wyjaśnienie: `@adres` wybiera serwer, `MX` to serwery poczty domeny.
  - po: Blok 2
- zamknięte: Który rekord DNS najczęściej zdradza, z jakich usług zewnętrznych korzysta firma?
  - TXT *
  - PTR
  - A
  - SOA
  - wyjaśnienie: W TXT siedzą SPF i kody weryfikacji usług (Google, Microsoft, narzędzia marketingowe) — darmowy rekonesans.
  - po: Blok 2

## Sob: Analiza ruchu — zagadki z plików pcap
cel: Wyciągasz informacje z gotowych nagrań ruchu sieciowego tak, jak w zadaniach CTF i analizie incydentów.
### Blok 1
1. Na [picoGym](https://play.picoctf.org/practice) filtruj kategorię Forensics i wyszukaj zadania z Wiresharkiem (np. „Wireshark doo dooo do doo”).
2. Metoda: Statistics → Protocol Hierarchy (co jest w pliku), Statistics → Conversations (kto z kim), potem filtry.
### Blok 2
1. Drugie zadanie z pcap z picoGym. Użyj File → Export Objects → HTTP, żeby wyciągnąć przesłane pliki.
2. Zapisz, którego widoku użyłeś do znalezienia flagi.
### Blok 3
1. Pobierz z [Sample Captures](https://wiki.wireshark.org/SampleCaptures) nagranie z DNS albo FTP. Odpowiedz: jakie nazwy odpytywano, jakie dane logowania przeszły otwartym tekstem?
2. FTP: filtr `ftp` i szukaj komend USER i PASS. Wniosek: dlaczego FTP i Telnet są niebezpieczne.
### Blok 4
1. Sprawdź, czy rozumiesz pole „Umiem po tygodniu” — wytłumacz na głos handshake i działanie DNS.
2. Uzupełnij notatkę „Sieci w pigułce”: warstwy, porty, TCP vs UDP, DNS, filtry Wiresharka.
### Źródła
- ctf: picoGym — Forensics | https://play.picoctf.org/practice
- ćwiczenie: Wireshark Sample Captures | https://wiki.wireshark.org/SampleCaptures
- docs: Wireshark User's Guide | https://www.wireshark.org/docs/wsug_html_chunked/
### Zapamiętaj
- Statistics → Protocol Hierarchy i Conversations dają obraz całego nagrania w minutę.
- Export Objects wyciąga pliki przesłane przez HTTP/SMB.
- Protokoły tekstowe (FTP, Telnet, HTTP) zdradzają hasła każdemu, kto podsłuchuje.
### Zanotuj
- Metoda analizy pcap w 5 krokach.
- Rozwiązania zadań picoCTF (bez flag) w writeupie.
### Pytania
- zamknięte: Dostajesz nieznany plik pcap. Od czego zaczynasz w Wiresharku?
  - Statistics → Protocol Hierarchy i Conversations *
  - Czytania pakietów po kolei, od pierwszego do ostatniego
  - Eksportu wszystkich obiektów HTTP
  - Filtra `tcp.port == 80`
  - wyjaśnienie: Najpierw obraz całości: jakie protokoły i kto z kim rozmawia. Dopiero potem filtry.
  - po: Blok 1
- otwarte: Dlaczego FTP i Telnet uznaje się za niebezpieczne?
  - odpowiedź: Przesyłają login, hasło i dane otwartym tekstem, więc każdy, kto podsłuchuje ruch, przeczyta je np. w Follow TCP Stream. Zamienniki: SFTP i SSH.
  - po: Blok 3

# Tydzień 4: HTTP i strony WWW
pojęcia: żądanie i odpowiedź HTTP, metody GET/POST, kody statusu, nagłówki, ciasteczka, sesja, HTML/JS, DevTools, robots.txt, curl
film: Hacker101 — Web In Depth | https://www.youtube.com/results?search_query=hacker101+web+in+depth
projekt: Ściąga „HTTP” (metody, statusy, nagłówki) + writeup zadań web z picoCTF i pierwszych poziomów Natas

## Pon: Anatomia żądania HTTP
cel: Czytasz surowe żądanie i odpowiedź HTTP, znasz metody i kody statusu.
### Blok 1
1. Przejdź pokój [HTTP in Detail](https://tryhackme.com/room/httpindetail) (darmowy): URL, metody, statusy, nagłówki, ciasteczka.
2. `curl -v http://example.com`: linie z `>` to żądanie, z `<` odpowiedź. Znajdź metodę, ścieżkę, Host, status, Content-Type.
### Blok 2
1. Wyślij różne metody: `curl -X POST https://httpbin.org/post -d "login=test"`, `curl -I https://example.com` (tylko nagłówki, HEAD).
2. Kody statusu: wymuś je przez `curl -i https://httpbin.org/status/404` i `/status/302`. Co robi `curl -L` przy 302?
3. Nagłówki odpowiedzi związane z bezpieczeństwem: sprawdź `curl -I https://github.com` i znajdź `Strict-Transport-Security`, `Content-Security-Policy`.
### Źródła
- lab: TryHackMe — HTTP in Detail (darmowy) | https://tryhackme.com/room/httpindetail
- docs: MDN — Przegląd HTTP | https://developer.mozilla.org/pl/docs/Web/HTTP/Overview
- narzędzie: httpbin — serwer testowy | https://httpbin.org
### Zapamiętaj
- 2xx sukces, 3xx przekierowanie, 4xx błąd klienta (401 brak logowania, 403 zakaz, 404 brak), 5xx błąd serwera.
- GET przenosi parametry w URL, POST w treści żądania.
- HTTP jest bezstanowy: stan (logowanie) trzyma ciasteczko sesji.
### Zanotuj
- Rozpisane żądanie i odpowiedź z `curl -v` z opisem każdej linii.
- Tabela kodów statusu, które warto znać.
### Pytania
- zamknięte: Serwer odpowiada 401, a gdzie indziej 403. Jaka jest różnica?
  - 401 = musisz się zalogować, 403 = nie masz uprawnień *
  - 401 = brak uprawnień, 403 = strona nie istnieje
  - 401 = błąd po stronie serwera, 403 = błąd po stronie klienta
  - Oba znaczą to samo
  - wyjaśnienie: 403 jest ciekawe w testach: zasób istnieje, tylko dostęp jest ograniczony.
  - po: Blok 2
- komenda: Pobierz tylko nagłówki odpowiedzi strony `https://example.com` (metoda HEAD).
  - odpowiedź: curl -I https://example.com
  - akceptuj: curl --head https://example.com || curl -I https://example.com/
  - wyjaśnienie: `-I` wysyła HEAD. `-i` to co innego: zwykłe GET z nagłówkami i treścią.
  - po: Blok 2
- otwarte: HTTP jest bezstanowy. Skąd więc serwer wie, że jesteś zalogowany?
  - odpowiedź: Po zalogowaniu serwer ustawia ciasteczko z identyfikatorem sesji, a przeglądarka dołącza je do każdego kolejnego żądania. Serwer rozpoznaje Cię po tym identyfikatorze.

## Wt: Ciasteczka, sesje i narzędzia deweloperskie
cel: Podglądasz i zmieniasz ciasteczka w przeglądarce i rozumiesz, jak strona pamięta zalogowanego użytkownika.
### Blok 1
1. Przejdź pokoje [How websites work](https://tryhackme.com/room/howwebsiteswork) i [Putting it all together](https://tryhackme.com/room/puttingitalltogether).
2. W Firefoksie `F12` → zakładka Sieć (Network). Odśwież dowolną stronę i kliknij pierwsze żądanie: nagłówki, ciasteczka, odpowiedź.
### Blok 2
1. Zakładka Pamięć (Storage) → Ciasteczka. Zobacz flagi `HttpOnly`, `Secure`, `SameSite` i zapisz, przed czym chroni każda.
2. Zadanie picoCTF „Cookies” na [picoGym](https://play.picoctf.org/practice) (kategoria Web): zmień wartość ciasteczka w DevTools i obserwuj odpowiedź.
3. Zadanie „GET aHEAD”: wyślij żądanie HEAD przez `curl -I`.
### Źródła
- lab: TryHackMe — How websites work | https://tryhackme.com/room/howwebsiteswork
- docs: MDN — Ciasteczka HTTP | https://developer.mozilla.org/pl/docs/Web/HTTP/Cookies
- ctf: picoGym — Web Exploitation | https://play.picoctf.org/practice
### Zapamiętaj
- Ciasteczko sesji = przepustka. Kto je ma, jest Tobą (dlatego XSS kradnie ciasteczka, a `HttpOnly` to blokuje).
- Wszystko po stronie klienta (HTML, JS, ciasteczka) jest pod kontrolą atakującego.
### Zanotuj
- Flagi ciasteczek i przed czym chronią.
- Rozwiązanie zadań picoCTF (metoda, bez flag).
### Pytania
- zamknięte: Która flaga ciasteczka utrudnia kradzież sesji przez XSS?
  - `HttpOnly` *
  - `Secure`
  - `SameSite`
  - `Path`
  - wyjaśnienie: `HttpOnly` ukrywa ciasteczko przed JavaScriptem. `Secure` wymusza HTTPS, `SameSite` ogranicza wysyłanie z innych stron (CSRF).
  - po: Blok 2
- zamknięte: Strona ukrywa przycisk „Usuń użytkownika” przed zwykłym kontem samym JavaScriptem. Czy to zabezpieczenie?
  - Nie — żądanie można wysłać ręcznie, liczy się kontrola na serwerze *
  - Tak, bo zwykły użytkownik nie zobaczy przycisku ani adresu, pod który wysyła żądanie
  - Tak, jeśli kod JavaScript jest zaciemniony i trudno go przeczytać
  - Tak, jeśli strona używa HTTPS
  - wyjaśnienie: Wszystko po stronie klienta kontroluje atakujący. Uprawnienia sprawdza serwer.

## Śr: Python requests — automatyzacja HTTP
cel: Wysyłasz żądania HTTP z Pythona, utrzymujesz sesję i logujesz się do strony testowej skryptem.
### Blok 1
1. `pip install requests` (na Kali zwykle jest). W `python3`: `import requests`, `r = requests.get("https://httpbin.org/get", params={"q": "test"})`, potem `r.status_code`, `r.headers`, `r.json()`.
2. POST: `requests.post("https://httpbin.org/post", data={"login": "a", "haslo": "b"}).json()["form"]`.
3. Nagłówki: `requests.get(url, headers={"User-Agent": "cyber-quest"})`. Sprawdź na `/headers`.
### Blok 2
1. Sesja z ciasteczkami: `s = requests.Session()`, `s.get("https://httpbin.org/cookies/set?sesja=123")`, `s.get("https://httpbin.org/cookies").json()`.
2. Napisz `http_info.py URL`: wypisuje status, serwer (`Server`), nagłówki bezpieczeństwa (obecne/brak) i liczbę ciasteczek.
3. Commit do repo `narzedzia` — rozwiniesz go w projekcie skanera w tygodniu 23.
### Źródła
- docs: Requests — Quickstart | https://requests.readthedocs.io/en/latest/user/quickstart/
- narzędzie: httpbin | https://httpbin.org
- kurs: Automate the Boring Stuff — rozdział 12 (web) | https://automatetheboringstuff.com/2e/chapter12/
### Zapamiętaj
- `requests.Session()` przenosi ciasteczka między żądaniami jak przeglądarka.
- `r.text` to treść, `r.json()` sparsowany JSON, `r.headers` słownik nagłówków.
### Zanotuj
- Szablon skryptu z sesją i logowaniem.
### Pytania
- otwarte: Po co w `requests` używać `Session()` zamiast zwykłych `requests.get()`?
  - odpowiedź: Sesja pamięta ciasteczka (i nagłówki) między żądaniami, więc po zalogowaniu kolejne żądania są zalogowane — jak w przeglądarce.
  - po: Blok 2

## Czw: Źródło strony, robots.txt i pierwsze poziomy Natas
cel: Szukasz ukrytych informacji w HTML, JS i plikach serwera, czyli robisz pierwszy rekonesans aplikacji webowej.
### Blok 1
1. Natas to darmowa gra webowa OverTheWire. Wejdź na [natas0](http://natas0.natas.labs.overthewire.org) (login `natas0`, hasło `natas0`).
2. Poziomy 0→1 i 1→2: hasło jest w źródle strony (`Ctrl+U`). Gdy prawy klik jest zablokowany, użyj `view-source:` albo `curl`.
3. Poziom 2→3: w źródle jest obrazek z katalogu `files/`. Otwórz sam katalog — listowanie katalogów to podatność.
### Blok 2
1. Poziom 3→4: podpowiedź o wyszukiwarkach → `robots.txt`.
2. Poziom 4→5: serwer sprawdza nagłówek `Referer`. Zmień go: `curl -u natas4:HASLO -H "Referer: http://natas5.natas.labs.overthewire.org/" http://natas4.natas.labs.overthewire.org`.
3. Poziom 5→6: ciasteczko `loggedin=0`. Zmień na 1 w DevTools.
4. Zapisz wnioski: serwer ufał danym od klienta (Referer, ciasteczko) — to błąd projektowy.
### Źródła
- ctf: OverTheWire Natas | https://overthewire.org/wargames/natas/
- ctf: picoGym — „where are the robots”, „Insp3ct0r” | https://play.picoctf.org/practice
- artykuł: robots.txt (Google) | https://developers.google.com/search/docs/crawling-indexing/robots/intro
### Zapamiętaj
- Pierwsze kroki na każdej stronie: źródło HTML, pliki JS, `robots.txt`, `sitemap.xml`, komentarze.
- Nagłówki i ciasteczka są w pełni kontrolowane przez klienta — serwer nie może im ufać.
### Zanotuj
- Checklista „pierwsze 5 minut na stronie”.
- Writeup Natas 0–5 (bez haseł).
### Pytania
- zamknięte: Aplikacja wpuszcza na stronę tylko wtedy, gdy nagłówek `Referer` wskazuje właściwy adres. Co z tym nie tak?
  - `Referer` ustawia klient, więc można wpisać dowolną wartość *
  - `Referer` działa tylko w HTTPS
  - `Referer` widzi tylko przeglądarka, więc serwer go nie dostanie
  - Nic, to poprawna kontrola dostępu
  - wyjaśnienie: Nagłówki i ciasteczka są w rękach klienta. `curl -H "Referer: …"` wystarczy, żeby to obejść.
  - po: Blok 2
- zamknięte: `robots.txt` zawiera `Disallow: /panel-admina/`. Co to daje testerowi?
  - Wskazuje ciekawy adres — plik niczego nie blokuje *
  - Nic, bo wpis blokuje wejście do tego katalogu
  - Hasło do panelu
  - Listę wszystkich plików na serwerze
  - wyjaśnienie: `robots.txt` to prośba do wyszukiwarek, nie zabezpieczenie. Jest publiczny.
  - po: Blok 2

## Sob: OWASP Juice Shop i zadania web
cel: Uruchamiasz lokalną, celowo podatną aplikację i rozwiązujesz pierwsze wyzwania.
### Blok 1
1. Zainstaluj Docker na Kali: `sudo apt install -y docker.io` i `sudo usermod -aG docker $USER` (przeloguj się).
2. `docker run -d -p 3000:3000 bkimminich/juice-shop` i otwórz `http://localhost:3000`.
3. Pierwsze wyzwanie: znajdź ukrytą tablicę wyników (Score Board). Wskazówka: przeszukaj pliki JS w DevTools (Debugger) pod kątem słowa „score”.
### Blok 2
1. Na tablicy wyników filtruj wyzwania 1★. Rozwiąż 3 (np. „Bonus Payload”, „Privacy Policy”, „Error Handling”).
2. Przy każdym zanotuj kategorię OWASP, którą pokazuje.
### Blok 3
1. Natas 6→7 i 7→8: wyświetlanie plików przez parametr `?page=` (zapowiedź path traversal) i kod PHP w źródle.
2. Przeczytaj kod PHP pokazany w zadaniu i opisz słowami, co robi.
### Blok 4
1. Dwa zadania Web z [picoGym](https://play.picoctf.org/practice) (np. „Scavenger Hunt”, „logon”).
2. Uzupełnij ściągę HTTP i dopisz checklistę rekonesansu strony.
### Źródła
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
- książka: Pwning OWASP Juice Shop (darmowa) | https://pwning.owasp-juice.shop
- ctf: OverTheWire Natas | https://overthewire.org/wargames/natas/
### Zapamiętaj
- Docker pozwala uruchomić podatną aplikację w sekundę i usunąć ją bez śladu.
- Juice Shop pokrywa całe OWASP Top 10 — wrócisz do niego w każdym tygodniu etapu 2.
### Zanotuj
- Komendy Dockera: run, ps, stop, rm.
- Rozwiązane wyzwania Juice Shop z kategorią OWASP.
### Pytania
- komenda: Uruchom w tle kontener `bkimminich/juice-shop` z portem 3000 wystawionym na Twój port 3000.
  - odpowiedź: docker run -d -p 3000:3000 bkimminich/juice-shop
  - akceptuj: docker run -p 3000:3000 -d bkimminich/juice-shop || sudo docker run -d -p 3000:3000 bkimminich/juice-shop
  - wyjaśnienie: `-d` = w tle, `-p port_u_Ciebie:port_w_kontenerze`.
  - po: Blok 1
