# Tydzień 53: Kursy PNPT (TCM Academy)
pojęcia: voucher PNPT, Practical Ethical Hacking (PEH), pentesting fundamentals, metodyka (pięć etapów), zakres i zgoda, notatki i zrzuty, rekonesans, skanowanie i enumeracja, powtórka web (OWASP) w ramach kursu
film: Przegląd kursu Practical Ethical Hacking | https://www.youtube.com/results?search_query=tcm+security+practical+ethical+hacking+review
projekt: Notatki z sekcji kursu PEH + ściągi; mapowanie sekcji na własną wiedzę

## Pon: Zakup vouchera, wprowadzenie do pentestingu i etyka
cel: Kupujesz voucher PNPT i zaczynasz kurs Practical Ethical Hacking od fundamentów i zasad.
### Blok 1
1. Kup voucher PNPT („Exam Voucher + Training”, ok. 500 USD) z subkonta „Egzamin”. Od dnia zakupu liczy się 12 miesięcy dostępu do kursów i 12 miesięcy ważności vouchera — dlatego kupujesz go dopiero teraz, nie wcześniej.
2. W pakiecie są kursy: Practical Ethical Hacking, Windows Privilege Escalation, Linux Privilege Escalation, Open-Source Intelligence (OSINT Fundamentals) i External Pentest Playbook. Zapisz w kalendarzu datę zakupu i datę, do której musisz podejść do egzaminu.
3. Przejdź sekcje wprowadzające PEH: „A Day in the Life of an Ethical Hacker”, „Effective Notekeeping”, „Screenshots for the Win” i „The Five Stages of Ethical Hacking”. Zanotuj fazy testu i rodzaje testów (black/grey/white box).
4. Zanotuj różnice i gdzie pasują techniki, które już znasz.
### Blok 2
1. Etyka i zakres: zgoda, zasady zaangażowania (RoE), odpowiedzialne ujawnianie. Powtórz, czemu to fundament zawodu.
2. Sekcje „Networking Refresher”, „Introduction to Linux” i „Introduction to Python” znasz z etapu 1 — przejrzyj je szybko (1,5–2× prędkość) i zaznacz tylko nowości.
### Źródła
- strona: PNPT — voucher i szkolenie 💰 | https://certifications.tcm-sec.com/pnpt/
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: PTES | http://www.pentest-standard.org
- film: TCM Security Academy (kanał) | https://www.youtube.com/@TCMSecurityAcademy
### Zapamiętaj
- PNPT sprawdza metodyczne podejście do pełnego pentestu sieci (OSINT → dostęp z zewnątrz → AD → kontroler domeny → raport), nie flagi — kursy układają to w system.
- Voucher i dostęp do kursów działają 12 miesięcy od dnia zakupu; w cenie jest jedna darmowa poprawka.
- Zakres i zgoda to pierwsza rzecz w każdym teście.
### Zanotuj
- Fazy testu i rodzaje (black/grey/white box).
- Data zakupu vouchera i ostateczny termin egzaminu.
### Pytania
- zamknięte: Dostajesz od klienta konto zwykłego użytkownika i ogólny schemat sieci. Jaki to rodzaj testu?
  - Grey box *
  - Black box
  - White box
  - Red box
  - wyjaśnienie: Black box = bez informacji, white box = pełna wiedza (np. kod i konfiguracja), grey box = coś pomiędzy.
  - po: Blok 1
- otwarte: Co ustalają zasady zaangażowania (RoE)?
  - odpowiedź: Co wolno testować, jakimi metodami i kiedy, czego nie wolno robić, do kogo dzwonić w razie problemu i jak przekazać wyniki.
  - po: Blok 2

## Wt: Rekonesans (Information Gathering) w kursie
cel: Powtarzasz i formalizujesz rekonesans według kursu PEH.
### Blok 1
1. Przejdź sekcję „Information Gathering (Reconnaissance)”: identyfikacja celu, adresy e-mail, wycieki haseł (breach-parse, DeHashed), subdomeny, technologie strony, Burp, Google Fu, media społecznościowe. Zmapuj ją na swój pipeline z tygodni 21–22.
2. Uzupełnij ściągę o narzędzia, które kurs pokazuje, a których nie używałeś.
### Blok 2
1. Przećwicz recon na celu z programu VDP/bug bounty (tylko w zakresie programu) albo na własnej domenie. Wycieki haseł sprawdzasz tylko dla domen, do których masz zgodę.
2. Zanotuj, które elementy recon przydadzą się na egzaminie (PNPT zaczyna się od OSINT — tydzień 57 pogłębia temat).
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- lab: TryHackMe — Passive Recon (darmowy) | https://tryhackme.com/room/passiverecon
- docs: OWASP WSTG | https://owasp.org/www-project-web-security-testing-guide/
### Zapamiętaj
- PNPT ceni uporządkowany recon — Twój pipeline już go realizuje, teraz go nazywasz „po egzaminacyjnemu”.
- Rekonesans to nie tylko subdomeny: e-maile, nazwiska i wycieki haseł są potem amunicją do ataków na logowanie.
### Zanotuj
- Mapowanie sekcji recon na Twój pipeline.

## Śr: Web w kursie (powtórka OWASP)
cel: Odświeżasz web w ujęciu kursu PEH.
### Blok 1
1. Przejdź sekcję „Find & Exploit Common Web Vulnerabilities”: SQL injection (UNION, blind), XSS (DOM, stored), command injection (też blind/out-of-band), insecure file upload (magic bytes), attacking authentication (brute force, MFA), XXE, IDOR. Rozwiązuj szybko — to powtórka etapu 2.
2. Zaznacz, co kurs pokazuje inaczej niż PortSwigger.
### Blok 2
1. Zrób „Challenge” z każdej podsekcji i capstone sekcji web.
2. Sekcja „Web Application Enumeration, Revisited” (assetfinder, amass, httprobe, GoWitness): porównaj z własnym pipeline'em.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- lab: PortSwigger Web Security Academy | https://portswigger.net/web-security
- docs: OWASP Top 10 | https://owasp.org/www-project-top-ten/
### Zapamiętaj
- Powtórka w nowym kontekście utrwala — i pokazuje luki, których PortSwigger nie ruszał.
### Zanotuj
- Różnice w ujęciu web: kurs vs PortSwigger.

## Czw: Skanowanie i enumeracja usług w kursie
cel: Powtarzasz enumerację usług według kursu.
### Blok 1
1. Sekcja „Scanning & Enumeration”: nmap, HTTP/HTTPS, SMB, SSH, wyszukiwanie podatności, notatki. Zmapuj na checklisty z etapu 1 i 3.
2. Sekcja „Vulnerability Scanning with Nessus”: zainstaluj Nessus Essentials (darmowy) i porównaj wynik z ręczną enumeracją.
3. Uzupełnij ściągi usług.
### Blok 2
1. Przećwicz na maszynie z kursu (Kioptrix) albo na łatwej maszynie VulnHub.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- narzędzie: Nessus Essentials | https://www.tenable.com/products/nessus/nessus-essentials
- docs: HackTricks — pentesting sieci (porty i usługi) | https://hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-network/index.html
### Zapamiętaj
- Enumeracja usług to rdzeń każdego pentestu — Twoje checklisty z etapu 3 pokrywają to z nadmiarem.
- Skaner podatności to punkt startu, nie wynik: każde znalezisko potwierdzasz ręcznie.
### Zanotuj
- Uzupełnione ściągi usług.

## Sob: Capstone z połowy kursu + maszyna
cel: Zaczynasz capstone kursu i robisz maszynę dla tempa.
### Blok 1
1. Sekcja „Exploitation Basics” (powłoki, payloady, Metasploit, ręczna eksploatacja, brute force, password spraying) — szybki przegląd przed capstone.
### Blok 2
1. Capstone: maszyny z kursu (Blue, Academy). Najpierw spróbuj sam, dopiero potem obejrzyj walkthrough. Writeup.
### Blok 3
1. Uzupełnij notatki z kursu.
### Blok 4
1. Zaznacz sekcje do dokończenia w tygodniu 54.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- film: IppSec | https://ippsec.rocks
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Kurs + maszyna co tydzień = teoria egzaminu i praktyka w jednym.
- Capstone rób najpierw bez walkthrough — samodzielność ćwiczy to, czego wymaga egzamin.
### Zanotuj
- Postęp w kursie i writeup.

