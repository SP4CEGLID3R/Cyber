# Tydzień 32: Active Directory
pojęcia: enumeracja domeny, null session, ldapsearch, enum4linux-ng, NetExec, SharpHound, BloodHound, użytkownicy/grupy/komputery, SPN
film: BloodHound i enumeracja AD | https://www.youtube.com/results?search_query=bloodhound+active+directory+enumeration+tutorial
projekt: Notatka „Enumeracja AD” + zebrane dane z maszyny do BloodHound

## Pon: Enumeracja bez poświadczeń
cel: Zbierasz informacje o domenie, mając tylko dostęp sieciowy.
### Blok 1
1. Na maszynie AD: `nmap -p88,135,139,389,445,636,3268 -sV IP` — porty zdradzają DC (Kerberos 88, LDAP 389).
2. Null session / anonymous: `enum4linux-ng -A IP`, `ldapsearch -x -H ldap://IP -s base` (naming context), `nxc smb IP -u '' -p ''`.
### Blok 2
1. RID cycling i listowanie userów przez NetExec: `nxc smb IP -u guest -p '' --rid-brute`.
2. Zapisz, co udało się bez konta — każda informacja (nazwy userów, polityka haseł) to przewaga.
### Źródła
- narzędzie: enum4linux-ng | https://github.com/cddmp/enum4linux-ng
- narzędzie: NetExec | https://www.netexec.wiki
- docs: HackTricks — AD enumeration | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
### Zapamiętaj
- Porty 88 (Kerberos) i 389 (LDAP) zdradzają kontroler domeny.
- Nawet bez konta czasem wyciągniesz listę użytkowników i politykę haseł (null session, RID brute).
### Zanotuj
- Komendy enumeracji AD bez poświadczeń.

## Wt: Enumeracja z kontem domenowym
cel: Mając jedno konto domenowe, mapujesz całą domenę.
### Blok 1
1. Z poświadczeniami: `nxc smb IP -u user -p pass --users --groups --shares --pass-pol`.
2. LDAP: `ldapsearch` po użytkownikach, grupach, opisach (w polu `description` bywają hasła!).
### Blok 2
1. SPN (do Kerberoastingu): `GetUserSPNs.py domena/user:pass -dc-ip IP`.
2. Konta AS-REP (bez preauth): `GetNPUsers.py domena/ -usersfile users.txt -dc-ip IP`.
### Źródła
- narzędzie: impacket (GetUserSPNs, GetNPUsers) | https://github.com/fortra/impacket
- narzędzie: NetExec | https://www.netexec.wiki
- docs: The Hacker Recipes — AD enumeration | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Jedno konto domenowe wystarczy, by zmapować całą domenę (users, grupy, SPN).
- Pole `description` użytkownika to klasyczne miejsce na przypadkowo zapisane hasło.
### Zanotuj
- Komendy enumeracji z kontem + gdzie szukać haseł.

## Śr: BloodHound — graf ścieżek
cel: Zbierasz dane SharpHound i czytasz graf ścieżek do Domain Admin.
### Blok 1
1. Zbierz dane: `bloodhound-python -u user -p pass -d domena -ns IP -c all` (albo SharpHound na hoście Windows).
2. Wczytaj do BloodHound (Community Edition). Uruchom gotowe zapytania: „Find Shortest Paths to Domain Admins”.
### Blok 2
1. Naucz się czytać krawędzie: `MemberOf`, `AdminTo`, `HasSession`, `GenericAll`, `WriteDacl`. Każda to potencjalny ruch.
2. Oznacz „owned” konta, którymi już władasz — BloodHound policzy ścieżki od nich.
### Źródła
- narzędzie: BloodHound CE | https://github.com/SpecterOps/BloodHound
- narzędzie: bloodhound-python | https://github.com/dirkjanm/BloodHound.py
- docs: BloodHound — edges | https://bloodhound.specterops.io/resources/edges/overview
### Zapamiętaj
- BloodHound zamienia AD w graf „kto może przejąć kogo” — Twoja mapa ataku.
- Każda krawędź (GenericAll, WriteDacl, AdminTo) ma konkretną technikę nadużycia.
### Zanotuj
- Legenda krawędzi BloodHound, których użyjesz najczęściej.

## Czw: Interpretacja ścieżek i planowanie ataku
cel: Z grafu BloodHound układasz konkretny plan dojścia do DA.
### Blok 1
1. Dla znalezionej ścieżki rozpisz kroki: jakie konto, jaka technika na każdej krawędzi, jakie narzędzie.
2. Zidentyfikuj „szybkie wygrane”: Kerberoastowalne konta z uprawnieniami, AS-REP, GenericAll na grupie.
### Blok 2
1. Zanotuj, czego brakuje Ci do wykonania planu (hasło, hash, sesja) i jak to zdobyć.
### Źródła
- docs: The Hacker Recipes — AD | https://www.thehacker.recipes/ad/movement/
- docs: BloodHound — abuse info | https://bloodhound.specterops.io
- film: Czytanie ścieżek BloodHound | https://www.youtube.com/results?search_query=bloodhound+attack+path+analysis
### Zapamiętaj
- Dobra ścieżka w BloodHound to gotowy plan ataku — każda krawędź mówi, co zrobić.
- Zawsze zaczynaj od „szybkich wygranych” (Kerberoast, AS-REP, oczywiste ACL).
### Zanotuj
- Rozpisana ścieżka ataku z krawędziami i technikami.

