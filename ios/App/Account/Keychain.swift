import CQCore
import Foundation
import Security

/// Sesja konta w Pęku kluczy. Bez grupy dostępu i bez stałego bundle ID, bo narzędzie podpisujące może je zmienić;
/// nieczytelny wpis oznacza tylko ponowne logowanie, dane na telefonie zostają.
nonisolated enum Keychain {
    private static var query: [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "cyber-quest", kSecAttrAccount as String: "konto"] }

    static func load() -> Account.Session? {
        var q = query
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return try? JSONDecoder().decode(Account.Session.self, from: d)
    }

    @discardableResult
    static func save(_ s: Account.Session?) -> Bool {
        guard let s, let d = try? JSONEncoder().encode(s) else { let r = SecItemDelete(query as CFDictionary); return r == errSecSuccess || r == errSecItemNotFound }
        let new: [String: Any] = [kSecValueData as String: d, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        let r = SecItemUpdate(query as CFDictionary, new as CFDictionary)
        if r == errSecSuccess { return true }
        SecItemDelete(query as CFDictionary)
        return SecItemAdd(query.merging(new) { a, _ in a } as CFDictionary, nil) == errSecSuccess
    }
}
