import CQCore
import SwiftUI

struct SourcesSheet: View {
    let items: [JSON]
    @Environment(\.dismiss) private var dismiss
    private static let icons = ["film": "🎬", "wideo": "🎬", "lab": "🧪", "ćwiczenie": "🏋️", "artykuł": "📄", "kurs": "🎓", "narzędzie": "🛠️", "książka": "📖", "docs": "📚", "ctf": "🚩", "blog": "✍️", "strona": "🌐", "podcast": "🎧"]

    var body: some View {
        NavigationStack {
            List(Array(items.enumerated()), id: \.offset) { _, r in ExternalLink(title: "\(Self.icons[r.kind.str] ?? "🔗") \(r.title.str)", url: r.url.str, paid: r.paid.isOn) }
                .navigationTitle("Źródła").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Zamknij") { dismiss() } } }
        }
    }
}