## Sob: Pełna enumeracja maszyny AD
cel: Przechodzisz enumerację maszyny AD od zera do grafu i planu.
### Blok 1
1. Maszyna AD (THM/HTB). Enumeracja bez konta, potem zdobądź pierwsze konto (słabe hasło, AS-REP, wyciek w udziale).
### Blok 2
1. Z kontem: pełna enumeracja + zebranie danych do BloodHound.
### Blok 3
1. Graf → plan ataku. Wykonaj pierwszy krok (np. Kerberoast — rozwiniesz w tygodniu 33).
### Blok 4
1. Writeup enumeracji z grafem i planem. Zapisz, czego się nauczyłeś.
### Źródła
- lab: TryHackMe — Hacking Active Directory | https://tryhackme.com/module/hacking-active-directory
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- film: IppSec — maszyny AD | https://ippsec.rocks
### Zapamiętaj
- Enumeracja to 70% pracy w AD — im lepszy graf, tym prostszy atak.
### Zanotuj
- Writeup enumeracji AD z grafem.

# Tydzień 33: Active Directory (2) — ataki na Kerberos
pojęcia: Kerberoasting, AS-REP roasting, łamanie biletów TGS/AS-REP, hashcat tryby 13100/18200, polityka haseł, Pass-the-Hash (wstęp)
film: Kerberoasting i AS-REP roasting | https://www.youtube.com/results?search_query=kerberoasting+as-rep+roasting+explained
projekt: Notatka „Ataki na Kerberos” + writeup maszyny z Kerberoastingiem

## Pon: Kerberoasting
cel: Wyciągasz i łamiesz bilety kont usługowych (SPN).
### Blok 1
1. Teoria: dowolny użytkownik domenowy może poprosić o bilet TGS dla konta z SPN. Bilet jest szyfrowany hasłem tego konta → łamiesz offline.
2. Wyciągnij: `GetUserSPNs.py domena/user:pass -dc-ip IP -request`. Zapisz hashe.
### Blok 2
1. Łam: `hashcat -m 13100 spns.txt rockyou.txt`. Konta usługowe często mają słabe, stare hasła.
2. Zapisz obronę: długie losowe hasła kont usługowych (gMSA), monitoring żądań TGS.
### Źródła
- docs: The Hacker Recipes — Kerberoasting | https://www.thehacker.recipes/ad/movement/movement/kerberos/kerberoast
- narzędzie: impacket GetUserSPNs | https://github.com/fortra/impacket
- docs: HackTricks — Kerberoast | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/kerberoast.html
### Zapamiętaj
- Kerberoasting: każdy user może poprosić o TGS konta z SPN i łamać je offline.
- Obrona to długie, zarządzane hasła kont usługowych (gMSA) — nie da się ich złamać słownikiem.
### Zanotuj
- Procedura Kerberoastingu + tryb hashcat.

## Wt: AS-REP roasting
cel: Łamiesz konta bez wymaganej pre-autoryzacji Kerberos.
### Blok 1
1. Teoria: konto z „Do not require Kerberos preauthentication” pozwala pobrać AS-REP bez hasła → łamiesz offline.
2. Znajdź i wyciągnij: `GetNPUsers.py domena/ -usersfile users.txt -dc-ip IP -no-pass`.
### Blok 2
1. Łam: `hashcat -m 18200 asrep.txt rockyou.txt`.
2. Obrona: nie wyłączaj preauth; silne hasła.
### Źródła
- docs: The Hacker Recipes — AS-REP roasting | https://www.thehacker.recipes/ad/movement/movement/kerberos/asreproast
- narzędzie: impacket GetNPUsers | https://github.com/fortra/impacket
- docs: HackTricks — AS-REP | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/asreproast.html
### Zapamiętaj
- AS-REP roasting działa na kontach z wyłączonym preauth — pobierasz hash bez znajomości hasła.
- Tryby hashcat: 13100 (Kerberoast/TGS), 18200 (AS-REP).
### Zanotuj
- Procedura AS-REP + różnica względem Kerberoastingu.

## Śr: Automatyzacja i higiena haseł
cel: Automatyzujesz roasting i rozumiesz, czemu słabe hasła kont usługowych są zabójcze.
### Blok 1
1. NetExec robi oba roasty jednym poleceniem (`--kerberoasting`, `--asreproast`). Przećwicz.
2. Zbuduj mały pipeline: enumeracja userów → GetNPUsers → GetUserSPNs → hashcat → lista złamanych.
### Blok 2
1. Eksperyment obronny: nadaj kontu usługowemu długie losowe hasło i spróbuj złamać — nie pęka. Zapisz wniosek do raportu.
### Źródła
- narzędzie: NetExec — roasting | https://www.netexec.wiki
- narzędzie: hashcat | https://hashcat.net/wiki/
- docs: Microsoft — gMSA | https://learn.microsoft.com/en-us/windows-server/security/group-managed-service-accounts/group-managed-service-accounts-overview
### Zapamiętaj
- Roasting + słabe hasło konta usługowego = najczęstsza droga do pierwszej eskalacji w AD.
- gMSA (zarządzane hasła) praktycznie eliminują Kerberoasting.
### Zanotuj
- Pipeline roastingu i wniosek obronny.

