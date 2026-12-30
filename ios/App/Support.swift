import CQCore
import SwiftUI
import UIKit

extension Binding where Value == JSON {
    /// Pole tekstowe obiektu JSON.
    func text(_ key: String) -> Binding<String> {
        Binding<String>(get: { wrappedValue[key].str }, set: { if $0 != wrappedValue[key].str { wrappedValue[key] = .string($0) } })
    }
    func number(_ key: String) -> Binding<Int> { Binding<Int>(get: { wrappedValue[key].int }, set: { wrappedValue[key] = .int($0) }) }
    func flag(_ key: String) -> Binding<Bool> { Binding<Bool>(get: { wrappedValue[key].isOn }, set: { wrappedValue[key] = .bool($0) }) }
}

/// Daty w postaci zapisywanej w danych („2026-12-30” oraz pełny czas z przesunięciem strefy).
enum Stamp {
    static func day(_ iso: String) -> Date? {
        let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: p[0], month: p[1], day: p[2], hour: 12))
    }

    static func time(_ iso: String) -> Date? {
        let f = ISO8601DateFormatter()
        if let d = f.date(from: iso) { return d }
        f.formatOptions.insert(.withFractionalSeconds)
        return f.date(from: iso)
    }

    static func iso(_ d: Date) -> String {
        let f = ISO8601DateFormatter()
        f.timeZone = .current
        f.formatOptions = [.withFullDate, .withTime, .withDashSeparatorInDate, .withColonSeparatorInTime, .withColonSeparatorInTimeZone, .withTimeZone]
        return f.string(from: d)
    }

    static func label(_ iso: String) -> String { time(iso)?.formatted(.dateTime.day().month().hour().minute()) ?? iso }
}

/// Krótki identyfikator nowego elementu planu, jak w wersji web (przedrostek + 10 znaków).
func newId(_ prefix: String) -> String { prefix + UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased().prefix(10) }

/// Plik do wysłania: arkusz systemowy (Pliki, AirDrop, poczta).
struct SharedFile: Identifiable { let id = UUID(); let url: URL }

struct ShareSheet: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [url], applicationActivities: nil) }
    func updateUIViewController(_ c: UIActivityViewController, context: Context) {}
}

/// Zapisuje tekst albo ZIP do pliku tymczasowego i pokazuje arkusz udostępniania.
enum Export {
    static func file(_ name: String, _ data: Data) throws -> SharedFile {
        let dir = FileManager.default.temporaryDirectory.appending(path: "eksport", directoryHint: .isDirectory)
        try? FileManager.default.removeItem(at: dir)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appending(path: name)
        try data.write(to: url, options: [.atomic, .completeFileProtection])
        return SharedFile(url: url)
    }

    static func zip(_ r: JSON) async -> Data {
        await Task.detached(priority: .userInitiated) {
            Zip.write(r.entries.arr.map { e in
                Zip.Entry(name: e.name.str, data: Data(e["text"].str.utf8), date: e.mtime.dbl > 0 ? Date(timeIntervalSince1970: e.mtime.dbl / 1000) : Date())
            })
        }.value
    }

    static func account(_ model: AppModel) async throws -> SharedFile {
        try file("cyber-quest-kopia-\(AppClock.day()).zip", await zip(try await model.get("/x/export/account")))
    }
    static func notes(_ model: AppModel) async throws -> SharedFile {
        try file("cyber-quest-notatki-\(AppClock.day()).zip", await zip(try await model.get("/x/export/notes")))
    }
    static func planJSON(_ model: AppModel) async throws -> SharedFile {
        try file("cyber-quest-plan.json", Data(try await model.get("/api/export/json").encoded().utf8))
    }
    static func planMarkdown(_ model: AppModel) async throws -> SharedFile {
        try file("cyber-quest-plan.md", Data(try await model.get("/api/export/markdown").str.utf8))
    }
}

