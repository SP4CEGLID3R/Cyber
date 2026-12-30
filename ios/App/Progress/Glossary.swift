import CQCore
import SwiftUI

/// Słowniczek z wyszukiwaniem i ściąga komend z tygodnia.
struct GlossarySheet: View {
    let week: String
    @Environment(\.dismiss) private var dismiss
    @State private var sheet = false
    @State private var query = ""

    var body: some View {
        NavigationStack {
            Group { if sheet { Cheatsheet(week: week) } else { glossary } }
                .background(Theme.bg)
                .navigationTitle(sheet ? "Ściąga" : "Słowniczek").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Zamknij") { dismiss() } }
                    if !week.isEmpty { ToolbarItem(placement: .primaryAction) { Button(sheet ? "Słowniczek" : "Ściąga tygodnia") { sheet.toggle() } } }
                }
        }
        .foregroundStyle(Theme.text)
    }

    private var glossary: some View {
        Load(url: "/x/glossary?q=\(Words.enc(query))") { g in
            List {
                ForEach(Array(g.items.arr.enumerated()), id: \.offset) { _, t in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(([t.term.str] + t.aliases.strings).joined(separator: ", ")).bold()
                        if !t.full.str.isEmpty { Text(t.full.str).font(.footnote).foregroundStyle(Theme.muted) }
                        RichText(t.def.str)
                    }
                    .padding(.vertical, 4)
                }
                ForEach(Array(g.tools.arr.enumerated()), id: \.offset) { _, t in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(t.name.str).font(.body.monospaced().bold())
                        RichText(t.desc.str)
                        ForEach(Array(t.flags.arr.enumerated()), id: \.offset) { _, f in Text("\(Text(f.flag.str).font(.callout.monospaced()).foregroundStyle(Theme.codeInline)) \(f.desc.str)").font(.callout) }
                    }
                    .padding(.vertical, 4)
                }
                if g.items.arr.isEmpty, g.tools.arr.isEmpty { Text("Nic nie znaleziono.").foregroundStyle(Theme.muted) }
            }
        }
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Skrót, pojęcie albo komenda")
    }
}

struct Cheatsheet: View {
    let week: String
    var body: some View {
        Load(url: "/x/cheatsheet?week=\(Words.enc(week))") { s in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Tydzień \(s.week.num.int): \(s.week.title.str)").font(.headline)
                    if s.days.arr.isEmpty, s.concepts.arr.isEmpty { Text("Ten tydzień nie ma komend ani pojęć.").foregroundStyle(Theme.muted) }
                    ForEach(Array(s.days.arr.enumerated()), id: \.offset) { _, d in
                        SectionTitle(d.day.str)
                        ForEach(Array(d.cmds.arr.enumerated()), id: \.offset) { _, c in CommandBox(box: ["cmds": [c], "rows": c.rows]) }
                    }
                    if !s.concepts.arr.isEmpty { SectionTitle("Pojęcia") }
                    ForEach(Array(s.concepts.arr.enumerated()), id: \.offset) { _, c in RichText(c.def.str.isEmpty ? c.term.str : "**\(c.term.str)**: \(c.def.str)") }
                }
                .padding(16)
            }
        }
    }
}
