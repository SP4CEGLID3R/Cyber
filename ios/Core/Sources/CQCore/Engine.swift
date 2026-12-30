#if canImport(JavaScriptCore)
import Foundation
import JavaScriptCore

public struct EngineError: Error, LocalizedError, Sendable {
    public let status: Int
    public let message: String
    public let code: String
    public init(status: Int, message: String, code: String = "") { self.status = status; self.message = message; self.code = code }
    public var errorDescription: String? { message }
}

/// Logika aplikacji (ten sam kod JS co w wersji web) w JavaScriptCore, na własnej kolejce poza głównym wątkiem.
/// Cały stan klasy jest używany tylko na `queue`, stąd `@unchecked Sendable`.
public final class Engine: @unchecked Sendable {
    public struct Resources: Sendable {
        public var engine, constants, lessons, reference, plan, areas: String

        public init(folder: URL) throws {
            func read(_ n: String) throws -> String { try String(contentsOf: folder.appendingPathComponent(n), encoding: .utf8) }
            engine = try read("engine.js")
            constants = try read("constants.json")
            lessons = try read("lessons.json")
            reference = try read("reference.json")
            plan = try read("plan-default.json")
            areas = (try? read("areas.json")) ?? ""
        }
    }

    /// Zapytanie sieciowe: (metoda, adres, treść) → (kod HTTP, treść). Rzuca przy braku połączenia.
    public typealias Net = @Sendable (String, String, String?) async throws -> (Int, String)

    private let queue = DispatchQueue(label: "cq.engine", qos: .userInitiated)
    private let store: LocalStore
    private var ctx: JSContext?
    private var api: JSValue?
    private var pending: [Int: CheckedContinuation<JSON, any Error>] = [:]
    private var nextId = 0
    private var lastException = ""
    private var net: Net?
    private var clockOffset: TimeInterval = 0
    private var onEvent: (@Sendable (String, JSON) -> Void)?

    public init(store: LocalStore) { self.store = store }

