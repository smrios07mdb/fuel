import FuelCore
import SwiftUI
import WidgetKit

// The iPhone widgets (`docs/widgets.md`), in the order the list shows them. A tap opens Today, and Food left opens
// Foods. Each is a still picture: the app asks the system for a new one when a number in it changes.

@main
struct PhoneWidgets: WidgetBundle {
    init() { Type.register() }

    var body: some Widget {
        BodyWidget()
        BodyFoodWidget()
        LargeWidget()
        ReadyWidget()
        FoodWidget()
        LockWidget()
        LoadCircleWidget()
    }
}

struct FaceEntry: TimelineEntry {
    let face: WidgetFace
    var date: Date { face.date }
}

struct FaceProvider: TimelineProvider {
    func placeholder(in context: Context) -> FaceEntry { FaceEntry(face: WidgetFace(nil, at: .now)) }

    func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) { completion(entries()[0]) }

    /// Now and the next midnight, when the scores become old and the food starts again. A new timeline is asked for
    /// then.
    func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
        let entries = entries()
        completion(Timeline(entries: entries, policy: .after(entries[1].date)))
    }

    private func entries() -> [FaceEntry] {
        let group = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)
        return WidgetFace.timeline(folder: group?.appending(path: FaceNumbers.folderName)).map(FaceEntry.init)
    }
}

/// A Home Screen widget: its ground, and one colour where iOS wants that.
private struct HomeScreen<Content: View, Ground: View>: View {
    @Environment(\.widgetRenderingMode) private var mode
    let link: WidgetFace.Link
    @ViewBuilder let content: Content
    @ViewBuilder let ground: Ground

    var body: some View {
        content
            .environment(\.oneColour, mode != .fullColor)
            .containerBackground(for: .widget) { ground }
            .widgetURL(link.url)
    }
}

struct BodyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.body.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(link: .today) { MediumView(face: entry.face, food: false) } ground: { CellGround() }
        }
        .configurationDisplayName("Body")
        .description("ATP, with your sleep, HRV, Load and burn.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

struct BodyFoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.bodyFood.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(link: .today) { MediumView(face: entry.face, food: true) } ground: { CellGround() }
        }
        .configurationDisplayName("Body and food")
        .description("ATP, sleep and Load, with the kcal and protein left today.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

struct LargeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.large.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(link: .today) { LargeView(face: entry.face) } ground: { LargeGround() }
        }
        .configurationDisplayName("Body, large")
        .description("Sleep, ATP and Load, with four readings against your usual.")
        .supportedFamilies([.systemLarge])
        .contentMarginsDisabled()
    }
}

struct ReadyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.ready.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(link: .today) { SmallReadyView(face: entry.face) } ground: { CellGround() }
        }
        .configurationDisplayName("ATP")
        .description("How rested you are, and the Load to aim for.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct FoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.food.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(link: .foods) { SmallFoodView(face: entry.face) } ground: { PaperGround() }
        }
        .configurationDisplayName("Food left")
        .description("The kcal and protein left today.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct LockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.lock.rawValue, provider: FaceProvider()) { entry in
            LockView(face: entry.face)
                .containerBackground(.clear, for: .widget)
                .widgetURL(WidgetFace.Link.today.url)
        }
        .configurationDisplayName("ATP")
        .description("ATP and Load on the lock screen.")
        .supportedFamilies([.accessoryInline, .accessoryRectangular, .accessoryCircular])
        .contentMarginsDisabled()
    }
}

/// Load beside Tor on the lock screen. It is a widget of its own, so that the two circles can stand side by side.
struct LoadCircleWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.load.rawValue, provider: FaceProvider()) { entry in
            ZStack {
                AccessoryWidgetBackground()
                LoadCircleView(face: entry.face)
            }
            .containerBackground(.clear, for: .widget)
            .widgetURL(WidgetFace.Link.today.url)
        }
        .configurationDisplayName("Load")
        .description("Today’s Load and your aim on the lock screen.")
        .supportedFamilies([.accessoryCircular])
        .contentMarginsDisabled()
    }
}

private struct LockView: View {
    @Environment(\.widgetFamily) private var family
    let face: WidgetFace

    var body: some View {
        switch family {
        case .accessoryInline: Text(face.lockLine)
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                LockCircleView(face: face)
            }
        default:
            ZStack {
                AccessoryWidgetBackground().clipShape(RoundedRectangle(cornerRadius: 16))
                LockBoxView(face: face)
            }
        }
    }
}