## Czw: Od złamanego hasła do ruchu
cel: Wykorzystujesz zdobyte hasło/hash do dostępu i dalszej enumeracji.
### Blok 1
1. Sprawdź, gdzie konto ma dostęp: `nxc smb HOSTY -u user -p pass` (gdzie „Pwn3d!” = lokalny admin).
2. Zbierz nowe dane do BloodHound z perspektywy nowego konta.
### Blok 2
1. Pass-the-Hash (wstęp): gdy masz hash NTLM zamiast hasła, uwierzytelniasz się nim: `nxc smb HOST -u user -H HASH`.
2. Zaplanuj kolejny krok ścieżki do DA.
### Źródła
- docs: The Hacker Recipes — Pass the Hash | https://www.thehacker.recipes/ad/movement/movement/ntlm/pth
- narzędzie: NetExec | https://www.netexec.wiki
- docs: HackTricks — Lateral movement | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
### Zapamiętaj
- Po zdobyciu konta sprawdź w NetExec, gdzie jest lokalnym adminem — to kolejne przyczółki.
- Pass-the-Hash: w NTLM hash działa jak hasło.
### Zanotuj
- Jak sprawdzić zasięg konta i wykonać PtH.

## Sob: Maszyna z atakiem na Kerberos
cel: Przechodzisz maszynę AD, w której roasting jest kluczem.
### Blok 1
1. Maszyna/pokój AD z Kerberoastingiem lub AS-REP. Enumeracja do znalezienia podatnych kont.
### Blok 2
1. Roast → łamanie → dostęp.
### Blok 3
1. Ruch dalej (BloodHound) w stronę wyższych uprawnień.
### Blok 4
1. Writeup. Rozwiń notatkę „Ataki na Kerberos”.
### Źródła
- lab: TryHackMe — Attacking Kerberos | https://tryhackme.com/room/attackingkerberos
- docs: The Hacker Recipes — Kerberos | https://www.thehacker.recipes/ad/movement/movement/kerberos
- film: IppSec — Kerberoast | https://ippsec.rocks
### Zapamiętaj
- Roasting to najczęstszy „pierwszy ruch” w AD — opanuj go do automatyzmu.
### Zanotuj
- Writeup maszyny z Kerberos + notatka ataków.

# Tydzień 34: Active Directory (3) — ruch boczny i poświadczenia
pojęcia: lateral movement, psexec/wmiexec/smbexec, Pass-the-Hash, Pass-the-Ticket, dumpowanie poświadczeń, LSASS, mimikatz, SAM/LSA, runas
film: Lateral movement w AD | https://www.youtube.com/results?search_query=active+directory+lateral+movement+impacket
projekt: Notatka „Ruch boczny i poświadczenia” + writeup z przejściem między hostami

## Pon: Zdalne wykonanie w domenie
cel: Uruchamiasz kod na zdalnych hostach, mając poświadczenia/hash.
### Blok 1
1. impacket: `psexec.py`, `wmiexec.py`, `smbexec.py` — różnią się głośnością i śladami. Przećwicz każdy na hoście, gdzie masz admina.
2. Zrozum, kiedy który: psexec (usługa, głośny), wmiexec (WMI, ciszej), smbexec.
### Blok 2
1. NetExec do wykonywania komend masowo: `nxc smb HOSTY -u user -p pass -x "whoami"`.
2. Evil-WinRM, gdy port 5985 otwarty: `evil-winrm -i HOST -u user -p pass`.
### Źródła
- narzędzie: impacket (psexec/wmiexec) | https://github.com/fortra/impacket
- narzędzie: Evil-WinRM | https://github.com/Hackplayers/evil-winrm
- docs: The Hacker Recipes — Lateral movement | https://www.thehacker.recipes/ad/movement/movement/
### Zapamiętaj
- psexec/wmiexec/smbexec dają zdalny kod przy uprawnieniach admina — różnią się śladami.
- Evil-WinRM to wygodna powłoka, gdy WinRM (5985) jest dostępny.
### Zanotuj
- Tabela metod zdalnego wykonania: narzędzie → wymagania → ślady.

## Wt: Dumpowanie poświadczeń
cel: Wyciągasz hashe i hasła z przejętych hostów.
### Blok 1
1. SAM/LSA (lokalne konta): `secretsdump.py -local -sam ... ` albo `nxc smb HOST -u admin -p pass --sam --lsa`.
2. LSASS (sesje w pamięci): koncepcyjnie mimikatz `sekurlsa::logonpasswords` — pokazuje hashe/hasła zalogowanych. Na labie przećwicz.
### Blok 2
1. Zebrane hashe od razu testuj na innych hostach (PtH) i dokładaj do BloodHound.
2. Zapisz obronę: Credential Guard, LSASS protection, ograniczenie lokalnych adminów.
### Źródła
- narzędzie: impacket secretsdump | https://github.com/fortra/impacket
- docs: The Hacker Recipes — Credential dumping | https://www.thehacker.recipes/ad/movement/movement/credentials/dumping/
- docs: HackTricks — mimikatz | https://book.hacktricks.wiki/en/windows-hardening/stealing-credentials/credentials-mimikatz.html
### Zapamiętaj
- Po przejęciu hosta zrzucasz poświadczenia i używasz ich na kolejnych (PtH) — tak rozlewa się dostęp.
- LSASS przechowuje poświadczenia zalogowanych — stąd wartość każdej przejętej stacji.
### Zanotuj
- Skąd zrzucasz poświadczenia i jak ich używać dalej.

