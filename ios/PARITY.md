# Zakres aplikacji iPhone wobec wersji web

Logika (plan, XP, FSRS, sen, notatki, import, eksport) to ten sam kod JS, więc zachowanie jest wspólne. Tabela mówi, co ma własny ekran na telefonie.

| Obszar | Stan | Uwagi |
|---|---|---|
| Dziś: karta główna, plan dnia, cel, mało energii, wznowienie timera | jest | |
| Kurs: etapy, tygodnie, lekcje, utrwalenie, powtórka tygodnia | jest | etap otwiera się na osobnym ekranie |
| Mapa umiejętności, Meta | jest | |
| Lekcje wszystkich dni, laby, podpowiedzi, źródła, słowniczek w tekście | jest | punkt po punkcie albo jako lista |
| Pytania w lekcji, utrwalenie, rozgrzewka, ćwiczenie tematu | jest | |
| Powtórki FSRS, prognoza, limit nowych | jest | |
| Przed snem i rano | jest | także z powiadomienia, nad otwartym arkuszem albo lekcją, bez utraty wpisywanego tekstu |
| Notatki: foldery, szukanie, tagi, edycja, zmiana nazwy, powiązanie z dniem, kosz | jest | podgląd i edycja osobno, bez podziału ekranu |
| Import i eksport notatek (ZIP, .md, folder) | jest | |
| Dziennik, prompt do AI | jest | |
| Słowniczek i ściąga tygodnia | jest | |
| Postęp, najsłabsze tematy, tygodnie, kalendarz, tempo | jest | |
| Czas nauki: wykres, wpisy, poprawianie, dodawanie ręczne | jest | |
| Odznaki, poziomy, bossy, łupy, portfolio | jest | |
| Timer lekcji i stoper | jest | liczone z czasu startu, działają przy zablokowanym telefonie |
| Edytor planu, treść lekcji, import i eksport planu | jest | kolejność zmienia się przyciskiem „Edytuj” |
| Pauza, cel, seria, daty egzaminów, motyw | jest | |
| Pełna kopia ZIP w obie strony | jest | ten sam format co web |
| Konto i synchronizacja w tle | jest | wymaga identyfikatora klienta iOS, patrz `ios/README.md` |
| Wzorce wyglądu | jest | skrócone |
| Wielkość tekstu | inaczej | tylko z ustawień iPhone’a (Dynamic Type); wielkość ustawiona w wersji web tu nie działa |
| Dźwięki | inaczej | wibracje; dźwięk tylko w powiadomieniach |
| Konfetti i efekt „glitch” | nie ma | nagrody są na spokojnym ekranie końcowym |
| Commit notatek do gita, link dla telefonu, skrót KDE, zamykanie serwera | nie dotyczy | funkcje wersji na komputerze |
| Widżety, zegarek, iPad | nie ma | web też ich nie ma |

## Sprawdzone automatycznie

- Zgodność odpowiedzi silnika z wersją web, synchronizacja na udawanym i emulowanym Firestore: `ios/tools/tests`.
- Zapis na dysk, kopie, ZIP, logowanie (z udawanym serwerem): `ios/Core/Tests` (Linux i macOS).
- Budowanie na symulator i na iPhone'a (niepodpisany IPA), testy jednostkowe i 6 dróg w symulatorze iOS 27: `.github/workflows/ios.yml`. Drogi: lekcja z notatką i ponownym uruchomieniem, przed snem i rano, powrót z fragmentu lekcji do quizu, notatka + edytor planu + ustawienia + pełna kopia ZIP, sesja z powiadomienia nad otwartym arkuszem (samo dotknięcie jest udawane sygnałem testowym), audyt dostępności pięciu zakładek (opisy, pola dotyku).

## Niesprawdzone

- Fizyczny telefon: instalacja, podpis darmowym Apple ID, odczyt daty wygaśnięcia, powiadomienia, timer przy zablokowanym ekranie.
- Prawdziwe logowanie Google i synchronizacja z produkcyjną bazą: potrzebny jest identyfikator klienta iOS.
- Bez testu w symulatorze: wczytanie kopii, import notatek i planu z pliku, wpisy czasu, portfolio, dziennik. Logika pod nimi ma testy, ekrany nie.
- Wygląd ekranów: zrzuty powstają w CI (artefakt `zrzuty-ekranu`), ale nikt ich jeszcze nie obejrzał.
