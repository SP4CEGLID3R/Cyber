import SwiftUI
import UIKit

/// Kolory jak w wersji web (static/css/base.css): grafit w ciemnym motywie, ciepła biel w jasnym.
enum Theme {
    static let bg = dynamic("15181d", "f4f2ed")
    static let panel = dynamic("1c2027", "fdfcf9")
    static let panel2 = dynamic("232831", "efede7")
    static let border = dynamic("2c323c", "d6d3cb")
    static let border2 = dynamic("3b4350", "b3afa5")
    static let text = dynamic("ece8e1", "1c1f24")
    static let muted = dynamic("a9b1bc", "555c66")
    static let ok = dynamic("4ade80", "17703a")
    static let err = dynamic("ff6b7a", "b4232f")
    static let warn = dynamic("fbbf24", "8a5a00")
    static let onAccent = dynamic("0b0d10", "ffffff")
    static let codeBg = dynamic("0e1014", "1b1e24")
    static let codeText = Color(hex: "e6e1d8")
    static let codeMuted = Color(hex: "a9b1bc")
    static let codeInline = dynamic("f0c58a", "8a4b00")

    static func dynamic(_ dark: String, _ light: String) -> Color {
        let d = UIColor(hex: dark), l = UIColor(hex: light)
        // @Sendable: SwiftUI rozwiązuje kolory także na wątku rysowania; domknięcie przypięte do głównego aktora by się tam wywaliło.
        return Color(uiColor: UIColor { @Sendable (t: UITraitCollection) -> UIColor in t.userInterfaceStyle == .light ? l : d })
    }

    /// Kolor etapu albo typu dnia: w ciemnym motywie neon, w jasnym przyciemniony do kontrastu 5,5:1 (jak util.tone).
    static func tone(_ hex: String) -> Color {
        let clean = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        guard clean.count == 6, UInt32(clean, radix: 16) != nil else { return Color.accentColor }
        return dynamic(clean, darkened(clean))
    }

    private static var cache: [String: String] = [:]

    private static func darkened(_ hex: String) -> String {
        if let c = cache[hex] { return c }
        let v = UInt32(hex, radix: 16) ?? 0
        let ch = [Double((v >> 16) & 255), Double((v >> 8) & 255), Double(v & 255)]
        let paper = luminance([239, 237, 231])
        var out = ch
        for step in 0..<80 {
            let k = 1 - Double(step) / 100
            out = ch.map { ($0 * k).rounded() }
            let l = luminance(out)
            if (paper + 0.05) / (l + 0.05) >= 5.5 { break }
        }
        let s = out.map { String(format: "%02x", Int($0)) }.joined()
        cache[hex] = s
        return s
    }

    private static func luminance(_ c: [Double]) -> Double {
        let l = c.map { x -> Double in
            let v = x / 255
            return v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
    }
}

nonisolated extension UIColor {
    convenience init(hex: String) {
        let v = UInt32(hex, radix: 16) ?? 0
        self.init(red: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
    }
}

extension Color {
    init(hex: String) { self.init(uiColor: UIColor(hex: hex)) }
}

extension EnvironmentValues {
    /// Jeden akcent na ekranie: kolor bieżącego etapu.
    @Entry var accent: Color = .accentColor
}
