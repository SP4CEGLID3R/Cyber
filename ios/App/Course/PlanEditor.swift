import CQCore
import SwiftUI
import UniformTypeIdentifiers

/// Roboczy plan: elementy wskazywane identyfikatorami, zapis chwilę po zmianie i przy wyjściu.
@Observable
final class PlanDraft {
    private static let levels = ["stages", "weeks", "days", "steps"]
    private(set) var plan: JSON = .null
    private(set) var done: [String: Set<String>] = [:]
    private(set) var status = ""
    private var dirty = false
    /// Plan, od którego wyszedł szkic; zapis nakłada tylko różnice.
    private var base: JSON = .null
    private var pending: Task<Void, Never>?
    private var running: Task<Void, Never>?
    let model: AppModel

    init(model: AppModel) { self.model = model }

    func load() async {
        do {
            let r = try await model.get("/api/plan")
            guard !dirty else { return }
            plan = r.plan
            base = plan
            done = r.done.obj.mapValues { Set($0.strings) }
        } catch { model.fail(error) }
    }

    /// Element planu: [etap, tydzień, dzień, krok]; pusta ścieżka to cały plan.
    func node(_ ids: [String]) -> Binding<JSON> {
        Binding(get: { Self.find(self.plan, ids[...], 0) }, set: { v in
            guard !Self.find(self.plan, ids[...], 0).isNull else { return } // element już usunięty
            self.plan = Self.put(self.plan, ids[...], 0, v)
            self.touch()
        })
    }

    private static func find(_ j: JSON, _ ids: ArraySlice<String>, _ level: Int) -> JSON {
        guard let id = ids.first else { return j }
        return find(j[levels[level]].arr.first { $0.id.str == id } ?? .null, ids.dropFirst(), level + 1)
    }

    private static func put(_ j: JSON, _ ids: ArraySlice<String>, _ level: Int, _ v: JSON) -> JSON {
        guard let id = ids.first else { return v }
        var out = j, list = j[levels[level]].arr
        if let i = list.firstIndex(where: { $0.id.str == id }) { list[i] = put(list[i], ids.dropFirst(), level + 1, v) }
        out[levels[level]] = .array(list)
        return out
    }

    func isDone(_ kind: String, _ id: String) -> Bool { done[kind]?.contains(id) == true }

    /// Odhaczenie wymaga, żeby silnik znał już element, dlatego najpierw zapis planu.
    func mark(_ kind: String, _ id: String, _ on: Bool) async {
        await flush()
        let url = ["steps": "/api/steps/", "days": "/api/days/", "exam": "/api/exam/"][kind]! + Words.enc(id)
        if await model.attempt("POST", url, ["done": .bool(on)]) != nil { await load() }
    }

    private func touch() {
        dirty = true
        status = "…"
        pending?.cancel()
        pending = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            await self?.save()
        }
    }

    func flush() async { pending?.cancel(); await save() }

    private func save() async {
        await running?.value
        guard dirty else { return }
        let job = Task {
            dirty = false
            let now = plan
            do {
                let r = try await model.call("POST", "/x/plan-save", ["plan": now, "base": base])
                base = now
                if !r.plan.isNull, !dirty { plan = r.plan; base = plan } // w międzyczasie doszły zmiany z konta
                status = dirty ? "…" : "zapisano ✓"
            } catch { dirty = true; status = "⚠ nie zapisano"; model.fail(error) }
        }
        running = job
        await job.value
    }

    func nextNumber(_ values: [Int]) -> Int { (values.max() ?? -1) + 1 }
    var weekNumbers: [Int] { plan.stages.arr.flatMap { $0.weeks.arr.map(\.num.int) } }
}

/// Usuwanie i przestawianie listy pod jednym kluczem obiektu.
private extension Binding where Value == JSON {
    func remove(_ key: String, _ at: IndexSet) { var a = wrappedValue[key].arr; a.remove(atOffsets: at); wrappedValue[key] = .array(a) }
    func remove(_ key: String, id: String) { wrappedValue[key] = .array(wrappedValue[key].arr.filter { $0.id.str != id }) }
    func move(_ key: String, _ from: IndexSet, _ to: Int) { var a = wrappedValue[key].arr; a.move(fromOffsets: from, toOffset: to); wrappedValue[key] = .array(a) }
    func append(_ key: String, _ v: JSON) { wrappedValue[key] = .array(wrappedValue[key].arr + [v]) }
}

