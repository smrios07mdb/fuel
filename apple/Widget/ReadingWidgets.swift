import AppIntents
import FuelCore
import SwiftUI
import WidgetKit

// The face parts of Today's readings (`docs/body.md`, "Watch"). They read what the watch app keeps in the app group: the
// newest pack, and the weight logged here. They work out no number.

// MARK: The wide part

struct ReadingsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: ReadingFace.wideKind, provider: ReadingsProvider()) { entry in
            ReadingsView(wide: entry.wide)
                .widgetURL(BodyFace.link)
        }
        .configurationDisplayName("Two health numbers")
        .description("The first two of your list, against your usual.")
        .supportedFamilies([.accessoryRectangular])
    }
}

struct ReadingsEntry: TimelineEntry {
    let date: Date
    let wide: ReadingFace.Wide
}

struct ReadingsProvider: TimelineProvider {
    func placeholder(in context: Context) -> ReadingsEntry {
        ReadingsEntry(date: .now, wide: ReadingFace.wide(nil, weight: nil, at: .now))
    }

    func getSnapshot(in context: Context, completion: @escaping (ReadingsEntry) -> Void) { completion(entries()[0]) }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ReadingsEntry>) -> Void) {
        let entries = entries()
        completion(Timeline(entries: entries, policy: .after(entries[entries.count - 1].date)))
    }

    private func entries() -> [ReadingsEntry] {
        let kept = ReadingFace.Kept(folder: HRVReader.folder)
        return kept.moments.map { ReadingsEntry(date: $0, wide: kept.wide(at: $0)) }
    }
}

private struct ReadingsView: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let wide: ReadingFace.Wide

    var body: some View {
        WideReadings(wide: wide, ground: FaceGround(mode, scheme))
            // The card in the Smart Stack has a ground. A face takes it away.
            .containerBackground(scheme == .dark ? Color.readyGround : .clear, for: .widget)
    }
}

// MARK: The round part

/// The ten readings a round part can be added for. The raw values are the ids in the pack, and a part on the face keeps
/// its own, so they never change (`docs/watch-sync.md`).
enum ReadingChoice: String, AppEnum, CaseIterable {
    case hrv, resting, breathing, onTime, steps, burn, asleep, weight, wrist, vo2max

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Health number"
    static let caseDisplayRepresentations: [ReadingChoice: DisplayRepresentation] = [
        .hrv: "Heart rate variability", .resting: "Resting heart rate", .breathing: "Breathing rate",
        .onTime: "Sleep on time", .steps: "Steps", .burn: "Burn from your watch", .asleep: "Hours of sleep",
        .weight: "Weight", .wrist: "Wrist temperature", .vo2max: "VO2 max",
    ]
}

struct ReadingIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Health number"

    @Parameter(title: "Number", default: .hrv)
    var number: ReadingChoice

    init() {}

    init(_ number: ReadingChoice) {
        self.number = number
    }
}

/// One widget, offered once for each reading: watchOS has no screen to set a face part up, so `recommendations` hands it
/// the ten ready made.
struct ReadingWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: ReadingFace.roundKind, intent: ReadingIntent.self, provider: ReadingProvider()) {
            ReadingView(item: $0.item)
                .widgetURL(BodyFace.link)
                .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Health number")
        .description("One number, against your usual.")
        .supportedFamilies([.accessoryCircular])
    }
}

struct ReadingEntry: TimelineEntry {
    let date: Date
    let item: ReadingFace.Item
}

struct ReadingProvider: AppIntentTimelineProvider {
    func recommendations() -> [AppIntentRecommendation<ReadingIntent>] {
        ReadingChoice.allCases.map {
            // "against usual" tells this "Heart rate variability" from the part with the newest reading.
            AppIntentRecommendation(
                intent: ReadingIntent($0), description: Text("\(ReadingFace.name($0.rawValue)), against usual"))
        }
    }

    func placeholder(in context: Context) -> ReadingEntry {
        ReadingEntry(date: .now, item: ReadingFace.item(ReadingChoice.hrv.rawValue, nil, weight: nil, at: .now))
    }

    func snapshot(for configuration: ReadingIntent, in context: Context) async -> ReadingEntry {
        entries(configuration)[0]
    }

    /// Now, an hour after steps and burn were counted, and the end of the day. The app asks for a new one when the iPhone
    /// sends other numbers.
    func timeline(for configuration: ReadingIntent, in context: Context) async -> Timeline<ReadingEntry> {
        let entries = entries(configuration)
        return Timeline(entries: entries, policy: .after(entries[entries.count - 1].date))
    }

    private func entries(_ configuration: ReadingIntent) -> [ReadingEntry] {
        let kept = ReadingFace.Kept(folder: HRVReader.folder)
        return kept.moments.map { ReadingEntry(date: $0, item: kept.item(configuration.number.rawValue, at: $0)) }
    }
}

private struct ReadingView: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let item: ReadingFace.Item

    var body: some View {
        RoundReading(item: item, ground: FaceGround(mode, scheme))
    }
}