## Śr: Pass-the-Hash i Pass-the-Ticket
cel: Uwierzytelniasz się hashem i biletem bez znajomości hasła.
### Blok 1
1. PtH: `nxc smb HOST -u user -H NTHASH`, `psexec.py -hashes :NTHASH user@HOST`.
2. PtT: wyeksportuj bilet (`.kirbi`/`.ccache`), ustaw `KRB5CCNAME`, użyj z impacketem (`-k -no-pass`).
### Blok 2
1. Overpass-the-Hash (pass-the-key): z hasha NTLM uzyskaj TGT. Przećwicz na labie.
2. Zapisz, dlaczego to działa: NTLM i Kerberos akceptują materiał kryptograficzny, nie tylko hasło jawne.
### Źródła
- docs: The Hacker Recipes — PtH/PtT | https://www.thehacker.recipes/ad/movement/movement/
- narzędzie: impacket | https://github.com/fortra/impacket
- docs: HackTricks — Pass the Ticket | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/pass-the-ticket.html
### Zapamiętaj
- Hash i bilet są „tak dobre jak hasło” — stąd nacisk na ochronę poświadczeń w pamięci.
- PtT wymaga poprawnego czasu (Kerberos jest czuły na zegar) — synchronizuj z DC.
### Zanotuj
- Komendy PtH i PtT z wymaganiami.

## Czw: Higiena operacyjna i wykrywalność
cel: Rozumiesz, co zostawia ślady, i myślisz jak obrońca.
### Blok 1
1. Które techniki są głośne (psexec, dump LSASS) i jakie zdarzenia (Event ID) generują.
2. Zapisz, co obrońca monitoruje: 4624/4625 (logon), 4768/4769 (Kerberos), 4648 (explicit creds).
### Blok 2
1. Dla swojego writeupu dodaj sekcję „jak to wykryć i czemu zapobiec” — to podnosi wartość raportu.
### Źródła
- docs: The Hacker Recipes — detection | https://www.thehacker.recipes
- docs: Microsoft — Audit events | https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/basic-security-audit-policiesbasic-security-audit-policies
- blog: ired.team — AD attacks | https://www.ired.team
### Zapamiętaj
- Każda technika ma ślad (Event ID); dobry pentester opisuje też wykrywanie i obronę.
- Myślenie „jak mnie złapią” jest cenne w raporcie i na rozmowie.
### Zanotuj
- Mapowanie technik → Event ID → obrona.

## Sob: Łańcuch ruchu bocznego
cel: Przechodzisz od jednego konta do kontroli kilku hostów.
### Blok 1
1. Maszyna/sieć AD. Od pierwszego konta: dump → PtH → kolejny host → dump → dalej.
### Blok 2
1. Aktualizuj BloodHound po każdym przejęciu (nowe sesje = nowe ścieżki).
### Blok 3
1. Dojdź jak najbliżej uprawnień administracyjnych w domenie.
### Blok 4
1. Writeup z łańcuchem ruchu. Rozwiń notatkę i diagram.
### Źródła
- lab: TryHackMe — Hacking AD / aktywna HTB | https://tryhackme.com/module/hacking-active-directory
- narzędzie: NetExec | https://www.netexec.wiki
- film: IppSec — lateral movement | https://ippsec.rocks
### Zapamiętaj
- AD przejmuje się kaskadą: host → poświadczenia → kolejny host, aż do DC.
- Po każdym przejęciu odśwież graf — pojawiają się nowe ścieżki.
### Zanotuj
- Writeup łańcucha + diagram rozlewania dostępu.

# Tydzień 35: Active Directory (4) — nadużycia ACL i delegacje
pojęcia: ACL/DACL, GenericAll, GenericWrite, WriteDacl, WriteOwner, AddMember, ForceChangePassword, delegacje (unconstrained/constrained/RBCD)
film: Nadużycia ACL w AD | https://www.youtube.com/results?search_query=active+directory+acl+abuse+bloodhound
projekt: Notatka „ACL i delegacje w AD” + writeup z eskalacją przez ACL

## Pon: Nadużycia ACL (część 1)
cel: Wykorzystujesz uprawnienia do obiektów AD (GenericAll, ForceChangePassword).
### Blok 1
1. BloodHound pokazuje krawędzie ACL. `GenericAll`/`GenericWrite` na użytkowniku → zresetuj mu hasło albo ustaw SPN (targeted Kerberoast).
2. `ForceChangePassword`: `net rpc password` albo `bloodyAD`/`pywhisker`. Przećwicz na labie.
### Blok 2
1. `AddMember` na grupie (np. uprzywilejowanej) → dodaj swoje konto. Natychmiastowa eskalacja.
2. Zapisz: ACL to „kto może co zrobić z obiektem” — błędne nadania to ciche drogi do DA.
### Źródła
- docs: The Hacker Recipes — ACL abuse | https://www.thehacker.recipes/ad/movement/movement/dacl/
- narzędzie: bloodyAD | https://github.com/CravateRouge/bloodyAD
- docs: BloodHound — edges | https://bloodhound.specterops.io/resources/edges/overview
### Zapamiętaj
- GenericAll/GenericWrite na koncie = reset hasła lub targeted Kerberoast.
- AddMember do uprzywilejowanej grupy to natychmiastowa eskalacja.
### Zanotuj
- Tabela krawędzi ACL → technika nadużycia → narzędzie.

