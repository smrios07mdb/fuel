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

    func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) {
        completion(FaceEntry(face: plan().faces[0]))
    }

    /// The pictures from now on, as `WidgetFace.plan` has them. A new timeline is asked for at midnight, or when the day
    /// that goes on past it ends.
    func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
        let plan = plan()
        completion(Timeline(entries: plan.faces.map(FaceEntry.init), policy: .after(plan.again)))
    }

    private func plan() -> WidgetFace.Plan {
        let group = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)
        return WidgetFace.plan(folder: group?.appending(path: FaceNumbers.folderName))
    }
}

/// A Home Screen widget: its ground, and one colour where iOS wants that.
private struct HomeScreen<Content: View, Ground: View>: View {
    @Environment(\.widgetRenderingMode) private var mode
    let face: WidgetFace
    let link: WidgetFace.Link
    @ViewBuilder let content: Content
    @ViewBuilder let ground: Ground

    var body: some View {
        content
            .environment(\.oneColour, mode != .fullColor)
            .environment(\.card, face.card)
            .environment(\.loadColour, face.loadColour)
            .containerBackground(for: .widget) { ground }
            .widgetURL(link.url)
    }
}

struct BodyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.body.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(face: entry.face, link: .today) { BodyView(face: entry.face) } ground: {
                CardGround(card: entry.face.card)
            }
        }
        .configurationDisplayName("Body")
        .description("ATP, with your sleep and Load.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

struct BodyFoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.bodyFood.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(face: entry.face, link: .today) { MediumView(face: entry.face) } ground: {
                CardGround(card: entry.face.card)
            }
        }
        .configurationDisplayName("Body and food")
        .description("ATP, with the kcal and protein left today.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

struct LargeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFace.Kind.large.rawValue, provider: FaceProvider()) { entry in
            HomeScreen(face: entry.face, link: .today) { LargeView(face: entry.face) } ground: {
                LargeGround(card: entry.face.card)
            }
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
            HomeScreen(face: entry.face, link: .today) { SmallReadyView(face: entry.face) } ground: {
                CardGround(card: entry.face.card)
            }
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
            HomeScreen(face: entry.face, link: .foods) { SmallFoodView(face: entry.face) } ground: { PaperGround() }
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
