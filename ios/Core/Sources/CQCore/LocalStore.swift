import Foundation

/// Dane aplikacji na telefonie: pliki JSON jak w wersji web, każda notatka w osobnym pliku i stan synchronizacji.
///
///     data/plan.json …     dane (ten sam format co wersja lokalna i web)
///     notes/<skrót>.json   {path, content, mtime}   — nazwa ze skrótu, bo ścieżka notatki bywa dłuższa niż limit nazwy pliku
///     dirs.json            foldery notatek
///     kv/…                 stan synchronizacji
///     journal.json         paczka zmian w trakcie zapisu (ubicie aplikacji w połowie niczego nie rozjedzie)
///     backups/RRRR-MM-DD/  kopia danych z pierwszego uruchomienia danego dnia (ostatnie 7)
///     corrupt/             pliki, których nie dało się odczytać (nic nie jest kasowane)
public final class LocalStore: @unchecked Sendable {
    public static let dataFiles = ["plan.json", "progress.json", "time_log.json", "settings.json"]

    public struct Snapshot: Sendable {
        public var files: [String: String] = [:]
        public var notes: [JSON] = []
        public var dirs: [String] = []
        public var kv: [String: String] = [:]
        /// Komunikaty dla użytkownika, np. o odtworzeniu pliku z kopii.
        public var notices: [String] = []

        public var json: JSON {
            ["files": .object(files.mapValues { .string($0) }), "notes": .array(notes),
             "dirs": .array(dirs.map { .string($0) }), "kv": .object(kv.mapValues { .string($0) })]
        }
    }

    public let root: URL
    private let fm = FileManager.default
    private let lock = NSLock()
    private var dirs: Set<String> = []

    public init(root: URL) { self.root = root }

    private func dir(_ name: String) -> URL { root.appendingPathComponent(name, isDirectory: true) }
    private var journal: URL { root.appendingPathComponent("journal.json") }

    // MARK: odczyt

    /// Rzuca, gdy istniejącego pliku nie da się teraz odczytać (np. telefon jeszcze nieodblokowany po restarcie):
    /// to nie uszkodzenie, więc niczego nie rusza, a ekran pozwala spróbować ponownie.
    public func load() throws -> Snapshot {
        lock.lock(); defer { lock.unlock() }
        for d in ["data", "notes", "kv", "backups"] { try fm.createDirectory(at: dir(d), withIntermediateDirectories: true, attributes: Self.protection) }
        var snap = Snapshot()
        if let d = try existing(journal) {
            // Dziennik jest zapisywany atomowo, więc albo jest cały (dokończ zapis), albo go nie ma.
            if let ops = try? JSON(parsing: d) { try applyFiles(ops.arr); try fm.removeItem(at: journal) } else { try quarantine(journal) }
        }
        for name in Self.dataFiles {
            let url = dir("data").appendingPathComponent(name)
            guard let d = try existing(url) else { continue }
            if let t = Self.object(d) { snap.files[name] = t; continue }
            if let (t, day) = try restore(name, bad: [String(decoding: d, as: UTF8.self)]) {
                snap.files[name] = t
                snap.notices.append("Plik \(name) był uszkodzony. Odtworzyłem go z kopii z dnia \(day).")
            } else { snap.notices.append("Plik \(name) był uszkodzony i nie ma jego kopii. Uszkodzony plik został zachowany.") }
        }
        for url in try fm.contentsOfDirectory(at: dir("notes"), includingPropertiesForKeys: nil).sorted(by: { $0.path < $1.path }) where url.pathExtension == "json" {
            guard let d = try existing(url) else { continue }
            if let n = try? JSON(parsing: d), !n.path.str.isEmpty, case .string = n.content { snap.notes.append(n) } else {
                try quarantine(url)
                snap.notices.append("Jedna z notatek była nie do odczytania. Plik został zachowany.")
            }
        }
        if let d = try existing(root.appendingPathComponent("dirs.json")), let j = try? JSON(parsing: d) { snap.dirs = j.strings }
        dirs = Set(snap.dirs)
        for url in try fm.contentsOfDirectory(at: dir("kv"), includingPropertiesForKeys: nil) {
            if let d = try existing(url) { snap.kv[url.lastPathComponent] = String(decoding: d, as: UTF8.self) }
        }
        return snap
    }