# Tydzień 54: Kursy PNPT (2) — eksploatacja i eskalacja uprawnień
pojęcia: eksploatacja usług, Metasploit w kursie, powłoki, przenoszenie plików, kursy Linux i Windows Privilege Escalation, powtórka Linux/Windows PE
film: Metasploit basics | https://www.youtube.com/results?search_query=metasploit+basics+tutorial
projekt: Notatki z sekcji eksploatacji i kursów privesc + ściąga Metasploit

## Pon: Metasploit i ręczna eksploatacja
cel: Odświeżasz Metasploit w kontekście egzaminu.
### Blok 1
1. Sekcja „Exploitation Basics” kursu PEH: reverse vs bind shell, staged vs non-staged, „Gaining Root with Metasploit”, „Manual Exploitation”. `msfconsole`, search, use, options, exploit, sesje, meterpreter. Zmapuj na to, co już robiłeś.
2. Zapisz, kiedy Metasploit pomaga, a kiedy lepiej ręcznie. Sprawdź w FAQ PNPT aktualne zasady dotyczące narzędzi (np. AI wolno używać, ale trzeba to opisać w raporcie).
3. „Brute Force Attacks” i „Credential Stuffing and Password Spraying” — zanotuj, jak nie zablokować kont (limit prób, okno czasowe).
### Blok 2
1. Ćwiczenia z sekcji.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- strona: PNPT — FAQ i zasady | https://certifications.tcm-sec.com/pnpt/
- docs: Metasploit Unleashed | https://www.offsec.com/metasploit-unleashed/
### Zapamiętaj
- Znaj Metasploit, ale umiej też ręcznie — nie każde narzędzie zadziała w danym środowisku.
- Password spraying na prawdziwej firmie może zablokować konta — zawsze sprawdzaj politykę blokad.
### Zanotuj
- Ściąga Metasploit: workflow i meterpreter.

## Wt: Powłoki i transfer plików
cel: Powtarzasz powłoki i transfer plików w formacie egzaminu.
### Blok 1
1. Powłoki (reverse/bind, stabilizacja). Powtórz swoją ściągę.
2. Sekcja „Post Exploitation” kursu PEH: „File Transfers Review”, „Maintaining Access”, „Cleaning Up”. Transfer plików na Linux i Windows — zbierz w jedną ściągę.
### Blok 2
1. Ćwiczenia: przenieś narzędzie na maszynę Linux i Windows trzema różnymi sposobami.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: HackTricks — reverse shells | https://book.hacktricks.wiki/en/generic-hacking/reverse-shells/index.html
- narzędzie: revshells.com | https://www.revshells.com
### Zapamiętaj
- Powłoki i transfer to codzienność na egzaminie — muszą być w pełni automatyczne.
- „Cleaning Up” to część zawodu: po teście usuwasz to, co zostawiłeś, i zapisujesz to w raporcie.
### Zanotuj
- Zebrana ściąga powłok i transferu.
### Pytania
- zamknięte: Test się skończył, a na serwerze klienta zostały Twoje pliki i konto testowe. Co robisz?
  - Usuwam je i zapisuję to w raporcie *
  - Zostawiam je na wypadek ponownego testu
  - Usuwam je i nie wspominam o tym klientowi
  - Zostawiam je, bo klient sam robi porządki po teście
  - wyjaśnienie: Pozostawione konto to nowa dziura. Klient musi też wiedzieć, co zmieniono w jego systemach.

## Śr: Kurs Linux Privilege Escalation
cel: Odświeżasz Linux privesc według kursu z pakietu PNPT.
### Blok 1
1. Kurs Linux Privilege Escalation (w voucherze). Przejdź szybko (powtórka etapu 3), zaznacz nowości.
2. Uzupełnij checklistę.
### Blok 2
1. Ćwiczenia z kursu + jedna maszyna Linux z privesc.
### Źródła
- strona: PNPT — kursy w pakiecie | https://certifications.tcm-sec.com/pnpt/
- narzędzie: GTFOBins | https://gtfobins.org
- docs: HackTricks — Linux PE | https://hacktricks.wiki/en/linux-hardening/linux-basics/linux-privilege-escalation/index.html
### Zapamiętaj
- Linux privesc na egzaminie to głównie enumeracja i GTFOBins — masz to opanowane.
### Zanotuj
- Nowości z kursu + aktualizacja checklisty.

## Czw: Kurs Windows Privilege Escalation
cel: Odświeżasz Windows privesc według kursu z pakietu PNPT.
### Blok 1
1. Kurs Windows Privilege Escalation (w voucherze). Powtórz szybko, zaznacz nowości.
2. Uzupełnij checklistę.
### Blok 2
1. Ćwiczenia z kursu + maszyna Windows.
### Źródła
- strona: PNPT — kursy w pakiecie | https://certifications.tcm-sec.com/pnpt/
- docs: HackTricks — Windows PE | https://book.hacktricks.wiki/en/windows-hardening/windows-local-privilege-escalation/index.html
- narzędzie: WinPEAS | https://github.com/peass-ng/PEASS-ng
### Zapamiętaj
- Windows privesc na egzaminie to usługi, tokeny i poświadczenia — Twój blok z tygodnia 27 to pokrywa.
### Zanotuj
- Nowości + aktualizacja checklisty Windows.

## Sob: Capstone + maszyna egzaminacyjna
cel: Łączysz privesc z dostępem w jednym przejściu.
### Blok 1
1. Dokończ capstone kursu PEH (Dev, Butler, Blackpearl) — najpierw sam, potem walkthrough.
### Blok 2
1. Maszyna w stylu egzaminu (dostęp → privesc), writeup.
### Blok 3
1. Uzupełnij notatki.
### Blok 4
1. Postęp w kursach. Zaznacz, co zostało.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- film: IppSec | https://ippsec.rocks
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Dostęp + privesc to minimum każdej maszyny — rób to bez zastanowienia.
### Zanotuj
- Writeup i postęp w kursach.

# Tydzień 55: Kursy PNPT (3) — Active Directory w kursie
pojęcia: sekcje AD kursu PEH, LLMNR poisoning, SMB relay, IPv6 (mitm6), Kerberoasting, BloodHound, pass-the-hash, ruch boczny, przejęcie kontrolera domeny, pivoting
film: Ataki na AD — przegląd | https://www.youtube.com/results?search_query=tcm+security+active+directory+attacks
projekt: Notatki z sekcji AD kursu + mapowanie na AD playbook

## Pon: AD — podstawy i laboratorium z kursu
cel: Powtarzasz podstawy AD w ujęciu kursu i masz laboratorium do ćwiczeń.
### Blok 1
1. Sekcje „Active Directory Overview” i „Active Directory Lab Build” kursu PEH. Zmapuj na swój AD field manual.
2. Laboratorium: wystarczy Twoje domowe AD z etapu 3 (albo GOAD). Jeśli budujesz to z kursu, sprawdź wymagania RAM (DC + 2 stacje).
3. Zaznacz różnice w ujęciu.
### Blok 2
1. Ćwiczenia: konta, grupy i polityki z kursu w swoim laboratorium.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- lab: GOAD — darmowe laboratorium AD | https://github.com/Orange-Cyberdefense/GOAD
### Zapamiętaj
- AD to serce PNPT: egzamin kończy się dopiero przejęciem kontrolera domeny — Twój etap 3 daje tu przewagę.
### Zanotuj
- Mapowanie sekcji AD na field manual.

## Wt: Pierwszy dostęp w sieci wewnętrznej
cel: Powtarzasz wektory początkowe w AD według kursu.
### Blok 1
1. Sekcja „Attacking Active Directory: Initial Attack Vectors”: LLMNR poisoning (Responder), łamanie przechwyconych hashy, SMB relay, uzyskanie powłoki, IPv6 (mitm6), passback. Do każdego ataku zanotuj też obronę (kurs ją pokazuje).
2. „Initial Internal Attack Strategy” — dopisz do flowchartu kolejność działań w pierwszej godzinie w sieci.
### Blok 2
1. Ćwiczenia w swoim laboratorium AD (tylko tam — to ataki na sieć).
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- narzędzie: Responder | https://github.com/lgandx/Responder
- narzędzie: impacket | https://github.com/fortra/impacket
### Zapamiętaj
- LLMNR poisoning i SMB relay to klasyczne „pierwsze kroki” w sieci wewnętrznej — rób je z automatu.
- Każdy atak w raporcie ma rekomendację obrony — kurs podaje je od razu, notuj je razem z atakiem.
### Zanotuj
- Aktualizacja flowchartu AD (pierwsza godzina).

