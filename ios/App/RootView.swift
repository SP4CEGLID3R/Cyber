import CQCore
import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        Group {
            switch model.phase {
            case .loading:
                ProgressView().controlSize(.large).accessibilityLabel("Wczytuję").frame(maxWidth: .infinity, maxHeight: .infinity).background(Theme.bg.ignoresSafeArea())
            case .failed(let why):
                ContentUnavailableView {
                    Label("Nie udało się uruchomić", systemImage: "exclamationmark.triangle")
                } description: { Text(why) } actions: { Button("Spróbuj ponownie") { Task { await model.start() } }.buttonStyle(.borderedProminent) }
                    .background(Theme.bg.ignoresSafeArea())
            case .ready: tabs
            }
        }
        .foregroundStyle(Theme.text)
        .environment(\.accent, model.accent)
        .tint(model.accent)
        .preferredColorScheme(scheme)
        .transaction { if model.settings.calm.isOn { $0.animation = nil } }
        .fullScreenCover(isPresented: Binding(get: { !model.focus.isEmpty }, set: { if !$0 { model.closeAll() } })) {
            FocusHost().environment(model).preferredColorScheme(model.focus.last == .evening ? .dark : scheme)
        }
        .overlay(alignment: .bottom) { if model.focus.isEmpty { ToastView().padding(.bottom, 64) } }
        .sheet(item: $model.journalFor) { JournalSheet(target: $0) }
    }

    private var scheme: ColorScheme? {
        switch model.settings.theme.str {
        case "light": .light
        case "system": nil
        default: .dark
        }
    }

    private var tabs: some View {
        @Bindable var model = model
        return TabView(selection: $model.tab) {
            Tab("Dziś", systemImage: "sun.max", value: AppTab.today) { TodayView() }
            Tab("Kurs", systemImage: "map", value: AppTab.course) { CourseView() }
            Tab("Powtórki", systemImage: "arrow.triangle.2.circlepath", value: AppTab.reviews) { ReviewsView() }
                .badge(model.summary.reviews.due.int + model.summary.reviews.new.int)
            Tab("Notatki", systemImage: "note.text", value: AppTab.notes) { NotesView() }
            Tab("Postęp", systemImage: "chart.bar", value: AppTab.progress) { ProgressScreen() }
        }
    }
}

struct ToastView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        if let t = model.toast {
            Text(t.text).font(.callout.weight(.medium)).multilineTextAlignment(.leading)
                .padding(.horizontal, 16).padding(.vertical, 12)
                .foregroundStyle(Theme.text)
                .background(Theme.panel2, in: .rect(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(t.isError ? Theme.err : Theme.border2))
                .padding(.horizontal, 20)
                .onTapGesture { model.toast = nil }
                .accessibilityIdentifier("toast")
                .transition(.opacity)
                .task(id: t.id) {
                    AccessibilityNotification.Announcement(t.text).post()
                    try? await Task.sleep(for: .seconds(t.isError ? 6 : 2.5))
                    if !Task.isCancelled, model.toast?.id == t.id { withAnimation { model.toast = nil } }
                }
        }
    }
}

/// Jedna sesja na raz; zamknięcie wraca do poprzedniej (np. rozgrzewka → lekcja).
struct FocusHost: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack(alignment: .bottom) {
            Theme.bg.ignoresSafeArea()
            // Sesja pod spodem zostaje w pamięci: „Fragment lekcji” z quizu wraca w to samo miejsce z wynikami.
            ForEach(Array(model.focus.enumerated()), id: \.offset) { i, f in
                let top = i == model.focus.count - 1
                session(f).id(f)
                    .opacity(top ? 1 : 0).allowsHitTesting(top).accessibilityHidden(!top)
            }
            ToastView().padding(.bottom, 110)
        }
        .environment(\.accent, model.accent)
        .tint(model.accent)
        .foregroundStyle(Theme.text)
    }

    @ViewBuilder private func session(_ f: Focus) -> some View {
        switch f {
        case .lesson(let day, let step, let after): LessonView(dayId: day, step: step, after: after)
        case .reviews(let limit, let week): ReviewSession(mode: .reviews(limit: limit, week: week))
        case .warmup(let day, let step): ReviewSession(mode: .warmup(day: day, step: step))
        case .practice(let day, let week, let title): ReviewSession(mode: .practice(day: day, week: week, title: title))
        case .consolidate(let day): QuizSession(day: day, week: "")
        case .week(let id): QuizSession(day: "", week: id)
        case .evening: SleepSession(night: true)
        case .morning: SleepSession(night: false)
        }
    }
}