    /// Treść pliku albo nil, gdy go nie ma. Inny błąd (brak dostępu, dysk) rzuca.
    private func existing(_ url: URL) throws -> Data? {
        guard fm.fileExists(atPath: url.path) else { return nil }
        return try Data(contentsOf: url)
    }

    private static func object(_ d: Data) -> String? {
        guard let j = try? JSON(parsing: d), case .object(let o) = j, !o.isEmpty else { return nil }
        return String(decoding: d, as: UTF8.self)
    }

    // MARK: zapis

    /// Paczka zmian z silnika. Rzuca, gdy dysk odmówił zapisu (silnik ponowi ją przy następnej zmianie).
    public func apply(_ opsText: String) throws {
        lock.lock(); defer { lock.unlock() }
        let ops = try JSON(parsing: opsText).arr
        if ops.count > 1 {
            try write(Data(opsText.utf8), to: journal)
            try applyFiles(ops)
            try fm.removeItem(at: journal)
        } else { try applyFiles(ops) }
    }

    private func applyFiles(_ ops: [JSON]) throws {
        var dirsChanged = false
        if dirs.isEmpty, let d = try? Data(contentsOf: root.appendingPathComponent("dirs.json")), let j = try? JSON(parsing: d) { dirs = Set(j.strings) }
        for o in ops {
            let name = o.name.str
            switch o.k.str {
            case "file" where Self.dataFiles.contains(name): try write(Data(o.text.str.utf8), to: dir("data").appendingPathComponent(name))
            case "kv": try write(Data(o.text.str.utf8), to: dir("kv").appendingPathComponent(name.replacingOccurrences(of: "/", with: "_")))
            case "note":
                let url = noteURL(name)
                if o.content.isNull { if fm.fileExists(atPath: url.path) { try fm.removeItem(at: url) } } else {
                    try write(Data((["path": o.name, "content": o.content, "mtime": o.mtime] as JSON).encoded().utf8), to: url)
                }
            case "dir": if o.on.isOn { dirs.insert(name) } else { dirs.remove(name) }; dirsChanged = true
            default: break
            }
        }
        if dirsChanged { try write(Data(JSON.array(dirs.sorted().map { .string($0) }).encoded().utf8), to: root.appendingPathComponent("dirs.json")) }
    }

    func noteURL(_ path: String) -> URL { dir("notes").appendingPathComponent(Self.hash(path) + ".json") }

    /// Skrót ścieżki (FNV-1a, 2×64 bity) — tylko nazwa pliku, nie zabezpieczenie.
    static func hash(_ s: String) -> String {
        var a: UInt64 = 0xcbf2_9ce4_8422_2325, b: UInt64 = 0x8422_2325_cbf2_9ce4
        for u in s.utf8 { a = (a ^ UInt64(u)) &* 0x100_0000_01b3; b = (b ^ UInt64(u ^ 0x5a)) &* 0x100_0000_01b3 }
        return [a, b].map { let h = String($0, radix: 16); return String(repeating: "0", count: 16 - h.count) + h }.joined()
    }

