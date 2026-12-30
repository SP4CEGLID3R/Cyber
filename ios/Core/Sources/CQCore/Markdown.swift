import Foundation

/// Podział notatki Markdown na bloki do natywnego wyświetlenia. Styl w linii (pogrubienie, kod, linki) robi już widok.
public enum MDBlock: Equatable, Sendable {
    case heading(Int, String)
    case paragraph(String)
    case code(String, lang: String)
    case item(depth: Int, marker: String, text: String, checked: Bool?)
    case quote(String)
    case table([[String]])
    case rule
}

public enum Markdown {
    /// Oddziela nagłówek YAML (--- … ---) od treści.
    public static func split(_ text: String) -> (front: String, body: String) {
        let lines = text.components(separatedBy: .newlines)
        guard lines.first == "---", let end = lines.dropFirst().firstIndex(of: "---") else { return ("", text) }
        return (lines[1..<end].joined(separator: "\n"), lines[(end + 1)...].joined(separator: "\n"))
    }

    public static func blocks(_ text: String) -> [MDBlock] {
        var out: [MDBlock] = []
        var para: [String] = []
        let lines = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\t", with: "    ").components(separatedBy: "\n")
        func flush() { if !para.isEmpty { out.append(.paragraph(para.joined(separator: " "))); para = [] } }
        var i = 0
        while i < lines.count {
            let raw = lines[i]
            let t = raw.trimmingCharacters(in: .whitespaces)
            let indent = raw.prefix { $0 == " " }.count
            i += 1
            if t.isEmpty { flush(); continue }
            if let fence = ["```", "~~~"].first(where: { t.hasPrefix($0) }) {
                flush()
                var code: [String] = []
                while i < lines.count, !lines[i].trimmingCharacters(in: .whitespaces).hasPrefix(fence) {
                    let drop = min(indent, lines[i].prefix { $0 == " " }.count)
                    code.append(String(lines[i].dropFirst(drop)))
                    i += 1
                }
                i += 1
                out.append(.code(code.joined(separator: "\n"), lang: String(t.drop { $0 == "`" || $0 == "~" }).trimmingCharacters(in: .whitespaces)))
                continue
            }
            let hashes = t.prefix { $0 == "#" }.count
            if (1...6).contains(hashes), t.count == hashes || t.dropFirst(hashes).first == " " {
                flush()
                out.append(.heading(hashes, t.dropFirst(hashes).trimmingCharacters(in: CharacterSet(charactersIn: " #"))))
                continue
            }
            if t.count >= 3, let c = t.first, "-*_".contains(c), t.allSatisfy({ $0 == c || $0 == " " }), t.filter({ $0 == c }).count >= 3 { flush(); out.append(.rule); continue }
            if t.hasPrefix(">") {
                flush()
                var q = [t]
                while i < lines.count, lines[i].trimmingCharacters(in: .whitespaces).hasPrefix(">") { q.append(lines[i].trimmingCharacters(in: .whitespaces)); i += 1 }
                out.append(.quote(q.map { $0.dropFirst().trimmingCharacters(in: .whitespaces) }.joined(separator: "\n")))
                continue
            }
            if t.contains("|"), i < lines.count, isDivider(lines[i]) {
                flush()
                var rows = [cells(t)]
                i += 1
                while i < lines.count, lines[i].contains("|"), !lines[i].trimmingCharacters(in: .whitespaces).isEmpty { rows.append(cells(lines[i])); i += 1 }
                out.append(.table(rows))
                continue
            }
            if let (marker, rest) = listItem(t) {
                flush()
                var body = rest
                var checked: Bool?
                for (p, v) in [("[ ] ", false), ("[x] ", true), ("[X] ", true)] where (rest + " ").hasPrefix(p) { checked = v; body = String(rest.dropFirst(4)) }
                out.append(.item(depth: min(indent / 2, 5), marker: marker, text: body, checked: checked))
                continue
            }
            // ciąg dalszy punktu listy w następnej linii
            if para.isEmpty, indent > 0, case .item(let d, let m, let text, let c)? = out.last { out[out.count - 1] = .item(depth: d, marker: m, text: text + " " + t, checked: c); continue }
            para.append(t)
        }
        flush()
        return out
    }

