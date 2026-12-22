# Tydzień 29: Eskalacja uprawnień (5) — pivoting i tunelowanie
pojęcia: pivoting, port forwarding, dynamic proxy (SOCKS), proxychains, chisel, ligolo-ng, sieci wewnętrzne, dwuetapowy dostęp
film: Pivoting i tunelowanie wytłumaczone | https://www.youtube.com/results?search_query=pivoting+tunneling+ligolo+chisel+tutorial
projekt: Notatka „Pivoting” z diagramami + writeup maszyny z dwoma sieciami

## Pon: Po co pivoting i tunel SSH
cel: Rozumiesz, po co pivotować, i stawiasz tunele SSH.
### Blok 1
1. Idea: przejęta maszyna widzi sieć, której Ty nie widzisz. Pivot = używasz jej jako mostu do kolejnych hostów.
2. Local forward `ssh -L 8080:127.0.0.1:80 user@pivot` — usługę lokalną pivota widzisz u siebie. Przećwicz.
### Blok 2
1. Dynamic (SOCKS) `ssh -D 1080 user@pivot` + proxychains: `proxychains nmap -sT 10.10.20.5`. Skonfiguruj `/etc/proxychains.conf`.
2. Zapisz, kiedy używasz local, remote, a kiedy dynamic forward.
### Źródła
- docs: HackTricks — Tunneling and Port Forwarding | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
- lab: TryHackMe — Wreath (darmowa sieć) | https://tryhackme.com/room/wreath
- narzędzie: proxychains-ng | https://github.com/rofl0r/proxychains-ng
### Zapamiętaj
- `-L` wystawia usługę pivota u Ciebie, `-D` robi proxy SOCKS do całej sieci za pivotem.
- proxychains przepuszcza dowolne narzędzie przez tunel SOCKS.
### Zanotuj
- Trzy typy forwardu SSH z przykładem i diagramem.

## Wt: chisel i ligolo-ng
cel: Tunelujesz, gdy nie ma SSH, używając chisel i ligolo-ng.
### Blok 1
1. chisel: serwer u Ciebie (`chisel server -p 8000 --reverse`), klient na pivocie (`chisel client TY:8000 R:socks`). Przećwicz na Wreath.
2. Zrozum „reverse”: to pivot łączy się do Ciebie (omija firewall wejściowy).
### Blok 2
1. ligolo-ng: nowocześniejsze, wygodniejsze (interfejs tun). Postaw tunel i przeskanuj sieć wewnętrzną.
2. Porównaj chisel vs ligolo: kiedy który.
### Źródła
- narzędzie: chisel | https://github.com/jpillora/chisel
- narzędzie: ligolo-ng | https://github.com/nicocha30/ligolo-ng
- film: ligolo-ng tutorial | https://www.youtube.com/results?search_query=ligolo-ng+tutorial
### Zapamiętaj
- chisel/ligolo zastępują SSH, gdy go nie ma; „reverse” omija firewalle wejściowe.
- ligolo-ng (tun) jest wygodniejsze do skanowania całej podsieci.
### Zanotuj
- Komendy chisel i ligolo dla reverse SOCKS.

