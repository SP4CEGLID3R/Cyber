import CQCore
import Foundation
import Observation
import SwiftUI

/// Zegar aplikacji. W wersji testowej (Debug) można ustawić godzinę zmienną CQ_NOW, żeby sprawdzić noc i ranek.
nonisolated enum AppClock {
    static let offset: TimeInterval = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["CQ_NOW"], let d = ISO8601DateFormatter().date(from: s) { return d.timeIntervalSinceNow }
        #endif
        return 0
    }()

    static var now: Date { Date(timeIntervalSinceNow: offset) }

    static func day(_ d: Date = AppClock.now) -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

enum AppTab: String, Hashable { case today, course, reviews, notes, progress }

struct Toast: Identifiable, Equatable {
    let id = UUID()
    var text: String
    var isError = false
}

@Observable
final class AppModel {
    enum Phase: Equatable { case loading, ready, failed(String) }

    private(set) var phase = Phase.loading
    private(set) var summary: JSON = .null
    /// Rośnie po każdej zmianie danych; ekrany na liście odświeżają się po jego wartości.
    private(set) var revision = 0
    var tab = AppTab.today
    var toast: Toast?
    private let engine: Engine
    private let resources: URL

    init() {
        let env = ProcessInfo.processInfo.environment
        var root = URL.applicationSupportDirectory.appending(path: "CyberQuest", directoryHint: .isDirectory)
        #if DEBUG
        if let name = env["CQ_STORE"] {
            root = FileManager.default.temporaryDirectory.appending(path: "cq-\(name)", directoryHint: .isDirectory)
            if env["CQ_RESET"] == "1" { try? FileManager.default.removeItem(at: root) }
        }
        #endif
        engine = Engine(store: LocalStore(root: root))
        resources = Bundle.main.bundleURL.appending(path: "Generated", directoryHint: .isDirectory)
    }

    func start() async {
        phase = .loading
        do {
            let folder = resources
            let res = try await Task.detached(priority: .userInitiated) { try Engine.Resources(folder: folder) }.value
            let notices = try await engine.start(resources: res, today: AppClock.day(), clockOffset: AppClock.offset,
                                                 net: { _, _, _ in throw URLError(.notConnectedToInternet) },
                                                 onEvent: { _, _ in })
            summary = try await engine.request("GET", "/api/summary")
            phase = .ready
            if let n = notices.first { toast = Toast(text: n, isError: true) }
        } catch { phase = .failed(error.localizedDescription) }
    }

    @discardableResult
    func call(_ method: String, _ url: String, _ body: JSON? = nil) async throws -> JSON {
        let out = try await engine.request(method, url, body)
        if case .object = out.summary { summary = out.summary }
        if method != "GET" { revision += 1 }
        return out
    }

    func get(_ url: String) async throws -> JSON { try await call("GET", url) }
}