struct PlanItem: Identifiable {
    let id: String, json: JSON
    init(_ j: JSON) { id = j.id.str; json = j }
}

struct PlanEditor: View {
    @Environment(AppModel.self) private var model
    @State private var draft: PlanDraft?
    @State private var importing = false
    @State private var shared: SharedFile?

    var body: some View {
        Group {
            if let draft, !draft.plan.isNull { list(draft) } else { ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity) }
        }
        .background(Theme.bg)
        .navigationTitle("Edycja planu").navigationBarTitleDisplayMode(.inline)
        .task {
            if draft == nil { draft = PlanDraft(model: model); model.planDraft = draft }
            await draft?.load()
        }
        .onDisappear { let d = draft; Task { await d?.flush() } }
        .sheet(isPresented: $importing) { PlanImport { Task { await draft?.load() } } }
        .sheet(item: $shared) { ShareSheet(url: $0.url) }
    }

    private func list(_ d: PlanDraft) -> some View {
        let root = d.node([])
        return List {
            Section {
                ForEach(d.plan.stages.arr.map(PlanItem.init)) { s in
                    NavigationLink { StageEditor(draft: d, path: [s.id]) } label: {
                        VStack(alignment: .leading) {
                            Text("Etap \(s.json.num.int)").font(.footnote.weight(.semibold)).foregroundStyle(Theme.tone(s.json.color.str))
                            Text(s.json.title.str)
                        }
                        .frame(minHeight: 44)
                    }
                }
                .onMove { root.move("stages", $0, $1) }
                Button("Dodaj etap", systemImage: "plus") {
                    let n = d.nextNumber(d.plan.stages.arr.map(\.num.int)), colors = model.meta.stage_colors.strings
                    root.append("stages", ["id": .string(newId("e")), "num": .int(n), "title": "Nowy etap", "color": .string(colors.isEmpty ? "#00e5ff" : colors[n % colors.count]),
                                           "boss": "Nowy boss", "materials": [], "exam": [], "weeks": []])
                }
            } header: { Text("Etapy") } footer: { Text("Zmiany zapisują się same. \(d.status)") }
            Section {
                NavigationLink("Materiały „zawsze” (wszystkie etapy)") { MaterialsEditor(draft: d, path: [], key: "always_materials", title: "Materiały „zawsze”") }
                Button("Importuj plan (Markdown, JSON)", systemImage: "square.and.arrow.down") { Task { await d.flush(); importing = true } }
                Button("Eksportuj Markdown", systemImage: "square.and.arrow.up") { export(d) { try await Export.planMarkdown(model) } }
                Button("Eksportuj JSON", systemImage: "square.and.arrow.up") { export(d) { try await Export.planJSON(model) } }
            }
        }
        .toolbar { EditButton() }
    }

    private func export(_ d: PlanDraft, _ make: @escaping () async throws -> SharedFile) {
        Task { await d.flush(); do { shared = try await make() } catch { model.fail(error) } }
    }
}

private struct StageEditor: View {
    let draft: PlanDraft
    let path: [String]
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var confirm = false
    @State private var naming = false
    @State private var topic = ""

