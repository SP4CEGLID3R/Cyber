import AuthenticationServices
import CQCore
import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let s = model.settings
        NavigationStack {
            Form {
                AccountRow()
                Section("Nauka") {
                    Stepper("Cel dzienny: \(s.daily_goal_minutes.int) min", value: value("daily_goal_minutes"), in: 10...600, step: 5)
                    Stepper("Nowe pytania dziennie: \(s.new_cards_per_day.int)", value: value("new_cards_per_day"), in: 0...50)
                    Stepper("Do serii: \(s.min_days_per_week.int) \(Words.plural(s.min_days_per_week.int, "dzień", "dni", "dni")) w tygodniu", value: value("min_days_per_week"), in: 1...7)
                    Toggle("Pokazuj serię", isOn: flag("show_streak"))
                    Toggle(isOn: Binding(get: { model.summary.paused.isOn }, set: { v in Task { await model.attempt("POST", "/api/pause", ["on": .bool(v)]) } })) {
                        VStack(alignment: .leading) { Text("Pauza (urlop)"); Text("Zamraża serię").font(.footnote).foregroundStyle(Theme.muted) }
                    }
                }
                ReminderSection()
                Section("Daty egzaminów") {
                    ForEach(Array(model.meta.certs.arr.enumerated()), id: \.offset) { _, c in
                        OptionalDate(title: Words.short(c.name.str), value: Binding(get: { s.exam_dates[c.id.str].str }, set: { v in put(["exam_dates": .object([c.id.str: .string(v)])]) }))
                    }
                }
                Section {
                    Picker("Motyw", selection: Binding(get: { s.theme.str.isEmpty ? "dark" : s.theme.str }, set: { put(["theme": .string($0)]) })) {
                        Text("Ciemny").tag("dark"); Text("Jasny").tag("light"); Text("Jak w systemie").tag("system")
                    }
                    Toggle("Wibracje", isOn: flag("sounds"))
                    Toggle("Tryb spokojny (bez animacji)", isOn: flag("calm"))
                } header: { Text("Wygląd") } footer: { Text("Wielkość tekstu bierze się z ustawień iPhone’a: Ustawienia → Dostępność → Ekran i wielkość tekstu.") }
                DataSection()
                SignatureSection()
                Section {
                    NavigationLink("Słowniczek i ściągi") { GlossaryBrowser() }
                    NavigationLink("Wzorce wyglądu") { PatternsScreen() }
                }
            }
            .navigationTitle("Ustawienia").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Gotowe") { dismiss() } } }
        }
        .foregroundStyle(Theme.text)
        .tint(model.accent)
        .overlay(alignment: .bottom) { ToastView().padding(.bottom, 24) }
    }

    private func put(_ v: JSON) { Task { await model.attempt("PUT", "/api/settings", v) } }
    private func value(_ k: String) -> Binding<Int> { Binding(get: { model.settings[k].int }, set: { put(.object([k: .int($0)])) }) }
    private func flag(_ k: String) -> Binding<Bool> { Binding(get: { model.settings[k].isOn }, set: { put(.object([k: .bool($0)])) }) }
}

/// Konto w ustawieniach: jedno zdanie o stanie, szczegóły na osobnym ekranie.
private struct AccountRow: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        let c = model.cloud
        Section {
            NavigationLink { AccountScreen() } label: {
                VStack(alignment: .leading, spacing: 3) {
                    Text(c.session != nil ? "Połączono z kontem" : c.needsLogin ? "Zaloguj się ponownie" : "Tylko na tym telefonie").bold()
                    Text(c.session != nil ? status(c) : c.needsLogin ? "Dane na telefonie zostały. Logowanie wznowi synchronizację." : "Aplikacja działa w całości bez konta. Możesz połączyć ją z wersją na komputerze.").font(.footnote).foregroundStyle(Theme.muted)
                }
                .frame(minHeight: 44)
            }
            .accessibilityIdentifier("account")
        } header: { Text("Konto") }
    }

    private func status(_ c: Cloud) -> String {
        c.running ? "Synchronizuję…" : c.problem.isEmpty ? (c.last.isEmpty ? "Czeka na pierwszą synchronizację" : "Ostatnio: \(Stamp.label(c.last))") : c.problem
    }
}

