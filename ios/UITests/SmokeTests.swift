import XCTest

/// Główne drogi w prawdziwej aplikacji na symulatorze. Każdy test ma własny, pusty magazyn danych.
@MainActor
final class SmokeTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws { continueAfterFailure = false }

    private func launch(_ store: String, seed: Bool = false, now: String? = nil, reset: Bool = true) {
        app = XCUIApplication()
        app.launchEnvironment = ["CQ_STORE": store, "CQ_RESET": reset ? "1" : "0"]
        if seed { app.launchEnvironment["CQ_SEED"] = "lekcja" }
        if let now { app.launchEnvironment["CQ_NOW"] = now }
        app.launch()
        XCTAssertTrue(app.staticTexts["today-title"].waitForExistence(timeout: 60), "„Dziś” się nie pokazało")
    }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func tap(_ id: String, _ why: String = "", timeout: TimeInterval = 10) {
        let b = app.buttons[id].firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: timeout), "brak przycisku \(id) \(why)")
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
        XCTAssertTrue(app.staticTexts["segment"].firstMatch.waitForExistence(timeout: 5))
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
        XCTAssertTrue(app.staticTexts["counter"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["counter"].label, place, "lekcja wraca w to samo miejsce")
        tap("note")
        XCTAssertTrue(app.textViews["editor"].waitForExistence(timeout: 5))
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
        XCTAssertTrue(app.staticTexts["question"].firstMatch.waitForExistence(timeout: 10))
        shot("09-rano")
    }

    func testDostepnoscGlownychEkranow() throws {
        launch("dostepnosc", seed: true)
        for tab in ["Dziś", "Kurs", "Powtórki", "Notatki", "Postęp"] {
            app.tabBars.buttons[tab].firstMatch.tap()
            sleep(2)
            shot("tab-\(tab)")
            try app.performAccessibilityAudit(for: [.sufficientElementDescription, .hitRegion, .elementDetection])
        }
    }
}