    var body: some View {
        let s = draft.node(path), v = s.wrappedValue
        Form {
            Section("Etap") {
                TextField("Tytuł etapu", text: s.text("title"), axis: .vertical)
                Stepper("Numer: \(v.num.int)", value: s.number("num"), in: 0...99)
                ColorPicker("Kolor etapu", selection: Binding(get: { Color(hex: String(v.color.str.dropFirst())) }, set: { s.wrappedValue.color = .string(hex($0)) }), supportsOpacity: false)
            }
            Section {
                ForEach(v.weeks.arr.map(PlanItem.init)) { w in
                    NavigationLink { WeekEditor(draft: draft, path: path + [w.id]) } label: { VStack(alignment: .leading) { Text("Tydzień \(w.json.num.int)").font(.footnote).foregroundStyle(Theme.muted); Text(w.json.title.str) }.frame(minHeight: 44) }
                }
                .onMove { s.move("weeks", $0, $1) }
                Button("Dodaj tydzień z szablonu", systemImage: "plus") { topic = v.weeks.arr.last?.title.str ?? "Nowy temat"; naming = true }
                Button("Dodaj pusty tydzień", systemImage: "plus") {
                    s.append("weeks", ["id": .string(newId("t")), "num": .int(draft.nextNumber(draft.weekNumbers)), "title": "Nowy tydzień", "can_do": "", "days": []])
                }
            } header: { Text("Tygodnie (\(v.weeks.arr.count))") }
            BossSection(draft: draft, path: path)
            Section { NavigationLink("Materiały etapu (\(v.materials.arr.count))") { MaterialsEditor(draft: draft, path: path, key: "materials", title: "Materiały etapu") } }
            Section { Button("Usuń etap", role: .destructive) { confirm = true } }
        }
        .navigationTitle("Etap \(v.num.int)").navigationBarTitleDisplayMode(.inline)
        .toolbar { EditButton() }
        .alert("Temat nowego tygodnia", isPresented: $naming) {
            TextField("Temat", text: $topic)
            Button("Dodaj") {
                Task {
                    if let w = await model.attempt("GET", "/api/plan/template-week?num=\(draft.nextNumber(draft.weekNumbers))&topic=\(Words.enc(topic))") { s.append("weeks", w) }
                }
            }
            Button("Anuluj", role: .cancel) {}
        }
        .confirmationDialog("Usunąć etap „\(v.title.str)” razem z \(v.weeks.arr.count) tygodniami?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Usuń", role: .destructive) { draft.node([]).remove("stages", id: path[0]); dismiss() }
        }
    }

    private func hex(_ c: Color) -> String {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        UIColor(c).getRed(&r, green: &g, blue: &b, alpha: &a)
        return "#" + [r, g, b].map { String(format: "%02x", Int((min(1, max(0, $0)) * 255).rounded())) }.joined()
    }
}

/// Sprawdzian etapu jako walka z bossem.
private struct BossSection: View {
    let draft: PlanDraft
    let path: [String]

    var body: some View {
        let s = draft.node(path), exam = s.wrappedValue.exam.arr
        let hit = exam.count { draft.isDone("exam", $0.id.str) }
        Section {
            TextField("Imię bossa", text: s.text("boss"))
            ForEach(exam.map(PlanItem.init)) { q in
                HStack(alignment: .firstTextBaseline) {
                    CheckButton(on: draft.isDone("exam", q.id), label: "Zadanie zaliczone") { on in await draft.mark("exam", q.id, on) }
                    TextField("Treść zadania", text: Binding(get: { q.json["text"].str }, set: { t in
                        var a = s.wrappedValue.exam.arr
                        if let i = a.firstIndex(where: { $0.id.str == q.id }), a[i]["text"].str != t { a[i]["text"] = .string(t); s.wrappedValue.exam = .array(a) }
                    }), axis: .vertical)
                }
            }
            .onMove { s.move("exam", $0, $1) }
            .onDelete { s.remove("exam", $0) }
            Button("Dodaj punkt", systemImage: "plus") { s.append("exam", ["id": .string(newId("q")), "text": "Nowy punkt sprawdzianu"]) }
        } header: { Text("Sprawdzian etapu · walka z bossem") } footer: {
            Text(exam.isEmpty ? "" : hit == exam.count ? "💀 Pokonany" : "Zostało życia: \(exam.count - hit)/\(exam.count)")
        }
    }
}

struct CheckButton: View {
    let on: Bool
    let label: String
    let action: (Bool) async -> Void
    @State private var busy = false
    var body: some View {
        Button { busy = true; Task { await action(!on); busy = false } } label: {
            Image(systemName: on ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(on ? Theme.ok : Theme.muted).frame(width: 44, height: 44).contentShape(.rect)
        }
        .buttonStyle(.plain).disabled(busy)
        .accessibilityLabel(label).accessibilityValue(on ? "tak" : "nie").accessibilityAddTraits(.isToggle)
    }
}

private struct MaterialsEditor: View {
    let draft: PlanDraft
    let path: [String]
    let key: String
    let title: String

