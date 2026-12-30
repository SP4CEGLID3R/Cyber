import Foundation

/// Mały ZIP: zapis bez kompresji, odczyt „stored” i „deflate”. Pliki z zewnątrz są niezaufane, stąd limity rozmiaru.
public enum Zip {
    public struct Entry: Equatable, Sendable {
        public var name: String
        public var data: Data
        public var date: Date
        public var isDirectory: Bool { name.hasSuffix("/") }
        public init(name: String, data: Data = Data(), date: Date = Date()) { self.name = name; self.data = data; self.date = date }
    }

    public enum Failure: Error, LocalizedError, Equatable {
        case notZip, damaged, tooBig, unsupported(String)
        public var errorDescription: String? {
            switch self {
            case .notZip: "To nie jest plik ZIP"
            case .damaged: "Plik ZIP jest uszkodzony"
            case .tooBig: "Plik ZIP jest za duży"
            case .unsupported(let n): "Nie umiem odczytać „\(n)” (szyfrowanie albo nieznana kompresja)"
            }
        }
    }

    static let maxTotal = 300 << 20
    static let maxEntries = 50_000

    // MARK: zapis

    public static func write(_ entries: [Entry]) -> Data {
        var out = [UInt8](), dir = [UInt8]()
        out.reserveCapacity(entries.reduce(1024) { $0 + $1.data.count + $1.name.utf8.count * 2 + 100 })
        for e in entries {
            let name = Array(e.name.utf8), data = [UInt8](e.data), crc = crc32(data)
            let (time, day) = dos(e.date)
            let offset = out.count
            var head = [UInt8]()
            le16(&head, 20); le16(&head, 0x0800); le16(&head, 0); le16(&head, time); le16(&head, day)
            le32(&head, crc); le32(&head, UInt32(data.count)); le32(&head, UInt32(data.count)); le16(&head, UInt16(name.count)); le16(&head, 0)
            le32(&out, 0x0403_4B50); out += head; out += name; out += data
            le32(&dir, 0x0201_4B50); le16(&dir, 20); dir += head
            le16(&dir, 0); le16(&dir, 0); le16(&dir, 0); le32(&dir, e.isDirectory ? 0x10 : 0); le32(&dir, UInt32(offset)); dir += name
        }
        let at = out.count
        out += dir
        le32(&out, 0x0605_4B50); le16(&out, 0); le16(&out, 0)
        le16(&out, UInt16(entries.count)); le16(&out, UInt16(entries.count)); le32(&out, UInt32(dir.count)); le32(&out, UInt32(at)); le16(&out, 0)
        return Data(out)
    }

    private static func le16(_ o: inout [UInt8], _ v: UInt16) { o.append(UInt8(v & 255)); o.append(UInt8(v >> 8)) }
    private static func le32(_ o: inout [UInt8], _ v: UInt32) { for i in 0..<4 { o.append(UInt8((v >> (8 * UInt32(i))) & 255)) } }