## Śr: Pivoting w praktyce — Wreath
cel: Przechodzisz sieć z pivotingiem od początku do końca.
### Blok 1
1. Pokój [Wreath](https://tryhackme.com/room/wreath): przejmij pierwszy host, zbuduj pivot do sieci wewnętrznej.
2. Z pivota enumeruj kolejne hosty (proxychains + nmap/httpx).
### Blok 2
1. Przejmij drugi host przez usługę dostępną tylko wewnętrznie.
### Blok 3
1. Kontynuuj łańcuch do trzeciego hosta.
### Blok 4
1. Zapisz diagram całej sieci i ścieżki ataku. Writeup z naciskiem na pivoting.
### Źródła
- lab: TryHackMe — Wreath | https://tryhackme.com/room/wreath
- docs: HackTricks — Pivoting | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
- film: Wreath walkthrough (po próbie) | https://www.youtube.com/results?search_query=tryhackme+wreath+walkthrough
### Zapamiętaj
- Wreath to najlepszy darmowy trening pivotingu — wrócisz do niego przed egzaminem.
- Diagram sieci jest obowiązkową częścią writeupu i raportu.
### Zanotuj
- Diagram sieci Wreath i ścieżka ataku.

## Czw: Przenoszenie narzędzi i skanów przez pivot
cel: Sprawnie pracujesz w sieci za pivotem (transfer, skan, eksploatacja).
### Blok 1
1. Transfer plików przez pivot (SMB/HTTP przez tunel). Przećwicz przerzucenie WinPEAS na host wewnętrzny.
2. Skanowanie przez proxychains jest wolne — ogranicz porty i użyj `-sT`.
### Blok 2
1. Udostępnienie własnej usługi do sieci wewnętrznej (remote forward `-R`) na potrzeby reverse shella z hosta, który Cię nie widzi bezpośrednio.
2. Zapisz pułapki: MTU/tun, timeouty, DNS przez proxy.
### Źródła
- docs: HackTricks — Tunneling | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
- narzędzie: proxychains-ng | https://github.com/rofl0r/proxychains-ng
- lab: TryHackMe — Wreath | https://tryhackme.com/room/wreath
### Zapamiętaj
- Przez tunel SOCKS skanuj oszczędnie (mało portów, `-sT`) — inaczej jest wolno i zawodnie.
- Reverse shell z głębi sieci wymaga remote forwardu albo wieloetapowego tunelu.
### Zanotuj
- Pułapki pracy przez pivot i jak je obejść.

## Sob: Pełna sieć samodzielnie
cel: Przechodzisz wieloetapową maszynę/sieć łącząc web, privesc i pivoting.
### Blok 1
1. Wybierz maszynę/sieć z dwoma segmentami (Wreath powtórka albo aktywna HTB). Pełny łańcuch samodzielnie.
### Blok 2
1. Dokończ, notując trudne momenty.
### Blok 3
1. Writeup z diagramem i ścieżką ataku.
### Blok 4
1. Dopisz do checklisty sekcję „pivoting” i scal z resztą.
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- film: IppSec — pivoting | https://ippsec.rocks
- docs: HackTricks — Pivoting | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
### Zapamiętaj
- Łączenie web + privesc + pivoting to realny pentest — i serce egzaminu PNPT/OSCP-podobnych.
### Zanotuj
- Writeup wieloetapowy z diagramem.

# Tydzień 30: Eskalacja uprawnień (6) — pełne łańcuchy
pojęcia: łańcuch end-to-end, zarządzanie czasem na maszynie, notatki na żywo, dowody i zrzuty, typowe pułapki, metodyka egzaminacyjna
film: IppSec — metodyka na maszynach | https://www.youtube.com/results?search_query=ippsec+methodology+note+taking
projekt: 3 pełne writeupy + dopracowany szablon notatek na żywo

## Pon: Metodyka i notatki na żywo
cel: Masz powtarzalny proces i robisz notatki w trakcie, nie po.
### Blok 1
1. Spisz swoją metodykę w jeden dokument: rekonesans → enumeracja usług → dostęp → stabilizacja → enumeracja lokalna → eskalacja → łupy → sprzątanie → writeup.
2. Szablon notatek na żywo: sekcje per host, komendy z wynikami, znalezione poświadczenia, pytania otwarte.
### Blok 2
1. Przećwicz na maszynie: rób notatki RÓWNOLEGLE z pracą. Po maszynie writeup powinien być prawie gotowy.
### Źródła
- film: IppSec — note taking | https://ippsec.rocks
- narzędzie: Obsidian / CherryTree | https://obsidian.md
- docs: HackTricks — metodologia | https://book.hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-methodology.html
- kurs: Professor Messer — darmowy kurs Security+ SY0-801 (na piątkowe bloki) | https://www.professormesser.com/sy0-801-certification-course/
- docs: CompTIA Security+ SY0-801 — zakres egzaminu | https://www.comptia.org/en-us/certifications/security/v8/
### Zapamiętaj
- Notatki na żywo zamieniają writeup w formalność i ratują na egzaminie (dowody są gotowe).
- Jedna, powtarzalna metodyka = mniej chaosu i pominięć.
- To okolice kamienia milowego Security+ (tydz. 30). Jeśli go zdajesz: od ok. tygodnia 28 w piątkowych blokach „Film / luźna nauka” oglądaj Professor Messera i rób pytania próbne. Egzamin jest po angielsku i ma formę testu — liczy się objętość przerobionych pytań.
### Zanotuj
- Twoja metodyka i szablon notatek na żywo.
- Plan pod Security+ (jeśli podchodzisz): które domeny egzaminu umiesz z kursu, a które dorobić w piątki.

## Wt: Maszyna z pełnym łańcuchem (1)
cel: Przechodzisz maszynę średnią, trenując dyscyplinę metodyki.
### Blok 1
1. Maszyna średnia (HTB aktywna/VulnHub). Rekonesans + enumeracja każdej usługi, nic nie pomijaj.
### Blok 2
1. Dostęp początkowy. Stabilizacja. Enumeracja lokalna.
### Blok 3
1. Eskalacja do roota/SYSTEM.
### Blok 4
1. Writeup prawie gotowy z notatek na żywo. Zaznacz, gdzie straciłeś czas.
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- strona: VulnHub | https://www.vulnhub.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- „Enumeruj więcej” to odpowiedź na 80% utknięć — wracaj do usług, które pominąłeś.
### Zanotuj
- Writeup maszyny 1 i lista straconego czasu.

## Śr: Analiza własnych błędów
cel: Uczysz się szybciej, analizując, gdzie i czemu tracisz czas.
### Blok 1
1. Przejrzyj writeupy z ostatnich maszyn. Wypisz powtarzające się przyczyny utknięć (np. „nie sprawdziłem wszystkich portów”, „pominąłem vhost”).
2. Dla każdej dodaj regułę do metodyki, która jej zapobiega.
### Blok 2
1. Zbuduj „listę rzeczy, o których zapominam” i trzymaj ją przy sobie na maszynach.
### Źródła
- film: Typowe błędy na maszynach | https://www.youtube.com/results?search_query=common+mistakes+hackthebox+beginners
- docs: HackTricks — pentesting sieci (porty i usługi) | https://hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-network/index.html
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Twoje własne błędy to najlepszy materiał do nauki — zapisuj je i zamieniaj w reguły.
### Zanotuj
- Lista „o czym zapominam” + reguły do metodyki.

## Czw: Maszyna z pełnym łańcuchem (2)
cel: Utrwalasz metodykę na kolejnej maszynie, pilnując swoich reguł.
### Blok 1
1. Nowa maszyna średnia. Trzymaj przy sobie „listę rzeczy, o których zapominam”.
### Blok 2
1. Dostęp i enumeracja lokalna.
### Blok 3
1. Eskalacja.
### Blok 4
1. Writeup. Porównaj czas z maszyną 1 — szybciej?
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- strona: VulnHub | https://www.vulnhub.com
- docs: HackTricks — metodologia | https://book.hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-methodology.html
### Zapamiętaj
- Mierz czas maszyn — spadek czasu to twardy dowód postępu.
### Zanotuj
- Writeup maszyny 2 i porównanie czasu.

## Sob: Trzecia maszyna i podsumowanie privesc
cel: Zamykasz blok eskalacji i masz komplet materiałów.
### Blok 1
1. Trzecia maszyna samodzielnie, bez podpowiedzi tak długo, jak się da.
### Blok 2
1. Dokończ i zrób writeup.
### Blok 3
1. Scal wszystkie checklisty i metodykę w jeden „Privesc & methodology playbook”.
### Blok 4
1. Samoocena: gotowość do AD. Przeczytaj cele tygodnia 31.
### Źródła
- film: IppSec | https://ippsec.rocks
- docs: HackTricks — checklisty | https://book.hacktricks.wiki
- lab: HTB — Starting Point / aktywne | https://app.hackthebox.com
### Zapamiętaj
- Po tygodniach privesc masz playbook, który działa na większości maszyn — to fundament pod AD i egzamin.
### Zanotuj
- Kompletny playbook (do portfolio jako prywatna lub ocenzurowana wersja).

# Tydzień 31: Eskalacja uprawnień (7) — most do Active Directory
pojęcia: czym jest AD, domena, kontroler domeny, użytkownicy i komputery w domenie, logowanie domenowe, dlaczego AD to inny świat, przygotowanie środowiska
film: Active Directory — wprowadzenie dla pentesterów | https://www.youtube.com/results?search_query=active+directory+pentesting+introduction+tcm
projekt: Notatka „AD — mapa pojęć” + przygotowane laboratorium pod tydzień 32

## Pon: Czym jest Active Directory
cel: Rozumiesz, czym jest domena AD i dlaczego to osobny, wielki temat.
### Blok 1
1. Przeczytaj wstęp [TryHackMe — Active Directory Basics](https://tryhackme.com/room/winadbasics). Pojęcia: domena, las, OU, kontroler domeny (DC), konto domenowe.
2. Zapisz różnicę: dotąd atakowałeś pojedyncze hosty; w AD atakujesz RELACJE między setkami kont i maszyn.
### Blok 2
1. Dlaczego AD jest wszędzie: niemal każda firma używa go do zarządzania użytkownikami i komputerami. Stąd to rdzeń realnego pentestu wewnętrznego.
2. Mapa celów: użytkownik domenowy → lokalny admin → admin domeny (Domain Admin) → kontrola lasu.
### Źródła
- lab: TryHackMe — Active Directory Basics | https://tryhackme.com/room/winadbasics
- docs: HackTricks — Active Directory Methodology | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
- film: AD wprowadzenie | https://www.youtube.com/results?search_query=active+directory+explained+for+hackers
### Zapamiętaj
- AD zarządza kontami i komputerami całej firmy — przejęcie DC = przejęcie wszystkiego.
- W AD atakujesz relacje i konfigurację, nie pojedyncze podatności.
### Zanotuj
- Mapa pojęć AD: domena, las, OU, DC, konto domenowe, Domain Admin.

## Wt: Uwierzytelnianie w AD — Kerberos i NTLM
cel: Rozumiesz na wysokim poziomie, jak działa logowanie w domenie.
### Blok 1
1. Przeczytaj uproszczony opis Kerberos (TGT, TGS, bilety) i NTLM. Nie musisz jeszcze znać szczegółów — chwyć ideę „biletów”.
2. Zapisz: wiele ataków na AD to nadużycie tego, jak wydawane i weryfikowane są bilety.
### Blok 2
1. Pojęcia na później: Kerberoasting, AS-REP roasting, Pass-the-Hash, Pass-the-Ticket — na razie tylko nazwy i jednozdaniowe „co to”.
2. Zobacz w [The Hacker Recipes](https://www.thehacker.recipes), jak ułożony jest temat AD — to Twój atlas na kolejne tygodnie.
### Źródła
- strona: The Hacker Recipes — AD | https://www.thehacker.recipes/ad/movement/
- docs: HackTricks — Kerberos | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/kerberos-authentication.html
- film: Kerberos wytłumaczony prosto | https://www.youtube.com/results?search_query=kerberos+authentication+explained+simply
### Zapamiętaj
- Kerberos działa na biletach (TGT/TGS); większość ataków AD nadużywa ich wydawania/weryfikacji.
- NTLM (starsze) umożliwia Pass-the-Hash — hash wystarcza do uwierzytelnienia.
### Zanotuj
- Słownik ataków AD (nazwa + jedno zdanie) do rozwinięcia w kolejnych tygodniach.

## Śr: Narzędzia AD — przegląd
cel: Wiesz, jakich narzędzi użyjesz w AD i do czego służą.
### Blok 1
1. Przegląd: `enum4linux-ng`/`ldapsearch` (enumeracja), `BloodHound`+`SharpHound` (grafy ścieżek), `impacket` (secretsdump, psexec, GetUserSPNs), `netexec` (dawniej crackmapexec), `mimikatz`.
2. Dla każdego zapisz jedno zdanie „do czego”.
### Blok 2
1. Zainstaluj/odśwież w Kali: `pipx install impacket`? (lub `apt install python3-impacket`), `netexec`, `bloodhound` (albo community edition).
2. Uruchom „na sucho” pomoc każdego narzędzia, żeby oswoić składnię.
### Źródła
- narzędzie: impacket | https://github.com/fortra/impacket
- narzędzie: NetExec | https://github.com/Pennyw0rth/NetExec
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
### Zapamiętaj
- impacket + NetExec + BloodHound to trzon pracy z AD — poznasz je w kolejnych tygodniach.
- BloodHound rysuje graf „kto może przejąć kogo” — zmienia AD w czytelną mapę.
### Zanotuj
- Tabela narzędzi AD: nazwa → do czego.

## Czw: Przygotowanie środowiska pod laboratorium AD
cel: Masz plan i zasoby na zbudowanie własnego AD (tygodnie 39–45) oraz na maszyny AD.
### Blok 1
1. Sprawdź sprzęt: AD lab (GOAD-Light) potrzebuje kilkunastu GB RAM. Jeśli mało — plan B: pojedynczy DC + 1 stacja, albo maszyny AD na HTB/THM zamiast własnego labu.
2. Zapoznaj się z [GOAD](https://github.com/Orange-Cyberdefense/GOAD) i jego wariantem „light”.
### Blok 2
1. Pobierz obrazy ewaluacyjne Windows Server i Windows 10/11 (Microsoft Evaluation Center) — przydadzą się w tygodniu 39.
2. Zarezerwuj miejsce na dysku i zrób plan maszyn (DC, serwer, stacja).
### Źródła
- narzędzie: GOAD | https://github.com/Orange-Cyberdefense/GOAD
- docs: Microsoft Evaluation Center | https://www.microsoft.com/en-us/evalcenter/
- lab: TryHackMe — Attacking/Defending AD (pokoje) | https://tryhackme.com/module/hacking-active-directory
### Zapamiętaj
- Własny lab AD jest najlepszy do nauki, ale wymaga RAM — miej plan B (maszyny AD online).
- Obrazy ewaluacyjne Windows są darmowe i legalne do nauki.
### Zanotuj
- Plan laboratorium AD (maszyny, RAM, dysk) albo plan B.

## Sob: Pierwszy kontakt z maszyną AD
cel: Przechodzisz łatwą maszynę AD, żeby zobaczyć temat w praktyce.
### Blok 1
1. Łatwa maszyna/pokój AD (np. z modułu THM „Hacking Active Directory” albo łatwa aktywna HTB z AD).
2. Nie musisz wszystkiego rozumieć — obserwuj, jak wygląda enumeracja domeny.
### Blok 2
1. Użyj enum4linux/NetExec do wylistowania użytkowników i udziałów. Zbierz dane do BloodHound (jeśli masz konto domenowe).
### Blok 3
1. Prześledź jedną ścieżkę w BloodHound (jeśli dostępny) albo przeczytaj writeup, jak wyglądałby atak.
### Blok 4
1. Writeup/obserwacje. Rozwiń słownik ataków AD o to, co zobaczyłeś. Przeczytaj cele tygodnia 32.
### Źródła
- lab: TryHackMe — Hacking Active Directory | https://tryhackme.com/module/hacking-active-directory
- docs: HackTricks — AD Methodology | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
- film: IppSec — maszyny AD | https://ippsec.rocks
### Zapamiętaj
- Pierwsza maszyna AD służy do oswojenia — pełne zrozumienie przyjdzie w tygodniach 32–45.
- Enumeracja domeny (użytkownicy, udziały, grupy) to zawsze pierwszy krok w AD.
### Zanotuj
- Obserwacje z pierwszej maszyny AD i rozbudowany słownik ataków.
