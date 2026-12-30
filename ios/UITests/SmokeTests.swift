import XCTest

/// Główne drogi w prawdziwej aplikacji na symulatorze. Każdy test ma własny, pusty magazyn danych.
@MainActor
final class SmokeTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws { continueAfterFailure = false }

    private func launch(_ store: String, seed: Bool = false, now: String? = nil, reset: Bool = true) {
        app = XCUIApplication()
        app.launchEnvironment = ["CQ_TAPS": "1", "CQ_STORE": store, "CQ_RESET": reset ? "1" : "0"]
        if seed { app.launchEnvironment["CQ_SEED"] = "lekcja" }
        if let now { app.launchEnvironment["CQ_NOW"] = now }
        let t = Date()
        app.launch()
        let ok = app.staticTexts["today-title"].waitForExistence(timeout: 90)
        print("START \(store): proces i „Dziś” po \(Int(Date().timeIntervalSince(t))) s")
        XCTAssertTrue(ok, "„Dziś” się nie pokazało. \(state())")
    }

    /// Co widać na ekranie: przy błędzie trafia do adnotacji, bo zrzutów nie da się z niej obejrzeć. Dane testowe są zmyślone.
    private func state() -> String {
        guard app.state == .runningForeground else { return "Aplikacja nie działa na wierzchu (stan \(app.state.rawValue))." }
        let lines = app.debugDescription.split(separator: "\n").filter { $0.contains("label:") || $0.contains("identifier:") || $0.contains("TabBar") }
        let all = lines.map { $0.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: #", 0x[0-9a-f]+, \{\{.*?\}\}"#, with: "", options: .regularExpression) }.joined(separator: " | ")
        return all.count <= 2400 ? all : "\(all.prefix(300)) […] \(all.suffix(2100))" // to, co na wierzchu, jest na końcu
    }

    /// Zakładka paska dolnego; na różnych wersjach iOS pasek może mieć w drzewie inny typ, więc liczy się etykieta.
    private func openTab(_ name: String) {
        let inBar = app.tabBars.buttons[name].firstMatch
        if inBar.waitForExistence(timeout: 20) { inBar.tap(); return }
        let any = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch
        XCTAssertTrue(any.waitForExistence(timeout: 5), "brak zakładki \(name). \(state())")
        any.tap()
    }

    /// Przycisk wstecz widoczny i klikalny dla użytkownika, niezależnie od tego, pod czym leży w drzewie na danym iOS.
    private func goBack() {
        for b in [app.buttons["BackButton"].firstMatch, app.navigationBars.buttons.firstMatch,
                  app.buttons.matching(NSPredicate(format: "label IN {'Ustawienia', 'Wstecz', 'Wróć', 'Back'}")).firstMatch] where b.waitForExistence(timeout: 5) && b.isHittable {
            print("START wstecz: „\(b.identifier)” „\(b.label)” \(Int(b.frame.width))×\(Int(b.frame.height))")
            b.tap()
            return
        }
        XCTFail("brak przycisku wstecz. \(state())")
    }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func tap(_ id: String, _ why: String = "", timeout: TimeInterval = 10) {
        let b = app.buttons[id].firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: timeout), "brak przycisku \(id) \(why) \(b.exists ? "" : state())")
        b.tap()
    }

    func testLekcjaOdStartuINotatkaPrzezywaRestart() {
        launch("lekcja")
        shot("01-dzis")
        tap("main-action")
        shot("02-lekcja")
        // Dzień 1 to przygotowanie, czyli lista kroków; przełączamy na punkt po punkcie
        tap("lesson-menu")
        app.buttons["Pokaż punkt po punkcie"].tap()
        tap("next")
        XCTAssertTrue(app.staticTexts["segment"].firstMatch.waitForExistence(timeout: 5), "brak elementu. \(state())")
        shot("03-punkt")
        tap("note")
        let editor = app.textViews["editor"]
        XCTAssertTrue(editor.waitForExistence(timeout: 5))
        editor.tap()
        editor.typeText("Kopia 3-2-1")
        shot("04-notatka")
        app.buttons["Gotowe"].firstMatch.tap()
        let counter = app.staticTexts["counter"]
        XCTAssertTrue(counter.waitForExistence(timeout: 5))
        let place = counter.label
        app.terminate()

        launch("lekcja", reset: false)
        tap("main-action")
        XCTAssertTrue(app.staticTexts["counter"].waitForExistence(timeout: 10), "brak elementu. \(state())")
        XCTAssertEqual(app.staticTexts["counter"].label, place, "lekcja wraca w to samo miejsce")
        tap("note")
        XCTAssertTrue(app.textViews["editor"].waitForExistence(timeout: 5), "brak elementu. \(state())")
        XCTAssertTrue((app.textViews["editor"].value as? String ?? "").contains("Kopia 3-2-1"))
    }

    func testWieczorIRano() {
        launch("sen", seed: true, now: "2026-12-15T21:30:00Z") // 22:30 w Warszawie
        shot("05-dzis-wieczor")
        tap("main-action")
        var i = 0
        while !app.staticTexts["session-end"].exists, i < 12 {
            i += 1
            if app.buttons["option-0"].waitForExistence(timeout: 2) { app.buttons["option-0"].tap() } else { tap("reveal") }
            if i == 1 { shot("06-przed-snem") }
            tap("grade-2")
            _ = app.staticTexts["session-end"].waitForExistence(timeout: 1)
        }
        XCTAssertTrue(app.staticTexts["session-end"].exists)
        XCTAssertFalse(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'XP'")).firstMatch.exists, "przed snem bez punktów")
        shot("07-koniec-wieczoru")
        tap("goodnight")
        tap("finish")
        app.terminate()

        launch("sen", now: "2026-12-16T06:00:00Z", reset: false)
        shot("08-dzis-rano")
        tap("main-action")
        XCTAssertTrue(app.staticTexts["question"].firstMatch.waitForExistence(timeout: 10), "brak elementu. \(state())")
        shot("09-rano")
    }

    /// Link do lekcji z quizu wraca do tego samego pytania, a nie zaczyna od nowa.
    func testFragmentLekcjiWracaDoQuizu() {
        launch("quiz", seed: true)
        openTab("Kurs")
        tap("consolidate-t0-d1")
        // Link ma tylko pytanie przypisane do kroku; bierzemy dopiero drugie lub dalsze, żeby było widać powrót w to samo miejsce.
        let link = app.buttons["↩ Fragment lekcji"].firstMatch
        for i in 0..<6 {
            if app.buttons["option-0"].firstMatch.waitForExistence(timeout: 3) { tap("option-0") } else {
                let field = app.textFields["answer"].firstMatch
                XCTAssertTrue(field.waitForExistence(timeout: 5), "brak pola odpowiedzi. \(state())")
                field.tap()
                field.typeText("x\n")
            }
            XCTAssertTrue(app.buttons["next"].firstMatch.waitForExistence(timeout: 10), "brak „Dalej” po odpowiedzi. \(state())")
            if i > 0, link.exists { break }
            tap("next")
        }
        XCTAssertTrue(link.exists, "brak linku do fragmentu lekcji. \(state())")
        let counter = app.staticTexts["counter"].firstMatch.label
        // Kolejność odpowiedzi jest losowa, więc link bywa schowany pod dolnym paskiem: wtedy przewiń, jak zrobiłby to człowiek.
        let bar = app.buttons["next"].firstMatch
        var place = "link \(Int(link.frame.minY))–\(Int(link.frame.maxY)), „Dalej” od \(Int(bar.frame.minY))"
        for _ in 0..<5 where link.frame.maxY > bar.frame.minY - 12 { app.swipeUp(velocity: .slow) }
        place += ", po przewinięciu link \(Int(link.frame.minY))–\(Int(link.frame.maxY)), pytanie \(counter)"
        link.tap()
        let now = app.staticTexts["counter"].firstMatch
        place += "; zaraz po dotknięciu: sesja \(app.buttons["close"].firstMatch.exists ? "jest" : "zniknęła"), licznik \(now.exists ? now.label : "brak"), lekcja \(app.buttons["lesson-menu"].firstMatch.exists ? "jest" : "jeszcze nie")"
        print("START fragment: \(place)")
        XCTAssertTrue(app.buttons["lesson-menu"].firstMatch.waitForExistence(timeout: 10), "lekcja się nie otworzyła: \(place). \(state())")
        tap("close")
        XCTAssertTrue(app.buttons["next"].firstMatch.waitForExistence(timeout: 5), "odpowiedź ma zostać")
        XCTAssertEqual(app.staticTexts["counter"].firstMatch.label, counter)
    }

    /// Dotknięcie powiadomienia, gdy na ekranie jest już arkusz: sesja od razu, a pod nią wszystko zostaje.
    func testPowiadomienieNadOtwartymArkuszem() {
        launch("powiadomienie", seed: true, now: "2026-12-15T21:30:00Z")
        openTab("Notatki")
        tap("new-note")
        let title = app.textFields["note-title"].firstMatch
        XCTAssertTrue(title.waitForExistence(timeout: 5), "brak pola tytułu. \(state())")
        title.tap()
        title.typeText("Port 443")
        tapReminder()
        shot("15-sesja-nad-arkuszem")
        tap("close")
        XCTAssertTrue(title.waitForExistence(timeout: 5) && title.isHittable, "arkusz nie wrócił. \(state())")
        XCTAssertEqual((title.value as? String)?.trimmingCharacters(in: .whitespaces), "Port 443", "wpisany tekst przepadł")
        app.buttons["Anuluj"].firstMatch.tap()

        openTab("Dziś")
        tap("settings")
        XCTAssertTrue(app.buttons["account"].firstMatch.waitForExistence(timeout: 5), "brak ustawień. \(state())")
        tapReminder()
        tap("close")
        XCTAssertTrue(app.buttons["account"].firstMatch.waitForExistence(timeout: 5) && app.buttons["account"].firstMatch.isHittable, "ustawienia nie wróciły. \(state())")
        app.buttons["Gotowe"].firstMatch.tap()

        // Bez arkusza: zwykła droga
        XCTAssertTrue(app.buttons["main-action"].firstMatch.waitForExistence(timeout: 5), "brak „Dziś”. \(state())")
        tapReminder()
        tap("close")
    }

    private func tapReminder() {
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName("app.cyberquest.test.tap.evening" as CFString), nil, nil, true)
        let q = app.staticTexts["question"].firstMatch
        XCTAssertTrue(q.waitForExistence(timeout: 10) && q.isHittable, "sesja z powiadomienia się nie otworzyła. \(state())")
    }

    func testNotatkiKursUstawienia() {
        launch("ekrany", seed: true)
        openTab("Notatki")
        tap("new-note")
        let title = app.textFields["note-title"]
        XCTAssertTrue(title.waitForExistence(timeout: 5), "brak pola tytułu. \(state())")
        title.tap()
        title.typeText("Moja sciaga\n")
        let editor = app.textViews["editor"]
        XCTAssertTrue(editor.waitForExistence(timeout: 10), "nowa notatka nie otworzyła się do pisania. \(state())")
        editor.tap()
        editor.typeText("Port 22 to SSH #sieci")
        tap("edit-note")
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Port 22'")).firstMatch.waitForExistence(timeout: 5), "brak elementu. \(state())")
        shot("10-notatka")

        openTab("Kurs")
        tap("edit-plan")
        XCTAssertTrue(app.staticTexts["Etap 0"].waitForExistence(timeout: 10), "brak elementu. \(state())")
        shot("11-edytor-planu")

        openTab("Dziś")
        tap("settings")
        XCTAssertTrue(app.buttons["account"].waitForExistence(timeout: 5), "brak elementu. \(state())")
        shot("12-ustawienia")
        tap("account")
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'tylko na tym telefonie'")).firstMatch.waitForExistence(timeout: 5), "brak elementu. \(state())")
        shot("13-konto")
        goBack()
        for _ in 0..<12 where !app.buttons["backup"].isHittable { app.swipeUp() }
        tap("backup")
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 30), "arkusz udostępniania kopii")
        shot("14-kopia")
    }

    func testDostepnoscGlownychEkranow() throws {
        launch("dostepnosc", seed: true)
        var found: [String] = []
        for tab in ["Dziś", "Kurs", "Powtórki", "Notatki", "Postęp"] {
            openTab(tab)
            sleep(2)
            shot("tab-\(tab)")
            // Zbieramy wszystkie znaleziska ze wszystkich ekranów, a test i tak nie przechodzi, jeśli jest choć jedno.
            try app.performAccessibilityAudit(for: [.sufficientElementDescription, .hitRegion, .elementDetection]) { issue in
                let e = issue.element
                found.append("\(tab): \(issue.compactDescription) — \(e.map { "typ \($0.elementType.rawValue) „\($0.label.prefix(50))” \($0.identifier) \(Int($0.frame.width))×\(Int($0.frame.height))" } ?? "?")")
                return true
            }
        }
        XCTAssertTrue(found.isEmpty, found.joined(separator: " | "))
    }
}
