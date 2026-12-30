import Charts
import CQCore
import SwiftUI

struct ProgressScreen: View {
    enum Part: String, CaseIterable { case overview = "Przegląd", time = "Czas", badges = "Odznaki", portfolio = "Portfolio" }
    @State private var part = Part.overview

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                Picker("Widok postępu", selection: $part) { ForEach(Part.allCases, id: \.self) { Text($0.rawValue).tag($0) } }
                    .pickerStyle(.segmented).controlSize(.large).padding(.horizontal, 16).padding(.vertical, 8)
                switch part {
                case .overview: Overview()
                case .time: TimeEntries()
                case .badges: Badges()
                case .portfolio: Portfolio()
                }
            }
            .background(Theme.bg)
            .navigationTitle("Postęp")
        }
    }
}

private func percent(_ x: Double) -> String { "\(Int((x * 100).rounded()))%" }
private func hours(_ h: Double) -> String { Words.duration(minutes: Int((h * 60).rounded())) }

struct LevelCard: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let s = model.summary, l = s.level
        Card {
            HStack { Text("Lv \(l.level.int)").bold(); Text(l.title.str); Spacer(); Text("\(s.xp.int) XP").monospacedDigit().foregroundStyle(Theme.muted) }
            Bar(value: l.progress.dbl, label: "XP do poziomu \(l.level.int + 1)")
            Text("\(l.level_xp.int)/\(l.level_span.int) do poziomu \(l.level.int + 1)\(l.next_title.isOn ? ". „\(l.next_title.str)” od poziomu \(l.next_title_level.int)" : "")").font(.footnote).foregroundStyle(Theme.muted)
            if model.settings.show_streak.isNull || model.settings.show_streak.isOn { StreakLine(paused: s.paused.isOn, streak: s.streak) }
        }
    }
}

struct StreakLine: View {
    let paused: Bool
    let streak: JSON
    var body: some View {
        Text(paused ? "❄️ Pauza, seria zamrożona" : "🔥 \(streak.weeks.int) tyg. serii · \(streak.this_week_days.int)/\(streak.min_days.int) dni w tym tygodniu").font(.callout)
    }
}

private struct Overview: View {
    var body: some View {
        Load(url: "/api/mastery") { m in
            Load(url: "/api/course") { c in
                Page(title: "Postęp") {
                    LevelCard()
                    numbers(m, c)
                    Weakest(m: m)
                    NavigationLink { ModulesScreen() } label: { row("Opanowanie według tygodni") }.buttonStyle(.plain)
                    ActivityCard(m: m)
                    StudyTime()
                    Pace(course: c)
                }
            }
        }
    }

    private func row(_ t: String) -> some View {
        Card { HStack { Text(t).font(.headline); Spacer(); Image(systemName: "chevron.right").foregroundStyle(Theme.muted).accessibilityHidden(true) }.frame(minHeight: 28) }.contentShape(.rect)
    }

    private func numbers(_ m: JSON, _ c: JSON) -> some View {
        let t = m.total
        return LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 12, alignment: .top)], spacing: 12) {
            Tile(value: percent(c.pace.pct.dbl), note: "kursu · \(c.pace.done.int)/\(c.pace.total.int) dni")
            Tile(value: "\(t.mastered.int)", note: "z \(t.total.int) pytań opanowanych")
            Tile(value: t.memory.isNull ? "–" : percent(t.memory.dbl), note: "tyle teraz pamiętasz z tego, co widziałeś")
            Tile(value: "\(m.calendar.active_30.int)", note: "aktywnych dni z 30 · \(hours(m.calendar.minutes_30.dbl / 60))")
        }
    }
}

private struct Tile: View {
    let value: String
    let note: String
    var body: some View {
        VStack(alignment: .leading, spacing: 2) { Text(value).font(.title2.bold().monospacedDigit()); Text(note).font(.footnote).foregroundStyle(Theme.muted) }
            .frame(maxWidth: .infinity, alignment: .leading).padding(14).background(Theme.panel, in: .rect(cornerRadius: 16))
            .accessibilityElement(children: .combine)
    }
}

