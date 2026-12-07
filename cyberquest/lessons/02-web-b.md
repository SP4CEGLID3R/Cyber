# Tydzień 15: Logowanie i kontrola dostępu
pojęcia: uwierzytelnianie vs autoryzacja, broken access control, IDOR, przełamanie logowania, resety haseł, enumeracja użytkowników, kontrola dostępu pozioma i pionowa
film: PortSwigger — access control & authentication | https://www.youtube.com/results?search_query=portswigger+access+control+vulnerabilities
projekt: Writeup labów access control + ściąga „IDOR i kontrola dostępu”

## Pon: Uwierzytelnianie — słabe punkty logowania
cel: Rozumiesz różnicę uwierzytelnianie vs autoryzacja i atakujesz słabe mechanizmy logowania.
### Blok 1
1. Przeczytaj [PortSwigger — Authentication](https://portswigger.net/web-security/authentication). Zapisz: uwierzytelnianie = „kim jesteś”, autoryzacja = „co ci wolno”.
2. Labka enumeracji użytkowników: różne komunikaty/czasy odpowiedzi zdradzają istniejące loginy.
### Blok 2
1. Labka brute force z Burp Intruder (Community wolno, ale wystarczy): lista haseł na znany login.
2. Zapisz obrony: jednolite komunikaty, limity prób, blokady, MFA.
### Źródła
- docs: PortSwigger — Authentication | https://portswigger.net/web-security/authentication
- lab: PortSwigger — authentication labs | https://portswigger.net/web-security/authentication
- docs: OWASP — Authentication Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
### Zapamiętaj
- Enumeracja użytkowników: różnica w komunikacie lub czasie = wyciek informacji.
- Uwierzytelnianie ≠ autoryzacja; to dwa różne błędy i dwie różne obrony.
### Zanotuj
- Lista słabości logowania i obrona na każdą.

## Wt: IDOR i pozioma kontrola dostępu
cel: Znajdujesz IDOR — dostęp do cudzych danych przez zmianę identyfikatora.
### Blok 1
1. Labka IDOR: zmień `?id=124` na `123` i zobacz cudze dane. Zrozum: serwer nie sprawdza, czy zasób należy do Ciebie.
2. Szukaj identyfikatorów: liczbowych, UUID (zgadnij z innego miejsca), w URL, ciele, nagłówku.
### Blok 2
1. Użyj rozszerzenia Autorize w Burpie: zaloguj dwa konta, powtórz żądania jednego jako drugie, zobacz, co się udaje.
2. Rozwiąż kilka labek access control (poziomych).
### Źródła
- docs: PortSwigger — Access control & IDOR | https://portswigger.net/web-security/access-control/idor
- narzędzie: Autorize | https://github.com/PortSwigger/autorize
- docs: OWASP — IDOR | https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
### Zapamiętaj
- IDOR = brak sprawdzenia własności zasobu. Jeden z najczęstszych i najlepiej płatnych błędów.
- Autorize automatycznie porównuje, co widzą różne role.
### Zanotuj
- Gdzie szukać identyfikatorów i jak testować IDOR.

## Śr: Narzędzie — tester IDOR
cel: Automatyzujesz sprawdzanie dostępu do zakresu identyfikatorów.
### Blok 1
1. Skrypt z sesją zalogowanego usera iteruje po `id` w zakresie i zapisuje status + długość odpowiedzi.
2. Oznacz anomalie: `200` tam, gdzie spodziewasz się `403`, albo różne długości.
### Blok 2
1. Dodaj tryb „porównaj dwie sesje”: to samo żądanie jako user A i user B.
2. Uruchamiaj tylko na labach/celach w zakresie. Commit z ostrzeżeniem.
### Źródła
- docs: Requests — Session | https://requests.readthedocs.io/en/latest/user/advanced/#session-objects
- narzędzie: Autorize (wzór) | https://github.com/PortSwigger/autorize
- docs: HackTricks — IDOR | https://book.hacktricks.wiki/en/pentesting-web/idor.html
### Zapamiętaj
- Masowe testowanie IDOR = iteracja po id z jednej sesji i porównanie odpowiedzi.
- Nie pobieraj realnych danych innych osób — na produkcji ogranicz się do dowodu różnicy w dostępie.
### Zanotuj
- Kod testera IDOR.

## Czw: Pionowa kontrola dostępu i resety haseł
cel: Atakujesz podniesienie uprawnień (user → admin) i błędy w resecie hasła.
### Blok 1
1. Pionowa kontrola dostępu: dostęp do `/admin` bez roli admina, ukryte funkcje w JS, parametry `role=admin`. Rozwiąż labki.
2. Zapisz: brak kontroli po stronie serwera (tylko ukrycie linku) = podatność.
### Blok 2
1. Resety haseł: przewidywalny token, brak powiązania tokenu z kontem, token w URL wyciekający przez Referer. Rozwiąż labki „password reset”.
2. Logika: rejestracja, zmiana e-maila, „zapomniałem hasła” — typowe miejsca błędów logicznych.
### Źródła
- docs: PortSwigger — Access control | https://portswigger.net/web-security/access-control
- docs: PortSwigger — password reset poisoning | https://portswigger.net/web-security/host-header/exploiting/password-reset-poisoning
- docs: OWASP — Forgot Password Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
### Zapamiętaj
- Ukrycie przycisku to nie kontrola dostępu — serwer musi sprawdzać rolę przy każdym żądaniu.
- Proces resetu hasła to żyzne pole na błędy logiczne.
### Zanotuj
- Lista miejsc pionowej eskalacji i błędów resetu.

## Sob: Komplet access control + raport
cel: Masz labki zaliczone i raport IDOR z realnym wpływem.
### Blok 1
1. Dokończ labki access control i authentication.
### Blok 2
1. Napisz raport IDOR: endpoint, kroki, dowód (dostęp do zasobu, który nie jest Twój — na labie), wpływ (wyciek danych), naprawa (kontrola własności po stronie serwera).
### Blok 3
1. „Umiem po tygodniu”: znajdujesz IDOR i tłumaczysz różnicę uwierzytelnianie/autoryzacja.
2. Ściąga access control + pojęcia do powtórki.
### Źródła
- lab: PortSwigger — access control labs | https://portswigger.net/web-security/access-control
- docs: OWASP — Access Control Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- docs: HackerOne — przykłady IDOR | https://hackerone.com/hacktivity
### Zapamiętaj
- A01 Broken Access Control to najczęstsza kategoria w realnych zgłoszeniach — warto ją opanować najlepiej.
### Zanotuj
- Raport IDOR (do portfolio) i ściąga.

# Tydzień 16: Logowanie i kontrola dostępu — pogłębienie
pojęcia: sesje i tokeny, JWT (wstęp), OAuth (wstęp), SSO, 2FA i jego obejścia, logika biznesowa, race conditions (wstęp), raport złożony
film: Błędy logiki biznesowej | https://www.youtube.com/results?search_query=business+logic+vulnerabilities+portswigger
projekt: Raport łączonej podatności (np. IDOR + eskalacja) + rozbudowa metodyki testowania dostępu

## Pon: Zarządzanie sesją
cel: Analizujesz, jak aplikacja utrzymuje sesję, i szukasz słabości.
### Blok 1
1. Zbadaj token sesji: długość, losowość, czy zmienia się po logowaniu (fixation), flagi ciasteczka.
2. Labka session fixation / słaby token. Zapisz obronę: regeneracja ID po logowaniu, `Secure`+`HttpOnly`+`SameSite`.
### Blok 2
1. Wylogowanie i wygaśnięcie: czy token działa po „wyloguj”? Czy sesja ma timeout?
2. Zrozum różnicę: sesja po stronie serwera (ID w ciasteczku) vs token po stronie klienta (JWT — tydzień 20).
### Źródła
- docs: PortSwigger — session management | https://portswigger.net/web-security/authentication
- docs: OWASP — Session Management Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- docs: MDN — SameSite cookies | https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie/SameSite
### Zapamiętaj
- ID sesji musi być losowe, regenerowane po logowaniu i unieważniane przy wylogowaniu.
- `SameSite` ogranicza wysyłanie ciasteczka z innych stron (obrona przed CSRF).
### Zanotuj
- Checklista bezpieczeństwa sesji.

## Wt: Błędy logiki biznesowej
cel: Znajdujesz błędy, których skaner nie wykryje: w logice działania aplikacji.
### Blok 1
1. Przeczytaj [PortSwigger — Business logic](https://portswigger.net/web-security/logic-flaws). Przykłady: ujemna ilość w koszyku, pominięcie kroku, zaufanie wartości z klienta.
2. Rozwiąż 2 labki business logic.
### Blok 2
1. Na Juice Shop poszukaj błędu logiki (np. manipulacja ceną/koszykiem).
2. Zapisz metodę: pytaj „co jeśli zrobię to w złej kolejności / ze złą wartością / pominę krok?”.
### Źródła
- docs: PortSwigger — Business logic | https://portswigger.net/web-security/logic-flaws
- lab: PortSwigger — logic labs | https://portswigger.net/web-security/logic-flaws
- ctf: OWASP Juice Shop | https://owasp.org/www-project-juice-shop/
### Zapamiętaj
- Błędy logiki wynikają z założeń programisty o tym, jak „normalny” użytkownik korzysta z aplikacji.
- Najlepszy test to łamanie oczekiwanej kolejności i wartości.
### Zanotuj
- Lista pytań do szukania błędów logiki.

## Śr: 2FA, OAuth i SSO — jak je atakować (wstęp)
cel: Rozumiesz nowoczesne mechanizmy logowania i ich typowe słabości.
### Blok 1
1. 2FA: obejścia przez brak sprawdzenia kroku, brute force kodu, ponowne użycie. Rozwiąż labkę 2FA bypass.
2. Zapisz, dlaczego 2FA i tak znacząco podnosi poprzeczkę mimo błędów implementacji.
### Blok 2
1. OAuth/SSO (koncepcyjnie): przeczytaj, jak działa logowanie „przez Google”. Typowe błędy: `redirect_uri`, brak weryfikacji `state` (CSRF), wyciek tokenu.
2. Rozwiąż wprowadzającą labkę OAuth, jeśli dostępna.
### Źródła
- docs: PortSwigger — 2FA | https://portswigger.net/web-security/authentication/multi-factor
- docs: PortSwigger — OAuth | https://portswigger.net/web-security/oauth
- docs: OWASP — Multi-factor Auth Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html
### Zapamiętaj
- Najczęstsze błędy OAuth kręcą się wokół `redirect_uri` i braku `state`.
- Źle wdrożone 2FA bywa do obejścia, ale nadal utrudnia atak.
### Zanotuj
- Diagram OAuth i lista jego słabych punktów.

## Czw: Race conditions (wstęp)
cel: Rozumiesz, jak równoległe żądania łamią założenia aplikacji.
### Blok 1
1. Przeczytaj [PortSwigger — Race conditions](https://portswigger.net/web-security/race-conditions). Przykład: wielokrotne użycie jednorazowego kuponu wysłane równocześnie.
2. W Burp Repeater użyj grupy kart i „Send group in parallel” do labki race condition.
### Blok 2
1. Rozwiąż wprowadzającą labkę race condition.
2. Zapisz obronę: blokady, transakcje bazodanowe, idempotentność.
### Źródła
- docs: PortSwigger — Race conditions | https://portswigger.net/web-security/race-conditions
- lab: PortSwigger — race condition labs | https://portswigger.net/web-security/race-conditions
- film: Race conditions w web | https://www.youtube.com/results?search_query=race+condition+web+vulnerability+portswigger
### Zapamiętaj
- Race condition: „sprawdź i wykonaj” w dwóch krokach, które da się wcisnąć równolegle.
- Burp wysyła grupę żądań jednocześnie — podstawowe narzędzie do tych testów.
### Zanotuj
- Mechanizm race condition i obrona.

## Sob: Raport łączonej podatności
cel: Składasz kilka błędów w jeden scenariusz o wysokim wpływie i opisujesz go.
### Blok 1
1. Na labie/celu treningowym połącz 2 błędy (np. enumeracja użytkownika + słaby reset hasła = przejęcie konta).
2. Zapisz pełny łańcuch jako jedną historię ataku.
### Blok 2
1. Napisz raport z łańcuchem: tytuł, severity podniesione przez połączenie, kroki, wpływ, naprawa każdego ogniwa.
### Blok 3
1. „Umiem po tygodniu”: rozumiesz sesje, logikę i potrafisz łączyć błędy.
2. Zaktualizuj metodykę testowania dostępu i pojęcia do powtórki.
### Źródła
- docs: PortSwigger — all labs | https://portswigger.net/web-security/all-labs
- docs: HackerOne — raporty łańcuchowe | https://hackerone.com/hacktivity
- docs: Intigriti — blog | https://www.intigriti.com/researchers/blog
### Zapamiętaj
- Łańcuch błędów to najwyższy wpływ i najlepsze raporty — pokaż pełną ścieżkę do skutku.
### Zanotuj
- Raport łączonej podatności (do portfolio).

# Tydzień 17: SSRF, path traversal, upload plików
pojęcia: SSRF, metadane chmury, path traversal, LFI/RFI, upload plików, webshell, obejścia filtrów rozszerzeń i typu MIME, out-of-band
film: PortSwigger — SSRF | https://www.youtube.com/results?search_query=portswigger+ssrf+tutorial
projekt: Ściąga „SSRF i path traversal” + writeup labów

## Pon: Path traversal i LFI
cel: Czytasz dowolne pliki serwera przez manipulację ścieżką.
### Blok 1
1. [PortSwigger — Path traversal](https://portswigger.net/web-security/file-path-traversal). Payload: `../../../../etc/passwd`. Rozwiąż podstawową labkę.
2. Obejścia: kodowanie (`%2e%2e%2f`), podwójne kodowanie, `....//`, bajt null (stare systemy). Rozwiąż labki z filtrami.
### Blok 2
1. LFI (Local File Inclusion): parametr `?page=` dołącza plik. Czytaj `/etc/passwd`, logi, konfiguracje.
2. Zapisz różnicę: traversal czyta pliki, LFI je dołącza/wykonuje (ryzyko RCE przez logi).
### Źródła
- docs: PortSwigger — Path traversal | https://portswigger.net/web-security/file-path-traversal
- docs: HackTricks — File Inclusion/LFI | https://book.hacktricks.wiki/en/pentesting-web/file-inclusion/index.html
- docs: PayloadsAllTheThings — Directory Traversal | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/Directory%20Traversal
### Zapamiętaj
- `../` cofa katalog; filtry obchodzi się kodowaniem i zagnieżdżeniem.
- LFI może prowadzić do wykonania kodu (log poisoning, wrappery PHP).
### Zanotuj
- Payloady traversal i obejścia filtrów.

## Wt: SSRF — zmuszanie serwera do żądań
cel: Zmuszasz serwer, by łączył się tam, gdzie Ty wskażesz — w tym do zasobów wewnętrznych.
### Blok 1
1. [PortSwigger — SSRF](https://portswigger.net/web-security/ssrf). Podstawowa labka: podmień URL na `http://localhost/admin`.
2. Zrozum wpływ: serwer ma dostęp do sieci wewnętrznej i usług, których Ty nie widzisz z zewnątrz.
### Blok 2
1. SSRF do metadanych chmury: `http://169.254.169.254/latest/meta-data/` (AWS). Rozwiąż labkę. Zapisz, czym grozi wyciek poświadczeń chmury.
2. Obejścia filtrów: alternatywne zapisy IP, przekierowania, `[::]`, zapis dziesiętny.
### Źródła
- docs: PortSwigger — SSRF | https://portswigger.net/web-security/ssrf
- docs: HackTricks — SSRF | https://book.hacktricks.wiki/en/pentesting-web/ssrf-server-side-request-forgery/index.html
- docs: PayloadsAllTheThings — SSRF | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/Server%20Side%20Request%20Forgery
### Zapamiętaj
- SSRF daje atakującemu „oczy serwera” w sieci wewnętrznej — bardzo wysoki wpływ w chmurze.
- Endpoint metadanych (169.254.169.254) to klasyczny cel SSRF w AWS/GCP.
### Zanotuj
- Payloady SSRF i obejścia filtrów IP.

## Śr: Out-of-band i narzędzie
cel: Wykrywasz ślepe SSRF/wstrzyknięcia kanałem pobocznym i rozumiesz Collaborator.
### Blok 1
1. Blind SSRF: serwer wykonuje żądanie, ale nie pokazuje odpowiedzi. Użyj [interactsh](https://github.com/projectdiscovery/interactsh) albo Burp Collaborator jako „nasłuchu”.
2. Wstrzyknij URL wskazujący na Twój kanał OOB i sprawdź, czy przyszło żądanie (DNS/HTTP).
### Blok 2
1. Napisz prosty odbiornik (albo użyj interactsh-client) i skrypt wysyłający payload z unikatowym identyfikatorem OOB na parametr.
2. Tylko cele treningowe / w zakresie. Commit z ostrzeżeniem.
### Źródła
- narzędzie: interactsh | https://github.com/projectdiscovery/interactsh
- docs: PortSwigger — Burp Collaborator | https://portswigger.net/burp/documentation/collaborator
- docs: HackTricks — SSRF | https://book.hacktricks.wiki/en/pentesting-web/ssrf-server-side-request-forgery/index.html
### Zapamiętaj
- Out-of-band wykrywa podatności „ślepe” — gdy aplikacja nic nie zwraca, ale wykonuje żądanie.
- Unikalny identyfikator w domenie OOB wiąże żądanie z konkretnym testem.
### Zanotuj
- Jak działa OOB i kiedy go używasz.

## Czw: Upload plików i webshell
cel: Omijasz kontrolę uploadu i rozumiesz, kiedy prowadzi to do wykonania kodu.
### Blok 1
1. [PortSwigger — File upload](https://portswigger.net/web-security/file-upload). Obejścia: rozszerzenia (`.phtml`, `.php5`), podwójne (`.php.jpg`), nagłówek MIME, magic bytes.
2. Rozwiąż labki upload (od prostych do z filtrami).
### Blok 2
1. Webshell: wgraj plik wykonujący komendy, wywołaj go, uruchom reverse shell. Zrozum, dlaczego to krytyczne (RCE).
2. Obrona: lista dozwolonych rozszerzeń, zmiana nazwy, przechowywanie poza webrootem, brak wykonywania w katalogu uploadów.
### Źródła
- docs: PortSwigger — File upload | https://portswigger.net/web-security/file-upload
- docs: OWASP — File Upload Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- docs: HackTricks — File Upload | https://book.hacktricks.wiki/en/pentesting-web/file-upload/index.html
### Zapamiętaj
- Upload + możliwość wykonania wgranego pliku = zdalne wykonanie kodu (najwyższy wpływ).
- Obrona: whitelist rozszerzeń + brak wykonywania w katalogu uploadów + przechowywanie poza webrootem.
### Zanotuj
- Techniki obejścia uploadu i obrona.

## Sob: Komplet + raport SSRF/upload
cel: Masz labki zaliczone i raport jednej podatności o wysokim wpływie.
### Blok 1
1. Dokończ labki path traversal, SSRF i file upload.
### Blok 2
1. Napisz raport SSRF albo upload→RCE: kroki, dowód (ograniczony), wpływ, naprawa.
### Blok 3
1. „Umiem po tygodniu”: SSRF, traversal, upload — rozumiesz i opisujesz.
2. Ściąga SSRF/traversal + pojęcia do powtórki.
### Źródła
- lab: PortSwigger — all labs | https://portswigger.net/web-security/all-labs
- docs: PayloadsAllTheThings | https://github.com/swisskyrepo/PayloadsAllTheThings
- docs: HackTricks — Web | https://hacktricks.wiki/en/pentesting-web/web-vulnerabilities-methodology.html
### Zapamiętaj
- SSRF i upload→RCE to podatności wysokiego wpływu — priorytet w polowaniu i w raporcie.
### Zanotuj
- Raport SSRF/upload (do portfolio).

# Tydzień 18: SSRF, path traversal, upload — pogłębienie
pojęcia: command injection, XXE, deserializacja (wstęp), template injection (SSTI), łączenie SSRF z RCE, chmura i metadane, raport krytyczny
film: Command injection & SSTI | https://www.youtube.com/results?search_query=portswigger+os+command+injection+ssti
projekt: Writeup łańcucha prowadzącego do RCE (na labie) + rozbudowa metodyki

## Pon: OS command injection
cel: Wstrzykujesz komendy systemowe przez wejścia trafiające do powłoki.
### Blok 1
1. [PortSwigger — OS command injection](https://portswigger.net/web-security/os-command-injection). Operatory: `;`, `&&`, `|`, `$(...)`, backticki. Rozwiąż podstawową labkę.
2. Blind: brak wyniku — użyj opóźnienia (`; sleep 5`) albo OOB (`; nslookup unikat.oob`).
### Blok 2
1. Rozwiąż labki blind command injection (czas i OOB).
2. Obrona: unikaj wywołań powłoki, używaj API bez shella, whitelist, parametryzacja.
### Źródła
- docs: PortSwigger — OS command injection | https://portswigger.net/web-security/os-command-injection
- docs: PayloadsAllTheThings — Command Injection | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/Command%20Injection
- docs: OWASP — Command Injection | https://owasp.org/www-community/attacks/Command_Injection
### Zapamiętaj
- Dane użytkownika + wywołanie powłoki = command injection. Obrona: nie wołaj powłoki z danymi usera.
- Blind wykrywasz czasem (`sleep`) albo kanałem OOB.
### Zanotuj
- Operatory wstrzyknięć komend i techniki blind.

## Wt: SSTI — Server-Side Template Injection
cel: Rozpoznajesz i wykorzystujesz wstrzyknięcie do silnika szablonów.
### Blok 1
1. [PortSwigger — SSTI](https://portswigger.net/web-security/server-side-template-injection). Wykrycie: `${7*7}`, `{{7*7}}` — gdy zwróci `49`, masz SSTI.
2. Zidentyfikuj silnik (Jinja2, Twig, Freemarker) po zachowaniu i rozwiąż labki.
### Blok 2
1. Od SSTI do RCE: w Jinja2 łańcuch obiektów prowadzi do wykonania komend (opisany w materiałach). Rozwiąż labkę.
2. Zapisz: SSTI to częsta droga do RCE w nowoczesnych aplikacjach.
### Źródła
- docs: PortSwigger — SSTI | https://portswigger.net/web-security/server-side-template-injection
- docs: PayloadsAllTheThings — SSTI | https://github.com/swisskyrepo/PayloadsAllTheThings/tree/master/Server%20Side%20Template%20Injection
- docs: HackTricks — SSTI | https://book.hacktricks.wiki/en/pentesting-web/ssti-server-side-template-injection/index.html
### Zapamiętaj
- `{{7*7}}` → `49` to test na SSTI; silnik rozpoznajesz po składni.
- SSTI często eskaluje do RCE — wysoki wpływ.
### Zanotuj
- Testy wykrywające SSTI per silnik.

## Śr: XXE i deserializacja (wstęp)
cel: Rozumiesz ataki na parsery XML i niebezpieczną deserializację.
### Blok 1
1. [PortSwigger — XXE](https://portswigger.net/web-security/xxe). Wstrzyknij encję zewnętrzną czytającą plik; rozwiąż labkę. XXE często prowadzi do SSRF.
2. Zapisz obronę: wyłączenie encji zewnętrznych w parserze.
### Blok 2
1. Deserializacja (koncepcyjnie): niezaufane dane zamieniane w obiekty mogą wykonać kod. Przeczytaj wstęp PortSwiggera i przykłady.
2. Zrozum, dlaczego „nigdy nie deserializuj niezaufanych danych”.
### Źródła
- docs: PortSwigger — XXE | https://portswigger.net/web-security/xxe
- docs: PortSwigger — Insecure deserialization | https://portswigger.net/web-security/deserialization
- docs: OWASP — XXE Prevention | https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html
### Zapamiętaj
- XXE wykorzystuje encje zewnętrzne XML do czytania plików i SSRF.
- Niebezpieczna deserializacja = wykonanie kodu z niezaufanych danych; obrona to jej unikanie.
### Zanotuj
- Payload XXE i zasada obrony przed deserializacją.

## Czw: Łączenie w łańcuch do RCE
cel: Składasz podatności w pełny scenariusz zdalnego wykonania kodu.
### Blok 1
1. Na labie/celu treningowym zbuduj łańcuch, np. SSRF → metadane chmury → poświadczenia, albo upload → webshell → RCE.
2. Rozpisz każdy krok z dowodem.
### Blok 2
1. Oceń severity całego łańcucha (CVSS) i wpływ biznesowy.
2. Zapisz, jak obrona każdego ogniwa przerywa łańcuch.
### Źródła
- docs: HackTricks — Web pentesting | https://hacktricks.wiki/en/pentesting-web/web-vulnerabilities-methodology.html
- docs: PayloadsAllTheThings | https://github.com/swisskyrepo/PayloadsAllTheThings
- docs: PortSwigger — all topics | https://portswigger.net/web-security/all-topics
### Zapamiętaj
- Krytyczne zgłoszenia to najczęściej łańcuchy kończące się RCE lub przejęciem danych.
- Obrona „w głąb”: wiele warstw, każda przerywa łańcuch.
### Zanotuj
- Diagram łańcucha do RCE.

## Sob: Raport krytyczny i domknięcie
cel: Piszesz raport podatności krytycznej i zamykasz blok podatności serwerowych.
### Blok 1
1. Napisz raport łańcucha do RCE: streszczenie dla zarządu (1 akapit), szczegóły techniczne, kroki, dowód, naprawa, severity.
### Blok 2
1. Dokończ pozostałe labki (command injection, SSTI, XXE).
### Blok 3
1. „Umiem po tygodniu”: rozumiesz drogi do RCE i potrafisz opisać krytyczne znalezisko.
2. Ściąga + pojęcia do powtórki.
### Źródła
- docs: PortSwigger — all labs | https://portswigger.net/web-security/all-labs
- docs: SANS — pisanie raportów | https://www.sans.org/white-papers/
- docs: HackerOne — raporty krytyczne | https://hackerone.com/hacktivity
### Zapamiętaj
- Raport krytyczny zaczyna się od streszczenia zrozumiałego dla nietechnicznego odbiorcy.
### Zanotuj
- Raport krytyczny (do portfolio).

# Tydzień 19: API i JWT
pojęcia: REST API, metody i kody, OpenAPI/Swagger, OWASP API Top 10, BOLA (IDOR w API), mass assignment, rate limiting, JWT (budowa)
film: API hacking dla początkujących | https://www.youtube.com/results?search_query=api+hacking+for+beginners+portswigger
projekt: Ściąga „Testowanie API” + writeup labów API

## Pon: REST API i OWASP API Top 10
cel: Rozumiesz, jak testować API, i znasz 10 najczęstszych błędów API.
### Blok 1
1. Przeczytaj [OWASP API Security Top 10](https://api-security.owasp.org/). Zapisz 10 kategorii (BOLA, Broken Auth, BOPLA/mass assignment, ...).
2. Znajdź API celu: DevTools → Network → XHR/Fetch. Zidentyfikuj endpointy, metody, format (JSON).
### Blok 2
1. Dokumentacja: poszukaj `/swagger`, `/openapi.json`, `/api-docs`. Jeśli jest — masz mapę całego API.
2. Odtwórz żądania w Burp Repeater; zmieniaj metody (GET→PUT/DELETE), sprawdź, co API przyjmuje.
### Źródła
- docs: OWASP API Security Top 10 | https://api-security.owasp.org/
- lab: PortSwigger — API testing | https://portswigger.net/web-security/api-testing
- lab: TryHackMe — API Security (darmowe pokoje) | https://tryhackme.com/room/owaspapisecuritytop105w
### Zapamiętaj
- API testujesz jak aplikację: każdy endpoint i parametr to punkt wejścia.
- Swagger/OpenAPI to gotowa mapa API — zawsze go szukaj.
### Zanotuj
- OWASP API Top 10 w jednym zdaniu na kategorię.

## Wt: BOLA, mass assignment i nadmiarowe dane
cel: Znajdujesz najczęstsze błędy API: autoryzacji obiektów i przypisania pól.
### Blok 1
1. BOLA (IDOR w API): zmień `id` w `/api/users/123` i zobacz cudze dane. To API #1 wśród błędów.
2. Rozwiąż labki API z PortSwiggera dotyczące dostępu do obiektów.
### Blok 2
1. Mass assignment: dodaj do JSON pole `"isAdmin": true` albo `"role": "admin"` i sprawdź, czy API je przyjmie.
2. Nadmiarowe dane w odpowiedzi: API zwraca pola, których UI nie pokazuje (hasła, tokeny, pola wewnętrzne).
### Źródła
- docs: OWASP API — BOLA | https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/
- docs: PortSwigger — API testing | https://portswigger.net/web-security/api-testing
- docs: HackTricks — API | https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-web/web-api-pentesting.html
### Zapamiętaj
- BOLA = IDOR w API; najczęstszy i najgroźniejszy błąd API.
- Mass assignment: API ufa polom z JSON, które nie powinny być zmienne (role, uprawnienia).
### Zanotuj
- Jak testować BOLA i mass assignment.

## Śr: Narzędzie — tester API i fuzzing endpointów
cel: Automatyzujesz odkrywanie i podstawowe testy endpointów API.
### Blok 1
1. Fuzzing ścieżek API: `ffuf -u http://CEL/api/FUZZ -w /usr/share/seclists/Discovery/Web-Content/api/api-endpoints.txt`.
2. Skrypt w Pythonie: wysyła listę endpointów różnymi metodami i raportuje statusy (200/401/403/405).
### Blok 2
1. Dodaj test BOLA: iteracja po `id` z sesją jednego usera, oznacz nieoczekiwane `200`.
2. Na celach w zakresie/treningowych. Commit z ostrzeżeniem i opisem w README.
### Źródła
- narzędzie: ffuf | https://github.com/ffuf/ffuf
- narzędzie: SecLists — API | https://github.com/danielmiessler/SecLists/tree/master/Discovery/Web-Content/api
- docs: Requests | https://requests.readthedocs.io
### Zapamiętaj
- `405 Method Not Allowed` zdradza istnienie endpointu — zmień metodę.
- Fuzzing API uzupełnia Swagger: pokazuje ukryte, nieudokumentowane ścieżki.
### Zanotuj
- Kod testera endpointów API.

## Czw: JWT — budowa i typowe błędy
cel: Rozumiesz strukturę JWT i atakujesz słabe implementacje.
### Blok 1
1. Budowa JWT: `header.payload.signature` (base64url). Wklej token do [jwt.io] i obejrzyj sekcje.
2. Atak „alg: none”: zmień algorytm na `none` i usuń podpis — jeśli serwer zaakceptuje, to krytyczny błąd. Rozwiąż labkę PortSwiggera.
### Blok 2
1. Słaby sekret HS256: złam go offline. `hashcat -m 16500 token.txt rockyou.txt` albo narzędzie `jwt_tool`.
2. Mając sekret, podpisz token z `"role":"admin"`. Rozwiąż labkę „JWT with weak signing key”.
### Źródła
- docs: PortSwigger — JWT attacks | https://portswigger.net/web-security/jwt
- narzędzie: jwt.io | https://jwt.io
- narzędzie: jwt_tool | https://github.com/ticarpi/jwt_tool
### Zapamiętaj
- JWT jest podpisany, nie szyfrowany — payload każdy odczyta (base64).
- Klasyczne błędy: akceptacja `alg:none`, słaby sekret HS256, pomylenie kluczy RS256/HS256.
### Zanotuj
- Budowa JWT i lista ataków.

## Sob: Komplet API/JWT + raport
cel: Masz labki API/JWT zaliczone i raport jednej podatności API.
### Blok 1
1. Dokończ labki API i JWT z PortSwiggera.
### Blok 2
1. Napisz raport BOLA albo JWT: endpoint, kroki, dowód, wpływ, naprawa.
### Blok 3
1. „Umiem po tygodniu”: testujesz API i atakujesz słaby JWT.
2. Ściąga API/JWT + pojęcia do powtórki.
### Źródła
- lab: PortSwigger — API & JWT | https://portswigger.net/web-security/api-testing
- docs: OWASP — JWT Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
- docs: OWASP API Security Top 10 | https://api-security.owasp.org/
### Zapamiętaj
- API i JWT to rdzeń nowoczesnych aplikacji i mobilnych backendów — mocny temat na rozmowy i bug bounty.
### Zanotuj
- Raport API/JWT (do portfolio).

# Tydzień 20: API i JWT — pogłębienie
pojęcia: GraphQL (wstęp), rate limiting i jego omijanie, klucze API i sekrety, WebSocket (wstęp), testy API w CI, raport, naprawa
film: GraphQL security | https://www.youtube.com/results?search_query=graphql+security+testing+portswigger
projekt: Rozbudowany tester API w repo + raport łańcucha w API

## Pon: GraphQL (wstęp)
cel: Rozumiesz GraphQL i jego typowe słabości.
### Blok 1
1. Podstawy: jeden endpoint `/graphql`, zapytania i mutacje. Introspekcja: pobierz schemat zapytaniem introspekcyjnym.
2. Rozwiąż wprowadzającą labkę GraphQL PortSwiggera.
### Blok 2
1. Typowe błędy: nadmierna introspekcja, BOLA w resolverach, brak limitów (zagnieżdżone zapytania = DoS — nie testuj na produkcji).
2. Użyj narzędzia do podglądu schematu (np. GraphQL Voyager na labie).
### Źródła
- docs: PortSwigger — GraphQL | https://portswigger.net/web-security/graphql
- docs: HackTricks — GraphQL | https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-web/graphql.html
- docs: OWASP — GraphQL Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html
### Zapamiętaj
- Introspekcja GraphQL ujawnia całe API — pierwszy krok testu.
- BOLA i brak limitów to główne ryzyka GraphQL.
### Zanotuj
- Zapytanie introspekcyjne i lista ryzyk GraphQL.

## Wt: Rate limiting i sekrety
cel: Testujesz limity żądań i szukasz wyciekłych kluczy API.
### Blok 1
1. Rate limiting: sprawdź, czy logowanie/OTP ma limit. Obejścia: nagłówki `X-Forwarded-For`, zmiana wielkości ścieżki, rotacja. Tylko w zakresie.
2. Zapisz obronę: limity po stronie serwera wiązane z kontem, nie tylko IP.
### Blok 2
1. Sekrety: szukaj kluczy API w plikach JS (`grep -r "api_key\|secret" `), w historii Gita, w odpowiedziach. Narzędzie: trufflehog/gitleaks na publicznych repo w zakresie.
2. Zapisz: klucz w kodzie frontendu = klucz publiczny; prawdziwe sekrety trzymasz na serwerze.
### Źródła
- docs: PortSwigger — business logic (rate limit) | https://portswigger.net/web-security/logic-flaws
- narzędzie: gitleaks | https://github.com/gitleaks/gitleaks
- narzędzie: trufflehog | https://github.com/trufflesecurity/trufflehog
### Zapamiętaj
- Brak limitów na logowaniu/OTP umożliwia brute force — częste i dobrze płatne zgłoszenie.
- Sekret w kodzie klienta nie jest sekretem.
### Zanotuj
- Techniki testowania rate limitu i szukania sekretów.

## Śr: Rozbudowa testera API
cel: Dopracowujesz własne narzędzie do testów API.
### Blok 1
1. Dodaj do testera: automatyczną introspekcję GraphQL (gdy endpoint to `/graphql`), wykrywanie nadmiarowych pól w odpowiedzi.
2. Dodaj raport w formacie Markdown generowany przez skrypt.
### Blok 2
1. Testy jednostkowe dla parsowania odpowiedzi (pytest).
2. Commit z README i przykładem; to pozycja do portfolio „narzędzia”.
### Źródła
- docs: Requests | https://requests.readthedocs.io
- docs: pytest | https://docs.pytest.org
- narzędzie: ffuf | https://github.com/ffuf/ffuf
### Zapamiętaj
- Narzędzie z testami i czytelnym raportem robi lepsze wrażenie w portfolio niż „działa u mnie”.
### Zanotuj
- Lista funkcji Twojego testera API.

## Czw: Łańcuch w API
cel: Składasz błędy API w scenariusz przejęcia konta/danych.
### Blok 1
1. Na labie: połącz np. nadmiarowe dane (wyciek `id`/e-maila) + BOLA + mass assignment = przejęcie konta admina.
2. Rozpisz łańcuch krok po kroku z dowodami.
### Blok 2
1. Oceń severity i wpływ. Zapisz, jak naprawa każdego ogniwa przerywa atak.
### Źródła
- docs: OWASP API Security Top 10 | https://api-security.owasp.org/
- docs: HackerOne — raporty API | https://hackerone.com/hacktivity
- docs: HackTricks — API | https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-web/web-api-pentesting.html
### Zapamiętaj
- Łańcuchy w API (wyciek id → BOLA → mass assignment) to częste przejęcia kont w realnych zgłoszeniach.
### Zanotuj
- Diagram łańcucha w API.

## Sob: Domknięcie etapu web (część podatności)
cel: Zamykasz blok podatności web i przygotowujesz się do rekonesansu i projektu.
### Blok 1
1. Dokończ wszystkie pozostałe labki API/JWT/GraphQL.
### Blok 2
1. Napisz raport łańcucha w API (do portfolio).
2. Przejrzyj wszystkie ściągi z etapu 2 i scal je w jeden indeks „Web — szybki dostęp”.
### Blok 3
1. „Umiem po tygodniu”: API, JWT, GraphQL — rozumiesz i testujesz.
2. Lista tematów do powtórki przed rekonesansem (tydzień 21).
### Źródła
- docs: PortSwigger — all topics | https://portswigger.net/web-security/all-topics
- docs: OWASP API Security Top 10 | https://api-security.owasp.org/
- docs: PayloadsAllTheThings | https://github.com/swisskyrepo/PayloadsAllTheThings
### Zapamiętaj
- Po tygodniach 9–20 masz pełen przekrój OWASP Top 10 i API — to rdzeń bug bounty i rozmów o pracę.
### Zanotuj
- Indeks ściąg web i lista tematów do powtórki.
