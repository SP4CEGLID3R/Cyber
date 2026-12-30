import CQCore
import SwiftUI
import UIKit

/// Lekcja na pełnym ekranie: start → punkty po jednym (gest albo przycisk) → koniec z podsumowaniem.
/// Laby domyślnie jako lista kroków do odhaczania.
struct LessonView: View {
    let dayId: String
    var step: String?
    var after: String?
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scene
    @State private var data: JSON = .null
    @State private var pos = 0 // 0 = start, 1…N = punkty, N+1 = koniec
    @State private var list = false
    @State private var card: CardState?
    @State private var tasksDone: [String: String] = [:]
    @State private var rewards: Rewards?
    @State private var error = ""
    @State private var busy = false
    @State private var sheet: SheetKind?
    @State private var note: NoteDraft?
    @State private var doneTick = 0
    @State private var openSteps: Set<String> = []
    @State private var closedSteps: Set<String> = []

    enum SheetKind: Identifiable { case note, glossary, sources, journal; var id: Self { self } }

    private var segs: [JSON] { data.segs.arr }
    private var steps: [JSON] { data.day.steps.arr }
    private var allDone: Bool { !steps.isEmpty && steps.allSatisfy { $0.done.isOn } }
    private var title: String { data.lesson.title.str.isEmpty ? data.day.title.str : data.lesson.title.str }
    private var category: String { ["lab", "maszyna", "kod", "prep"].contains(data.day.type.str) ? "lab" : "read" }
    private var atEnd: Bool { pos > segs.count }
    private var seg: JSON { pos >= 1 && pos <= segs.count ? segs[pos - 1] : .null }

    var body: some View {
        SessionFrame(small: "Tydzień \(data.week.num.int) · \(data.day.weekday_label.str)", title: title, counter: counter, progress: progress,
                     scrollKey: list ? AnyHashable("lista") : AnyHashable(pos), onClose: { model.close() }) {
            Button { sheet = .note } label: { Image(systemName: "square.and.pencil").frame(width: 44, height: 44).contentShape(.rect) }
                .accessibilityLabel("Notatka z lekcji").accessibilityIdentifier("note").disabled(note == nil)
            menu
        } content: {
            ErrorLine(text: error)
            if data.isNull { if error.isEmpty { ProgressView().frame(maxWidth: .infinity) } } else if list { listView } else if pos == 0 { LessonStart(data: data, go: go) } else if atEnd { endView } else { segmentView }
        } actions: {
            if !data.isNull {
                TimerStrip(dayId: dayId)
                if list { listActions } else { segmentActions }
            }
        }
        .gesture(HorizontalSwipe(enabled: !list && !data.isNull) { forward in swipe(forward) })
        .environment(\.accent, data.stage.color.str.isEmpty ? model.accent : Theme.tone(data.stage.color.str))
        .sensoryFeedback(.success, trigger: doneTick) { _, _ in model.hapticsOn }
        .task { await load() }
        .onChange(of: model.timer?.raw.step_index.int) { _, _ in if !data.isNull { Task { await reload() } } } // timer odhaczył krok
        .onChange(of: scene) { _, now in if now != .active { Task { await note?.save() } } }
        .onDisappear { let n = note; Task { await n?.save() } }
        .sheet(item: $sheet) { k in
            switch k {
            case .note: if let note { LessonNoteSheet(draft: note, questions: data.lesson.notes.strings) }
            case .glossary: GlossarySheet(week: data.week.id.str)
            case .sources: SourcesSheet(items: data.lesson.resources.arr)
            case .journal: JournalSheet(target: JournalTarget(id: dayId, title: title))
            }
        }
    }

    private var counter: String {
        if data.isNull { return "" }
        if list { return "\(steps.count { $0.done.isOn }) / \(steps.count)" }
        return pos == 0 ? "" : "\(min(pos, segs.count)) / \(segs.count)"
    }
    private var progress: Double {
        if list { return steps.isEmpty ? 0 : Double(steps.count { $0.done.isOn }) / Double(steps.count) }
        return segs.isEmpty ? 0 : Double(min(pos, segs.count)) / Double(segs.count)
    }