private struct AccountScreen: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var web
    @State private var id = ""
    @State private var error = ""
    @State private var file = false
    @State private var busy = false
    @State private var leaving = false
    @State private var takeover = false

    var body: some View {
        let c = model.cloud
        Form {
            if let s = c.session {
                Section {
                    LabeledContent("Konto", value: s.name.isEmpty ? s.email : s.name)
                    if !s.name.isEmpty, !s.email.isEmpty { LabeledContent("E-mail", value: s.email) }
                    LabeledContent("Ostatnia synchronizacja", value: c.last.isEmpty ? "jeszcze nie" : Stamp.label(c.last))
                    if c.pending > 0 { LabeledContent("Czeka na wysłanie", value: "\(c.pending)") }
                    if c.running { HStack { ProgressView(); Text("Synchronizuję…") } }
                    if !c.problem.isEmpty { ErrorLine(text: c.problem) }
                }
                if c.otherAccount {
                    Section {
                        Button("Zastąp dane na telefonie danymi tego konta", role: .destructive) { takeover = true }
                    } footer: { Text("Dane na telefonie należą do innego konta. Nic nie zostanie połączone bez Twojej zgody.") }
                }
                Section { Button("Synchronizuj teraz") { Task { await model.syncNow() } }.disabled(c.running) }
                Section { Button("Wyloguj", role: .destructive) { leaving = true } }
            } else {
                Section {
                    Text(c.needsLogin ? "Sesja wygasła. Dane na telefonie zostały." : "Teraz wszystko zapisuje się tylko na tym telefonie i działa bez internetu.")
                    if !c.clientId.isEmpty {
                        Button(busy ? "Loguję…" : "Zaloguj przez Google") { busy = true; Task { await c.signIn(web); busy = false } }.buttonStyle(.primary).disabled(busy).accessibilityIdentifier("sign-in")
                    }
                    if !c.problem.isEmpty { ErrorLine(text: c.problem) }
                } footer: { Text("Po zalogowaniu dane z telefonu i z konta połączą się. Nic nie zginie, nawet jeśli uczyłeś się w obu miejscach.") }
                Section {
                    if c.clientId.isEmpty { Text("Jednorazowo potrzebny jest identyfikator klienta iOS z konsoli Firebase projektu. To nie jest hasło.").font(.callout) }
                    Button("Wczytaj GoogleService-Info.plist", systemImage: "doc") { file = true }
                    TextField("…apps.googleusercontent.com", text: $id, axis: .vertical).textInputAutocapitalization(.never).autocorrectionDisabled().font(.callout.monospaced()).accessibilityLabel("Identyfikator klienta iOS")
                    Button("Zapisz identyfikator") { set { try c.setClient(id) } }.disabled(id.trimmingCharacters(in: .whitespaces) == c.clientId)
                    if !error.isEmpty { ErrorLine(text: error) }
                } header: { Text("Połączenie z kontem") }
            }
        }
        .navigationTitle("Konto").navigationBarTitleDisplayMode(.inline)
        .onAppear { id = c.clientId }
        .fileImporter(isPresented: $file, allowedContentTypes: [.propertyList, .xmlPropertyList]) { r in set { try c.setClient(plist: try r.get()); id = c.clientId } }
        .confirmationDialog("Wylogować?", isPresented: $leaving, titleVisibility: .visible) {
            Button("Wyloguj, zostaw dane na telefonie") { Task { await c.signOut(erase: false) } }
            Button("Wyloguj i usuń dane z telefonu", role: .destructive) { Task { await c.signOut(erase: true) } }
        } message: { Text(c.pending > 0 ? "Uwaga: \(c.pending) zmian nie trafiło jeszcze na konto. Usunięcie danych je skasuje." : "Wszystkie zmiany są już na koncie.") }
        .confirmationDialog("Zastąpić dane na telefonie?", isPresented: $takeover, titleVisibility: .visible) {
            Button("Zastąp", role: .destructive) { Task { await c.sync(full: true, takeover: true); await model.reloadAll() } }
        } message: { Text("Kopia obecnych danych zostanie na telefonie.") }
    }

    private func set(_ f: () throws -> Void) {
        do { try f(); error = "" } catch { self.error = error.localizedDescription }
    }
}