## Śr: Enumeracja po przejęciu konta i ataki
cel: Powtarzasz enumerację domeny, Kerberos i ruch boczny.
### Blok 1
1. Sekcja „Post-Compromise Enumeration”: ldapdomaindump, BloodHound, PlumHound, PingCastle.
2. Sekcja „Post-Compromise Attacks”: pass attacks (PtH), dumping i łamanie hashy, Kerberoasting, token impersonation, LNK, GPP/cPassword, Mimikatz. Zmapuj na playbook.
### Blok 2
1. Ćwiczenia w laboratorium: od zwykłego konta do lokalnego admina na kolejnej maszynie.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: The Hacker Recipes — Kerberos | https://www.thehacker.recipes/ad/movement/kerberos/
- narzędzie: NetExec | https://www.netexec.wiki
### Zapamiętaj
- Kerberoast i pass-the-hash to pewne kroki na egzaminie z AD — rób je z automatu.
- BloodHound pokazuje ścieżkę do Domain Admin — zaczynaj od niego, zanim zaczniesz zgadywać.
### Zanotuj
- Mapowanie ataków po przejęciu konta na playbook.

## Czw: Przejęcie domeny i studia przypadków
cel: Przechodzisz pełny łańcuch do kontrolera domeny w formacie egzaminu.
### Blok 1
1. Sekcja „We've Compromised the Domain – Now What?”: zrzut NTDS.dit, Golden Ticket. „Additional Active Directory Attacks” (ZeroLogon, PrintNightmare) tylko obejrzyj i zanotuj — ZeroLogon może popsuć kontroler domeny, więc nie odpalasz go w cudzym środowisku bez zgody.
2. Pełny łańcuch w laboratorium do DA.
### Blok 2
1. „AD Case Studies” (3 przypadki z prawdziwych testów). Writeup własnego łańcucha z naciskiem na format egzaminu (dowody, kroki).
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
### Zapamiętaj
- Ćwicz AD w formacie egzaminu: dowody i kroki ważne tak samo jak atak.
- Na egzaminie celem jest kontroler domeny, ale w raporcie liczy się cała ścieżka i każda słabość po drodze.
### Zanotuj
- Writeup łańcucha do DA.

## Sob: Pivoting + powtórka AD
cel: Domykasz sekcje AD i pivoting z kursu.
### Blok 1
1. Sekcja „Post Exploitation”: „Pivoting Overview” i „Pivoting Walkthrough”. Powtórz ligolo-ng/chisel ze swojej ściągi.
### Blok 2
1. Powtórka najsłabszego elementu AD.
### Blok 3
1. Notatki.
### Blok 4
1. Postęp w kursach; co zostało do tygodnia 56–58.
### Źródła
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- AD to Twój mocny obszar — na egzaminie daje pewne punkty.
- Na PNPT przechodzisz między sieciami — pivoting musi działać bez szukania komend.
### Zanotuj
- Postęp w kursach (AD domknięty).

# Tydzień 56: Kursy PNPT (4) — raportowanie i SysReptor
pojęcia: raport pentestowy, dokumenty prawne (umowa, zakres, RoE), struktura raportu, dowody, severity, rekomendacje, SysReptor, szablon PNPT, streszczenie dla zarządu, omówienie raportu (debrief)
film: SysReptor i raportowanie | https://www.youtube.com/results?search_query=sysreptor+pentest+report+tutorial
projekt: Kompletny szablon raportu PNPT w SysReptor + przykładowy raport z maszyny

