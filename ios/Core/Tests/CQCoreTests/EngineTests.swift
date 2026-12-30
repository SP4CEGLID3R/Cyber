#if canImport(JavaScriptCore)
import Foundation
import Testing
@testable import CQCore

/// Silnik w JavaScriptCore na macOS (te same dane, które trafiają do aplikacji: ios/tools/prepare.sh).
@Suite(.serialized) struct EngineTests {
    static let generated = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../Generated").standardizedFileURL
    let root = FileManager.default.temporaryDirectory.appendingPathComponent("cq-eng-\(UUID().uuidString)")

    func start(_ e: Engine) async throws -> [String] {
        try await e.start(resources: Engine.Resources(folder: Self.generated), today: "2026-01-01", net: { _, _, _ in throw URLError(.notConnectedToInternet) }, onEvent: { _, _ in })
    }

    @Test func calaDrogaZDyskiem() async throws {
        let e = Engine(store: LocalStore(root: root))
        #expect(try await start(e).isEmpty)
        let d = try await e.request("GET", "/x/lesson?day=t1-pon")
        #expect(!d.segs.arr.isEmpty)
        #expect(try await e.request("GET", "/api/course").stages.arr.count == 7)
        _ = try await e.request("PUT", "/api/lesson-note/t1-pon", ["body": "Zażółć 🦊", "path": nil])
        let b = Engine(store: LocalStore(root: root))
        _ = try await start(b)
        #expect(try await b.request("GET", "/api/lesson-note/t1-pon").body.str.contains("Zażółć 🦊"))
    }

    @Test func planOZlejBudowieNieBlokujeStartu() async throws {
        let data = root.appendingPathComponent("data")
        try FileManager.default.createDirectory(at: data, withIntermediateDirectories: true)
        try Data("{\"stages\":5}".utf8).write(to: data.appendingPathComponent("plan.json"))
        let e = Engine(store: LocalStore(root: root))
        _ = try await start(e)
        #expect(try await e.request("GET", "/api/today").today.day.id.str == "t0-d1")
    }

    @Test func bezSieciSynchronizacjaMowiOffline() async throws {
        let e = Engine(store: LocalStore(root: root))
        _ = try await start(e)
        do { _ = try await e.request("POST", "/x/sync", ["uid": "x"]); Issue.record("powinien być błąd") } catch let err as EngineError { #expect(err.code == "offline") }
    }
}
#endif
