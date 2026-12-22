# Tydzień 39: Domowe laboratorium AD
pojęcia: wirtualizacja, Windows Server, promocja do DC, DNS w domenie, dołączanie stacji, snapshoty, sieć laboratoryjna, zasoby sprzętowe
film: Budowa laboratorium AD od zera | https://www.youtube.com/results?search_query=build+active+directory+home+lab+virtualbox
projekt: Działające laboratorium: DC + 1 stacja w domenie + notatka „Jak zbudowałem lab AD”

## Pon: Plan i sieć laboratorium
cel: Masz plan maszyn i sieć, w której będą się widzieć.
### Blok 1
1. Zaplanuj: DC (Windows Server), stacja (Windows 10/11), Twój Kali — wszystkie w jednej sieci wewnętrznej (Host-Only/Internal w VirtualBox).
2. Zasoby: DC min. 2–4 GB RAM, stacja 2–4 GB. Jeśli mało RAM — buduj po kolei, wyłączając nieużywane.
### Blok 2
1. Utwórz w VirtualBox sieć wewnętrzną „lab” i zaplanuj adresację (np. DC 10.10.10.10, stacja .20, Kali .50).
2. Zapisz plan w notatce „Lab AD”: maszyny, IP, role, hasła (w menedżerze haseł).
### Źródła
- film: AD home lab | https://www.youtube.com/results?search_query=active+directory+home+lab+setup+beginner
- docs: VirtualBox — sieci | https://www.virtualbox.org/manual/ch06.html
- docs: Microsoft Evaluation Center | https://www.microsoft.com/en-us/evalcenter/
### Zapamiętaj
- Laboratorium w sieci wewnętrznej jest odizolowane — ćwiczysz bezpiecznie i legalnie.
- Budowa labu „od drugiej strony” utrwala ataki lepiej niż dziesięć maszyn.
### Zanotuj
- Plan maszyn, IP i ról laboratorium.
### Pytania
- zamknięte: Który tryb sieci w VirtualBox łączy maszyny tylko ze sobą, bez dostępu do Twojego komputera i internetu?
  - Internal Network *
  - Host-only Adapter
  - NAT
  - Bridged Adapter
  - wyjaśnienie: Host-only widzi dodatkowo Twój komputer. Bridged wpuściłby celowo dziurawe maszyny do domowej sieci.
  - po: Blok 1

## Wt: Instalacja Windows Server i promocja do DC
cel: Masz działający kontroler domeny.
### Blok 1
1. Zainstaluj Windows Server (ewaluacyjny) na maszynie DC. Ustaw statyczny IP i nazwę (np. DC01).
2. Dodaj rolę „Active Directory Domain Services” (Server Manager → Add Roles).
### Blok 2
1. Promuj do DC: utwórz nowy las (np. `lab.local`). Serwer stanie się też serwerem DNS.
2. Po restarcie zaloguj się jako administrator domeny i sprawdź `Get-ADDomain`.
### Źródła
- docs: Microsoft — Install AD DS | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/deploy/install-active-directory-domain-services--level-100-
- film: Promocja do DC | https://www.youtube.com/results?search_query=promote+windows+server+domain+controller
- docs: Microsoft Evaluation Center | https://www.microsoft.com/en-us/evalcenter/
### Zapamiętaj
- DC pełni też rolę DNS domeny — stacje muszą używać DC jako resolvera, by dołączyć.
- Statyczny IP na DC jest obowiązkowy.
### Zanotuj
- Kroki promocji do DC i nazwa domeny.
### Pytania
- zamknięte: Dlaczego kontroler domeny musi mieć statyczny adres IP?
  - Stacje pytają go o DNS, więc muszą go zawsze znaleźć *
  - Rola AD DS nie działa w sieci z serwerem DHCP
  - Bez tego Windows Server nie przyjmie licencji
  - Statyczny adres włącza szyfrowanie ruchu między stacjami
  - wyjaśnienie: Gdy adres DC się zmieni, stacje tracą DNS domeny, a z nim logowanie.
  - po: Blok 1
- komenda: Wyświetl w PowerShellu informacje o bieżącej domenie AD.
  - odpowiedź: Get-ADDomain
  - wyjaśnienie: Jeśli zwraca nazwę i kontrolery domeny, promocja serwera się udała.
  - po: Blok 2

