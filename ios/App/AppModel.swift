import CQCore
import Foundation
import Observation
import SwiftUI
import UIKit

/// Zegar aplikacji. W wersji testowej (Debug) można ustawić godzinę zmienną CQ_NOW, żeby sprawdzić noc i ranek.
nonisolated enum AppClock {
    static let offset: TimeInterval = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["CQ_NOW"], let d = ISO8601DateFormatter().date(from: s) { return d.timeIntervalSinceNow }
        #endif
        return 0
    }()

    static var now: Date { Date(timeIntervalSinceNow: offset) }

    static func day(_ d: Date = AppClock.now) -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

enum AppTab: String, Hashable { case today, course, reviews, notes, progress }

/// Sesje na pełnym ekranie: jedna rzecz naraz, bez paska kart.
enum Focus: Hashable {
    case lesson(day: String, step: String? = nil, after: String? = nil)
    case reviews(limit: Int = 15, week: String = "")
    case warmup(day: String, step: String)
    case practice(day: String = "", week: String = "", title: String = "")
    case consolidate(day: String)
    case week(String)
    case evening
    case morning
}

struct Toast: Identifiable, Equatable {
    let id = UUID()
    var text: String
    var isError = false
}

/// Stan timera przeliczany z czasu startu, więc zgadza się też po zablokowaniu telefonu.
struct TimerState {
    let raw: JSON
    let at: Date

    var running: Bool { raw.running.isOn }
    var isSession: Bool { raw.mode.str == "session" && !raw.step.isNull }
    var dayId: String { raw.day_id.str }
    private func delta(_ now: Date) -> Double { running ? max(0, now.timeIntervalSince(at)) : 0 }
    func elapsed(_ now: Date) -> Double { raw.elapsed.dbl + delta(now) }
    func stepRemaining(_ now: Date) -> Double { raw.step_remaining.dbl - delta(now) }
    var label: String { isSession ? raw.step["text"].str : (raw.topic.str.isEmpty ? "nauka" : raw.topic.str) }
    /// To, co pokazuje zegar: w sesji ile zostało, w stoperze ile minęło.
    func shown(_ now: Date) -> Double { isSession ? stepRemaining(now) : elapsed(now) }
}

@Observable
final class AppModel {
    enum Phase: Equatable { case loading, ready, failed(String) }

    private(set) var phase = Phase.loading
    private(set) var summary: JSON = .null
    private(set) var meta: JSON = .null
    private(set) var timer: TimerState?
    /// Rośnie po każdej zmianie danych; ekrany na liście odświeżają się po jego wartości.
    private(set) var revision = 0
    var tab = AppTab.today
    var toast: Toast?
    /// Notatka do otwarcia w zakładce Notatki (np. z lekcji).
    var openNote: String?
    /// Dzień, dla którego otworzyć dziennik po sesji z timerem.
    var journalFor: JournalTarget?
    private(set) var focus: [Focus] = []
    /// Od tego miejsca stosu sesje leżą w osobnym oknie, nad otwartym arkuszem albo inną sesją (po dotknięciu powiadomienia).
    private var overFrom: Int?
    @ObservationIgnored private let over = OverWindow()
    /// Ile nagród było przed sesją wieczorną; tylko jej własne przepadają.
    @ObservationIgnored private var rewardsBeforeEvening = 0

    func sessions(over: Bool) -> [Focus] {
        let from = overFrom ?? focus.count
        return Array(over ? focus[from...] : focus[..<from])
    }
    /// Otwarte szkice: po zmianach z konta albo z wczytanej kopii odświeżają się, jeśli nie mają niezapisanych zmian.
    @ObservationIgnored weak var planDraft: PlanDraft?
    @ObservationIgnored weak var noteDraft: NoteDraft?

    private var rewards: [JSON] = []
    private var dirtyInFocus = false
    private let engine: Engine
    private let store: LocalStore
    private let resources: URL
    private var ticker: Task<Void, Never>?
    private let net = CloudNet()
    let cloud: Cloud
    let reminders = Reminders()
    private var starting = false
    private var background = UIBackgroundTaskIdentifier.invalid

    init() {
        let env = ProcessInfo.processInfo.environment
        var root = URL.applicationSupportDirectory.appending(path: "CyberQuest", directoryHint: .isDirectory)
        #if DEBUG
        if let name = env["CQ_STORE"] {
            root = FileManager.default.temporaryDirectory.appending(path: "cq-\(name)", directoryHint: .isDirectory)
            if env["CQ_RESET"] == "1" {
                try? FileManager.default.removeItem(at: root)
                if let id = Bundle.main.bundleIdentifier { UserDefaults.standard.removePersistentDomain(forName: id) }
            }
        }
        #endif
        store = LocalStore(root: root)
        engine = Engine(store: store)
        cloud = Cloud(engine: engine, net: net)
        resources = Bundle.main.bundleURL.appending(path: "Generated", directoryHint: .isDirectory)
        cloud.model = self
        reminders.onTap = { [weak self] in self?.openTapped() }
    }

