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

## Ndz: Notatki i plan
cel: Masz vault na notatki w Gicie, profil GitHub z README, plan tygodnia 1 i stały przelew na egzamin.
### Krok 1
1. Zainstaluj Obsidian: `sudo pacman -S obsidian` (albo Flatpak przez Discover).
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
1. W banku ustaw zlecenie stałe ~80–90 zł miesięcznie na osobne subkonto „Egzamin”. Do tygodnia 60 uzbierasz na egzamin PT1 bez jednorazowego wydatku.
### Źródła
- narzędzie: Obsidian | https://obsidian.md
- docs: README profilu GitHub | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme
- docs: Pro Git (darmowa książka) | https://git-scm.com/book/pl/v2
### Zapamiętaj
- Notatki w Gicie = historia nauki i backup. Repo z notatkami jest prywatne, repo z writeupami publiczne.
- Plan w kalendarzu działa lepiej niż „jak znajdę czas”.
### Zanotuj
- Adres repo z notatkami, link do profilu GitHub, godziny sesji na tydzień 1.
