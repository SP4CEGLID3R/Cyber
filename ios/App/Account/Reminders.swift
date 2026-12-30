import CQCore
import Foundation
import Observation
@preconcurrency import UserNotifications

/// Lokalne powiadomienia: przed snem, rano, koniec kroku i przypomnienie o podpisie. Nic nie wychodzi z telefonu.
@Observable
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    var evening = UserDefaults.standard.bool(forKey: "cq-remind-evening") { didSet { UserDefaults.standard.set(evening, forKey: "cq-remind-evening") } }
    var morning = UserDefaults.standard.bool(forKey: "cq-remind-morning") { didSet { UserDefaults.standard.set(morning, forKey: "cq-remind-morning") } }
    /// Minuty od północy.
    var morningAt = UserDefaults.standard.object(forKey: "cq-remind-morning-at") as? Int ?? 7 * 60 + 30 { didSet { UserDefaults.standard.set(morningAt, forKey: "cq-remind-morning-at") } }
    private(set) var denied = false
    /// Wieczorna i poranna sesja z powiadomienia; model otwiera ją, gdy silnik już działa.
    var tapped: String? { didSet { if tapped != nil { onTap?() } } }
    @ObservationIgnored var onTap: (() -> Void)?

    private let center = UNUserNotificationCenter.current()

    override init() { super.init(); center.delegate = self }

    /// Pyta o zgodę dopiero wtedy, gdy użytkownik włącza przypomnienie.
    func allow() async -> Bool {
        let ok = (try? await center.requestAuthorization(options: [.alert, .sound])) ?? false
        denied = !ok
        return ok
    }

    func check() async { denied = await center.notificationSettings().authorizationStatus == .denied }

    /// Układa powiadomienia od nowa na podstawie danych. Wieczorem na dwa tygodnie naprzód; rano tylko po wieczornej powtórce.
    func plan(sleep: JSON, eveningFrom: Int) async {
        let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix("wieczor-") || $0.hasPrefix("rano-") }
        center.removePendingNotificationRequests(withIdentifiers: old)
        let cal = Calendar.current, now = Date()
        for (id, at, kind) in Self.dates(now: now, calendar: cal, evening: evening ? (eveningFrom > 0 ? eveningFrom : 21) : nil, eveningDone: sleep.evening.done.isOn,
                                         morning: morning ? morningAt : nil, morningWaiting: sleep.morning["count"].int > 0) {
            let c = UNMutableNotificationContent()
            c.title = kind == "evening" ? "Przed snem" : "Rano"
            c.body = kind == "evening" ? "Do 5 pytań z dzisiaj, około 2 minuty. Potem sen zrobi resztę." : "Te same pytania co wieczorem. Sprawdź, co zostało."
            c.sound = .default
            c.userInfo = ["open": kind]
            await add(id, c, UNCalendarNotificationTrigger(dateMatching: cal.dateComponents([.year, .month, .day, .hour, .minute], from: at), repeats: false))
        }
        await planSignature(cal, now)
    }

    /// Terminy (czysta funkcja, sprawdzana w testach).
    static func dates(now: Date, calendar cal: Calendar, evening: Int?, eveningDone: Bool, morning: Int?, morningWaiting: Bool) -> [(String, Date, String)] {
        var out: [(String, Date, String)] = []
        let today = cal.startOfDay(for: now.addingTimeInterval(-4 * 3600)) // doba nauki trwa od 4:00
        if let evening {
            for i in (eveningDone ? 1 : 0)..<14 {
                if let d = cal.date(byAdding: .day, value: i, to: today), let at = cal.date(bySettingHour: evening, minute: 0, second: 0, of: d), at > now { out.append(("wieczor-\(i)", at, "evening")) }
            }
        }
        if let morning {
            for i in (morningWaiting ? 0 : 1)..<(eveningDone ? 2 : 1) { // dziś, gdy pytania czekają; jutro, gdy wieczór zrobiony
                if let d = cal.date(byAdding: .day, value: i, to: today), let at = cal.date(bySettingHour: morning / 60, minute: morning % 60, second: 0, of: d), at > now { out.append(("rano-\(i)", at, "morning")) }
            }
        }
        return out
    }

    private func add(_ id: String, _ c: UNMutableNotificationContent, _ t: UNNotificationTrigger) async { try? await center.add(UNNotificationRequest(identifier: id, content: c, trigger: t)) }

    // MARK: koniec kroku timera

    func timerWentAway(_ t: TimerState?, now: Date) async {
        guard let t, t.running, t.isSession, t.stepRemaining(now) > 5 else { return }
        let c = UNMutableNotificationContent()
        c.title = "Koniec kroku"
        c.body = t.label
        c.sound = .default
        c.userInfo = ["open": "lesson:\(t.dayId)"]
        await add("krok", c, UNTimeIntervalNotificationTrigger(timeInterval: t.stepRemaining(now), repeats: false))
    }

    func timerIsBack() { center.removePendingNotificationRequests(withIdentifiers: ["krok"]); center.removeDeliveredNotifications(withIdentifiers: ["krok"]) }

    // MARK: podpis aplikacji

    /// Data wygaśnięcia podpisu; nil w symulatorze albo gdy narzędzie nie zostawiło profilu.
    static let signatureEnds: Date? = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision").flatMap { try? Data(contentsOf: $0) }.flatMap(Provisioning.expiration)

    private func planSignature(_ cal: Calendar, _ now: Date) async {
        center.removePendingNotificationRequests(withIdentifiers: ["podpis"])
        guard let end = Self.signatureEnds, end.timeIntervalSince(now) < 30 * 86400 else { return }
        let at = end.addingTimeInterval(-86400)
        guard at > now else { return }
        let c = UNMutableNotificationContent()
        c.title = "Jutro wygaśnie podpis aplikacji"
        c.body = "Zainstaluj ją ponownie na wierzch. Dane zostaną."
        c.sound = .default
        await add("podpis", c, UNCalendarNotificationTrigger(dateMatching: cal.dateComponents([.year, .month, .day, .hour, .minute], from: at), repeats: false))
    }

    // MARK: delegat

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        let open = response.notification.request.content.userInfo["open"] as? String
        DispatchQueue.main.async { self.tapped = open }
        done()
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done(notification.request.identifier == "krok" ? [] : [.banner, .sound])
    }
}