    func start() async {
        guard phase != .ready, !starting else { return }
        starting = true
        defer { starting = false }
        phase = .loading
        do {
            let folder = resources
            let res = try await Task.detached(priority: .userInitiated) { try Engine.Resources(folder: folder) }.value
            let notices = try await engine.start(resources: res, today: AppClock.day(), clockOffset: AppClock.offset,
                                                 net: { [net] in try await net.database($0, $1, $2) },
                                                 onEvent: { name, _ in if name == "changed" { Task { @MainActor [weak self] in await self?.remoteChanged() } } })
            meta = try await engine.request("GET", "/api/meta")
            absorb(["summary": try await engine.request("GET", "/api/summary")])
            #if DEBUG
            try await seedForTests()
            #endif
            phase = .ready
            if let n = notices.first { toast = Toast(text: n, isError: true) }
            openTapped()
            #if DEBUG
            if ProcessInfo.processInfo.environment["CQ_TAPS"] == "1" { listenForTestTaps { [weak self] in self?.reminders.tapped = $0 } }
            #endif
            await cloud.start()
            await planReminders()
        } catch { phase = .failed(error.localizedDescription) }
    }

    // MARK: dane

    @discardableResult
    func call(_ method: String, _ url: String, _ body: JSON? = nil) async throws -> JSON {
        let out = try await engine.request(method, url, body)
        absorb(out)
        if method == "PUT", url == "/api/settings" { absorb(["summary": try await engine.request("GET", "/api/summary")]) }
        // „/x/check” i „/x/explain” tylko liczą, niczego nie zapisują
        if method != "GET", !url.hasPrefix("/x/") || url.hasSuffix("-save") { changed() }
        return out
    }

    func get(_ url: String) async throws -> JSON { try await call("GET", url) }
    @discardableResult func post(_ url: String, _ body: JSON = [:]) async throws -> JSON { try await call("POST", url, body) }
    @discardableResult func put(_ url: String, _ body: JSON) async throws -> JSON { try await call("PUT", url, body) }

    /// Wykonuje zmianę, a błąd pokazuje na dole ekranu. Zwraca nil, gdy się nie udało.
    @discardableResult
    func attempt(_ method: String, _ url: String, _ body: JSON? = nil) async -> JSON? {
        do { return try await call(method, url, body) } catch { fail(error); return nil }
    }

    func fail(_ error: any Error) {
        if error is CancellationError { return }
        toast = Toast(text: error.localizedDescription, isError: true)
    }

    private func absorb(_ out: JSON) {
        if case .object = out.summary {
            summary = out.summary
            let active = summary.timer.active
            timer = active.isNull ? nil : TimerState(raw: active, at: AppClock.now)
            keepTicking()
        }
        if case .object = out.events { gather(out.events) }
    }

    private func changed() {
        refresh()
        cloud.plan()
    }

    private func refresh() { if focus.isEmpty { revision += 1 } else { dirtyInFocus = true } }

    /// Synchronizacja wniosła zmiany z konta.
    private func remoteChanged() async {
        if let s = try? await engine.request("GET", "/api/summary") { absorb(["summary": s]) }
        await refreshDrafts()
        refresh()
    }

    private func refreshDrafts() async {
        await planDraft?.load()
        await noteDraft?.refresh()
    }

    /// Po wczytaniu kopii albo wymazaniu danych: wszystko od nowa.
    func reloadAll() async {
        if let s = try? await engine.request("GET", "/api/summary") { absorb(["summary": s]) }
        await refreshDrafts()
        revision += 1
    }

    func eraseAndRestart() async {
        closeAll()
        for k in UserDefaults.standard.dictionaryRepresentation().keys where k.hasPrefix("journal-") { UserDefaults.standard.removeObject(forKey: k) }
        do { try await engine.erase() } catch { fail(error) }
        phase = .loading
        await start()
        revision += 1
    }

    var settings: JSON { summary.settings }
    var accent: Color { Theme.tone(summary.stage_color.str) }
    var hapticsOn: Bool { settings.sounds.isNull || settings.sounds.isOn }

