import CQCore
import Foundation
import Testing
@testable import CyberQuest

/// Silnik z danymi z pakietu aplikacji, w prawdziwym JavaScriptCore iOS.
struct EngineTests {
    let root = FileManager.default.temporaryDirectory.appending(path: "cq-unit-\(UUID().uuidString)")
    var folder: URL { Bundle.main.bundleURL.appending(path: "Generated", directoryHint: .isDirectory) }

    func engine() async throws -> Engine {
        let e = Engine(store: LocalStore(root: root))
        _ = try await e.start(resources: Engine.Resources(folder: folder), today: "2026-01-01", net: { _, _, _ in throw URLError(.notConnectedToInternet) }, onEvent: { _, _ in })
        return e
    }

    @Test func startIZapisPrzezywaRestart() async throws {
        let a = try await engine()
        let day = try await a.request("GET", "/api/today").today.day
        #expect(day.id.str == "t0-d1")
        _ = try await a.request("POST", "/api/steps/\(day.steps[0].id.str)", ["done": true])
        let b = try await engine()
        #expect(try await b.request("GET", "/api/today").today.day.steps[0].done.isOn)
    }

    @Test func bladMaKodIOpis() async throws {
        let e = try await engine()
        do { _ = try await e.request("GET", "/api/day/nie-ma"); Issue.record("powinien być błąd") } catch let err as EngineError { #expect(err.status == 404 && !err.message.isEmpty) }
    }
}
