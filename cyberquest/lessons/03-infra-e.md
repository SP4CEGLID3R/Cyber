# Tydzień 46: Maszyny HTB i przygotowanie do certyfikatu
pojęcia: grind maszyn, dobór trudności, metoda IppSec, writeup na czas, enumeracja usług, baza technik, znajdowanie wzorców
film: IppSec — jak uczyć się z maszyn | https://www.youtube.com/results?search_query=ippsec+how+to+learn+from+boxes
projekt: 3 maszyny z writeupami + „baza technik” (indeks: usługa/podatność → gdzie to widziałem)

## Pon: System pracy z maszynami
cel: Masz powtarzalny system: dobór maszyny, limit czasu, zasady zaglądania w pomoc.
### Blok 1
1. Zasada: najpierw samodzielnie do limitu (np. 60–90 min na etap). Utkniesz? Minimalna podpowiedź (jeden krok), nie całe rozwiązanie.
2. Dobór: 70% maszyny w Twoim zakresie trudności, 30% trudniejsze (rozciągają).
### Blok 2
1. Prowadź „bazę technik”: indeks usługa/podatność → maszyna, gdzie to widziałeś. Po 20 maszynach to Twoja wyszukiwarka.
2. Wybierz dziś pierwszą maszynę i zacznij.
### Źródła
- lab: HTB — aktywne maszyny | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- strona: ippsec.rocks (szukaj techniki w filmach) | https://ippsec.rocks
### Zapamiętaj
- Minimalna podpowiedź (jeden krok) uczy; całe rozwiązanie okrada Cię z nauki.
- „Baza technik” zamienia doświadczenie w szybko przeszukiwalną wiedzę.
### Zanotuj
- Twój system pracy z maszynami + start bazy technik.
### Pytania
- zamknięte: Mija limit czasu i dalej nie ma postępu. Jak korzystasz z cudzego writeupu?
  - Czytasz jeden krok i wracasz do samodzielnej pracy *
  - Czytasz całość i powtarzasz wszystkie komendy po kolei
  - Zamykasz maszynę i nie wracasz do niej
  - Zaczynasz od końca, czyli od ostatniej flagi
  - wyjaśnienie: Jedna podpowiedź odblokowuje, a reszta nadal jest Twoją nauką.
  - po: Blok 1

## Wt: Maszyna 1 (łatwa, pełny writeup)
cel: Przechodzisz łatwą maszynę i piszesz wzorcowy writeup.
### Blok 1
1. Rekonesans i enumeracja każdej usługi. Notatki na żywo.
### Blok 2
1. Dostęp początkowy i stabilizacja.
### Blok 3
1. Eskalacja.
### Blok 4
1. Dopracowany writeup (wzorzec na kolejne) + wpisy do bazy technik.
### Źródła
- lab: HTB / VulnHub | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks — ports | https://hacktricks.wiki/en/generic-methodologies-and-resources/pentesting-network/index.html
### Zapamiętaj
- Pierwszy writeup tygodnia rób wzorcowo — reszta będzie szybsza.
### Zanotuj
- Writeup maszyny 1 + nowe techniki do bazy.

## Śr: Analiza i maszyna 2
cel: Uczysz się z błędów i przechodzisz drugą maszynę szybciej.
### Blok 1
1. Przejrzyj, gdzie straciłeś czas na maszynie 1. Dodaj reguły do metodyki.
### Blok 2
1. Maszyna 2 (podobna trudność), pilnuj reguł. Skróć czas enumeracji.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Analiza błędów po każdej maszynie to najszybsza droga do tempa egzaminacyjnego.
### Zanotuj
- Lekcje z maszyny 1 i writeup maszyny 2.

## Czw: Słaby temat i maszyna 3
cel: Celujesz w maszynę z techniką, którą chcesz podszlifować.
### Blok 1
1. Wybierz maszynę z wektorem, który Ci nie wychodzi (z samoocen). Przejdź go świadomie.
### Blok 2
1. Dokończ maszynę, writeup z naciskiem na ten temat.
### Źródła
- strona: ippsec.rocks (szukaj po technice) | https://ippsec.rocks
- lab: HTB | https://app.hackthebox.com
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Dobieranie maszyn pod słaby temat jest skuteczniejsze niż losowy grind.
### Zanotuj
- Writeup maszyny 3 i postęp w słabym temacie.

