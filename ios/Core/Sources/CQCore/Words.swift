import Foundation

/// Polskie odmiany i formaty używane na ekranach.
public enum Words {
    public static func plural(_ n: Int, _ one: String, _ few: String, _ many: String) -> String {
        if n == 1 { return one }
        let d = abs(n) % 10, t = abs(n) % 100
        return (2...4).contains(d) && !(12...14).contains(t) ? few : many
    }

    /// „5 pytań”, „1 pytanie”.
    public static func questions(_ n: Int) -> String { "\(n) \(plural(n, "pytanie", "pytania", "pytań"))" }

    /// Zegar 05:09 albo 1:02:03; po czasie „-00:12”.
    public static func clock(_ seconds: Double) -> String {
        let s = Int(abs(seconds).rounded(.down))
        let two = { (n: Int) in n < 10 ? "0\(n)" : "\(n)" }
        let body = s >= 3600 ? "\(s / 3600):\(two(s % 3600 / 60)):\(two(s % 60))" : "\(two(s / 60)):\(two(s % 60))"
        return seconds <= -1 ? "-\(body)" : body
    }

    /// Minuty jako „45 min” albo „2 h 15 min”.
    public static func duration(minutes: Int) -> String {
        if minutes < 60 { return "\(minutes) min" }
        return minutes % 60 == 0 ? "\(minutes / 60) h" : "\(minutes / 60) h \(minutes % 60) min"
    }

    private static let months = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"]
    private static let monthsOf = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"]

    private static func parts(_ iso: String) -> (Int, Int, Int)? {
        let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, (1...12).contains(p[1]) else { return nil }
        return (p[0], p[1], p[2])
    }

    /// „2027-07-28” → „lipiec 2027”.
    public static func month(_ iso: String) -> String { parts(iso).map { "\(months[$0.1 - 1]) \($0.0)" } ?? "" }
    /// „2027-07-28” → „28 lipca”.
    public static func date(_ iso: String, year: Bool = false) -> String { parts(iso).map { "\($0.2) \(monthsOf[$0.1 - 1])\(year ? " \($0.0)" : "")" } ?? "" }

    /// „CompTIA Security+ (SY0-801)” → „CompTIA Security+”.
    public static func short(_ name: String) -> String { name.components(separatedBy: " (")[0] }

    /// Klawiatura telefonu zamienia „--” na pauzę i cudzysłowy na drukarskie; w komendzie muszą być zwykłe.
    public static func plain(_ s: String) -> String {
        var out = ""
        for c in s {
            switch c {
            case "—": out += "--"
            case "–": out += "-"
            case "„", "”", "“", "«", "»": out += "\""
            case "’", "‘", "‚": out += "'"
            case "…": out += "..."
            case "\u{00A0}": out += " "
            default: out.append(c)
            }
        }
        return out
    }

    /// Część adresu URL.
    public static func enc(_ s: String) -> String {
        s.addingPercentEncoding(withAllowedCharacters: CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.~")) ?? ""
    }

    /// „pojęcie — opis” → (pojęcie, opis).
    public static func concept(_ s: String) -> (String, String) {
        for sep in [" — ", " – ", " - "] { if let r = s.range(of: sep), r.lowerBound > s.startIndex { return (String(s[..<r.lowerBound]), String(s[r.upperBound...])) } }
        if let r = s.range(of: ": "), s.distance(from: s.startIndex, to: r.lowerBound) <= 40, r.lowerBound > s.startIndex { return (String(s[..<r.lowerBound]), String(s[r.upperBound...])) }
        return (s, "")
    }
}