## Śr: Dołączenie stacji i konta testowe
cel: Masz stację w domenie i konta do ćwiczeń.
### Blok 1
1. Zainstaluj Windows 10/11 (ewaluacyjny). Ustaw DNS stacji na IP kontrolera domeny.
2. Dołącz do domeny: Ustawienia → „Dołącz do domeny” → `lab.local`, podaj poświadczenia admina domeny.
### Blok 2
1. Na DC utwórz kilka kont (PowerShell `New-ADUser`) i grup. Zaloguj się jednym na stacji.
2. Zrób snapshoty „czysty-domena” na DC i stacji — wrócisz do nich po każdym ataku.
### Źródła
- docs: Microsoft — New-ADUser | https://learn.microsoft.com/en-us/powershell/module/activedirectory/new-aduser
- film: Dołączanie do domeny | https://www.youtube.com/results?search_query=join+windows+10+to+domain+lab
- docs: Microsoft — Join a domain | https://learn.microsoft.com/en-us/windows-server/identity/ad-fs/deployment/join-a-computer-to-a-domain
### Zapamiętaj
- Stacja dołącza do domeny tylko, gdy jej DNS wskazuje na DC.
- Snapshot „czysty-domena” to Twój reset po każdym ćwiczeniu ataku.
### Zanotuj
- Jak dodać użytkownika i dołączyć stację; lista snapshotów.
### Pytania
- zamknięte: Stacja nie znajduje domeny `lab.local`, choć ping na adres IP kontrolera działa. Co sprawdzasz najpierw?
  - Czy DNS stacji wskazuje na kontroler domeny *
  - Czy konto jest w grupie Domain Admins
  - Czy na kontrolerze działa serwer WWW i port 443
  - Czy stacja ma włączony zdalny pulpit
  - wyjaśnienie: Ping po IP nie używa DNS. Stacja szuka domeny po nazwie, więc musi pytać DNS kontrolera.
  - po: Blok 1

## Czw: Wprowadzenie podatności do labu
cel: Celowo konfigurujesz słabości, które potem zaatakujesz.
### Blok 1
1. Dodaj konto usługowe z SPN i słabym hasłem (do Kerberoastingu). Dodaj konto z wyłączonym preauth (AS-REP).
2. Nadaj komuś nadmiarowe ACL (GenericAll) i ustaw konto z uprawnieniami lokalnego admina na stacji.
### Blok 2
1. Udostępnij folder SMB z „przypadkowym” plikiem zawierającym hasło.
2. Zapisz listę wprowadzonych podatności — to Twoja „ściąga nauczyciela”.
### Źródła
- narzędzie: GOAD (gotowe podatności) | https://github.com/Orange-Cyberdefense/GOAD
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: Vulnerable AD lab | https://www.youtube.com/results?search_query=vulnerable+active+directory+lab+setup
### Zapamiętaj
- Konfigurując podatności, rozumiesz je lepiej niż tylko je wykorzystując.
- GOAD automatyzuje podatne AD, jeśli masz dość RAM — alternatywa dla ręcznej konfiguracji.
### Zanotuj
- Lista wprowadzonych podatności (ściąga nauczyciela).

## Sob: Pierwszy atak na własny lab
cel: Atakujesz własne laboratorium od konta domenowego.
### Blok 1
1. Z Kali: enumeracja domeny, zebranie danych do BloodHound.
### Blok 2
1. Kerberoast/AS-REP na kontach, które sam dodałeś. Złam hasła.
### Blok 3
1. Ruch do stacji (lokalny admin), dump poświadczeń.
### Blok 4
1. Writeup: porównaj to, co widziałeś jako obrońca (konfiguracja) i atakujący (atak). Zapisz wnioski.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- narzędzie: NetExec | https://www.netexec.wiki
### Zapamiętaj
- Atak na własny lab łączy obie perspektywy — to najskuteczniejsza nauka AD.
### Zanotuj
- Writeup ataku na lab + porównanie perspektyw.

# Tydzień 40: Domowe laboratorium AD (2) — rozbudowa i GPO
pojęcia: GPO (Group Policy), udziały plików, serwer z usługą (IIS/SQL), druga stacja, logowanie i audyt, Sysmon, logi zdarzeń
film: GPO i zarządzanie domeną | https://www.youtube.com/results?search_query=group+policy+objects+active+directory+basics
projekt: Rozbudowane lab (serwer + GPO + audyt) + notatka „GPO i audyt”

## Pon: Group Policy (GPO)
cel: Rozumiesz GPO i wiesz, jak bywa nadużywane.
### Blok 1
1. Na DC otwórz Group Policy Management. Utwórz GPO, zlinkuj do OU, ustaw prostą politykę (np. baner logowania).
2. Zrozum, że GPO wykonuje się na maszynach w OU — kontrola nad GPO = kontrola nad maszynami.
### Blok 2
1. Nadużycie (koncepcyjnie + lab): konto z prawami edycji GPO może wymusić wykonanie kodu na maszynach (np. zadanie, skrypt).
2. Zapisz obronę: ograniczenie, kto edytuje GPO; monitoring zmian.
### Źródła
- docs: Microsoft — Group Policy | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-overview
- docs: The Hacker Recipes — GPO abuse | https://www.thehacker.recipes/ad/movement/group-policies
- film: GPO basics | https://www.youtube.com/results?search_query=group+policy+management+tutorial
### Zapamiętaj
- GPO wymusza ustawienia na maszynach w OU — prawo edycji GPO to droga do masowego RCE.
- Kontrola nad GPO bywa równoważna kontroli nad całą domeną.
### Zanotuj
- Czym jest GPO i wektor nadużycia.
### Pytania
- zamknięte: Podpinasz GPO do OU „Stacje”. Kogo obejmie?
  - Komputery i konta umieszczone w tym OU *
  - Wszystkie komputery w całej domenie
  - Tylko kontrolery domeny
  - Każdą grupę o nazwie „Stacje”
  - wyjaśnienie: GPO działa na obiekty w OU, do którego jest podpięte, oraz w OU niżej. Dlatego układ OU ma znaczenie.
  - po: Blok 1
