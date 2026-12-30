import Charts
import CQCore
import SwiftUI

struct ReviewsView: View {
    @State private var week = ""

    var body: some View {
        NavigationStack {
            Load(url: "/api/reviews?limit=1\(week.isEmpty ? "" : "&week=\(Words.enc(week))")") { d in
                Page(title: "Powtórki") {
                    ReviewsHero(data: d, week: week)
                    if d.weeks.arr.count > 1 || !week.isEmpty { picker(d) }
                    SleepCard()
                    Forecast(data: d)
                    NewCards(left: d.new_left.int)
                    how
                }
            }
            .background(Theme.bg)
            .navigationTitle("Powtórki")
        }
    }

    private func picker(_ d: JSON) -> some View {
        Picker("Tylko z tygodnia", selection: $week) {
            Text("Wszystkie tygodnie (przemieszane)").tag("")
            ForEach(Array(d.weeks.arr.enumerated()), id: \.offset) { _, w in Text("Tydzień \(w.num.int): \(w.title.str) (\(w.due.int))").tag(w.id.str) }
        }
        .pickerStyle(.menu).frame(minHeight: 44)
    }

    private var how: some View {
        DisclosureGroup("Jak to działa") {
            Bullets(items: [
                "Po odsłonięciu odpowiedzi oceniasz, jak dobrze pamiętałeś. Przy każdym przycisku widać, kiedy pytanie wróci.",
                "Termin liczy algorytm FSRS: pytanie wraca mniej więcej wtedy, gdy szansa, że je pamiętasz, spada do 90%.",
                "„Nie pamiętam” wraca jeszcze w tej samej sesji. Błędne odpowiedzi z lekcji i utrwalenia trafiają tu same.",
                "Rozgrzewka na początku lekcji to krótka sesja powtórek (do 10 pytań).",
            ]).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8)
        }
        .tint(Theme.muted)
    }
}

private struct ReviewsHero: View {
    let data: JSON
    let week: String
    @Environment(AppModel.self) private var model

    var body: some View {
        let total = data.total.int, n = min(total, 15), minutes = max(1, Int((Double(n) / 3).rounded()))
        Card {
            if total > 0 {
                Text([data.due.int > 0 ? "\(data.due.int) do powtórzenia" : "", data.new.int > 0 ? "\(data.new.int) nowe" : ""].filter { !$0.isEmpty }.joined(separator: " · ")).font(.footnote).foregroundStyle(Theme.muted)
                Text("Powtórki na dziś: \(total)").font(.title2.bold())
                Text(total > 15 ? "Zacznijmy od 15 (~\(minutes) min). Resztę zrobisz później, nic nie przepada." : "~\(minutes) min. Pytania z różnych lekcji są przemieszane, tak lepiej zapamiętujesz.").foregroundStyle(Theme.muted)
                Button("Zacznij powtórki (\(n))") { model.open(.reviews(limit: 15, week: week)) }.buttonStyle(.primary).accessibilityIdentifier("start-reviews")
            } else {
                Text(data.cards.isOn ? "Na dziś wszystko powtórzone ✓" : "Nie masz jeszcze powtórek").font(.title2.bold())
                let tomorrow = data.forecast[1]["count"].int
                Text(data.cards.isOn ? "\(tomorrow > 0 ? "Jutro: \(tomorrow). " : "")Pytania wracają wtedy, gdy zaczynasz je zapominać." : "Ukończ pierwszą lekcję i jej utrwalenie. Każda odpowiedź trafi tutaj.").foregroundStyle(Theme.muted)
            }
        }
    }
}

