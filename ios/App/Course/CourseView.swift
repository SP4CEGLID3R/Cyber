import CQCore
import SwiftUI

struct CourseView: View {
    enum Part: String, CaseIterable { case lessons = "Lekcje", map = "Mapa", market = "Meta" }
    @State private var part = Part.lessons

    var body: some View {
        NavigationStack {
            Load(url: "/api/course") { c in
                Page(title: "Kurs") {
                    CourseSummary(course: c)
                    Picker("Widok kursu", selection: $part) { ForEach(Part.allCases, id: \.self) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented)
                    switch part {
                    case .lessons: CourseStages(course: c)
                    case .map: SkillMap(course: c)
                    case .market: MarketView(m: c.market)
                    }
                }
            }
            .background(Theme.bg)
            .navigationTitle("Kurs")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    NavigationLink { PlanEditor() } label: { Label("Edytuj plan", systemImage: "pencil") }.accessibilityIdentifier("edit-plan")
                }
            }
        }
    }
}

private struct CourseSummary: View {
    let course: JSON
    var body: some View {
        let p = course.pace, weeks = course.stages.arr.flatMap(\.weeks.arr)
        let cur = weeks.firstIndex { $0.current.isOn }
        VStack(alignment: .leading, spacing: 8) {
            Text("\(Text("\(Int((p.pct.dbl * 100).rounded()))% kursu").bold())\(cur.map { " · tydzień \($0 + 1) z \(weeks.count)" } ?? "")")
            Bar(value: p.pct.dbl, label: "Postęp kursu")
            Text("\(p.measured.isOn ? "W tym tempie" : "Według rytmu planu") koniec ok. \(Words.month(p.eta.str))").font(.footnote).foregroundStyle(Theme.muted)
        }
    }
}

/// Najpierw bieżący tydzień w całości, pod nim etapy jako osobne ekrany.
private struct CourseStages: View {
    let course: JSON

    var body: some View {
        let stage = course.stages.arr.first { $0.current.isOn }
        if let stage, let week = stage.weeks.arr.first(where: { $0.current.isOn }) {
            Card {
                Text("Teraz · tydzień \(week.num.int)").font(.footnote).foregroundStyle(Theme.muted)
                Text(week.title.str).font(.title3.bold()).accessibilityAddTraits(.isHeader)
                WeekDays(week: week)
            }
            .environment(\.accent, Theme.tone(stage.color.str))
        }
        SectionTitle("Etapy")
        ForEach(Array(course.stages.arr.enumerated()), id: \.offset) { _, s in
            NavigationLink { StageScreen(id: s.id.str) } label: { StageRow(stage: s) }.buttonStyle(.plain)
        }
    }
}

private struct StageRow: View {
    let stage: JSON
    var body: some View {
        Card {
            HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Etap \(stage.num.int)\(stage.current.isOn ? " · teraz" : "")").font(.footnote.weight(.semibold)).foregroundStyle(Theme.tone(stage.color.str))
                    Text(stage.title.str).font(.headline).multilineTextAlignment(.leading)
                }
                Spacer()
                Text("\(stage.done.int)/\(stage.total.int)").font(.footnote.monospacedDigit()).foregroundStyle(Theme.muted).accessibilityLabel("\(stage.done.int) z \(stage.total.int) dni")
                Image(systemName: "chevron.right").font(.footnote).foregroundStyle(Theme.muted).accessibilityHidden(true)
            }
            Bar(value: stage.pct.dbl).environment(\.accent, Theme.tone(stage.color.str))
        }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}

struct StageScreen: View {
    let id: String
    @State private var open: Set<String>?

