import CQCore
import SwiftUI
import UniformTypeIdentifiers

enum NotesRoute: Hashable { case folder(String), note(String) }

struct NotesView: View {
    @Environment(AppModel.self) private var model
    @State private var path: [NotesRoute] = []
    @State private var query = ""
    @State private var creating = false
    /// Dopiero co utworzona notatka: otwiera się do pisania, a nie do czytania.
    @State private var fresh = ""
    @State private var importing = false
    @State private var naming = false
    @State private var folderName = ""
    @State private var shared: SharedFile?

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if query.trimmingCharacters(in: .whitespaces).isEmpty { FolderList(path: "") { openTag($0) } } else { SearchResults(query: query) }
            }
            .searchable(text: $query, prompt: "Szukaj w notatkach albo #tag")
            .navigationTitle("Notatki")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("Więcej", systemImage: "ellipsis.circle") {
                        Button("Nowy folder", systemImage: "folder.badge.plus") { folderName = ""; naming = true }
                        Button("Importuj notatki", systemImage: "square.and.arrow.down") { importing = true }
                        Button("Eksportuj notatki (ZIP)", systemImage: "square.and.arrow.up") { Task { do { shared = try await Export.notes(model) } catch { model.fail(error) } } }
                    }
                }
                ToolbarItem(placement: .topBarTrailing) { Button("Nowa notatka", systemImage: "square.and.pencil") { creating = true }.accessibilityIdentifier("new-note") }
            }
            .navigationDestination(for: NotesRoute.self) { r in
                switch r {
                case .folder(let p): FolderList(path: p) { openTag($0) }.navigationTitle((p as NSString).lastPathComponent)
                case .note(let p): NoteScreen(path: p, fresh: p == fresh, tag: openTag) { new in
                    if let new { replace(p, new) } else if path.last == .note(p) { path.removeLast() }
                } open: { path.append(.note($0)) }
                }
            }
        }
        .foregroundStyle(Theme.text)
        .sheet(isPresented: $creating) { NewNote(folder: currentFolder) { fresh = $0; path.append(.note($0)) } }
        .sheet(isPresented: $importing) { NotesImport() }
        .sheet(item: $shared) { ShareSheet(url: $0.url) }
        .alert("Nowy folder", isPresented: $naming) {
            TextField("np. 50-Narzedzia", text: $folderName)
            Button("Utwórz") { let n = folderName; Task { await model.attempt("POST", "/api/notes/folder", ["path": .string(currentFolder.isEmpty ? n : "\(currentFolder)/\(n)")]) } }
            Button("Anuluj", role: .cancel) {}
        }
        .onChange(of: model.openNote, initial: true) { _, p in
            guard let p else { return }
            model.openNote = nil
            query = ""
            path = [.note(p)]
        }
    }

    private var currentFolder: String { if case .folder(let p)? = path.last { return p }; return "" }
    private func openTag(_ t: String) { path = []; query = "#\(t)" }
    private func replace(_ old: String, _ new: String) { if let i = path.lastIndex(of: .note(old)) { path[i] = .note(new) } }
}

private struct NoteNode: Identifiable {
    let id: String, name: String, isDir: Bool, mtime: Double, children: [NoteNode]
    init(_ j: JSON) {
        id = j.path.str; name = j.name.str; isDir = j.type.str == "dir"; mtime = j.mtime.dbl
        children = j.children.arr.map(NoteNode.init)
    }
    func find(_ path: String) -> NoteNode? {
        if id == path { return self }
        for c in children where c.isDir && (path == c.id || path.hasPrefix(c.id + "/")) { if let f = c.find(path) { return f } }
        return nil
    }
    var files: Int { children.reduce(0) { $0 + ($1.isDir ? $1.files : 1) } }
}

private struct FolderList: View {
    let path: String
    let onTag: (String) -> Void