## Sob: Maszyna na czas + przegląd tygodnia
cel: Trenujesz tempo i porządkujesz materiały.
### Blok 1
1. Maszyna z limitem czasu, jak na egzaminie.
### Blok 2
1. Writeup.
### Blok 3
1. Uzupełnij bazę technik i checklisty.
### Blok 4
1. Policz: ile maszyn/tydzień, jaki średni czas. Zapisz cel na kolejny tydzień.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Mierzenie tempa (maszyny/tydzień, czas) pokazuje postęp i motywuje.
### Zanotuj
- Statystyki tygodnia i cel na następny.

# Tydzień 47: Maszyny (2) — średnia trudność
pojęcia: maszyny średnie, łańcuchy wieloetapowe, enumeracja głęboka, vhosty, rabbit holes, zarządzanie frustracją
film: IppSec — maszyny średnie | https://www.youtube.com/results?search_query=ippsec+medium+box+walkthrough
projekt: 3 maszyny średnie + notatka „Rabbit holes: jak je rozpoznać”

## Pon: Rozpoznawanie ślepych uliczek
cel: Nie tracisz godzin na „rabbit holes”.
### Blok 1
1. Zasady: ustaw limit na wektor (np. 30 min). Zapisuj, co sprawdziłeś, by nie wracać w kółko.
2. Sygnały ślepej uliczki: zbyt skomplikowane jak na trudność maszyny, brak postępu mimo wielu prób.
### Blok 2
1. Maszyna średnia. Ćwicz dyscyplinę: wektor bez postępu → zapisz i wróć do enumeracji.
### Źródła
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
- lab: HTB | https://app.hackthebox.com
### Zapamiętaj
- Limit czasu na wektor chroni przed utonięciem w ślepej uliczce.
- „Enumeruj więcej” częściej jest rozwiązaniem niż „kombinuj mocniej”.
### Zanotuj
- Sygnały rabbit hole i Twoje zasady limitów.
### Pytania
- otwarte: Od 30 minut jeden pomysł nie daje postępu. Co robisz?
  - odpowiedź: Zapisuję, co już sprawdziłem, odkładam ten pomysł i wracam do enumeracji. Najczęściej brakuje informacji, a nie sprytu.
  - po: Blok 1

## Wt: Maszyna średnia (1)
cel: Przechodzisz maszynę średnią z wieloetapowym łańcuchem.
### Blok 1
1. Głęboka enumeracja (vhosty, ukryte ścieżki, wszystkie porty).
### Blok 2
1. Dostęp początkowy (często złożony: łańcuch 2 rzeczy).
### Blok 3
1. Eskalacja.
### Blok 4
1. Writeup + baza technik.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Maszyny średnie uczą łączenia technik — rdzeń realnych testów.
### Zanotuj
- Writeup i łańcuch maszyny.

## Śr: Maszyna średnia (2)
cel: Utrwalasz średni poziom i tempo.
### Blok 1
1. Kolejna maszyna średnia. Trzymaj limity na wektory.
### Blok 2
1. Dokończ, writeup.
### Źródła
- lab: HTB / VulnHub | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Powtarzalność buduje intuicję: zaczynasz „czuć”, gdzie jest wektor.
### Zanotuj
- Writeup maszyny 2.

## Czw: Zarządzanie frustracją
cel: Masz strategię na trudne chwile, by nie wypalić się przed egzaminem.
### Blok 1
1. Techniki: przerwy (timer!), zmiana maszyny po X minutach bez postępu, rozmowa na Discordzie (pytanie, nie rozwiązanie).
2. Zapisz swój „protokół utknięcia”.
### Blok 2
1. Maszyna, na której świadomie stosujesz protokół.
### Źródła
- film: Jak nie wypalić się w nauce hackingu | https://www.youtube.com/results?search_query=avoid+burnout+learning+hacking
- docs: Discord THM/HTB | https://tryhackme.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Frustracja jest częścią procesu; protokół utknięcia zamienia ją w działanie, nie w rezygnację.
- ADHD-friendly: krótkie bloki, przerwy, jasny następny krok.
### Zanotuj
- Twój protokół utknięcia.