private struct ReminderSection: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openURL) private var openURL

    var body: some View {
        let r = model.reminders
        Section {
            Toggle("Przed snem", isOn: switching(evening: true)).accessibilityIdentifier("remind-evening")
            Picker("Godzina wieczorna", selection: Binding(get: { model.settings.evening_from.int }, set: { v in Task { await model.attempt("PUT", "/api/settings", ["evening_from": .int(v)]); await model.planReminders() } })) {
                Text("nie podpowiadaj na „Dziś”").tag(0)
                ForEach(17..<24, id: \.self) { Text("\($0):00").tag($0) }
            }
            Toggle("Rano", isOn: switching(evening: false)).accessibilityIdentifier("remind-morning")
            if r.morning {
                DatePicker("Godzina poranna", selection: Binding(get: { Calendar.current.date(bySettingHour: r.morningAt / 60, minute: r.morningAt % 60, second: 0, of: AppClock.now) ?? AppClock.now }, set: { d in
                    let c = Calendar.current.dateComponents([.hour, .minute], from: d)
                    r.morningAt = (c.hour ?? 7) * 60 + (c.minute ?? 0)
                    Task { await model.planReminders() }
                }), displayedComponents: .hourAndMinute)
            }
            Toggle("Koniec kroku timera", isOn: Binding(get: { model.settings.notifications.isOn }, set: { v in Task { if v { _ = await r.allow() }; await model.attempt("PUT", "/api/settings", ["notifications": .bool(v)]) } }))
            if r.denied { Button("Włącz powiadomienia w Ustawieniach iPhone’a") { if let u = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(u) } } }
        } header: { Text("Przypomnienia") } footer: { Text("Dotknięcie przypomnienia otwiera od razu właściwą sesję. „Rano” przychodzi tylko po wieczornej powtórce.") }
        .task { await r.check() }
    }

    /// Zgoda systemowa jest potrzebna dopiero przy włączeniu.
    private func switching(evening: Bool) -> Binding<Bool> {
        let r = model.reminders
        return Binding(get: { evening ? r.evening : r.morning }, set: { v in
            Task {
                let ok = v ? await r.allow() : false
                if evening { r.evening = ok } else { r.morning = ok }
                await model.planReminders()
            }
        })
    }
}

private struct SignatureSection: View {
    var body: some View {
        if let end = Reminders.signatureEnds {
            Section("Instalacja") {
                LabeledContent("Podpis ważny do", value: end.formatted(.dateTime.day().month().hour().minute()))
                Text("Potem zainstaluj aplikację ponownie na wierzch, z tym samym Apple ID. Danych nie trzeba usuwać. Dla pewności zrób wcześniej pełną kopię.").font(.footnote).foregroundStyle(Theme.muted)
            }
        }
    }
}

private struct DataSection: View {
    @Environment(AppModel.self) private var model
    @State private var shared: SharedFile?
    @State private var busy = false
    @State private var restoring = false

    var body: some View {
        Section {
            Button("Zapisz pełną kopię (ZIP)", systemImage: "square.and.arrow.up") { make { try await Export.account(model) } }.accessibilityIdentifier("backup")
            Button("Wczytaj kopię", systemImage: "square.and.arrow.down") { restoring = true }
            Menu("Inne pliki", systemImage: "doc") {
                Button("Notatki (ZIP dla Obsidiana)") { make { try await Export.notes(model) } }
                Button("Plan JSON") { make { try await Export.planJSON(model) } }
                Button("Plan Markdown") { make { try await Export.planMarkdown(model) } }
            }
            NavigationLink("Kopie na telefonie") { SavedCopies() }
            if busy { HStack { ProgressView(); Text("Przygotowuję…") } }
        } header: { Text("Dane") } footer: { Text("Pełna kopia zawiera plan, postępy, czas, ustawienia i notatki. Pasuje też do wersji na komputerze.") }
        .sheet(item: $shared) { ShareSheet(url: $0.url) }
        .sheet(isPresented: $restoring) { RestoreSheet() }
    }

    private func make(_ f: @escaping () async throws -> SharedFile) {
        guard !busy else { return }
        busy = true
        Task { defer { busy = false }; do { shared = try await f() } catch { model.fail(error) } }
    }
}

/// Kopie, które aplikacja robi sama: codziennie i przed każdą operacją zastępującą dane.
private struct SavedCopies: View {
    struct Copy: Identifiable { let id: String; var files: JSON = .null }
    @Environment(AppModel.self) private var model
    @State private var names: [String] = []
    @State private var restoring: Copy?
    @State private var shared: SharedFile?

