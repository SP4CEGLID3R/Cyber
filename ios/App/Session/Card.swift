import CQCore
import SwiftUI

/// Stan jednego pytania na ekranie. Wspólny dla powtórek, snu, utrwalenia i pytań w lekcji.
@Observable
final class CardState {
    let q: JSON
    let order: [Int]
    var revealed = false
    var picked: Int?
    var text = ""
    var tries = 0
    var busy = false
    var done = false
    var ok: Bool?
    var error = ""
    /// Uwaga pod odpowiedzią (np. „napisz własnymi słowami”).
    var remark = ""

    init(_ q: JSON) {
        self.q = q
        order = Array(q.options.arr.indices).shuffled()
        text = q.prev.str
    }

    var kind: String { q.kind.str }
    func isCorrect(_ i: Int) -> Bool { q.correct.arr.contains { $0.int == i } }
}

let kindLabels = ["closed": "Pytanie zamknięte", "open": "Pytanie otwarte", "cmd": "Komenda", "note": "Zanotuj", "recall": "Z pamięci", "task": "Zadanie z labu"]

struct CardHead: View {
    let q: JSON
    var eyebrow = ""
    var showNew = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text([kindLabels[q.kind.str] ?? "Pytanie", eyebrow].filter { !$0.isEmpty }.joined(separator: " · ")).font(.footnote).foregroundStyle(Theme.muted)
            if (showNew && q.is_new.isOn) || q.lapses.int >= 3 {
                HStack {
                    if showNew, q.is_new.isOn { Chip(text: "nowe") }
                    if q.lapses.int >= 3 { Chip(text: "trudne dla Ciebie", color: Theme.warn) }
                }
            }
            RichText(q["text"].str, font: .title3.weight(.semibold)).accessibilityAddTraits(.isHeader).accessibilityIdentifier("question")
            if !q.code.str.isEmpty { CodeBox(text: q.code.str, copy: nil, label: "fragment") }
        }
    }
}

/// Odpowiedzi do wyboru; po dotknięciu od razu widać poprawną.
struct Options: View {
    let state: CardState
    let pick: (Int) -> Void

    var body: some View {
        VStack(spacing: 10) {
            ForEach(Array(state.order.enumerated()), id: \.offset) { n, i in
                let good = state.picked != nil && state.isCorrect(i)
                let bad = state.picked == i && !state.isCorrect(i)
                Button { pick(i) } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(good ? "✓" : bad ? "✗" : String(UnicodeScalar(UInt8(65 + n)))).font(.body.monospaced().bold())
                            .foregroundStyle(good ? Theme.ok : bad ? Theme.err : Theme.muted)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(RichText.make(state.q.options[i].str))
                            if good { Text("poprawna").font(.caption).foregroundStyle(Theme.ok) } else if bad { Text("Twój wybór").font(.caption).foregroundStyle(Theme.err) }
                        }
                        Spacer(minLength: 0)
                    }
                    .multilineTextAlignment(.leading)
                    .padding(14)
                    .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                    .background(Theme.panel, in: .rect(cornerRadius: 14))
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(good ? Theme.ok : bad ? Theme.err : Theme.border, lineWidth: good || bad ? 2 : 1))
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .disabled(state.picked != nil)
                .accessibilityIdentifier("option-\(n)")
            }
        }
    }
}

/// Pole na komendę albo krótką odpowiedź; klawiatura bez poprawek i „ładnych” znaków.
struct AnswerField: View {
    @Bindable var state: CardState
    let prompt: String
    let submit: () -> Void
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: 10) {
            Text(state.kind == "cmd" ? "$" : "›").font(.body.monospaced()).foregroundStyle(Theme.codeMuted).accessibilityHidden(true)
            TextField("", text: $state.text, prompt: Text(prompt).foregroundStyle(Theme.codeMuted))
                .font(.body.monospaced()).foregroundStyle(Theme.codeText)
                .textInputAutocapitalization(.never).autocorrectionDisabled()
                .keyboardType(.asciiCapable).submitLabel(.done)
                .focused($focused)
                .disabled(state.revealed || state.done)
                .onSubmit(submit)
                .onChange(of: state.text) { _, t in let p = Words.plain(t); if p != t { state.text = p } }
                .accessibilityLabel("Twoja odpowiedź").accessibilityIdentifier("answer")
        }
        .padding(14)
        .background(Theme.codeBg, in: .rect(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(state.ok == true ? Theme.ok : state.ok == false ? Theme.err : Theme.border2))
        .contentShape(.rect)
        .onTapGesture { focused = true }
    }
}

