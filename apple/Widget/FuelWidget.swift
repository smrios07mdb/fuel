import FuelCore
import SwiftUI
import WidgetKit

@main
struct FuelWidgets: WidgetBundle {
    init() {
        Type.register()
    }

    var body: some Widget {
        // The watch face's list keeps this order. Ready is the part Sergio wants, so it is first.
        ReadyWidget()
        HRVWidget()
        LoadWidget()
        FuelFaceWidget()
        // Today's readings: the wide part, and the round one, which the face's list offers once for each of the ten.
        ReadingsWidget()
        ReadingWidget()
    }
}

/// What is left today, on the watch face (`docs/watch-look.md`, screen 9).
struct FuelFaceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: FaceNumbers.kind, provider: FuelFaceProvider()) { entry in
            FaceView(numbers: entry.numbers)
                .widgetURL(FaceNumbers.foodLink)
                .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName(FaceNumbers.name)
        .description("Calories and protein left today.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
    }
}

struct FuelFaceEntry: TimelineEntry {
    let numbers: FaceNumbers
    var date: Date { numbers.date }
}

struct FuelFaceProvider: TimelineProvider {
    func placeholder(in context: Context) -> FuelFaceEntry {
        FuelFaceEntry(numbers: FaceNumbers(nil, at: .now))
    }

    func getSnapshot(in context: Context, completion: @escaping (FuelFaceEntry) -> Void) {
        completion(entries()[0])
    }

    /// Now and midnight. The app asks for a new one after each change to what it stores.
    func getTimeline(in context: Context, completion: @escaping (Timeline<FuelFaceEntry>) -> Void) {
        let entries = entries()
        completion(Timeline(entries: entries, policy: .after(entries[1].date)))
    }

    private func entries() -> [FuelFaceEntry] {
        let shared = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)
        return FaceNumbers.timeline(folder: shared?.appending(path: FaceNumbers.folderName))
            .map(FuelFaceEntry.init)
    }
}

struct FaceView: View {
    @Environment(\.widgetFamily) private var family
    let numbers: FaceNumbers

    var body: some View {
        switch family {
        case .accessoryInline: Text(numbers.line)
        case .accessoryCorner: CornerFace(numbers: numbers)
        case .accessoryRectangular: WideFace(numbers: numbers)
        default: RoundFace(numbers: numbers)
        }
    }
}

/// The colours of a part. A face that tints its parts keeps only how solid a colour is, so there the numbers are
/// plain white and the gauge is what takes the tint.
private struct Paint {
    let text, muted, fill, track: Color

    init(_ mode: WidgetRenderingMode, _ scheme: ColorScheme) {
        if mode == .fullColor {
            let look: Look = scheme == .light ? .light : .black
            (text, muted, fill) = (look.text, look.muted, .aqua)
            track = look == .light ? .violetTint : Color(hex: 0x2A2A2E)
        } else {
            (text, muted, fill, track) = (.white, .white.opacity(0.7), .white, .white.opacity(0.25))
        }
    }
}

/// A ring around the number, filling as he eats.
private struct RoundFace: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let numbers: FaceNumbers

    var body: some View {
        let paint = Paint(mode, scheme)
        GeometryReader { space in
            let side = min(space.size.width, space.size.height)
            let line = side * 0.1
            ZStack {
                Circle().stroke(paint.track, lineWidth: line)
                Circle().trim(from: 0, to: numbers.kcal.eaten)
                    .stroke(paint.fill, style: StrokeStyle(lineWidth: line, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .widgetAccentable()
                VStack(spacing: 0) {
                    Text(numbers.kcal.text).display(side * 0.31)
                        .foregroundStyle(paint.text)
                        .lineLimit(1).minimumScaleFactor(0.5)
                    Text(numbers.shortLabel).label(side * 0.15)
                        .foregroundStyle(paint.muted)
                        .lineLimit(1)
                }
                .padding(.horizontal, line)
            }
            .padding(line / 2)
            .frame(width: side, height: side)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(numbers.line)
    }
}

/// The number in the corner, with the gauge as an arc along it. The system draws the arc and places it.
private struct CornerFace: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let numbers: FaceNumbers

    var body: some View {
        let paint = Paint(mode, scheme)
        VStack(spacing: -2) {
            Text(numbers.kcal.text).display(15)
                .foregroundStyle(paint.text)
                .lineLimit(1).minimumScaleFactor(0.5)
            Text(numbers.shortLabel).label(7)
                .foregroundStyle(paint.muted)
                .lineLimit(1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(numbers.line)
        .widgetLabel {
            ProgressView(value: numbers.kcal.eaten)
                .tint(paint.fill)
        }
    }
}

/// Kcal and protein, each over its own meter, as in the Food tab's block.
private struct WideFace: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let numbers: FaceNumbers

    var body: some View {
        let paint = Paint(mode, scheme)
        VStack(alignment: .leading, spacing: 4) {
            row(numbers.kcal, "KCAL", paint)
            row(numbers.protein, "G PROTEIN", paint)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func row(_ amount: FaceNumbers.Amount, _ unit: String, _ paint: Paint) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(amount.text).display(22).foregroundStyle(paint.text)
                Text("\(unit) \(amount.word.uppercased())").label(10).foregroundStyle(paint.muted)
            }
            .lineLimit(1).minimumScaleFactor(0.7)
            .frame(height: 24)
            GeometryReader { space in
                ZStack(alignment: .leading) {
                    Capsule().fill(paint.track)
                    Capsule().fill(paint.fill)
                        .frame(width: space.size.width * amount.eaten)
                        .widgetAccentable()
                }
            }
            .frame(height: 5)
        }
        .accessibilityElement(children: .combine)
    }
}
