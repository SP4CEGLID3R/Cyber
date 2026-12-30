import Foundation

/// Odpowiedź silnika. Brakujące pola dają puste wartości zamiast błędu, więc ekran nigdy nie znika przez jedno pole.
@dynamicMemberLookup
public enum JSON: Sendable, Equatable {
    case null
    case bool(Bool)
    case int(Int)
    case double(Double)
    case string(String)
    case array([JSON])
    case object([String: JSON])

    // MARK: odczyt

    public subscript(key: String) -> JSON {
        get { if case .object(let o) = self { return o[key] ?? .null }; return .null }
        set {
            var o: [String: JSON] = [:]
            if case .object(let old) = self { o = old }
            o[key] = newValue
            self = .object(o)
        }
    }

    public subscript(index: Int) -> JSON {
        get { if case .array(let a) = self, a.indices.contains(index) { return a[index] }; return .null }
        set { if case .array(var a) = self, a.indices.contains(index) { a[index] = newValue; self = .array(a) } }
    }

    public subscript(dynamicMember key: String) -> JSON {
        get { self[key] }
        set { self[key] = newValue }
    }

    public var str: String { if case .string(let s) = self { return s }; return "" }
    public var isNull: Bool { self == .null }

    public var int: Int {
        switch self {
        case .int(let i): i
        case .double(let d): d.isFinite && abs(d) < 9e15 ? Int(d) : 0
        case .bool(let b): b ? 1 : 0
        default: 0
        }
    }

    public var dbl: Double {
        switch self {
        case .int(let i): Double(i)
        case .double(let d): d
        default: 0
        }
    }

    public var isNumber: Bool {
        switch self {
        case .int, .double: true
        default: false
        }
    }

    /// Prawda jak w JavaScripcie: false, 0, "" i null są fałszem.
    public var isOn: Bool {
        switch self {
        case .bool(let b): b
        case .int(let i): i != 0
        case .double(let d): d != 0
        case .string(let s): !s.isEmpty
        case .null: false
        default: true
        }
    }

    public var arr: [JSON] { if case .array(let a) = self { return a }; return [] }
    public var obj: [String: JSON] { if case .object(let o) = self { return o }; return [:] }
    public var strings: [String] { arr.map(\.str) }

    /// Tekst liczby albo napisu, do pokazania.
    public var asText: String {
        switch self {
        case .string(let s): s
        case .int(let i): String(i)
        case .double(let d): d == d.rounded() && abs(d) < 1e15 ? String(Int(d)) : String(d)
        default: ""
        }
    }

    // MARK: zapis

    public func encoded() -> String {
        var out = ""
        write(&out)
        return out
    }

    private func write(_ out: inout String) {
        switch self {
        case .null: out += "null"
        case .bool(let b): out += b ? "true" : "false"
        case .int(let i): out += String(i)
        case .double(let d): out += d.isFinite ? String(d) : "null"
        case .string(let s): JSON.quote(s, &out)
        case .array(let a):
            out += "["
            for (i, x) in a.enumerated() { if i > 0 { out += "," }; x.write(&out) }
            out += "]"
        case .object(let o):
            out += "{"
            for (i, k) in o.keys.sorted().enumerated() {
                if i > 0 { out += "," }
                JSON.quote(k, &out)
                out += ":"
                o[k]!.write(&out)
            }
            out += "}"
        }
    }

    private static func quote(_ s: String, _ out: inout String) {
        out += "\""
        for u in s.unicodeScalars {
            switch u {
            case "\"": out += "\\\""
            case "\\": out += "\\\\"
            case "\n": out += "\\n"
            case "\r": out += "\\r"
            case "\t": out += "\\t"
            default:
                if u.value < 0x20 || u.value == 0x2028 || u.value == 0x2029 {
                    let h = String(u.value, radix: 16)
                    out += "\\u" + String(repeating: "0", count: 4 - h.count) + h
                } else { out.unicodeScalars.append(u) }
            }
        }
        out += "\""
    }

    // MARK: czytanie tekstu

    public struct ParseError: Error, Equatable { public let offset: Int }

    public init(parsing text: String) throws { try self.init(parsing: Data(text.utf8)) }

    public init(parsing data: Data) throws {
        self = try data.withUnsafeBytes { raw in
            var p = Parser(b: raw.bindMemory(to: UInt8.self))
            let v = try p.value(0)
            p.space()
            guard p.i == p.b.count else { throw ParseError(offset: p.i) }
            return v
        }
    }

    private struct Parser {
        let b: UnsafeBufferPointer<UInt8>
        var i = 0

        func fail() -> ParseError { ParseError(offset: i) }

        mutating func space() {
            while i < b.count, b[i] == 0x20 || b[i] == 0x0A || b[i] == 0x0D || b[i] == 0x09 { i += 1 }
        }

        mutating func word(_ w: StaticString) throws {
            let n = w.utf8CodeUnitCount
            guard i + n <= b.count else { throw fail() }
            for k in 0..<n where b[i + k] != w.utf8Start[k] { throw fail() }
            i += n
        }

