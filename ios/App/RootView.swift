import CQCore
import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()
            switch model.phase {
            case .loading: ProgressView().controlSize(.large).accessibilityLabel("Wczytuję")
            case .failed(let why): ContentUnavailableView("Nie udało się uruchomić", systemImage: "exclamationmark.triangle", description: Text(why))
            case .ready: TodayStub()
            }
        }
        .foregroundStyle(Theme.text)
    }
}

private struct TodayStub: View {
    @Environment(AppModel.self) private var model
    @State private var data: JSON = .null

    var body: some View {
        VStack(spacing: 12) {
            Text("Dziś").font(.largeTitle.bold())
            Text(data.home.main.day.title.str).accessibilityIdentifier("today-title")
        }
        .task { data = (try? await model.get("/api/today")) ?? .null }
    }
}
