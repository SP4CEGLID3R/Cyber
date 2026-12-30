import AuthenticationServices
import CQCore
import CryptoKit
import Foundation
import Observation
import os
import SwiftUI

/// Zapytania silnika do bazy konta. Token dokleja się tutaj i tylko dla adresu Firestore, więc nie trafia do JavaScriptu.
nonisolated final class CloudNet: Sendable {
    private let account = OSAllocatedUnfairLock<Account?>(initialState: nil)
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 30
        c.httpShouldSetCookies = false
        c.urlCache = nil
        return URLSession(configuration: c)
    }()

    func use(_ a: Account) { account.withLock { $0 = a } }

    func http(_ method: String, _ url: String, _ headers: [String: String], _ body: String?) async throws -> (Int, String) {
        guard let u = URL(string: url), u.scheme == "https" else { throw URLError(.badURL) }
        var r = URLRequest(url: u)
        r.httpMethod = method
        for (k, v) in headers { r.setValue(v, forHTTPHeaderField: k) }
        r.httpBody = body.map { Data($0.utf8) }
        let (d, res) = try await session.data(for: r)
        return ((res as? HTTPURLResponse)?.statusCode ?? 0, String(decoding: d, as: UTF8.self))
    }

    func database(_ method: String, _ url: String, _ body: String?) async throws -> (Int, String) {
        guard URL(string: url)?.host() == "firestore.googleapis.com" else { throw URLError(.badURL) }
        guard let a = account.withLock({ $0 }) else { return (401, "") }
        func send(_ force: Bool) async throws -> (Int, String) {
            let token: String
            do { token = try await a.idToken(force: force) } catch Account.Failure.expired { return (401, "") }
            return try await http(method, url, ["Authorization": "Bearer \(token)", "Content-Type": "application/json"], body)
        }
        let r = try await send(false)
        return r.0 == 401 ? try await send(true) : r
    }
}

/// Konto i synchronizacja w tle. Aplikacja działa w całości bez nich.
@Observable
final class Cloud {
    private(set) var session: Account.Session?
    private(set) var clientId = ""
    private(set) var running = false
    private(set) var last = ""
    private(set) var pending = 0
    private(set) var problem = ""
    /// Dane na telefonie należą do innego konta: potrzebna decyzja użytkownika.
    var otherAccount = false
    /// Było zalogowane, ale sesji nie da się odczytać (wygasła albo zmienił się podpis aplikacji).
    private(set) var needsLogin = false

    private(set) var projectId = ""
    private var account: Account?
    private let net: CloudNet
    private let engine: Engine
    private var planned: Task<Void, Never>?
    private var lastFull = Date.distantPast
    @ObservationIgnored weak var model: AppModel?

    private static let clientKey = "cq-google-client", signedKey = "cq-signed-in"

    init(engine: Engine, net: CloudNet) { self.engine = engine; self.net = net }

    func start() async {
        guard account == nil, let c = try? await engine.request("GET", "/x/config") else { return }
        projectId = c.projectId.str
        clientId = UserDefaults.standard.string(forKey: Self.clientKey) ?? (Bundle.main.object(forInfoDictionaryKey: "CQGoogleClientID") as? String ?? "").trimmingCharacters(in: .whitespaces)
        let net = net
        let a = Account(apiKey: c.apiKey.str, http: { try await net.http($0, $1, $2, $3) })
        await a.observe { s in
            Task { @MainActor [weak self] in self?.sessionChanged(s) }
        }
        account = a
        net.use(a)
        session = Keychain.load()
        needsLogin = session == nil && UserDefaults.standard.bool(forKey: Self.signedKey)
        await a.restore(session)
        await info()
        plan(after: 1, full: true)
    }

    private func sessionChanged(_ s: Account.Session?) {
        session = s
        if s == nil { needsLogin = true }
        if !Keychain.save(s), s != nil { problem = "Nie udało się zapamiętać logowania. Po ponownym uruchomieniu zaloguj się jeszcze raz." }
    }