    private var menu: some View {
        Menu {
            Button(list ? "Pokaż punkt po punkcie" : "Pokaż listę kroków", systemImage: list ? "rectangle.portrait" : "list.bullet") { setList(!list) }
            if !list, pos > 0 { Button("Początek lekcji", systemImage: "arrow.uturn.backward") { go(0) } }
            if model.timer == nil, !allDone { Button("Uruchom timer", systemImage: "timer") { Task { await model.startSession(dayId) } } }
            Button("Słowniczek i ściąga", systemImage: "character.book.closed") { sheet = .glossary }
            if !data.lesson.resources.arr.isEmpty { Button("Źródła", systemImage: "link") { sheet = .sources } }
            Button("Wpis do dziennika", systemImage: "book.closed") { sheet = .journal }
        } label: { Image(systemName: "ellipsis.circle").frame(width: 44, height: 44).contentShape(.rect) }
            .accessibilityLabel("Więcej").accessibilityIdentifier("lesson-menu")
    }

    // MARK: dane

    private func load() async {
        guard data.isNull else { return }
        do {
            data = try await model.get("/x/lesson?day=\(Words.enc(dayId))")
            let view = model.settings.lesson_view[category].str
            list = view.isEmpty ? category == "lab" : view == "list"
            let saved = data.day.lesson_pos.pos.int
            pos = !allDone && saved >= 1 && saved <= segs.count ? saved : 0
            if let after, let si = steps.firstIndex(where: { $0.id.str == after }), let k = segs.firstIndex(where: { $0.si.int == si + 1 }) { pos = k + 1; list = false } // po rozgrzewce: następny krok
            if let step, let si = steps.firstIndex(where: { $0.id.str == step }), let k = segs.firstIndex(where: { $0.si.int == si && $0.q.isNull }) { pos = k + 1; list = false }
            setCard()
            let n = NoteDraft(model: model, day: dayId)
            await n.load()
            note = n
            model.noteDraft = n
        } catch { self.error = "Nie udało się wczytać lekcji: \(error.localizedDescription)" }
    }

    private func reload() async {
        if let d = try? await model.get("/x/lesson?day=\(Words.enc(dayId))") { data = d }
        enteredEnd()
    }

    private func go(_ p: Int) {
        pos = max(0, min(segs.count + 1, p))
        setCard()
        enteredEnd()
        if pos >= 1, pos <= segs.count {
            let body: JSON = ["pos": .int(pos), "total": .int(segs.count)]
            Task { _ = try? await model.put("/api/lesson-pos/\(Words.enc(dayId))", body) } // pozycja to wygoda, nie dane
        }
    }

    private func setCard() { card = seg.q.isNull ? nil : CardState(seg.q) }
    private func enteredEnd() { if allDone, atEnd || list, rewards == nil { rewards = model.takeRewards() } }

    private func setStep(_ st: JSON, _ done: Bool) async -> Bool {
        guard !busy else { return false }
        busy = true
        defer { busy = false }
        guard await model.attempt("POST", "/api/steps/\(Words.enc(st.id.str))", ["done": .bool(done)]) != nil else { return false }
        if done { doneTick += 1 }
        await reload()
        return true
    }

    private func setList(_ v: Bool) {
        list = v
        setCard()
        enteredEnd()
        Task { _ = try? await model.put("/api/settings", ["lesson_view": .object([category: .string(v ? "list" : "seg")])]) }
    }

    private func forward() {
        guard !busy else { return }
        if pos == 0 { go(1); return }
        if atEnd { return }
        let st = steps[seg.si.int]
        if seg.last.isOn, !st.done.isOn {
            Task { if await setStep(st, true) { go(allDone ? segs.count + 1 : pos + 1) } }
        } else { go(pos + 1) }
    }