## Sob: Maszyna na czas + przegląd
cel: Tempo i porządek.
### Blok 1
1. Maszyna średnia na czas.
### Blok 2
1. Writeup.
### Blok 3
1. Uzupełnij bazę technik.
### Blok 4
1. Statystyki i cel na następny tydzień.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Regularny przegląd zamienia luźne maszyny w uporządkowaną wiedzę.
### Zanotuj
- Statystyki i cel.

# Tydzień 48: Maszyny (3) — Windows i AD w grindzie
pojęcia: maszyny Windows, maszyny AD, łączenie web+privesc+AD, szybka enumeracja Windows, powtórka AD w praktyce
film: IppSec — Windows/AD boxes | https://www.youtube.com/results?search_query=ippsec+windows+active+directory+box
projekt: 3 maszyny Windows/AD + aktualizacja AD field manual

## Pon: Szybka enumeracja Windows
cel: Przyspieszasz pierwszy etap na maszynach Windows.
### Blok 1
1. Zrób „szybki start Windows”: porty, usługi web, SMB/udziały, WinRM, enumeracja userów.
2. Maszyna Windows (nie-AD) na rozgrzewkę.
### Blok 2
1. Dokończ, writeup, zaktualizuj checklistę Windows.
### Źródła
- lab: HTB | https://app.hackthebox.com
- docs: HackTricks — Windows (komendy do enumeracji) | https://hacktricks.wiki/en/windows-hardening/basic-cmd-for-pentesters.html
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Szybki, powtarzalny start na Windows oszczędza cenne minuty egzaminu.
### Zanotuj
- Twój „szybki start Windows”.

## Wt: Maszyna AD (1)
cel: Utrwalasz pełny atak AD na maszynie.
### Blok 1
1. Maszyna AD. Flowchart + field manual przy sobie.
### Blok 2
1. Pierwsze konto, ruch, eskalacja do DA.
### Blok 3
1. Writeup.
### Blok 4
1. Aktualizacja AD field manual.
### Źródła
- lab: HTB — AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Regularne maszyny AD utrzymują techniki „świeże” przed egzaminem.
### Zanotuj
- Writeup maszyny AD 1.

## Śr: Maszyna łącząca web + AD
cel: Przechodzisz maszynę wymagającą web → foothold → AD.
### Blok 1
1. Web jako wejście (znajome z etapu 2), potem domena.
### Blok 2
1. Pełny łańcuch, writeup.
### Źródła
- lab: HTB | https://app.hackthebox.com
- docs: HackTricks | https://book.hacktricks.wiki
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Realne sieci łączą web i AD — tego typu maszyny są najbliżej egzaminu i pracy.
### Zanotuj
- Writeup łączonej maszyny.

## Czw: Powtórka słabej techniki AD
cel: Szlifujesz technikę AD, która nadal kuleje.
### Blok 1
1. Maszyna z tą techniką albo powtórka na własnym labie.
### Blok 2
1. Writeup/notatka z naciskiem na tę technikę.
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: BloodHound | https://github.com/SpecterOps/BloodHound
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Dobieranie zadań pod konkretną lukę jest skuteczniejsze niż losowy grind.
### Zanotuj
- Postęp w słabej technice.

## Sob: Maszyna AD na czas + przegląd
cel: Tempo na AD i porządek.
### Blok 1
1. Maszyna AD na czas.
### Blok 2
1. Writeup.
### Blok 3
1. Aktualizacja field manual i bazy technik.
### Blok 4
1. Statystyki i cel.
### Źródła
- lab: HTB — AD | https://app.hackthebox.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Tempo na AD pod presją czasu to dokładnie to, co sprawdza egzamin wewnętrzny.
### Zanotuj
- Statystyki AD i cel.

# Tydzień 49: Maszyny (4) — trudniejsze i pivoting
pojęcia: maszyny trudne, sieci z pivotingiem, łańcuchy wielohostowe, cierpliwość, enumeracja po pivocie, zarządzanie wieloma shellami
film: IppSec — trudne maszyny | https://www.youtube.com/results?search_query=ippsec+hard+box+pivoting
projekt: 2 trudne maszyny/sieci + notatka „Zarządzanie wieloma dostępami”