    public func start(resources: Resources, today: String, clockOffset: TimeInterval = 0, net: @escaping Net, onEvent: @escaping @Sendable (String, JSON) -> Void) async throws -> [String] {
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<[String], any Error>) in
            queue.async {
                self.net = net
                self.onEvent = onEvent
                self.clockOffset = clockOffset
                do {
                    var snap = try self.store.load()
                    var notices = snap.notices
                    var err = try self.boot(resources, snap)
                    if !err.isEmpty {
                        // Błąd zapisu (np. pełny dysk) to nie wina danych. Tak samo błąd, który występuje też bez żadnych plików.
                        try self.throwIfNotSaved()
                        var empty = snap
                        empty.files = [:]
                        guard try self.boot(resources, empty, dry: true).isEmpty else { throw EngineError(status: 500, message: err) }
                    }
                    var tries = 0
                    while !err.isEmpty, !snap.files.isEmpty, tries < 40 {
                        tries += 1
                        // Pliki są poprawnym JSON-em, ale logika ich nie przyjmuje. Winne są te, z którymi silnik nie wstaje.
                        let bad = try snap.files.keys.sorted().filter { name in
                            var only = snap
                            only.files = snap.files.filter { $0.key == name }
                            return try !self.boot(resources, only, dry: true).isEmpty
                        }
                        for name in bad.isEmpty ? Array(snap.files.keys) : bad { try self.store.reject(name, content: snap.files[name]!) }
                        notices.append("Dane (\(bad.isEmpty ? "kilka plików" : bad.joined(separator: ", "))) były uszkodzone, więc wczytałem ostatnią dobrą kopię. Poprzednie pliki zostały zachowane.")
                        snap = try self.store.load()
                        err = try self.boot(resources, snap)
                        try self.throwIfNotSaved()
                    }
                    if !err.isEmpty { throw EngineError(status: 500, message: err) }
                    self.store.dailyBackup(today)
                    c.resume(returning: notices)
                } catch { c.resume(throwing: error) }
            }
        }
    }

    private var saveError: (any Error)?
    private func throwIfNotSaved() throws { if let e = saveError { throw e } }

    private func boot(_ r: Resources, _ snap: LocalStore.Snapshot, dry: Bool = false) throws -> String {
        guard let ctx = JSContext() else { throw EngineError(status: 500, message: "Nie udało się uruchomić silnika") }
        self.ctx = ctx
        lastException = ""
        saveError = nil
        ctx.exceptionHandler = { [weak self] _, e in self?.lastException = e?.toString() ?? "błąd" }
        install(ctx, dry: dry)
        if clockOffset != 0 { // tylko testy: przesunięty zegar
            ctx.evaluateScript("{ const R = Date, o = \(Int(clockOffset * 1000)); globalThis.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + o); } static now() { return R.now() + o; } }; }")
        }
        ctx.evaluateScript(r.engine, withSourceURL: URL(string: "engine.js"))
        guard lastException.isEmpty, let api = ctx.objectForKeyedSubscript("CQ"), api.isObject else {
            throw EngineError(status: 500, message: "Silnik: \(lastException)")
        }
        self.api = api
        let out = api.invokeMethod("boot", withArguments: [r.constants, r.lessons, r.reference, r.plan, r.areas, snap.json.encoded()])
        return lastException.isEmpty ? (out?.toString() ?? "") : lastException
    }

    /// `dry`: próba bez zapisu na dysk (szukanie uszkodzonego pliku).
    private func install(_ ctx: JSContext, dry: Bool) {
        let persist: @convention(block) (String) -> String = { [store, weak self] ops in
            if dry { return "" }
            do { try store.apply(ops); return "" } catch { self?.saveError = error; return error.localizedDescription }
        }
        let reply: @convention(block) (Int, Int, String) -> Void = { [weak self] id, status, text in
            guard let c = self?.pending.removeValue(forKey: id) else { return }
            let data = (try? JSON(parsing: text)) ?? .null
            if status == 200 { c.resume(returning: data) } else {
                c.resume(throwing: EngineError(status: status, message: data.detail.str.isEmpty ? "Coś poszło nie tak" : data.detail.str, code: data.code.str))
            }
        }
        let event: @convention(block) (String, String) -> Void = { [weak self] name, text in
            self?.onEvent?(name, (try? JSON(parsing: text)) ?? .null)
        }
        let random: @convention(block) (Int) -> String = { n in
            var g = SystemRandomNumberGenerator()
            return (0..<max(0, n)).map { _ in String(format: "%02x", UInt8.random(in: 0...255, using: &g)) }.joined()
        }
        let tz: @convention(block) (Double) -> Int = { ms in
            TimeZone.autoupdatingCurrent.secondsFromGMT(for: Date(timeIntervalSince1970: ms / 1000)) / 60
        }
        let fetch: @convention(block) (Int, String) -> Void = { [weak self] id, text in
            guard let self, let net = self.net else { return }
            let r = (try? JSON(parsing: text)) ?? .null
            let method = r.method.str, url = r.url.str, body = r.body.isNull ? nil : r.body.str
            Task {
                do {
                    let (status, text) = try await net(method, url, body)
                    self.fetched(id, status, text)
                } catch { self.fetched(id, 0, error.localizedDescription) }
            }
        }
        let log: @convention(block) (String) -> Void = { _ in }
        let all: [(String, Any)] = [("__cq_persist", persist), ("__cq_reply", reply), ("__cq_event", event), ("__cq_random", random),
                                    ("__cq_tz", tz), ("__cq_fetch", fetch), ("__cq_log", log)]
        for (name, f) in all { ctx.setObject(f, forKeyedSubscript: name as NSString) }
    }

    private func fetched(_ id: Int, _ status: Int, _ text: String) {
        queue.async { _ = self.api?.invokeMethod("fetchDone", withArguments: [id, status, text]) }
    }

    public func request(_ method: String, _ url: String, _ body: JSON? = nil) async throws -> JSON {
        let text = body?.encoded() ?? ""
        return try await withCheckedThrowingContinuation { c in
            queue.async {
                guard let api = self.api else { c.resume(throwing: EngineError(status: 503, message: "Silnik jeszcze nie działa")); return }
                self.nextId += 1
                let id = self.nextId
                self.pending[id] = c
                self.lastException = ""
                _ = api.invokeMethod("request", withArguments: [id, method, url, text])
                if !self.lastException.isEmpty, let c = self.pending.removeValue(forKey: id) {
                    c.resume(throwing: EngineError(status: 500, message: self.lastException))
                }
            }
        }
    }

    /// Zatrzymuje silnik i usuwa dane z dysku.
    public func erase() async throws {
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, any Error>) in
            queue.async {
                self.api = nil
                self.ctx = nil
                do { try self.store.eraseAll(); c.resume() } catch { c.resume(throwing: error) }
            }
        }
    }
}
#endif
