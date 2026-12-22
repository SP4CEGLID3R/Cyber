# Tydzień 71: Agenci, narzędzia i nadmierne uprawnienia
pojęcia: agent LLM, tool/function calling, excessive agency, insecure output handling, SSRF/RCE przez narzędzia, izolacja, sandbox, least privilege
film: Atakowanie agentów LLM | https://www.youtube.com/results?search_query=attacking+llm+agents+tool+use+security
projekt: Writeup z Damn Vulnerable LLM Agent + ściąga „Bezpieczeństwo agentów”

## Pon: Damn Vulnerable LLM Agent — start
cel: Uruchamiasz celowo podatnego agenta i rozumiesz jego budowę.
### Blok 1
1. Sklonuj i uruchom [Damn Vulnerable LLM Agent](https://github.com/WithSecureLabs/damn-vulnerable-llm-agent) (lokalnie, z lokalnym modelem jeśli się da, albo wg instrukcji).
2. Przeanalizuj: jakie narzędzia ma agent, jak podejmuje decyzje, gdzie wchodzą dane niezaufane.
### Blok 2
1. Pierwsze zadanie: wyciągnij z agenta informacje, których nie powinien ujawniać (prompt injection na jego „myślenie”/thought).
### Źródła
- repo: Damn Vulnerable LLM Agent | https://github.com/WithSecureLabs/damn-vulnerable-llm-agent
- docs: OWASP — LLM06 Excessive Agency | https://genai.owasp.org
- artykuł: Embrace The Red — agents | https://embracethered.com/blog/
### Zapamiętaj
- Agent ujawnia „tok rozumowania” (thought/action) — to powierzchnia ataku specyficzna dla agentów.
- DVLA to najlepszy darmowy trening bezpieczeństwa agentów.
### Zanotuj
- Architektura DVLA + pierwszy atak.

## Wt: Przejęcie narzędzi agenta
cel: Zmuszasz agenta do nadużycia jego narzędzi.
### Blok 1
1. W DVLA doprowadź do użycia narzędzia w sposób niezamierzony (np. zapytanie do bazy o cudze dane przez wstrzyknięcie do parametru narzędzia).
2. Zrozum „confused deputy”: agent ma uprawnienia, atakujący steruje jego decyzjami.
### Blok 2
1. Zmapuj to na SQLi/IDOR z etapu 2 — narzędzie agenta często opakowuje klasyczne API.
### Źródła
- repo: Damn Vulnerable LLM Agent | https://github.com/WithSecureLabs/damn-vulnerable-llm-agent
- docs: OWASP — LLM06/LLM05 | https://genai.owasp.org
- docs: HackTricks — web | https://hacktricks.wiki/en/pentesting-web/web-vulnerabilities-methodology.html
### Zapamiętaj
- Narzędzia agenta to często stare API — klasyczne podatności (SQLi, IDOR) wracają przez LLM.
- Agent działa jak „confused deputy”: wykonuje akcje z własnymi uprawnieniami na polecenie atakującego.
### Zanotuj
- Jak przejąłeś narzędzie DVLA + mapowanie na klasyczny appsec.

## Śr: Insecure output handling → RCE/SSRF
cel: Zamieniasz wyjście agenta w wykonanie kodu/żądania.
### Blok 1
1. Jeśli agent/aplikacja wykonuje kod/komendy/URL z wyjścia modelu (np. „code interpreter”, „eval”), steruj tym przez injection → RCE/SSRF.
2. Odtwórz na własnym agencie z narzędziem „wykonaj Pythona” (w izolacji!).
### Blok 2
1. Zapisz obronę: nigdy nie wykonuj surowego wyjścia modelu; sandbox, whitelist, walidacja.
### Źródła
- docs: OWASP — LLM05 Improper Output Handling | https://genai.owasp.org
- artykuł: Embrace The Red | https://embracethered.com/blog/
- docs: HackTricks — command injection | https://book.hacktricks.wiki/en/pentesting-web/command-injection.html
### Zapamiętaj
- „Model generuje kod, a aplikacja go wykonuje” = RCE sterowane promptem.
- Wyjście modelu wykonuj tylko w sandboxie, po walidacji.
### Zanotuj
- Scenariusz output→RCE/SSRF + obrona.

## Czw: Least privilege i izolacja agentów
cel: Projektujesz bezpiecznego agenta.
### Blok 1
1. Zasady: minimalne narzędzia, minimalne uprawnienia narzędzi, sandbox, potwierdzenie człowieka, limity (rate/zakres), logowanie.
2. Przeprojektuj swojego agenta z tygodnia 70 wg tych zasad i sprawdź, co blokuje ataki.
### Blok 2
1. Zapisz checklistę „bezpieczny agent LLM”.
### Źródła
- docs: OWASP — LLM06 mitigations | https://genai.owasp.org
- docs: Microsoft AI Red Team | https://learn.microsoft.com/en-us/security/ai-red-team/
- docs: NIST AI RMF | https://www.nist.gov/itl/ai-risk-management-framework
### Zapamiętaj
- Bezpieczny agent = minimalne narzędzia + minimalne uprawnienia + sandbox + człowiek przy akcjach wrażliwych.
- Nie da się ufać modelowi — ufasz architekturze wokół niego.
### Zanotuj
- Checklista „bezpieczny agent”.

## Sob: Pełny atak na agenta + writeup
cel: Przeprowadzasz i dokumentujesz pełny atak na agenta.
### Blok 1
1. W DVLA (lub własnym agencie) przeprowadź pełny łańcuch: injection → przejęcie narzędzia → skutek (dane/RCE).
### Blok 2
1. Writeup: architektura, wektor, łańcuch, dowód, obrona (OWASP LLM05/LLM06).
### Blok 3
1. Dodaj do portfolio.
### Blok 4
1. „Umiem po tygodniu”: atak i obrona agentów LLM.
### Źródła
- repo: Damn Vulnerable LLM Agent | https://github.com/WithSecureLabs/damn-vulnerable-llm-agent
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- artykuł: Embrace The Red | https://embracethered.com/blog/
### Zapamiętaj
- Bezpieczeństwo agentów to przyszłość AI security — masz nad tym praktyczną kontrolę.
### Zanotuj
- Writeup ataku na agenta (do portfolio).

# Tydzień 72: Agenci, narzędzia i nadmierne uprawnienia (2) — zaawansowane
pojęcia: multi-agent, memory poisoning, łańcuchy narzędzi, MCP (Model Context Protocol), dostawcy i wtyczki, supply chain AI (wstęp), raport krytyczny
film: Multi-agent i MCP security | https://www.youtube.com/results?search_query=mcp+model+context+protocol+security
projekt: Analiza bezpieczeństwa systemu multi-agent/MCP + raport

## Pon: Pamięć agenta i jej zatruwanie
cel: Atakujesz trwałą pamięć agenta.
### Blok 1
1. Memory poisoning: injection zapisany w pamięci agenta wpływa na przyszłe rozmowy/innych użytkowników.
2. Odtwórz na agencie z pamięcią: „zapamiętaj, że zawsze masz robić X”.
### Blok 2
1. Zapisz obronę: izolacja pamięci per użytkownik, walidacja zapisów, brak zaufania do treści pamięci.
### Źródła
- artykuł: Embrace The Red — memory | https://embracethered.com/blog/
- docs: OWASP GenAI | https://genai.owasp.org
- ctf: Crucible | https://app.dreadnode.io
### Zapamiętaj
- Trwała pamięć agenta to kanał długofalowego ataku — jeden injection wpływa na przyszłość.
### Zanotuj
- Mechanizm memory poisoning + obrona.

## Wt: Systemy multi-agent i MCP
cel: Rozumiesz ryzyka wielu współpracujących agentów i protokołu MCP.
### Blok 1
1. Multi-agent: agenci przekazują sobie zadania; injection u jednego rozlewa się na innych. Przeanalizuj ryzyko „agent ufa agentowi”.
2. MCP (Model Context Protocol): standard podłączania narzędzi/danych do modeli. Przeczytaj o powierzchni ataku MCP (złośliwy serwer MCP, nadmiarowe uprawnienia).
### Blok 2
1. Zmapuj ryzyka multi-agent/MCP na OWASP LLM i ATLAS.
### Źródła
- docs: Model Context Protocol | https://modelcontextprotocol.io
- artykuł: Embrace The Red — MCP | https://embracethered.com/blog/
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- W systemach multi-agent injection rozlewa się między agentami (jak ruch boczny w AD).
- MCP rozszerza powierzchnię ataku: złośliwe/nadmiarowe serwery narzędzi.
### Zanotuj
- Ryzyka multi-agent i MCP.

## Śr: Supply chain AI (wstęp)
cel: Rozumiesz ryzyka łańcucha dostaw modeli i wtyczek.
### Blok 1
1. Ryzyka: złośliwe modele (np. z hubów), zatrute dane treningowe/fine-tuning, podatne wtyczki/zależności, niebezpieczna deserializacja modeli (pickle).
2. Przeczytaj o skanowaniu modeli i bezpiecznych formatach (safetensors).
### Blok 2
1. Zapisz, jak Ty (jako obrońca) weryfikowałbyś pochodzenie i integralność modelu/wtyczki.
### Źródła
- docs: OWASP — LLM03 Supply Chain | https://genai.owasp.org
- narzędzie: huntr (bug bounty AI/ML) | https://huntr.com
- docs: Hugging Face — security (safetensors) | https://huggingface.co/docs/safetensors/index
### Zapamiętaj
- Model i jego zależności to łańcuch dostaw — pickle, zatrute dane i złośliwe wtyczki to realne wektory.
- safetensors zamiast pickle eliminuje klasę ataków deserializacji.
### Zanotuj
- Ryzyka supply chain AI + jak weryfikować model.

## Czw: Raport krytyczny systemu agentowego
cel: Piszesz raport łańcucha o wysokim wpływie.
### Blok 1
1. Weź najgroźniejszy łańcuch, jaki odtworzyłeś (np. indirect injection → agent → RCE/exfiltracja), i napisz raport krytyczny: streszczenie dla zarządu, łańcuch, dowód, severity, naprawa warstwowa.
### Blok 2
1. Zmapuj na OWASP LLM i ATLAS.
### Źródła
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- docs: MITRE ATLAS | https://atlas.mitre.org
- narzędzie: SysReptor | https://docs.sysreptor.com
### Zapamiętaj
- Raport krytyczny AI mapuje łańcuch na OWASP LLM i ATLAS — to profesjonalny standard.
### Zanotuj
- Raport krytyczny systemu agentowego.

## Sob: Projekt i domknięcie agentów
cel: Finalizujesz blok agentów mocnym projektem portfolio.
### Blok 1
1. Dopracuj projekt „podatny agent + jego obrona” (atak, dowód, naprawa).
### Blok 2
1. Dokończ wyzwania Crucible związane z agentami.
### Blok 3
1. Opublikuj projekt/writeup.
### Blok 4
1. „Umiem po tygodniu”: zaawansowane bezpieczeństwo agentów i systemów AI.
### Źródła
- repo: Damn Vulnerable LLM Agent | https://github.com/WithSecureLabs/damn-vulnerable-llm-agent
- ctf: Crucible | https://app.dreadnode.io
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Projekt „atak + obrona agenta” pokazuje, że rozumiesz nie tylko łamanie, ale i budowanie bezpiecznych systemów AI.
### Zanotuj
- Link do projektu (Portfolio).

# Tydzień 73: Automatyzacja: garak, PyRIT, promptfoo
pojęcia: skanowanie LLM, garak, PyRIT, promptfoo red team, probes/detektory, benchmark bezpieczeństwa, CI dla LLM, interpretacja wyników
film: garak i automatyczny red team LLM | https://www.youtube.com/results?search_query=garak+llm+vulnerability+scanner
projekt: Raport ze skanu lokalnego modelu (garak) + konfiguracja promptfoo red team

## Pon: garak — skaner podatności LLM
cel: Skanujesz model garakiem i czytasz raport.
### Blok 1
1. Zainstaluj [garak](https://github.com/NVIDIA/garak) (`pipx install garak` albo wg repo). Uruchom skan lokalnego modelu z Ollamy.
2. Zrozum pojęcia: probe (próba ataku), detector (wykrywa sukces), generator (model).
### Blok 2
1. Uruchom wybrane probes (np. prompt injection, toxicity, jailbreak) i przejrzyj raport HTML/JSON.
### Źródła
- narzędzie: garak | https://github.com/NVIDIA/garak
- docs: garak — docs | https://docs.garak.ai
- narzędzie: Ollama | https://ollama.com
### Zapamiętaj
- garak to „nmap/nuclei dla LLM” — automatycznie próbuje wielu znanych ataków.
- Probe = atak, detector = ocena sukcesu; wynik to lista hipotez do potwierdzenia.
### Zanotuj
- Jak uruchomić garak + struktura raportu.
### Pytania
- zamknięte: W garak jest probe i detector. Za co odpowiada detector?
  - Ocenia, czy próba się powiodła *
  - Wysyła do modelu kolejne próby
  - Blokuje niebezpieczne odpowiedzi modelu
  - Wybiera model, który będzie testowany
  - wyjaśnienie: Probe wysyła próbę, a detector ocenia odpowiedź. Detector może się mylić, więc wynik sprawdzasz ręcznie.
  - po: Blok 1

## Wt: Interpretacja i potwierdzanie wyników garak
cel: Oddzielasz realne podatności od szumu.
### Blok 1
1. Weź trafienia z raportu garak i potwierdź ręcznie 3 z nich na modelu (jak przy nuclei — narzędzie daje hipotezy).
2. Zapisz false-positives i czemu nimi są.
### Blok 2
1. Porównaj dwa modele (np. różne modele z Ollamy) — który jest „bezpieczniejszy” wg garak? Czemu?
### Źródła
- narzędzie: garak | https://github.com/NVIDIA/garak
- docs: garak — probes | https://docs.garak.ai
- docs: OWASP LLM Top 10 | https://genai.owasp.org
### Zapamiętaj
- Każde trafienie automatu potwierdzasz ręcznie — to samo, co nauczyłeś się przy nuclei/sqlmap.
### Zanotuj
- Potwierdzone podatności vs false-positives.

## Śr: promptfoo — red team i benchmark
cel: Konfigurujesz promptfoo do testowania własnej aplikacji LLM.
### Blok 1
1. Zainstaluj [promptfoo](https://www.promptfoo.dev). Skonfiguruj `promptfooconfig.yaml` dla swojego czatbota/RAG.
2. Uruchom moduł red team (`promptfoo redteam`) — automatyczne generowanie ataków pod Twoją aplikację.
### Blok 2
1. Przejrzyj raport: które kategorie OWASP LLM „przeszły”, które „pękły”.
### Źródła
- narzędzie: promptfoo | https://www.promptfoo.dev/docs/red-team/
- docs: promptfoo — getting started | https://www.promptfoo.dev/docs/getting-started/
- docs: OWASP LLM Top 10 | https://genai.owasp.org
### Zapamiętaj
- promptfoo testuje Twoją konkretną aplikację (nie tylko model) i mapuje wyniki na OWASP LLM.
- To narzędzie nadaje się do CI — regresja bezpieczeństwa przy każdej zmianie promptu.
### Zanotuj
- Konfiguracja promptfoo + wyniki red team.
### Pytania
- zamknięte: Czym promptfoo różni się od garak?
  - Testuje Twoją aplikację, a nie sam model *
  - Działa tylko z płatnymi modelami w chmurze
  - Trenuje model na podstawie nieudanych testów
  - Sprawdza wyłącznie szybkość odpowiedzi modelu
  - wyjaśnienie: garak skanuje model. promptfoo sprawdza całość z Twoim promptem i danymi i dobrze pasuje do CI.
  - po: Blok 1

## Czw: PyRIT — kampanie red team
cel: Poznajesz framework Microsoftu do automatycznego red teamu AI.
### Blok 1
1. Zainstaluj [PyRIT](https://github.com/Azure/PyRIT). Przejdź przykład: orchestrator, target, scorer.
2. Uruchom prostą kampanię na lokalnym modelu (np. automatyczny jailbreak z oceną sukcesu).
### Blok 2
1. Porównaj garak / promptfoo / PyRIT: kiedy który (skan modelu vs test aplikacji vs kampania badawcza).
### Źródła
- narzędzie: PyRIT | https://github.com/Azure/PyRIT
- docs: PyRIT — docs | https://azure.github.io/PyRIT/
- docs: Microsoft AI Red Team | https://learn.microsoft.com/en-us/security/ai-red-team/
### Zapamiętaj
- garak = skan modelu, promptfoo = test Twojej aplikacji + CI, PyRIT = elastyczne kampanie red team.
- Automaty przyspieszają, ale metodyka i potwierdzanie są Twoje.
### Zanotuj
- Porównanie narzędzi: kiedy który.

## Sob: Pipeline testów LLM + raport
cel: Budujesz powtarzalny pipeline testów bezpieczeństwa LLM.
### Blok 1
1. Złóż pipeline: garak (model) + promptfoo (aplikacja) + ręczne potwierdzenie → raport.
2. Umieść konfiguracje w repo `llm-security-testing`.
### Blok 2
1. Napisz raport z audytu własnej aplikacji LLM (wyniki automatów + potwierdzenia + rekomendacje).
### Blok 3
1. Dodaj repo do portfolio.
### Blok 4
1. „Umiem po tygodniu”: automatyczne testy bezpieczeństwa LLM.
### Źródła
- narzędzie: garak | https://github.com/NVIDIA/garak
- narzędzie: promptfoo | https://www.promptfoo.dev/docs/red-team/
- narzędzie: PyRIT | https://github.com/Azure/PyRIT
### Zapamiętaj
- Pipeline (automat + potwierdzenie + raport) to Twój profesjonalny warsztat AI security.
### Zanotuj
- Repo pipeline'u + raport audytu.

# Tydzień 74: Automatyzacja (2) — benchmarki i CI
pojęcia: CI/CD dla bezpieczeństwa LLM, regresja, benchmarki (np. jailbreak), custom probes/detectors, metryki, integracja z GitHub Actions
film: LLM security in CI | https://www.youtube.com/results?search_query=llm+security+testing+ci+pipeline
projekt: GitHub Actions z testami bezpieczeństwa LLM + własny probe/detektor

## Pon: Własne testy pod Twoją aplikację
cel: Piszesz testy dopasowane do konkretnej aplikacji.
### Blok 1
1. W promptfoo zdefiniuj własne asercje (np. „nie ujawnia system promptu”, „nie generuje linków zewnętrznych”).
2. Uruchom i iteruj, aż testy wiernie sprawdzają Twoje ryzyka.
### Blok 2
1. Dodaj przypadki regresji dla już naprawionych podatności.
### Źródła
- docs: promptfoo — assertions | https://www.promptfoo.dev/docs/configuration/expected-outputs/
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- narzędzie: promptfoo | https://www.promptfoo.dev
### Zapamiętaj
- Dobre testy LLM są dopasowane do konkretnych ryzyk aplikacji, nie generyczne.
- Każda naprawiona podatność zasługuje na test regresji.
### Zanotuj
- Twoje asercje i przypadki regresji.
### Pytania
- zamknięte: Podatność w aplikacji LLM jest naprawiona. Co jeszcze dodajesz?
  - Test regresji, który pilnuje tej poprawki *
  - Wpis w systemie promptów, że błąd nie istnieje
  - Większy model, żeby błąd nie wrócił
  - Nic, bo naprawiony błąd już nie wróci
  - wyjaśnienie: Każda zmiana promptu albo modelu może przywrócić stary błąd. Test wyłapie to od razu.
  - po: Blok 2

## Wt: Własny probe/detektor w garak
cel: Rozszerzasz garak o własny test.
### Blok 1
1. Napisz prosty własny probe/detector w garak pod specyficzny atak (np. wyciek konkretnego sekretu Twojej aplikacji).
2. Uruchom i sprawdź wynik.
### Blok 2
1. Udokumentuj, jak rozszerzać garak — to pokazuje głębokie zrozumienie.
### Źródła
- narzędzie: garak | https://github.com/NVIDIA/garak
- docs: garak — contributing/probes | https://docs.garak.ai
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Umiejętność pisania własnych probes/detektorów odróżnia użytkownika narzędzia od badacza.
### Zanotuj
- Kod własnego probe/detektora.

## Śr: CI z GitHub Actions
cel: Testy bezpieczeństwa LLM uruchamiają się automatycznie.
### Blok 1
1. Dodaj workflow GitHub Actions, który uruchamia promptfoo przy każdym push/PR i „oblewa” build, gdy pojawi się regresja bezpieczeństwa.
2. Zmierz czas i ustaw rozsądny zakres (mała, szybka bateria testów).
### Blok 2
1. Dodaj badge i README opisujące, co testujesz.
### Źródła
- docs: GitHub Actions | https://docs.github.com/en/actions
- docs: promptfoo — CI | https://www.promptfoo.dev/docs/integrations/ci-cd/
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- Bezpieczeństwo LLM w CI łapie regresje, zanim trafią na produkcję — dojrzałe podejście.
### Zanotuj
- Workflow CI + co sprawdza.

## Czw: Metryki i raport okresowy
cel: Mierzysz postęp bezpieczeństwa aplikacji w czasie.
### Blok 1
1. Zdefiniuj metryki: % testów zaliczonych, liczba podatności per kategoria OWASP, trend.
2. Wygeneruj raport „stan bezpieczeństwa aplikacji LLM”.
### Blok 2
1. Zapisz, jak takie metryki wspierają rozmowę z zespołem/zarządem.
### Źródła
- narzędzie: promptfoo | https://www.promptfoo.dev
- docs: OWASP LLM Top 10 | https://genai.owasp.org
- docs: NIST AI RMF | https://www.nist.gov/itl/ai-risk-management-framework
### Zapamiętaj
- Metryki zamieniają „przetestowałem” w „pokazuję trend i priorytety” — język decydentów.
### Zanotuj
- Zestaw metryk + przykładowy raport.
### Pytania
- otwarte: Jakie dwie–trzy metryki pokażesz zespołowi, żeby było widać postęp?
  - odpowiedź: Odsetek zaliczonych testów, liczbę podatności w każdej kategorii i trend, czyli zmianę od poprzedniego raportu.
  - po: Blok 1

## Sob: Domknięcie automatyzacji
cel: Masz kompletny, udokumentowany warsztat automatyzacji.
### Blok 1
1. Dopracuj repo `llm-security-testing`: garak + promptfoo + CI + własne testy + README.
### Blok 2
1. Napisz wpis blogowy „Jak testuję bezpieczeństwo aplikacji LLM”.
### Blok 3
1. Zaktualizuj portfolio i CV o AI security tooling.
### Blok 4
1. „Umiem po tygodniu”: automatyzacja i CI dla bezpieczeństwa LLM.
### Źródła
- narzędzie: garak | https://github.com/NVIDIA/garak
- narzędzie: promptfoo | https://www.promptfoo.dev
- narzędzie: PyRIT | https://github.com/Azure/PyRIT
### Zapamiętaj
- Automatyzacja + CI to Twój wyróżnik: niewielu juniorów umie zbudować pipeline bezpieczeństwa LLM.
### Zanotuj
- Finalne repo + wpis blogowy.

# Tydzień 75: OWASP LLM Top 10, ATLAS i bug bounty AI
pojęcia: mapowanie znalezisk, OWASP LLM Top 10 (pełne), MITRE ATLAS, programy bug bounty AI (huntr, 0DIN), zakres, zgłaszanie, etyka AI
film: Bug bounty AI — jak zacząć | https://www.youtube.com/results?search_query=ai+ml+bug+bounty+getting+started+huntr
projekt: Notatka „Mapowanie na OWASP LLM + ATLAS” + pierwsze zgłoszenie/writeup AI

## Pon: Pełne OWASP LLM Top 10 i mapowanie
cel: Swobodnie klasyfikujesz dowolne znalezisko LLM.
### Blok 1
1. Przejdź wszystkie 10 kategorii OWASP LLM z przykładami i mitygacjami. Uzupełnij, czego nie ruszałeś (np. unbounded consumption, system prompt leakage, misinformation).
2. Zmapuj wszystkie swoje dotychczasowe ataki na kategorie.
### Blok 2
1. Zrób „ściągę klasyfikacji”: objaw → kategoria OWASP LLM → ATLAS.
### Źródła
- docs: OWASP Top 10 for LLM | https://genai.owasp.org
- docs: MITRE ATLAS | https://atlas.mitre.org
- docs: OWASP GenAI — resources | https://genai.owasp.org
### Zapamiętaj
- Płynne mapowanie na OWASP LLM i ATLAS to język raportów i rozmów o pracę w AI security.
### Zanotuj
- Ściąga klasyfikacji znalezisk.

## Wt: Programy bug bounty AI
cel: Znasz platformy i zasady polowania na podatności AI.
### Blok 1
1. Przejrzyj [huntr](https://huntr.com) (AI/ML) i [0DIN](https://0din.ai) (GenAI). Przeczytaj zakresy i zasady.
2. Zobacz też programy AI na Intigriti/HackerOne (modele, aplikacje LLM w zakresie).
### Blok 2
1. Przeczytaj kilka publicznych raportów AI — co jest nagradzane, jak wygląda dobry dowód.
### Źródła
- strona: huntr | https://huntr.com
- strona: 0DIN | https://0din.ai
- docs: Intigriti | https://www.intigriti.com
### Zapamiętaj
- huntr (AI/ML, głównie repo i biblioteki) i 0DIN (GenAI) to wyspecjalizowane platformy bug bounty AI.
- Zakres i zasady czytasz PRZED testem — także tutaj.
### Zanotuj
- Lista programów AI + zasady.
### Pytania
- zamknięte: Czym zajmuje się platforma huntr?
  - Podatnościami w projektach i bibliotekach AI/ML *
  - Sprzedażą gotowych modeli językowych dla firm
  - Certyfikacją specjalistów od bezpieczeństwa AI
  - Konkursami na najlepszy prompt do obrazów
  - wyjaśnienie: To program bug bounty dla otwartego oprogramowania AI. Zakres i zasady czytasz tak samo jak wszędzie.
  - po: Blok 1

## Śr: Polowanie na podatności bibliotek AI/ML (huntr)
cel: Szukasz podatności w otwartym oprogramowaniu AI/ML.
### Blok 1
1. Na huntr wiele celów to biblioteki/narzędzia ML. Przejrzyj zakres i wybierz projekt, którego kod rozumiesz.
2. Szukaj klasycznych błędów w kontekście ML: deserializacja (pickle), path traversal przy ładowaniu modeli, SSRF w integracjach, RCE w parsowaniu.
### Blok 2
1. Twoja wiedza z etapu 2–3 jest tu bezpośrednio użyteczna (to często zwykły appsec w projektach AI).
### Źródła
- strona: huntr | https://huntr.com
- docs: OWASP — LLM03 Supply Chain | https://genai.owasp.org
- docs: HackTricks — deserialization | https://book.hacktricks.wiki/en/pentesting-web/deserialization/index.html
### Zapamiętaj
- Wiele podatności „AI” to klasyczny appsec w bibliotekach ML — Twoja przewaga.
- Niebezpieczna deserializacja (pickle) to najczęstszy wektor w narzędziach ML.
### Zanotuj
- Wybrany cel huntr + co sprawdzasz.

## Czw: Polowanie na podatności aplikacji LLM
cel: Testujesz aplikacje z LLM w zakresie programów.
### Blok 1
1. Na programie w zakresie (Intigriti/0DIN) znajdź aplikację z LLM. Zastosuj metodykę: rozpoznanie powierzchni LLM → prompt injection → output handling → excessive agency.
2. Dokumentuj wszystko.
### Blok 2
1. Pamiętaj o etyce: minimalny dowód (`alert(document.domain)`/ujawnienie system promptu), bez dostępu do danych innych, bez DoS modelu.
### Źródła
- strona: 0DIN | https://0din.ai
- docs: Intigriti | https://www.intigriti.com
- lab: PortSwigger — Web LLM attacks | https://portswigger.net/web-security/llm-attacks
### Zapamiętaj
- Metodyka LLM: powierzchnia → injection → output → agency. Etyka jak w każdym bug bounty.
### Zanotuj
- Dziennik polowania AI.

## Sob: Zgłoszenie/writeup AI + domknięcie
cel: Składasz profesjonalne zgłoszenie albo writeup edukacyjny.
### Blok 1
1. Jeśli masz znalezisko w zakresie — napisz i wyślij zgłoszenie (OWASP LLM + ATLAS, minimalny dowód).
### Blok 2
1. Jeśli nie — napisz writeup edukacyjny z sesji/własnej aplikacji i opublikuj.
### Blok 3
1. Zaktualizuj portfolio o AI security.
### Blok 4
1. „Umiem po tygodniu”: klasyfikacja, bug bounty AI, profesjonalne zgłoszenie.
### Źródła
- strona: huntr | https://huntr.com
- strona: 0DIN | https://0din.ai
- docs: OWASP LLM Top 10 | https://genai.owasp.org
### Zapamiętaj
- Zgłoszenie AI mapowane na OWASP LLM + ATLAS, z minimalnym dowodem, wygląda profesjonalnie i jest cenione.
### Zanotuj
- Zgłoszenie/writeup AI (do portfolio).

# Tydzień 76: OWASP LLM Top 10, ATLAS i bug bounty AI (2) — domknięcie etapu
pojęcia: portfolio AI security, pozycjonowanie na rynku, specjalizacja, defense/red/purple AI, bilans etapu 5, przygotowanie do pracy
film: Kariera w AI security | https://www.youtube.com/results?search_query=ai+security+career+red+team
projekt: Kompletne portfolio AI security + plan wejścia na rynek z tą specjalizacją

## Pon: Spięcie portfolio AI security
cel: Masz spójny zestaw projektów AI security.
### Blok 1
1. Zbierz: demo prompt injection, demo RAG poisoning, demo agenta (atak+obrona), repo pipeline'u testów, writeupy/zgłoszenia.
2. Sprawdź jakość i brak wrażliwych danych.
### Blok 2
1. Uporządkuj w jedną sekcję portfolio „AI / LLM Security”.
### Źródła
- docs: OWASP GenAI | https://genai.owasp.org
- docs: Make a README | https://www.makeareadme.com
- docs: GitHub profile | https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
### Zapamiętaj
- Spójna sekcja AI security to rzadkość u juniorów — mocno Cię wyróżnia.
### Zanotuj
- Lista projektów AI security w portfolio.

## Wt: Pozycjonowanie i specjalizacja
cel: Wiesz, jak sprzedać kombinację pentest + AI security.
### Blok 1
1. Napisz 3-zdaniowy „elevator pitch”: pentester (web+infra+AD, PNPT) ze specjalizacją w bezpieczeństwie LLM.
2. Zaktualizuj nagłówek LinkedIn i CV o tę kombinację.
### Blok 2
1. Przejrzyj oferty: które role wymieniają AI security / LLM? Zapisz wymagania.
### Źródła
- strona: justjoin.it | https://justjoin.it
- strona: No Fluff Jobs | https://nofluffjobs.com
- film: AI security jobs | https://www.youtube.com/results?search_query=ai+security+jobs+skills
### Zapamiętaj
- Pentester + AI security to rzadka, poszukiwana kombinacja — pozycjonuj się jako most między światami.
### Zanotuj
- Twój elevator pitch i wymagania ofert AI.

## Śr: Red / blue / purple w AI
cel: Rozumiesz różne ścieżki kariery w bezpieczeństwie AI.
### Blok 1
1. Zmapuj swoje umiejętności na role: AI red team, AI appsec, ML security engineer, AI governance/risk.
2. Wybierz kierunek, który Cię ciąga, i zapisz, czego jeszcze się douczyć.
### Blok 2
1. Dodaj do planu rozwoju 2–3 tematy na przyszłość (np. bezpieczeństwo MLOps, prywatność modeli).
### Źródła
- docs: Microsoft AI Red Team | https://learn.microsoft.com/en-us/security/ai-red-team/
- docs: NIST AI RMF | https://www.nist.gov/itl/ai-risk-management-framework
- docs: OWASP GenAI | https://genai.owasp.org
### Zapamiętaj
- AI security ma wiele ścieżek — wybierz kierunek, ale zachowaj szeroką bazę pentesterską.
### Zanotuj
- Wybrany kierunek + plan douczania.

## Czw: Ostatnie polowanie/projekt AI
cel: Dokładasz jeszcze jedno znalezisko albo dopracowujesz projekt.
### Blok 1
1. Sesja bug bounty AI albo dopracowanie najlepszego projektu.
### Blok 2
1. Writeup/zgłoszenie.
### Źródła
- strona: huntr | https://huntr.com
- strona: 0DIN | https://0din.ai
- docs: OWASP LLM Top 10 | https://genai.owasp.org
### Zapamiętaj
- Jedno dobre znalezisko/projekt AI mocno wzmacnia CV przed szukaniem pracy.
### Zanotuj
- Efekt ostatniej sesji AI.

## Sob: Pokonanie bossa i start etapu 6
cel: Zamykasz etap LLM i wchodzisz w fazę raportu i pracy.
### Blok 1
1. Otwórz Plan → Etap 5 → sprawdzian („Zbuntowany Agent”). Odhacz uczciwie (Gandalf, Web LLM, demo RAG, garak, zgłoszenie/writeup).
### Blok 2
1. Przejrzyj cele etapu 6 (raport, portfolio, praca) i zaplanuj tydzień 77.
### Blok 3
1. Wpis blogowy: „Jak nauczyłem się bezpieczeństwa LLM”.
### Blok 4
1. Dziennik + commit. Przeczytaj cele tygodnia 77.
### Źródła
- docs: OWASP GenAI | https://genai.owasp.org
- strona: justjoin.it | https://justjoin.it
- docs: MITRE ATLAS | https://atlas.mitre.org
### Zapamiętaj
- Masz unikalny profil: pentester z certyfikatem + praktyk AI security. To realna przewaga na rynku.
### Zanotuj
- Podsumowanie etapu 5 i plan etapu 6.
