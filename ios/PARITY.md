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
| Przed snem i rano | jest | także z powiadomienia |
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
| Wielkość tekstu | inaczej | z ustawień iPhone’a (Dynamic Type) |
| Dźwięki | inaczej | wibracje; dźwięk tylko w powiadomieniach |
| Konfetti i efekt „glitch” | nie ma | nagrody są na spokojnym ekranie końcowym |
| Commit notatek do gita, link dla telefonu, skrót KDE, zamykanie serwera | nie dotyczy | funkcje wersji na komputerze |
| Widżety, zegarek, iPad | nie ma | web też ich nie ma |

## Sprawdzone automatycznie

- Zgodność odpowiedzi silnika z wersją web, synchronizacja na udawanym i emulowanym Firestore: `ios/tools/tests`.
- Zapis na dysk, kopie, ZIP, logowanie (z udawanym serwerem): `ios/Core/Tests` (Linux i macOS).
- Budowanie, testy jednostkowe i główne drogi w symulatorze: `.github/workflows/ios.yml`.

## Niesprawdzone

- Prawdziwe logowanie Google i synchronizacja z produkcyjną bazą: potrzebny jest identyfikator klienta iOS.
- Instalacja na fizycznym telefonie, powiadomienia i podpis z darmowym Apple ID.
