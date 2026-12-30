import CQCore
import SwiftUI

/// Przed snem i rano. Wieczorem: tylko dzisiejszy materiał, ciemno i cicho, bez pisania, punktów i terminów.
/// Rano: te same pytania, już po śnie, z oceną 1–4.
struct SleepSession: View {
    let night: Bool
    @Environment(AppModel.self) private var model
    @State private var data: JSON = .null
    @State private var round: [JSON]?
    @State private var index = 0
    @State private var card: CardState?
    @State private var again: Set<String> = []
    @State private var firstOk = 0
    @State private var score: JSON = .null
    @State private var rewards: Rewards?
    @State private var todo = ""
    @State private var goodnight = false
    @State private var error = ""

    private func isRecap(_ q: JSON) -> Bool { q.id.str.hasPrefix("zap-") }

    var body: some View {
        let n = round?.count ?? 0
        SessionFrame(small: night ? "Przed snem" : "Rano", title: night ? "Tylko to, co już znasz" : "Te same pytania, już po śnie",
                     counter: index < n ? "\(index + 1) / \(n)" : "", progress: n > 0 ? Double(index) / Double(n) : 0, scrollKey: goodnight ? -1 : index, onClose: { model.close() }) {
            if round == nil { if error.isEmpty { ProgressView().frame(maxWidth: .infinity) } } else if let card {
                ReviewCardBody(state: card, eyebrow: "T\(card.q.week_num.int) \(card.q.weekday_label.str): \(card.q.lesson_title.str)", gentle: night)
            } else if goodnight { goodnightText } else if night, n > 0 || data.done.isOn || data.rated.isOn { nightEnd } else if !night, n > 0 { morningEnd } else { empty }
            ErrorLine(text: error)
        } actions: {
            if let card {
                ReviewActions(state: card, gentle: night, yesNo: night || isRecap(card.q)) { try await rate(card.q, $0) }
            } else if round != nil || !error.isEmpty {
                if night, !goodnight, n > 0 || data.done.isOn || data.rated.isOn {
                    Button("Dobranoc") { Task { await sayGoodnight() } }.buttonStyle(.primary).accessibilityIdentifier("goodnight")
                } else { Button(goodnight ? "Zamknij" : night ? "Wróć do „Dziś”" : "Do planu dnia") { model.close() }.buttonStyle(.secondary).accessibilityIdentifier("finish") }
            }
        }
        .environment(\.accent, night ? Color(hex: "8d97a5") : model.accent)
        .task { await load() }
    }

    private func load() async {
        do {
            data = try await model.get(night ? "/api/sleep/evening" : "/api/sleep/morning")
            todo = data.todo.str
            round = data.items.arr
            show()
        } catch { self.error = "Nie udało się wczytać pytań: \(error.localizedDescription)" }
    }

    private func show() {
        if let round, index < round.count { card = CardState(round[index]); return }
        card = nil
        guard let round, !round.isEmpty else { return }
        if night {
            if !data.done.isOn { Task { _ = try? await model.post("/api/sleep/evening", ["done": true]) } } // odpowiedzi są już zapisane
        } else { rewards = model.takeRewards() }
    }

    private func rate(_ q: JSON, _ n: Int) async throws {
        var copy = q
        if night {
            try await model.post("/api/sleep/evening", ["qid": q.id, "day_id": q.day_id, "ok": .bool(n == 2)])
            if n == 2, !again.contains(q.id.str) { firstOk += 1 }
        } else {
            let r = try await model.post("/api/sleep/morning", ["qid": q.id, "rating": .int(isRecap(q) ? (n == 2 ? 3 : 1) : n)])
            score = r.score
            copy.preview = r.preview
        }
        if n == 1, again.insert(q.id.str).inserted { round?.append(copy) }
        index += 1
        show()
    }

    // MARK: ekrany końcowe

    @ViewBuilder private var nightEnd: some View {
        Text("Na dziś koniec").font(.largeTitle.bold()).accessibilityIdentifier("session-end")
        Text(data.rated.isOn || data.done.isOn ? "Powtórka przed snem zrobiona. Rano wrócą te same pytania, ~2 min."
            : "Pamiętałeś \(firstOk) z \(data.items.arr.count). Rano wrócą te same pytania, ~2 min.")
        Text("Teraz już nic nowego do nauki, żeby nie mieszało się z dzisiejszym.").foregroundStyle(Theme.muted)
        Text("Coś siedzi Ci w głowie na jutro? Zapisz i puść (opcjonalnie)").font(.callout).padding(.top, 8)
        TextField("np. zadzwonić do dentysty", text: $todo, axis: .vertical).lineLimit(3...6)
            .padding(14).background(Theme.panel, in: .rect(cornerRadius: 14)).accessibilityIdentifier("todo")
            .onChange(of: todo) { _, t in if t.count > 1000 { todo = String(t.prefix(1000)) } }
    }

    private func sayGoodnight() async {
        do {
            if todo.trimmingCharacters(in: .whitespacesAndNewlines) != data.todo.str { try await model.post("/api/sleep/evening", ["todo": .string(todo)]) }
            goodnight = true
            error = ""
        } catch { self.error = "Nie zapisało się: \(error.localizedDescription)" }
    }

    @ViewBuilder private var goodnightText: some View {
        Text("Dobranoc").font(.largeTitle.bold())
        Text("\(todo.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "" : "Zapisane, zobaczysz to rano na „Dziś”. ")Możesz odłożyć telefon.")
    }

    @ViewBuilder private var morningEnd: some View {
        let s = score.isNull ? data.score : score
        Text("Po śnie pamiętasz \(s.morning.int) z \(s.total.int)").font(.largeTitle.bold()).accessibilityIdentifier("session-end")
        Text("Wieczorem było \(s.evening.int) z \(s.total.int). \(s.morning.int < s.total.int ? "To, co uciekło, wróci w powtórkach." : "Pytania wrócą dopiero wtedy, gdy zaczniesz je zapominać.")").foregroundStyle(Theme.muted)
        if let rewards { RewardsBox(rewards: rewards, label: "rano") }
        todoCard
    }

    @ViewBuilder private var empty: some View {
        Text(night ? "Na dziś nic" : "Rano nic nie czeka").font(.largeTitle.bold())
        Text(night ? "Nie ma jeszcze czego powtarzać. Ukończ pierwszą lekcję, a wieczorem czekają tu pytania z niej."
            : data.cards.isOn ? "Wszystkie pytania z wczoraj są już zrobione."
            : "Wczoraj nie było powtórki przed snem. Zrób ją dziś wieczorem, a jutro rano zobaczysz tu te same pytania.").foregroundStyle(Theme.muted)
        if !night { todoCard }
    }

    @ViewBuilder private var todoCard: some View {
        if !data.todo.str.isEmpty { Banner(icon: "🌙", title: "Z wieczora, na dziś:", text: data.todo.str) }
    }
}