## Wt: Nadużycia ACL (część 2)
cel: Wykorzystujesz WriteDacl, WriteOwner i łańcuchy ACL.
### Blok 1
1. `WriteOwner` → przejmij właściciela obiektu → nadaj sobie `WriteDacl` → nadaj `GenericAll`. Łańcuch ACL.
2. `WriteDacl` na domenie → nadaj sobie prawa DCSync (tydzień 36).
### Blok 2
1. Przećwicz pełny łańcuch ACL na labie, krok po kroku, notując każdą komendę.
### Źródła
- docs: The Hacker Recipes — DACL | https://www.thehacker.recipes/ad/movement/movement/dacl/
- narzędzie: Impacket dacledit / PowerView | https://github.com/fortra/impacket
- blog: ired.team — ACL | https://www.ired.team/offensive-security-experiments/active-directory-kerberos-abuse
### Zapamiętaj
- ACL łączą się w łańcuchy: WriteOwner → WriteDacl → GenericAll → pełna kontrola.
- WriteDacl na obiekcie domeny prowadzi do DCSync (przejęcie wszystkich hashy).
### Zanotuj
- Łańcuch ACL do DCSync z komendami.

## Śr: Delegacje Kerberos
cel: Rozumiesz i wykorzystujesz delegacje (unconstrained, constrained, RBCD).
### Blok 1
1. Unconstrained delegation: host z tą flagą przechowuje TGT każdego, kto się na niego uwierzytelni — zmuś DC (Printer Bug) i przejmij jego TGT.
2. Constrained delegation: konto może podszyć się pod użytkownika do konkretnej usługi (S4U). 
### Blok 2
1. RBCD (Resource-Based Constrained Delegation): mając `GenericWrite` na komputerze, ustaw delegację i uzyskaj dostęp jako dowolny użytkownik. Przećwicz na labie.
### Źródła
- docs: The Hacker Recipes — Delegations | https://www.thehacker.recipes/ad/movement/movement/kerberos/delegations/
- blog: ired.team — delegation | https://www.ired.team
- docs: HackTricks — Constrained/RBCD | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/constrained-delegation.html
### Zapamiętaj
- Delegacje pozwalają kontu „udawać” innych użytkowników — bardzo silny prymityw eskalacji.
- RBCD często łączy się z nadużyciem ACL (GenericWrite na komputerze).
### Zanotuj
- Trzy typy delegacji + warunek wykorzystania.

## Czw: Łączenie BloodHound → ACL/delegacja → eskalacja
cel: Budujesz pełną ścieżkę z grafu przez ACL/delegacje do wysokich uprawnień.
### Blok 1
1. W BloodHound znajdź ścieżkę opartą na ACL/delegacji. Rozpisz każdą krawędź na komendy.
2. Wykonaj ją na labie, weryfikując po każdym kroku stan.
### Blok 2
1. Zapisz, jak obrońca zapobiega: przegląd ACL, usunięcie zbędnych delegacji, Protected Users, tiering.
### Źródła
- docs: BloodHound — abuse info | https://bloodhound.specterops.io
- docs: The Hacker Recipes — AD | https://www.thehacker.recipes/ad/movement/
- blog: SpecterOps — AD security | https://posts.specterops.io
### Zapamiętaj
- ACL i delegacje to „ciche” drogi do DA, których skanery nie widzą — dlatego BloodHound jest kluczowy.
- Obrona to higiena uprawnień: najmniejszy przywilej, przegląd ACL, tiering.
### Zanotuj
- Pełna ścieżka ACL/delegacja → eskalacja.

## Sob: Maszyna z eskalacją przez ACL
cel: Przechodzisz maszynę AD, gdzie kluczem jest nadużycie uprawnień.
### Blok 1
1. Maszyna/lab AD z wektorem ACL/delegacji. Enumeracja + BloodHound.
### Blok 2
1. Wykonaj łańcuch ACL/delegacji.
### Blok 3
1. Dojdź do wysokich uprawnień.
### Blok 4
1. Writeup z grafem i łańcuchem. Rozwiń notatkę ACL/delegacje.
### Źródła
- lab: HTB — aktywne maszyny AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec — ACL abuse | https://ippsec.rocks
### Zapamiętaj
- Nadużycia ACL i delegacji odróżniają średnio zaawansowanego od zaawansowanego w AD.
### Zanotuj
- Writeup eskalacji przez ACL.

