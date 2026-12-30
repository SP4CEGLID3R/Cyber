import CQCore
import SwiftUI

/// Główna akcja ekranu: duża, na dole, w zasięgu kciuka.
struct PrimaryButton: ButtonStyle {
    @Environment(\.accent) private var accent
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 32)
            .padding(.vertical, 10).padding(.horizontal, 16)
            .foregroundStyle(Theme.onAccent)
            .background(accent, in: .rect(cornerRadius: 16))
            .opacity(enabled ? (configuration.isPressed ? 0.75 : 1) : 0.5)
            .contentShape(.rect)
    }
}

struct SecondaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.medium))
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 28)
            .padding(.vertical, 8).padding(.horizontal, 14)
            .foregroundStyle(Theme.text)
            .background(Theme.panel2, in: .rect(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.border))
            .opacity(configuration.isPressed ? 0.7 : 1)
            .contentShape(.rect)
    }
}

/// Zwykły przycisk z tekstem, ale z polem dotyku co najmniej 44×44 (ramka wokół samego Button go nie powiększa).
struct TextButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(.tint)
            .multilineTextAlignment(.leading)
            .frame(minWidth: 44, minHeight: 44, alignment: .leading)
            .contentShape(.rect)
            .opacity(enabled ? (configuration.isPressed ? 0.6 : 1) : 0.5)
    }
}

/// Etykieta z „#”: mała na oko, duża pod palcem.
struct TagButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(Theme.text)
            .padding(.horizontal, 12).frame(minWidth: 44, minHeight: 44)
            .background(Theme.panel2, in: .capsule)
            .opacity(configuration.isPressed ? 0.7 : 1)
            .contentShape(.capsule)
    }
}

/// Rozwijana sekcja: cały wiersz tytułu da się dotknąć.
struct Fold<Content: View>: View {
    let title: String
    var isOn: Binding<Bool>?
    @ViewBuilder var content: () -> Content
    @State private var open = false

    init(_ title: String, isExpanded: Binding<Bool>? = nil, @ViewBuilder content: @escaping () -> Content) {
        self.title = title
        isOn = isExpanded
        self.content = content
    }

    var body: some View {
        DisclosureGroup(isExpanded: isOn ?? $open, content: content) {
            Text(title).multilineTextAlignment(.leading).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(.rect)
        }
    }
}

extension ButtonStyle where Self == TextButton { static var text: TextButton { TextButton() } }
extension ButtonStyle where Self == TagButton { static var tag: TagButton { TagButton() } }
extension ButtonStyle where Self == PrimaryButton { static var primary: PrimaryButton { PrimaryButton() } }
extension ButtonStyle where Self == SecondaryButton { static var secondary: SecondaryButton { SecondaryButton() } }

struct Card<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 10) { content }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .background(Theme.panel, in: .rect(cornerRadius: 18))
            .overlay(RoundedRectangle(cornerRadius: 18).stroke(Theme.border))
    }
}

struct Bar: View {
    let value: Double
    /// Tylko gdy tej samej wartości nie ma w tekście obok; bez etykiety VoiceOver pomija pasek.
    var label = ""
    @Environment(\.accent) private var accent

    var body: some View {
        Capsule().fill(Theme.panel2)
            .overlay(alignment: .leading) {
                GeometryReader { g in Capsule().fill(accent).frame(width: g.size.width * min(1, max(0, value))) }
            }
            .frame(height: 8)
            .accessibilityElement()
            .accessibilityLabel(label)
            .accessibilityValue("\(Int((min(1, max(0, value)) * 100).rounded()))%")
            .accessibilityHidden(label.isEmpty)
    }
}

/// Krótka informacja nad kartą główną.
struct Banner<Trailing: View>: View {
    let icon: String
    let title: String
    let text: String
    @ViewBuilder var trailing: Trailing

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(icon).accessibilityHidden(true)
                Text("\(Text(title).bold()) \(text)")
            }
            trailing
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Theme.panel2, in: .rect(cornerRadius: 14))
    }
}

extension Banner where Trailing == EmptyView {
    init(icon: String, title: String, text: String) { self.init(icon: icon, title: title, text: text) { EmptyView() } }
}

struct SectionTitle: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { Text(text).font(.title3.bold()).frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.isHeader) }
}

struct Bullets: View {
    let items: [String]
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, t in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text("•").foregroundStyle(Theme.muted).accessibilityHidden(true)
                    RichText(t)
                }
            }
        }
    }
}

struct Chip: View {
    let text: String
    var color: Color = Theme.muted
    var body: some View {
        Text(text).font(.caption.weight(.semibold)).foregroundStyle(color)
            .padding(.horizontal, 8).padding(.vertical, 3)
            .overlay(Capsule().stroke(color.opacity(0.6)))
    }
}

/// Pobiera dane z silnika i odświeża je po każdej zmianie.
struct Load<Content: View>: View {
    let url: String
    @ViewBuilder var content: (JSON) -> Content
    @Environment(AppModel.self) private var model
    @State private var data: JSON?
    @State private var error = ""