    private func swipe(_ ahead: Bool) {
        if !ahead { if pos > 0 { go(pos - 1) }; return }
        if let card, !card.done { return } // najpierw odpowiedz albo „Pomiń”
        forward()
    }

    // MARK: punkt lekcji

    @ViewBuilder private var segmentView: some View {
        let s = seg, st = steps[s.si.int]
        if let card {
            QuestionBody(state: card, ctx: "lekcja", eyebrow: "pytanie sprawdzające po kroku \(s.si.int + 1)", onDone: { _, _, _ in })
            if card.kind == "task" { HintPanel(stepId: st.id.str, levels: st.hints.arr) }
        } else {
            HStack {
                Text("Krok \(s.si.int + 1) z \(steps.count) · \(st.minutes.int) min\(s.n.int > 1 ? " · punkt \(s.ii.int + 1) z \(s.n.int)" : "")").font(.footnote).foregroundStyle(Theme.muted)
                if st.done.isOn { Chip(text: "zrobione", color: Theme.ok) }
            }
            Text(st["text"].str).font(.title3.weight(.semibold)).accessibilityAddTraits(.isHeader)
            RichText(s["text"].str.isEmpty ? restHint(st) : s["text"].str, font: readingFont, gloss: s.gloss.arr).lineSpacing(5).accessibilityIdentifier("segment")
            if st.type.str == "rozgrzewka", s.ii.int == 0 { WarmupBox(day: dayId, step: st.id.str) }
            if s.ii.int == 0, !st.link.str.isEmpty, !s["text"].str.contains(st.link.str) { ExternalLink(title: st.link.str.replacingOccurrences(of: "https://", with: ""), url: st.link.str) }
            if !s.cmd.isNull { CommandBox(box: s.cmd) }
            if s.last.isOn { HintPanel(stepId: st.id.str, levels: st.hints.arr) }
            if s.last.isOn, st.done.isOn { Button("Cofnij odhaczenie kroku") { Task { _ = await setStep(st, false) } }.font(.callout).foregroundStyle(Theme.muted).frame(minHeight: 44) }
        }
    }

    private var readingFont: Font { .system(size: reading) }
    @ScaledMetric(relativeTo: .body) private var unit: CGFloat = 1
    /// Rozmiar z ustawień (16–22) razy systemowy rozmiar tekstu.
    private var reading: CGFloat { CGFloat(max(16, model.settings.font_size.int) + 1) * unit }

    private func restHint(_ st: JSON) -> String {
        if !st.hint.str.isEmpty { return st.hint.str }
        return switch st.type.str {
        case "przerwa": "Wstań, napij się wody, odejdź od ekranu."
        case "dziennik": "Krótki wpis: co zrobiłeś, czego się nauczyłeś, co dalej."
        default: "Zrób ten krok i przejdź dalej."
        }
    }

    @ViewBuilder private var segmentActions: some View {
        if pos == 0 {
            let saved = data.day.lesson_pos.pos.int
            if allDone {
                Button("Zobacz podsumowanie") { go(segs.count + 1) }.buttonStyle(.primary)
                Button("Przejrzyj od początku") { go(1) }.buttonStyle(.secondary)
            } else if saved >= 1, saved <= segs.count {
                Button("Kontynuuj od \(saved) / \(segs.count)") { go(saved) }.buttonStyle(.primary).accessibilityIdentifier("next")
                Button("Zacznij od początku") { go(1) }.buttonStyle(.secondary)
            } else { Button("Zacznij lekcję") { go(1) }.buttonStyle(.primary).accessibilityIdentifier("next") }
        } else if atEnd { endActions } else if let card {
            QuestionActions(state: card, ctx: "lekcja", skip: { go(pos + 1) }, onDone: { q, g, _ in if g != "skip" { tasksDone[q.id.str] = card.text.isEmpty ? q.answer.str : card.text } }, onNext: { go(pos + 1) })
        } else {
            let st = steps[seg.si.int], finishing = seg.last.isOn && !st.done.isOn
            HStack(spacing: 10) {
                Button { go(pos - 1) } label: { Image(systemName: "chevron.left").frame(width: 28) }.buttonStyle(.secondary).frame(width: 64).accessibilityLabel("Wstecz")
                Button(finishing ? "✓ Zrobione, dalej" : pos == segs.count ? "Podsumowanie" : "Dalej") { forward() }.buttonStyle(.primary).disabled(busy).accessibilityIdentifier("next")
            }
        }
    }