/// Czyta wybrane pliki, ZIP-y i foldery w postaci, którą rozumie silnik (`/x/collect-…`).
nonisolated enum PickedFiles {
    static func read(_ urls: [URL]) throws -> JSON {
        .array(try urls.map { url in
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            var isDir: ObjCBool = false
            FileManager.default.fileExists(atPath: url.path, isDirectory: &isDir)
            if isDir.boolValue { return ["name": "folder.zip", "entries": .array(try folder(url))] }
            let data = try coordinated(url)
            if url.pathExtension.lowercased() == "zip" {
                let list = try Zip.read(data, wanted: textual)
                return ["name": .string(url.lastPathComponent), "entries": .array(list.map { entry($0.name, $0.isDirectory, $0.data) })]
            }
            return ["name": .string(url.lastPathComponent), "text": .string(String(decoding: data, as: UTF8.self))]
        })
    }

    /// Rozpakowana kopia z telefonu, jakby była wybranym plikiem ZIP.
    static func zipped(_ list: [Zip.Entry]) -> JSON { [["name": "kopia.zip", "entries": .array(list.map { entry($0.name, $0.isDirectory, $0.data) })]] }

    private static func textual(_ n: String) -> Bool { let l = n.lowercased(); return l.hasSuffix(".md") || l.hasSuffix(".json") }
    private static func entry(_ name: String, _ dir: Bool, _ data: Data) -> JSON {
        var t = String(decoding: data, as: UTF8.self)
        if t.hasPrefix("\u{FEFF}") { t.removeFirst() }
        return ["name": .string(name), "dir": .bool(dir), "data": .string(t)]
    }

    /// Plik może leżeć w iCloud: koordynator pobiera go przed odczytem.
    private static func coordinated(_ url: URL) throws -> Data {
        var out: Result<Data, any Error> = .failure(CocoaError(.fileReadUnknown))
        var err: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &err) { u in out = Result { try Data(contentsOf: u) } }
        if let err { throw err }
        return try out.get()
    }

    private static func folder(_ root: URL) throws -> [JSON] {
        let base = root.standardizedFileURL.path
        guard let walk = FileManager.default.enumerator(at: root, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles]) else { return [] }
        var out: [JSON] = []
        for case let u as URL in walk {
            let path = u.standardizedFileURL.path
            guard path.hasPrefix(base + "/") else { continue }
            let dir = (try? u.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            let name = "wybrany-folder/" + path.dropFirst(base.count + 1) + (dir ? "/" : "")
            out.append(entry(name, dir, !dir && textual(name) ? try Data(contentsOf: u) : Data()))
        }
        return out
    }
}

/// Lista dni planu z wyszukiwaniem (powiązanie notatki, wpis czasu).
struct DayPicker: View {
    let current: String
    let pick: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    var body: some View {
        NavigationStack {
            Load(url: "/api/days/list") { d in
                List {
                    if !current.isEmpty { Button("Bez powiązania", role: .destructive) { pick(""); dismiss() } }
                    ForEach(d.days.arr.filter { query.isEmpty || $0.label.str.localizedStandardContains(query) }.map(Row.init)) { r in
                        Button { pick(r.id); dismiss() } label: {
                            HStack { Text(r.label); Spacer(); if r.id == current { Image(systemName: "checkmark").accessibilityLabel("wybrany") } }
                        }
                        .foregroundStyle(Theme.text)
                    }
                }
            }
            .searchable(text: $query, prompt: "Szukaj dnia, np. T3 albo temat")
            .navigationTitle("Dzień planu").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } } }
        }
    }

    private struct Row: Identifiable {
        let id: String, label: String
        init(_ j: JSON) { id = j.id.str; label = j.label.str }
    }
}

/// Nazwa dnia planu z jego identyfikatora.
struct DayName: View {
    let id: String
    @Environment(AppModel.self) private var model
    @State private var name = ""
    var body: some View {
        Text(id.isEmpty ? "brak" : name.isEmpty ? id : name).multilineTextAlignment(.trailing)
            .task(id: id) { if !id.isEmpty { name = (try? await model.get("/api/days/list"))?.days.arr.first { $0.id.str == id }?.label.str ?? "" } }
    }
}
