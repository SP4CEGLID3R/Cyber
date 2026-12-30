import CQCore
import SwiftUI
import UIKit

/// Notatka lekcji: zapisuje się sama chwilę po pisaniu i przy wyjściu.
@Observable
final class NoteDraft {
    var text = "" { didSet { if text != oldValue { schedule() } } }
    private(set) var path: String?
    private(set) var status = ""
    private var saved = ""
    private let model: AppModel
    private let day: String
    private var pending: Task<Void, Never>?
    private var saving = false

    init(model: AppModel, day: String) { self.model = model; self.day = day }

    func load() async {
        guard let n = try? await model.get("/api/lesson-note/\(Words.enc(day))"), text == saved else { return }
        path = n.path.str.isEmpty ? nil : n.path.str
        saved = n.body.str
        text = saved
        pending?.cancel()
    }

    /// Notatka zmieniła się poza szkicem (odpowiedź na pytanie otwarte, zmiana z konta).
    func refresh() async { if saving || text != saved { await save() } else { await load() } }

    private func schedule() {
        guard text != saved else { return }
        status = "…"
        pending?.cancel()
        pending = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(600))
            guard !Task.isCancelled else { return }
            await self?.save()
        }
    }

    func save() async {
        guard !saving, text != saved else { return }
        saving = true
        defer { saving = false }
        while text != saved { // pisanie w trakcie zapisu: zapisz jeszcze raz
            let now = text
            do {
                let r = try await model.call("POST", "/x/lesson-note-save", ["day": .string(day), "body": .string(now), "path": JSON(path), "base": .string(saved)])
                if !r.path.str.isEmpty { path = r.path.str }
                saved = now
                if text == now, r.body.str != now { saved = r.body.str; text = saved } // coś doszło na końcu notatki
                status = "zapisano ✓"
                if r.copy.isOn { model.toast = Toast(text: "Druga wersja tej notatki została obok: \(r.copy.str)") }
            } catch { status = "⚠ nie zapisano"; model.fail(error); return }
        }
    }
}

struct LessonNoteSheet: View {
    @Bindable var draft: NoteDraft
    let questions: [String]
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var preview = false

    var body: some View {
        NavigationStack {
            Group {
                if preview { ScrollView { MarkdownView(text: draft.text.isEmpty ? "_Pusto_" : draft.text).padding(16) } } else {
                    PlainEditor(text: $draft.text, label: "Notatki z lekcji", focus: true)
                }
            }
            .background(Theme.bg)
            .navigationTitle("Notatka").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Gotowe") { Task { await draft.save() }; dismiss() } }
                ToolbarItem(placement: .principal) { Text(draft.status).font(.footnote).foregroundStyle(Theme.muted) }
                ToolbarItem(placement: .primaryAction) {
                    Menu("Więcej", systemImage: "ellipsis.circle") {
                        let missing = questions.filter { !draft.text.contains($0) }
                        if !missing.isEmpty { Button("Wstaw pytania z lekcji", systemImage: "questionmark.bubble") { insert(missing) } }
                        Button(preview ? "Edytuj" : "Podgląd", systemImage: preview ? "pencil" : "eye") { preview.toggle() }
                        if let p = draft.path { Button("Otwórz w Notatkach", systemImage: "note.text") { Task { await draft.save(); dismiss(); model.showNote(p) } } }
                    }
                }
            }
        }
        .foregroundStyle(Theme.text)
        .presentationDetents([.medium, .large])
        .presentationBackgroundInteraction(.enabled(upThrough: .medium))
        .onDisappear { Task { await draft.save() } }
    }

    private func insert(_ missing: [String]) {
        var t = draft.text
        while t.last?.isWhitespace == true { t.removeLast() }
        draft.text = (t.isEmpty ? "" : t + "\n\n") + missing.map { "## \($0)\n\n" }.joined()
    }
}

/// Edytor zwykłego tekstu: bez „ładnych” cudzysłowów i pauz, z paskiem znaków Markdown nad klawiaturą.
struct PlainEditor: UIViewRepresentable {
    @Binding var text: String
    var label = "Treść notatki"
    var focus = false
    var mono = false

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> UITextView {
        let v = UITextView()
        v.delegate = context.coordinator
        v.font = mono ? UIFontMetrics(forTextStyle: .body).scaledFont(for: .monospacedSystemFont(ofSize: 16, weight: .regular)) : .preferredFont(forTextStyle: .body)
        v.adjustsFontForContentSizeCategory = true
        v.textColor = UIColor(Theme.text)
        v.backgroundColor = .clear
        v.smartQuotesType = .no
        v.smartDashesType = .no
        v.keyboardDismissMode = .interactive
        v.alwaysBounceVertical = true
        v.textContainerInset = UIEdgeInsets(top: 12, left: 12, bottom: 24, right: 12)
        v.accessibilityLabel = label
        v.accessibilityIdentifier = "editor"
        v.text = text
        v.inputAccessoryView = context.coordinator.bar(for: v)
        if focus { DispatchQueue.main.async { v.becomeFirstResponder() } }
        return v
    }

    func updateUIView(_ v: UITextView, context: Context) {
        context.coordinator.parent = self
        if v.text != text, v.markedTextRange == nil { v.text = text }
    }

    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: PlainEditor
        private weak var view: UITextView?
        init(_ p: PlainEditor) { parent = p }

        func textViewDidChange(_ v: UITextView) { parent.text = v.text }

        func bar(for v: UITextView) -> UIToolbar {
            view = v
            let bar = UIToolbar(frame: CGRect(x: 0, y: 0, width: 320, height: 48))
            let items: [(String, String)] = [("number", "Nagłówek"), ("list.bullet", "Punkt"), ("checkmark.square", "Zadanie"), ("bold", "Pogrubienie"), ("chevron.left.forwardslash.chevron.right", "Kod")]
            var out: [UIBarButtonItem] = []
            for (i, (icon, name)) in items.enumerated() {
                let b = UIBarButtonItem(image: UIImage(systemName: icon), primaryAction: UIAction { [weak self] _ in self?.insert(i) })
                b.accessibilityLabel = name
                out += [b, .flexibleSpace()]
            }
            let done = UIBarButtonItem(image: UIImage(systemName: "keyboard.chevron.compact.down"), primaryAction: UIAction { [weak self] _ in self?.view?.resignFirstResponder() })
            done.accessibilityLabel = "Schowaj klawiaturę"
            bar.items = out + [done]
            return bar
        }

        private func insert(_ i: Int) {
            guard let v = view, let r = v.selectedTextRange else { return }
            if i >= 3 { // obejmuje zaznaczenie
                let mark = i == 3 ? "**" : "`"
                let picked = v.text(in: r) ?? ""
                v.replace(r, withText: mark + picked + mark)
                if picked.isEmpty, let p = v.position(from: v.selectedTextRange!.start, offset: -mark.count) { v.selectedTextRange = v.textRange(from: p, to: p) }
                return
            }
            let prefix = ["## ", "- ", "- [ ] "][i]
            let ns = v.text as NSString
            let line = ns.lineRange(for: NSRange(location: v.selectedRange.location, length: 0)).location
            let caret = v.selectedRange.location
            guard let p = v.position(from: v.beginningOfDocument, offset: line), let at = v.textRange(from: p, to: p) else { return }
            v.replace(at, withText: prefix)
            v.selectedRange = NSRange(location: caret + (prefix as NSString).length, length: 0)
        }
    }
}