    var body: some View {
        Load(url: "/api/notes/tree") { t in
            let node = NoteNode(t.tree).find(path)
            List {
                if path.isEmpty { TagStrip(onTag: onTag).listRowInsets(EdgeInsets()).listRowBackground(Color.clear) }
                ForEach(node?.children ?? []) { c in
                    NavigationLink(value: c.isDir ? NotesRoute.folder(c.id) : .note(c.id)) {
                        HStack {
                            Image(systemName: c.isDir ? "folder" : "doc.text").foregroundStyle(Theme.muted).accessibilityHidden(true)
                            VStack(alignment: .leading) {
                                Text(c.name)
                                if !c.isDir { Text(Date(timeIntervalSince1970: c.mtime).formatted(.dateTime.day().month().hour().minute())).font(.footnote).foregroundStyle(Theme.muted) }
                            }
                            Spacer()
                            if c.isDir { Text("\(c.files)").font(.footnote.monospacedDigit()).foregroundStyle(Theme.muted).accessibilityLabel("\(c.files) notatek") }
                        }
                        .frame(minHeight: 44)
                    }
                    .listRowBackground(Theme.panel)
                }
                if node?.children.isEmpty != false { Text("Pusto. Notatki z lekcji też pojawią się tutaj.").foregroundStyle(Theme.muted).listRowBackground(Color.clear) }
            }
            .scrollContentBackground(.hidden)
        }
        .background(Theme.bg)
    }
}

private struct TagStrip: View {
    let onTag: (String) -> Void
    var body: some View {
        Load(url: "/api/notes/tags") { t in
            ScrollView(.horizontal) {
                HStack {
                    ForEach(Array(t.tags.arr.prefix(40).enumerated()), id: \.offset) { _, x in
                        Button("#\(x.tag.str)") { onTag(x.tag.str) }.font(.callout).buttonStyle(.tag)
                    }
                }
                .padding(.horizontal, 4)
            }
            .scrollIndicators(.hidden)
        }
        .frame(minHeight: 0)
    }
}

private struct SearchResults: View {
    let query: String
    @State private var settled = ""
    var body: some View {
        Group {
            if settled.isEmpty { Color.clear } else {
                Load(url: "/api/notes/search?q=\(Words.enc(settled))") { r in
                    if r.results.arr.isEmpty { ContentUnavailableView.search(text: settled) } else {
                        List(Array(r.results.arr.enumerated()), id: \.offset) { _, x in
                            NavigationLink(value: NotesRoute.note(x.path.str)) {
                                VStack(alignment: .leading, spacing: 4) { Text(x.name.str).bold(); Text(x.snippet.str).font(.footnote).foregroundStyle(Theme.muted).lineLimit(3) }.frame(minHeight: 44)
                            }
                            .listRowBackground(Theme.panel)
                        }
                        .scrollContentBackground(.hidden)
                    }
                }
                .id(settled)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.bg)
        .task(id: query) {
            try? await Task.sleep(for: .milliseconds(250))
            if !Task.isCancelled { settled = query.trimmingCharacters(in: .whitespaces) }
        }
    }
}

/// Treść notatki z autozapisem. Zapis podaje wersję wyjściową, więc zmiana z konta nigdy nie zostanie nadpisana.
@Observable
final class NoteFile {
    var text = "" { didSet { if text != oldValue, loaded { schedule() } } }
    private(set) var loaded = false
    private(set) var error = ""
    private(set) var status = ""
    private(set) var tags: [String] = []
    private(set) var planDay = ""
    private(set) var path: String
    private var base = ""
    private var saving = false
    private var pending: Task<Void, Never>?
    private let model: AppModel

    init(model: AppModel, path: String) { self.model = model; self.path = path }

    func load() async {
        do {
            let r = try await model.get("/api/notes/file?path=\(Words.enc(path))")
            guard !loaded || text == base else { return }
            take(r)
        } catch { if !loaded { self.error = error.localizedDescription } }
    }

    private func take(_ r: JSON) {
        base = r.content.str
        loaded = false
        text = base
        loaded = true
        meta(r)
    }

    private func meta(_ r: JSON) { tags = r.tags.strings; planDay = r.plan_day.str }

    private func schedule() {
        guard text != base else { return }
        status = "…"
        pending?.cancel()
        pending = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            await self?.save()
        }
    }

    func save() async {
        guard loaded, !saving, text != base else { return }
        saving = true
        defer { saving = false }
        while text != base {
            let now = text
            do {
                let r = try await model.call("POST", "/x/note-save", ["path": .string(path), "content": .string(now), "base": .string(base)])
                base = now
                meta(r)
                status = "zapisano ✓"
                if r.copy.isOn { model.toast = Toast(text: "Druga wersja tej notatki została obok: \(r.copy.str)") }
            } catch { status = "⚠ nie zapisano"; model.fail(error); return }
        }
    }

    func rename(_ new: String) async -> String? {
        await save()
        guard let r = await model.attempt("POST", "/api/notes/rename", ["old": .string(path), "new": .string(new)]) else { return nil }
        path = r.path.str
        return path
    }