private struct Weakest: View {
    let m: JSON
    @Environment(AppModel.self) private var model
    var body: some View {
        SectionTitle("Najsłabsze tematy")
        if m.weakest.arr.isEmpty {
            Text(m.rated_topics.int > 0 ? "Brak słabych tematów ✓" : "Za mało danych. Zrób utrwalenie albo powtórki, a najsłabsze tematy pojawią się tutaj.").foregroundStyle(Theme.muted)
        }
        ForEach(Array(m.weakest.arr.enumerated()), id: \.offset) { _, t in
            Card {
                Button { model.open(.lesson(day: t.day_id.str)) } label: {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(t.title.str).bold().multilineTextAlignment(.leading)
                        Text("T\(t.week_num.int) · \(t.mastered.int) z \(t.recalled.int) dobrze\(t.lapses.int > 0 ? " · zapomniane \(t.lapses.int)×" : "")").font(.footnote).foregroundStyle(Theme.muted)
                    }
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(.rect)
                }
                .buttonStyle(.plain)
                Bar(value: t.recall_pct.dbl)
                Button("Ćwicz ten temat") { model.open(.practice(day: t.day_id.str, title: t.title.str)) }.buttonStyle(.secondary)
            }
        }
    }
}

private struct ModulesScreen: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        Load(url: "/api/mastery") { m in
            Page(title: "Tygodnie") {
                ForEach(Array(m.stages.arr.enumerated()), id: \.offset) { _, s in
                    let weeks = s.weeks.arr.filter { $0.started.isOn }
                    Text("Etap \(s.num.int) · \(s.title.str)").font(.headline).foregroundStyle(Theme.tone(s.color.str)).accessibilityAddTraits(.isHeader)
                    if weeks.isEmpty { Text("Nie zaczęty").font(.footnote).foregroundStyle(Theme.muted) }
                    ForEach(Array(weeks.enumerated()), id: \.offset) { _, w in
                        Card {
                            Text("T\(w.num.int) · \(w.title.str)").bold()
                            line("Dni", w.days_done.int, w.days_total.int)
                            line("Opanowane pytania", w.mastered.int, w.total.int)
                            if w.recalled.int > 0 { Button("Ćwicz ten tydzień") { model.open(.practice(week: w.id.str, title: w.title.str)) }.buttonStyle(.secondary) }
                        }
                        .environment(\.accent, Theme.tone(s.color.str))
                    }
                }
            }
        }
        .background(Theme.bg)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func line(_ t: String, _ a: Int, _ b: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack { Text(t); Spacer(); Text("\(a)/\(b)").monospacedDigit() }.font(.footnote).foregroundStyle(Theme.muted)
            Bar(value: b > 0 ? Double(a) / Double(b) : 0)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Rok aktywności; przewija się w bok i zaczyna od dzisiaj. Dotknięcie dnia pokazuje szczegóły.
private struct ActivityCard: View {
    let m: JSON
    @Environment(\.accent) private var accent
    @State private var picked: Int?

    var body: some View {
        let days = m.calendar.days.arr, cell: CGFloat = 14, gap: CGFloat = 3
        Card {
            Text("Kalendarz aktywności").font(.headline)
            ScrollView(.horizontal) {
                Canvas { g, _ in
                    for (i, d) in days.enumerated() {
                        let r = CGRect(x: CGFloat(i / 7) * (cell + gap), y: CGFloat(i % 7) * (cell + gap), width: cell, height: cell)
                        let p = Path(roundedRect: r, cornerRadius: 3)
                        g.fill(p, with: .color(Theme.panel2))
                        let l = level(d)
                        if l > 0 { g.fill(p, with: .color(accent.opacity([0, 0.3, 0.5, 0.75, 1][l]))) }
                        if picked == i { g.stroke(p, with: .color(Theme.text), lineWidth: 2) }
                    }
                }
                .frame(width: CGFloat((days.count + 6) / 7) * (cell + gap), height: 7 * (cell + gap))
                .contentShape(.rect)
                .onTapGesture { at in
                    let i = Int(at.x / (cell + gap)) * 7 + min(6, Int(at.y / (cell + gap)))
                    picked = days.indices.contains(i) ? i : nil
                }
            }
            .defaultScrollAnchor(.trailing)
            .scrollIndicators(.hidden)
            .accessibilityElement()
            .accessibilityLabel("Kalendarz aktywności: \(m.calendar.active_30.int) aktywnych dni w ostatnich 30")
            if let picked, days.indices.contains(picked) {
                let d = days[picked]
                Text("\(Words.date(d.date.str)): \(d.minutes.int) min\(d.reviews.int > 0 ? " · powtórki: \(d.reviews.int)" : "")\(d.lessons.int > 0 ? " · lekcje: \(d.lessons.int)" : "")").font(.footnote)
            } else { Text("Ciemniej = mniej, mocniejszy kolor = więcej minut. Dotknij dnia.").font(.footnote).foregroundStyle(Theme.muted) }
            if m.show_streak.isOn { Text("Najlepsza seria: \(m.streak.best.int) tyg. Liczą się tygodnie z min. \(m.streak.min_days.int) dniami nauki.").font(.footnote).foregroundStyle(Theme.muted) }
        }
    }

    private func level(_ d: JSON) -> Int {
        if d.minutes.int == 0, d.actions.int == 0 { return 0 }
        return d.minutes.int < 20 ? 1 : d.minutes.int < 45 ? 2 : d.minutes.int < 90 ? 3 : 4
    }
}

private struct StudyTime: View {
    @Environment(AppModel.self) private var model
    @Environment(\.accent) private var accent
    var body: some View {
        Load(url: "/api/stats") { s in
            let weeks = s.weekly.arr.map { (Stamp.day($0.week_start.str) ?? .distantPast, $0.hours.dbl) }
            Card {
                Text("Czas nauki").font(.headline)
                Text("\(Text(hours(s.total_hours.dbl)).bold()) łącznie · \(Text(hours(s.this_week_hours.dbl)).bold()) w tym tygodniu")
                Chart(Array(weeks.enumerated()), id: \.offset) { i, w in
                    BarMark(x: .value("Tydzień", w.0, unit: .weekOfYear), y: .value("Godziny", w.1)).foregroundStyle(accent.opacity(i == weeks.count - 1 ? 1 : 0.55)).cornerRadius(3)
                        .accessibilityLabel("Tydzień od \(w.0.formatted(.dateTime.day().month()))").accessibilityValue(hours(w.1))
                }
                .chartXAxis { AxisMarks(values: .automatic(desiredCount: 4)) { _ in AxisValueLabel(format: .dateTime.day().month(.defaultDigits)) } }
                .chartYAxisLabel("godz.")
                .frame(height: 150)
                if s.total_hours.dbl > 0 {
                    Divider()
                    Text("Według typu dnia").font(.subheadline.bold())
                    let top = max(0.01, s.by_type.arr.map(\.hours.dbl).max() ?? 0)
                    ForEach(Array(s.by_type.arr.enumerated()), id: \.offset) { _, t in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack { Text("\(model.meta.day_types[t.type.str].icon.str) \(t.label.str.lowercased())"); Spacer(); Text(hours(t.hours.dbl)).monospacedDigit() }.font(.footnote)
                            Bar(value: t.hours.dbl / top).environment(\.accent, Theme.tone(t.color.str))
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
            }
        }
    }
}

private struct Pace: View {
    let course: JSON
    var body: some View {
        let p = course.pace
        Card {
            Text("Tempo i prognoza").font(.headline)
            Text(p.measured.isOn ? "Ostatnie 4 tygodnie: \(p.days_per_week.asText.replacingOccurrences(of: ".", with: ",")) dnia planu na tydzień. W tym tempie koniec ok. \(Words.month(p.eta.str))."
                : "Za mało danych o tempie, więc liczę rytm planu: koniec ok. \(Words.month(p.eta.str)).")
            ForEach(Array(course.certs.arr.enumerated()), id: \.offset) { _, x in
                VStack(alignment: .leading, spacing: 2) {
                    Text("🎓 \(x.name.str)").bold()
                    Text("Tydzień \(x.week.int). \(x.reached.isOn ? "Jesteś na tym etapie." : "W tym tempie dojdziesz tam ok. \(Words.month(x.reach.str)).")").font(.callout)
                    if x.exam_date.isOn { Text(x.days_left.int >= 0 ? "Egzamin \(Words.date(x.exam_date.str, year: true)), za \(x.days_left.int) dni" : "Egzamin był \(Words.date(x.exam_date.str, year: true))").font(.callout.bold()) }
                    Text(x.why.str).font(.footnote).foregroundStyle(Theme.muted)
                }
                .accessibilityElement(children: .combine)
            }
            Text("Datę egzaminu ustawisz w Ustawieniach (ekran „Dziś”).").font(.footnote).foregroundStyle(Theme.muted)
        }
    }
}

// MARK: czas nauki — wpisy

private struct TimeEntries: View {
    @Environment(AppModel.self) private var model
    @State private var edited: Entry?

    struct Entry: Identifiable { let id: String; let json: JSON }

    var body: some View {
        Load(url: "/api/time?limit=60") { d in
            List {
                Section {
                    Button("Dodaj czas ręcznie", systemImage: "plus") { edited = Entry(id: "", json: ["seconds": 1800, "start": .string(Stamp.iso(AppClock.now.addingTimeInterval(-1800))), "topic": "", "day_id": model.summary.today_id]) }.accessibilityIdentifier("add-time")
                } footer: { Text("Popraw wpis, jeśli zapomniałeś zatrzymać timer, albo dodaj naukę poza aplikacją.") }
                Section("Ostatnie wpisy") {
                    ForEach(d.entries.arr.map { Entry(id: $0.id.str, json: $0) }) { e in
                        Button { edited = e } label: {
                            HStack {
                                VStack(alignment: .leading) { Text(e.json.topic.str.isEmpty ? "Nauka" : e.json.topic.str); Text(Stamp.label(e.json.start.str)).font(.footnote).foregroundStyle(Theme.muted) }
                                Spacer()
                                Text(Words.duration(minutes: Int((e.json.seconds.dbl / 60).rounded()))).monospacedDigit()
                            }
                            .frame(minHeight: 44).contentShape(.rect)
                        }
                        .foregroundStyle(Theme.text)
                        .swipeActions { Button("Usuń", role: .destructive) { Task { await model.attempt("DELETE", "/api/time/\(Words.enc(e.id))") } } }
                    }
                    if d.entries.arr.isEmpty { Text("Brak wpisów. Czas liczy timer lekcji i stoper.").foregroundStyle(Theme.muted) }
                }
            }
            .scrollContentBackground(.hidden)
        }
        .sheet(item: $edited) { TimeEditor(entry: $0) }
    }

    struct TimeEditor: View {
        let entry: Entry
        @Environment(AppModel.self) private var model
        @Environment(\.dismiss) private var dismiss
        @State private var minutes = 30
        @State private var start = Date()
        @State private var topic = ""
        @State private var day = ""
        @State private var picking = false
        @State private var deleting = false

        var body: some View {
            NavigationStack {
                Form {
                    Stepper("Czas: \(Words.duration(minutes: minutes))", value: $minutes, in: 1...1440, step: 5)
                    DatePicker("Początek", selection: $start)
                    TextField("Temat", text: $topic)
                    Button { picking = true } label: { LabeledContent("Dzień planu") { DayName(id: day) } }.foregroundStyle(Theme.text)
                    if !entry.id.isEmpty { Button("Usuń wpis", role: .destructive) { deleting = true } }
                }
                .navigationTitle(entry.id.isEmpty ? "Nowy wpis" : "Wpis czasu").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) { Button("Zapisz", action: save) }
                }
                .sheet(isPresented: $picking) { DayPicker(current: day) { day = $0 } }
                .confirmationDialog("Usunąć ten wpis czasu?", isPresented: $deleting, titleVisibility: .visible) {
                    Button("Usuń", role: .destructive) { Task { if await model.attempt("DELETE", "/api/time/\(Words.enc(entry.id))") != nil { dismiss() } } }
                }
            }
            .onAppear {
                minutes = max(1, Int((entry.json.seconds.dbl / 60).rounded()))
                start = Stamp.time(entry.json.start.str) ?? AppClock.now
                topic = entry.json.topic.str
                day = entry.json.day_id.str
            }
        }

        private func save() {
            var body: JSON = ["topic": .string(topic), "day_id": .string(day)]
            // niezmienione pola zostają co do sekundy
            if entry.id.isEmpty || minutes != Int((entry.json.seconds.dbl / 60).rounded()) { body.minutes = .int(minutes) }
            if entry.id.isEmpty || start != Stamp.time(entry.json.start.str) { body.start = .string(Stamp.iso(start)) }
            Task { if await model.attempt(entry.id.isEmpty ? "POST" : "PUT", entry.id.isEmpty ? "/api/time" : "/api/time/\(Words.enc(entry.id))", body) != nil { dismiss() } }
        }
    }
}

// MARK: odznaki

private struct Badges: View {
    var body: some View {
        Load(url: "/api/badges") { b in
            let got = b.badges.arr.count { $0.unlocked.isOn }
            Page(title: "Postęp") {
                LevelCard()
                Card {
                    Text("Poziomy").font(.headline)
                    ForEach(Array(b.ladder.arr.enumerated()), id: \.offset) { _, r in
                        let on = b.level.level.int >= r.level.int
                        HStack { Image(systemName: on ? "checkmark.circle.fill" : "circle").foregroundStyle(on ? Theme.ok : Theme.muted).accessibilityLabel(on ? "osiągnięty" : "przed Tobą"); Text(r.title.str); Spacer(); Text("od poziomu \(r.level.int)").font(.footnote).foregroundStyle(Theme.muted) }.accessibilityElement(children: .combine)
                    }
                }
                SectionTitle("Odznaki \(got)/\(b.badges.arr.count)")
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 12, alignment: .top)], spacing: 12) {
                    ForEach(Array(b.badges.arr.sorted { $0.unlocked.isOn && !$1.unlocked.isOn }.enumerated()), id: \.offset) { _, x in badge(x) }
                }
                Card {
                    Text("⚔️ Bossy etapów").font(.headline)
                    ForEach(Array(b.bosses.arr.enumerated()), id: \.offset) { _, x in
                        HStack(alignment: .firstTextBaseline) {
                            Text("E\(x.num.int)").font(.footnote.bold()).foregroundStyle(Theme.tone(x.color.str)); Text(x.boss.str); Spacer()
                            Text(x.defeated.isOn ? "💀 \(Words.date(x.defeated.str))" : "żyje").font(.footnote).foregroundStyle(Theme.muted)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                Card {
                    Text("🎁 Łupy (\(b.loot.arr.count))").font(.headline)
                    if b.loot.arr.isEmpty { Text("Średnio co piąty odhaczony krok daje łup z dodatkowym XP.").foregroundStyle(Theme.muted) }
                    ForEach(Array(b.loot.arr.enumerated()), id: \.offset) { _, l in
                        HStack { Text(l.name.str); Spacer(); Text("\(l.rarity.str) · +\(l.xp.int) XP").font(.footnote).foregroundStyle(Theme.muted) }.accessibilityElement(children: .combine)
                    }
                }
                XPSources()
            }
        }
    }

    private func badge(_ x: JSON) -> some View {
        let on = x.unlocked.isOn
        return VStack(alignment: .leading, spacing: 4) {
            Text(on ? x.icon.str : "🔒").font(.title).accessibilityLabel(on ? "zdobyta" : "zablokowana")
            Text(x.name.str).bold()
            Text(x.desc.str).font(.footnote).foregroundStyle(Theme.muted)
            if on { Text(Words.date(x.unlocked.str)).font(.footnote) }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(14).background(Theme.panel, in: .rect(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }
}

private struct XPSources: View {
    var body: some View {
        Load(url: "/api/stats") { s in
            let parts = s.xp.parts.obj.filter { $0.value.int > 0 }.sorted { $0.value.int > $1.value.int }
            Card {
                Text("Skąd XP").font(.headline)
                if parts.isEmpty { Text("Głównie za lekcje, utrwalenie i powtórki.").foregroundStyle(Theme.muted) }
                ForEach(parts, id: \.key) { k, v in LabeledContent(k) { Text("\(v.int) XP").monospacedDigit() } }
            }
        }
    }
}

// MARK: portfolio

private struct Portfolio: View {
    @Environment(AppModel.self) private var model
    @State private var items: [JSON] = []
    @State private var edited: PlanItem?

    private static let labels = ["todo": "Do zrobienia", "doing": "W toku", "done": "Gotowe"]

    var body: some View {
        Load(url: "/api/portfolio") { d in
            List {
                Section {
                    ForEach(items.map(PlanItem.init)) { p in
                        Button { edited = p } label: {
                            HStack {
                                Image(systemName: p.json.status.str == "done" ? "checkmark.circle.fill" : p.json.status.str == "doing" ? "circle.lefthalf.filled" : "circle").foregroundStyle(p.json.status.str == "done" ? Theme.ok : Theme.muted)
                                VStack(alignment: .leading) { Text(p.json.title.str); Text([Self.labels[p.json.status.str] ?? "", Words.date(p.json.date.str, year: true)].filter { !$0.isEmpty }.joined(separator: " · ")).font(.footnote).foregroundStyle(Theme.muted) }
                            }
                            .frame(minHeight: 44)
                        }
                        .foregroundStyle(Theme.text)
                    }
                    .onMove { items.move(fromOffsets: $0, toOffset: $1); save() }
                    .onDelete { items.remove(atOffsets: $0); save() }
                    Button("Dodaj", systemImage: "plus") { edited = PlanItem(["id": .string(newId("p")), "title": "", "status": "todo", "link": "", "date": "", "note": ""]) }
                } header: { Text("\(items.count { $0.status.str == "done" })/\(items.count) gotowe") } footer: { Text("To, co pokażesz rekruterowi.") }
            }
            .scrollContentBackground(.hidden)
            .onChange(of: d.items, initial: true) { _, v in items = v.arr }
        }
        .toolbar { EditButton() }
        .sheet(item: $edited) { p in
            PortfolioEditor(item: p.json) { v in
                if let i = items.firstIndex(where: { $0.id.str == p.id }) { items[i] = v } else { items.append(v) }
                save()
            }
        }
    }

    private func save() { let v = items; Task { await model.attempt("PUT", "/api/portfolio", ["items": .array(v)]) } }

    private struct PortfolioEditor: View {
        @State var item: JSON
        let done: (JSON) -> Void
        @Environment(\.dismiss) private var dismiss

        var body: some View {
            NavigationStack {
                Form {
                    TextField("Nazwa", text: $item.text("title"), axis: .vertical)
                    Picker("Status", selection: Binding(get: { item.status.str }, set: { s in item.status = .string(s); if s == "done", item.date.str.isEmpty { item.date = .string(AppClock.day()) } })) {
                        ForEach(["todo", "doing", "done"], id: \.self) { Text(Portfolio.labels[$0]!).tag($0) }
                    }
                    TextField("https://…", text: $item.text("link")).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    if item.link.str.count > 8 { ExternalLink(title: "Otwórz link", url: item.link.str) }
                    OptionalDate(title: "Data", value: $item.text("date"))
                    TextField("Notatka", text: $item.text("note"), axis: .vertical).lineLimit(2...10)
                }
                .navigationTitle("Portfolio").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) { Button("Zapisz") { if item.title.str.isEmpty { item.title = "Nowy element" }; done(item); dismiss() } }
                }
            }
        }
    }
}

/// Data w postaci „RRRR-MM-DD” albo jej brak.
struct OptionalDate: View {
    let title: String
    @Binding var value: String
    var body: some View {
        Toggle(title, isOn: Binding(get: { !value.isEmpty }, set: { value = $0 ? AppClock.day() : "" }))
        if !value.isEmpty {
            DatePicker("Wybierz datę", selection: Binding(get: { Stamp.day(value) ?? AppClock.now }, set: { value = AppClock.day($0) }), displayedComponents: .date)
        }
    }
}
