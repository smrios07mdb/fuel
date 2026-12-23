import FuelCore
import SwiftUI
import WidgetKit

@main
struct FuelWidgets: WidgetBundle {
    var body: some Widget {
        FuelFaceWidget()
    }
}

/// The watch face part. It only shows the app's name for now.
struct FuelFaceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "FuelFace", provider: FuelFaceProvider()) { _ in
            Text(AppInfo.name)
                .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName(AppInfo.name)
        .description("Opens Fuel.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
    }
}

struct FuelFaceEntry: TimelineEntry {
    let date: Date
}

struct FuelFaceProvider: TimelineProvider {
    func placeholder(in context: Context) -> FuelFaceEntry {
        FuelFaceEntry(date: .now)
    }

    func getSnapshot(in context: Context, completion: @escaping (FuelFaceEntry) -> Void) {
        completion(FuelFaceEntry(date: .now))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FuelFaceEntry>) -> Void) {
        completion(Timeline(entries: [FuelFaceEntry(date: .now)], policy: .never))
    }
}