    // MARK: lista kroków (laby)

    private var currentStep: Int {
        if let t = model.timer, t.isSession, t.dayId == dayId, let i = steps.firstIndex(where: { $0.id == t.raw.step.id }) { return i }
        return steps.firstIndex { !$0.done.isOn } ?? -1
    }

    @ViewBuilder private var listView: some View {
        Text(title).font(.title.bold()).accessibilityAddTraits(.isHeader)
        LegalNote(data: data)
        let goals = data.lesson.goals.arr.isEmpty ? [data.lesson.goal.str].filter { !$0.isEmpty } : data.lesson.goals.strings
        if !goals.isEmpty { Bullets(items: goals).foregroundStyle(Theme.muted) }
        ForEach(Array(steps.enumerated()), id: \.offset) { i, st in stepCard(i, st) }
        if allDone { endView } else if !data.lesson.remember.arr.isEmpty {
            DisclosureGroup("Zapamiętaj") { Bullets(items: data.lesson.remember.strings).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8) }.tint(Theme.muted)
        }
    }

    private func isOpen(_ i: Int, _ st: JSON) -> Bool { openSteps.contains(st.id.str) || (i == currentStep && !closedSteps.contains(st.id.str)) }

    private func stepCard(_ i: Int, _ st: JSON) -> some View {
        let open = isOpen(i, st), id = st.id.str
        return Card {
            HStack(alignment: .top, spacing: 4) {
                Button { Task { _ = await setStep(st, !st.done.isOn) } } label: {
                    Image(systemName: st.done.isOn ? "checkmark.circle.fill" : "circle").font(.title2).foregroundStyle(st.done.isOn ? Theme.ok : Theme.muted).frame(width: 44, height: 44).contentShape(.rect)
                }
                .buttonStyle(.plain).disabled(busy).accessibilityLabel("Zrobione: \(st["text"].str)").accessibilityAddTraits(st.done.isOn ? .isSelected : []).accessibilityIdentifier("step-\(i)")
                Button {
                    withAnimation(.snappy) {
                        if open { openSteps.remove(id); closedSteps.insert(id) } else { openSteps.insert(id); closedSteps.remove(id) }
                    }
                } label: {
                    HStack(alignment: .firstTextBaseline) {
                        Text(st["text"].str).font(.headline).multilineTextAlignment(.leading)
                        Spacer(minLength: 8)
                        Text("\(st.minutes.int) min").font(.footnote).foregroundStyle(Theme.muted)
                        Image(systemName: open ? "chevron.up" : "chevron.down").font(.footnote).foregroundStyle(Theme.muted).accessibilityHidden(true)
                    }
                    .frame(minHeight: 44).contentShape(.rect)
                }
                .buttonStyle(.plain).accessibilityValue(open ? "rozwinięte" : "zwinięte")
            }
            if open { stepBody(i, st) }
        }
    }

    @ViewBuilder private func stepBody(_ i: Int, _ st: JSON) -> some View {
        let own = segs.filter { $0.si.int == i }
        let items = own.filter { $0.q.isNull && !$0["text"].str.isEmpty }
        if st.type.str == "rozgrzewka", !st.done.isOn { WarmupBox(day: dayId, step: st.id.str) }
        if items.isEmpty { RichText(restHint(st), font: readingFont) }
        ForEach(Array(items.enumerated()), id: \.offset) { k, s in
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("\(k + 1).").font(.callout.monospacedDigit()).foregroundStyle(Theme.muted)
                RichText(s["text"].str, font: readingFont, gloss: s.gloss.arr).lineSpacing(4)
            }
            if !s.cmd.isNull { CommandBox(box: s.cmd) }
        }
        if !st.link.str.isEmpty { ExternalLink(title: st.link.str.replacingOccurrences(of: "https://", with: ""), url: st.link.str) }
        ForEach(Array(own.filter { $0.q.kind.str == "task" }.enumerated()), id: \.element.q.id.str) { _, s in
            if let given = tasksDone[s.q.id.str] {
                Text("✓ \(RichTextPlain.text(s.q["text"].str)) → \(Text(given).font(.body.monospaced()))").font(.callout).foregroundStyle(Theme.muted)
            } else { InlineTask(q: s.q) { tasksDone[s.q.id.str] = $0 } }
        }
        HintPanel(stepId: st.id.str, levels: st.hints.arr)
    }

    @ViewBuilder private var listActions: some View {
        if allDone { endActions } else if currentStep >= 0 {
            let st = steps[currentStep]
            Button("✓ Zrobione: \(st["text"].str)") { Task { _ = await setStep(st, true) } }.buttonStyle(.primary).lineLimit(2).disabled(busy).accessibilityIdentifier("next")
        }
    }

    // MARK: koniec

    @ViewBuilder private var endView: some View {
        let left = steps.filter { !$0.done.isOn }
        Text(allDone ? "Lekcja ukończona" : "Koniec materiału").font(.largeTitle.bold()).accessibilityIdentifier("session-end")
        if !allDone {
            Text("Nieodhaczone kroki: \(left.count). Odhacz je, kiedy je zrobisz.").foregroundStyle(Theme.muted)
            ForEach(Array(left.enumerated()), id: \.offset) { _, st in
                Button(st["text"].str) { if let k = segs.firstIndex(where: { steps[$0.si.int].id == st.id && $0.last.isOn }) { go(k + 1) } }.frame(minHeight: 44)
            }
        }
        if allDone, let rewards { RewardsBox(rewards: rewards, label: "w tej lekcji") }
        callout("Zapamiętaj", data.lesson.remember)
        if allDone { // omówienie i obrona dopiero po zrobieniu labu
            callout("Omówienie: co tu się wydarzyło", data.lesson.debrief)
            callout("Obrona: jak się przed tym chronić", data.lesson.defense)
        }
    }

    @ViewBuilder private func callout(_ title: String, _ items: JSON) -> some View {
        if !items.arr.isEmpty { Card { Text(title).font(.headline); Bullets(items: items.strings) } }
    }

    @ViewBuilder private var endActions: some View {
        let n = data.questions.arr.count, weekly = data.day.type.str == "notatki"
        if weekly { Button("Powtórka tygodnia") { model.replace(with: .week(data.week.id.str)) }.buttonStyle(.primary) }
        if n > 0 {
            if weekly { Button("Utrwal tę lekcję (\(n))") { model.replace(with: .consolidate(day: dayId)) }.buttonStyle(.secondary) } else {
                Button("Utrwal: \(Words.questions(n))") { model.replace(with: .consolidate(day: dayId)) }.buttonStyle(.primary).accessibilityIdentifier("consolidate")
            }
        }
        if n > 0 || weekly { Button("Później") { model.close() }.buttonStyle(.secondary) } else { Button("Gotowe") { model.close() }.buttonStyle(.primary) }
    }
}