struct Verdict: View {
    let ok: Bool?
    let text: String
    var body: some View { Text(text).font(.headline).foregroundStyle(ok == true ? Theme.ok : ok == false ? Theme.err : Theme.text) }
}

/// Odpowiedź wzorcowa z objaśnieniem; dla powtórek z notatki pokazuje notatkę i „Zapamiętaj”.
struct ModelAnswer: View {
    let q: JSON
    var title = ""
    @Environment(AppModel.self) private var model
    @State private var box: JSON = .null

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            switch q.kind.str {
            case "recall":
                if !q.answer.str.isEmpty { labelled("Twoja notatka") { MarkdownView(text: q.answer.str) } }
                if !q.ref.arr.isEmpty { labelled("Z lekcji — zapamiętaj") { Bullets(items: q.ref.strings) } }
            case "cmd":
                Text(title.isEmpty ? "Wzorcowa komenda" : title).font(.footnote).foregroundStyle(Theme.muted)
                if box.cmds.arr.isEmpty { CodeBox(text: q.answer.str, copy: q.answer.str) } else { CommandBox(box: box) }
            case "task":
                Text("Odpowiedź: \(Text(q.answer.str).font(.body.monospaced()).foregroundStyle(Theme.codeInline))")
            case "closed": EmptyView()
            default: labelled("Odpowiedź wzorcowa") { RichText(q.answer.str) }
            }
            if !q.explain.str.isEmpty { RichText(q.explain.str) }
        }
        .task(id: q.id.str) {
            guard q.kind.str == "cmd" else { return }
            box = (try? await model.post("/x/explain", ["cmds": [q.answer]]))?.box ?? .null
        }
    }

    private func labelled(_ t: String, @ViewBuilder _ content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(t).font(.footnote).foregroundStyle(Theme.muted)
            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Theme.panel, in: .rect(cornerRadius: 14))
    }
}

struct LessonLink: View {
    let q: JSON
    @Environment(AppModel.self) private var model
    var body: some View {
        if !q.step_id.str.isEmpty {
            Button("↩ Fragment lekcji") { model.open(.lesson(day: q.day_id.str, step: q.step_id.str)) }
                .font(.callout).frame(minHeight: 44)
        }
    }
}

struct ErrorLine: View {
    let text: String
    var body: some View { if !text.isEmpty { Text("⚠ \(text)").font(.callout).foregroundStyle(Theme.err) } }
}

// MARK: - karta powtórki (ocena po odsłonięciu)

struct ReviewCardBody: View {
    let state: CardState
    var eyebrow = ""
    /// Wieczorem: komendę też tylko odsłaniasz, bez pisania.
    var gentle = false
    var showNew = false
    @Environment(AppModel.self) private var model

    private var typed: Bool { !gentle && (state.kind == "cmd" || state.kind == "task") }

    var body: some View {
        CardHead(q: state.q, eyebrow: eyebrow, showNew: showNew)
        if state.kind == "closed" {
            Options(state: state) { i in
                state.picked = i
                state.ok = state.isCorrect(i)
                state.revealed = true
            }
        } else if typed {
            AnswerField(state: state, prompt: state.kind == "cmd" ? "wpisz komendę…" : "wpisz odpowiedź…") { Task { await ReviewActions.check(state, model) } }
            if !state.q.format.str.isEmpty { RichText("Format: \(state.q.format.str)", font: .callout).foregroundStyle(Theme.muted) }
        } else if !state.revealed {
            Text("Odpowiedz w myślach, potem odsłoń odpowiedź.").foregroundStyle(Theme.muted)
        }
        if state.revealed {
            VStack(alignment: .leading, spacing: 12) {
                if let ok = state.ok { Verdict(ok: ok, text: ok ? "✓ Dobrze." : "✗ Nie tym razem.") }
                ModelAnswer(q: state.q)
                LessonLink(q: state.q)
            }
            .accessibilityIdentifier("answer-model")
        }
        ErrorLine(text: state.error)
    }
}

