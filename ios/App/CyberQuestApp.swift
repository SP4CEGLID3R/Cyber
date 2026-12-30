import SwiftUI

@main
struct CyberQuestApp: App {
    @State private var model = AppModel()
    @Environment(\.scenePhase) private var scene

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .task { await model.start() }
                .onChange(of: scene) { old, now in
                    if now == .active, old != .active { Task { await model.becameActive() } }
                    if now == .background { model.wentAway() }
                }
        }
    }
}
