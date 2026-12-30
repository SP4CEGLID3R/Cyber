import Foundation

/// Logowanie do konta Firebase zwykłymi zapytaniami HTTP: kod z Google → token Firebase → odświeżanie.
/// Bez zależności od systemu, więc testuje się na Linuksie; Safari, SHA-256 i Pęk kluczy dostarcza aplikacja.
public actor Account {
    public struct Session: Codable, Equatable, Sendable {
        public var uid, email, name, refresh: String
        public init(uid: String, email: String, name: String, refresh: String) { self.uid = uid; self.email = email; self.name = name; self.refresh = refresh }
    }

    public enum Failure: Error, LocalizedError, Equatable {
        case badClient, cancelled, expired, server(String)
        public var errorDescription: String? {
            switch self {
            case .badClient: "To nie wygląda na identyfikator klienta iOS. Powinien kończyć się na .apps.googleusercontent.com"
            case .cancelled: "Logowanie przerwane"
            case .expired: "Sesja wygasła. Zaloguj się ponownie. Dane na telefonie zostają."
            case .server(let m): "Logowanie nie wyszło: \(m)"
            }
        }
    }

    /// (metoda, adres, nagłówki, treść) → (kod HTTP, treść)
    public typealias Http = @Sendable (String, String, [String: String], String?) async throws -> (Int, String)

    private let apiKey: String
    private let http: Http
    private let now: @Sendable () -> Date
    private var session: Session?
    private var token = ""
    private var expires = Date.distantPast
    private var refreshing: Task<String, any Error>?
    /// Serwer może podmienić token odświeżania; aplikacja zapisuje wtedy nowy.
    private var onChange: (@Sendable (Session?) -> Void)?

    public init(apiKey: String, http: @escaping Http, now: @escaping @Sendable () -> Date = { Date() }) { self.apiKey = apiKey; self.http = http; self.now = now }

    public func observe(_ f: @escaping @Sendable (Session?) -> Void) { onChange = f }
    public func restore(_ s: Session?) { session = s; token = ""; expires = .distantPast; refreshing = nil }

    // MARK: Google (OAuth z PKCE)

    public struct Request: Sendable, Equatable {
        public let clientId, verifier, state: String
        public let url: URL
        public var scheme: String { Account.scheme(clientId) }
    }

    static func scheme(_ clientId: String) -> String { "com.googleusercontent.apps." + clientId.replacingOccurrences(of: ".apps.googleusercontent.com", with: "") }

    public static func isClientId(_ s: String) -> Bool { s.wholeMatch(of: /[0-9]{6,}-[a-z0-9]{10,}\.apps\.googleusercontent\.com/) != nil }

    /// `sha256` zwraca skrót tekstu, a `random` losowe bajty.
    public static func request(clientId: String, random: (Int) -> [UInt8], sha256: (String) -> [UInt8]) throws -> Request {
        guard isClientId(clientId) else { throw Failure.badClient }
        let verifier = base64url(random(32)), state = base64url(random(16))
        var c = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        c.queryItems = [
            URLQueryItem(name: "client_id", value: clientId), URLQueryItem(name: "redirect_uri", value: scheme(clientId) + ":/oauth2redirect"),
            URLQueryItem(name: "response_type", value: "code"), URLQueryItem(name: "scope", value: "openid email profile"),
            URLQueryItem(name: "code_challenge", value: base64url(sha256(verifier))), URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "state", value: state), URLQueryItem(name: "prompt", value: "select_account"),
        ]
        return Request(clientId: clientId, verifier: verifier, state: state, url: c.url!)
    }

    public static func base64url(_ b: [UInt8]) -> String {
        Data(b).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    /// Kończy logowanie po powrocie z przeglądarki.
    public func finish(_ r: Request, callback: URL) async throws -> Session {
        let q = Dictionary((URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
        if q["error"] == "access_denied" { throw Failure.cancelled }
        guard q["state"] == r.state, let code = q["code"], !code.isEmpty else { throw Failure.server(q["error"] ?? "niezgodna odpowiedź Google") }
        let g = try await form("https://oauth2.googleapis.com/token", ["client_id": r.clientId, "code": code, "code_verifier": r.verifier, "grant_type": "authorization_code", "redirect_uri": r.scheme + ":/oauth2redirect"])
        guard g.0 == 200, !g.1.id_token.str.isEmpty else { throw Failure.server(g.1.error_description.str.isEmpty ? "Google \(g.0)" : g.1.error_description.str) }
        return try await signIn(googleToken: g.1.id_token.str)
    }

    func signIn(googleToken: String) async throws -> Session {
        let body: JSON = ["postBody": .string(Self.encoded(["id_token": googleToken, "providerId": "google.com"])), "requestUri": "http://localhost", "returnSecureToken": true, "returnIdpCredential": false]
        let (status, text) = try await http("POST", "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=\(Words.enc(apiKey))", ["Content-Type": "application/json"], body.encoded())
        let j = (try? JSON(parsing: text)) ?? .null
        guard status == 200, !j.localId.str.isEmpty, !j.refreshToken.str.isEmpty else { throw Failure.server(Self.message(status, j)) }
        let s = Session(uid: j.localId.str, email: j.email.str, name: j.displayName.str, refresh: j.refreshToken.str)
        session = s
        keep(j.idToken.str, j.expiresIn.str)
        onChange?(s)
        return s
    }

    // MARK: token do bazy

    /// Ważny token; odświeża go najwyżej jedno zapytanie naraz. Rzuca `expired`, gdy trzeba zalogować się od nowa, a przy braku sieci błąd sieci.
    public func idToken(force: Bool = false) async throws -> String {
        guard let s = session else { throw Failure.expired }
        if !force, !token.isEmpty, expires > now() { return token }
        if let t = refreshing { return try await t.value }
        let job = Task { try await self.refresh(s) }
        refreshing = job
        defer { refreshing = nil }
        return try await job.value
    }

    private func refresh(_ s: Session) async throws -> String {
        let (status, j) = try await form("https://securetoken.googleapis.com/v1/token?key=\(Words.enc(apiKey))", ["grant_type": "refresh_token", "refresh_token": s.refresh])
        guard session?.uid == s.uid else { throw Failure.expired } // w międzyczasie wylogowano
        if status == 200, !j.id_token.str.isEmpty {
            keep(j.id_token.str, j.expires_in.str)
            if !j.refresh_token.str.isEmpty, j.refresh_token.str != s.refresh { var n = s; n.refresh = j.refresh_token.str; session = n; onChange?(n) }
            return token
        }
        let why = j.error.message.str
        if status == 400, ["TOKEN_EXPIRED", "USER_DISABLED", "USER_NOT_FOUND", "INVALID_REFRESH_TOKEN", "INVALID_GRANT"].contains(where: why.contains) {
            session = nil; token = ""
            onChange?(nil)
            throw Failure.expired
        }
        throw Failure.server(Self.message(status, j))
    }

    private func keep(_ t: String, _ seconds: String) { token = t; expires = now().addingTimeInterval(max(60, (Double(seconds) ?? 3600) - 120)) }

    public func signOut() { session = nil; token = ""; expires = .distantPast }

    private static func message(_ status: Int, _ j: JSON) -> String {
        let m = j.error.message.str
        if m.contains("OPERATION_NOT_ALLOWED") { return "logowanie przez Google jest wyłączone w projekcie Firebase" }
        if m.contains("INVALID_IDP_RESPONSE") || m.contains("audience") { return "ten identyfikator klienta nie należy do projektu Firebase tej aplikacji" }
        if m.contains("referer") || m.contains("API_KEY") { return "klucz API projektu nie pozwala na zapytania z telefonu (ograniczenie do stron WWW)" }
        return m.isEmpty ? "HTTP \(status)" : m
    }

    static func encoded(_ v: [String: String]) -> String { v.sorted { $0.key < $1.key }.map { "\($0.key)=\(Words.enc($0.value))" }.joined(separator: "&") }

    private func form(_ url: String, _ v: [String: String]) async throws -> (Int, JSON) {
        let (status, text) = try await http("POST", url, ["Content-Type": "application/x-www-form-urlencoded"], Self.encoded(v))
        return (status, (try? JSON(parsing: text)) ?? .null)
    }
}

/// Dane z podpisu aplikacji (embedded.mobileprovision): przy darmowym Apple ID podpis wygasa po 7 dniach.
public enum Provisioning {
    public static func expiration(_ data: Data) -> Date? {
        guard let a = data.range(of: Data("<?xml".utf8)), let b = data.range(of: Data("</plist>".utf8), in: a.lowerBound..<data.endIndex),
              let plist = try? PropertyListSerialization.propertyList(from: data.subdata(in: a.lowerBound..<b.upperBound), options: [], format: nil) as? [String: Any] else { return nil }
        return plist["ExpirationDate"] as? Date
    }
}