## Pon: Organizacja wielu dostępów
cel: Panujesz nad wieloma shellami, tunelami i poświadczeniami naraz.
### Blok 1
1. System: tmux z nazwanymi oknami (per host), plik `creds.md`, mapa sieci aktualizowana na bieżąco.
2. Zapisz standard nazewnictwa shelli i plików.
### Blok 2
1. Sieć z pivotingiem (powtórka Wreath albo nowa). Ćwicz organizację.
### Źródła
- docs: tmux cheat sheet | https://tmuxcheatsheet.com
- docs: HackTricks — pivoting | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
- lab: TryHackMe — Wreath | https://tryhackme.com/room/wreath
### Zapamiętaj
- Chaos shelli zabija więcej czasu niż trudność techniczna — porządek to przewaga.
### Zanotuj
- Twój system zarządzania wieloma dostępami.
### Pytania
- zamknięte: Masz otwarte dostępy do pięciu hostów naraz. Co najbardziej oszczędza czas?
  - Jedno nazwane okno `tmux` na host i jeden plik z danymi *
  - Jedno wspólne okno, żeby widzieć wszystko naraz
  - Zapamiętanie, który terminal należy do którego hosta
  - Zamykanie dostępu po każdej wykonanej komendzie
  - wyjaśnienie: Porządek zmniejsza liczbę rzeczy, które trzymasz w głowie. Te same zapiski trafią potem do raportu.
  - po: Blok 1

## Wt: Trudna maszyna/sieć (1)
cel: Przechodzisz trudniejszy cel, trenując cierpliwość i metodę.
### Blok 1
1. Rekonesans i głęboka enumeracja.
### Blok 2
1. Pierwszy foothold.
### Blok 3
1. Pivot/ruch do kolejnego hosta.
### Blok 4
1. Dokończ ile się da; writeup z tego, co osiągnąłeś (nawet niepełne przejście uczy).
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Na trudnych maszynach częściowy postęp + writeup też buduje umiejętności.
### Zanotuj
- Writeup trudnej maszyny (nawet częściowy).

## Śr: Dokończenie i analiza
cel: Kończysz maszynę 1 (z minimalną pomocą) i wyciągasz wnioski.
### Blok 1
1. Dokończ maszynę. Gdzie była bariera? Czego Ci brakowało?
### Blok 2
1. Dodaj brakującą technikę do bazy i zrób krótką powtórkę.
### Źródła
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
- strona: ippsec.rocks | https://ippsec.rocks
### Zapamiętaj
- Na trudnej maszynie najwięcej uczy ten jeden krok, którego Ci brakowało — zanotuj go dokładnie.
### Zanotuj
- Brakująca technika + powtórka.

## Czw: Trudna maszyna/sieć (2)
cel: Druga trudna próba, z lepszą organizacją.
### Blok 1
1. Nowa trudna maszyna/sieć. Stosuj system z poniedziałku.
### Blok 2
1. Postęp + writeup.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Druga trudna maszyna idzie lepiej, bo masz już system i świeże techniki.
### Zanotuj
- Writeup maszyny 2.

## Sob: Pivoting na czas + przegląd
cel: Tempo na sieciach i porządek.
### Blok 1
1. Sieć z pivotingiem na czas.
### Blok 2
1. Writeup z diagramem.
### Blok 3
1. Aktualizacja bazy i checklist.
### Blok 4
1. Statystyki i cel. Zbliża się przygotowanie do egzaminu (tydzień 51–52).
### Źródła
- lab: TryHackMe — Wreath / HTB | https://tryhackme.com/room/wreath
- docs: HackTricks — pivoting | https://hacktricks.wiki/en/generic-hacking/tunneling-and-port-forwarding.html
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Pivoting pod presją czasu to częsta część egzaminów — trenuj go świadomie.
### Zanotuj
- Statystyki i cel.

# Tydzień 50: Maszyny (5) — symulacje egzaminu
pojęcia: symulacja egzaminu, zarządzanie czasem, raport pod ocenę, dyscyplina dowodów, równowaga maszyn
film: Symulacja egzaminu pentestera | https://www.youtube.com/results?search_query=oscp+exam+simulation+time+management
projekt: Jedna pełna symulacja egzaminu (kilka celów + raport)