    var body: some View {
        let s = draft.node(path)
        List {
            ForEach(Array(s.wrappedValue[key].arr.enumerated()), id: \.offset) { i, m in
                Section {
                    TextField("Nazwa", text: field(s, i, "title"))
                    TextField("https://…", text: field(s, i, "url")).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    Toggle("Płatne", isOn: Binding(get: { m.paid.isOn }, set: { v in s.wrappedValue[key][i].paid = .bool(v) }))
                    if m.url.str.count > 8 { ExternalLink(title: "Otwórz", url: m.url.str) }
                    Button("Usuń", role: .destructive) { s.remove(key, IndexSet(integer: i)) }
                }
            }
            Button("Dodaj link", systemImage: "plus") { s.append(key, ["title": "", "url": "https://"]) }
        }
        .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }

    private func field(_ s: Binding<JSON>, _ i: Int, _ k: String) -> Binding<String> {
        Binding(get: { s.wrappedValue[key][i][k].str }, set: { if $0 != s.wrappedValue[key][i][k].str { s.wrappedValue[key][i][k] = .string($0) } })
    }
}

private struct WeekEditor: View {
    let draft: PlanDraft
    let path: [String]
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var confirm = false

    static let weekdays = ["pon", "wt", "sr", "czw", "pt", "sob", "ndz"]

    var body: some View {
        let w = draft.node(path), v = w.wrappedValue
        Form {
            Section("Tydzień") {
                TextField("Tytuł tygodnia", text: w.text("title"), axis: .vertical)
                Stepper("Numer: \(v.num.int)", value: w.number("num"), in: 0...999)
                TextField("Co umiem po tym tygodniu? (własnymi słowami)", text: w.text("can_do"), axis: .vertical).lineLimit(2...6)
            }
            Section("Dni") {
                ForEach(v.days.arr.map(PlanItem.init)) { d in
                    NavigationLink { DayEditor(draft: draft, path: path + [d.id]) } label: {
                        VStack(alignment: .leading) {
                            Text("\(model.meta.weekday_labels[d.json.weekday.str].str) · \(model.meta.day_types[d.json.type.str].label.str) · \(d.json.steps.arr.reduce(0) { $0 + $1.minutes.int }) min").font(.footnote).foregroundStyle(Theme.muted)
                            Text(d.json.title.str)
                        }
                        .frame(minHeight: 44)
                    }
                }
                .onMove { w.move("days", $0, $1) }
                Menu("Dodaj dzień", systemImage: "plus") {
                    ForEach(model.meta.day_types.obj.keys.sorted(), id: \.self) { k in
                        Button("\(model.meta.day_types[k].icon.str) \(model.meta.day_types[k].label.str)") { add(k, w) }
                    }
                }
            }
            Section { Button("Usuń tydzień", role: .destructive) { confirm = true } }
        }
        .navigationTitle("Tydzień \(v.num.int)").navigationBarTitleDisplayMode(.inline)
        .toolbar { EditButton() }
        .confirmationDialog("Usunąć tydzień \(v.num.int) „\(v.title.str)”?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Usuń", role: .destructive) { draft.node(Array(path.dropLast())).remove("weeks", id: path.last!); dismiss() }
        }
    }

    private func add(_ type: String, _ w: Binding<JSON>) {
        let used = Set(w.wrappedValue.days.arr.map(\.weekday.str))
        let wd = Self.weekdays.first { !used.contains($0) } ?? ""
        Task {
            if let d = await model.attempt("GET", "/api/plan/template-day?weekday=\(wd)&type=\(Words.enc(type))&topic=\(Words.enc(w.wrappedValue.title.str))") { w.append("days", d) }
        }
    }
}

private struct DayEditor: View {
    let draft: PlanDraft
    let path: [String]
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var confirm = false
    @State private var lesson = false