struct ReviewActions: View {
    @Bindable var state: CardState
    var gentle = false
    /// Dwie oceny (pamiętam / nie) zamiast czterech.
    var yesNo = false
    let rate: (Int) async throws -> Void
    @Environment(AppModel.self) private var model

    static func check(_ s: CardState, _ model: AppModel) async {
        guard !s.revealed, !s.busy else { return }
        s.busy = true
        defer { s.busy = false }
        let given = s.text.trimmingCharacters(in: .whitespaces)
        if !given.isEmpty {
            s.ok = (try? await model.post("/x/check", ["kind": s.q.kind, "answer": s.q.answer, "accept": s.q.accept, "given": .string(given)]))?.ok.isOn ?? false
        }
        s.revealed = true
    }

    private var suggested: Int {
        let typed = state.kind == "closed" || (!gentle && (state.kind == "cmd" || state.kind == "task"))
        let good = !typed || state.ok == true
        return yesNo ? (good ? 2 : 1) : (good ? 3 : 1)
    }

    var body: some View {
        if state.revealed {
            Text(yesNo ? "Pamiętałeś?" : "Jak dobrze pamiętałeś?").font(.footnote).foregroundStyle(Theme.muted)
            let grades: [(Int, String)] = yesNo ? [(1, "Nie pamiętam"), (2, "Pamiętam")] : [(1, "Nie pamiętam"), (2, "Trudne"), (3, "Dobrze"), (4, "Łatwo")]
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { ForEach(grades, id: \.0) { g in grade(g.0, g.1) } }
                VStack(spacing: 8) { ForEach(grades, id: \.0) { g in grade(g.0, g.1) } }
            }
        } else if state.kind == "closed" {
            Text("Wybierz odpowiedź.").font(.callout).foregroundStyle(Theme.muted).frame(minHeight: 44)
        } else if !gentle, state.kind == "cmd" || state.kind == "task" {
            HStack(spacing: 10) {
                Button("Nie pamiętam") { state.text = ""; Task { await Self.check(state, model) } }.buttonStyle(.secondary)
                Button("Sprawdź") { Task { await Self.check(state, model) } }.buttonStyle(.primary)
            }
        } else {
            Button("Pokaż odpowiedź") { withAnimation(.snappy) { state.revealed = true } }.buttonStyle(.primary).accessibilityIdentifier("reveal")
        }
    }

    private func grade(_ n: Int, _ label: String) -> some View {
        let color = n == 1 ? Theme.err : n == 2 && !yesNo ? Theme.warn : Theme.ok
        let when = yesNo ? "" : state.q.preview["\(n)"].str
        return Button {
            guard !state.busy, !state.done else { return }
            state.busy = true
            Task {
                defer { state.busy = false }
                do { state.done = true; try await rate(n) } catch { state.done = false; state.error = error.localizedDescription }
            }
        } label: {
            VStack(spacing: 2) {
                Text(label).font(.subheadline.weight(.semibold)).lineLimit(1)
                if !when.isEmpty { Text(when).font(.caption2).foregroundStyle(Theme.muted).lineLimit(1) }
            }
            .padding(.horizontal, 4)
            .frame(maxWidth: .infinity, minHeight: 56)
            .foregroundStyle(color)
            .background(n == suggested ? color.opacity(0.16) : Theme.panel, in: .rect(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(color.opacity(n == suggested ? 1 : 0.4), lineWidth: n == suggested ? 2 : 1))
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(state.busy || state.done)
        .accessibilityLabel(when.isEmpty ? label : "\(label), wróci \(when)")
        .accessibilityIdentifier("grade-\(n)")
    }
}