    var body: some View {
        Group {
            if let data { content(data) } else if !error.isEmpty {
                ContentUnavailableView("Nie udało się wczytać", systemImage: "exclamationmark.triangle", description: Text(error))
            } else { ProgressView().frame(maxWidth: .infinity, minHeight: 200) }
        }
        .task(id: "\(url)#\(model.revision)") {
            do { data = try await model.get(url); error = "" } catch { if !Task.isCancelled { self.error = error.localizedDescription } }
        }
    }
}

/// Przewijany ekran z listą kart i tytułem w pasku.
struct Page<Content: View>: View {
    let title: String
    var spacing: CGFloat = 16
    @ViewBuilder var content: Content

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: spacing) { content }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 28)
        }
        .background(Theme.bg)
        .navigationTitle(title)
        .scrollDismissesKeyboard(.interactively)
    }
}

/// Szkielet sesji: zamknięcie i licznik u góry, treść w środku, akcje na dole pod kciukiem.
struct SessionFrame<Content: View, Actions: View, Tools: View>: View {
    let small: String
    let title: String
    var counter = ""
    var progress: Double = 0
    var scrollKey: AnyHashable = 0
    var onClose: () -> Void
    @ViewBuilder var tools: Tools
    @ViewBuilder var content: Content
    @ViewBuilder var actions: Actions
    @Environment(\.accent) private var accent

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Button(action: onClose) { Image(systemName: "xmark").font(.body.weight(.semibold)).frame(width: 44, height: 44).contentShape(.rect) }
                    .accessibilityLabel("Wyjdź").accessibilityIdentifier("close")
                VStack(alignment: .leading, spacing: 0) {
                    Text(small).font(.caption).foregroundStyle(Theme.muted).lineLimit(1)
                    Text(title).font(.subheadline.weight(.semibold)).lineLimit(1)
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 4)
                if !counter.isEmpty { Text(counter).font(.subheadline.monospacedDigit()).foregroundStyle(Theme.muted).accessibilityIdentifier("counter") }
                tools
            }
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
            .padding(.horizontal, 8)
            GeometryReader { g in Rectangle().fill(accent).frame(width: g.size.width * min(1, max(0, progress))) }
                .frame(height: 3).background(Theme.panel2).accessibilityHidden(true)
            ScrollView {
                VStack(alignment: .leading, spacing: 18) { content }
                    .frame(maxWidth: 680, alignment: .leading)
                    .frame(maxWidth: .infinity)
                    .padding(20)
            }
            .id(scrollKey)
            .scrollDismissesKeyboard(.interactively)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 10) { actions }
                    .frame(maxWidth: 680)
                    .padding(.horizontal, 16).padding(.top, 10).padding(.bottom, 8)
                    .frame(maxWidth: .infinity)
                    .background(Theme.bg)
                    .overlay(alignment: .top) { Rectangle().fill(Theme.border).frame(height: 1) }
            }
        }
        .background(Theme.bg.ignoresSafeArea())
        .foregroundStyle(Theme.text)
    }
}

extension SessionFrame where Tools == EmptyView {
    init(small: String, title: String, counter: String = "", progress: Double = 0, scrollKey: AnyHashable = 0, onClose: @escaping () -> Void,
         @ViewBuilder content: () -> Content, @ViewBuilder actions: () -> Actions) {
        self.init(small: small, title: title, counter: counter, progress: progress, scrollKey: scrollKey, onClose: onClose, tools: { EmptyView() }, content: content, actions: actions)
    }
}

/// Nagrody na ekranie końcowym sesji.
struct RewardsBox: View {
    let rewards: Rewards
    let label: String
    @Environment(AppModel.self) private var model
    @Environment(\.accent) private var accent

    var body: some View {
        let l = model.summary.level
        Card {
            Text("\(Text("+\(rewards.xp) XP").font(.title.bold()).foregroundStyle(accent)) \(Text(label).foregroundStyle(Theme.muted))")
            HStack { Text("Lv \(l.level.int)").bold(); Text(l.title.str) }
            Bar(value: l.progress.dbl, label: "Postęp poziomu")
            if let up = rewards.level { Text("⬆️ \(Text("Nowy poziom: \(up.level.int)").bold()) — \(up.title.str)") }
            if rewards.boss { Text("💀 Boss etapu pokonany!").bold() }
            ForEach(Array(rewards.loot.enumerated()), id: \.offset) { _, x in Text("🎁 \(Text(x.name.str).bold()) (\(x.rarity.str)) +\(x.xp.int) XP") }
            ForEach(Array(rewards.badges.enumerated()), id: \.offset) { _, b in Text("\(b.icon.str) \(Text("Nowa odznaka: \(b.name.str)").bold()) — \(b.desc.str)") }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Znacznik „zapisano” przy ustawieniach.
struct SavedMark: View {
    let shown: Bool
    var body: some View { if shown { Text("zapisano ✓").font(.caption).foregroundStyle(Theme.ok) } }
}