    /// Kopia całości na telefonie przed operacją, która zastępuje dane.
    var savedCopies: [String] { store.savedCopies() }
    func savedCopy(_ name: String) throws -> [Zip.Entry] { try store.savedCopy(name) }
    func safetyCopy() throws { try store.safetyCopy(AppClock.now.formatted(.iso8601.timeZone(separator: .omitted)).replacingOccurrences(of: ":", with: "")) }

    // MARK: nagrody — w trakcie nauki cisza, wszystko na ekranie końcowym

    private func gather(_ ev: JSON) {
        guard ev.xp_gain.int > 0 || !ev.level_up.isNull || !ev.new_badges.arr.isEmpty || !ev.loot.isNull else { return }
        if !focus.isEmpty { rewards.append(ev); return }
        announce([ev])
    }

    private func announce(_ list: [JSON]) {
        let r = Rewards(list)
        if let l = r.level { toast = Toast(text: "Nowy poziom \(l.level.int): \(l.title.str)") } else if let b = r.badges.first { toast = Toast(text: "\(b.icon.str) Nowa odznaka: \(b.name.str)") } else if r.xp > 0 { toast = Toast(text: "+\(r.xp) XP") }
    }

    func takeRewards() -> Rewards {
        defer { rewards = [] }
        return Rewards(rewards)
    }

    // MARK: sesje

    func open(_ f: Focus) {
        if f == .evening { rewardsBeforeEvening = rewards.count }
        focus.append(f)
    }

    /// Zastępuje bieżącą sesję następną (np. lekcja → utrwalenie), bez piętrzenia ekranów.
    func replace(with f: Focus) { focus = sessions(over: false).isEmpty || overFrom == nil ? [f] : sessions(over: false) + [f] }

    func close() {
        guard let last = focus.popLast() else { return }
        if last == .evening { rewards = Array(rewards.prefix(rewardsBeforeEvening)) } // przed snem bez fanfar; odznaka i tak jest w Postępie
        if case .warmup(let day, let step) = last, case .lesson(day, _, _)? = focus.last { focus[focus.count - 1] = .lesson(day: day, after: step) }
        if let from = overFrom, focus.count <= from {
            overFrom = nil
            over.hide()
        }
        guard focus.isEmpty else { return }
        if !rewards.isEmpty { announce(rewards); rewards = [] }
        if dirtyInFocus { dirtyInFocus = false; revision += 1 }
    }

    func closeAll() { while !focus.isEmpty { close() } }

    func showNote(_ path: String) {
        closeAll()
        tab = .notes
        openNote = path
    }

    // MARK: timer

    private func keepTicking() {
        guard let t = timer, t.running, t.isSession else { ticker?.cancel(); ticker = nil; return }
        ticker?.cancel()
        let wait = max(0.2, t.stepRemaining(AppClock.now) + 0.1)
        ticker = Task { [weak self] in
            try? await Task.sleep(for: .seconds(wait))
            guard !Task.isCancelled else { return }
            await self?.syncTimer()
        }
    }

    /// Po powrocie do aplikacji i gdy minie czas kroku: silnik odhacza kroki, których czas już upłynął.
    func syncTimer() async {
        guard timer != nil else { return }
        let before = timer
        guard let r = await attempt("POST", "/api/timer/sync") else { return }
        after(r, before)
    }

    private func after(_ r: JSON, _ before: TimerState?) {
        let done = r.events.completed_steps.strings
        if !done.isEmpty { toast = Toast(text: "✓ \(done.joined(separator: ", "))") }
        if r.events.finished.isOn, r.events.entry.isOn, let b = before, focus.isEmpty { journalFor = JournalTarget(id: b.dayId, title: b.raw.day_title.str) }
    }

    func startSession(_ day: String) async { await attempt("POST", "/api/timer/start", ["mode": "session", "day_id": .string(day)]) }
    func startFree(_ topic: String) async {
        await attempt("POST", "/api/timer/start", ["mode": "free", "topic": .string(topic), "day_id": summary.today_id])
    }
    func togglePause() async { await attempt("POST", timer?.running == true ? "/api/timer/pause" : "/api/timer/resume") }
    func nextStep() async {
        let before = timer
        if let r = await attempt("POST", "/api/timer/advance") { after(r, before) }
    }
    func stopTimer() async {
        let before = timer
        guard let r = await attempt("POST", "/api/timer/stop") else { return }
        let entry = r.events.entry
        toast = Toast(text: entry.isOn ? "Zapisano czas: \(Words.clock(entry.seconds.dbl))" : "Za krótko, by zapisać (min. 30 s)")
        if entry.seconds.int >= 300, let b = before, focus.isEmpty { journalFor = JournalTarget(id: b.dayId, title: b.raw.day_title.str) }
    }

