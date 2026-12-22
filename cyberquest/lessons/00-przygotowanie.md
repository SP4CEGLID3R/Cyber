# Tydzień 0: Przygotowanie
pojęcia: kopia zapasowa, BitLocker, partycja, UEFI, Secure Boot, dual boot, maszyna wirtualna, snapshot
film: Dual boot Linux i Windows — przegląd zagrożeń | https://www.youtube.com/results?search_query=dual+boot+windows+11+linux+safely
projekt: Notatka „Moje środowisko” w vaulcie: sprzęt, partycje, systemy, gdzie jest klucz BitLocker (bez samego klucza!)

## Pon: Kopie i dyski
cel: Masz kopię najważniejszych plików, bezpiecznie zapisany klucz BitLocker i wiesz, ile miejsca możesz oddać Linuxowi.
### Krok 1
1. Zrób listę tego, czego nie możesz stracić: dokumenty, zdjęcia, zapisy gier, klucze licencyjne, pliki z pulpitu i `Pobrane`.
2. Podłącz dysk zewnętrzny (albo użyj chmury: OneDrive, Google Drive) i skopiuj te foldery. Nie przenoś, tylko kopiuj.
3. Sprawdź kopię: otwórz 3 losowe pliki z dysku zewnętrznego. Kopia, której nie sprawdziłeś, nie istnieje.
4. Zapisz w notatce, gdzie jest kopia i z jakiego dnia.
### Krok 2
1. Sprawdź, czy dysk jest szyfrowany: menu Start → wpisz `cmd` → „Uruchom jako administrator” → `manage-bde -status`. Szukaj „Protection On”.
2. Wejdź na [aka.ms/myrecoverykey](https://aka.ms/myrecoverykey), zaloguj się kontem Microsoft i znajdź klucz dla swojego komputera (ID klucza zgadza się z tym z `manage-bde -protectors -get C:`).
3. Zapisz 48-cyfrowy klucz w dwóch miejscach poza tym komputerem: menedżer haseł (Bitwarden/KeePassXC) + kartka albo telefon.
4. Dlaczego to ważne: zmiana ustawień UEFI (Secure Boot, kolejność bootowania) może poprosić o ten klucz przy starcie Windowsa.
### Krok 3
1. Naciśnij `Win + X` → „Zarządzanie dyskami”. Zobacz, ile masz dysków i partycji oraz ile wolnego miejsca ma C:.
2. Sprawdź tryb rozruchu: `Win + R` → `msinfo32` → „Tryb systemu BIOS” powinien być „UEFI”, a „Stan bezpiecznego rozruchu” zapisz.
3. Zrób zrzut ekranu „Zarządzania dyskami” i wklej do notatki — przyda się, gdy coś pójdzie nie tak.
4. Zdecyduj: zmniejszasz C: (potrzeba 150–200 GB wolnego) czy dokładasz osobny SSD (bezpieczniej).
### Źródła
- docs: Klucz odzyskiwania BitLocker (Microsoft) | https://aka.ms/myrecoverykey
- docs: Jak znaleźć klucz BitLocker | https://support.microsoft.com/pl-pl/windows/znajdowanie-klucza-odzyskiwania-funkcji-bitlocker-6b71ad27-0b89-ea08-f143-056f5ab347d6
- film: Backup zanim zaczniesz dual boot | https://www.youtube.com/results?search_query=backup+before+dual+boot+linux
### Zapamiętaj
- Zasada 3-2-1: 3 kopie, na 2 różnych nośnikach, 1 poza domem. Na start wystarczy 1 sprawdzona kopia zewnętrzna.
- Klucz BitLocker trzymasz poza komputerem, który jest nim zaszyfrowany.
- UEFI + GPT to standard nowych komputerów; Linux instaluje się obok Windowsa na tej samej partycji EFI.
### Zanotuj
- Gdzie jest kopia, gdzie jest klucz BitLocker (miejsce, nie sam klucz), tryb UEFI i stan Secure Boot.
- Zrzut „Zarządzania dyskami” i decyzja: zmniejszanie C: czy osobny SSD.
### Pojęcia
- Zasada 3-2-1 — 3 kopie danych, na 2 różnych nośnikach, 1 poza domem.
- BitLocker — wbudowane w Windows szyfrowanie całego dysku.
- Klucz odzyskiwania — 48-cyfrowy kod, który odblokowuje dysk z BitLockerem, gdy Windows nie zrobi tego sam.
- UEFI — oprogramowanie startowe nowych komputerów (następca BIOS-u).
- GPT — tablica partycji używana razem z UEFI.
### Pytania
- zamknięte: Co oznacza „Protection On” w wyniku `manage-bde -status`?
  - Dysk jest zaszyfrowany BitLockerem i ochrona jest włączona *
  - Secure Boot jest włączony
  - Kopia zapasowa jest aktualna
  - Dysk ma tablicę partycji GPT
  - wyjaśnienie: `manage-bde` to narzędzie BitLockera. „Protection On” znaczy, że dysk jest chroniony, więc po zmianach w UEFI Windows może poprosić o klucz odzyskiwania.
  - po: Krok 2
- zamknięte: Gdzie trzymasz klucz odzyskiwania BitLocker?
  - Poza komputerem, który jest nim zaszyfrowany (menedżer haseł + kartka albo telefon) *
  - W pliku tekstowym na pulpicie tego komputera
  - Na partycji C:
  - Nigdzie — Windows pamięta go sam
  - wyjaśnienie: Klucz jest potrzebny właśnie wtedy, gdy dysk jest zablokowany. Plik zapisany na tym samym dysku będzie wtedy nieczytelny.
- komenda: Jaką komendą (cmd jako administrator) sprawdzisz, czy dysk jest szyfrowany BitLockerem?
  - odpowiedź: manage-bde -status
  - wyjaśnienie: Szukasz „Protection On” przy dysku C:.
- zamknięte: Jak sprawdzisz, czy komputer startuje w trybie UEFI?
  - `Win + R` → `msinfo32` → „Tryb systemu BIOS” *
  - `manage-bde -status`
  - „Zarządzanie dyskami” → właściwości C:
  - Panel sterowania → „Opcje zasilania”
  - wyjaśnienie: `msinfo32` pokazuje tryb rozruchu i „Stan bezpiecznego rozruchu” (Secure Boot).
  - po: Krok 3
- otwarte: Na czym polega zasada kopii 3-2-1 i co wystarczy na start?
  - odpowiedź: 3 kopie danych, na 2 różnych nośnikach, 1 poza domem. Na start wystarczy jedna sprawdzona kopia na dysku zewnętrznym albo w chmurze.

## Wt: Przygotowanie Windowsa i pendrive'a
cel: Windows nie blokuje dysku przed Linuxem, masz miejsce na CachyOS i bootowalny pendrive.
### Krok 1
1. Panel sterowania → „Opcje zasilania” → „Wybierz działanie przycisków zasilania” → „Zmień ustawienia, które są obecnie niedostępne”.
2. Odznacz „Włącz szybkie uruchamianie” → „Zapisz zmiany”. Alternatywa: w cmd jako administrator `powercfg /h off` (wyłącza też hibernację).
3. Dlaczego: szybkie uruchamianie zostawia dysk Windowsa „zablokowany” i Linux może uszkodzić dane przy zapisie na NTFS.
### Krok 2
1. Jeśli dokładasz SSD: zamontuj go i pomiń zmniejszanie — w instalatorze wybierzesz ten dysk.
2. Jeśli zmniejszasz C:: „Zarządzanie dyskami” → prawy klik na C: → „Zmniejsz wolumin” → wpisz 153600–204800 MB.
3. Jeśli system pozwala zmniejszyć mniej, niż chcesz: wyłącz na chwilę hibernację (`powercfg /h off`) i plik stronicowania, uruchom ponownie i spróbuj znowu.
4. Zostaw nieprzydzielone miejsce (czarny pasek). Nie twórz na nim partycji — zrobi to instalator.
### Krok 3
1. Wejdź na [cachyos.org](https://cachyos.org) → „Download” i pobierz obraz ISO wydania z pulpitem (KDE Plasma wybierzesz w instalatorze).
2. Pobierz też plik z sumą kontrolną (`.sha256`) i sprawdź ją w PowerShellu: `Get-FileHash .\nazwa.iso -Algorithm SHA256`. Wynik musi się zgadzać.
3. Zanotuj, dlaczego sprawdzamy sumy: uszkodzony albo podmieniony ISO to typowa przyczyna dziwnych błędów (i ryzyko bezpieczeństwa).
### Krok 4
1. Pobierz Ventoy z [ventoy.net](https://www.ventoy.net) (wersja Windows), rozpakuj, uruchom `Ventoy2Disk.exe`.
2. Wybierz pendrive (UWAGA: zostanie wyczyszczony), kliknij „Install”.
3. Skopiuj plik ISO CachyOS na pendrive jak zwykły plik. Możesz dorzucić inne ISO (np. narzędzia ratunkowe).
4. Zanotuj klawisz menu startowego Twojego laptopa/płyty (zwykle F12, F11, F8 albo Esc).
### Źródła
- docs: Ventoy — instrukcja | https://www.ventoy.net/en/doc_start.html
- docs: CachyOS — instalacja | https://wiki.cachyos.org/installation/installation_on_root/
- docs: Szybkie uruchamianie a dual boot (ArchWiki) | https://wiki.archlinux.org/title/Dual_boot_with_Windows
### Zapamiętaj
- Przed zmianami w UEFI zawieś BitLocker: Panel sterowania → BitLocker → „Wstrzymaj ochronę” (wróci sam po restarcie).
- Suma SHA256 potwierdza, że plik jest dokładnie tym, co opublikował autor.
- Nieprzydzielone miejsce zostawiasz instalatorowi Linuxa.
### Zanotuj
- Rozmiar oddany Linuxowi, klawisz menu startowego, wynik porównania sumy SHA256.
### Pojęcia
- Szybkie uruchamianie — tryb Windowsa, w którym wyłączenie to częściowa hibernacja; dysk NTFS zostaje „zablokowany”.
- Suma kontrolna SHA256 — „odcisk palca” pliku; inny lub uszkodzony plik ma inną sumę.
- Ventoy — program, który robi z pendrive'a nośnik startowy dla wielu plików ISO naraz.
- Nieprzydzielone miejsce — część dysku bez żadnej partycji.
### Pytania
- zamknięte: Dlaczego przed instalacją Linuxa wyłączasz „Szybkie uruchamianie”?
  - Zostawia dysk Windowsa „zablokowany” i Linux może uszkodzić dane przy zapisie na NTFS *
  - Spowalnia instalator Linuxa
  - Blokuje internet w trybie live
  - Wyłącza Secure Boot
  - wyjaśnienie: Przy szybkim uruchamianiu Windows nie zamyka czysto systemu plików, tylko go hibernuje.
  - po: Krok 1
- zamknięte: Co robisz z miejscem odzyskanym po zmniejszeniu C:?
  - Zostawiasz je nieprzydzielone — partycje utworzy instalator Linuxa *
  - Formatujesz je w Windowsie jako NTFS
  - Tworzysz na nim partycję FAT32
  - Dołączasz je do partycji EFI
  - po: Krok 2
- komenda: Jak w PowerShellu policzysz sumę SHA256 pliku `cachyos.iso` z bieżącego katalogu?
  - odpowiedź: Get-FileHash .\cachyos.iso -Algorithm SHA256
  - akceptuj: Get-FileHash cachyos.iso -Algorithm SHA256 || Get-FileHash -Algorithm SHA256 .\cachyos.iso || Get-FileHash .\cachyos.iso || Get-FileHash cachyos.iso
  - wyjaśnienie: SHA256 to domyślny algorytm `Get-FileHash`. Wynik porównujesz z sumą z pliku `.sha256` od autorów.
  - po: Krok 3
- otwarte: Co potwierdza zgodna suma SHA256 pobranego obrazu ISO?
  - odpowiedź: Że plik jest dokładnie tym, co opublikował autor: nie uszkodził się przy pobieraniu i nikt go nie podmienił.

## Śr: Instalacja CachyOS
cel: CachyOS działa obok Windowsa, a w menu startowym wybierasz system.
### Krok 1
1. Zawieś BitLocker w Windowsie (Panel sterowania → BitLocker → „Wstrzymaj ochronę”).
2. Wejdź do UEFI (zwykle Del/F2 przy starcie). Jeśli CachyOS nie wystartuje z włączonym Secure Boot, wyłącz go na czas instalacji.
3. Uruchom komputer z pendrive'a (klawisz menu startowego) → w Ventoy wybierz ISO CachyOS.
4. W trybie live sprawdź: Wi-Fi, dźwięk, rozdzielczość, touchpad. Coś nie działa? Zapisz to zanim zainstalujesz.
### Krok 2
1. Uruchom instalator (Calamares). Wybierz język, strefę czasową, układ klawiatury „Polski”.
2. Partycjonowanie: „Zainstaluj obok” i ustaw suwak, albo „Zastąp partycję” na nieprzydzielonym miejscu, albo wybierz osobny SSD.
3. NIE wybieraj „Wymaż dysk”, jeśli Windows jest na tym samym dysku.
4. Pulpit: KDE Plasma. Bootloader: zostaw proponowany. Utwórz użytkownika z mocnym hasłem.
5. Przed kliknięciem „Instaluj” przeczytaj podsumowanie: która partycja zostanie sformatowana? Na pewno nie C:?
### Krok 3
1. Uruchom ponownie i wyjmij pendrive. Powinno pojawić się menu z CachyOS i Windowsem.
2. Uruchom Windows: jeśli prosi o klucz BitLocker, wpisz go z notatki. Potem włącz z powrotem ochronę BitLocker.
3. Jeśli Windowsa nie ma w menu: sprawdź wiki CachyOS (dual boot) albo ustaw kolejność w UEFI i użyj klawisza menu startowego.
### Krok 4
1. W CachyOS otwórz terminal (Konsole) i wpisz `sudo pacman -Syu` → potwierdź `Y`.
2. Zrozum komendę: `sudo` = uruchom jako administrator, `pacman` = menedżer pakietów, `-S` = synchronizuj, `y` = odśwież bazę, `u` = aktualizuj wszystko.
3. Uruchom ponownie, jeśli zaktualizowało się jądro (`linux-cachyos`).
### Źródła
- docs: CachyOS Wiki | https://wiki.cachyos.org
- docs: pacman (ArchWiki) | https://wiki.archlinux.org/title/Pacman
- film: Instalacja CachyOS krok po kroku | https://www.youtube.com/results?search_query=cachyos+install+dual+boot+windows
### Zapamiętaj
- `sudo pacman -Syu` aktualizuje cały system. Rób to regularnie, nie instaluj pakietów bez aktualizacji (partial upgrade psuje Arch).
- BitLocker może poprosić o klucz po zmianach w bootowaniu — to normalne, nie awaria.
### Zanotuj
- Wybrany bootloader, układ partycji (zrzut z KDE Partition Manager), co nie działało w trybie live i jak to naprawiłeś.
### Pojęcia
- Tryb live — system uruchomiony z pendrive'a, bez instalacji na dysku.
- Bootloader — program, który przy starcie komputera pozwala wybrać system.
- pacman — menedżer pakietów Arch Linuxa i CachyOS.
- sudo — uruchomienie komendy z uprawnieniami administratora.
### Pytania
- zamknięte: Której opcji partycjonowania NIE wybierasz, gdy Windows jest na tym samym dysku?
  - „Wymaż dysk” *
  - „Zainstaluj obok”
  - „Zastąp partycję” na nieprzydzielonym miejscu
  - Osobny dysk SSD
  - wyjaśnienie: „Wymaż dysk” kasuje cały dysk razem z Windowsem i Twoimi plikami.
  - po: Krok 2
- zamknięte: Po instalacji Linuxa Windows prosi o klucz BitLocker. Co to znaczy?
  - To normalne po zmianach w bootowaniu — wpisujesz klucz z notatki *
  - Dysk Windowsa jest uszkodzony
  - Linux zaszyfrował dysk Windowsa
  - Trzeba przeinstalować Windowsa
  - po: Krok 3
- komenda: Jaką komendą zaktualizujesz cały system CachyOS?
  - odpowiedź: sudo pacman -Syu
  - wyjaśnienie: `-S` synchronizuj, `y` odśwież bazę pakietów, `u` zaktualizuj wszystko.
  - po: Krok 4
- otwarte: Dlaczego na CachyOS (Arch) nie instalujesz pakietów bez aktualizacji całego systemu?
  - odpowiedź: Bo częściowa aktualizacja (partial upgrade) miesza nowe pakiety ze starymi bibliotekami i może popsuć system. Najpierw `sudo pacman -Syu`.

## Czw: Gry na Linuxie
cel: Steam z Protonem działa, wiesz, jak sprawdzić i poprawić gry, które nie startują.
### Krok 1
1. Zainstaluj Steam: `sudo pacman -S steam` (albo przez „CachyOS Hello” → pakiety do gier).
2. Uruchom Steam → Ustawienia → Zgodność → włącz „Steam Play dla wszystkich pozostałych tytułów”.
3. Zrozum: Proton to warstwa zgodności (oparta na Wine), która tłumaczy wywołania Windows na Linuxa.
### Krok 2
1. Zainstaluj Black Desert ze Steama i uruchom. Zapisz wersję Protona, z którą działa.
2. Jeśli nie startuje: prawy klik na grze → Właściwości → Zgodność → wymuś inną wersję Protona.
### Krok 3
1. Zainstaluj ProtonUp-Qt: `paru -S protonup-qt` albo przez Discover (Flatpak).
2. Dodaj najnowszy GE-Proton → uruchom ponownie Steam → wybierz GE-Proton w zgodności gry.
### Krok 4
1. Otwórz [ProtonDB](https://www.protondb.com) i wyszukaj Black Desert. Przeczytaj najnowsze raporty i opcje uruchamiania.
2. Opcje uruchamiania wpisujesz w Steam: Właściwości → Ogólne → „Opcje uruchamiania”.
### Źródła
- strona: ProtonDB | https://www.protondb.com
- narzędzie: ProtonUp-Qt | https://davidotek.github.io/protonup-qt/
- docs: Steam (ArchWiki) | https://wiki.archlinux.org/title/Steam
### Zapamiętaj
- Gry z anty-cheatem bywają zablokowane na Linuxie — zawsze sprawdź ProtonDB przed zakupem.
- GE-Proton zawiera poprawki, których nie ma jeszcze w oficjalnym Protonie.
### Zanotuj
- Która wersja Protona działa z Twoimi grami i jakie opcje uruchamiania wpisałeś.
### Pojęcia
- Proton — warstwa zgodności Steama oparta na Wine; tłumaczy wywołania Windows na Linuxa.
- GE-Proton — wersja Protona z poprawkami, których nie ma jeszcze w oficjalnym.
- ProtonDB — baza raportów graczy o tym, jak gry działają na Linuxie.
### Pytania
- zamknięte: Czym jest Proton?
  - Warstwą zgodności opartą na Wine, która tłumaczy wywołania Windows na Linuxa *
  - Emulatorem całego komputera z Windowsem
  - Sterownikiem karty graficznej
  - Osobną wersją Steama tylko na Linuxa
  - po: Krok 1
- zamknięte: Co sprawdzasz przed zakupem gry z anty-cheatem?
  - Raporty w ProtonDB *
  - Wersję jądra Linuxa
  - Wolne miejsce na dysku
  - Czy gra działa w trybie live
  - wyjaśnienie: Gry z anty-cheatem bywają zablokowane na Linuxie. ProtonDB pokazuje aktualne zgłoszenia graczy.
  - po: Krok 4
- otwarte: Gra nie startuje z domyślnym Protonem. Co robisz po kolei?
  - odpowiedź: Wymuszam inną wersję Protona (Właściwości → Zgodność), dodaję GE-Proton przez ProtonUp-Qt i sprawdzam w ProtonDB raporty oraz opcje uruchamiania.

## Pt: Laboratorium: VirtualBox + Kali
cel: Masz Kali Linux w maszynie wirtualnej i snapshot, do którego wrócisz po każdym „zepsuciu”.
### Krok 1
1. Zainstaluj VirtualBox: `sudo pacman -S virtualbox virtualbox-host-dkms linux-cachyos-headers` (nagłówki muszą pasować do jądra: `uname -r`).
2. Dodaj się do grupy: `sudo usermod -aG vboxusers $USER`, wyloguj się i zaloguj.
3. Jeśli VirtualBox mówi, że VT-x/AMD-V jest zajęte przez inny hiperwizor: to KVM. Rozwiązanie w ArchWiki (VirtualBox → „KVM”).
4. Sprawdź w UEFI, że wirtualizacja (Intel VT-x / AMD SVM) jest włączona.
### Krok 2
1. Wejdź na [kali.org/get-kali](https://www.kali.org/get-kali/) → „Virtual Machines” → pobierz obraz dla VirtualBox (`.7z`).
2. Rozpakuj: `sudo pacman -S 7zip` (albo `p7zip`), potem `7z x kali-linux-*.7z`.
3. Kliknij dwa razy plik `.vbox` (albo VirtualBox → Maszyna → Dodaj). Daj maszynie min. 4 GB RAM i 2 rdzenie.
4. Uruchom, zaloguj się `kali` / `kali`, zmień hasło komendą `passwd`, zaktualizuj: `sudo apt update && sudo apt full-upgrade -y`.
### Krok 3
1. Wyłącz Kali. VirtualBox → maszyna → Migawki → „Zrób migawkę” → nazwa „czysty”.
2. Zrozum: snapshot to zapis stanu dysku. Gdy zepsujesz Kali (zdarzy się!), przywracasz „czysty” w 10 sekund.
### Źródła
- docs: Kali w VirtualBox | https://www.kali.org/docs/virtualization/import-premade-virtualbox/
- docs: VirtualBox (ArchWiki) | https://wiki.archlinux.org/title/VirtualBox
- film: Kali Linux w VirtualBox | https://www.youtube.com/results?search_query=kali+linux+virtualbox+prebuilt+image+setup
### Zapamiętaj
- Atakujemy tylko z maszyny wirtualnej i tylko cele, na które mamy zgodę (laby, CTF, własne maszyny).
- Snapshot „czysty” + regularne aktualizacje = zawsze działające laboratorium.
### Zanotuj
- Parametry VM (RAM, CPU, sieć NAT), nowe hasło zapisane w menedżerze haseł, jak przywrócić snapshot.
### Pojęcia
- Maszyna wirtualna — komputer uruchomiony jako program wewnątrz Twojego systemu.
- Snapshot (migawka) — zapis stanu maszyny, do którego wracasz jednym kliknięciem.
- Hiperwizor — program, który uruchamia maszyny wirtualne (np. VirtualBox, KVM).
- VT-x / AMD-V — sprzętowa obsługa wirtualizacji w procesorze, włączana w UEFI.
### Pytania
- komenda: Jak dodasz swoje konto do grupy `vboxusers`?
  - odpowiedź: sudo usermod -aG vboxusers $USER
  - wyjaśnienie: `-a` dopisuje do grupy bez usuwania z innych, `-G` podaje grupy dodatkowe. Potem wyloguj się i zaloguj.
  - po: Krok 1
- zamknięte: Po co robisz snapshot „czysty”?
  - Żeby po zepsuciu Kali wrócić do działającego stanu w kilka sekund *
  - Żeby przyspieszyć maszynę
  - Żeby zaszyfrować dysk maszyny
  - Żeby Kali aktualizowało się samo
  - po: Krok 3
- zamknięte: VirtualBox pisze, że VT-x/AMD-V jest zajęte przez inny hiperwizor. Co to zwykle jest?
  - KVM *
  - BitLocker
  - Secure Boot
  - Proton
  - wyjaśnienie: KVM to hiperwizor wbudowany w jądro Linuxa. Rozwiązanie opisuje ArchWiki (VirtualBox → „KVM”).
- otwarte: Skąd i co wolno Ci atakować?
  - odpowiedź: Tylko z maszyny wirtualnej i tylko cele, na które masz zgodę: laby, CTF-y i własne maszyny.
- zadanie: Otwórz ustawienia maszyny Kali → Sieć → Karta 1. Jaki tryb sieci jest ustawiony?
  - odpowiedź: NAT
  - format: nazwa trybu tak, jak pokazuje VirtualBox (np. „Mostkowana karta sieciowa”)
  - wyjaśnienie: NAT oznacza, że Kali wychodzi do internetu przez Twój komputer, ale urządzenia w Twojej sieci domowej go nie widzą. Na start to bezpieczny wybór.
  - po: Krok 2
### Podpowiedzi
- Krok 1
  - kierunek: Jeśli maszyna nie startuje, winny jest zwykle moduł jądra albo inny hiperwizor, a nie sama Kali.
  - narzędzie: `uname -r` (wersja jądra) i ArchWiki, sekcja VirtualBox → KVM.
  - komenda: `sudo pacman -S virtualbox virtualbox-host-dkms linux-cachyos-headers`, potem restart komputera.
  - rozwiązanie: Nagłówki jądra muszą pasować do `uname -r`. Gdy VT-x/AMD-V jest „zajęte”, KVM trzyma wirtualizację — zrób to, co opisuje ArchWiki (wyłączenie modułu KVM na czas pracy z VirtualBoxem). Brak opcji 64-bit = wirtualizacja wyłączona w UEFI.
- Krok 2
  - kierunek: Obraz z kali.org jest gotową maszyną — nie instalujesz systemu, tylko go importujesz.
  - narzędzie: `7z` do rozpakowania, potem plik `.vbox`.
  - komenda: `7z x kali-linux-*.7z`
  - rozwiązanie: Po rozpakowaniu kliknij dwa razy plik `.vbox` (albo Maszyna → Dodaj). Zaloguj się `kali` / `kali` i od razu zmień hasło (`passwd`).
### Omówienie
- Masz osobne laboratorium: wszystko, co zepsujesz albo uruchomisz w Kali, zostaje w maszynie wirtualnej.
- Snapshot „czysty” to Twój przycisk „cofnij” — wracasz do niego po każdej poważnej awarii.
- Domyślne hasło `kali` zna cały świat. Zmieniasz je od razu — to ta sama zasada, którą później będziesz wykorzystywać na celach (domyślne hasła).

## Sob: Konta i społeczności
cel: Masz konta na platformach do nauki, zabezpieczone 2FA, i wiesz, gdzie pytać o pomoc.
### Krok 1
1. Zainstaluj menedżer haseł (Bitwarden albo KeePassXC: `sudo pacman -S keepassxc`) i generuj w nim hasła do wszystkich kont.
2. Załóż konto na [TryHackMe](https://tryhackme.com) (plan darmowy). Przejdź pierwszy pokój powitalny.
### Krok 2
1. Załóż konto w [PortSwigger Web Security Academy](https://portswigger.net/web-security) — to główne darmowe źródło do etapu 2.
### Krok 3
1. Załóż konto na [Hack The Box](https://app.hackthebox.com). Zajrzyj do „Starting Point” (darmowy Tier 0).
### Krok 4
1. Konto HTB Academy jest opcjonalne (darmowe). Nie kupujesz tam abonamentu — jedyny płatny abonament w planie to TryHackMe Premium od tygodnia 25.
### Krok 5
1. Załóż [GitHub](https://github.com) i od razu włącz 2FA (Settings → Password and authentication).
2. Wygeneruj klucz SSH w CachyOS: `ssh-keygen -t ed25519 -C "github"` i dodaj `~/.ssh/id_ed25519.pub` w GitHub → Settings → SSH keys. Test: `ssh -T git@github.com`.
### Krok 6
1. Załóż konto na [Intigriti](https://www.intigriti.com) jako researcher. Na razie tylko przeczytaj, czym jest program VDP i bug bounty.
### Krok 7
1. Dołącz do serwerów Discord TryHackMe i Hack The Box (linki znajdziesz na ich stronach głównych w stopce).
2. Przeczytaj zasady kanałów z pomocą: pytaj o podpowiedź, nie o rozwiązanie, i opisuj, co już sprawdziłeś.
### Źródła
- narzędzie: Bitwarden | https://bitwarden.com
- narzędzie: KeePassXC | https://keepassxc.org
- docs: Klucze SSH na GitHubie | https://docs.github.com/en/authentication/connecting-to-github-with-ssh
### Zapamiętaj
- Każde konto: unikalne hasło z menedżera + 2FA.
- Dobre pytanie na Discordzie: co robię, co już sprawdziłem, czego się spodziewałem, co dostałem.
### Zanotuj
- Lista kont (bez haseł) i które mają 2FA.
### Pojęcia
- 2FA — logowanie dwoma składnikami: hasło + kod z aplikacji albo klucz sprzętowy.
- Menedżer haseł — sejf, który generuje i pamięta unikalne hasła do każdego konta.
- Klucz SSH — para kluczy: prywatny zostaje u Ciebie, publiczny dajesz serwerowi.
- VDP — program zgłaszania podatności, zwykle bez nagród pieniężnych.
### Pytania
- zamknięte: Który plik wklejasz na GitHubie w „SSH keys”?
  - `~/.ssh/id_ed25519.pub` *
  - `~/.ssh/id_ed25519`
  - `~/.ssh/known_hosts`
  - `~/.ssh/config`
  - wyjaśnienie: `.pub` to klucz publiczny. Prywatny (bez `.pub`) nigdy nie opuszcza Twojego komputera.
  - po: Krok 5
- komenda: Jak wygenerujesz klucz SSH typu ed25519 z komentarzem „github”?
  - odpowiedź: ssh-keygen -t ed25519 -C "github"
  - akceptuj: ssh-keygen -t ed25519 -C github || ssh-keygen -C "github" -t ed25519
- komenda: Jak sprawdzisz, czy GitHub przyjmuje Twój klucz SSH?
  - odpowiedź: ssh -T git@github.com
- otwarte: Jak wygląda dobre pytanie o pomoc na Discordzie?
  - odpowiedź: Piszę, co robię, co już sprawdziłem, czego się spodziewałem i co dostałem. Proszę o podpowiedź, nie o rozwiązanie.

## Ndz: Notatki i plan
cel: Masz vault na notatki w Gicie, profil GitHub z README, plan tygodnia 1 i stały przelew na egzamin.
### Krok 1
1. Zainstaluj Obsidian: `sudo pacman -S obsidian` (albo Flatpak przez Discover).
2. Używasz Cyber Quest w przeglądarce, z logowaniem przez Google? Kroki 1–3 możesz odhaczyć bez robienia: notatki są już na Twoim koncie, a kopię pobierzesz w „Notatki” jako ZIP.
### Krok 2
1. W Obsidianie „Otwórz folder jako vault” i wskaż folder `vault` z katalogu Cyber Quest (albo w Cyber Quest → Ustawienia wpisz ścieżkę do swojego vaulta).
2. Sprawdź, że widzisz foldery 00-Dziennik, 10-Pojecia, 20-Sciagi, 30-Writeupy, 40-Bug-bounty. Brakujące utwórz.
### Krok 3
1. Na GitHubie utwórz PRYWATNE repo `notatki-cyber` (bez README).
2. W Cyber Quest kliknij „Commit” → „git init”, a potem w terminalu w folderze vaulta: `git remote add origin git@github.com:TWOJ_LOGIN/notatki-cyber.git`, `git branch -M main`, `git push -u origin main`.
3. Od teraz: przycisk „Commit” zapisuje zmiany, a `git push` wysyła je na GitHub (rób to raz dziennie).
### Krok 4
1. Utwórz PUBLICZNE repo o nazwie dokładnie takiej jak Twój login — jego README pokazuje się na profilu.
2. Napisz 5 zdań: kim jesteś, czego się uczysz (pentesting), co publikujesz (writeupy, narzędzia), jak się skontaktować.
### Krok 5
1. Otwórz Plan → Etap 1 → Tydzień 1 i przeczytaj cele lekcji.
2. Wpisz do kalendarza 7 sesji (60 min w dni robocze, 120 min w weekend).
### Krok 6
1. W banku ustaw zlecenie stałe ~170 zł miesięcznie na osobne subkonto „Egzamin”. Do tygodnia 53 uzbierasz ok. 500 USD na voucher PNPT (egzamin + 12 miesięcy kursów TCM) bez jednorazowego wydatku z bieżącego budżetu.
2. Cenę sprawdź na stronie certyfikatu — TCM daje 20% zniżki m.in. studentom, więc jeśli studiujesz, odkładana kwota może być mniejsza.
### Meta rynku (co się opłaca umieć — 2026/2027)
1. Cel nr 1 zostaje: junior pentester. Trzon planu (web + API, Active Directory, raport, PNPT) pokrywa prawdziwe oferty juniorskie, więc go nie zmieniamy. To jest Twoja „meta”.
2. Ofert czysto juniorskich pentesterskich jest mało (ok. 4–5% rynku). Dlatego od ok. tygodnia 31 (po Security+) aplikujesz DWUTOROWO: na junior pentester ORAZ na SOC analityk / detection. SOC to dziś najszersze wejście do zawodu i te same oferty wracają co miesiąc.
3. Dlatego w tle, w piątkowym bloku „Film / luźna nauka”, dokładamy małe dawki pod SOC (nie zabierają czasu z trzonu): SIEM i proste zapytania (Splunk SPL, Microsoft Sentinel / KQL), czytanie logów Windows (np. 4625 — nieudane logowanie), MITRE ATT&CK jako wspólny język, analiza phishingu.
4. Chmura i tożsamość rosną najszybciej (AWS/Azure, Microsoft Entra ID, logowanie OAuth/OIDC/SAML, Conditional Access). Zrób darmowe podstawy — dużo ofert tego wymaga, a mało kandydatów to ma.
5. AI to narzędzie, nie zagrożenie dla juniora: automaty przejmują proste skanowanie, więc liczy się łączenie błędów, logika biznesowa, raport i SPRAWDZANIE tego, co wypluwa AI. Umiejętność „używam AI i weryfikuję wynik” wpisz do CV.
6. Kontekst prawny PL/UE, który pojawia się w ogłoszeniach: dyrektywa NIS2 i polska ustawa o KSC (zgłoszenia incydentów 24 h / 72 h, podmioty kluczowe i ważne). Wystarczy rozumieć, o co chodzi — to przewaga na rozmowie.
7. Certyfikaty wg realnego zwrotu: Security+ (filtr HR, tydz. 30) → PNPT (praktyka pentestu, tydz. 64) → dopiero później, najlepiej z budżetu pracodawcy, OSCP albo CPTS. CISSP/CISM to certy dla seniorów — nie teraz.
8. Raz na kwartał wróć do tej listy i sprawdź, czy coś się przesunęło (nowe wymagania w ogłoszeniach, nowe narzędzia). Rynek to żywa meta.
### Źródła
- narzędzie: Obsidian | https://obsidian.md
- docs: README profilu GitHub | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme
- docs: Pro Git (darmowa książka) | https://git-scm.com/book/pl/v2
- strona: justjoin.it — oferty „security”, poziom junior (sprawdzaj realne wymagania) | https://justjoin.it/job-offers/all-locations/security?experience-level=junior
- docs: CompTIA Security+ SY0-801 — zakres egzaminu | https://www.comptia.org/en-us/certifications/security/v8/
- docs: Microsoft Entra ID — podstawy tożsamości w chmurze | https://learn.microsoft.com/en-us/entra/fundamentals/what-is-entra
- docs: MITRE ATT&CK — wspólny język technik ataku | https://attack.mitre.org/
- strona: NIS2 / ustawa o KSC — po co to w ogłoszeniach | https://www.gov.pl/web/cyfryzacja/nowelizacja-ustawy-o-krajowym-systemie-cyberbezpieczenstwa-ksc---najwazniejsze-terminy
### Zapamiętaj
- Notatki w Gicie = historia nauki i backup. Repo z notatkami jest prywatne, repo z writeupami publiczne.
- Plan w kalendarzu działa lepiej niż „jak znajdę czas”.
### Zanotuj
- Adres repo z notatkami, link do profilu GitHub, godziny sesji na tydzień 1.
### Pojęcia
- Vault — folder z notatkami Markdown, który otwiera Obsidian.
- Repozytorium Git — folder z pełną historią zmian.
- Commit — zapisany punkt w historii repozytorium.
- Push — wysłanie commitów na serwer (np. GitHub).
### Pytania
- zamknięte: Które repozytorium ma być prywatne?
  - Repo z notatkami (`notatki-cyber`) *
  - Repo z README profilu
  - Repo z writeupami
  - Repo `narzedzia` ze skryptami
  - wyjaśnienie: Notatki mogą zawierać hasła z labów i szczegóły Twojego sprzętu. Writeupy i narzędzia są do pokazania.
  - po: Krok 3
- komenda: Jak pierwszy raz wyślesz gałąź `main` na GitHub, ustawiając śledzenie?
  - odpowiedź: git push -u origin main
  - akceptuj: git push --set-upstream origin main
- otwarte: Jak sprawić, żeby README pokazywało się na Twoim profilu GitHub?
  - odpowiedź: Utworzyć publiczne repo o nazwie dokładnie takiej jak login i napisać w nim README.