- otwarte: Jak firma ogranicza ryzyko związane z GPO?
  - odpowiedź: Prawo do edycji i podpinania GPO ma tylko kilka kont administracyjnych, a każda zmiana GPO jest logowana i sprawdzana.
  - po: Blok 2

## Wt: Serwer z usługą i udziały
cel: Dodajesz realistyczny serwer (IIS/SQL) i udziały z danymi.
### Blok 1
1. Dodaj serwer członkowski (member server) do domeny. Zainstaluj IIS albo MSSQL Express.
2. Skonfiguruj konto usługowe dla usługi (do Kerberoastingu i Silver Ticket).
### Blok 2
1. Utwórz udziały plików z różnymi uprawnieniami; w jednym umieść „wrażliwe” pliki.
2. Zapisz, jak enumerować udziały i uprawnienia z poziomu atakującego (`nxc smb --shares`, `smbmap`).
### Źródła
- docs: Microsoft — IIS | https://learn.microsoft.com/en-us/iis/get-started/introduction-to-iis/introduction-to-iis-architecture
- narzędzie: smbmap | https://github.com/ShawnDEvans/smbmap
- docs: HackTricks — SMB | https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-smb/index.html
### Zapamiętaj
- Serwery z usługami (IIS, SQL) i kontami usługowymi to typowe cele Kerberoastingu i Silver Ticketów.
- Udziały plików to częste źródło przypadkowo zostawionych poświadczeń.
### Zanotuj
- Konfiguracja serwera i jak enumerować udziały.

## Śr: Audyt, logi i Sysmon
cel: Włączasz logowanie, żeby zobaczyć swoje ataki oczami obrońcy.
### Blok 1
1. Włącz zaawansowany audyt (GPO): logowania, Kerberos, zmiany grup. Zainstaluj [Sysmon](https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon) z konfiguracją (np. SwiftOnSecurity).
2. Zrozum, że teraz każdy Twój atak zostawi ślad w Event Viewer.
### Blok 2
1. Przeprowadź jeden atak (np. Kerberoast) i znajdź go w logach DC (Event ID 4769).
2. Zapisz mapowanie: atak → zdarzenie → jak by to wykrył SOC.
### Źródła
- narzędzie: Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
- repo: Sysmon config (SwiftOnSecurity) | https://github.com/SwiftOnSecurity/sysmon-config
- docs: Microsoft — Audit policy | https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/basic-security-audit-policies
### Zapamiętaj
- Włączony audyt + Sysmon pokazują, jak Twoje ataki wyglądają w logach — bezcenne dla zrozumienia obrony.
- Umiejętność „obie strony” (atak + wykrycie) wyróżnia Cię na rynku.
### Zanotuj
- Mapa atak → Event ID → wykrycie (rozbudowa z tygodnia 34).

## Czw: Druga stacja i realistyczne ścieżki
cel: Dokładasz drugą stację, by ćwiczyć ruch boczny jak w realnej firmie.
### Blok 1
1. Dodaj drugą stację, zaloguj na niej innego użytkownika (różne sesje = różne poświadczenia w pamięci).
2. Ustaw realistyczne ścieżki: admin loguje się na stacji, konto usługowe ma dostęp do serwera.
### Blok 2
1. Zbierz dane do BloodHound z pełnego labu — zobacz ścieżki, które sam zbudowałeś.
### Źródła
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: Lab ruchu bocznego | https://www.youtube.com/results?search_query=active+directory+lateral+movement+lab
### Zapamiętaj
- Realistyczne sesje (admin na stacji) tworzą ścieżki, które widzisz w BloodHound i wykorzystujesz.
### Zanotuj
- Diagram ścieżek Twojego labu w BloodHound.

## Sob: Pełny atak na rozbudowany lab
cel: Przechodzisz całe laboratorium od konta do Domain Admin, z logami.
### Blok 1
1. Pełny łańcuch na własnym labie: enumeracja → roasting → ruch → eskalacja → DA.
### Blok 2
1. Po drodze zaglądaj do logów DC — co się zarejestrowało?
### Blok 3
1. Writeup z obu perspektyw (atak + ślady w logach).
### Blok 4
1. Przywróć snapshoty i zapisz, co ulepszyć w labie.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: NetExec | https://www.netexec.wiki
- narzędzie: Sysmon | https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
### Zapamiętaj
- Pełny atak na własny, logowany lab to najlepszy trening przed egzaminem i pracą.
### Zanotuj
- Writeup dwustronny (atak + logi).

# Tydzień 41: Domowe laboratorium AD (3) — scenariusze i detekcja
pojęcia: scenariusze ataku, blue team, SIEM (wstęp), wykrywanie Kerberoast/DCSync, reguły, purple teaming, dokumentacja labu
film: Purple team — atak i detekcja | https://www.youtube.com/results?search_query=purple+team+active+directory+detection
projekt: Notatka „Detekcja ataków AD” + mini purple team (atak → reguła wykrywania)