## Pon: Plan symulacji
cel: Masz realistyczny plan mini-egzaminu dopasowany do PNPT.
### Blok 1
1. Zdefiniuj format zbliżony do PNPT: sieć z AD do przejścia (od informacji z zewnątrz do kontrolera domeny) + raport. Ustaw okno czasowe (np. 1 dzień) i zasady (bez spoilerów).
2. Przygotuj pakiet startowy (skrypty, checklisty, szablon raportu).
### Blok 2
1. Wybierz zestaw celów (maszyny/sieć) i zapisz zasady „jak na egzaminie”.
### Źródła
- lab: TryHackMe — Jr Penetration Tester | https://tryhackme.com/path/outline/jrpenetrationtester
- film: Strategia egzaminu | https://www.youtube.com/results?search_query=oscp+exam+strategy
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Symulacja w realnym reżimie czasu i dowodów oswaja stres prawdziwego egzaminu.
### Zanotuj
- Format i zasady Twojej symulacji.

## Wt: Symulacja — część 1
cel: Rozpoczynasz symulację z dyscypliną czasu i notatek.
### Blok 1
1. Start symulacji. Pierwszy cel: rekonesans, dostęp, dowody.
### Blok 2
1. Drugi cel albo kolejny etap sieci. Pilnuj zegara i zrzutów.
### Źródła
- lab: HTB / TryHackMe | https://app.hackthebox.com
- narzędzie: SysReptor | https://docs.sysreptor.com
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Zrzuty i notatki na żywo decydują o ocenie raportu — rób je od pierwszej minuty.
### Zanotuj
- Notatki na żywo z symulacji.

## Śr: Symulacja — część 2 i raport
cel: Kończysz symulację i piszesz raport pod ocenę.
### Blok 1
1. Dokończ cele (ile zdążysz w oknie czasowym).
### Blok 2
1. Napisz pełny raport: streszczenie, metodyka, znaleziska z dowodami, ścieżka, rekomendacje.
### Źródła
- narzędzie: SysReptor (szablon OSCP/PT) | https://docs.sysreptor.com
- docs: Przykładowe raporty | https://github.com/juliocesarfort/public-pentesting-reports
- docs: PTES | http://www.pentest-standard.org
### Zapamiętaj
- Raport to połowa oceny — ćwicz go tak samo serio jak atak.
### Zanotuj
- Raport z symulacji.

## Czw: Analiza symulacji
cel: Wyciągasz wnioski, by poprawić wynik na prawdziwym egzaminie.
### Blok 1
1. Gdzie straciłeś czas? Co było słabe w raporcie? Czego zabrakło w dowodach?
2. Zaktualizuj pakiet startowy i checklisty.
### Blok 2
1. Zaplanuj powtórki słabych obszarów na tydzień 51.
### Źródła
- film: Lekcje z egzaminu | https://www.youtube.com/results?search_query=oscp+lessons+learned+exam
- docs: SysReptor | https://docs.sysreptor.com
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
### Zapamiętaj
- Symulacja jest po to, by popełnić błędy teraz, a nie na egzaminie.
### Zanotuj
- Wnioski z symulacji i plan poprawek.

## Sob: Maszyna + dopracowanie raportu
cel: Utrwalasz tempo i szlifujesz raportowanie.
### Blok 1
1. Jedna maszyna, od razu z raportem w SysReptor (ćwiczenie szybkiego raportowania).
### Blok 2
1. Dopracuj szablon raportu na podstawie doświadczeń.
### Blok 3
1. Uzupełnij bazę technik.
### Blok 4
1. Statystyki i cel. Przeczytaj cele tygodnia 51.
### Źródła
- narzędzie: SysReptor | https://docs.sysreptor.com
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Szybkie, dobre raportowanie to umiejętność sama w sobie — trenuj ją przy każdej maszynie.
### Zanotuj
- Dopracowany szablon raportu.

# Tydzień 51: Maszyny (6) — szlif przed etapem certyfikatu
pojęcia: powtórka słabych obszarów, konsolidacja materiałów, decyzja o gotowości, plan etapu 4 (PNPT), odpoczynek i regeneracja
film: Jak wiedzieć, że jesteś gotów na egzamin | https://www.youtube.com/results?search_query=am+i+ready+for+oscp+pnpt+exam
projekt: Konsolidacja wszystkich materiałów + decyzja o przejściu do etapu 4

