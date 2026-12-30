import CQCore
import SwiftUI

/// Utrwalenie lekcji albo powtórka tygodnia: jedno pytanie na ekran, wynik i „Powtórz błędne” na końcu.
struct QuizSession: View {
    let day: String
    let week: String
    @Environment(AppModel.self) private var model
    @State private var data: JSON = .null
    @State private var round: [JSON]?
    @State private var pool: [JSON] = []
    @State private var index = 0
    @State private var card: CardState?
    @State private var results: [(q: JSON, grade: String, note: String)] = []
    @State private var rewards: Rewards?
    @State private var error = ""
    @State private var prompt = false

    private var isWeek: Bool { !week.isEmpty }
    private let weekRound = 15

    var body: some View {
        let n = round?.count ?? 0
        SessionFrame(small: isWeek ? "Powtórka tygodnia" : "Utrwalenie", title: isWeek ? "Tydzień \(data.week.num.int): \(data.week.title.str)" : data.title.str,
                     counter: index < n ? "\(index + 1) / \(n)" : "", progress: n > 0 ? Double(index) / Double(n) : 0, scrollKey: index, onClose: { model.close() }) {
            ErrorLine(text: error)
            if round == nil { if error.isEmpty { ProgressView().frame(maxWidth: .infinity) } } else if let card {
                QuestionBody(state: card, ctx: ctx, eyebrow: isWeek ? "\(card.q.weekday_label.str): \(card.q.lesson_title.str)" : "", onDone: finished)
            } else if n == 0 { empty } else { end }
        } actions: {
            if let card { QuestionActions(state: card, ctx: ctx, onDone: finished, onNext: next) } else if round != nil || !error.isEmpty { endActions }
        }
        .environment(\.accent, data.stage_color.str.isEmpty ? model.accent : Theme.tone(data.stage_color.str))
        .task { await load() }
        .sheet(isPresented: $prompt) { PromptSheet() }
    }

    private var ctx: String { isWeek ? "tydzien" : "utrwalenie" }

    private func load() async {
        do {
            data = try await model.get(isWeek ? "/api/questions/week/\(Words.enc(week))" : "/api/questions/\(Words.enc(day))")
            pool = data.questions.arr
            begin(take(isWeek ? weekRound : pool.count))
        } catch { self.error = "Nie udało się wczytać pytań: \(error.localizedDescription)" }
    }

    private func take(_ n: Int) -> [JSON] {
        let part = Array(pool.prefix(n))
        pool.removeFirst(part.count)
        return part
    }

    private func begin(_ list: [JSON]) {
        results = []
        round = list
        index = 0
        rewards = nil
        card = list.first.map(CardState.init)
    }

    private func finished(_ q: JSON, _ grade: String, _ r: JSON) {
        results.removeAll { $0.q.id == q.id }
        results.append((q, grade, r.note_path.str))
    }

    private func next() {
        index += 1
        if let round, index < round.count { card = CardState(round[index]) } else { card = nil; rewards = model.takeRewards() }
    }

    private var graded: [(q: JSON, grade: String, note: String)] { results.filter { ["ok", "partial", "wrong"].contains($0.grade) } }
    private var missed: [(q: JSON, grade: String, note: String)] { results.filter { ["partial", "wrong"].contains($0.grade) } }

    @ViewBuilder private var end: some View {
        let ok = graded.count { $0.grade == "ok" }, partial = graded.count { $0.grade == "partial" }, wrong = graded.count { $0.grade == "wrong" }
        let notes = results.filter { $0.grade == "note" }
        Text(isWeek ? "Powtórka tygodnia zrobiona" : "Utrwalenie zrobione").font(.largeTitle.bold()).accessibilityIdentifier("session-end")
        if let rewards { RewardsBox(rewards: rewards, label: isWeek ? "w tej powtórce" : "w tym utrwaleniu") }
        if !graded.isEmpty {
            Text("\(Text("\(ok) z \(graded.count)").bold()) poprawnie\(partial > 0 ? " · \(partial) częściowo" : "")\(wrong > 0 ? " · \(wrong) \(Words.plural(wrong, "błędna", "błędne", "błędnych"))" : "")")
        }
        if !notes.isEmpty {
            Text("\(notes.count) \(Words.plural(notes.count, "odpowiedź zapisana", "odpowiedzi zapisane", "odpowiedzi zapisanych")) w notatce")
            if let p = notes.map(\.note).first(where: { !$0.isEmpty }) { Button("Otwórz notatkę") { model.showNote(p) }.frame(minHeight: 44) }
        }
        if !missed.isEmpty {
            SectionTitle("Do poprawy (\(missed.count))")
            ForEach(Array(missed.enumerated()), id: \.offset) { _, r in
                VStack(alignment: .leading, spacing: 4) {
                    Chip(text: r.grade == "wrong" ? "błędna" : "częściowo", color: r.grade == "wrong" ? Theme.err : Theme.warn)
                    RichText(r.q["text"].str)
                    LessonLink(q: r.q)
                }
            }
        }
        if isWeek { Button("Kopiuj prompt do AI z notatkami tygodnia") { prompt = true }.font(.callout).frame(minHeight: 44) }
    }