## Pon: Myślenie blue team
cel: Rozumiesz, jak obrońca widzi domenę i czego szuka.
### Blok 1
1. Przeczytaj o typowych źródłach logów (Security log, Sysmon) i o tym, co jest „normalne” vs „podejrzane”.
2. Zbierz bazę: jak wygląda zwykłe logowanie vs atak (np. wiele 4769 z jednego konta = Kerberoast).
### Blok 2
1. Zainstaluj prosty zbieracz logów (np. przekaż logi do pliku/narzędzia) albo analizuj Event Viewer ręcznie.
### Źródła
- docs: The DFIR Report (realne ataki + detekcja) | https://thedfirreport.com
- repo: Sigma (reguły detekcji) | https://github.com/SigmaHQ/sigma
- film: Blue team basics | https://www.youtube.com/results?search_query=blue+team+active+directory+detection+basics
### Zapamiętaj
- Detekcja polega na odróżnieniu „normalnego” od „podejrzanego” — musisz znać oba.
- Wiele żądań TGS (4769) z jednego konta to sygnatura Kerberoastingu.
### Zanotuj
- Baza „normalne vs podejrzane” dla kilku zdarzeń.

## Wt: Wykrywanie konkretnych ataków
cel: Umiesz wskazać ślady Kerberoast, AS-REP, DCSync, PtH.
### Blok 1
1. Dla każdego ataku z etapu AD wykonaj go na labie i znajdź charakterystyczny ślad (Event ID, wzorzec).
2. DCSync: nietypowe żądanie replikacji od konta nie będącego DC.
### Blok 2
1. Spisz tabelę „atak → wykrywalny sygnał → reguła”. Zajrzyj do reguł [Sigma] dla inspiracji.
### Źródła
- repo: Sigma rules | https://github.com/SigmaHQ/sigma
- docs: The Hacker Recipes — detection | https://www.thehacker.recipes
- blog: SpecterOps — detection | https://posts.specterops.io
### Zapamiętaj
- Każdy atak AD ma sygnaturę — znajomość detekcji czyni z Ciebie lepszego atakującego i kandydata.
- DCSync wykrywa się po żądaniu replikacji z konta, które nie jest DC.
### Zanotuj
- Tabela atak → sygnał → reguła.

## Śr: Mini purple team
cel: Łączysz atak i detekcję w jednym ćwiczeniu.
### Blok 1
1. Wykonaj atak na labie, zbierz log, napisz prostą regułę/zapytanie, które by go wykryło.
2. Zweryfikuj: czy reguła łapie atak i nie generuje fałszywych alarmów na normalnym ruchu?
### Blok 2
1. Udokumentuj: atak, komendy, log, reguła, skuteczność. To świetny materiał na blog i do portfolio.
### Źródła
- repo: Atomic Red Team (testy detekcji) | https://github.com/redcanaryco/atomic-red-team
- repo: Sigma | https://github.com/SigmaHQ/sigma
- film: Purple team | https://www.youtube.com/results?search_query=purple+team+exercise+active+directory
### Zapamiętaj
- Purple teaming (atak + detekcja razem) to rosnący, dobrze płatny obszar — a Ty masz do tego lab.
### Zanotuj
- Jeden pełny cykl purple team (atak → reguła → weryfikacja).

## Czw: Dokumentacja laboratorium
cel: Opisujesz swój lab tak, by był pozycją w portfolio.
### Blok 1
1. Napisz dokument „Mój lab AD”: diagram sieci, maszyny, wprowadzone podatności, scenariusze ataku, detekcje.
2. Dodaj zrzuty i diagramy (bez wrażliwych danych).
### Blok 2
1. Opublikuj na blogu/GitHubie jako projekt. To mocno wyróżnia juniora.
### Źródła
- docs: Make a README | https://www.makeareadme.com
- narzędzie: draw.io (diagramy) | https://app.diagrams.net
- docs: GitHub Pages | https://pages.github.com
### Zapamiętaj
- Udokumentowany, własny lab AD to jedna z najmocniejszych pozycji w portfolio juniora.
### Zanotuj
- Link do opublikowanego opisu labu (dodaj w Portfolio).

## Sob: Scenariusz atak+detekcja end-to-end
cel: Przeprowadzasz pełny scenariusz jako red i blue.
### Blok 1
1. Red: pełny łańcuch do DA na labie.
### Blok 2
1. Blue: znajdź w logach jak najwięcej kroków ataku.
### Blok 3
1. Napisz raport purple: co atakujący zrobił, co obrońca by zobaczył, czego nie.
### Blok 4
1. Wnioski: które ataki były „ciche” i co by je ujawniło. Przywróć snapshoty.
### Źródła
- docs: The DFIR Report | https://thedfirreport.com
- repo: Sigma | https://github.com/SigmaHQ/sigma
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Umiejętność opowiedzenia ataku z obu stron to rzadka, cenna kompetencja.
### Zanotuj
- Raport purple end-to-end.

