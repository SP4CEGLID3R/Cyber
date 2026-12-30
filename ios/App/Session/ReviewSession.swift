import CQCore
import SwiftUI

/// Powtórki, rozgrzewka przed lekcją i ćwiczenie tematu: jedna karta na ekran, ocena 1–4.
struct ReviewSession: View {
    enum Mode: Equatable {
        case reviews(limit: Int, week: String)
        case warmup(day: String, step: String)
        case practice(day: String, week: String, title: String)
    }

    let mode: Mode
    @Environment(AppModel.self) private var model
    @State private var round: [JSON]?
    @State private var index = 0
    @State private var card: CardState?
    @State private var again: Set<String> = []
    @State private var tally = [1: 0, 2: 0, 3: 0, 4: 0]
    @State private var firstCount = 0
    @State private var rest: JSON = .null
    @State private var cardsTotal = 0
    @State private var rewards: Rewards?
    @State private var error = ""
    @State private var tap = 0

    private var small: String {
        switch mode { case .practice: "Ćwiczenie tematu"; case .warmup: "Rozgrzewka"; case .reviews: "Powtórki" }
    }
    private var title: String {
        switch mode {
        case .practice(_, _, let t): t.isEmpty ? "Jeszcze raz, z pamięci" : t
        case .warmup: "Powtórki przed lekcją"
        case .reviews: "Powtórki rozłożone w czasie"
        }
    }
    private var isPractice: Bool { if case .practice = mode { return true }; return false }
    private var weekQuery: String { if case .reviews(_, let w) = mode, !w.isEmpty { return "&week=\(Words.enc(w))" }; return "" }

    var body: some View {
        let n = round?.count ?? 0
        SessionFrame(small: small, title: title, counter: index < n ? "\(index + 1) / \(n)" : "", progress: n > 0 ? Double(index) / Double(n) : 0, scrollKey: index, onClose: { model.close() }) {
            if !error.isEmpty { ErrorLine(text: error) } else if round == nil { ProgressView().frame(maxWidth: .infinity) } else if let card {
                ReviewCardBody(state: card, eyebrow: isPractice ? "" : "T\(card.q.week_num.int) \(card.q.weekday_label.str): \(card.q.lesson_title.str)", showNew: true)
            } else if firstCount == 0 { empty } else { end }
        } actions: {
            if let card { ReviewActions(state: card) { try await rate(card.q, $0) } } else if round != nil || !error.isEmpty { endActions }
        }
        .sensoryFeedback(.selection, trigger: tap) { _, _ in model.hapticsOn }
        .environment(\.accent, card.map { Theme.tone($0.q.stage_color.str) } ?? model.accent)
        .task { await load() }
    }

    private func load() async {
        let url: String
        switch mode {
        case .reviews(let limit, _): url = "/api/reviews?limit=\(limit)\(weekQuery)"
        case .warmup: url = "/api/reviews?limit=10"
        case .practice(let day, let week, _): url = "/api/practice?limit=15" + (day.isEmpty ? "&week=\(Words.enc(week))" : "&day=\(Words.enc(day))")
        }
        do {
            let d = try await model.get(url)
            round = d.items.arr
            cardsTotal = d.cards.int
            firstCount = d.items.arr.count
            index = 0; again = []; rewards = nil
            tally = [1: 0, 2: 0, 3: 0, 4: 0]
            show()
        } catch { self.error = "Nie udało się wczytać powtórek: \(error.localizedDescription)" }
    }

    private func show() {
        guard let round, index < round.count else {
            card = nil
            if firstCount > 0 {
                rewards = model.takeRewards()
                Task { rest = (try? await model.get("/api/reviews?limit=1\(weekQuery)")) ?? .null }
            }
            return
        }
        card = CardState(round[index])
    }

