import Foundation
import Testing
@testable import CQCore

struct ZipTests {
    @Test func zapisIOdczyt() throws {
        let e = [Zip.Entry(name: "vault/"), Zip.Entry(name: "vault/Ściąga — nmap.md", data: Data("# Zażółć\n".utf8)), Zip.Entry(name: "data/pusty.json")]
        let back = try Zip.read(Zip.write(e))
        #expect(back.map(\.name) == e.map(\.name))
        #expect(back.map(\.data) == e.map(\.data))
    }

    /// Plik spakowany zwykłym narzędziem (deflate z kodami dynamicznymi).
    @Test(.enabled(if: FileManager.default.fileExists(atPath: "/usr/bin/zip"))) func deflateZSystemu() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        var text = String(repeating: "Zażółć gęślą jaźń. nmap -sV 10.0.0.5\n", count: 3000)
        for i in 0..<5000 { text += String((i * 7919) % 1_000_003, radix: 36) + (i % 9 == 0 ? "\n" : " ") }
        try Data(text.utf8).write(to: dir.appendingPathComponent("a.md"))
        try Data("krótko".utf8).write(to: dir.appendingPathComponent("b.md"))
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/zip")
        p.arguments = ["-q", "t.zip", "a.md", "b.md"]
        p.currentDirectoryURL = dir
        try p.run()
        p.waitUntilExit()
        let zip = try Data(contentsOf: dir.appendingPathComponent("t.zip"))
        #expect(zip.count < text.utf8.count / 2)
        let back = try Zip.read(zip)
        #expect(back.count == 2)
        #expect(String(decoding: back[0].data, as: UTF8.self) == text)
        #expect(try Zip.read(zip, wanted: { $0 == "b.md" })[0].data.isEmpty)
        var bad = zip
        bad[bad.startIndex + 200] ^= 0xFF
        #expect(throws: Zip.Failure.self) { try Zip.read(bad) }
        #expect(throws: Zip.Failure.self) { try Zip.read(zip.dropLast(40)) }
    }

    @Test func toNieZip() { #expect(throws: Zip.Failure.notZip) { try Zip.read(Data("nie zip, tylko zwykły tekst".utf8)) } }

    @Test func kopiaZTelefonuMaUkladPelnejKopii() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let s = LocalStore(root: root)
        _ = try s.load()
        try s.apply(#"[{"k":"file","name":"progress.json","text":"{\"a\":1}"},{"k":"note","name":"10-Pojecia/Ściąga.md","content":"tekst","mtime":5}]"#)
        try s.safetyCopy("2026-12-30T120000Z")
        #expect(s.savedCopies() == ["przed-2026-12-30T120000Z"])
        let e = try s.savedCopy("przed-2026-12-30T120000Z")
        #expect(e.map(\.name) == ["data/progress.json", "vault/10-Pojecia/Ściąga.md"])
        #expect(String(decoding: e[1].data, as: UTF8.self) == "tekst")
        #expect(throws: (any Error).self) { try s.savedCopy("../data") }
    }
}