# Tydzień 42: Domowe laboratorium AD (4) — zaawansowane scenariusze
pojęcia: certyfikaty AD CS (ESC wstęp), MSSQL w AD, zaufania w labie, trudniejsze ścieżki, powtórka technik na własnym środowisku
film: AD CS i ataki na certyfikaty | https://www.youtube.com/results?search_query=adcs+esc1+certified+pre+owned+explained
projekt: Scenariusz z AD CS lub MSSQL + writeup

## Pon: AD CS — usługi certyfikatów (wstęp)
cel: Rozumiesz, czym jest AD CS i dlaczego bywa drogą do DA.
### Blok 1
1. Przeczytaj wstęp o AD CS i rodzinie ESC (ESC1–ESC8). Idea: błędny szablon certyfikatu pozwala wystawić certyfikat jako dowolny użytkownik.
2. Narzędzia: `certipy` do enumeracji i nadużyć.
### Blok 2
1. (Opcjonalnie, jeśli RAM pozwala) dodaj rolę AD CS do labu z podatnym szablonem (ESC1) i zaatakuj certipy.
2. Jeśli brak zasobów — przeanalizuj to na pokoju/maszynie z AD CS.
### Źródła
- narzędzie: Certipy | https://github.com/ly4k/Certipy
- artykuł: Certified Pre-Owned (SpecterOps) | https://posts.specterops.io/certified-pre-owned-d95910965cd2
- docs: The Hacker Recipes — AD CS | https://www.thehacker.recipes/ad/movement/adcs/
### Zapamiętaj
- AD CS z błędnym szablonem (ESC1) pozwala wystawić certyfikat jako Domain Admin — częsta droga w nowoczesnych sieciach.
- certipy enumeruje i wykorzystuje podatności AD CS.
### Zanotuj
- Co to AD CS i na czym polega ESC1.

## Wt: MSSQL w domenie
cel: Atakujesz MSSQL zintegrowany z AD.
### Blok 1
1. Na serwerze z MSSQL: logowanie zintegrowane z Windows, `xp_cmdshell`, linked servers.
2. Narzędzia: `mssqlclient.py` (impacket), `PowerUpSQL`. Enumeruj i spróbuj wykonać komendę.
### Blok 2
1. Łańcuch: konto usługowe MSSQL → `xp_cmdshell` → powłoka na serwerze → privesc (SeImpersonate) → domena.
### Źródła
- narzędzie: impacket mssqlclient | https://github.com/fortra/impacket
- narzędzie: PowerUpSQL | https://github.com/NetSPI/PowerUpSQL
- docs: HackTricks — MSSQL | https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-mssql-microsoft-sql-server/index.html
### Zapamiętaj
- MSSQL w AD to częsty most do serwera (xp_cmdshell) i dalej do domeny (SeImpersonate).
- Linked servers pozwalają skakać między instancjami SQL.
### Zanotuj
- Łańcuch atak MSSQL → serwer → domena.

## Śr: Trudniejsze ścieżki i powtórka
cel: Budujesz w labie trudniejszą ścieżkę i przechodzisz ją.
### Blok 1
1. Skonfiguruj ścieżkę wymagającą kilku technik (np. AS-REP → ACL → RBCD → serwer → DA).
2. Przejdź ją, notując każdy krok.
### Blok 2
1. Powtórz technikę, która szła Ci najgorzej w tygodniach 32–38, na własnym labie, aż będzie płynna.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- blog: ired.team | https://www.ired.team
### Zapamiętaj
- Własny lab pozwala ćwiczyć dokładnie te techniki, które Ci nie wychodzą — bez limitów.
### Zanotuj
- Trudna ścieżka i wynik powtórki słabej techniki.

## Czw: Automatyzacja własnego labu
cel: Ułatwiasz sobie resetowanie i konfigurowanie labu.
### Blok 1
1. Napisz skrypty PowerShell, które jednym poleceniem tworzą użytkowników, SPN-y i podatności (odtwarzalny lab).
2. Dzięki temu po snapshotcie szybko przywrócisz scenariusz.
### Blok 2
1. (Opcjonalnie) przejrzyj, jak robi to GOAD, i zapożycz pomysły.
### Źródła
- narzędzie: GOAD | https://github.com/Orange-Cyberdefense/GOAD
- docs: Microsoft — PowerShell AD module | https://learn.microsoft.com/en-us/powershell/module/activedirectory/
- repo: BadBlood (populacja AD) | https://github.com/davidprowe/BadBlood
### Zapamiętaj
- Skrypty konfiguracyjne czynią lab odtwarzalnym — eksperymentujesz bez strachu.
- BadBlood/GOAD szybko zapełniają domenę realistycznymi obiektami.
### Zanotuj
- Skrypty konfiguracyjne labu.
### Pytania
- zamknięte: Dlaczego konfigurujesz lab skryptem, skoro masz snapshoty?
  - Skrypt odtworzy lab także na innym komputerze *
  - Snapshot działa tylko przez 30 dni
  - Skrypt szyfruje hasła kont w laboratorium
  - Snapshot nie obejmuje ustawień kontrolera domeny
  - wyjaśnienie: Snapshot żyje razem z plikami maszyny. Skrypt w repo przetrwa awarię dysku i pokazuje, co dokładnie jest w labie.
  - po: Blok 1