## Pon: Mapa gotowości
cel: Oceniasz obiektywnie, co umiesz, i co jeszcze wymaga pracy.
### Blok 1
1. Przejdź wszystkie samooceny etapu 3. Zrób mapę: web, Linux privesc, Windows privesc, pivoting, AD — każdy ✅/🟡/❌.
2. Zaplanuj powtórki tylko dla 🟡/❌.
### Blok 2
1. Jedna maszyna celująca w najsłabszy obszar.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Gotowość to nie „umiem wszystko”, lecz „mam metodę i radzę sobie, gdy czegoś nie wiem”.
### Zanotuj
- Mapa gotowości etapu 3.

## Wt: Powtórka obszaru 1
cel: Domykasz pierwszy słaby obszar.
### Blok 1
1. Krótkie powtórki (laby/pokoje/własny lab) dla słabego obszaru.
### Blok 2
1. Maszyna z tym obszarem. Writeup.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- lab: HTB / TryHackMe | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Ukierunkowane powtórki dają najwięcej przed egzaminem.
### Zanotuj
- Postęp w obszarze 1.

## Śr: Powtórka obszaru 2
cel: Domykasz drugi słaby obszar.
### Blok 1
1. Powtórka drugiego obszaru.
### Blok 2
1. Maszyna + writeup.
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
### Zapamiętaj
- Dwa dobrze domknięte obszary to realny wzrost pewności przed egzaminem.
### Zanotuj
- Postęp w obszarze 2.

## Czw: Konsolidacja materiałów
cel: Masz jeden, uporządkowany zestaw materiałów na egzamin i pracę.
### Blok 1
1. Scal: field manuals (web, Linux, Windows, AD, pivoting), flowcharty, szablon raportu, bazę technik.
2. Uporządkuj tak, by w stresie szybko znaleźć komendę.
### Blok 2
1. Zrób kopię zapasową (repo prywatne).
### Źródła
- docs: HackTricks | https://book.hacktricks.wiki
- narzędzie: Obsidian | https://obsidian.md
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Uporządkowane materiały to Twój „drugi mózg” na egzaminie.
### Zanotuj
- Struktura skonsolidowanych materiałów.

## Sob: Decyzja o gotowości i odpoczynek
cel: Decydujesz o wejściu w etap 4 i dbasz o regenerację.
### Blok 1
1. Oceń: czy przechodzisz maszyny samodzielnie w rozsądnym czasie i piszesz dobre raporty? Jeśli tak — gotów na etap 4 (kursy i egzamin PNPT).
2. Jeśli nie — zaplanuj dodatkowe maszyny w sobotach etapu 4 jako wsparcie.
### Blok 2
1. Zaplanuj odpoczynek: etap 4 jest intensywny. Włącz „Pauzę”, jeśli potrzebujesz kilku dni.
### Blok 3
1. Wpis blogowy: „Jak przygotowałem się do certyfikatu”.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 52.
### Źródła
- strona: PNPT — wymagania egzaminu | https://certifications.tcm-sec.com/pnpt/
- film: Gotowość do egzaminu | https://www.youtube.com/results?search_query=am+i+ready+for+pentest+certification
- docs: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Regeneracja to część przygotowania — wypalony nie zdasz egzaminu.
- Gotowość mierzysz samodzielnymi maszynami i dobrymi raportami, nie liczbą godzin.
### Zanotuj
- Decyzja o gotowości i plan odpoczynku.

# Tydzień 52: Maszyny (7) — domknięcie etapu 3
pojęcia: bilans infrastruktury, portfolio maszyn, statystyki postępu, start etapu 4, higiena publikacji writeupów
film: Przegląd przed certyfikatem | https://www.youtube.com/results?search_query=pentest+certification+preparation+review
projekt: Zamknięcie etapu 3, portfolio maszyn, plan etapu 4

## Pon: Portfolio maszyn
cel: Porządkujesz writeupy i wybierasz najlepsze do pokazania.
### Blok 1
1. Przejrzyj wszystkie writeupy. Wybierz 3–5 najlepszych (różne techniki) do publicznego pokazania.
2. Sprawdź higienę: żadnych flag, haseł ani rozwiązań aktywnych maszyn — tylko wycofane/własny lab/VulnHub.
### Blok 2
1. Opublikuj wybrane na blogu z dobrym formatowaniem i wnioskami.
### Źródła
- docs: disclose.io (etyka) | https://disclose.io
- docs: GitHub Pages | https://pages.github.com
- docs: Make a README | https://www.makeareadme.com
### Zapamiętaj
- Publikuj tylko to, co wolno (wycofane maszyny, własny lab) — naruszenie zasad szkodzi reputacji.
- Kilka świetnych writeupów bije dziesiątki niechlujnych.
### Zanotuj
- Lista opublikowanych writeupów (Portfolio).

