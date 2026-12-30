# Cyber Quest na iPhone’a

Natywna aplikacja. Działa bez komputera, bez internetu i bez konta.

## Instalacja z darmowym Apple ID

1. Na GitHubie otwórz **Actions → iOS**, wybierz ostatnie udane uruchomienie z gałęzi `ios-app` i pobierz **CyberQuest-IPA**. Trzeba być zalogowanym. Uruchomienie anulowane (GitHub nie zawsze ma wolny komputer z macOS) nie ma pliku, wtedy weź wcześniejsze. Rozpakuj ZIP; w środku jest `CyberQuest-unsigned.ipa`.
2. Zainstaluj na komputerze program do podpisywania, np. [Sideloadly](https://sideloadly.io) albo [AltStore](https://altstore.io).
3. Podłącz iPhone’a kablem i potwierdź „Ufaj temu komputerowi”.
4. Wskaż plik IPA i podpisz go swoim Apple ID. Hasło podajesz tylko temu programowi, nigdy tej aplikacji.
5. Na iPhonie włącz **Ustawienia → Prywatność i ochrona → Tryb dewelopera** i uruchom telefon ponownie. Pozycja pojawia się po pierwszej próbie instalacji.
6. Wejdź w **Ustawienia → Ogólne → VPN i zarządzanie urządzeniem** i zaufaj swojemu Apple ID.

Darmowy podpis działa 7 dni. Potem zainstaluj IPA jeszcze raz **na wierzch**, tym samym Apple ID. Nie usuwaj aplikacji, bo razem z nią znikną dane. Datę wygaśnięcia widać w Ustawieniach aplikacji, a w ostatniej dobie przypomina o niej ekran „Dziś” (i powiadomienie, jeśli zgodzisz się na powiadomienia). Pełną kopię zrobisz w Ustawieniach → Dane.

## Połączenie z kontem (opcjonalne)

1. W [konsoli Firebase](https://console.firebase.google.com) otwórz projekt Cyber Quest → ustawienia projektu → **Dodaj aplikację → iOS**.
2. Jako identyfikator pakietu wpisz `app.cyberquest.ios`. Pozostałe pola pomiń.
3. Pobierz `GoogleService-Info.plist` i przenieś go na telefon (np. przez iCloud Drive).
4. W aplikacji: **Dziś → Ustawienia → Konto → Wczytaj GoogleService-Info.plist**, potem **Zaloguj przez Google**.

Plik nie zawiera haseł, ale nie dodawaj go do repozytorium. Aplikacja bierze z niego tylko `CLIENT_ID`; można go też wkleić ręcznie.

## Budowanie

```
ios/tools/prepare.sh
cd ios && xcodegen
```

Testy: `swift test --package-path ios/Core` oraz `node --test ios/tools/tests/engine.test.mjs`.