    private func info() async {
        guard let i = try? await engine.request("GET", "/x/sync") else { return }
        last = i.last.str
        pending = i.pending.int
    }

    // MARK: logowanie

    func setClient(_ id: String) throws {
        let v = id.trimmingCharacters(in: .whitespacesAndNewlines)
        guard v.isEmpty || Account.isClientId(v) else { throw Account.Failure.badClient }
        clientId = v
        UserDefaults.standard.set(v, forKey: Self.clientKey)
    }

    /// GoogleService-Info.plist z konsoli Firebase: bierzemy z niego tylko identyfikator klienta.
    func setClient(plist url: URL) throws {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let p = try PropertyListSerialization.propertyList(from: Data(contentsOf: url), format: nil) as? [String: Any], let id = p["CLIENT_ID"] as? String else {
            throw Account.Failure.server("w tym pliku nie ma CLIENT_ID (najpierw włącz logowanie Google i pobierz plik jeszcze raz)")
        }
        if let project = p["PROJECT_ID"] as? String, project != projectId { throw Account.Failure.server("to plik z innego projektu Firebase (\(project))") }
        try setClient(id)
    }

    func signIn(_ web: WebAuthenticationSession) async {
        guard let account else { return }
        problem = ""
        do {
            let r = try Account.request(clientId: clientId, random: { n in var g = SystemRandomNumberGenerator(); return (0..<n).map { _ in UInt8.random(in: 0...255, using: &g) } },
                                        sha256: { Array(SHA256.hash(data: Data($0.utf8))) })
            let back = try await web.authenticate(using: r.url, callbackURLScheme: r.scheme)
            let s = try await account.finish(r, callback: back)
            session = s
            needsLogin = false
            UserDefaults.standard.set(true, forKey: Self.signedKey)
            await sync(full: true)
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin {
            return
        } catch Account.Failure.cancelled { return } catch let e as URLError {
            problem = e.code == .notConnectedToInternet ? "Do logowania potrzebny jest internet." : e.localizedDescription
        } catch { problem = error.localizedDescription }
    }

    func signOut(erase: Bool) async {
        planned?.cancel()
        await account?.signOut()
        Keychain.save(nil)
        session = nil
        needsLogin = false
        problem = ""
        UserDefaults.standard.set(false, forKey: Self.signedKey)
        if erase { await model?.eraseAndRestart(); await info() }
    }

    // MARK: synchronizacja

    /// Po zmianach czekamy chwilę, żeby wysłać je razem.
    func plan(after seconds: Double = 8, full: Bool = false) {
        guard session != nil else { return }
        planned?.cancel()
        planned = Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            guard !Task.isCancelled else { return }
            self?.planned = nil
            await self?.sync(full: full)
        }
    }

    var hasPlanned: Bool { planned != nil }

    func becameActive() { plan(after: 0.5, full: Date().timeIntervalSince(lastFull) > 120) }

    func sync(full: Bool, takeover: Bool = false) async {
        guard let session, model?.planDraft == nil else { return }
        if running, !takeover { plan(after: 5, full: full); return }
        running = true
        defer { running = false }
        do {
            if takeover { try model?.safetyCopy() }
            let r = try await engine.request("POST", "/x/sync", ["uid": .string(session.uid), "full": .bool(full), "takeover": .bool(takeover)])
            problem = ""
            otherAccount = false
            if full { lastFull = Date() }
            last = r.last.str
            pending = r.pending.int
            let c = r.conflicts.arr.count
            if c > 0 { model?.toast = Toast(text: "\(c) \(Words.plural(c, "notatka miała", "notatki miały", "notatek miało")) dwie wersje. Druga leży obok jako kopia.") }
        } catch let e as EngineError {
            await info()
            switch e.code {
            case "offline", "later": problem = e.message
            case "other-account": otherAccount = true; problem = e.message
            case "auth": needsLogin = true; self.session = nil; problem = e.message
            case "busy": plan(after: 10, full: full)
            default: problem = e.message
            }
        } catch { problem = error.localizedDescription }
    }
}