    var body: some View {
        let d = draft.node(path), v = d.wrappedValue, id = path.last!
        Form {
            Section("Dzień") {
                TextField("Tytuł dnia", text: d.text("title"), axis: .vertical)
                Picker("Dzień tygodnia", selection: d.text("weekday")) {
                    Text("—").tag("")
                    ForEach(WeekEditor.weekdays, id: \.self) { Text(model.meta.weekday_labels[$0].str).tag($0) }
                }
                Picker("Typ dnia", selection: d.text("type")) {
                    ForEach(model.meta.day_types.obj.keys.sorted(), id: \.self) { Text("\(model.meta.day_types[$0].icon.str) \(model.meta.day_types[$0].label.str)").tag($0) }
                }
                Toggle("Dzień ukończony", isOn: Binding(get: { draft.isDone("days", id) }, set: { on in Task { await draft.mark("days", id, on) } }))
            }
            Section("Kroki") {
                ForEach(v.steps.arr.map(PlanItem.init)) { s in
                    HStack {
                        CheckButton(on: draft.isDone("steps", s.id), label: "Krok zrobiony") { on in await draft.mark("steps", s.id, on) }
                        NavigationLink { StepEditor(draft: draft, path: path + [s.id]) } label: {
                            VStack(alignment: .leading) { Text(s.json["text"].str); Text("\(s.json.type.str) · \(s.json.minutes.int) min").font(.footnote).foregroundStyle(Theme.muted) }
                        }
                    }
                }
                .onMove { d.move("steps", $0, $1) }
                .onDelete { d.remove("steps", $0) }
                Button("Dodaj krok", systemImage: "plus") {
                    d.append("steps", ["id": .string(newId("k")), "text": "Nowy krok", "minutes": 25, "type": "blok", "link": "", "note": "", "what": ""])
                }
            }
            Section {
                Button("Otwórz lekcję", systemImage: "book") { Task { await draft.flush(); model.open(.lesson(day: id)) } }
                Button("Zacznij sesję z timerem", systemImage: "play") { Task { await draft.flush(); await model.startSession(id); model.open(.lesson(day: id)) } }
                Button(v.lesson_md.isOn ? "Edytuj treść lekcji (Twoja wersja)" : "Edytuj treść lekcji", systemImage: "pencil") { Task { await draft.flush(); lesson = true } }
            }
            Section { Button("Usuń dzień", role: .destructive) { confirm = true } }
        }
        .navigationTitle(model.meta.weekday_labels[v.weekday.str].str).navigationBarTitleDisplayMode(.inline)
        .toolbar { EditButton() }
        .sheet(isPresented: $lesson) { LessonEditor(dayId: id, title: v.title.str) { Task { await draft.load() } } }
        .confirmationDialog("Usunąć dzień „\(v.title.str)”?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Usuń", role: .destructive) { draft.node(Array(path.dropLast())).remove("days", id: id); dismiss() }
        }
    }
}

private struct StepEditor: View {
    let draft: PlanDraft
    let path: [String]
    @Environment(AppModel.self) private var model
    @State private var hint = ""

    var body: some View {
        let s = draft.node(path), v = s.wrappedValue
        Form {
            Section { TextField("Treść kroku", text: s.text("text"), axis: .vertical) }
            Section {
                Picker("Typ kroku", selection: s.text("type")) { ForEach(model.meta.step_types.strings, id: \.self) { Text($0).tag($0) } }
                Stepper("Czas: \(v.minutes.int) min", value: s.number("minutes"), in: 0...600, step: 5)
            }
            if v.type.str == "blok" {
                Section { TextField("Co konkretnie robię?", text: s.text("what"), axis: .vertical).lineLimit(1...6) } footer: { Text(hint) }
            }
            Section {
                TextField("Link (opcjonalnie)", text: s.text("link")).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                TextField("Notatka (opcjonalnie)", text: s.text("note"), axis: .vertical)
            }
        }
        .navigationTitle("Krok").navigationBarTitleDisplayMode(.inline)
        .task {
            let type = draft.node(Array(path.prefix(3))).wrappedValue.type.str, topic = draft.node(Array(path.prefix(2))).wrappedValue.title.str
            hint = (try? await model.get("/api/hints?day_type=\(Words.enc(type))&topic=\(Words.enc(topic))"))?.blok.str ?? ""
        }
    }
}