    @ViewBuilder private var empty: some View {
        Text("Brak pytań").font(.title.bold())
        Text(isWeek ? "Ten tydzień nie ma jeszcze pytań. Odpowiedz w lekcjach na pytania z „Zanotuj”, a wrócą tutaj jako pytania z pamięci." : "Ta lekcja nie ma jeszcze pytań do utrwalenia.").foregroundStyle(Theme.muted)
    }

    @ViewBuilder private var endActions: some View {
        if !missed.isEmpty { Button("Powtórz błędne (\(missed.count))") { begin(missed.map(\.q).shuffled()) }.buttonStyle(.primary) }
        if !pool.isEmpty {
            let k = min(pool.count, weekRound)
            if missed.isEmpty { Button("Kolejne pytania (\(k) z \(pool.count))") { begin(take(weekRound)) }.buttonStyle(.primary) } else {
                Button("Kolejne pytania (\(k) z \(pool.count))") { begin(take(weekRound)) }.buttonStyle(.secondary)
            }
        }
        if missed.isEmpty, pool.isEmpty { Button("Gotowe") { model.close() }.buttonStyle(.primary).accessibilityIdentifier("finish") } else {
            Button("Na dziś wystarczy") { model.close() }.buttonStyle(.secondary).accessibilityIdentifier("finish")
        }
    }
}

// MARK: - pytanie z zapisem odpowiedzi

/// Zapis odpowiedzi; błąd zapisu widać pod pytaniem, a odpowiedź można wysłać jeszcze raz.
@discardableResult
private func send(_ s: CardState, _ model: AppModel, ctx: String, grade: String, text: String? = nil) async -> JSON? {
    s.busy = true
    defer { s.busy = false }
    var body: JSON = ["day_id": s.q.day_id, "qid": s.q.id, "grade": .string(grade), "text": .string(text ?? s.text), "ctx": .string(ctx)]
    if s.kind == "recall" { body.recall = true }
    await model.noteDraft?.save() // odpowiedź dopisze się do tej samej notatki
    do {
        let r = try await model.post("/api/answers", body)
        s.error = ""
        if r.note_path.isOn { await model.noteDraft?.refresh() }
        return r
    } catch { s.error = error.localizedDescription; return nil }
}

struct QuestionBody: View {
    @Bindable var state: CardState
    let ctx: String
    var eyebrow = ""
    var hints: JSON = .null
    let onDone: (JSON, String, JSON) -> Void
    @Environment(AppModel.self) private var model

    var body: some View {
        CardHead(q: state.q, eyebrow: eyebrow)
        switch state.kind {
        case "closed":
            Options(state: state) { i in
                state.picked = i
                state.ok = state.isCorrect(i)
                Task {
                    let r = await send(state, model, ctx: ctx, grade: state.ok == true ? "ok" : "wrong", text: "")
                    state.done = true
                    onDone(state.q, state.ok == true ? "ok" : "wrong", r ?? .null)
                }
            }
            if let ok = state.ok { feedback(Verdict(ok: ok, text: ok ? "✓ Dobrze." : "✗ Nie tym razem.")) }
        case "cmd", "task":
            AnswerField(state: state, prompt: state.kind == "cmd" ? "wpisz komendę…" : "Twoja odpowiedź") { Task { await QuestionActions.check(state, model, ctx, onDone) } }
            if state.kind == "task" { RichText("Format: \(state.q.format.str.isEmpty ? "krótka odpowiedź (bez zdań)" : state.q.format.str)", font: .callout).foregroundStyle(Theme.muted) }
            if state.done {
                feedback(Verdict(ok: state.ok, text: state.ok == true ? (state.kind == "task" ? "✓ Zgadza się." : "✓ Dobrze.") : state.kind == "task" ? "Odpowiedź:" : "✗ Nie tym razem."))
                if state.kind == "cmd", state.ok == false {
                    if !state.q.accept.arr.isEmpty { Text("Też dobre: \(state.q.accept.strings.joined(separator: " · "))").font(.callout.monospaced()).foregroundStyle(Theme.muted) }
                    Button("Moja też jest poprawna") {
                        Task { if let r = await send(state, model, ctx: ctx, grade: "ok") { state.ok = true; onDone(state.q, "ok", r) } }
                    }.font(.callout).frame(minHeight: 44)
                }
            } else if state.tries > 0 {
                Verdict(ok: false, text: "✗ Nie zgadza się\(state.tries > 1 ? " (próba \(state.tries))" : "").")
                Text("Sprawdź jeszcze raz w labie i wpisz samą wartość.").foregroundStyle(Theme.muted)
            }
        case "note":
            TextField("Odpowiedz własnymi słowami. Zapisze się w notatce z tej lekcji.", text: $state.text, axis: .vertical)
                .lineLimit(5...14).padding(14).background(Theme.panel, in: .rect(cornerRadius: 14)).disabled(state.done).accessibilityIdentifier("answer")
            if !state.remark.isEmpty { Text(state.remark).foregroundStyle(Theme.warn) }
        default:
            if state.kind == "open" {
                TextField("Twoja odpowiedź — albo odpowiedz w myślach.", text: $state.text, axis: .vertical)
                    .lineLimit(3...10).padding(14).background(Theme.panel, in: .rect(cornerRadius: 14)).disabled(state.revealed).accessibilityIdentifier("answer")
            }
            if state.revealed { ModelAnswer(q: state.q); LessonLink(q: state.q) }
        }
        ErrorLine(text: state.error)
    }