/// Przed snem i rano: dwa przyciski, ile pamiętasz po śnie, pora podpowiedzi i skąd to wiadomo.
private struct SleepCard: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        Load(url: "/api/sleep") { s in
            Card {
                Text("Przed snem i rano").font(.headline)
                Text("Wieczorem do 5 pytań z dzisiaj, rano te same. Po ~2 minuty.").foregroundStyle(Theme.muted)
                if s.morning["count"].int > 0 { Button("☀️ Rano (\(s.morning["count"].int))") { model.open(.morning) }.buttonStyle(.primary) }
                Button(s.evening.done.isOn ? "🌙 Przed snem ✓" : "🌙 Przed snem") { model.open(.evening) }.buttonStyle(.secondary).accessibilityIdentifier("evening")
                if s.morning["count"].int == 0 {
                    Text(s.morning.total.int > 0 ? "☀️ Rano zrobione: \(s.morning.morning.int) z \(s.morning.total.int)" : "☀️ Rano: pojawi się po wieczornej powtórce").font(.footnote).foregroundStyle(Theme.muted)
                }
                let h = s.history
                if h.nights.int > 0 {
                    Text("Po śnie pamiętasz \(h.morning.int) z \(h.total.int) (\(h.nights.int) \(Words.plural(h.nights.int, "noc", "noce", "nocy"))).").font(.footnote).foregroundStyle(Theme.muted)
                }
                Picker("Podpowiadaj na „Dziś” od", selection: Binding(get: { s.from.int }, set: { v in Task { await model.attempt("PUT", "/api/settings", ["evening_from": .int(v)]) } })) {
                    Text("nie podpowiadaj").tag(0)
                    ForEach(17..<24, id: \.self) { Text("\($0):00").tag($0) }
                }
                .frame(minHeight: 44)
                DisclosureGroup("Dlaczego tak") { why }.tint(Theme.muted)
            }
        }
    }

    private var why: some View {
        Bullets(items: [
            "Sen między dwiema sesjami pomaga. W badaniu osoby, które spały między nauką a powtórką, po 12 godzinach pamiętały ok. 10 z 16 słówek, a bez snu 7,5. [Mazza i in., 2016](https://www.psychologicalscience.org/news/releases/sleep-makes-relearning-faster-and-longer-lasting.html)",
            "Najwięcej daje sen niedługo po nauce, dlatego wieczorem są pytania z dzisiaj. [Payne i in., 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3310860/)",
            "Odpowiedź widzisz od razu. Przy odpytywaniu bez podania odpowiedzi sen nie dawał tej korzyści. [Abel i in., 2019](https://baeuml.app.uni-regensburg.de/paper/papers_open/JEPLMC_sleep.pdf)",
            "Lista spraw na jutro pomaga szybciej zasnąć: w badaniu o ok. 9 minut. [Scullin i in., 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411/)",
            "To dodatek, nie zamiennik. Najwięcej robią zwykłe powtórki i wystarczająca ilość snu, więc nie zarywaj dla tego nocy.",
            "Wieczorne odpowiedzi nie zmieniają terminów powtórek. Liczy się dopiero ocena rano.",
        ]).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8)
    }
}

private struct Forecast: View {
    let data: JSON
    @Environment(\.accent) private var accent

    private var rows: [(String, Int)] {
        let names = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"]
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.locale = Locale(identifier: "en_US_POSIX")
        return data.forecast.arr.enumerated().map { i, x in
            let n = i == 0 ? max(x["count"].int, data.total.int) : x["count"].int
            let wd = f.date(from: x.date.str).map { Calendar(identifier: .gregorian).component(.weekday, from: $0) - 1 } ?? 0
            return (i == 0 ? "dziś" : i == 1 ? "jutro" : names[wd], n)
        }
    }

    var body: some View {
        Card {
            Text("Najbliższe 7 dni").font(.headline)
            Chart(Array(rows.enumerated()), id: \.offset) { _, r in
                BarMark(x: .value("Dzień", r.0), y: .value("Powtórki", r.1), width: .ratio(0.55)).foregroundStyle(accent).cornerRadius(4)
                    .annotation(position: .top) { Text("\(r.1)").font(.caption.monospacedDigit()).foregroundStyle(Theme.muted) }
            }
            .chartYAxis(.hidden)
            .chartXScale(domain: rows.map(\.0))
            .frame(height: 150)
        }
    }
}

private struct NewCards: View {
    let left: Int
    @Environment(AppModel.self) private var model

    var body: some View {
        Card {
            Stepper("Nowe pytania dziennie: \(model.settings.new_cards_per_day.int)", value: Binding(get: { model.settings.new_cards_per_day.int }, set: { v in
                Task { await model.attempt("PUT", "/api/settings", ["new_cards_per_day": .int(v)]) }
            }), in: 0...50)
            Text("Dziś możesz jeszcze dostać \(left) nowych. Pytania z utrwalenia są w powtórkach od razu i nie liczą się do limitu.").font(.footnote).foregroundStyle(Theme.muted)
        }
    }
}
