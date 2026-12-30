import CQCore
import SwiftUI

struct TodayView: View {
    @State private var settings = false

    var body: some View {
        NavigationStack {
            Load(url: "/api/today") { TodayContent(data: $0) }
                .background(Theme.bg)
                .navigationTitle("Dziś")
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Ustawienia", systemImage: "gearshape") { settings = true }.accessibilityIdentifier("settings")
                    }
                }
                .sheet(isPresented: $settings) { SettingsView() }
        }
    }
}

private struct TodayContent: View {
    let data: JSON
    @Environment(AppModel.self) private var model
    @State private var sheet: SheetKind?
    @State private var confirmDay = false
    @State private var confirmStop = false
    @AppStorage("today-more") private var more = false

    enum SheetKind: Identifiable { case stopwatch, prompt; var id: Self { self } }

    private var t: JSON { data.today }
    private var home: JSON { data.home }
    private var lessonTitle: String { t.lesson.title.str.isEmpty ? t.day.title.str : t.lesson.title.str }
    private var bedtime: Bool { ["evening", "night"].contains(home.main.kind.str) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                banners
                stopwatch
                mainCard
                if !bedtime { lowEnergy }
                if !home.plan.arr.isEmpty, home.main.kind.str != "night" { plan }
                goal
                course
                tools
                if !t.isNull { moreFold }
            }
            .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 28)
        }
        .refreshable { await model.syncNow() }
        .sheet(item: $sheet) { k in
            switch k {
            case .stopwatch: StopwatchSheet()
            case .prompt: PromptSheet()
            }
        }
        .confirmationDialog("Oznaczyć cały dzień jako ukończony?", isPresented: $confirmDay, titleVisibility: .visible) {
            Button("Dzień zrobiony") { Task { await model.attempt("POST", "/api/days/\(Words.enc(t.day.id.str))", ["done": true]) } }
            Button("Anuluj", role: .cancel) {}
        }
        .confirmationDialog("Zatrzymać stoper i zapisać czas?", isPresented: $confirmStop, titleVisibility: .visible) {
            Button("Zatrzymaj") { Task { await model.stopTimer() } }
            Button("Anuluj", role: .cancel) {}
        }
    }

    // MARK: góra

    @ViewBuilder private var banners: some View {
        let s = model.summary
        if s.paused.isOn {
            Banner(icon: "❄️", title: "Pauza (urlop).", text: "Seria jest zamrożona, odpoczywaj bez wyrzutów.") {
                Button("Wracam do nauki") { Task { await model.attempt("POST", "/api/pause", ["on": false]) } }.buttonStyle(.secondary)
            }
        } else if home.gap_days.int > 0 {
            Banner(icon: "👋", title: "Dobrze, że jesteś.", text: "Nic nie przepadło i nie masz zaległych dni. Na dziś wystarczy jedna mała rzecz.")
        }
        if !s.next_step.str.isEmpty { Banner(icon: "➡️", title: "Z dziennika, na dziś:", text: s.next_step.str) }
        if let end = Reminders.signatureEnds, end.timeIntervalSinceNow < 86400 {
            Banner(icon: "🔏", title: "Podpis aplikacji wygasa \(end.formatted(.dateTime.day().month().hour().minute())).", text: "Zainstaluj ją ponownie na wierzch. Dane zostaną.")
        }
        if !home.sleep.todo.str.isEmpty { Banner(icon: "🌙", title: "Z wieczora, na dziś:", text: home.sleep.todo.str) }
        if home.sleep.phase.str == "evening", home.main.kind.str != "evening" {
            Banner(icon: "🌙", title: "Kończysz na dziś?", text: "Przed snem \(Words.questions(home.sleep["count"].int)), ~\(home.sleep.minutes.int) min.") {
                Button("Przed snem") { model.open(.evening) }.buttonStyle(.secondary)
            }
        }
    }

    @ViewBuilder private var stopwatch: some View {
        if let tm = model.timer {
            Card {
                TimelineView(.periodic(from: .now, by: 1)) { _ in
                    HStack {
                        VStack(alignment: .leading) {
                            Text(tm.isSession ? "Sesja: \(tm.label)" : "Stoper: \(tm.label)").font(.callout).foregroundStyle(Theme.muted)
                            Text(Words.clock(tm.shown(AppClock.now))).font(.title.monospacedDigit().bold())
                        }
                        Spacer()
                    }
                    .accessibilityElement(children: .combine)
                }
                HStack(spacing: 10) {
                    Button(tm.running ? "Pauza" : "Wznów") { Task { await model.togglePause() } }.buttonStyle(.secondary)
                    if tm.isSession { Button("Do lekcji") { model.open(.lesson(day: tm.dayId)) }.buttonStyle(.secondary) }
                    Button("Stop") { confirmStop = true }.buttonStyle(.secondary)
                }
            }
        }
    }

    // MARK: karta główna

    private func hero(_ meta: String, _ title: String, _ goal: String, stage: String? = nil, @ViewBuilder _ actions: () -> some View) -> some View {
        Card {
            Text(meta).font(.footnote).foregroundStyle(Theme.muted)
            Text(title).font(.title.bold()).accessibilityAddTraits(.isHeader).accessibilityIdentifier("today-title")
            if !goal.isEmpty { RichText(goal).foregroundStyle(Theme.muted) }
            actions()
        }
        .environment(\.accent, stage.map(Theme.tone) ?? model.accent)
    }

    @ViewBuilder private var mainCard: some View {
        let m = home.main
        let lesson = { (label: String) in
            Button(label) { model.open(.lesson(day: t.day.id.str)) }.buttonStyle(.secondary)
        }
        switch m.kind.str {
        case "night":
            hero("Przed snem ✓", "Na dziś koniec", "Rano czekają te same pytania, ~2 min. Nowe rzeczy zostaw na jutro.") {
                Button("Zapisz myśl na jutro") { model.open(.evening) }.buttonStyle(.secondary)
                if !t.isNull { lesson("Mimo to otwórz lekcję") }
            }
        case "evening":
            hero("Przed snem", "\(Words.questions(m["count"].int)) z dzisiaj", "~\(m.minutes.int) min, jako ostatnia rzecz przed snem. Tylko to, co już znasz.") {
                Button("Zacznij") { model.open(.evening) }.buttonStyle(.primary).accessibilityIdentifier("main-action")
                if !t.isNull { lesson("Jeszcze się uczę") }
            }
        case "morning":
            hero("Rano, zanim zaczniesz coś nowego", "\(Words.questions(m["count"].int)) z wczoraj", "~\(m.minutes.int) min. Te same pytania co wieczorem, już po śnie.") {
                Button("Przypomnij sobie") { model.open(.morning) }.buttonStyle(.primary).accessibilityIdentifier("main-action")
                if !t.isNull { lesson("Najpierw lekcja") }
            }
        case "reviews":
            let n = m.due.int + m.new.int, first = min(n, 15)
            hero("Najpierw powtórki", "Powtórki: \(Words.questions(first))",
                 n > 15 ? "~\(m.minutes.int) min i na dziś wystarczy. Reszta rozłoży się na kolejne dni, nic nie przepada." : "~\(m.minutes.int) min. Krótka runda przed nauką nowego.") {
                Button("Zacznij powtórki (\(first))") { model.open(.reviews()) }.buttonStyle(.primary).accessibilityIdentifier("main-action")
                if !t.isNull { lesson("Najpierw lekcja") }
            }
        case "utr":
            let left = m.day.utr.total.int - m.day.utr.answered.int
            hero("Utrwalenie ukończonej lekcji", "Utrwal: \(m.day.title.str)", "\(Words.questions(left)) · ~\(max(1, Int((Double(left) * 40 / 60).rounded()))) min. Zaraz po lekcji zapamiętujesz najwięcej.") {
                Button("Zacznij utrwalenie") { model.open(.consolidate(day: m.day.id.str)) }.buttonStyle(.primary).accessibilityIdentifier("main-action")
                if !t.isNull { lesson("Następna lekcja") }
            }
        default:
            if t.isNull {
                hero("", "Plan ukończony", "Wszystkie dni odhaczone. Dodaj kolejne tygodnie w edytorze planu (Kurs).") { EmptyView() }
            } else { lessonCard(resume: m.kind.str == "resume") }
        }
    }

    private func lessonCard(resume: Bool) -> some View {
        let day = t.day, steps = day.steps.arr
        let done = steps.count { $0.done.isOn }
        let current = steps.first { !$0.done.isOn }
        let meta = ["Tydzień \(t.week.num.int)", day.weekday_label.str, "\(t.type_meta.icon.str) \(t.type_meta.label.str.lowercased())", "\(day.minutes.int) min"].filter { !$0.isEmpty }.joined(separator: " · ")
        return hero(resume ? "W toku · \(meta)" : meta, lessonTitle, t.lesson.goal.str, stage: t.stage.color.str) {
            Bar(value: steps.isEmpty ? 0 : Double(done) / Double(steps.count), label: "Kroki lekcji")
            if let current {
                Text("\(Text(resume ? "Teraz: " : "Zaczynasz od: ").foregroundStyle(Theme.muted))\(current["text"].str)\(Text(" · \(done)/\(steps.count) kroków").foregroundStyle(Theme.muted))").font(.callout)
            } else { Text("Wszystkie kroki zrobione").font(.callout) }
            Button(resume ? "Wróć do lekcji" : "Zacznij lekcję") { model.open(.lesson(day: day.id.str)) }.buttonStyle(.primary).accessibilityIdentifier("main-action")
            if model.timer == nil, current != nil {
                Button("Z timerem") { Task { await model.startSession(day.id.str); model.open(.lesson(day: day.id.str)) } }.buttonStyle(.secondary)
            }
        }
    }

    /// Słaby dzień: najmniejsza wersja, która nadal liczy się jako dzień nauki.
    @ViewBuilder private var lowEnergy: some View {
        let n = min(5, model.summary.reviews.due.int + model.summary.reviews.new.int)
        let open = t.day.steps.arr.contains { !$0.done.isOn }
        if n > 0 || open {
            Button {
                model.open(n > 0 ? .reviews(limit: n) : .lesson(day: t.day.id.str))
            } label: {
                Text("🪫 Słaby dzień? \(Text(n > 0 ? "Zrób tylko \(Words.questions(n))" : "Zrób tylko jeden krok lekcji").underline()) i koniec. To też liczy się do serii.")
                    .font(.callout).foregroundStyle(Theme.muted).multilineTextAlignment(.leading).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            }
            .buttonStyle(.plain)
        }
    }

    // MARK: plan dnia

    private var plan: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionTitle("Plan na dziś")
            ForEach(Array(home.plan.arr.enumerated()), id: \.offset) { _, it in planRow(it) }
        }
    }

    private func planRow(_ it: JSON) -> some View {
        let n = it["count"].int, done = it.done.isOn
        let (icon, text, go): (String, String, Focus?) = switch it.kind.str {
        case "reviews": ("🔁", done ? "zrobione na dziś" : Words.questions(n), .reviews())
        case "lesson": ("📖", it.day.title.str, .lesson(day: it.day.id.str))
        case "utr": ("🧠", "\(it.day.title.str) · \(Words.questions(n))\(it.day.status.str == "done" ? "" : " · po lekcji")", it.day.status.str == "done" ? .consolidate(day: it.day.id.str) : .lesson(day: it.day.id.str))
        case "week": ("🔀", "Tydzień \(it.week_num.int): \(it.title.str)", .week(it.week_id.str))
        case "sleep": ("🌙", done ? "zrobione, rano ciąg dalszy" : "pytania z dzisiaj · od \(it.from.int):00", .evening)
        default: ("•", it.title.str, nil)
        }
        return Button { if let go { model.open(go) } } label: {
            HStack(spacing: 12) {
                Text(done ? "✓" : icon).frame(width: 28).foregroundStyle(done ? Theme.ok : Theme.text).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(it.label.str).font(.body.weight(.semibold))
                    Text(text).font(.callout).foregroundStyle(Theme.muted).lineLimit(2)
                }
                Spacer(minLength: 8)
                if !done { Text("~\(it.minutes.int) min").font(.footnote.monospacedDigit()).foregroundStyle(Theme.muted) }
            }
            .multilineTextAlignment(.leading)
            .padding(.vertical, 8).padding(.horizontal, 12)
            .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
            .background(Theme.panel, in: .rect(cornerRadius: 14))
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityValue(done ? "zrobione" : "")
    }

    // MARK: cel, kurs, narzędzia

    private var goal: some View {
        let g = home.goal
        return TimelineView(.periodic(from: .now, by: 20)) { _ in
            let live = (model.timer?.elapsed(AppClock.now) ?? 0) / 60 // wpis czasu powstaje dopiero po zatrzymaniu
            let total = Int((g.total.dbl + live).rounded())
            Card {
                HStack { Text("Cel dzienny").font(.headline); Spacer(); Text("\(total) / \(g.minutes.int) min").font(.callout.monospacedDigit()) }
                Bar(value: g.minutes.int > 0 ? Double(total) / g.minutes.dbl : 0, label: "Minuty nauki dziś")
                Text(total >= g.minutes.int ? "Cel na dziś osiągnięty ✓" : "timer \(Int((g.timer.dbl + live).rounded())) min\(g.review_count.int > 0 ? " · powtórki ~\(Int(g.reviews.dbl.rounded())) min" : "")").font(.footnote).foregroundStyle(Theme.muted)
            }
        }
    }

    private var course: some View {
        let c = home.course
        let exam = c.certs.arr.filter { !$0.exam_date.str.isEmpty && $0.days_left.int >= 0 }.min { $0.days_left.int < $1.days_left.int }
        let nextCert = c.certs.arr.first { !$0.reached.isOn }
        let line = exam.map { "do egzaminu \(Words.short($0.name.str)): \($0.days_left.int) \(Words.plural($0.days_left.int, "dzień", "dni", "dni"))" }
            ?? nextCert.map { "\(Words.short($0.name.str)) (tydz. \($0.week.int)): ok. \(Words.month($0.reach.str))" } ?? "koniec ok. \(Words.month(c.eta.str))"
        return Button { model.tab = .course } label: {
            Card {
                HStack { Text("Kurs \(Int((c.pct.dbl * 100).rounded()))%").font(.headline); Spacer(); Text("tydzień \(c.week_pos.int) z \(c.weeks_total.int)").font(.callout.monospacedDigit()) }
                Bar(value: c.pct.dbl)
                Text(line + (c.measured.isOn ? "" : " · tempo: rytm planu")).font(.footnote).foregroundStyle(Theme.muted)
            }
        }
        .buttonStyle(.plain)
    }

    private var tools: some View {
        Menu {
            if model.timer == nil { Button("Stoper (nauka poza lekcją)", systemImage: "stopwatch") { sheet = .stopwatch } }
            if !t.isNull {
                Button("Dziennik", systemImage: "book.closed") { model.journalFor = JournalTarget(id: t.day.id.str, title: t.day.title.str) }
                Button("Dzień zrobiony", systemImage: "checkmark.circle") { confirmDay = true }
            }
            Button("Prompt do AI z notatek tygodnia", systemImage: "doc.on.doc") { sheet = .prompt }
            if !model.summary.paused.isOn { Button("Pauza (urlop)", systemImage: "snowflake") { Task { await model.attempt("POST", "/api/pause", ["on": true]) } } }
        } label: { Label("Stoper, dziennik i więcej", systemImage: "ellipsis.circle").frame(maxWidth: .infinity, minHeight: 28) }
            .buttonStyle(.secondary)
    }

    private var moreFold: some View {
        DisclosureGroup("Tydzień, materiały, notatki", isExpanded: $more) {
            VStack(alignment: .leading, spacing: 12) {
                Text("Tydzień \(t.week.num.int): \(t.week.title.str)").font(.headline)
                if !t.week.can_do.str.isEmpty { Text("Po tygodniu umiesz: \(t.week.can_do.str)").font(.callout).foregroundStyle(Theme.muted) }
                ForEach(Array(t.week.days.arr.enumerated()), id: \.offset) { _, d in
                    Button { model.open(.lesson(day: d.id.str)) } label: {
                        HStack { Text(d.done.isOn ? "✓" : model.meta.day_types[d.type.str].icon.str).frame(width: 26); Text(d.title.str).fontWeight(d.id == t.day.id ? .bold : .regular).multilineTextAlignment(.leading); Spacer(minLength: 0) }
                            .frame(minHeight: 44).contentShape(.rect)
                    }.buttonStyle(.plain)
                }
                let mats = t.materials.arr + t.always_materials.arr
                if !mats.isEmpty {
                    Text("Materiały etapu").font(.headline)
                    ForEach(Array(mats.enumerated()), id: \.offset) { _, m in ExternalLink(title: m.title.str, url: m.url.str, paid: m.paid.isOn) }
                }
                Text("Notatki tego dnia").font(.headline)
                Load(url: "/api/notes/for-day/\(Words.enc(t.day.id.str))") { r in
                    if r.notes.arr.isEmpty { Text("Brak. Notatki piszesz w lekcji.").font(.callout).foregroundStyle(Theme.muted) }
                    ForEach(Array(r.notes.arr.enumerated()), id: \.offset) { _, n in Button(n.name.str) { model.showNote(n.path.str) }.frame(minHeight: 44) }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 10)
        }
        .tint(Theme.muted)
    }
}

/// Link otwierany przez system (Safari albo aplikacja), nigdy wewnątrz tej aplikacji.
struct ExternalLink: View {
    let title: String
    let url: String
    var paid = false
    var body: some View {
        if let u = URL(string: url) {
            Link(destination: u) {
                HStack(alignment: .firstTextBaseline) {
                    Text("\(title.isEmpty ? url : title)\(paid ? " 💰" : "")").multilineTextAlignment(.leading)
                    Image(systemName: "arrow.up.right").font(.caption).accessibilityHidden(true)
                }
                .frame(minHeight: 44).contentShape(.rect)
            }
            .accessibilityHint(paid ? "płatne, otwiera przeglądarkę" : "otwiera przeglądarkę")
        }
    }
}