    // MARK: synchronizacja z kontem

    func syncNow() async {
        await cloud.sync(full: true)
        revision += 1
    }

    // MARK: powrót do aplikacji

    private var lastActive = AppClock.now

    func becameActive() async {
        if case .failed = phase { await start(); return } // np. start przed pierwszym odblokowaniem telefonu
        guard phase == .ready else { return }
        reminders.timerIsBack()
        await syncTimer()
        cloud.becameActive()
        // telefon odłożony na noc: „Dziś” ma pokazać poranek, a nie wczorajszy wieczór
        if AppClock.now.timeIntervalSince(lastActive) > 60 { if focus.isEmpty { revision += 1 } else { dirtyInFocus = true } }
        lastActive = AppClock.now
        await planReminders()
    }

    func wentAway() {
        lastActive = AppClock.now
        guard phase == .ready else { return }
        // system daje chwilę na dokończenie: wysłanie zmian i ułożenie powiadomień
        endBackground()
        background = UIApplication.shared.beginBackgroundTask { [weak self] in self?.endBackground() }
        Task {
            if settings.notifications.isOn { await reminders.timerWentAway(timer, now: AppClock.now) }
            await planReminders()
            if cloud.hasPlanned { await cloud.sync(full: false) }
            endBackground()
        }
    }

    private func endBackground() {
        if background != .invalid { UIApplication.shared.endBackgroundTask(background) }
        background = .invalid
    }

    // MARK: powiadomienia

    func planReminders() async {
        guard let s = try? await engine.request("GET", "/api/sleep") else { return }
        await reminders.plan(sleep: s, eveningFrom: settings.evening_from.int)
    }

    private func openTapped() {
        guard phase == .ready, let what = reminders.tapped else { return }
        reminders.tapped = nil
        let f: Focus = switch what {
        case "evening": .evening
        case "morning": .morning
        default: .lesson(day: String(what.dropFirst("lesson:".count)))
        }
        if focus.contains(f) {
            while focus.last != f { close() }
            return
        }
        if case .lesson = f, focus.contains(where: { if case .lesson = $0 { true } else { false } }) { return }
        // Pod otwartym arkuszem system nie pokaże sesji, a zamknięcie arkusza skasowałoby wpisywany tekst.
        // Sesja otwiera się więc nad wszystkim, a po wyjściu z niej wszystko jest tak, jak było.
        if overFrom == nil, over.isCovered {
            overFrom = focus.count
            open(f)
            over.show(FocusHost(over: true).environment(self))
        } else { open(f) }
    }

    // MARK: dane do testów interfejsu

    #if DEBUG
    /// CQ_SEED=lekcja: pierwsza lekcja ukończona i utrwalona (żeby były powtórki i pytania na wieczór).
    private func seedForTests() async throws {
        guard ProcessInfo.processInfo.environment["CQ_SEED"] == "lekcja" else { return }
        let day = "t0-d1"
        _ = try await engine.request("POST", "/api/days/\(day)", ["done": true])
        for q in try await engine.request("GET", "/api/questions/\(day)").questions.arr where q.kind.str != "note" {
            _ = try await engine.request("POST", "/api/answers", ["day_id": .string(day), "qid": q.id, "grade": "partial", "text": "", "ctx": "utrwalenie"])
        }
        absorb(["summary": try await engine.request("GET", "/api/summary")])
    }
    #endif
}

struct JournalTarget: Identifiable, Equatable { var id: String; var title: String }

/// Suma nagród z wielu odpowiedzi silnika.
struct Rewards {
    var xp = 0
    var level: JSON?
    var loot: [JSON] = []
    var badges: [JSON] = []
    var boss = false

    init(_ list: [JSON]) {
        for e in list {
            xp += e.xp_gain.int
            if !e.level_up.isNull { level = e.level_up }
            if e.loot.isOn { loot.append(e.loot) }
            badges += e.new_badges.arr
            if e.boss_defeated.isOn { boss = true }
        }
    }
}

#if DEBUG
/// Testy interfejsu nie umieją dotknąć powiadomienia: wysyłają sygnał systemowy, który uruchamia tę samą drogę co dotknięcie.
private var onTestTap: ((String) -> Void)?
private func listenForTestTaps(_ f: @escaping (String) -> Void) {
    onTestTap = f
    observeTestTap()
}
private nonisolated func observeTestTap() {
    CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), nil, { _, _, _, _, _ in
        DispatchQueue.main.async { MainActor.assumeIsolated { onTestTap?("evening") } }
    }, "app.cyberquest.test.tap.evening" as CFString, nil, .deliverImmediately)
}
#endif
