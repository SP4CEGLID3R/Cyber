import XCTest

@MainActor
final class SmokeTests: XCTestCase {
    override func setUp() async throws { continueAfterFailure = false }

    func testStartOffline() {
        let app = XCUIApplication()
        app.launchEnvironment = ["CQ_STORE": "smoke", "CQ_RESET": "1"]
        app.launch()
        XCTAssertTrue(app.staticTexts["today-title"].waitForExistence(timeout: 60))
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = "01-dzis"
        shot.lifetime = .keepAlways
        add(shot)
    }
}