/// Zwykły tekst z Markdown (do złożonych linijek).
enum RichTextPlain { static func text(_ s: String) -> AttributedString { RichText.make(s, font: .callout) } }

// MARK: - części lekcji

private struct LessonStart: View {
    let data: JSON
    let go: (Int) -> Void

    var body: some View {
        let l = data.lesson, steps = data.day.steps.arr
        Text("\(data.type_meta.icon.str) \(data.type_meta.label.str.lowercased()) · ~\(data.day.minutes.int) min · \(steps.count) \(Words.plural(steps.count, "krok", "kroki", "kroków"))").font(.footnote).foregroundStyle(Theme.muted)
        Text(l.title.str.isEmpty ? data.day.title.str : l.title.str).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
        LegalNote(data: data)
        let goals = l.goals.arr.isEmpty ? [l.goal.str].filter { !$0.isEmpty } : l.goals.strings
        if !goals.isEmpty { SectionTitle("Po tej lekcji będziesz umieć"); Bullets(items: goals) }
        if !l.concepts.arr.isEmpty {
            DisclosureGroup("Kluczowe pojęcia (\(l.concepts.arr.count))") {
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(l.concepts.strings.enumerated()), id: \.offset) { _, c in
                        let (t, d) = Words.concept(c)
                        VStack(alignment: .leading, spacing: 2) { RichText(t, font: .body.bold()); if !d.isEmpty { RichText(d).foregroundStyle(Theme.muted) } }
                    }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8)
            }.tint(Theme.muted)
        }
        SectionTitle("Plan lekcji")
        VStack(spacing: 0) {
            ForEach(Array(steps.enumerated()), id: \.offset) { i, st in
                Button { if let k = data.segs.arr.firstIndex(where: { $0.si.int == i }) { go(k + 1) } } label: {
                    HStack {
                        Image(systemName: st.done.isOn ? "checkmark.circle.fill" : "circle").foregroundStyle(st.done.isOn ? Theme.ok : Theme.muted).accessibilityLabel(st.done.isOn ? "zrobione" : "do zrobienia")
                        Text(st["text"].str).multilineTextAlignment(.leading)
                        Spacer(minLength: 8)
                        Text("\(st.minutes.int) min").font(.footnote).foregroundStyle(Theme.muted)
                    }.frame(minHeight: 48).contentShape(.rect)
                }.buttonStyle(.plain)
            }
        }
    }
}