    private static func dos(_ d: Date) -> (UInt16, UInt16) {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day, .hour, .minute, .second], from: d)
        let y = min(2107, max(1980, c.year ?? 1980)) - 1980
        return (UInt16((c.hour ?? 0) << 11 | (c.minute ?? 0) << 5 | (c.second ?? 0) / 2), UInt16(y << 9 | (c.month ?? 1) << 5 | (c.day ?? 1)))
    }

    private static let table: [UInt32] = (0..<256).map { i in
        var c = UInt32(i)
        for _ in 0..<8 { c = c & 1 == 1 ? 0xEDB8_8320 ^ (c >> 1) : c >> 1 }
        return c
    }

    static func crc32(_ b: [UInt8]) -> UInt32 {
        var c: UInt32 = 0xFFFF_FFFF
        table.withUnsafeBufferPointer { t in for x in b { c = t[Int((c ^ UInt32(x)) & 255)] ^ (c >> 8) } }
        return c ^ 0xFFFF_FFFF
    }

    // MARK: odczyt

    /// `wanted` pozwala nie rozpakowywać niepotrzebnych plików (np. obrazków z vaulta); takie wpisy mają puste dane.
    public static func read(_ data: Data, wanted: (String) -> Bool = { _ in true }) throws -> [Entry] {
        let b = [UInt8](data)
        func u16(_ i: Int) -> Int { Int(b[i]) | Int(b[i + 1]) << 8 }
        func u32(_ i: Int) -> Int { u16(i) | u16(i + 2) << 16 }
        guard b.count >= 22 else { throw Failure.notZip }
        var end = b.count - 22
        while end >= max(0, b.count - 65_557), u32(end) != 0x0605_4B50 { end -= 1 }
        guard end >= max(0, b.count - 65_557) else { throw Failure.notZip }
        let count = u16(end + 10)
        var i = u32(end + 16)
        guard count <= maxEntries, count != 0xFFFF, i != 0xFFFF_FFFF else { throw Failure.tooBig }
        var out: [Entry] = [], total = 0
        for _ in 0..<count {
            guard i + 46 <= b.count, u32(i) == 0x0201_4B50 else { throw Failure.damaged }
            let flags = u16(i + 8), method = u16(i + 10), crc = u32(i + 16), packed = u32(i + 20), size = u32(i + 24)
            let nameLen = u16(i + 28), next = i + 46 + nameLen + u16(i + 30) + u16(i + 32), local = u32(i + 42)
            guard i + 46 + nameLen <= b.count else { throw Failure.damaged }
            let name = String(decoding: b[(i + 46)..<(i + 46 + nameLen)], as: UTF8.self).replacingOccurrences(of: "\\", with: "/")
            i = next
            if name.hasSuffix("/") || !wanted(name) { out.append(Entry(name: name)); continue }
            total += size
            guard total <= maxTotal else { throw Failure.tooBig }
            guard flags & 1 == 0, method == 0 || method == 8 else { throw Failure.unsupported(name) }
            guard local + 30 <= b.count, u32(local) == 0x0403_4B50 else { throw Failure.damaged }
            let from = local + 30 + u16(local + 26) + u16(local + 28)
            guard from + packed <= b.count else { throw Failure.damaged }
            let bytes: [UInt8]
            if method == 0 {
                guard packed == size else { throw Failure.damaged }
                bytes = Array(b[from..<(from + packed)])
            } else { bytes = try inflate(b, from, from + packed, size: size) }
            guard Int(crc32(bytes)) == crc else { throw Failure.damaged }
            out.append(Entry(name: name, data: Data(bytes)))
        }
        return out
    }

    /// Dekompresja DEFLATE (RFC 1951). Wynik musi mieć dokładnie zapowiedziany rozmiar, więc „bomba” nie przejdzie.
    static func inflate(_ src: [UInt8], _ start: Int, _ end: Int, size: Int) throws -> [UInt8] {
        var out = [UInt8]()
        out.reserveCapacity(size)
        var pos = start, hold: UInt32 = 0, have = 0
        func bits(_ n: Int) throws -> Int {
            while have < n {
                guard pos < end else { throw Failure.damaged }
                hold |= UInt32(src[pos]) << UInt32(have); pos += 1; have += 8
            }
            let v = Int(hold & ((1 << UInt32(n)) - 1))
            hold >>= UInt32(n); have -= n
            return v
        }
        func symbol(_ h: Huffman) throws -> Int {
            var code = 0, first = 0, index = 0
            for len in 1...15 {
                code |= try bits(1)
                let c = h.count[len]
                if code - c < first { return h.symbols[index + code - first] }
                index += c; first = (first + c) << 1; code <<= 1
            }
            throw Failure.damaged
        }
        var last = false
        while !last {
            last = try bits(1) == 1
            switch try bits(2) {
            case 0:
                hold = 0; have = 0
                guard pos + 4 <= end else { throw Failure.damaged }
                let n = Int(src[pos]) | Int(src[pos + 1]) << 8, inv = Int(src[pos + 2]) | Int(src[pos + 3]) << 8
                pos += 4
                guard n == ~inv & 0xFFFF, pos + n <= end, out.count + n <= size else { throw Failure.damaged }
                out += src[pos..<(pos + n)]; pos += n
            case let type where type < 3:
                var lit = Huffman.fixedLit, dist = Huffman.fixedDist
                if type == 2 {
                    let nlen = try bits(5) + 257, ndist = try bits(5) + 1, ncode = try bits(4) + 4
                    var l = [Int](repeating: 0, count: 19)
                    for k in 0..<ncode { l[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][k]] = try bits(3) }
                    let codes = try Huffman(l)
                    var lengths = [Int]()
                    while lengths.count < nlen + ndist {
                        let s = try symbol(codes)
                        switch s {
                        case 0..<16: lengths.append(s)
                        case 16:
                            guard let p = lengths.last else { throw Failure.damaged }
                            lengths += Array(repeating: p, count: 3 + (try bits(2)))
                        case 17: lengths += Array(repeating: 0, count: 3 + (try bits(3)))
                        default: lengths += Array(repeating: 0, count: 11 + (try bits(7)))
                        }
                    }
                    guard lengths.count == nlen + ndist else { throw Failure.damaged }
                    lit = try Huffman(Array(lengths[..<nlen])); dist = try Huffman(Array(lengths[nlen...]))
                }
                while true {
                    let s = try symbol(lit)
                    if s == 256 { break }
                    if s < 256 { guard out.count < size else { throw Failure.damaged }; out.append(UInt8(s)); continue }
                    guard s <= 285 else { throw Failure.damaged }
                    let len = Huffman.lenBase[s - 257] + (try bits(Huffman.lenExtra[s - 257]))
                    let d = try symbol(dist)
                    guard d < 30 else { throw Failure.damaged }
                    let back = Huffman.distBase[d] + (try bits(d < 4 ? 0 : d / 2 - 1))
                    guard back <= out.count, out.count + len <= size else { throw Failure.damaged }
                    for _ in 0..<len { out.append(out[out.count - back]) }
                }
            default: throw Failure.damaged
            }
        }
        guard out.count == size else { throw Failure.damaged }
        return out
    }

    private struct Huffman {
        var count = [Int](repeating: 0, count: 16)
        var symbols: [Int]

        init(_ lengths: [Int]) throws {
            for l in lengths { count[l] += 1 }
            count[0] = 0
            var left = 1
            for l in 1...15 { left = left << 1 - count[l]; if left < 0 { throw Failure.damaged } }
            var offs = [Int](repeating: 0, count: 16)
            for l in 1..<15 { offs[l + 1] = offs[l] + count[l] }
            symbols = [Int](repeating: 0, count: lengths.count)
            for (s, l) in lengths.enumerated() where l != 0 { symbols[offs[l]] = s; offs[l] += 1 }
        }

        static let fixedLit = try! Huffman((0..<288).map { $0 < 144 ? 8 : $0 < 256 ? 9 : $0 < 280 ? 7 : 8 })
        static let fixedDist = try! Huffman([Int](repeating: 5, count: 30))
        static let lenBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
        static let lenExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
        static let distBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]
    }
}