        mutating func value(_ depth: Int) throws -> JSON {
            guard depth < 200 else { throw fail() }
            space()
            guard i < b.count else { throw fail() }
            switch b[i] {
            case UInt8(ascii: "{"):
                i += 1
                var o: [String: JSON] = [:]
                space()
                if i < b.count, b[i] == UInt8(ascii: "}") { i += 1; return .object(o) }
                while true {
                    space()
                    let k = try string()
                    space()
                    guard i < b.count, b[i] == UInt8(ascii: ":") else { throw fail() }
                    i += 1
                    o[k] = try value(depth + 1)
                    space()
                    guard i < b.count else { throw fail() }
                    if b[i] == UInt8(ascii: ",") { i += 1; continue }
                    guard b[i] == UInt8(ascii: "}") else { throw fail() }
                    i += 1
                    return .object(o)
                }
            case UInt8(ascii: "["):
                i += 1
                var a: [JSON] = []
                space()
                if i < b.count, b[i] == UInt8(ascii: "]") { i += 1; return .array(a) }
                while true {
                    a.append(try value(depth + 1))
                    space()
                    guard i < b.count else { throw fail() }
                    if b[i] == UInt8(ascii: ",") { i += 1; continue }
                    guard b[i] == UInt8(ascii: "]") else { throw fail() }
                    i += 1
                    return .array(a)
                }
            case UInt8(ascii: "\""): return .string(try string())
            case UInt8(ascii: "t"): try word("true"); return .bool(true)
            case UInt8(ascii: "f"): try word("false"); return .bool(false)
            case UInt8(ascii: "n"): try word("null"); return .null
            default: return try number()
            }
        }

        mutating func number() throws -> JSON {
            let start = i
            var isInt = true
            while i < b.count {
                switch b[i] {
                case UInt8(ascii: "0")...UInt8(ascii: "9"), UInt8(ascii: "-"): break
                case UInt8(ascii: "."), UInt8(ascii: "e"), UInt8(ascii: "E"), UInt8(ascii: "+"): isInt = false
                default:
                    return try finish(start, isInt)
                }
                i += 1
            }
            return try finish(start, isInt)
        }

        func finish(_ start: Int, _ isInt: Bool) throws -> JSON {
            let s = String(decoding: b[start..<i], as: UTF8.self)
            if isInt, let v = Int(s) { return .int(v) }
            guard !s.isEmpty, let d = Double(s) else { throw fail() }
            return .double(d)
        }

        mutating func string() throws -> String {
            guard i < b.count, b[i] == UInt8(ascii: "\"") else { throw fail() }
            i += 1
            let start = i
            while i < b.count, b[i] != UInt8(ascii: "\""), b[i] != UInt8(ascii: "\\") { i += 1 }
            guard i < b.count else { throw fail() }
            if b[i] == UInt8(ascii: "\"") { // najczęstszy przypadek: bez znaków specjalnych
                defer { i += 1 }
                return String(decoding: b[start..<i], as: UTF8.self)
            }
            var out = Array(b[start..<i])
            while i < b.count {
                let c = b[i]
                i += 1
                if c == UInt8(ascii: "\"") { return String(decoding: out, as: UTF8.self) }
                guard c == UInt8(ascii: "\\") else { out.append(c); continue }
                guard i < b.count else { throw fail() }
                let e = b[i]
                i += 1
                switch e {
                case UInt8(ascii: "n"): out.append(0x0A)
                case UInt8(ascii: "t"): out.append(0x09)
                case UInt8(ascii: "r"): out.append(0x0D)
                case UInt8(ascii: "b"): out.append(0x08)
                case UInt8(ascii: "f"): out.append(0x0C)
                case UInt8(ascii: "u"):
                    var u = try hex4()
                    if (0xD800..<0xDC00).contains(u), i + 1 < b.count, b[i] == UInt8(ascii: "\\"), b[i + 1] == UInt8(ascii: "u") {
                        let save = i
                        i += 2
                        let lo = try hex4()
                        if (0xDC00..<0xE000).contains(lo) { u = 0x10000 + ((u - 0xD800) << 10) + (lo - 0xDC00) } else { i = save }
                    }
                    out.append(contentsOf: Array(String(Unicode.Scalar(u) ?? "\u{FFFD}").utf8))
                default: out.append(e)
                }
            }
            throw fail()
        }

        mutating func hex4() throws -> UInt32 {
            guard i + 4 <= b.count, let v = UInt32(String(decoding: b[i..<i + 4], as: UTF8.self), radix: 16) else { throw fail() }
            i += 4
            return v
        }
    }
}

extension JSON: ExpressibleByStringLiteral, ExpressibleByIntegerLiteral, ExpressibleByFloatLiteral, ExpressibleByBooleanLiteral,
    ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral, ExpressibleByNilLiteral, ExpressibleByStringInterpolation {
    public init(stringLiteral value: String) { self = .string(value) }
    public init(integerLiteral value: Int) { self = .int(value) }
    public init(floatLiteral value: Double) { self = .double(value) }
    public init(booleanLiteral value: Bool) { self = .bool(value) }
    public init(arrayLiteral elements: JSON...) { self = .array(elements) }
    public init(dictionaryLiteral elements: (String, JSON)...) { self = .object(Dictionary(elements, uniquingKeysWith: { $1 })) }
    public init(nilLiteral: ()) { self = .null }
    public init(_ s: String?) { self = s.map { .string($0) } ?? .null }
}