    private func feedback(_ v: Verdict) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            v
            ModelAnswer(q: state.q, title: state.ok == true ? "Co znaczą części komendy" : "Wzorcowa komenda")
            if ctx != "lekcja" { LessonLink(q: state.q) }
        }
    }
}

struct QuestionActions: View {
    let state: CardState
    let ctx: String
    var skip: (() -> Void)?
    let onDone: (JSON, String, JSON) -> Void
    let onNext: () -> Void
    @Environment(AppModel.self) private var model

    static func check(_ s: CardState, _ model: AppModel, _ ctx: String, _ onDone: (JSON, String, JSON) -> Void) async {
        let given = s.text.trimmingCharacters(in: .whitespaces)
        guard !s.done, !s.busy, !given.isEmpty else { return }
        s.busy = true
        let ok: Bool
        do { ok = try await model.post("/x/check", ["kind": s.q.kind, "answer": s.q.answer, "accept": s.q.accept, "given": .string(given)]).ok.isOn } catch { s.busy = false; s.error = error.localizedDescription; return }
        s.busy = false
        s.ok = ok
        if s.kind == "task", !ok { s.tries += 1; return } // zadanie z labu: próbuj dalej
        let grade = ok ? (s.tries > 0 ? "partial" : "ok") : "wrong"
        let r = await send(s, model, ctx: ctx, grade: grade)
        s.done = true
        onDone(s.q, grade, r ?? .null)
    }

    var body: some View {
        if state.done { Button("Dalej", action: onNext).buttonStyle(.primary).accessibilityIdentifier("next") } else {
            switch state.kind {
            case "closed":
                Text("Wybierz odpowiedź.").font(.callout).foregroundStyle(Theme.muted).frame(minHeight: 44)
                skipButton
            case "cmd", "task":
                Button("Sprawdź") { Task { await Self.check(state, model, ctx, onDone) } }.buttonStyle(.primary)
                    .disabled(state.busy || state.text.trimmingCharacters(in: .whitespaces).isEmpty)
                if state.kind == "task", state.tries > 0 { Button("Pokaż odpowiedź") { giveUp() }.buttonStyle(.secondary) } else { skipButton }
            case "note":
                HStack(spacing: 10) {
                    Button("Pomiń") { onDone(state.q, "skip", .null); onNext() }.buttonStyle(.secondary)
                    Button("Zapisz w notatce") { saveNote() }.buttonStyle(.primary).disabled(state.busy || state.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            default:
                if state.revealed {
                    Text("Jak Ci poszło?").font(.footnote).foregroundStyle(Theme.muted)
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 8) { grades }
                        VStack(spacing: 8) { grades }
                    }
                } else {
                    Button(state.kind == "recall" ? "Pokaż moją notatkę" : "Pokaż odpowiedź") { withAnimation(.snappy) { state.revealed = true } }.buttonStyle(.primary).accessibilityIdentifier("reveal")
                    skipButton
                }
            }
        }
    }

    @ViewBuilder private var skipButton: some View { if let skip { Button("Pomiń", action: skip).frame(minHeight: 44) } }

    @ViewBuilder private var grades: some View {
        ForEach([("wrong", "Nie wiedziałem", Theme.err), ("partial", "Częściowo", Theme.warn), ("ok", "Wiedziałem", Theme.ok)], id: \.0) { g, label, color in
            Button {
                guard !state.busy else { return }
                Task { if let r = await send(state, model, ctx: ctx, grade: g) { onDone(state.q, g, r); onNext() } }
            } label: {
                Text(label).font(.subheadline.weight(.semibold)).lineLimit(1).padding(.horizontal, 6).frame(maxWidth: .infinity, minHeight: 52)
                    .foregroundStyle(color).background(Theme.panel, in: .rect(cornerRadius: 14))
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(color.opacity(0.6))).contentShape(.rect)
            }
            .buttonStyle(.plain).disabled(state.busy).accessibilityIdentifier("grade-\(g)")
        }
    }

    private func giveUp() {
        Task {
            let r = await send(state, model, ctx: ctx, grade: "wrong")
            state.ok = false
            state.done = true
            onDone(state.q, "wrong", r ?? .null)
        }
    }

    private func saveNote() {
        Task {
            guard let r = await send(state, model, ctx: ctx, grade: "note") else { return }
            state.done = true
            onDone(state.q, "note", r)
            if r.own_words.isOn { onNext() } else { state.remark = "✓ Zapisane w notatce. Tekst jest prawie taki sam jak w lekcji. Napisz go własnymi słowami, wtedy lepiej zapamiętasz." }
        }
    }
}