## Pon: Struktura raportu pentestowego
cel: Znasz pełną strukturę profesjonalnego raportu.
### Blok 1
1. Części raportu: streszczenie zarządcze, zakres, metodyka, znaleziska (z severity i dowodami), ścieżka ataku, rekomendacje, załączniki.
2. Przeczytaj 2 przykładowe raporty z [public-pentesting-reports](https://github.com/juliocesarfort/public-pentesting-reports).
### Blok 2
1. Sekcja kursu PEH „Legal Documents and Report Writing”: typowe dokumenty prawne, pisanie raportu i omówienie prawdziwego raportu. Zanotuj wymagania formatu egzaminu (raport + 15-minutowe omówienie na żywo).
### Źródła
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES — reporting | http://www.pentest-standard.org
### Zapamiętaj
- Raport PNPT jest obowiązkowy do zaliczenia, a potem omawiasz go przed oceniającymi — struktura musi być w palcach.
- Streszczenie zarządcze pisz językiem biznesu, nie technicznym.
### Zanotuj
- Pełna struktura raportu.
### Pytania
- zamknięte: Kto przede wszystkim czyta streszczenie zarządcze?
  - Osoba, która decyduje o budżecie i ryzyku *
  - Administrator, który wdroży poprawki na serwerach
  - Programista, który odtworzy każdy błąd
  - Drugi pentester, który powtórzy test
  - wyjaśnienie: Dlatego opisujesz w nim ryzyko, skutki i koszt, a nie nazwy narzędzi.
  - po: Blok 1

## Wt: SysReptor — konfiguracja
cel: Masz działające narzędzie do raportów z gotowym szablonem.
### Blok 1
1. Uruchom SysReptor (self-hosted przez Docker albo wersja demo). Przejrzyj gotowe szablony.
2. Dostosuj szablon pod PNPT: sekcje, pola, severity, ścieżka ataku od OSINT do kontrolera domeny.
### Blok 2
1. Wprowadź przykładowe znalezisko z pełnym opisem.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: SysReptor — setup | https://docs.sysreptor.com/setup/installation
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
### Zapamiętaj
- SysReptor automatyzuje formatowanie i spójność — oszczędza godziny na egzaminie.
### Zanotuj
- Twój szablon PNPT w SysReptor.

## Śr: Pisanie znalezisk
cel: Piszesz znalezisko, które reviewer odtworzy i zrozumie.
### Blok 1
1. Weź 3 znaleziska z wcześniejszych maszyn i opisz je pełnym formatem: tytuł, severity (CVSS), opis, kroki, dowód, wpływ, rekomendacja.
2. Zadbaj o czytelne zrzuty i komendy.
3. Przejrzyj „Common Pentest Findings” z kursu External Pentest Playbook (np. słaba polityka haseł, brak łatek, domyślne hasła) — to gotowa lista typowych znalezisk do biblioteki.
### Blok 2
1. Poproś AI o recenzję jednego znaleziska („czy reviewer to odtworzy?”). Jeśli użyjesz AI na egzaminie, PNPT wymaga, żeby to opisać w raporcie.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- narzędzie: CVSS calculator | https://www.first.org/cvss/calculator/3.1
- kurs: TCM — External Pentest Playbook | https://tcm-sec.com/academy/external-pentest-playbook/
- docs: Intigriti — jakość raportów | https://www.intigriti.com/researchers/blog
### Zapamiętaj
- Dobre znalezisko = reviewer odtwarza je w 5 minut z samego opisu.
### Zanotuj
- 3 znaleziska w pełnym formacie.
### Pytania
- otwarte: Jak sprawdzisz, że opis znaleziska jest dobry?
  - odpowiedź: Osoba, która nie widziała testu, odtworzy błąd w kilka minut, korzystając tylko z mojego opisu.
  - po: Blok 1
- zamknięte: Podczas egzaminu PNPT AI pomogło poprawić tekst raportu. Co robisz?
  - Opisuję to w raporcie *
  - Nic, bo to tylko poprawki językowe
  - Usuwam poprawki i piszę raport od nowa
  - Mówię o tym dopiero, gdy ktoś zapyta
  - wyjaśnienie: PNPT wymaga informacji o użyciu AI. Przemilczenie może kosztować zaliczenie.
  - po: Blok 2

## Czw: Maszyna + raport end-to-end
cel: Przechodzisz maszynę i od razu piszesz z niej raport w formacie PNPT.
### Blok 1
1. Maszyna, notatki na żywo, zrzuty.
### Blok 2
1. Pełny raport w SysReptor na podstawie notatek.
### Źródła
- lab: HTB / VulnHub | https://app.hackthebox.com
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Ćwiczenie „maszyna → raport” za jednym razem to najlepszy trening na egzamin.
### Zanotuj
- Raport end-to-end.

## Sob: Dopracowanie raportowania i próba omówienia
cel: Twój proces raportowania jest szybki i powtarzalny, a raport umiesz omówić w 15 minut.
### Blok 1
1. Maszyna + raport, mierz czas raportowania.
### Blok 2
1. Skróć proces: fragmenty wielokrotnego użytku (opisy typowych podatności) w szablonie.
### Blok 3
1. Uzupełnij bibliotekę znalezisk. Nagraj (albo powiedz na głos) 15-minutowe omówienie raportu: ścieżka ataku, najważniejsze znaleziska, rekomendacje.
### Blok 4
1. Postęp w kursach. Zaznacz, co zostało.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- kurs: TCM — External Pentest Playbook (Client Debriefs) | https://tcm-sec.com/academy/external-pentest-playbook/
- docs: Intigriti | https://www.intigriti.com/researchers/blog
### Zapamiętaj
- Biblioteka gotowych opisów typowych podatności przyspiesza raport na egzaminie.
- Omówienie raportu to część egzaminu PNPT — ćwicz mówienie, nie tylko pisanie.
### Zanotuj
- Biblioteka znalezisk + czas raportu + czas omówienia.

# Tydzień 57: Kursy PNPT (5) — OSINT i External Pentest Playbook
cel: Przechodzisz kursy OSINT Fundamentals i External Pentest Playbook — od nich zaczyna się egzamin.
pojęcia: OSINT, sock puppets, wycieki haseł, e-maile i nazwy użytkowników, OSINT stron i firm, raport OSINT, zasady zaangażowania, ataki na portale logowania (O365, OWA), password spraying, MFA, typowe znaleziska zewnętrzne
film: PNPT — OSINT i zewnętrzny pentest | https://www.youtube.com/results?search_query=pnpt+osint+external+pentest
projekt: Ukończone kursy OSINT i External Pentest Playbook + mini-raport OSINT + checklista zewnętrznego pentestu

## Pon: OSINT Fundamentals — część 1
cel: Przechodzisz pierwszą połowę kursu OSINT i traktujesz zadania jak mini-egzamin.
### Blok 1
1. Kurs OSINT Fundamentals: notatki, sock puppets, operatory wyszukiwarek, odwrotne wyszukiwanie obrazów i EXIF, lokalizacja, e-maile, wycieki haseł, nazwy użytkowników i konta.
2. Ćwicz tylko na sobie, na fikcyjnych celach z kursu albo na firmach w zakresie programu bug bounty — OSINT o prywatnych osobach bez zgody jest nieetyczny.
### Blok 2
1. Dokończ, zbierz dowody (zrzuty, źródła, daty).
### Źródła
- kurs: TCM — OSINT Fundamentals | https://tcm-sec.com/academy/open-source-intelligence-osint-fundamentals/
- strona: OSINT Framework | https://osintframework.com
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Egzamin PNPT zaczyna się od OSINT: z niego dowiadujesz się, jak zaatakować sieć — podejdź do tego kursu serio.
- Każde znalezisko OSINT ma źródło i datę — inaczej nie da się go użyć w raporcie.
### Zanotuj
- Wynik i wnioski z części 1 kursu OSINT.
### Pytania
- zamknięte: Co musi mieć każde znalezisko OSINT, żeby trafiło do raportu?
  - Źródło i datę *
  - Co najmniej dwa zrzuty ekranu
  - Zgodę osoby, której dotyczy wpis
  - Ocenę CVSS i numer CVE
  - wyjaśnienie: Strony się zmieniają i znikają. Bez źródła i daty nikt tego nie sprawdzi.

## Wt: OSINT Fundamentals — część 2 i raport OSINT
cel: Kończysz kurs OSINT i piszesz krótki raport OSINT.
### Blok 1
1. Media społecznościowe, OSINT stron i firm, laboratorium OSINT, narzędzia i automatyzacja, wyzwanie kończące kurs.
2. Sekcja „OSINT Report Writing”: raport z wyzwania w SysReptor.
### Blok 2
1. Samoocena: co poszło wolno, czego zabrakło.
### Źródła
- kurs: TCM — OSINT Fundamentals | https://tcm-sec.com/academy/open-source-intelligence-osint-fundamentals/
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
### Zapamiętaj
- Raport OSINT to próba generalna pierwszej części raportu egzaminacyjnego.
### Zanotuj
- Raport OSINT + samoocena.

## Śr: External Pentest Playbook
cel: Znasz przebieg zewnętrznego pentestu od zakresu do omówienia z klientem.
### Blok 1
1. Kurs External Pentest Playbook: checklisty, zasady zaangażowania, weryfikacja zakresu, komunikacja z klientem, strategia ataku, OSINT i wycieki haseł, wyliczanie kont, ataki na portale logowania (O365, OWA i inne), obejście MFA, eskalacja dostępu.
2. Zbuduj własną checklistę zewnętrznego pentestu na podstawie kursu.
### Blok 2
1. Dokończ kurs: typowe znaleziska, omówienie z klientem (debrief), listy poświadczające, retesty.
### Źródła
- kurs: TCM — External Pentest Playbook | https://tcm-sec.com/academy/external-pentest-playbook/
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Zewnętrzny pentest to głównie OSINT + ataki na logowanie: najpierw zbierasz e-maile i hasła z wycieków, potem sprawdzasz je ostrożnie (blokady kont!).
- Ataki na logowanie wykonujesz tylko w zakresie i w ustalonym oknie — w prawdziwej firmie blokada kont to incydent.
### Zanotuj
- Checklista zewnętrznego pentestu.
### Pytania
- zamknięte: Dlaczego przed testem logowania pytasz klienta o politykę blokady kont?
  - Zablokowanie kont zatrzyma pracę w firmie *
  - Bez niej nie da się poznać adresów e-mail
  - Od niej zależy ocena CVSS całego raportu
  - Klient musi najpierw wyłączyć blokadę na czas testu
  - wyjaśnienie: Zablokowani pracownicy to prawdziwy incydent. Dlatego uzgadniasz też okno czasowe i kontakt awaryjny.
  - po: Blok 1

## Czw: Powtórka słabych punktów z kursów
cel: Łatasz luki ujawnione przez kursy i ćwiczenia.
### Blok 1
1. Wypisz, co było trudne w kursach PEH, privesc, OSINT i EPP. Zrób krótkie powtórki.
### Blok 2
1. Maszyna celująca w słaby punkt.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Ćwiczenia z kursów pokazują dokładnie, co powtórzyć przed egzaminem — wykorzystaj to.
### Zanotuj
- Słabe punkty i wynik powtórki.

## Sob: Dokończenie kursów
cel: Kończysz wszystkie kursy z pakietu PNPT.
### Blok 1
1. Dokończ zaległe sekcje kursów (PEH, Windows i Linux Privilege Escalation, OSINT, External Pentest Playbook).
### Blok 2
1. Writeup/raport ostatniego zadania.
### Blok 3
1. Sprawdź w panelu TCM Academy, czy każdy kurs jest w 100% ukończony.
### Blok 4
1. Postęp. Przeczytaj cele tygodnia 58.
### Źródła
- strona: TCM Academy | https://tcm-sec.com/academy/
- narzędzie: SysReptor | https://docs.sysreptor.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Ukończone kursy z pakietu to pierwszy punkt sprawdzianu etapu 4.
### Zanotuj
- Status ukończenia kursów.

# Tydzień 58: Kursy PNPT (6) — domknięcie i gotowość
cel: Masz kursy ukończone i wiesz, czego jeszcze powtórzyć przed egzaminem.
pojęcia: bilans kursów, mapa gotowości PNPT, plan powtórek, termin egzaminu, logistyka, ważność vouchera
film: Jak zdać PNPT | https://www.youtube.com/results?search_query=how+to+pass+pnpt+exam
projekt: Mapa gotowości PNPT + plan tygodni 59–61 + decyzja o terminie egzaminu

## Pon: Bilans kursów
cel: Oceniasz, co umiesz po wszystkich kursach.
### Blok 1
1. Przejdź listę sekcji kursów. Oceń każdy obszar ✅/🟡/❌. Obowiązkowo: OSINT, dostęp z zewnątrz, AD, pivoting, raport.
2. Zestaw to z własnymi materiałami z etapów 1–3.
### Blok 2
1. Lista tematów do powtórki w tygodniach 59–61.
### Źródła
- strona: TCM Academy | https://tcm-sec.com/academy/
- strona: PNPT — informacje | https://certifications.tcm-sec.com/pnpt/
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Ukończone kursy + Twoje materiały z etapów 1–3 to solidna baza pod PNPT — teraz liczy się płynność.
### Zanotuj
- Mapa gotowości PNPT.

## Wt: Logistyka egzaminu
cel: Rozumiesz format, czas i wymagania egzaminu PNPT.
### Blok 1
1. Przeczytaj oficjalne informacje o egzaminie PNPT: 5 pełnych dni na test, 2 dni na raport, 15-minutowe omówienie raportu na żywo przed oceniającymi. Bez flag, bez pytań testowych, bez proktora (ruch jest monitorowany).
2. Wymagania z opisu egzaminu: OSINT, dostęp do sieci, omijanie antywirusa i ograniczeń ruchu wychodzącego, ruch boczny i pionowy w AD, przejęcie kontrolera domeny, profesjonalny raport.
3. Sprawdź datę ważności vouchera (12 miesięcy od zakupu w tygodniu 53) i zasady poprawki (jedna darmowa).
### Blok 2
1. Zaplanuj termin startu egzaminu (tydzień 62, z buforem w tygodniu 63). Zarezerwuj w kalendarzu 7 dni pod rząd z wolnymi wieczorami. Zapisz w kalendarzu.
### Źródła
- strona: PNPT — certyfikat | https://certifications.tcm-sec.com/pnpt/
- strona: TCM Academy | https://tcm-sec.com/academy/
- film: PNPT exam experience | https://www.youtube.com/results?search_query=pnpt+exam+experience
### Zapamiętaj
- Znajomość formatu i logistyki zmniejsza stres — żadnych niespodzianek w dniu egzaminu.
- 5 + 2 dni to tydzień kalendarzowy: zaplanuj go jak urlop od innych obowiązków.
### Zanotuj
- Format egzaminu, termin, data ważności vouchera.
### Pytania
- zamknięte: Ile czasu daje PNPT?
  - 5 dni na test i 2 dni na raport *
  - 24 godziny na test i 24 godziny na raport
  - 7 dni na test, a raport jest nieobowiązkowy
  - 2 dni na test i 5 dni na raport
  - wyjaśnienie: Po oddaniu raportu jest jeszcze 15-minutowe omówienie na żywo.
  - po: Blok 1

## Śr: Powtórka obszaru najtrudniejszego
cel: Zaczynasz ukierunkowane powtórki przed egzaminem.
### Blok 1
1. Najsłabszy obszar z mapy gotowości — krótkie powtórki + maszyna.
### Blok 2
1. Writeup/notatka.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Powtórki tuż przed egzaminem skup na obszarach 🟡/❌, nie na tym, co już umiesz.
### Zanotuj
- Postęp w najtrudniejszym obszarze.

## Czw: Maszyna egzaminacyjna na czas
cel: Trenujesz tempo i raport w jednym.
### Blok 1
1. Maszyna albo mała sieć AD (np. Twoje laboratorium) na czas, z raportem — w formacie egzaminu: od informacji zewnętrznych do DA.
### Blok 2
1. Analiza czasu i jakości raportu.
### Źródła
- lab: GOAD — darmowe laboratorium AD | https://github.com/Orange-Cyberdefense/GOAD
- narzędzie: SysReptor | https://docs.sysreptor.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Trening „sieć + raport na czas” to najwierniejsza symulacja PNPT.
### Zanotuj
- Wynik treningu na czas.

## Sob: Domknięcie kursów i plan powtórek
cel: Wchodzisz w tygodnie powtórek z jasnym planem.
### Blok 1
1. Potwierdź 100% ukończenia kursów (pierwszy punkt bossa etapu 4).
### Blok 2
1. Rozpisz plan tygodni 59–61: AD, pivoting, web — po kolei.
### Blok 3
1. Wpis blogowy: „Przeszedłem kursy do PNPT — wrażenia” (bez treści egzaminu).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 59.
### Źródła
- strona: TCM Academy | https://tcm-sec.com/academy/
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Kursy ukończone = jedna trzecia sprawdzianu etapu 4 za Tobą.
### Zanotuj
- Plan powtórek na tygodnie 59–61.

# Tydzień 59: Powtórki: AD, pivoting i web
cel: Powtarzasz Active Directory do poziomu automatyzmu przed egzaminem.
pojęcia: powtórka AD, szybkie przejścia, słabe techniki, czas, raport AD
film: AD review before exam | https://www.youtube.com/results?search_query=active+directory+review+before+oscp
projekt: 3–4 maszyny AD na czas + dopracowany AD playbook

## Pon: Szybkie przejścia AD
cel: Przechodzisz łatwe/średnie AD szybko i pewnie.
### Blok 1
1. Maszyna AD na czas. Flowchart + field manual.
### Blok 2
1. Writeup skrótowy (tylko kluczowe kroki).
### Źródła
- lab: HTB — AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
### Zapamiętaj
- Cel powtórek AD: zero zastanowienia na typowych krokach.
### Zanotuj
- Czas i kroki maszyny AD.

## Wt: Słabe techniki AD
cel: Szlifujesz AD-owe techniki, które nadal kuleją.
### Blok 1
1. Wybierz 2 słabe techniki (np. RBCD, AD CS). Powtórz na labie/maszynie.
### Blok 2
1. Notatka utrwalająca.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: Certipy | https://github.com/ly4k/Certipy
- blog: ired.team | https://www.ired.team
### Zapamiętaj
- Dwie dobrze domknięte słabe techniki = mniej niespodzianek na egzaminie.
### Zanotuj
- Postęp w słabych technikach AD.

## Śr: Maszyna AD na czas
cel: Utrwalasz tempo AD.
### Blok 1
1. Maszyna AD na czas.
### Blok 2
1. Writeup.
### Źródła
- lab: HTB — AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Powtarzaj aż typowe AD stanie się nudne — wtedy jesteś gotów.
### Zanotuj
- Czas i writeup.

## Czw: Raport z maszyny AD
cel: Łączysz AD z szybkim, dobrym raportem.
### Blok 1
1. Maszyna AD + pełny raport w SysReptor.
### Blok 2
1. Skróć czas raportowania dzięki bibliotece znalezisk.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
### Zapamiętaj
- Raport z AD ma pokazać ścieżkę do DA jako spójną historię z dowodami.
### Zanotuj
- Raport AD.

## Sob: AD playbook — finał
cel: Masz ostateczny, zwięzły playbook AD na egzamin.
### Blok 1
1. Maszyna AD, test playbooka „w boju”.
### Blok 2
1. Dopracuj playbook: usuń zbędne, zostaw to, co działa.
### Blok 3
1. Fiszki z komend AD do powtórek.
### Blok 4
1. Postęp. Przeczytaj cele tygodnia 60.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Zwięzły, sprawdzony playbook AD to Twój najważniejszy dokument na egzamin.
### Zanotuj
- Finalny AD playbook.

# Tydzień 60: Powtórki: AD, pivoting i web (2)
cel: Powtarzasz pivoting i web oraz pełne łańcuchy wielohostowe.
pojęcia: pivoting na czas, web privesc, łańcuchy web→system→AD, integracja, raport wielohostowy, ograniczony ruch wychodzący i antywirus (wymagania PNPT)
film: Pivoting review | https://www.youtube.com/results?search_query=pivoting+review+oscp+prep
projekt: Sieć z pivotingiem + maszyna web→AD + raporty

## Pon: Pivoting na czas
cel: Stawiasz tunele szybko i pewnie.
### Blok 1
1. Sieć z pivotingiem (Wreath/HTB) na czas. ligolo/chisel/SSH.
### Blok 2
1. Writeup z diagramem.
### Źródła
- lab: TryHackMe — Wreath | https://tryhackme.com/room/wreath
- narzędzie: ligolo-ng | https://github.com/nicocha30/ligolo-ng
- docs: HackTricks — tunneling | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
### Zapamiętaj
- Pivoting musi być szybki — na egzaminie to często warunek dotarcia do kolejnych celów.
### Zanotuj
- Czas i diagram pivotingu.

## Wt: Web jako wejście
cel: Powtarzasz web pod kątem footholdu na maszynach.
### Blok 1
1. Maszyna, gdzie web daje pierwszy dostęp (upload/SQLi/LFI→RCE). Szybka enumeracja web.
### Blok 2
1. Dostęp + privesc + writeup.
### Źródła
- docs: PortSwigger | https://portswigger.net/web-security
- docs: HackTricks — web | https://hacktricks.wiki/en/pentesting-web/web-vulnerabilities-methodology.html
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Web na egzaminie to głównie droga do footholdu — szybkie rozpoznanie i typowe wektory.
### Zanotuj
- Writeup web→foothold.

## Śr: Łańcuch web → system → AD
cel: Przechodzisz pełny, realistyczny łańcuch.
### Blok 1
1. Maszyna/sieć web→foothold→privesc→AD. Pełne przejście.
2. Dodaj element z wymagań PNPT: ruch wychodzący tylko przez wybrane porty (np. powłoka zwrotna na 443 lub 80) i włączony Defender. Sprawdź w swoim laboratorium, które techniki nadal działają, i zanotuj obejścia.
### Blok 2
1. Writeup z diagramem.
### Źródła
- lab: HTB | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Pełne łańcuchy to serce egzaminu — ćwicz je do płynności.
### Zanotuj
- Writeup łańcucha.

## Czw: Raport wielohostowy
cel: Piszesz raport z kilku celów jako spójną całość.
### Blok 1
1. Raport z maszyny/sieci ze środy: wiele hostów, ścieżka, dowody per host.
### Blok 2
1. Dopracuj sekcję „ścieżka ataku” z diagramem.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- narzędzie: draw.io | https://app.diagrams.net
### Zapamiętaj
- Raport wielohostowy wymaga jasnego diagramu i spójnej narracji ataku.
### Zanotuj
- Raport wielohostowy.
### Pytania
- otwarte: Po co w raporcie z wielu hostów diagram ścieżki?
  - odpowiedź: Czytelnik widzi od razu, jak jeden błąd prowadził do następnego. Bez diagramu dostaje listę osobnych usterek i nie rozumie, które przerwanie łańcucha da najwięcej.
  - po: Blok 2

## Sob: Pełna symulacja mini
cel: Robisz skróconą symulację egzaminu.
### Blok 1
1. 2 cele na czas, jak na egzaminie.
### Blok 2
1. Raport.
### Blok 3
1. Analiza.
### Blok 4
1. Postęp. Przeczytaj cele tygodnia 61.
### Źródła
- lab: HTB / TryHackMe | https://app.hackthebox.com
- narzędzie: SysReptor | https://docs.sysreptor.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Każda mini-symulacja zmniejsza stres prawdziwego egzaminu.
### Zanotuj
- Wynik mini-symulacji.

# Tydzień 61: Powtórki: AD, pivoting i web (3) — ostatni szlif
cel: Domykasz wszystkie słabe punkty i jesteś gotów na egzamin.
pojęcia: ostateczna mapa gotowości, pakiet startowy, logistyka egzaminu, odpoczynek, plan dnia egzaminu
film: Dzień przed egzaminem | https://www.youtube.com/results?search_query=day+before+oscp+exam+tips
projekt: Gotowy pakiet startowy + plan dni egzaminu + wybrany termin startu

## Pon: Ostateczna mapa gotowości
cel: Masz pewność, co umiesz, i plan na ostatnie luki.
### Blok 1
1. Zrób ostateczną mapę ✅/🟡/❌. Zostały tylko 🟡? Zaplanuj krótkie powtórki.
### Blok 2
1. Maszyna celująca w ostatni słaby punkt.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Na tym etapie celem jest pewność i tempo, nie nowe techniki.
### Zanotuj
- Ostateczna mapa gotowości.

## Wt: Pakiet startowy egzaminu
cel: Masz wszystko w jednym miejscu, gotowe na dzień egzaminu.
### Blok 1
1. Zbierz: skrypty (recon, enum), checklisty, flowcharty, playbooki, szablon raportu, bibliotekę znalezisk.
2. Sprawdź, że wszystko działa na świeżym snapshocie Kali.
### Blok 2
1. Zrób snapshot „egzamin” Kali z gotowym środowiskiem.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- narzędzie: SysReptor | https://docs.sysreptor.com
- narzędzie: ligolo-ng/chisel/impacket/NetExec | https://www.netexec.wiki
### Zapamiętaj
- Pakiet startowy + snapshot Kali = zero straconego czasu na konfigurację w dniu egzaminu.
### Zanotuj
- Zawartość pakietu startowego.
### Pytania
- zamknięte: Kiedy sprawdzasz, czy pakiet startowy działa?
  - Kilka dni wcześniej, na czystym snapshocie *
  - W pierwszej godzinie egzaminu, gdy masz jeszcze siłę
  - Wieczorem przed startem, na używanej na co dzień maszynie
  - Dopiero wtedy, gdy jakieś narzędzie zawiedzie
  - wyjaśnienie: Czysty snapshot pokaże brakujące pakiety, a kilka dni zapasu pozwoli je spokojnie doinstalować.
  - po: Blok 1

## Śr: Plan dnia egzaminu
cel: Masz rozpisany plan godzinowy i zasady na egzamin.
### Blok 1
1. Rozpisz plan 7 dni (5 dni testu + 2 dni raportu): kolejność etapów (OSINT → dostęp z zewnątrz → sieć wewnętrzna → AD → kontroler domeny), limity czasu na etap, kiedy przerwy i sen, kiedy zacząć raport.
2. Zasady: rób zrzuty od razu, notuj komendy, nie zostawiaj raportu na koniec.
### Blok 2
1. Lista „gdy utknę”: enumeruj więcej, sprawdź czas/DNS (AD), zmień cel.
### Źródła
- film: Plan dnia egzaminu | https://www.youtube.com/results?search_query=oscp+exam+day+plan
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Plan godzinowy + zasady „gdy utknę” to Twój autopilot pod presją.
### Zanotuj
- Plan dnia egzaminu.
### Pytania
- otwarte: Co jest na Twojej liście „gdy utknę”?
  - odpowiedź: Przerwa, powrót do enumeracji, sprawdzenie czasu i DNS (przy domenie), a potem zmiana celu. Lista powstaje przed egzaminem, bo w stresie trudno ją wymyślić.
  - po: Blok 2

## Czw: Ostatnia maszyna na czas
cel: Ostatni trening przed egzaminem.
### Blok 1
1. Maszyna/sieć na czas z raportem, dokładnie wg planu dnia.
### Blok 2
1. Krótka analiza — i koniec intensywnych powtórek.
### Źródła
- lab: HTB / TryHackMe | https://app.hackthebox.com
- narzędzie: SysReptor | https://docs.sysreptor.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Dzień–dwa przed egzaminem odpuść intensywność — mózg potrzebuje regeneracji.
### Zanotuj
- Wynik ostatniego treningu.

## Sob: Termin startu i odpoczynek
cel: Masz ustalony termin startu egzaminu i plan regeneracji.
### Blok 1
1. Ustal start egzaminu PNPT na poniedziałek tygodnia 62 (voucher kupiłeś w tygodniu 53 — sprawdź, że jest ważny). Zablokuj w kalendarzu 7 dni: 5 na test i 2 na raport.
### Blok 2
1. Zaplanuj odpoczynek przed egzaminem: sen, przerwa od ekranu, lekka powtórka fiszek.
### Blok 3
1. Przygotuj logistykę: stabilny internet, ciche miejsce, woda, przekąski.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 62.
### Źródła
- strona: PNPT — certyfikat | https://certifications.tcm-sec.com/pnpt/
- film: Dzień przed egzaminem | https://www.youtube.com/results?search_query=day+before+exam+tips+hacking
- narzędzie: Anki | https://apps.ankiweb.net
### Zapamiętaj
- Wyspany umysł rozwiązuje maszyny lepiej niż kolejne nocne powtórki.
### Zanotuj
- Termin egzaminu i plan odpoczynku.

# Tydzień 62: Egzamin PNPT i raport
cel: Podchodzisz do egzaminu PNPT (5 dni testu) i piszesz raport (2 dni).
pojęcia: egzamin, zarządzanie czasem i stresem w 7-dniowym egzaminie, OSINT na starcie, dowody na żywo, przejęcie kontrolera domeny, raport egzaminacyjny, oddanie w terminie
film: PNPT exam experience | https://www.youtube.com/results?search_query=pnpt+exam+experience+review
projekt: Zdany egzamin PNPT + oddany raport

## Pon: Ostatni przegląd, rozgrzewka i start
cel: Lekko się rozgrzewasz i spokojnie zaczynasz egzamin (dzień 1: zapoznanie i OSINT).
### Blok 1
1. Lekka maszyna na rozgrzewkę (bez stresu). Przejrzyj pakiet startowy i plan dnia.
2. Start egzaminu w panelu TCM (o godzinie, którą wybrałeś). Przeczytaj dokładnie instrukcję i zakres — zapisz je w notatkach.
### Blok 2
1. OSINT celu zgodnie z instrukcją egzaminu, dowody na żywo. Fiszki, sprawdzenie środowiska, wczesny sen.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: Anki | https://apps.ankiweb.net
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Dzień 1: rozgrzewka, uważne czytanie zakresu i OSINT — nie maraton.
- Masz 5 pełnych dni: śpij normalnie, nikt nie wygrywa PNPT bez snu.
### Zanotuj
- Checklista „gotowy do egzaminu”.

## Wt: Egzamin — dni 2–3: dostęp z zewnątrz i wejście do sieci
cel: Zamieniasz informacje z OSINT w pierwszy dostęp i zaczynasz enumerację sieci wewnętrznej.
### Blok 1
1. Wykorzystaj wyniki OSINT (e-maile, nazwy użytkowników, wycieki) zgodnie z checklistą zewnętrznego pentestu. Dowody na żywo.
### Blok 2
1. Kontynuuj; pilnuj czasu i notatek. Po zdobyciu dostępu: enumeracja sieci, privesc, przygotowanie pivotingu.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: SysReptor | https://docs.sysreptor.com
- kurs: Twój pakiet startowy i notatki z kursów TCM | https://tcm-sec.com/academy/
### Zapamiętaj
- Trzymaj się planu dnia i zasady „zrzut od razu” — dowody są warunkiem zaliczenia.
- Utknąłeś? Wróć do OSINT i enumeracji — zwykle brakuje informacji, a nie techniki.
### Zanotuj
- Notatki na żywo z egzaminu.

## Śr: Egzamin — dni 4–5: Active Directory i kontroler domeny
cel: Przechodzisz przez AD do kontrolera domeny i zaczynasz raport.
### Blok 1
1. Ruch boczny i pionowy w AD, omijanie antywirusa i ograniczeń ruchu wychodzącego, przejęcie kontrolera domeny. Dowody każdego kroku.
### Blok 2
1. Po przejęciu kontrolera domeny (albo pod koniec dnia 5): sprawdź, że masz komplet dowodów, i zacznij raport w SysReptor; sprawdź, że każde znalezisko ma kroki i dowód.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: PTES | http://www.pentest-standard.org
- strona: PNPT — wymagania raportu | https://certifications.tcm-sec.com/pnpt/
### Zapamiętaj
- Raport jest częścią egzaminu — oddajesz go w wyznaczonym terminie (2 dni po teście), kompletny.
- Dostęp do środowiska kończy się z dniem 5 — dowody zbierasz wcześniej, nie podczas pisania raportu.
### Zanotuj
- Status raportu egzaminacyjnego.
### Pytania
- zamknięte: Kiedy zbierasz dowody na egzaminie PNPT?
  - W trakcie testu, od razu po każdym kroku *
  - W pierwszym dniu przeznaczonym na raport
  - Po przejęciu ostatniego hosta, wszystkie naraz
  - Tylko wtedy, gdy krok wydaje się ważny
  - wyjaśnienie: Dostęp do środowiska kończy się razem z 5. dniem. Podczas pisania raportu niczego już nie odtworzysz.

## Czw: Raport (2 dni) i oddanie
cel: Kończysz raport, oddajesz go i domykasz formalności.
### Blok 1
1. Sprawdź raport jak reviewer: czytelność, dowody, rekomendacje, streszczenie zarządcze, informacja o użyciu AI (jeśli było). Oddaj zgodnie z zasadami przed upływem 2 dni.
### Blok 2
1. Zarchiwizuj materiały egzaminacyjne (dla siebie, bez naruszania zasad poufności egzaminu). Zacznij przygotowywać 15-minutowe omówienie raportu.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
### Zapamiętaj
- Dobrze oddany raport to połowa sukcesu PNPT — druga połowa to jego omówienie.
### Zanotuj
- Potwierdzenie oddania raportu.
### Pytania
- otwarte: Co sprawdzasz w raporcie przed oddaniem?
  - odpowiedź: Czy obca osoba go zrozumie, czy każde znalezisko ma dowód i wykonalną rekomendację, czy jest streszczenie zarządcze i informacja o użyciu AI, jeśli go używałem.
  - po: Blok 1

## Sob: Dekompresja i refleksja
cel: Odpoczywasz i spisujesz wnioski z egzaminu.
### Blok 1
1. Odpocznij — zasłużyłeś. Lekka maszyna dla przyjemności albo wolne.
### Blok 2
1. Spisz, co poszło dobrze i co poprawić (niezależnie od wyniku).
### Blok 3
1. Czekasz na ocenę raportu i termin omówienia (debrief). Jeśli wynik znany i zdany — świętuj i aktualizuj CV/LinkedIn. Jeśli nie — zaplanuj poprawkę (masz pełne materiały i darmową próbę).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 63.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- strona: justjoin.it | https://justjoin.it
- film: Po egzaminie — co dalej | https://www.youtube.com/results?search_query=passed+pentest+certification+what+next
### Zapamiętaj
- Niezależnie od wyniku masz ogromne, udokumentowane umiejętności — egzamin to formalność na ich potwierdzenie.
### Zanotuj
- Refleksja po egzaminie.

# Tydzień 63: Egzamin PNPT i raport (2) — omówienie, bufor i poprawka
cel: Omawiasz raport z oceniającymi i masz bufor na poprawkę (retake) albo na pogłębienie, zależnie od wyniku.
pojęcia: omówienie raportu (debrief), retake, analiza porażki/sukcesu, pogłębianie słabych obszarów, dokumentacja certyfikatu
film: Retake strategy | https://www.youtube.com/results?search_query=exam+retake+strategy+hacking
projekt: Potwierdzony certyfikat albo plan poprawki + dokumentacja

## Pon: Omówienie raportu i analiza wyniku
cel: Omawiasz raport i rozumiesz, co zdecydowało o wyniku.
### Blok 1
1. Omówienie raportu (15 minut na żywo przed oceniającymi, termin ustala TCM): przedstaw ścieżkę ataku, najważniejsze znaleziska i rekomendacje; na pytania odpowiadaj spokojnie i konkretnie. Przed spotkaniem przećwicz je na głos z zegarem.
2. Jeśli zdane: przejrzyj, co było łatwe/trudne. Jeśli nie: dokładnie przeanalizuj, gdzie zabrakło (cele? raport? czas?).
### Blok 2
1. Zaplanuj działania: retake (masz darmową próbę) albo przejście do etapu 5.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- film: Retake strategy | https://www.youtube.com/results?search_query=oscp+retake+tips
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Darmowa poprawka PNPT (jedna w cenie vouchera) oznacza, że porażka to tylko opóźnienie — analiza wskazuje, co poprawić.
- Omówienie raportu to rozmowa jak z klientem: mów o ryzyku i naprawie, nie tylko o technice.
### Zanotuj
- Analiza wyniku i plan.
### Pytania
- zamknięte: Od czego zaczynasz 15-minutowe omówienie raportu?
  - Od ryzyka dla firmy i skrótu ścieżki ataku *
  - Od listy użytych narzędzi i ich wersji
  - Od opisu prób, które się nie udały
  - Od odczytania raportu strona po stronie
  - wyjaśnienie: Klient chce wiedzieć, co mu grozi i co naprawić najpierw. Szczegóły techniczne podajesz, gdy zapyta.
  - po: Blok 1

## Wt: Pogłębienie/poprawka obszaru 1
cel: Pracujesz nad tym, co zdecydowało (lub pogłębiasz, jeśli zdane).
### Blok 1
1. Maszyny/laby w słabym obszarze albo trudniejsze maszyny dla rozwoju.
### Blok 2
1. Writeup.
### Źródła
- lab: HTB | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Ten tydzień jest buforem — wykorzystaj go na realną poprawę, nie na odhaczenie.
### Zanotuj
- Postęp w obszarze.

## Śr: Pogłębienie/poprawka obszaru 2
cel: Druga porcja pracy nad słabymi punktami.
### Blok 1
1. Kolejny obszar — maszyny/laby.
### Blok 2
1. Writeup.
### Źródła
- lab: HTB / VulnHub | https://app.hackthebox.com
- docs: HackTricks | https://book.hacktricks.wiki
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Każda maszyna w buforze to inwestycja w etap 6 (praca), niezależnie od certyfikatu.
### Zanotuj
- Postęp w obszarze 2.

## Czw: Retake albo projekt
cel: Podchodzisz do retake lub zaczynasz dokumentować sukces.
### Blok 1
1. Jeśli retake: podejdź wg planu dnia. Jeśli zdane: zacznij pisać studium przypadku/portfolio z egzaminu (bez poufnych treści).
### Blok 2
1. Raport/dokumentacja.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: disclose.io | https://disclose.io
### Zapamiętaj
- Nie publikuj poufnych treści egzaminu — pisz o procesie i wnioskach, nie o celach.
### Zanotuj
- Status retake/dokumentacji.
### Pytania
- zamknięte: Piszesz na blogu o zdanym egzaminie. Co możesz opisać?
  - Swój plan nauki i wnioski *
  - Adresy i nazwy hostów z egzaminu
  - Kolejność celów, bez podawania haseł
  - Zrzuty ekranu z zamazaną flagą egzaminu
  - wyjaśnienie: Treść egzaminu jest poufna, także we fragmentach. Złamanie zasad może kosztować certyfikat.

## Sob: Domknięcie formalności
cel: Masz uporządkowane materiały i jasny status certyfikatu.
### Blok 1
1. Uporządkuj wszystkie materiały z etapu 4.
### Blok 2
1. Zaktualizuj CV/LinkedIn (certyfikat w toku/zdany).
### Blok 3
1. Wpis blogowy o przygotowaniach (bez spoilerów egzaminu).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 64.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Certyfikat to punkt w CV — Twoje umiejętności i portfolio znaczą więcej.
### Zanotuj
- Status certyfikatu i aktualizacja CV.

# Tydzień 64: Egzamin PNPT i raport (3) — domknięcie etapu 4
cel: Zamykasz etap certyfikatu i przygotowujesz się do LLM pentestingu.
pojęcia: bilans etapu 4, bilans kosztów i dostęp do kursów, portfolio z certyfikatem, przygotowanie do etapu 5 (LLM)
film: Co dalej po juniorze | https://www.youtube.com/results?search_query=what+to+learn+after+junior+pentester
projekt: Zamknięcie etapu 4 + przygotowanie środowiska do LLM pentestingu

## Pon: Bilans etapu 4
cel: Podsumowujesz drogę do certyfikatu.
### Blok 1
1. Przejrzyj etap 4: kursy, powtórki, egzamin, raport, omówienie. Co było najtrudniejsze?
2. Zbierz najlepsze materiały (szablon raportu, playbooki) do „portfolio zawodowego”.
### Blok 2
1. Zaktualizuj mapę umiejętności o certyfikat.
### Źródła
- strona: PNPT | https://certifications.tcm-sec.com/pnpt/
- narzędzie: SysReptor | https://docs.sysreptor.com
- strona: justjoin.it | https://justjoin.it
### Zapamiętaj
- Masz formalne potwierdzenie umiejętności + portfolio — mocny punkt wyjścia do pracy.
### Zanotuj
- Bilans etapu 4.

## Wt: Koszty i dostęp do kursów
cel: Kontrolujesz koszty — od teraz wszystko jest darmowe.
### Blok 1
1. TryHackMe Premium anulowałeś w tygodniu 52 (etapy 4–6 nie wymagają abonamentu). Sprawdź w ustawieniach konta, że nie odnowi się automatycznie.
2. Dostęp do kursów TCM trwa 12 miesięcy od zakupu vouchera (tydzień 53). Zapisz datę końca i upewnij się, że Twoje notatki z kursów są w vaultcie.
3. Zapisz, co przechodzisz dalej na darmowych źródłach.
### Blok 2
1. Podsumuj łączny koszt planu (abonament tygodnie 25–52 + voucher PNPT) — i że dalej jest za darmo.
### Źródła
- strona: TryHackMe — plany | https://tryhackme.com/pricing
- strona: PNPT — voucher | https://certifications.tcm-sec.com/pnpt/
- strona: PortSwigger (darmowe) | https://portswigger.net/web-security
- strona: HTB — darmowe | https://app.hackthebox.com
### Zapamiętaj
- Jedyny abonament skończył się w tygodniu 52, a voucher PNPT był jednorazowy — etapy LLM i praca są w pełni darmowe.
### Zanotuj
- Potwierdzenie anulowania i bilans kosztów.

## Śr: Przygotowanie środowiska do LLM pentestingu
cel: Masz gotowe narzędzia do etapu 5.
### Blok 1
1. Zainstaluj [Ollama](https://ollama.com) i pobierz mały lokalny model (np. do testów). Sprawdź, że działa offline.
2. Przygotuj Pythona (venv) i konto na darmowych platformach LLM-security (Gandalf, Crucible).
### Blok 2
1. Przejrzyj [OWASP GenAI/LLM Top 10](https://genai.owasp.org) — mapa etapu 5.
### Źródła
- narzędzie: Ollama | https://ollama.com
- docs: OWASP GenAI / LLM Top 10 | https://genai.owasp.org
- lab: PortSwigger — Web LLM attacks | https://portswigger.net/web-security/llm-attacks
### Zapamiętaj
- Lokalny model (Ollama) pozwala testować ataki na LLM bez kosztów i limitów.
- Etap 5 bazuje na wiedzy web (prompt injection to w dużej mierze „injection” w nowym kontekście).
### Zanotuj
- Gotowe środowisko LLM + mapa OWASP LLM Top 10.

## Czw: Maszyna dla formy + plan etapu 5
cel: Utrzymujesz formę i planujesz LLM pentesting.
### Blok 1
1. Jedna maszyna dla przyjemności/formy (nie trać nawyku).
### Blok 2
1. Przejrzyj cele tygodni 65–76 i dopasuj źródła.
### Źródła
- lab: HTB | https://app.hackthebox.com
- lab: PortSwigger — Web LLM attacks | https://portswigger.net/web-security/llm-attacks
- strona: Gandalf (Lakera) | https://play.lakera.ai/gandalf
### Zapamiętaj
- Utrzymanie nawyku maszyn w tle etapu 5 chroni formę przed rozmowami o pracę.
### Zanotuj
- Plan etapu 5.

## Sob: Pokonanie bossa i start etapu 5
cel: Zamykasz etap 4 i wchodzisz w LLM pentesting.
### Blok 1
1. Otwórz Plan → Etap 4 → sprawdzian („Władca Egzaminu”). Odhacz uczciwie (kursy ukończone, egzamin zdany, raport z omówieniem).
### Blok 2
1. Pierwsze poziomy Gandalfa (przedsmak etapu 5).
### Blok 3
1. Wpis blogowy: „Zdałem PNPT — jak się przygotowałem” (bez treści egzaminu).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 65.
### Źródła
- strona: Gandalf (Lakera) | https://play.lakera.ai/gandalf
- lab: PortSwigger — Web LLM attacks | https://portswigger.net/web-security/llm-attacks
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Masz certyfikat, portfolio i pełne umiejętności pentestera — etap 5 dodaje do tego gorący, wyróżniający temat LLM.
### Zanotuj
- Podsumowanie etapu 4 i start LLM.