    var body: some View {
        List {
            Section {
                ForEach(names, id: \.self) { n in
                    Menu {
                        Button("Wczytaj", systemImage: "arrow.counterclockwise") { run { restoring = Copy(id: n, files: PickedFiles.zipped(try model.savedCopy(n))) } }
                        Button("Zapisz ZIP", systemImage: "square.and.arrow.up") { run { shared = try Export.file("cyber-quest-kopia-\(n).zip", Zip.write(try model.savedCopy(n))) } }
                    } label: { VStack(alignment: .leading) { Text(title(n)); Text(n.hasPrefix("przed-") ? "całość, sprzed zastąpienia danych" : "dzienna, bez notatek").font(.footnote).foregroundStyle(Theme.muted) }.frame(minHeight: 44) }
                }
                if names.isEmpty { Text("Jeszcze nie ma żadnej kopii.").foregroundStyle(Theme.muted) }
            } footer: { Text("Kopie znikają razem z aplikacją. Trwałą kopię zapisz jako ZIP poza telefonem.") }
        }
        .navigationTitle("Kopie na telefonie").navigationBarTitleDisplayMode(.inline)
        .onAppear { names = model.savedCopies }
        .sheet(item: $restoring) { RestoreSheet(ready: $0.files) }
        .sheet(item: $shared) { ShareSheet(url: $0.url) }
    }

    private func title(_ n: String) -> String {
        guard n.hasPrefix("przed-") else { return Words.date(n, year: true) }
        return (try? Date(String(n.dropFirst(6)), strategy: .iso8601.timeSeparator(.omitted)))?.formatted(.dateTime.day().month().hour().minute()) ?? n
    }
    private func run(_ f: () throws -> Void) { do { try f() } catch { model.fail(error) } }
}

/// Wczytanie kopii: podgląd zawartości, kopia obecnego stanu, potem zastąpienie danych. Notatki tylko dochodzą.
private struct RestoreSheet: View {
    /// Kopia z telefonu; bez niej użytkownik wybiera plik.
    var ready: JSON = .null
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var picking = false
    @State private var busy = false
    @State private var found: JSON?
    @State private var done: JSON?
    @State private var report: JSON?
    @State private var error = ""
    private static let labels = ["plan.json": "plan", "progress.json": "postępy", "time_log.json": "czas nauki", "settings.json": "ustawienia"]

    var body: some View {
        NavigationStack {
            Form {
                if let done {
                    Section { Text("Gotowe ✓").bold(); if !done.restored.arr.isEmpty { Text("Wczytano: \(done.restored.strings.map { Self.labels[$0] ?? $0 }.joined(separator: ", "))") }; ForEach(done.notices.strings, id: \.self) { Text($0).font(.footnote) } }
                    if let report { ImportReport(result: report, ignored: found?.notes.ignored.int ?? 0) }
                } else {
                    if ready.isNull { Section { Button("Wybierz plik kopii", systemImage: "folder") { picking = true }.disabled(busy) } footer: { Text("ZIP „Pełna kopia” z tej aplikacji albo z wersji na komputerze.") } }
                    if let found {
                        let data = found.data, notes = found.notes.files.arr.count
                        Section("W kopii") {
                            if !data.obj.isEmpty { Text(data.obj.keys.sorted().map { Self.labels[$0] ?? $0 }.joined(separator: " · ")) }
                            if notes > 0 { Text("\(notes) \(Words.plural(notes, "notatka", "notatki", "notatek"))") }
                            let p = data["progress.json"]
                            if !p.isNull { Text("Zrobione kroki: \(size(p.steps_done)), dni: \(size(p.days_done)), odpowiedzi: \(size(p.answers))").font(.footnote).foregroundStyle(Theme.muted) }
                        }
                        Section {
                            Button("Wczytaj") { apply(found) }.buttonStyle(.primary).disabled(busy)
                        } footer: { Text(data.obj.isEmpty ? "Notatki zostaną dodane, żadna nie zniknie." : "Plan, postępy, czas i ustawienia z kopii zastąpią obecne. Najpierw powstanie na telefonie kopia tego, co masz. Notatki tylko dochodzą.") }
                    }
                }
                if busy { ProgressView() }
                if !error.isEmpty { ErrorLine(text: error) }
            }
            .navigationTitle("Wczytaj kopię").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(done == nil ? "Anuluj" : "Gotowe") { dismiss() }.disabled(busy) } }
            .fileImporter(isPresented: $picking, allowedContentTypes: importTypes, allowsMultipleSelection: true) { r in
                read { let urls = try r.get(); return try await Task.detached { try PickedFiles.read(urls) }.value }
            }
        }
        .interactiveDismissDisabled(busy)
        .task { if !ready.isNull, found == nil { read { ready } } }
        .foregroundStyle(Theme.text)
    }

    private func size(_ j: JSON) -> Int { j.arr.isEmpty ? j.obj.count : j.arr.count }

    private func read(_ load: @escaping () async throws -> JSON) {
        busy = true; error = ""; found = nil
        Task {
            defer { busy = false }
            do {
                let files = try await load()
                let f = try await model.call("POST", "/x/collect-backup", ["files": files])
                if f.data.obj.isEmpty, f.notes.files.arr.isEmpty { error = "Nie ma tu danych Cyber Quest ani notatek." } else { found = f }
            } catch { self.error = "Nie mogę odczytać kopii: \(error.localizedDescription)" }
        }
    }

    private func apply(_ f: JSON) {
        busy = true; error = ""
        Task {
            defer { busy = false }
            do {
                try model.safetyCopy()
                var out: JSON = ["restored": [], "notices": []]
                if !f.data.obj.isEmpty { out = try await model.post("/api/account/restore", ["files": f.data]) }
                if !f.notes.files.arr.isEmpty || !f.notes.dirs.arr.isEmpty { report = try await model.post("/api/notes/import", ["files": f.notes.files, "dirs": f.notes.dirs]) }
                await model.reloadAll()
                done = out
            } catch { self.error = "Nie udało się: \(error.localizedDescription)" }
        }
    }
}