    private static var protection: [FileAttributeKey: Any]? {
        #if os(iOS)
        [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
        #else
        nil
        #endif
    }

    private func write(_ data: Data, to url: URL) throws {
        #if os(iOS)
        try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        #else
        try data.write(to: url, options: .atomic)
        #endif
    }

    // MARK: kopie

    private func backupDays() -> [String] { ((try? fm.contentsOfDirectory(atPath: dir("backups").path)) ?? []).filter { !$0.hasPrefix(".") }.sorted() }

    /// Kopia dzienna. Wołana dopiero, gdy silnik potwierdzi, że dane są dobre.
    public func dailyBackup(_ today: String) {
        lock.lock(); defer { lock.unlock() }
        let to = dir("backups").appendingPathComponent(today, isDirectory: true)
        guard !fm.fileExists(atPath: to.path), fm.fileExists(atPath: dir("data").appendingPathComponent("progress.json").path) else { return }
        try? copyData(to: to, notes: false)
        let daily = backupDays().filter { $0.count == 10 }
        for d in daily.dropLast(7) { try? fm.removeItem(at: dir("backups").appendingPathComponent(d)) }
    }

    private func copyData(to: URL, notes: Bool) throws {
        try fm.createDirectory(at: to, withIntermediateDirectories: true, attributes: Self.protection)
        for n in Self.dataFiles {
            let from = dir("data").appendingPathComponent(n)
            if fm.fileExists(atPath: from.path) { try fm.copyItem(at: from, to: to.appendingPathComponent(n)) }
        }
        if notes { try fm.copyItem(at: dir("notes"), to: to.appendingPathComponent("notes")) }
    }

    /// Pełna kopia przed operacją, która zastępuje dane (wczytanie kopii, zmiana konta). Zostają 3 ostatnie.
    public func safetyCopy(_ stamp: String) throws {
        lock.lock(); defer { lock.unlock() }
        let name = "przed-\(stamp)"
        let to = dir("backups").appendingPathComponent(name)
        if fm.fileExists(atPath: to.path) { try fm.removeItem(at: to) }
        try copyData(to: to, notes: true)
        for d in backupDays().filter({ $0.hasPrefix("przed-") }).dropLast(3) { try? fm.removeItem(at: dir("backups").appendingPathComponent(d)) }
    }

    /// Kopie leżące na telefonie, od najnowszej: „przed-…” (całość) i dzienne (dane bez notatek).
    public func savedCopies() -> [String] {
        lock.lock(); defer { lock.unlock() }
        let all = backupDays()
        return all.filter { $0.hasPrefix("przed-") }.reversed() + all.filter { $0.count == 10 }.reversed()
    }

    /// Kopia w układzie „Pełnej kopii” (data/…, vault/…), więc czyta ją ten sam import.
    public func savedCopy(_ name: String) throws -> [Zip.Entry] {
        lock.lock(); defer { lock.unlock() }
        guard backupDays().contains(name) else { throw CocoaError(.fileNoSuchFile) }
        let from = dir("backups").appendingPathComponent(name)
        var out: [Zip.Entry] = []
        for n in Self.dataFiles where fm.fileExists(atPath: from.appendingPathComponent(n).path) { out.append(Zip.Entry(name: "data/\(n)", data: try Data(contentsOf: from.appendingPathComponent(n)))) }
        let notes = from.appendingPathComponent("notes")
        for f in (try? fm.contentsOfDirectory(atPath: notes.path))?.sorted() ?? [] where f.hasSuffix(".json") {
            guard let j = try? JSON(parsing: Data(contentsOf: notes.appendingPathComponent(f))), !j.path.str.isEmpty else { continue }
            out.append(Zip.Entry(name: "vault/\(j.path.str)", data: Data(j.content.str.utf8), date: Date(timeIntervalSince1970: j.mtime.dbl)))
        }
        return out
    }

    /// Odkłada zły plik do `corrupt/` i wstawia najnowszą kopię o innej treści. Zwraca ją z dniem kopii albo nil, gdy takiej nie ma.
    private func restore(_ name: String, bad: Set<String>) throws -> (String, String)? {
        let url = dir("data").appendingPathComponent(name)
        if fm.fileExists(atPath: url.path) { try quarantine(url) }
        for d in backupDays().filter({ $0.count == 10 }).reversed() {
            guard let data = try? Data(contentsOf: dir("backups").appendingPathComponent(d).appendingPathComponent(name)), let t = Self.object(data), !bad.contains(t) else { continue }
            try write(data, to: url)
            return (t, d)
        }
        return nil
    }

    private var rejected: [String: Set<String>] = [:]

    /// Plik jest poprawnym JSON-em, ale logika go nie przyjmuje: odkłada tylko ten plik i wraca do ostatniej innej kopii.
    public func reject(_ name: String, content: String) throws {
        lock.lock(); defer { lock.unlock() }
        rejected[name, default: []].insert(content)
        _ = try restore(name, bad: rejected[name]!)
    }

    private func quarantine(_ url: URL) throws {
        try fm.createDirectory(at: dir("corrupt"), withIntermediateDirectories: true, attributes: Self.protection)
        var to = dir("corrupt").appendingPathComponent(url.lastPathComponent)
        var i = 2
        while fm.fileExists(atPath: to.path) { to = dir("corrupt").appendingPathComponent("\(i)-\(url.lastPathComponent)"); i += 1 }
        try fm.moveItem(at: url, to: to)
    }

    /// Usuwa dane z telefonu (po wylogowaniu na życzenie). Kopie bezpieczeństwa też znikają.
    public func eraseAll() throws {
        lock.lock(); defer { lock.unlock() }
        dirs = []
        if fm.fileExists(atPath: root.path) { try fm.removeItem(at: root) }
    }
}
