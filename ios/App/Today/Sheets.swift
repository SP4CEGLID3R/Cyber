import CQCore
import SwiftUI
import UIKit

struct StopwatchSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var topic = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("np. Wireshark, książka, CTF…", text: $topic).submitLabel(.go).onSubmit(go)
                } footer: { Text("Liczy czas nauki poza lekcją i dolicza go do celu dziennego. Działa też, gdy telefon jest zablokowany.") }
                Section("Tematy") {
                    ForEach(model.meta.topic_ideas.obj.keys.sorted(), id: \.self) { t in Button(t) { topic = t }.foregroundStyle(Theme.text) }
                }
            }
            .navigationTitle("Stoper").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } } }
            .safeAreaInset(edge: .bottom) { Button("Start", action: go).buttonStyle(.primary).padding(16).background(.bar) }
        }
    }

    private func go() {
        let t = topic.trimmingCharacters(in: .whitespaces)
        dismiss()
        Task { await model.startFree(t.isEmpty ? "Nauka własna" : t) }
    }
}

/// Dziennik po sesji; szkic z dzisiaj przetrwa zamknięcie okna i aplikacji.
struct JournalSheet: View {
    let target: JournalTarget
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var values: [String: String] = [:]
    @State private var busy = false
    @State private var error = ""

    private static let fields = [
        ("did", "Co robiłem?", "np. Bandit 4–7, pokój THM o uprawnieniach"),
        ("learned", "Czego się nauczyłem (własnymi słowami)?", "tak, jakbyś tłumaczył znajomemu"),
        ("hard", "Co było trudne?", "gdzie utknąłem i dlaczego"),
        ("next", "Następny krok", "pokaże się jutro na „Dziś”"),
    ]
    private var draftKey: String { "journal-\(AppClock.day())" }

    var body: some View {
        NavigationStack {
            Form {
                if !target.title.isEmpty { Text("Dzień planu: \(target.title)").font(.callout).foregroundStyle(Theme.muted) }
                ForEach(Self.fields, id: \.0) { k, label, hint in
                    Section(label) {
                        TextField(hint, text: Binding(get: { values[k] ?? "" }, set: { values[k] = $0; UserDefaults.standard.set(values, forKey: draftKey) }), axis: .vertical)
                            .lineLimit(2...8).accessibilityLabel(label)
                    }
                }
                ErrorLine(text: error)
            }
            .navigationTitle("Dziennik").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Później") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Zapisz") { save() }.disabled(busy || values.values.allSatisfy { $0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) }
            }
        }
        .onAppear { values = UserDefaults.standard.dictionary(forKey: draftKey) as? [String: String] ?? [:] }
    }

    private func save() {
        busy = true
        Task {
            defer { busy = false }
            var body: JSON = ["day_id": .string(target.id)]
            for (k, _, _) in Self.fields { body[k] = .string(values[k] ?? "") }
            do {
                try await model.post("/api/journal", body)
                UserDefaults.standard.removeObject(forKey: draftKey)
                dismiss()
                model.toast = Toast(text: "Dziennik zapisany")
            } catch { self.error = error.localizedDescription }
        }
    }
}

/// Prompt z notatkami tygodnia do wklejenia w czat z AI.
struct PromptSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var copied = false

    var body: some View {
        NavigationStack {
            Load(url: "/api/quiz") { q in
                ScrollView { Text(q.prompt.str).font(.callout).textSelection(.enabled).padding(16).frame(maxWidth: .infinity, alignment: .leading) }
                    .safeAreaInset(edge: .bottom) {
                        Button(copied ? "Skopiowano ✓" : "Kopiuj prompt") { UIPasteboard.general.string = q.prompt.str; copied = true }.buttonStyle(.primary).padding(16).background(.bar)
                    }
            }
            .background(Theme.bg)
            .navigationTitle("Prompt do AI").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Zamknij") { dismiss() } } }
        }
        .foregroundStyle(Theme.text)
    }
}