private struct GlossaryBrowser: View {
    @Environment(AppModel.self) private var model
    @State private var show = false
    var body: some View {
        Load(url: "/api/course") { c in
            List {
                Button("Słowniczek", systemImage: "character.book.closed") { show = true }
                Section("Ściągi tygodni") {
                    ForEach(Array(c.stages.arr.flatMap(\.weeks.arr).enumerated()), id: \.offset) { _, w in
                        NavigationLink("T\(w.num.int) · \(w.title.str)") { Cheatsheet(week: w.id.str).background(Theme.bg).navigationTitle("Ściąga").navigationBarTitleDisplayMode(.inline) }
                    }
                }
            }
        }
        .navigationTitle("Słowniczek i ściągi").navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $show) { GlossarySheet(week: "") }
    }
}

/// Elementy wyglądu w jednym miejscu, do sprawdzenia kontrastu i czytelności.
private struct PatternsScreen: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        Page(title: "Wzorce") {
            SectionTitle("Kolory")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 100))], alignment: .leading) {
                ForEach([("karta", Theme.panel), ("tło 2", Theme.panel2), ("tekst", Theme.text), ("drugorzędny", Theme.muted), ("dobrze", Theme.ok), ("błąd", Theme.err), ("uwaga", Theme.warn)], id: \.0) { n, c in
                    VStack(alignment: .leading) { RoundedRectangle(cornerRadius: 8).fill(c).stroke(Theme.border2).frame(height: 36); Text(n).font(.footnote) }
                }
                ForEach(Array(model.meta.stage_colors.strings.enumerated()), id: \.offset) { i, c in Chip(text: "Etap \(i)", color: Theme.tone(c)) }
            }
            SectionTitle("Tekst")
            RichText("Zażółć gęślą jaźń. Rozróżnienie znaków: 0O 1lI. Kod w linii: `nmap -sV -p- 10.0.0.5`.")
            CodeBox(text: "$ nmap -sV -p- 10.10.10.5", copy: "nmap -sV -p- 10.10.10.5", label: "komenda")
            SectionTitle("Przyciski")
            Button("Główny") {}.buttonStyle(.primary)
            Button("Drugorzędny") {}.buttonStyle(.secondary)
            Button("Nieaktywny") {}.buttonStyle(.primary).disabled(true)
            SectionTitle("Postęp i informacja")
            Bar(value: 0.12, label: "Kurs")
            Banner(icon: "🌙", title: "Kończysz na dziś?", text: "Tak wygląda krótka informacja.")
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}