    var body: some View {
        Load(url: "/api/course") { c in
            let s = c.stages.arr.first { $0.id.str == id } ?? .null
            let areas = Dictionary(c.areas.arr.map { ($0.id.str, "\($0.icon.str) \($0.label.str)") }, uniquingKeysWith: { a, _ in a })
            let shown = open ?? Set(s.weeks.arr.filter { $0.current.isOn }.map(\.id.str))
            Page(title: "Etap \(s.num.int)") {
                Text(s.title.str).font(.title2.bold())
                ForEach(Array(s.weeks.arr.enumerated()), id: \.offset) { _, w in
                    if let cert = c.certs.arr.first(where: { $0.week.int == w.num.int }) { milestone(cert) }
                    Card {
                        DisclosureGroup(isExpanded: Binding(get: { shown.contains(w.id.str) }, set: { on in
                            var n = shown
                            if on { n.insert(w.id.str) } else { n.remove(w.id.str) }
                            open = n
                        })) {
                            VStack(alignment: .leading, spacing: 12) {
                                if !w.can_do.str.isEmpty { Text("Po tygodniu umiesz: \(w.can_do.str)").font(.callout).foregroundStyle(Theme.muted) }
                                if !w.areas.arr.isEmpty { Text(w.areas.strings.map { areas[$0] ?? $0 }.joined(separator: " · ")).font(.footnote).foregroundStyle(Theme.muted) }
                                WeekDays(week: w)
                            }
                            .padding(.top, 10)
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("Tydzień \(w.num.int)\(w.current.isOn ? " · teraz" : "") · \(w.done.int)/\(w.total.int)").font(.footnote.monospacedDigit()).foregroundStyle(Theme.muted)
                                Text(w.title.str).font(.headline).foregroundStyle(Theme.text).multilineTextAlignment(.leading)
                                Bar(value: w.pct.dbl)
                            }
                            .frame(minHeight: 44)
                        }
                    }
                }
            }
            .environment(\.accent, Theme.tone(s.color.str))
        }
        .background(Theme.bg)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func milestone(_ c: JSON) -> some View {
        Banner(icon: "🎓", title: "Kamień milowy: \(c.name.str)", text: "— w tym tempie ok. \(Words.month(c.reach.str))\(c.exam_date.str.isEmpty ? "" : " · egzamin \(Words.date(c.exam_date.str, year: true))"). \(c.why.str)")
    }
}

/// Dni tygodnia: lekcja, a pod nią utrwalenie.
struct WeekDays: View {
    let week: JSON
    @Environment(AppModel.self) private var model
    @State private var prompt = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(week.days.arr.enumerated()), id: \.offset) { i, d in
                if i > 0 { Divider() }
                lesson(d)
                if d.utr.total.int > 0 { consolidate(d) }
                if d.type.str == "notatki" {
                    Button { model.open(.week(week.id.str)) } label: { sub("🔀", "Powtórka tygodnia", "przemieszane") }.buttonStyle(.plain)
                    Button { prompt = true } label: { sub("💬", "Prompt do AI", "z notatek") }.buttonStyle(.plain)
                }
            }
        }
        .sheet(isPresented: $prompt) { PromptSheet() }
    }

    private func lesson(_ d: JSON) -> some View {
        let (icon, state, color) = switch d.status.str {
        case "done": ("checkmark.circle.fill", "ukończona", Theme.ok)
        case "doing": ("circle.lefthalf.filled", "w toku", Theme.warn)
        default: ("circle", "nowa", Theme.muted)
        }
        let today = d.id.str == model.summary.today_id.str
        let type = model.meta.day_types[d.type.str]
        return Button { model.open(.lesson(day: d.id.str)) } label: {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Image(systemName: icon).foregroundStyle(color).accessibilityLabel(state)
                VStack(alignment: .leading, spacing: 3) {
                    Text(d.title.str).fontWeight(today ? .bold : .regular).multilineTextAlignment(.leading)
                    Text([today ? "teraz" : "", model.meta.weekday_labels[d.weekday.str].str, "\(d.minutes.int) min", "\(type.icon.str) \(type.label.str.lowercased())", d.status.str == "doing" ? "\(d.steps_done.int)/\(d.steps_total.int) kroków" : ""]
                        .filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }.joined(separator: " · ")).font(.footnote).foregroundStyle(Theme.muted)
                }
                Spacer(minLength: 0)
            }
            .padding(.vertical, 10).frame(minHeight: 48).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("day-\(d.id.str)")
    }

    @ViewBuilder private func consolidate(_ d: JSON) -> some View {
        let u = d.utr
        let n = u.total.int
        switch u.status.str {
        case "later": sub("○", "Utrwalenie", "po lekcji").opacity(0.7)
        case "partial": Button { model.open(.consolidate(day: d.id.str)) } label: { sub("◐", "Utrwalenie", "\(u.answered.int)/\(n)") }.buttonStyle(.plain).accessibilityIdentifier("consolidate-\(d.id.str)")
        case "done": Button { model.open(.consolidate(day: d.id.str)) } label: { sub("✓", "Utrwalenie", "zrobione") }.buttonStyle(.plain).accessibilityIdentifier("consolidate-\(d.id.str)")
        default: Button { model.open(.consolidate(day: d.id.str)) } label: { sub("❗️", "Utrwalenie", Words.questions(n)) }.buttonStyle(.plain).accessibilityIdentifier("consolidate-\(d.id.str)")
        }
    }

    private func sub(_ icon: String, _ title: String, _ note: String) -> some View {
        HStack(spacing: 10) {
            Text(icon).accessibilityHidden(true)
            Text(title)
            Spacer(minLength: 4)
            Text(note).font(.footnote).foregroundStyle(Theme.muted)
        }
        .font(.callout).padding(.leading, 32).frame(minHeight: 44).contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}

