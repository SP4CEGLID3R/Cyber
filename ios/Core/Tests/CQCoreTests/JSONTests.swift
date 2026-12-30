import Foundation
import Testing
@testable import CQCore

@Test func jsonTamIZPowrotem() throws {
    let src = #"{"a":[1,-2.5,1e3,true,false,null],"b":{"ż":"ą\n\"\\ \u0041 \ud83e\udd8a"},"c":""}"#
    let j = try JSON(parsing: src)
    #expect(j.a[0] == 1 && j.a[1].dbl == -2.5 && j.a[2].dbl == 1000 && j.a[3].isOn && !j.a[4].isOn && j.a[5].isNull)
    #expect(j.b["ż"].str == "ą\n\"\\ A 🦊")
    #expect(try JSON(parsing: j.encoded()) == j)
    #expect(j.nie.ma.tego.str == "")
}

@Test(arguments: ["", "{", "[1,]", "{\"a\"}", "tru", "\"x", "1 2", "{\"a\":1}}", "nullx", "\"\\u12\""]) func jsonZlyTekst(_ s: String) {
    #expect(throws: JSON.ParseError.self) { try JSON(parsing: s) }
}

@Test func jsonSamotnaPolowkaEmoji() throws { #expect(try JSON(parsing: #""\ud83e!""#).str == "\u{FFFD}!") }