## Sob: Scenariusz zaawansowany end-to-end
cel: Przechodzisz trudny scenariusz na własnym labie i piszesz raport.
### Blok 1
1. Pełny trudny łańcuch (AD CS/MSSQL/RBCD) do DA.
### Blok 2
1. Dokończ i zbierz dowody.
### Blok 3
1. Raport z rekomendacjami.
### Blok 4
1. Przywróć snapshoty. Zapisz, co jeszcze dodać do labu.
### Źródła
- narzędzie: Certipy | https://github.com/ly4k/Certipy
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec — AD CS/MSSQL | https://ippsec.rocks
### Zapamiętaj
- Zaawansowane wektory (AD CS) coraz częściej decydują o realnych testach — warto je znać.
### Zanotuj
- Raport zaawansowanego scenariusza.

# Tydzień 43: Domowe laboratorium AD (5) — most do maszyn
pojęcia: przeniesienie wiedzy z labu na maszyny, metodyka na nieznanej domenie, checklisty finalne, portfolio z labu, plan maszyn
film: Od labu do realnych maszyn AD | https://www.youtube.com/results?search_query=active+directory+lab+to+hackthebox+machines
projekt: Finalny „AD lab report” w portfolio + plan maszyn na tygodnie 46–52

## Pon: Co lab Ci dał — synteza
cel: Porządkujesz wiedzę z labu w zwięzłe, użyteczne materiały.
### Blok 1
1. Przejrzyj wszystkie notatki z tygodni 39–42. Wyciągnij esencję do jednego „AD field manual”.
2. Usuń powtórzenia, zostaw komendy, które naprawdę działają, i Twoje własne uwagi.
### Blok 2
1. Dołącz flowchart i checklisty. To Twój dokument „do boju” na maszyny i egzamin.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: HackTricks — AD | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
### Zapamiętaj
- Jeden dobry „field manual” bije dziesięć rozsypanych notatek.
### Zanotuj
- AD field manual (esencja).

## Wt: Metodyka na nieznanej domenie
cel: Masz plan działania, gdy nie znasz środowiska (jak na egzaminie/w pracy).
### Blok 1
1. Rozpisz: pierwsze 15 minut (enumeracja), pierwsze konto (jak zdobyć), pierwszy ruch (BloodHound), eskalacja.
2. Dodaj „gdy utknę”: wróć do enumeracji, sprawdź czas/DNS, przejrzyj udziały i opisy kont.
### Blok 2
1. Przetestuj metodykę na maszynie AD, której wcześniej nie robiłeś.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: AD methodology | https://www.youtube.com/results?search_query=active+directory+pentest+methodology
- lab: HTB — aktywne AD | https://app.hackthebox.com
### Zapamiętaj
- Metodyka na nieznaną domenę to Twój „autopilot” — redukuje stres i czas.
### Zanotuj
- Metodyka „nieznana domena” krok po kroku.

## Śr: Portfolio z laboratorium
cel: Zamieniasz lab w widoczną pozycję portfolio i treść na bloga.
### Blok 1
1. Dopracuj publiczny opis labu: architektura, scenariusze, detekcje, wnioski. Dodaj diagramy.
2. Napisz 1–2 wpisy blogowe wyciągające konkretne lekcje (np. „Jak wykryć Kerberoasting”).
### Blok 2
1. Zaktualizuj CV i LinkedIn o projekt „Home AD Lab (red + blue)”.
### Źródła
- docs: Make a README | https://www.makeareadme.com
- narzędzie: draw.io | https://app.diagrams.net
- strona: justjoin.it / No Fluff Jobs (wymagania) | https://justjoin.it
### Zapamiętaj
- „Zbudowałem i zaatakowałem własne AD, a potem to wykryłem” to świetna historia na rozmowę.
### Zanotuj
- Linki do opisu labu i wpisów (Portfolio).

## Czw: Plan maszyn na tygodnie 46–52
cel: Układasz listę maszyn, które przejdziesz przed egzaminem.
### Blok 1
1. Zrób listę: maszyny AD (różne wektory), samodzielne Windows/Linux, jedna sieć z pivotingiem. Źródła darmowe: aktywne HTB, VulnHub, pokoje THM w abonamencie.
2. Przypisz do tygodni 46–52 z rosnącą trudnością.
### Blok 2
1. Zapisz kryteria „zaliczone”: przeszedłem samodzielnie, mam writeup, rozumiem każdy krok.
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- strona: VulnHub | https://www.vulnhub.com
- lab: TryHackMe — Jr Penetration Tester | https://tryhackme.com/path/outline/jrpenetrationtester
### Zapamiętaj
- Plan maszyn z rosnącą trudnością = kontrolowany postęp zamiast losowego grindu.
### Zanotuj
- Lista maszyn na tygodnie 46–52.