private struct SkillMap: View {
    let course: JSON
    var body: some View {
        Load(url: "/api/mastery") { m in
            let by = Dictionary(m.areas.arr.map { ($0.id.str, $0) }, uniquingKeysWith: { a, _ in a })
            VStack(alignment: .leading, spacing: 14) {
                Text("Opanowanie to pytania, które ostatnio oceniłeś na „Dobrze” albo „Łatwo”. Niski pasek pokazuje lukę.").font(.footnote).foregroundStyle(Theme.muted)
                ForEach(Array(course.areas.arr.enumerated()), id: \.offset) { _, a in
                    let x = by[a.id.str] ?? .null
                    Card {
                        HStack { Text(a.icon.str).accessibilityHidden(true); Text(a.label.str).font(.headline); Spacer(); if x.total.int > 0 { Text("\(Int((x.pct.dbl * 100).rounded()))%").font(.headline.monospacedDigit()) } }
                        if a.total.int > 0 {
                            row("Opanowane pytania", x.mastered.int, x.total.int)
                            row("Przerobione dni", a.done.int, a.total.int)
                            Text("Tygodnie \(a.weeks.arr.map(\.asText).joined(separator: ", "))").font(.footnote).foregroundStyle(Theme.muted)
                        } else { Text("Brak tygodni w planie, które skupiają się na tym obszarze.").font(.footnote).foregroundStyle(Theme.muted) }
                    }
                }
            }
        }
    }

    private func row(_ label: String, _ n: Int, _ all: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack { Text(label); Spacer(); Text("\(n)/\(all)").monospacedDigit() }.font(.footnote).foregroundStyle(Theme.muted)
            Bar(value: all > 0 ? Double(n) / Double(all) : 0)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Co na rynku pracy opłaca się umieć i gdzie jest to w planie.
private struct MarketView: View {
    let m: JSON
    var body: some View {
        let old = String(AppClock.day().prefix(7)) >= m.next_check.str
        Card {
            Text("Co robić").font(.headline)
            ForEach(Array(m.plan.strings.enumerated()), id: \.offset) { i, t in
                HStack(alignment: .firstTextBaseline) { Text("\(i + 1).").foregroundStyle(Theme.muted); RichText(t) }
            }
            DisclosureGroup("Dlaczego dwa kierunki naraz?") { RichText(m.why_two.str, font: .callout).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 8) }.tint(Theme.muted)
        }
        ForEach(Array(m.tiers.arr.enumerated()), id: \.offset) { _, t in
            Card {
                Text("\(t.id.str) · \(t.label.str)").font(.headline).accessibilityLabel("Poziom \(t.id.str): \(t.label.str)").accessibilityAddTraits(.isHeader)
                ForEach(Array(t.items.arr.enumerated()), id: \.offset) { _, i in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(i.name.str).bold()
                        Text(i.why.str).font(.callout).foregroundStyle(Theme.muted)
                        Text(i["where"].str).font(.footnote.monospaced()).foregroundStyle(Theme.muted)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
        }
        Card {
            DisclosureGroup("Źródła") {
                VStack(alignment: .leading) { ForEach(Array(m.sources.arr.enumerated()), id: \.offset) { _, s in ExternalLink(title: s.title.str, url: s.url.str) } }.frame(maxWidth: .infinity, alignment: .leading)
            }
            .tint(Theme.muted)
            Text("Sprawdzone: \(Words.month(m.checked.str + "-01")). \(old ? "Pora odświeżyć: rynek mógł się zmienić." : "Następny przegląd: \(Words.month(m.next_check.str + "-01")).")").font(.footnote).foregroundStyle(old ? Theme.warn : Theme.muted)
        }
    }
}
