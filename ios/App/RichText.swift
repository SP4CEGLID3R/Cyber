import CQCore
import SwiftUI
import UIKit

/// Tekst w linii: pogrubienia, `kod`, linki i hasła słowniczka (podkreślone, dotknięcie pokazuje objaśnienie).
struct RichText: View {
    let source: String
    var font: Font = .body
    var gloss: [JSON] = []
    @State private var term: Term?
    @Environment(\.openURL) private var openURL

    init(_ source: String, font: Font = .body, gloss: [JSON] = []) { self.source = source; self.font = font; self.gloss = gloss }

    struct Term: Identifiable { let id: String; let full: String; let def: String }

    var body: some View {
        Text(Self.make(source, font: font, gloss: gloss))
            .font(font)
            .environment(\.openURL, OpenURLAction { url in
                guard url.scheme == "cqterm" else { openURL(url); return .handled }
                if let i = Int(url.absoluteString.dropFirst("cqterm:".count)), gloss.indices.contains(i) {
                    let g = gloss[i]
                    term = Term(id: g.term.str, full: g.full.str, def: g.def.str)
                }
                return .handled
            })
            .sheet(item: $term) { t in
                VStack(alignment: .leading, spacing: 10) {
                    Text(t.id).font(.title2.bold())
                    if !t.full.isEmpty { Text(t.full).foregroundStyle(Theme.muted) }
                    RichText(t.def)
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(24)
                .background(Theme.panel)
                .foregroundStyle(Theme.text)
                .presentationDetents([.medium])
                .presentationDragIndicator(.visible)
            }
    }

    static func make(_ s: String, font: Font = .body, gloss: [JSON] = []) -> AttributedString {
        let opts = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        var a = (try? AttributedString(markdown: Markdown.linkified(s), options: opts)) ?? AttributedString(s)
        let code = a.runs.filter { $0.inlinePresentationIntent?.contains(.code) == true }.map(\.range)
        for r in code {
            a[r].font = font.monospaced()
            a[r].foregroundColor = Theme.codeInline
        }
        for (i, g) in gloss.enumerated() where !g.word.str.isEmpty {
            var from = a.startIndex
            while from < a.endIndex, let r = a[from...].range(of: g.word.str) {
                from = r.upperBound
                let busy = a[r].runs.contains { $0.link != nil || $0.inlinePresentationIntent?.contains(.code) == true }
                if busy { continue }
                a[r].link = URL(string: "cqterm:\(i)")
                a[r].foregroundColor = Theme.text
                a[r].underlineStyle = Text.LineStyle(pattern: .dot)
                break
            }
        }
        return a
    }
}

/// Komenda albo wynik: ciemna ramka, przewijana w poziomie, z kopiowaniem jednym dotknięciem.
struct CodeBox: View {
    let text: String
    var copy: String?
    var label = ""
    @State private var copied = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !label.isEmpty { Text(label).font(.caption).foregroundStyle(Theme.codeMuted).padding([.top, .horizontal], 12) }
            HStack(alignment: .top, spacing: 0) {
                ScrollView(.horizontal) {
                    Text(verbatim: text).font(.callout.monospaced()).foregroundStyle(Theme.codeText).textSelection(.enabled)
                        .fixedSize(horizontal: true, vertical: true).padding(12)
                }
                .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
                if let copy {
                    Button {
                        UIPasteboard.general.string = copy
                        copied = true
                    } label: {
                        Image(systemName: copied ? "checkmark" : "doc.on.doc").frame(width: 48, height: 48).contentShape(.rect)
                    }
                    .foregroundStyle(Theme.codeText)
                    .accessibilityLabel(copied ? "Skopiowano" : "Kopiuj komendę")
                    .sensoryFeedback(.success, trigger: copied) { _, now in now }
                    .task(id: copied) {
                        guard copied else { return }
                        try? await Task.sleep(for: .seconds(1.5))
                        copied = false
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.codeBg, in: .rect(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border))
    }
}

/// Komendy z objaśnieniem części, rozwijane na życzenie.
struct CommandBox: View {
    let box: JSON
    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(box.cmds.arr.enumerated()), id: \.offset) { _, c in CodeBox(text: c["text"].str, copy: c.copy.str) }
            if !box.rows.arr.isEmpty {
                DisclosureGroup("Co znaczą części komendy", isExpanded: $open) {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(Array(box.rows.arr.enumerated()), id: \.offset) { _, r in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(verbatim: r.part.str).font(.callout.monospaced().weight(r.tool.isOn ? .bold : .regular)).foregroundStyle(Theme.codeInline)
                                RichText(r["text"].str, font: .callout).foregroundStyle(Theme.muted)
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 8)
                }
                .font(.callout)
                .tint(Theme.muted)
            }
        }
    }
}

/// Cała notatka Markdown.
struct MarkdownView: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(Array(Markdown.blocks(Markdown.split(text).body).enumerated()), id: \.offset) { _, b in block(b) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private func block(_ b: MDBlock) -> some View {
        switch b {
        case .heading(let n, let t):
            RichText(t, font: n == 1 ? .title2.bold() : n == 2 ? .title3.bold() : .headline).padding(.top, 6).accessibilityAddTraits(.isHeader)
        case .paragraph(let t): RichText(t)
        case .code(let t, _): CodeBox(text: t, copy: t)
        case .item(let depth, let marker, let t, let checked):
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                if let checked { Image(systemName: checked ? "checkmark.square" : "square").foregroundStyle(Theme.muted).accessibilityLabel(checked ? "zrobione" : "do zrobienia") } else { Text(marker).foregroundStyle(Theme.muted) }
                RichText(t)
            }
            .padding(.leading, CGFloat(depth) * 18)
        case .quote(let t):
            RichText(t).foregroundStyle(Theme.muted).padding(.leading, 12).overlay(alignment: .leading) { Rectangle().fill(Theme.border2).frame(width: 3) }
        case .table(let rows):
            ScrollView(.horizontal) {
                Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
                    ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                        GridRow { ForEach(Array(r.enumerated()), id: \.offset) { _, c in RichText(c, font: i == 0 ? .callout.bold() : .callout) } }
                    }
                }
            }
        case .rule: Divider()
        }
    }
}
