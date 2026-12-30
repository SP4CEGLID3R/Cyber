import Testing
@testable import CQCore

@Test func odmiany() {
    #expect([1, 2, 5, 12, 22, 25, 112].map { Words.plural($0, "a", "b", "c") } == ["a", "b", "c", "c", "b", "c", "c"])
    #expect(Words.clock(309) == "05:09" && Words.clock(3723.9) == "1:02:03" && Words.clock(-12.2) == "-00:12" && Words.clock(-0.4) == "00:00")
    #expect(Words.month("2027-07-28") == "lipiec 2027" && Words.date("2027-07-05") == "5 lipca" && Words.date("x") == "")
    #expect(Words.concept("Zasada 3-2-1 — trzy kopie") == ("Zasada 3-2-1", "trzy kopie"))
    #expect(Words.plain("nmap —script „a” ‘b’…") == "nmap --script \"a\" 'b'...")
    #expect(Words.enc("ą/b c") == "%C4%85%2Fb%20c")
}

@Test func blokiNotatki() {
    let md = "---\ntags: [x]\n---\n# Tytuł\ntekst **b**\nciąg\n\n- a\n  - [x] b\n    dalej\n1. raz\n\n```bash\nls -la\n  x\n```\n> cytat\n> dwa\n\n| a | b |\n|---|---|\n| 1 | 2 |\n---\nkoniec"
    let (front, body) = Markdown.split(md)
    #expect(front == "tags: [x]")
    #expect(Markdown.blocks(body) == [
        .heading(1, "Tytuł"), .paragraph("tekst **b** ciąg"), .item(depth: 0, marker: "•", text: "a", checked: nil),
        .item(depth: 1, marker: "•", text: "b dalej", checked: true), .item(depth: 0, marker: "1.", text: "raz", checked: nil),
        .code("ls -la\n  x", lang: "bash"), .quote("cytat\ndwa"), .table([["a", "b"], ["1", "2"]]), .rule, .paragraph("koniec"),
    ])
    #expect(Markdown.blocks("```\nniedomknięty") == [.code("niedomknięty", lang: "")])
    #expect(Markdown.split("---\nbez końca").body == "---\nbez końca")
}

@Test func linki() {
    #expect(Markdown.linkified("zob. https://a.pl/x_(y). i `https://b.pl`") == "zob. <https://a.pl/x_(y)>. i `https://b.pl`")
    #expect(Markdown.linkified("[t](https://a.pl) (https://b.pl)") == "[t](https://a.pl) (<https://b.pl>)")
    #expect(Markdown.linkified("[[Notatka ż#x|tu]] i [[A]]") == "[tu](cqnote:Notatka%20%C5%BC) i [A](cqnote:A)")
    #expect(Markdown.linkified("httpd i http") == "httpd i http")
}