    func link(_ day: String) async {
        await save()
        if let r = await model.attempt("POST", "/api/notes/link", ["path": .string(path), "day_id": .string(day)]) { take(r) }
    }

    func delete() async -> Bool {
        pending?.cancel()
        guard await model.attempt("POST", "/api/notes/delete", ["path": .string(path)]) != nil else { return false }
        loaded = false
        return true
    }
}

private struct NoteScreen: View {
    let path: String
    let fresh: Bool
    let tag: (String) -> Void
    /// Nowa ścieżka po zmianie nazwy albo nil po usunięciu.
    let moved: (String?) -> Void
    let open: (String) -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scene
    @Environment(\.openURL) private var openURL
    @State private var note: NoteFile?
    @State private var editing = false
    @State private var renaming = false
    @State private var newName = ""
    @State private var linking = false
    @State private var deleting = false

    var body: some View {
        Group {
            if let note, note.loaded { if editing { editor(note) } else { reader(note) } } else if let note, !note.error.isEmpty {
                ContentUnavailableView("Nie ma tej notatki", systemImage: "doc.questionmark", description: Text(note.error))
            } else { ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity) }
        }
        .background(Theme.bg)
        .navigationTitle((path as NSString).deletingPathExtension.components(separatedBy: "/").last ?? path).navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let note, note.loaded {
                ToolbarItem(placement: .topBarTrailing) { Text(note.status).font(.footnote).foregroundStyle(Theme.muted) }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("Więcej", systemImage: "ellipsis.circle") {
                        Button("Zmień nazwę lub folder", systemImage: "folder") { newName = path; renaming = true }
                        Button("Powiąż z dniem planu", systemImage: "link") { linking = true }
                        if !note.planDay.isEmpty { Button("Otwórz lekcję", systemImage: "book") { Task { await note.save(); model.open(.lesson(day: note.planDay)) } } }
                        ShareLink(item: note.text)
                        Button("Do kosza", systemImage: "trash", role: .destructive) { deleting = true }
                    }
                }
                ToolbarItem(placement: .topBarTrailing) { Button(editing ? "Podgląd" : "Edytuj") { editing.toggle(); if !editing { Task { await note.save() } } }.accessibilityIdentifier("edit-note") }
            }
        }
        .task {
            if note == nil {
                let n = NoteFile(model: model, path: path)
                await n.load()
                note = n
                editing = fresh || Markdown.split(n.text).body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            }
        }
        .task(id: model.revision) { await note?.load() }
        .onChange(of: scene) { _, now in if now != .active { Task { await note?.save() } } }
        .onDisappear { let n = note; Task { await n?.save() } }
        .alert("Nazwa albo ścieżka", isPresented: $renaming) {
            TextField("Folder/Nazwa.md", text: $newName).textInputAutocapitalization(.never)
            Button("Zmień") { let n = newName.trimmingCharacters(in: .whitespaces); if !n.isEmpty, n != path { Task { if let p = await note?.rename(n) { moved(p) } } } }
            Button("Anuluj", role: .cancel) {}
        }
        .sheet(isPresented: $linking) { DayPicker(current: note?.planDay ?? "") { d in Task { await note?.link(d) } } }
        .confirmationDialog("Przenieść „\(path)” do kosza?", isPresented: $deleting, titleVisibility: .visible) {
            Button("Przenieś", role: .destructive) { Task { if await note?.delete() == true { moved(nil) } } }
        }
    }

    private func editor(_ n: NoteFile) -> some View {
        @Bindable var file = n
        return PlainEditor(text: $file.text, focus: true)
    }

    private func reader(_ n: NoteFile) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if !n.planDay.isEmpty { Button { model.open(.lesson(day: n.planDay)) } label: { Label { DayName(id: n.planDay) } icon: { Image(systemName: "link") }.font(.footnote).frame(minHeight: 44) } }
                if !n.tags.isEmpty {
                    ScrollView(.horizontal) { HStack { ForEach(n.tags, id: \.self) { t in Button("#\(t)") { tag(t) }.font(.footnote).buttonStyle(.tag) } } }.scrollIndicators(.hidden)
                }
                MarkdownView(text: n.text)
            }
            .padding(16)
        }
        .environment(\.openURL, OpenURLAction { url in
            guard url.scheme == "cqnote" else { openURL(url); return .handled }
            follow(String(url.absoluteString.dropFirst("cqnote:".count)).removingPercentEncoding ?? "")
            return .handled
        })
    }

    private func follow(_ name: String) {
        Task {
            guard let t = try? await model.get("/api/notes/tree") else { return }
            let want = name.lowercased().replacingOccurrences(of: ".md", with: "")
            func find(_ n: NoteNode) -> String? {
                for c in n.children {
                    if c.isDir { if let f = find(c) { return f } } else if c.name.lowercased() == want || c.id.lowercased().replacingOccurrences(of: ".md", with: "") == want { return c.id }
                }
                return nil
            }
            if let p = find(NoteNode(t.tree)) { open(p) } else { model.toast = Toast(text: "Brak notatki „\(name)”") }
        }
    }
}

