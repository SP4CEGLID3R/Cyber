import Foundation
import Testing
@testable import CQCore

/// Przypadki z odbioru: dane, z którymi silnik nie wstaje, i chwilowy brak dostępu do plików.
struct LocalStoreOdbiorTests {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent("cq-odb-\(UUID().uuidString)")

    func put(_ rel: String, _ text: String) throws {
        let u = root.appendingPathComponent(rel)
        try FileManager.default.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(text.utf8).write(to: u)
    }

    /// Ścieżka z Engine.start: load → boot nie wychodzi → reject → load. Drugi odczyt nie może oddać tego samego złego planu.
    @Test func zlyPlanNieWracaZDzisiejszejKopii() throws {
        try put("data/plan.json", "{\"stages\":5}")
        try put("data/progress.json", "{\"days_done\":{}}")
        let s = LocalStore(root: root)
        _ = try s.load()
        s.dailyBackup("2026-01-02")
        try s.reject("plan.json", content: "{\"stages\":5}")
        let t = try s.load()
        #expect(t.files["plan.json"] == nil)
        #expect(t.files["progress.json"] == "{\"days_done\":{}}", "dobry plik zostaje nietknięty")
    }

    /// Plik jest, ale system nie pozwala go teraz odczytać (telefon jeszcze nieodblokowany): start ma się nie udać, a nie odkładać dane.
    @Test func brakDostepuToNieUszkodzenie() throws {
        try put("data/progress.json", "{\"nowe\":1}")
        try put("backups/2026-01-01/progress.json", "{\"stare\":1}")
        let f = root.appendingPathComponent("data/progress.json")
        // katalog w miejscu pliku = odczyt zwraca błąd wejścia/wyjścia, a nie zły JSON (uprawnienia nie działają dla roota)
        try FileManager.default.moveItem(at: f, to: root.appendingPathComponent("schowek"))
        try FileManager.default.createDirectory(at: f, withIntermediateDirectories: false)
        #expect(throws: (any Error).self) { try LocalStore(root: root).load() }
    }
}
