import Foundation
import Testing
@testable import CQCore

struct LocalStoreTests {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent("cq-test-\(UUID().uuidString)")

    func put(_ rel: String, _ text: String) throws {
        let u = root.appendingPathComponent(rel)
        try FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(text.utf8).write(to: u)
    }

    @Test func zapisIOdczyt() throws {
        let s = LocalStore(root: root)
        _ = try s.load()
        let long = "10-Pojecia/" + String(repeating: "ż", count: 120) + ".md"
        try s.apply((([["k": "file", "name": "progress.json", "text": "{\"x\":1}"], ["k": "note", "name": .string(long), "content": "treść", "mtime": 5.5],
                       ["k": "dir", "name": "10-Pojecia", "on": true], ["k": "kv", "name": "sync-meta", "text": "{}"]]) as JSON).encoded())
        let t = try LocalStore(root: root).load()
        #expect(t.files["progress.json"] == "{\"x\":1}")
        #expect(t.notes.first?.path.str == long && t.notes.first?.content.str == "treść" && t.notes.first?.mtime.dbl == 5.5)
        #expect(t.dirs == ["10-Pojecia"] && t.kv["sync-meta"] == "{}" && t.notices.isEmpty)
        #expect(!FileManager.default.fileExists(atPath: root.appendingPathComponent("journal.json").path))
    }

    @Test func ubicieWPolowieZapisuKonczySieZDziennika() throws {
        try put("data/progress.json", "{\"stare\":1}")
        try put("journal.json", (([["k": "file", "name": "progress.json", "text": "{\"nowe\":1}"], ["k": "file", "name": "time_log.json", "text": "{\"t\":1}"]]) as JSON).encoded())
        let t = try LocalStore(root: root).load()
        #expect(t.files["progress.json"] == "{\"nowe\":1}" && t.files["time_log.json"] == "{\"t\":1}")
    }

    @Test func uszkodzonyPlikWracaZKopii() throws {
        try put("data/progress.json", "{\"ok\":1}")
        LocalStore(root: root).dailyBackup("2026-01-01")
        try put("data/progress.json", "{\"ok\":")
        let t = try LocalStore(root: root).load()
        #expect(t.files["progress.json"] == "{\"ok\":1}" && t.notices.count == 1)
        #expect(FileManager.default.fileExists(atPath: root.appendingPathComponent("corrupt/progress.json").path))
    }

    @Test func folderyPrzezywajaKolejneZapisy() throws {
        let s = LocalStore(root: root)
        _ = try s.load()
        try s.apply(#"[{"k":"dir","name":"a","on":true},{"k":"dir","name":"b","on":true}]"#)
        try s.apply(#"[{"k":"dir","name":"a","on":false}]"#)
        #expect(try LocalStore(root: root).load().dirs == ["b"])
    }

    @Test func odrzuconaTrescNieWracaZKopii() throws {
        let s = LocalStore(root: root)
        for (d, t) in [("2026-01-01", "{\"v\":1}"), ("2026-01-02", "{\"v\":2}")] { try put("data/plan.json", t); try put("data/progress.json", "{\"ok\":1}"); s.dailyBackup(d) }
        try s.reject("plan.json", content: "{\"v\":2}")
        #expect(try s.load().files["plan.json"] == "{\"v\":1}")
        try s.reject("plan.json", content: "{\"v\":1}")
        #expect(try s.load().files["plan.json"] == nil)
    }

    @Test func zostajeSiedemKopiiDziennych() throws {
        try put("data/progress.json", "{\"ok\":1}")
        for d in 10..<20 { LocalStore(root: root).dailyBackup("2026-01-\(d)") }
        #expect(try FileManager.default.contentsOfDirectory(atPath: root.appendingPathComponent("backups").path).count == 7)
    }
}