private struct NewNote: View {
    let folder: String
    let created: (String) -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var template = "pusta"
    @State private var link = true
    @State private var target = ""
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            Form {
                TextField("Tytuł, np. TCP handshake", text: $title).focused($focused).submitLabel(.done).onSubmit(create).accessibilityIdentifier("note-title")
                Picker("Szablon", selection: $template) { ForEach(model.meta.templates.obj.keys.sorted(), id: \.self) { Text(model.meta.templates[$0].str).tag($0) } }
                Toggle("Powiąż z dzisiejszym dniem planu", isOn: $link)
                TextField("Folder (domyślny dla szablonu)", text: $target)
            }
            .navigationTitle("Nowa notatka").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Anuluj") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Utwórz", action: create).disabled(title.trimmingCharacters(in: .whitespaces).isEmpty) }
            }
            .onAppear { target = folder; focused = true }
        }
    }

    private func create() {
        guard !title.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        Task {
            let f = target.trimmingCharacters(in: .whitespaces)
            guard let r = await model.attempt("POST", "/api/notes/new", ["title": .string(title), "template": .string(template), "folder": f.isEmpty ? .null : .string(f), "plan_day": link ? model.summary.today_id : ""]) else { return }
            dismiss()
            created(r.path.str)
        }
    }
}

let importTypes: [UTType] = [.zip, .json, .plainText, .folder, UTType(filenameExtension: "md") ?? .plainText]

/// Import notatek. Nic nie jest nadpisywane: inna treść pod tą samą nazwą trafia obok jako „… (import).md”.
private struct NotesImport: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var picking = false
    @State private var busy = false
    @State private var result: JSON?
    @State private var ignored = 0
    @State private var error = ""

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Button("Wybierz ZIP, pliki .md albo folder", systemImage: "folder") { picking = true }.disabled(busy)
                } footer: { Text("Istniejące notatki zostają. Notatka o tej samej nazwie i innej treści trafi obok jako „… (import).md”.") }
                if busy { ProgressView() }
                if !error.isEmpty { ErrorLine(text: error) }
                if let result { ImportReport(result: result, ignored: ignored) }
            }
            .navigationTitle("Import notatek").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(result == nil ? "Anuluj" : "Gotowe") { dismiss() } } }
            .fileImporter(isPresented: $picking, allowedContentTypes: importTypes, allowsMultipleSelection: true) { r in run(r) }
        }
    }

    private func run(_ r: Result<[URL], any Error>) {
        busy = true; error = ""; result = nil
        Task {
            defer { busy = false }
            do {
                let urls = try r.get()
                let files = try await Task.detached { try PickedFiles.read(urls) }.value
                let c = try await model.call("POST", "/x/collect-notes", ["files": files])
                guard !c.files.arr.isEmpty || !c.dirs.arr.isEmpty else { error = "Nie znalazłem notatek .md w wybranych plikach."; return }
                ignored = c.ignored.int
                result = try await model.post("/api/notes/import", ["files": c.files, "dirs": c.dirs])
            } catch { self.error = error.localizedDescription }
        }
    }
}

struct ImportReport: View {
    let result: JSON
    let ignored: Int
    var body: some View {
        Section("Wynik") {
            LabeledContent("Nowe notatki", value: "\(result.added.arr.count)")
            LabeledContent("Bez zmian", value: "\(result.same.arr.count)")
            LabeledContent("Kopie „(import)”", value: "\(result.copies.arr.count)")
            LabeledContent("Pominięte", value: "\(result.skipped.arr.count + ignored)")
            ForEach(Array(result.copies.arr.prefix(50).enumerated()), id: \.offset) { _, c in Text("\(c.from.str) → \(c.to.str)").font(.footnote) }
            ForEach(Array(result.skipped.arr.prefix(50).enumerated()), id: \.offset) { _, c in Text("\(c.path.str): \(c.reason.str)").font(.footnote).foregroundStyle(Theme.muted) }
        }
    }
}