/// Stała informacja o legalności: laby i maszyny od tygodnia 1.
private struct LegalNote: View {
    let data: JSON
    var body: some View {
        if ["lab", "maszyna"].contains(data.day.type.str), data.week.num.int >= 1 {
            Text("⚖️ Ćwiczysz tylko na celach, na które masz zgodę: platformy (Bandit, TryHackMe, HTB), CTF-y i własne maszyny. Wejście do cudzego systemu bez zgody to przestępstwo (art. 267 kk).")
                .font(.footnote).foregroundStyle(Theme.muted)
        }
    }
}

private struct WarmupBox: View {
    let day: String
    let step: String
    @Environment(AppModel.self) private var model

    var body: some View {
        let n = min(10, model.summary.reviews.due.int + model.summary.reviews.new.int)
        if n > 0 {
            Card {
                Text("🔁 Rozgrzewka z powtórek · \(Words.questions(n)) · ~\(max(1, Int((Double(n) / 3).rounded()))) min").font(.callout.weight(.semibold))
                Button("Zacznij rozgrzewkę") { model.open(.warmup(day: day, step: step)) }.buttonStyle(.secondary)
            }
        } else { Text("🔁 Brak powtórek na dziś. Zrób rozgrzewkę z punktów poniżej.").font(.callout).foregroundStyle(Theme.muted) }
    }
}

/// Podpowiedzi stopniowane: każde dotknięcie odsłania jeden poziom; odsłonięte zostają zapamiętane.
private struct HintPanel: View {
    let stepId: String
    let levels: [JSON]
    @AppStorage private var shown: Int

    init(stepId: String, levels: [JSON]) {
        self.stepId = stepId
        self.levels = levels
        _shown = AppStorage(wrappedValue: 0, "hints-\(stepId)")
    }

    private func label(_ l: JSON) -> String { l.level.str.prefix(1).uppercased() + l.level.str.dropFirst() }

