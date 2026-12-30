import CQCore
import CryptoKit
import Foundation
import Testing
@testable import CyberQuest

@MainActor
struct HelpersTests {
    /// Przykład z RFC 7636, dodatek B.
    @Test func pkce() {
        #expect(Account.base64url(Array(SHA256.hash(data: Data("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk".utf8)))) == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
    }

    @Test func terminyPrzypomnien() {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Europe/Warsaw")!
        let now = ISO8601DateFormatter().date(from: "2026-12-15T19:00:00Z")! // 20:00
        let a = Reminders.dates(now: now, calendar: cal, evening: 21, eveningDone: false, morning: 450, morningWaiting: false)
        #expect(a.count == 14)
        #expect(a[0].1 == ISO8601DateFormatter().date(from: "2026-12-15T20:00:00Z"))
        let b = Reminders.dates(now: now, calendar: cal, evening: 21, eveningDone: true, morning: 450, morningWaiting: false)
        #expect(b.filter { $0.2 == "evening" }.count == 13)
        #expect(b.last?.1 == ISO8601DateFormatter().date(from: "2026-12-16T06:30:00Z"))
        // rano czekają wczorajsze pytania, ale pora już minęła: jutro nic, bo nie było dzisiejszego wieczoru
        #expect(Reminders.dates(now: ISO8601DateFormatter().date(from: "2026-12-16T09:00:00Z")!, calendar: cal, evening: nil, eveningDone: false, morning: 450, morningWaiting: true).isEmpty)
        // powtórka po północy należy do poprzedniej doby: dzisiejszy wieczór i dzisiejszy ranek zostają
        let c = Reminders.dates(now: ISO8601DateFormatter().date(from: "2026-12-15T23:30:00Z")!, calendar: cal, evening: 22, eveningDone: true, morning: 450, morningWaiting: false)
        #expect(c.first?.1 == ISO8601DateFormatter().date(from: "2026-12-16T21:00:00Z"))
        #expect(c.last?.1 == ISO8601DateFormatter().date(from: "2026-12-16T06:30:00Z"))
        #expect(Reminders.dates(now: now, calendar: cal, evening: nil, eveningDone: true, morning: nil, morningWaiting: true).isEmpty)
    }

    @Test func pelnaKopiaTamIZPowrotem() async throws {
        let folder = Bundle.main.bundleURL.appending(path: "Generated", directoryHint: .isDirectory)
        func engine() async throws -> Engine {
            let e = Engine(store: LocalStore(root: FileManager.default.temporaryDirectory.appending(path: "cq-kopia-\(UUID().uuidString)")))
            _ = try await e.start(resources: Engine.Resources(folder: folder), today: "2026-01-01", net: { _, _, _ in throw URLError(.notConnectedToInternet) }, onEvent: { _, _ in })
            return e
        }
        let a = try await engine()
        let day = try await a.request("GET", "/api/today").today.day
        _ = try await a.request("POST", "/api/steps/\(day.steps[0].id.str)", ["done": true])
        _ = try await a.request("POST", "/api/notes/new", ["title": "Zażółć", "template": "pusta", "folder": .null, "plan_day": ""])
        let file = try Export.file("test.zip", await Export.zip(try await a.request("GET", "/x/export/account")))

        let b = try await engine()
        let found = try await b.request("POST", "/x/collect-backup", ["files": try PickedFiles.read([file.url])])
        #expect(found.data.obj.count == 4)
        _ = try await b.request("POST", "/api/account/restore", ["files": found.data])
        _ = try await b.request("POST", "/api/notes/import", ["files": found.notes.files, "dirs": found.notes.dirs])
        #expect(try await b.request("GET", "/api/today").today.day.steps[0].done.isOn)
        #expect(try await b.request("GET", "/api/notes/search?q=Za").results.arr.count == 1)
    }

    @Test func dataZPrzesunieciem() {
        let s = Stamp.iso(Date(timeIntervalSince1970: 1_790_000_000))
        #expect(Stamp.time(s) == Date(timeIntervalSince1970: 1_790_000_000))
        #expect(s.contains("+") || s.contains("Z") || s.dropFirst(11).contains("-"))
    }
}