    private func rate(_ q: JSON, _ n: Int) async throws {
        let ctx = switch mode { case .practice: "cwiczenie"; case .warmup: "rozgrzewka"; case .reviews: "powtorki" }
        let r = try await model.post("/api/reviews/\(Words.enc(q.id.str))", ["rating": .int(n), "day_id": q.day_id, "ctx": .string(ctx)])
        tap += 1
        tally[n, default: 0] += 1
        if n == 1, again.insert(q.id.str).inserted {
            var copy = q
            copy.is_new = false
            copy.preview = r.preview
            round?.append(copy)
        }
        index += 1
        show()
    }

    // MARK: koniec

    @ViewBuilder private var end: some View {
        Text(isPractice ? "Ćwiczenie zrobione" : small == "Rozgrzewka" ? "Rozgrzewka zrobiona" : "Runda powtórek zrobiona").font(.largeTitle.bold()).accessibilityIdentifier("session-end")
        if let rewards { RewardsBox(rewards: rewards, label: isPractice ? "w tym ćwiczeniu" : small == "Rozgrzewka" ? "w rozgrzewce" : "w tych powtórkach") }
        Text(Words.questions(firstCount)).bold()
        Text("Nie pamiętam \(tally[1] ?? 0) · Trudne \(tally[2] ?? 0) · Dobrze \(tally[3] ?? 0) · Łatwo \(tally[4] ?? 0)").foregroundStyle(Theme.muted)
        switch mode {
        case .practice: Text("Oceny trafiły do powtórek, więc terminy tych pytań się przesuną.").foregroundStyle(Theme.muted)
        case .warmup: if rest.total.int > 0 { Text("Zostało jeszcze \(rest.total.int) na dziś. Zrobisz je po lekcji.").foregroundStyle(Theme.muted) }
        case .reviews:
            if rest.total.int > 0 { Text("Zostało na dziś: \(rest.total.int). Możesz zrobić je teraz albo później, nic nie przepada.").foregroundStyle(Theme.muted) } else if !rest.isNull {
                Text("Na dziś wszystko powtórzone ✓\(rest.forecast[1].count.int > 0 ? " Jutro: \(rest.forecast[1].count.int)." : "")").foregroundStyle(Theme.muted)
            }
        }
    }

    @ViewBuilder private var empty: some View {
        Text(isPractice ? "Nie ma tu jeszcze czego ćwiczyć" : "Na teraz nie ma powtórek").font(.title.bold())
        Text(isPractice ? "Ten temat nie ma pytań, na które już odpowiadałeś. Zrób lekcję i jej utrwalenie."
            : cardsTotal > 0 ? "Wszystko powtórzone. Pytania wrócą wtedy, gdy zaczniesz je zapominać."
            : "Ukończ lekcję i jej utrwalenie. Każda odpowiedź trafia tutaj.").foregroundStyle(Theme.muted)
        if small == "Rozgrzewka" { Text("Na rozgrzewkę przeczytaj „Zapamiętaj” z poprzedniej lekcji i powiedz każdy punkt własnymi słowami.").foregroundStyle(Theme.muted) }
    }

    @ViewBuilder private var endActions: some View {
        switch mode {
        case .practice:
            Button("Gotowe") { model.close() }.buttonStyle(.primary)
            if firstCount > 0 { Button("Ćwicz jeszcze raz") { Task { await load() } }.buttonStyle(.secondary) }
        case .warmup(_, let step):
            Button(firstCount > 0 ? "✓ Wróć do lekcji" : "Wróć do lekcji") {
                Task {
                    if firstCount > 0, !step.isEmpty { _ = try? await model.post("/api/steps/\(Words.enc(step))", ["done": true]) }
                    model.close()
                }
            }.buttonStyle(.primary)
        case .reviews:
            if firstCount > 0, rest.total.int > 0 {
                Button("Kolejne \(min(rest.total.int, 15))") { Task { await load() } }.buttonStyle(.primary)
                Button("Na dziś wystarczy") { model.close() }.buttonStyle(.secondary)
            } else { Button("Gotowe") { model.close() }.buttonStyle(.primary).accessibilityIdentifier("finish") }
        }
    }
}