## Sob: Ostatni pełny atak na lab
cel: Zamykasz lab solidnym, samodzielnym przejściem i robisz backup materiałów.
### Blok 1
1. Pełny, szybki atak na lab bez zaglądania w notatki — test, czy masz AD „w głowie”.
### Blok 2
1. Writeup.
### Blok 3
1. Zrób kopię wszystkich materiałów AD (field manual, flowchart, skrypty) i wypchnij do repo.
### Blok 4
1. Samoocena AD + labu. Przeczytaj cele tygodnia 44.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Jeśli przechodzisz lab bez notatek, jesteś gotów na maszyny AD i egzamin.
### Zanotuj
- Wynik przejścia „bez notatek” i backup materiałów.

# Tydzień 44: Domowe laboratorium AD (6) — utrwalenie i blue
pojęcia: powtórka całego AD, detekcja zaawansowana, hardening AD w praktyce, mini-projekt detekcji, równowaga red/blue
film: Hardening Active Directory | https://www.youtube.com/results?search_query=active+directory+hardening+best+practices
projekt: Mini-projekt: zahardenuj lab i pokaż, że atak przestał działać

## Pon: Hardening w praktyce
cel: Naprawiasz podatności w labie i sprawdzasz, że atak już nie działa.
### Blok 1
1. Wybierz 3 ataki, które działały (np. Kerberoast, AS-REP, ACL). Zastosuj obronę: gMSA, włącz preauth, usuń nadmiarowe ACL.
2. Powtórz atak — powinien zawieść. Zapisz dowód „przed/po”.
### Blok 2
1. Dodaj LAPS do labu (losowe hasła lokalnych adminów) i sprawdź, jak psuje to ruch boczny przez lokalnego admina.
### Źródła
- docs: Microsoft — LAPS | https://learn.microsoft.com/en-us/windows-server/identity/laps/laps-overview
- docs: Microsoft — Securing AD | https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/security-best-practices/best-practices-for-securing-active-directory
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Pokazanie „atak działał → zahardenowałem → już nie działa” to najlepszy dowód zrozumienia.
- LAPS skutecznie łamie ruch boczny oparty na współdzielonym haśle lokalnego admina.
### Zanotuj
- Tabela atak → obrona → dowód „przed/po”.

## Wt: Detekcja zaawansowana
cel: Budujesz lepsze reguły wykrywania dla trudniejszych ataków.
### Blok 1
1. Dla DCSync, Golden Ticket i AD CS znajdź sygnały i spróbuj je wykryć w logach labu.
2. Zajrzyj do reguł Sigma dla tych technik.
### Blok 2
1. Udokumentuj, które ataki są trudne do wykrycia i dlaczego (to też wiedza dla red teamu).
### Źródła
- repo: Sigma | https://github.com/SigmaHQ/sigma
- docs: The DFIR Report | https://thedfirreport.com
- blog: SpecterOps | https://posts.specterops.io
### Zapamiętaj
- Niektóre ataki (Golden Ticket) są bardzo ciche — wiedza o tym jest cenna dla obu stron.
### Zanotuj
- Reguły detekcji dla zaawansowanych ataków.

## Śr: Mini-projekt detekcji
cel: Tworzysz mały, pokazowy projekt „atak + detekcja” do portfolio.
### Blok 1
1. Wybierz jeden atak. Udokumentuj go end-to-end: komendy, log, reguła Sigma, test skuteczności.
2. Opakuj w repo/wpis blogowy.
### Blok 2
1. Dodaj diagram i krótkie wideo/gif.
### Źródła
- repo: Sigma | https://github.com/SigmaHQ/sigma
- repo: Atomic Red Team | https://github.com/redcanaryco/atomic-red-team
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Projekt „atak + detekcja” pokazuje dojrzałość i otwiera drzwi także do ról blue/purple.
### Zanotuj
- Link do mini-projektu (Portfolio).

## Czw: Powtórka całego AD
cel: Scalasz i utrwalasz całą wiedzę AD.
### Blok 1
1. Przejdź flowchart AD na szybko na labie — każdy etap po jednej technice.
2. Zaznacz etapy, które nadal wymagają notatek.
### Blok 2
1. Zrób sobie fiszki z najtrudniejszych komend/technik i wrzuć do powtórek rozłożonych w czasie.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: Anki (fiszki) | https://apps.ankiweb.net
- docs: HackTricks — AD | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
### Zapamiętaj
- Fiszki + powtórki rozłożone w czasie utrzymują komendy AD „w palcach” przez miesiące.
### Zanotuj
- Zestaw fiszek AD.

## Sob: Test gotowości AD
cel: Sprawdzasz, czy jesteś gotów przejść do intensywnego grindu maszyn.
### Blok 1
1. Nieznana maszyna AD (aktywna HTB), limit czasu, tylko flowchart i field manual.
### Blok 2
1. Writeup i pomiar czasu.
### Blok 3
1. Samoocena: które etapy zrobiłeś z pamięci?
### Blok 4
1. Zaplanuj ostatnie poprawki labu. Przeczytaj cele tygodnia 45.
### Źródła
- lab: HTB — aktywne maszyny AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Test na nieznanej maszynie to uczciwy miernik gotowości — lepszy niż „czuję, że umiem”.
### Zanotuj
- Wynik testu gotowości AD.