/// Treść lekcji w Markdownie: własna wersja zastępuje domyślną, którą zawsze można przywrócić.
private struct LessonEditor: View {
    let dayId: String
    let title: String
    let onSave: () -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var info: JSON = .null
    @State private var restore = false

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 0) {
                if !info.isNull {
                    Text(info.custom.isOn ? "To Twoja wersja lekcji." : info.has_default.isOn ? "To lekcja domyślna. Po zapisaniu stanie się Twoją wersją." : "Ten dzień nie ma jeszcze treści.").font(.footnote).foregroundStyle(Theme.muted).padding(.horizontal, 16).padding(.top, 8)
                    PlainEditor(text: $text, label: "Treść lekcji (Markdown)", mono: true)
                } else { ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity) }
            }
            .background(Theme.bg)
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Zapisz") { save(text) }.disabled(info.isNull) }
                if info.custom.isOn, info.has_default.isOn { ToolbarItem(placement: .bottomBar) { Button("Przywróć domyślną", role: .destructive) { restore = true } } }
            }
            .confirmationDialog("Przywrócić lekcję domyślną?", isPresented: $restore, titleVisibility: .visible) { Button("Przywróć", role: .destructive) { save("") } }
        }
        .interactiveDismissDisabled()
        .foregroundStyle(Theme.text)
        .task { do { info = try await model.get("/api/lesson/\(Words.enc(dayId))"); text = info.markdown.str } catch { model.fail(error); dismiss() } }
    }

    private func save(_ md: String) {
        Task { if await model.attempt("PUT", "/api/lesson/\(Words.enc(dayId))", ["markdown": .string(md)]) != nil { onSave(); dismiss() } }
    }
}

/// Import planu: najpierw podgląd, co się zmieni, dopiero potem zapis.
private struct PlanImport: View {
    let onDone: () -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var json = false
    @State private var text = ""
    @State private var info = ""
    @State private var whole = false
    @State private var valid = false
    @State private var file = false
    @State private var confirm = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Format", selection: $json) { Text("Markdown").tag(false); Text("JSON").tag(true) }.pickerStyle(.segmented).controlSize(.large)
                    Button("Wybierz plik", systemImage: "folder") { file = true }
                } footer: { Text(json ? "Cały plan albo wybrane tygodnie w formacie eksportu." : "Nagłówek „## Tydzień N”, pod nim „### Pon”, „### Wt”…, kroki „- [ ] tekst (25 min) [link]”.") }
                Section("Treść") { TextField("Wklej plan", text: $text, axis: .vertical).lineLimit(6...16).font(.callout.monospaced()).autocorrectionDisabled().textInputAutocapitalization(.never) }
                if !info.isEmpty { Section { Text(info).foregroundStyle(valid ? Theme.text : Theme.err); if whole { Text("Uwaga: import zastąpi cały plan.").foregroundStyle(Theme.warn) } } }
            }
            .navigationTitle("Import planu").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Importuj") { if whole { confirm = true } else { apply() } }.disabled(!valid) }
            }
            .task(id: "\(json)\(text)") {
                valid = false
                guard !text.isEmpty else { info = ""; return }
                try? await Task.sleep(for: .milliseconds(400))
                guard !Task.isCancelled else { return }
                do {
                    let r = try await send(false)
                    whole = r.kind.str == "plan"; info = describe(r); valid = true
                } catch { if !Task.isCancelled { whole = false; info = error.localizedDescription } }
            }
            .fileImporter(isPresented: $file, allowedContentTypes: [.json, .plainText, UTType(filenameExtension: "md") ?? .plainText]) { r in
                do {
                    let f = try PickedFiles.read([try r.get()])[0]
                    json = f.name.str.lowercased().hasSuffix(".json"); text = f["text"].str
                } catch { model.fail(error) }
            }
            .confirmationDialog("To zastąpi CAŁY plan. Kontynuować?", isPresented: $confirm, titleVisibility: .visible) { Button("Zastąp plan", role: .destructive, action: apply) }
        }
        .foregroundStyle(Theme.text)
    }

    private func send(_ now: Bool) async throws -> JSON {
        json ? try await model.post("/api/import/json", ["data": .string(text), "apply": .bool(now)]) : try await model.post("/api/import/markdown", ["text": .string(text), "apply": .bool(now)])
    }

    private func describe(_ r: JSON) -> String {
        if r.kind.str == "plan" { return "Cały plan: \(r.result[0].stages.int) etapów, \(r.result[0].weeks.int) tygodni" }
        return r.result.arr.map { "Tydzień \($0.num.int)\($0.created.isOn ? " (nowy)" : ""): \($0.days.int) dni, \($0.steps.int) kroków" }.joined(separator: "\n")
    }

    private func apply() {
        Task {
            do {
                if whole { try model.safetyCopy() }
                let r = try await send(true)
                model.toast = Toast(text: "Zaimportowano: \(describe(r))")
                onDone(); dismiss()
            } catch { model.fail(error) }
        }
    }
}