## Wt: Statystyki i refleksja
cel: Patrzysz na swój postęp liczbami i wyciągasz wnioski.
### Blok 1
1. W Cyber Quest otwórz Statystyki: godziny, maszyny, tygodnie serii. Zapisz, ile przeszedłeś.
2. Refleksja: co zmieniło się od tygodnia 25 w Twoim podejściu?
### Blok 2
1. Zaplanuj, jak utrzymać tempo maszyn RÓWNOLEGLE z kursami PNPT (sobota = maszyna).
### Źródła
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- film: IppSec | https://ippsec.rocks
- lab: HTB | https://app.hackthebox.com
### Zapamiętaj
- Liczby (maszyny, godziny, czas) pokazują realny postęp lepiej niż wrażenia.
### Zanotuj
- Twoje statystyki i refleksja.

## Śr: Przygotowanie do etapu 4
cel: Masz gotowy start kursów i egzaminu PNPT.
### Blok 1
1. Przeczytaj stronę certyfikatu PNPT: co jest w voucherze (egzamin, 1 darmowa poprawka, 12 miesięcy kursów TCM) i jak wygląda egzamin (5 dni testu, 2 dni raportu, 15-minutowe omówienie).
2. Przejrzyj spis treści kursów (Practical Ethical Hacking, eskalacja uprawnień Windows i Linux, OSINT Fundamentals, External Pentest Playbook) i dopasuj do tygodni 53–58.
3. W niedzielę tego tygodnia anulujesz TryHackMe Premium (krok jest w planie) — dokończ do tego czasu pokoje, które chcesz jeszcze zrobić.
### Blok 2
1. Upewnij się, że na subkoncie „Egzamin” jest ok. 500 USD — voucher kupujesz w poniedziałek tygodnia 53.
### Źródła
- strona: PNPT — informacje | https://certifications.tcm-sec.com/pnpt/
- kurs: TCM — Practical Ethical Hacking | https://tcm-sec.com/academy/practical-ethical-hacking/
- strona: TryHackMe — plany | https://tryhackme.com/pricing
### Zapamiętaj
- Wejście w etap 4 z planem i dostępami = brak straconego czasu na starcie.
- Voucher kupujesz dopiero na starcie etapu 4: 12 miesięcy dostępu do kursów i ważności egzaminu liczy się od zakupu.
### Zanotuj
- Mapowanie kursów PNPT na tygodnie 53–58.

## Czw: Ostatnia maszyna etapu 3
cel: Zamykasz grind mocnym, samodzielnym przejściem.
### Blok 1
1. Maszyna/sieć na Twoim poziomie, samodzielnie.
### Blok 2
1. Writeup.
### Źródła
- lab: HTB | https://app.hackthebox.com
- film: IppSec | https://ippsec.rocks
- docs: HackTricks | https://book.hacktricks.wiki
### Zapamiętaj
- Kończysz etap 3 jako osoba, która samodzielnie przechodzi maszyny i pisze raporty — to zawodowy próg.
### Zanotuj
- Writeup ostatniej maszyny etapu 3.

## Sob: Bilans etapu 3 i start etapu 4
cel: Podsumowujesz pół roku infrastruktury i wchodzisz w certyfikat.
### Blok 1
1. Przejrzyj cały etap 3. Napisz podsumowanie: co umiesz, dowody (portfolio), liczby.
### Blok 2
1. Otwórz Plan → Etap 4 → Tydzień 53 i przeczytaj cele.
### Blok 3
1. Wpis blogowy podsumowujący etap infrastruktury.
### Blok 4
1. Dziennik + commit. Zaplanuj sesje tygodnia 53.
### Źródła
- lab: TryHackMe — Jr Penetration Tester | https://tryhackme.com/path/outline/jrpenetrationtester
- docs: The Hacker Recipes | https://www.thehacker.recipes/ad/movement/
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Po etapie 3 masz pełen zestaw umiejętności ofensywnych i portfolio — etap 4 formalizuje to certyfikatem.
### Zanotuj
- Bilans etapu 3 i plan etapu 4.