# Tydzień 45: Domowe laboratorium AD (7) — domknięcie
pojęcia: finalizacja labu, kompletne portfolio AD, bilans etapu 3, przygotowanie do maszyn i certyfikatu, decyzja o abonamencie
film: Przegląd drogi do pentestera AD | https://www.youtube.com/results?search_query=junior+pentester+roadmap+active+directory
projekt: Zamknięcie laboratorium + komplet materiałów AD w portfolio

## Pon: Finalizacja i backup labu
cel: Lab jest gotowy, udokumentowany i zarchiwizowany.
### Blok 1
1. Uporządkuj maszyny, snapshoty i skrypty. Wyeksportuj konfigurację/skrypty do repo.
2. Upewnij się, że możesz odtworzyć lab w razie awarii dysku.
### Blok 2
1. Zrób finalny zrzut dokumentacji labu do portfolio.
### Źródła
- docs: VirtualBox — eksport | https://www.virtualbox.org/manual/ch01.html#ovf
- narzędzie: GOAD | https://github.com/Orange-Cyberdefense/GOAD
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Zarchiwizowany, odtwarzalny lab to trwała inwestycja — wrócisz do niego, ucząc się nowych technik.
### Zanotuj
- Gdzie jest backup labu i jak go odtworzyć.
### Pytania
- otwarte: Skąd wiesz, że backup laboratorium naprawdę działa?
  - odpowiedź: Bo go odtworzyłem: postawiłem lab z kopii albo ze skryptów i sprawdziłem logowanie do domeny. Kopia, której nikt nie odtworzył, to tylko nadzieja.
  - po: Blok 1

## Wt: Kompletne portfolio AD
cel: Masz spójny zestaw materiałów AD gotowy do pokazania.
### Blok 1
1. Zbierz w jedno miejsce: opis labu, field manual (ocenzurowany), writeupy maszyn AD, mini-projekt detekcji.
2. Sprawdź, czy nie ma wrażliwych danych i czy wszystko jest czytelne dla osoby z zewnątrz.
### Blok 2
1. Zaktualizuj README profilu i przypięte repo o najlepsze pozycje AD.
### Źródła
- docs: GitHub profile | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
- docs: disclose.io (etyka publikacji) | https://disclose.io
- narzędzie: draw.io | https://app.diagrams.net
### Zapamiętaj
- Portfolio AD (red + blue) to Twój największy wyróżnik na tym etapie kariery.
### Zanotuj
- Lista pozycji portfolio AD.

## Śr: Decyzja o abonamencie i budżecie
cel: Kontrolujesz koszty i plan przed intensywnym grindem i certyfikatem.
### Blok 1
1. Abonament TryHackMe Premium powinien działać od tygodnia 25 — sprawdź, czy nadal go potrzebujesz. Anulujesz w tygodniu 52: w etapie 4 uczysz się z kursów TCM, które są w voucherze PNPT.
2. Sprawdź subkonto „Egzamin” — czy uzbierasz ok. 500 USD na voucher PNPT do tygodnia 53.
### Blok 2
1. Zaplanuj, z których darmowych źródeł korzystasz w tygodniach 46–52 (aktywne HTB, VulnHub), by minimalizować koszty.
### Źródła
- strona: TryHackMe — plany | https://tryhackme.com/pricing
- lab: HTB — darmowe maszyny | https://app.hackthebox.com
- strona: VulnHub | https://www.vulnhub.com
### Zapamiętaj
- Pilnuj jednego abonamentu i odkładania na egzamin — to cała strategia kosztowa planu.
### Zanotuj
- Stan budżetu i plan źródeł na kolejne tygodnie.

## Czw: Bilans etapu 3
cel: Podsumowujesz, co umiesz po infrastrukturze i AD.
### Blok 1
1. Przejdź umiejętności etapu 3: privesc Linux/Windows, pivoting, enumeracja AD, Kerberos, ruch boczny, ACL/delegacje, dominacja domeny, lab.
2. Oceń każdą ✅/🟡/❌ i zaplanuj powtórki słabych w sobotach tygodni 46–52.
### Blok 2
1. Napisz wpis blogowy „Czego nauczył mnie etap infrastruktury i AD”.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: HackTricks | https://book.hacktricks.wiki
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Szczery bilans pokazuje, co powtórzyć przed egzaminem — nie oszukuj się „umiem”.
### Zanotuj
- Mapa ✅/🟡/❌ dla etapu 3.

## Sob: Pokonanie bossa i wejście w grind
cel: Zamykasz etap 3 i zaczynasz intensywne maszyny.
### Blok 1
1. Otwórz Plan → Etap 3 → sprawdzian. Odhacz uczciwie i pokonaj „Lisza Domeny”.
### Blok 2
1. Pierwsza maszyna z planu tygodni 46–52 (łatwa, na rozgrzewkę).
### Blok 3
1. Writeup.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 46.
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- lab: TryHackMe — Jr Penetration Tester | https://tryhackme.com/path/outline/jrpenetrationtester
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Masz fundament web + infrastruktura + AD + własny lab. Teraz grind maszyn zamienia wiedzę w szybkość.
### Zanotuj
- Podsumowanie etapu 3 i plan grindu.