    private static func listItem(_ t: String) -> (String, String)? {
        if let f = t.first, "-*+".contains(f), t.dropFirst().first == " " { return ("•", t.dropFirst(2).trimmingCharacters(in: .whitespaces)) }
        let digits = t.prefix { $0.isASCII && $0.isNumber }
        guard (1...9).contains(digits.count) else { return nil }
        let rest = t.dropFirst(digits.count)
        guard let d = rest.first, d == "." || d == ")", rest.dropFirst().first == " " else { return nil }
        return ("\(digits).", rest.dropFirst(2).trimmingCharacters(in: .whitespaces))
    }

    private static func isDivider(_ l: String) -> Bool {
        let t = l.trimmingCharacters(in: .whitespaces)
        return t.contains("-") && t.contains("|") && t.allSatisfy { "|-: ".contains($0) }
    }

    private static func cells(_ l: String) -> [String] {
        var t = l.trimmingCharacters(in: .whitespaces)
        if t.hasPrefix("|") { t.removeFirst() }
        if t.hasSuffix("|") { t.removeLast() }
        return t.components(separatedBy: "|").map { $0.trimmingCharacters(in: .whitespaces) }
    }

    /// Fragmenty tekstu poza `kodem`: (tekst, czy to kod razem z odwrotnymi apostrofami).
    static func codeSplit(_ s: String) -> [(String, Bool)] {
        var out: [(String, Bool)] = []
        var rest = Substring(s)
        while let open = rest.firstIndex(of: "`") {
            let ticks = rest[open...].prefix { $0 == "`" }
            let after = rest[ticks.endIndex...]
            guard let close = after.range(of: String(ticks)) else { break }
            if open > rest.startIndex { out.append((String(rest[..<open]), false)) }
            out.append((String(rest[open..<close.upperBound]), true))
            rest = rest[close.upperBound...]
        }
        if !rest.isEmpty { out.append((String(rest), false)) }
        return out
    }

    /// Zamienia gołe adresy http(s) i [[wikilinki]] na zwykłe linki Markdown (poza kodem). Wikilink → „cqnote:…”.
    public static func linkified(_ s: String) -> String {
        guard s.contains("http") || s.contains("[[") else { return s }
        return codeSplit(s).map { text, isCode in isCode ? text : wiki(bare(text)) }.joined()
    }

    private static func wiki(_ s: String) -> String {
        var out = ""
        var rest = Substring(s)
        while let a = rest.range(of: "[["), let b = rest[a.upperBound...].range(of: "]]") {
            let inner = rest[a.upperBound..<b.lowerBound]
            out += rest[..<a.lowerBound]
            let p = inner.split(separator: "|", maxSplits: 1).map(String.init)
            if let first = p.first, !first.isEmpty, !inner.contains("[") {
                let target = first.components(separatedBy: "#")[0].trimmingCharacters(in: .whitespaces)
                out += "[\((p.count > 1 ? p[1] : first).trimmingCharacters(in: .whitespaces))](cqnote:\(Words.enc(target)))"
            } else { out += rest[a.lowerBound..<b.upperBound] }
            rest = rest[b.upperBound...]
        }
        return out + rest
    }

    private static func bare(_ s: String) -> String {
        var out = ""
        var rest = Substring(s)
        while let r = rest.range(of: "http") {
            let tail = rest[r.lowerBound...]
            guard tail.hasPrefix("http://") || tail.hasPrefix("https://") else { out += rest[..<r.upperBound]; rest = rest[r.upperBound...]; continue }
            let before = rest[..<r.lowerBound].last ?? out.last
            out += rest[..<r.lowerBound]
            var url = tail.prefix { !$0.isWhitespace && !"<>\"[]„”".contains($0) }
            if before == "(", out.dropLast().last == "]" { // już jest linkiem [tekst](adres)
                out += url; rest = tail[url.endIndex...]; continue
            }
            if before == "<" { out += url; rest = tail[url.endIndex...]; continue }
            if before == "[" { // adres jako tekst linku [adres](adres)
                out += url; rest = tail[url.endIndex...]; continue
            }
            while let l = url.last, ".,;:!?".contains(l) || (l == ")" && url.filter({ $0 == "(" }).count < url.filter({ $0 == ")" }).count) { url = url.dropLast() }
            out += "<\(url)>"
            rest = tail[url.endIndex...]
        }
        return out + rest
    }
}