# Tydzień 36: Active Directory (5) — dominacja domeny
pojęcia: DCSync, Golden/Silver Ticket, NTDS.dit, przejęcie DC, persystencja (koncepcyjnie), czyszczenie, zaufania między domenami
film: DCSync i Golden Ticket | https://www.youtube.com/results?search_query=dcsync+golden+ticket+explained
projekt: Notatka „Dominacja domeny” + pełny writeup do Domain Admin

## Pon: DCSync i zrzut NTDS
cel: Zdobywasz hashe wszystkich kont domeny, mając odpowiednie uprawnienia.
### Blok 1
1. DCSync: z prawami replikacji (`DS-Replication-Get-Changes`) udajesz DC i prosisz o hashe: `secretsdump.py domena/user:pass@DC -just-dc`.
2. Kto ma te prawa: Domain Admins, konta z WriteDacl na domenie (z tygodnia 35).
### Blok 2
1. Zrzut NTDS.dit na przejętym DC (`ntdsutil`/`secretsdump -just-dc`). To baza wszystkich hashy domeny.
2. Zapisz: po DCSync masz krbtgt i każdego użytkownika — pełna kontrola.
### Źródła
- docs: The Hacker Recipes — DCSync | https://www.thehacker.recipes/ad/movement/movement/credentials/dumping/dcsync
- narzędzie: impacket secretsdump | https://github.com/fortra/impacket
- docs: HackTricks — DCSync | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/dcsync.html
### Zapamiętaj
- DCSync = zrzut wszystkich hashy domeny bez logowania na DC (udajesz replikację).
- Hash konta krbtgt to klucz do Golden Ticketów.
### Zanotuj
- Procedura DCSync i co zyskujesz.

## Wt: Golden i Silver Ticket
cel: Fałszujesz bilety Kerberos dla pełnej, trwałej kontroli (na labie).
### Blok 1
1. Golden Ticket: mając hash krbtgt, tworzysz dowolny TGT (dowolny user, dowolne grupy). `ticketer.py`/mimikatz.
2. Silver Ticket: mając hash konta usługi, fałszujesz TGS do tej konkretnej usługi.
### Blok 2
1. Przećwicz oba na labie i zrozum różnicę zasięgu (Golden = cała domena, Silver = jedna usługa).
2. Zapisz obronę: rotacja krbtgt (dwukrotna), ochrona DC, monitoring.
### Źródła
- docs: The Hacker Recipes — Golden/Silver | https://www.thehacker.recipes/ad/movement/movement/kerberos/forged-tickets/
- narzędzie: impacket ticketer | https://github.com/fortra/impacket
- docs: HackTricks — Golden Ticket | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/golden-ticket.html
### Zapamiętaj
- Golden Ticket (hash krbtgt) daje nieograniczony, trwały dostęp — „klucz główny” domeny.
- Jedyna skuteczna reakcja na kompromitację krbtgt to dwukrotna rotacja jego hasła.
### Zanotuj
- Golden vs Silver: wejście, zasięg, obrona.

## Śr: Zaufania między domenami i lasami
cel: Rozumiesz, jak atak przechodzi między domenami w lesie.
### Blok 1
1. Pojęcia: trust (zaufanie), SID history, eskalacja domena potomna → korzeń lasu (Golden Ticket + SID history Enterprise Admins).
2. Enumeracja zaufań: `nltest`, BloodHound (krawędzie trust).
### Blok 2
1. Prześledź (na labie/teoretycznie) ścieżkę przejęcia całego lasu z domeny potomnej.
### Źródła
- docs: The Hacker Recipes — Trusts | https://www.thehacker.recipes/ad/movement/movement/trusts
- docs: HackTricks — Domain trusts | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/domain-trusts.html
- blog: ired.team — forest | https://www.ired.team
### Zapamiętaj
- Zaufania pozwalają rozszerzyć atak na cały las — Domain Admin to nie zawsze koniec.
- SID history to klasyczny wektor eskalacji domena → las.
### Zanotuj
- Jak czytać zaufania i ścieżkę do korzenia lasu.

## Czw: Czyszczenie, dowody i etyka
cel: Zamykasz test porządnie: dowody, sprzątanie, zasady.
### Blok 1
1. Zbierz dowody dominacji (dostęp do DC, zrzut hashy — ograniczony w raporcie).
2. Sprzątanie: usuń utworzone konta/bilety/pliki. Na egzaminie i w realnym teście zostawiasz środowisko czyste.
### Blok 2
1. Zapisz checklistę „po przejęciu domeny”: dowody, sprzątanie, timeline do raportu.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: PTES — post-exploitation | http://www.pentest-standard.org/index.php/Post_Exploitation
- docs: HackTricks — AD | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
### Zapamiętaj
- Profesjonalny test kończy się sprzątaniem i czystym timeline — nie zostawiasz backdoorów.
- Dowód dominacji w raporcie jest ograniczony (np. zrzut jednego hasha/konta), nie pełny dump.
### Zanotuj
- Checklista „po przejęciu domeny”.

