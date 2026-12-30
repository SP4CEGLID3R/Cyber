import Foundation
import Testing
@testable import CQCore

struct AccountTests {
    private static let client = "123456789012-abcdefghijklmnop.apps.googleusercontent.com"

    /// Udawany serwer Google/Firebase; dane zmyślone.
    private actor Server {
        var calls: [(String, String)] = []
        var refreshStatus = 200
        func all() -> [(String, String)] { calls }
        func set(_ s: Int) { refreshStatus = s }
        func handle(_ url: String, _ body: String) throws -> (Int, String) {
            calls.append((url, body))
            if refreshStatus == 0 { throw URLError(.notConnectedToInternet) }
            if url.contains("oauth2.googleapis.com") { return (200, #"{"id_token":"google-token"}"#) }
            if url.contains("signInWithIdp") { return (200, #"{"localId":"u1","email":"ala@example.com","displayName":"Ala","idToken":"t1","refreshToken":"r1","expiresIn":"3600"}"#) }
            if refreshStatus != 200 { return (refreshStatus, #"{"error":{"message":"TOKEN_EXPIRED"}}"#) }
            return (200, #"{"id_token":"t2","refresh_token":"r2","expires_in":"3600"}"#)
        }
    }

    private func make(_ s: Server, now: @escaping @Sendable () -> Date = { Date() }) -> Account { Account(apiKey: "klucz", http: { _, u, _, b in try await s.handle(u, b ?? "") }, now: now) }

    private func request() throws -> Account.Request {
        try Account.request(clientId: Self.client, random: { Array(repeating: 7, count: $0) }, sha256: { Array($0.utf8.prefix(32)) })
    }

    @Test func adresLogowania() throws {
        let r = try request()
        let q = Dictionary(URLComponents(url: r.url, resolvingAgainstBaseURL: false)!.queryItems!.map { ($0.name, $0.value!) }, uniquingKeysWith: { a, _ in a })
        #expect(q["redirect_uri"] == "com.googleusercontent.apps.123456789012-abcdefghijklmnop:/oauth2redirect")
        #expect(q["code_challenge_method"] == "S256")
        #expect(!r.url.absoluteString.contains(r.verifier))
        #expect(throws: Account.Failure.badClient) { try Account.request(clientId: "coś", random: { _ in [] }, sha256: { _ in [] }) }
    }

    @Test func logowanieIOdswiezanie() async throws {
        let s = Server(), a = make(s), r = try request()
        await #expect(throws: Account.Failure.self) { try await a.finish(r, callback: URL(string: "x:/oauth2redirect?code=abc&state=inny")!) }
        #expect(await s.all().isEmpty)
        let done = try await a.finish(r, callback: URL(string: "x:/oauth2redirect?code=abc&state=\(r.state)")!)
        #expect(done == Account.Session(uid: "u1", email: "ala@example.com", name: "Ala", refresh: "r1"))
        #expect(await s.all()[0].1.contains("code_verifier=\(r.verifier)"))
        #expect(try await a.idToken() == "t1")
        #expect(try await a.idToken(force: true) == "t2")
        #expect(await s.all().last?.1 == "grant_type=refresh_token&refresh_token=r1")
    }

    @Test func wygaslaSesjaIBrakSieci() async throws {
        let s = Server(), a = make(s)
        await a.restore(.init(uid: "u1", email: "", name: "", refresh: "r1"))
        await s.set(0)
        await #expect(throws: URLError.self) { try await a.idToken() } // brak sieci nie wylogowuje
        await s.set(200)
        #expect(try await a.idToken() == "t2")
        await s.set(400)
        await #expect(throws: Account.Failure.expired) { try await a.idToken(force: true) }
        await #expect(throws: Account.Failure.expired) { try await a.idToken() }
    }

    @Test func dataPodpisu() {
        let xml = #"śmieci<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>ExpirationDate</key><date>2027-01-06T10:00:00Z</date></dict></plist>podpis"#
        #expect(Provisioning.expiration(Data(xml.utf8)) == ISO8601DateFormatter().date(from: "2027-01-06T10:00:00Z"))
        #expect(Provisioning.expiration(Data("nic".utf8)) == nil)
    }
}