    var body: some View {
        if !levels.isEmpty {
            Card {
                Text("💡 Podpowiedzi \(min(shown, levels.count))/\(levels.count) · najpierw spróbuj sam").font(.footnote).foregroundStyle(Theme.muted)
                ForEach(Array(levels.prefix(shown).enumerated()), id: \.offset) { _, l in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(label(l)).font(.caption.bold()).foregroundStyle(l.level.str == "rozwiązanie" ? Theme.warn : Theme.muted)
                        RichText(l["text"].str)
                    }
                }
                if shown < levels.count {
                    Button("\(shown == 0 ? "Pokaż podpowiedź" : "Następna"): \(levels[shown].level.str)") { withAnimation(.snappy) { shown += 1 } }.buttonStyle(.secondary)
                }
            }
        }
    }
}

/// Zadanie z labu na liście kroków.
private struct InlineTask: View {
    let done: (String) -> Void
    @State private var card: CardState

    init(q: JSON, done: @escaping (String) -> Void) { self.done = done; _card = State(initialValue: CardState(q)) }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            QuestionBody(state: card, ctx: "lekcja", eyebrow: "wpisz, co znalazłeś", onDone: { _, _, _ in })
            QuestionActions(state: card, ctx: "lekcja", onDone: { _, _, _ in }, onNext: { done(card.ok == true ? card.text : card.q.answer.str) })
        }
        .padding(12)
        .background(Theme.panel2, in: .rect(cornerRadius: 14))
    }
}

/// Pasek timera nad przyciskami: bieżący krok, ile zostało, pauza, następny.
struct TimerStrip: View {
    let dayId: String
    @Environment(AppModel.self) private var model

    var body: some View {
        if let t = model.timer {
            HStack(spacing: 4) {
                TimelineView(.periodic(from: .now, by: 1)) { _ in
                    Text("\(Text(Words.clock(t.shown(AppClock.now))).font(.body.monospacedDigit().bold())) · \(t.label)").font(.footnote).lineLimit(1).foregroundStyle(t.running ? Theme.text : Theme.muted)
                }
                Spacer()
                Button { Task { await model.togglePause() } } label: { Image(systemName: t.running ? "pause.fill" : "play.fill").frame(width: 44, height: 44).contentShape(.rect) }.accessibilityLabel(t.running ? "Pauza" : "Wznów")
                if t.isSession, t.dayId == dayId { Button { Task { await model.nextStep() } } label: { Image(systemName: "forward.end.fill").frame(width: 44, height: 44).contentShape(.rect) }.accessibilityLabel("Odhacz krok i przejdź dalej") }
                Button { Task { await model.stopTimer() } } label: { Image(systemName: "stop.fill").frame(width: 44, height: 44).contentShape(.rect) }.accessibilityLabel("Zatrzymaj timer")
            }
            .foregroundStyle(Theme.text)
        }
    }
}

/// Szybki ruch palcem w bok. Ustępuje przewijaniu bloków kodu w poziomie.
struct HorizontalSwipe: UIGestureRecognizerRepresentable {
    let enabled: Bool
    let action: (Bool) -> Void

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
            guard let s = other.view as? UIScrollView else { return true }
            return s.contentSize.width <= s.bounds.width + 1
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator { Coordinator() }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let g = UIPanGestureRecognizer()
        g.delegate = context.coordinator
        g.cancelsTouchesInView = false
        g.isEnabled = enabled
        return g
    }

    func updateUIGestureRecognizer(_ g: UIPanGestureRecognizer, context: Context) { g.isEnabled = enabled }

    func handleUIGestureRecognizerAction(_ g: UIPanGestureRecognizer, context: Context) {
        guard g.state == .ended else { return }
        let t = g.translation(in: g.view), v = g.velocity(in: g.view)
        guard abs(t.x) > 60, abs(t.x) > abs(t.y) * 2, abs(v.x) > 200, t.x * v.x > 0 else { return }
        action(t.x < 0)
    }
}