## Sob: Pełna domena do Domain Admin
cel: Przechodzisz maszynę/lab AD od zera do Domain Admin.
### Blok 1
1. Maszyna/lab AD. Pełny łańcuch: enumeracja → pierwsze konto → ruch → DCSync/eskalacja → DA.
### Blok 2
1. Dokończ do Domain Admin/dostępu do DC.
### Blok 3
1. Writeup end-to-end z diagramem i timeline.
### Blok 4
1. Scal wszystkie notatki AD w „AD playbook”. Dopisz obronę do każdego kroku.
### Źródła
- lab: HTB — aktywne maszyny AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec — pełne AD | https://ippsec.rocks
### Zapamiętaj
- Pełny łańcuch do DA to kamień milowy — rdzeń egzaminów i realnego pentestu wewnętrznego.
### Zanotuj
- Writeup end-to-end + AD playbook.

# Tydzień 37: Active Directory (6) — utrwalenie
pojęcia: powtarzalny atak AD, szybka enumeracja, drzewo decyzyjne, typowe pułapki (czas, DNS, hostnames), obrona AD, raport AD
film: AD methodology checklist | https://www.youtube.com/results?search_query=active+directory+pentest+methodology+checklist
projekt: „AD attack flowchart” + 2 pełne maszyny AD

## Pon: Drzewo decyzyjne AD
cel: Masz jeden przepływ „co robić dalej” na każdym etapie AD.
### Blok 1
1. Zbuduj flowchart: brak konta → enumeracja anon/RID/AS-REP. Mam konto → BloodHound + roasting. Mam admina lokalnego → dump → PtH. Mam ścieżkę → wykonaj.
2. Dodaj „szybkie wygrane” na górze każdego etapu.
### Blok 2
1. Przetestuj flowchart na maszynie — czy prowadzi Cię bez zastanowienia?
### Źródła
- docs: The Hacker Recipes — AD | https://www.thehacker.recipes/ad/movement/
- docs: HackTricks — AD Methodology | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
- film: AD checklist | https://www.youtube.com/results?search_query=active+directory+attack+flowchart
### Zapamiętaj
- Flowchart AD eliminuje „co teraz?” — na egzaminie czas jest kluczowy.
### Zanotuj
- Twój AD attack flowchart.

## Wt: Typowe pułapki AD
cel: Unikasz najczęstszych przyczyn utknięcia w AD.
### Blok 1
1. Czas: Kerberos wymaga synchronizacji z DC (`ntpdate`/`faketime`). DNS: ustaw DC jako resolver, używaj FQDN, dodaj wpisy do `/etc/hosts`.
2. Hostnames vs IP: wiele narzędzi AD wymaga nazw, nie adresów.
### Blok 2
1. Zrób listę „gdy coś nie działa w AD, sprawdź najpierw”: czas, DNS, FQDN, poprawny realm.
### Źródła
- docs: HackTricks — AD troubleshooting | https://book.hacktricks.wiki/en/windows-hardening/active-directory-methodology/index.html
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: AD common issues | https://www.youtube.com/results?search_query=kerberos+clock+skew+dns+active+directory+pentest
### Zapamiętaj
- 90% „magicznych” błędów AD to zegar albo DNS — sprawdzaj je pierwsze.
- Używaj FQDN i dodawaj DC do `/etc/hosts`.
### Zanotuj
- Lista „gdy AD nie działa, sprawdź najpierw”.

## Śr: Obrona AD i raport
cel: Patrzysz na AD oczami obrońcy i piszesz rekomendacje.
### Blok 1
1. Dla każdego ataku AD, który znasz, zapisz obronę: gMSA (Kerberoast), Protected Users, LAPS (lokalne hasła), tiering, usunięcie delegacji, monitoring.
2. Poznaj LAPS i tiering administracyjny (model warstw).
### Blok 2
1. Napisz sekcję raportu AD: streszczenie dla zarządu, ścieżka ataku, rekomendacje priorytetowe.
### Źródła
- docs: Microsoft — LAPS | https://learn.microsoft.com/en-us/windows-server/identity/laps/laps-overview
- docs: Microsoft — Tiering / PAW | https://learn.microsoft.com/en-us/security/privileged-access-workstations/privileged-access-access-model
- blog: SpecterOps — defense | https://posts.specterops.io
### Zapamiętaj
- Najważniejsze obrony AD: LAPS, tiering, gMSA, Protected Users, przegląd ACL/delegacji.
- Raport AD wartościuje rekomendacje — co naprawić najpierw.
### Zanotuj
- Mapa atak AD → obrona.

## Czw: Maszyna AD na czas
cel: Przechodzisz maszynę AD szybko, trzymając się flowchartu.
### Blok 1
1. Maszyna AD, limit czasu. Trzymaj przy sobie flowchart i listę pułapek.
### Blok 2
1. Dostęp i ruch.
### Blok 3
1. Eskalacja do DA.
### Blok 4
1. Writeup. Zmierz czas i porównaj z wcześniejszymi.
### Źródła
- lab: HTB — aktywne maszyny AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec — AD | https://ippsec.rocks
### Zapamiętaj
- Szybkość w AD bierze się z flowchartu i checklist, nie z pamiętania wszystkiego.
### Zanotuj
- Writeup na czas + pomiar.

## Sob: Druga maszyna AD i podsumowanie
cel: Utrwalasz AD i przygotowujesz się do budowy własnego laboratorium.
### Blok 1
1. Druga maszyna AD samodzielnie.
### Blok 2
1. Writeup.
### Blok 3
1. Scal „AD playbook” + flowchart + pułapki + obrona w jeden dokument.
### Blok 4
1. Samoocena AD. Przeczytaj cele tygodnia 38 i przygotuj się do laboratorium (tydzień 39).
### Źródła
- lab: HTB / TryHackMe — AD | https://tryhackme.com/module/hacking-active-directory
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
### Zapamiętaj
- Po tych tygodniach masz kompletny, powtarzalny atak AD — największy atut na rynku pracy wewnętrznego pentestu.
### Zanotuj
- Kompletny AD playbook.

# Tydzień 38: Active Directory (7) — egzaminacyjne AD i powtórka
pojęcia: scenariusz egzaminacyjny, raport z pivotingiem i AD, zarządzanie czasem, powtórka słabych tematów, gotowość do labu
film: Jak wygląda egzamin z AD/pentestu | https://www.youtube.com/results?search_query=oscp+ad+exam+strategy
projekt: Symulacja mini-egzaminu (sieć z pivotingiem + AD) + raport

## Pon: Scenariusz egzaminacyjny — plan
cel: Rozumiesz, jak podejść do sieci egzaminacyjnej z AD.
### Blok 1
1. Typowy scenariusz: wejście przez usługę/web → host → pivot → domena → DA, z raportem na końcu.
2. Rozpisz strategię czasu: ile na recon, kiedy odpuścić wektor, kiedy robić notatki/zrzuty.
### Blok 2
1. Przygotuj „pakiet startowy”: skrypty, checklisty, flowchart, szablon raportu — wszystko w jednym miejscu.
### Źródła
- film: Strategia egzaminu | https://www.youtube.com/results?search_query=oscp+exam+time+management+ad
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: TryHackMe — Jr Penetration Tester | https://tryhackme.com/path/outline/jrpenetrationtester
### Zapamiętaj
- Egzamin to zarządzanie czasem i dyscyplina notatek, nie znajomość egzotycznych trików.
- Miej gotowy „pakiet startowy”, by nie tracić czasu na szukanie komend.
### Zanotuj
- Strategia czasu i zawartość pakietu startowego.

## Wt: Symulacja (część 1)
cel: Rozpoczynasz symulację sieci z pivotingiem i AD.
### Blok 1
1. Wybierz sieć z AD (np. moduł THM z łańcuchem, Wreath + maszyna AD, albo aktywna HTB z AD). Start jak na egzaminie: tylko zakres i IP.
### Blok 2
1. Wejście i pivot do sieci wewnętrznej. Rób notatki na żywo i zrzuty.
### Źródła
- lab: TryHackMe — Wreath + AD | https://tryhackme.com/room/wreath
- lab: HTB — aktywne maszyny AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Traktuj symulację serio: zegar, notatki, zrzuty — to trening nawyków egzaminacyjnych.
### Zanotuj
- Notatki na żywo z symulacji (część 1).

## Śr: Symulacja (część 2) i raport
cel: Kończysz symulację i piszesz z niej pełny raport.
### Blok 1
1. Dokończ ścieżkę do Domain Admin.
### Blok 2
1. Napisz raport: streszczenie, zakres, metodyka, znaleziska (z dowodami), ścieżka ataku, rekomendacje. Użyj SysReptor albo szablonu Markdown.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- docs: PTES — reporting | http://www.pentest-standard.org
### Zapamiętaj
- Raport jest częścią egzaminu i realnej pracy — ćwicz go tak samo jak atak.
- SysReptor (darmowy) ma gotowe szablony i przyspiesza raportowanie.
### Zanotuj
- Pełny raport z symulacji.

## Czw: Powtórka słabych tematów
cel: Łatasz luki przed przejściem do laboratorium i maszyn.
### Blok 1
1. Przejrzyj samooceny z tygodni 25–37. Wypisz 5 najsłabszych tematów.
2. Dla każdego zrób jedno krótkie ćwiczenie/powtórkę (lab, pokój, maszyna z tym wektorem).
### Blok 2
1. Zaktualizuj playbook i flowchart o to, co poprawiłeś.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- docs: HackTricks | https://book.hacktricks.wiki
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Powtórka słabych tematów daje więcej niż kolejna „łatwa” maszyna.
### Zanotuj
- 5 słabych tematów i wynik powtórki.

## Sob: Domknięcie AD i przygotowanie labu
cel: Zamykasz blok AD i szykujesz się do budowy własnego laboratorium.
### Blok 1
1. Otwórz Plan → Etap 3 → sprawdzian (boss „Lisz Domeny”). Odhacz tylko to, co naprawdę potrafisz.
### Blok 2
1. Przygotuj zasoby na tydzień 39: obrazy Windows Server/klient, GOAD-Light albo plan DC+stacja, miejsce na dysku.
### Blok 3
1. Krótki wpis na blog: „Jak nauczyłem się Active Directory” (przegląd, bez wrażliwych danych).
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 39.
### Źródła
- narzędzie: GOAD | https://github.com/Orange-Cyberdefense/GOAD
- docs: Microsoft Evaluation Center | https://www.microsoft.com/en-us/evalcenter/
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Masz atak AD w palcach — teraz zbudujesz go „od drugiej strony”, co utrwali wiedzę jak nic innego.
### Zanotuj
- Lista zasobów i plan laboratorium na tydzień 39.
