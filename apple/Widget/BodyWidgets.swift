import FuelCore
import SwiftUI
import WidgetKit

// The Body parts of the watch face: Ready and Load from the phone's pack (`docs/body.md`, "Watch"), and the newest
// heart rate variability reading from the watch itself (`docs/look-culture-screens.md`).

// MARK: Ready and Load

struct ReadyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: BodyFace.readyKind, provider: ReadyProvider()) { entry in
            ReadyView(face: entry.face)
                .widgetURL(BodyFace.link)
        }
        .configurationDisplayName("ATP")
        .description("How rested you are now, from 0 to 100.")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct LoadWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: BodyFace.loadKind, provider: LoadProvider()) { entry in
            LoadView(part: entry.part)
                .widgetURL(BodyFace.link)
                .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Load")
        .description("How hard today has been, from 0 to 21.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner])
    }
}

struct BodyFaceEntry: TimelineEntry {
    let face: BodyFace
    var date: Date { face.date }
}

struct LoadEntry: TimelineEntry {
    let part: LoadFace
    var date: Date { part.date }
}

struct LoadProvider: TimelineProvider {
    func placeholder(in context: Context) -> LoadEntry {
        LoadEntry(part: LoadFace(BodyFace(nil, at: .now), choice: .daily))
    }

    func getSnapshot(in context: Context, completion: @escaping (LoadEntry) -> Void) { completion(entries()[0]) }

    /// Now and the midnights ahead, each with its day's look. The app asks for a new one when the phone sends other
    /// scores, or when the look is picked on Settings.
    func getTimeline(in context: Context, completion: @escaping (Timeline<LoadEntry>) -> Void) {
        let entries = entries()
        completion(Timeline(entries: entries, policy: .after(entries[1].date)))
    }

    private func entries() -> [LoadEntry] { LoadFace.timeline(folder: HRVReader.folder).map(LoadEntry.init) }
}

/// ATP as it stands now. It reads Apple Health itself, so the number moves through the day with the phone away.
struct ReadyProvider: TimelineProvider {
    /// As often as the heart rate variability part: see `HRVProvider`.
    private static let again: TimeInterval = 20 * 60

    func placeholder(in context: Context) -> BodyFaceEntry { BodyFaceEntry(face: BodyFace(nil, at: .now)) }

    func getSnapshot(in context: Context, completion: @escaping (BodyFaceEntry) -> Void) {
        completion(Self.entries(LiveReader.kept(Self.sent))[0])
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BodyFaceEntry>) -> Void) {
        let answer = Answer(call: completion)
        Task {
            let live = await LiveReader().latest(Self.sent)
            ReadyRecord.noteOnFace(live, in: HRVReader.folder)
            let entries = Self.entries(live)
            // With no morning ATP nothing moves: the app asks for a new one when the phone sends it.
            let next = live == nil ? entries[1].date : min(.now + Self.again, entries[1].date)
            answer.call(Timeline(entries: entries, policy: .after(next)))
        }
    }

    private static var sent: PackBody? {
        (try? WatchStore(folder: HRVReader.folder, readOnly: true))?.pack?.body
    }

    private static func entries(_ live: LiveReady?) -> [BodyFaceEntry] {
        BodyFace.timeline(folder: HRVReader.folder, live: live).map(BodyFaceEntry.init)
    }

    /// WidgetKit's callback, called once, from any thread.
    private struct Answer: @unchecked Sendable {
        let call: (Timeline<BodyFaceEntry>) -> Void
    }
}

/// The colours of a part. A face that tints its parts keeps only how solid a colour is, so there the numbers are
/// plain white and the ring takes the tint.
private struct BodyPaint {
    let text, muted, fill, track: Color
    let full: Bool

    init(_ mode: WidgetRenderingMode, _ scheme: ColorScheme, _ fill: Color, old: Bool) {
        full = mode == .fullColor
        if full {
            let look: Look = scheme == .light ? .light : .black
            (text, muted) = (old ? look.old : look.text, look.muted)
            self.fill = old ? .dim : fill
            track = look == .light ? .violetTint : look.card
        } else {
            (text, muted) = (.white.opacity(old ? 0.55 : 1), .white.opacity(0.7))
            (self.fill, track) = (.white.opacity(old ? 0.5 : 1), .white.opacity(0.25))
        }
    }
}

private struct ReadyView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let face: BodyFace

    var body: some View {
        Group {
            switch family {
            // The system draws this one in the face's own colour.
            case .accessoryInline:
                ViewThatFits {
                    Text(face.line)
                    Text(face.bandLine)
                    Text(face.shortLine)
                }
            case .accessoryRectangular: WideReady(face: face)
            default:
                TorPart(tor: Tor(face), full: mode == .fullColor)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(face.readyWords)
            }
        }
        .containerBackground(
            family == .accessoryRectangular && scheme == .dark ? Color.readyGround : .clear, for: .widget)
    }
}

extension Color {
    /// Behind the rectangle on a dark face: "On a face" in `docs/body/watch-face-parts.png`.
    fileprivate static let readyGround = Color(hex: 0x0E0A22)
}

/// `rect` in `docs/body/source/gen.py`, which also serves the Smart Stack: the Ready dial, then the band word, the
/// Load range, and Sleep and Load.
private struct WideReady: View {
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let face: BodyFace

    var body: some View {
        let paint = BodyPaint(mode, scheme, face.band?.colour ?? .pink, old: false)
        let older = BodyPaint(mode, scheme, .pink, old: true).text
        let ring = BodyPaint(mode, scheme, face.band?.colour ?? .pink, old: face.ready.old)
        // The band word takes its colour on a dark face only: it cannot be read as text on a light one.
        let word = paint.full && scheme == .dark ? face.band?.colour ?? paint.text : paint.text
        HStack(spacing: 8) {
            ScoreDial(
                dial: face.ready, size: 48, line: 5, number: 16, fill: ring.fill,
                track: ring.track, edge: ring.full ? ring.track : .clear, text: ring.text)
            VStack(alignment: .leading, spacing: 2) {
                Text(face.block.title).display(16).foregroundStyle(word)
                    .lineLimit(1).minimumScaleFactor(0.6)
                // The range is one line, as in the picture. The other words say why there is none, and take two.
                Text(face.block.line).font(Type.sans(12, .medium)).foregroundStyle(paint.text)
                    .lineLimit(face.band == nil ? 2 : 1).minimumScaleFactor(0.7)
                if let sleep = face.under.first, let load = face.under.last {
                    let first = Text(sleep.text).foregroundStyle(sleep.old ? older : paint.muted)
                    let second = Text(load.text).foregroundStyle(load.old ? older : paint.muted)
                    Text("\(first) · \(second)").label(10).foregroundStyle(paint.muted)
                        .lineLimit(1).minimumScaleFactor(0.7)
                }
            }
        }
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .background {
            if paint.full && scheme == .dark { RoundedRectangle(cornerRadius: 14).fill(Color.readyGround) }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.wideWords)
    }
}

private struct LoadView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    @Environment(\.colorScheme) private var scheme
    let part: LoadFace

    var body: some View {
        let face = part.face
        if family == .accessoryCorner {
            let paint = BodyPaint(mode, scheme, .pink, old: face.load.old)
            CornerNumber(text: face.load.text, label: "LOAD", colour: paint.text, labelColour: paint.muted)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(face.loadWords)
                // The system draws the arc and places it.
                .widgetLabel { ProgressView(value: face.load.part).tint(paint.fill) }
        } else {
            let ground: DrawingGround = mode != .fullColor ? .tint : scheme == .light ? .light : .black
            LoadPart(drawing: LoadDrawing(face), look: part.look, ground: ground)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(face.loadWords)
        }
    }
}

private struct CornerNumber: View {
    let text, label: String
    let colour, labelColour: Color

    var body: some View {
        VStack(spacing: -2) {
            Text(text).display(15).foregroundStyle(colour)
            Text(label).label(7).foregroundStyle(labelColour)
        }
        .lineLimit(1).minimumScaleFactor(0.5)
    }
}

// MARK: Heart rate variability

struct HRVWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: HRVFace.kind, provider: HRVProvider()) { entry in
            HRVView(face: entry.face)
                .widgetURL(BodyFace.link)
        }
        .configurationDisplayName("Heart rate variability")
        .description("The newest reading your watch took, against your usual.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryRectangular])
    }
}

struct HRVEntry: TimelineEntry {
    let face: HRVFace
    var date: Date { face.date }
}

struct HRVProvider: TimelineProvider {
    /// A face part gets some 40 to 70 refreshes a day. The system spreads them, and may take longer than this.
    private static let again: TimeInterval = 20 * 60

    func placeholder(in context: Context) -> HRVEntry { HRVEntry(face: HRVFace([], usual: nil, at: .now)) }

    func getSnapshot(in context: Context, completion: @escaping (HRVEntry) -> Void) {
        completion(Self.entries(HRVLog.kept(in: HRVReader.folder))[0])
    }

    /// Reads Apple Health itself each time, so the number changes through the day with the phone away.
    func getTimeline(in context: Context, completion: @escaping (Timeline<HRVEntry>) -> Void) {
        let answer = Answer(call: completion)
        Task {
            let entries = Self.entries(await HRVReader().latest())
            answer.call(Timeline(entries: entries, policy: .after(.now + Self.again)))
        }
    }

    private static func entries(_ readings: [HRVReading]) -> [HRVEntry] {
        HRVFace.timeline(readings, folder: HRVReader.folder).map(HRVEntry.init)
    }

    /// WidgetKit's callback, called once, from any thread.
    private struct Answer: @unchecked Sendable {
        let call: (Timeline<HRVEntry>) -> Void
    }
}

/// Black in both looks, as a watch face is.
private struct HRVPaint {
    let text, muted, label, fill, faint, marker: Color
    let full: Bool

    init(_ mode: WidgetRenderingMode, old: Bool) {
        full = mode == .fullColor
        if full {
            (text, muted, marker) = (old ? .dim : .white, Look.black.muted, old ? .dim : .white)
            (label, fill, faint) = (old ? .dim : .pink, old ? .dim : .pink, Color(hex: 0x3A2A4A))
        } else {
            (text, muted, marker) = (.white.opacity(old ? 0.55 : 1), .white.opacity(0.7), .white)
            (label, fill, faint) = (.white.opacity(0.7), .white.opacity(old ? 0.5 : 0.8), .white.opacity(0.25))
        }
    }
}

private struct HRVView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    let face: HRVFace

    var body: some View {
        let paint = HRVPaint(mode, old: face.old)
        Group {
            switch family {
            case .accessoryCorner: corner(paint)
            case .accessoryRectangular: WideHRV(face: face, paint: paint)
            default: RoundHRV(face: face, paint: paint)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.words)
        .containerBackground(family == .accessoryRectangular ? Color.ink : .clear, for: .widget)
    }

    /// The system draws the arc and its marker. With no usual there is no place for a marker, so the arc is words.
    @ViewBuilder
    private func corner(_ paint: HRVPaint) -> some View {
        let number = CornerNumber(text: face.text, label: "HRV MS", colour: paint.text, labelColour: paint.label)
        if let place = face.place {
            number.widgetLabel {
                Gauge(value: place) { Text("HRV") }
                    .tint(
                        Gradient(stops: [
                            .init(color: paint.fill, location: 0), .init(color: paint.fill, location: place),
                            .init(color: paint.faint, location: place), .init(color: paint.faint, location: 1),
                        ]))
            }
        } else {
            number.widgetLabel { Text(face.read ?? "NO READING YET") }
        }
    }
}

/// `hrvring` in `docs/look-culture/screens/source/screens.py`: three quarters of a circle, open at the foot. The
/// drawing is 56 wide and its marker reaches 2 further, so it is laid out on 60.
private struct RoundHRV: View {
    let face: HRVFace
    let paint: HRVPaint

    var body: some View {
        GeometryReader { space in
            let side = min(space.size.width, space.size.height)
            let unit = side / 60
            ZStack {
                if paint.full { Circle().fill(Color.ink).padding(2 * unit) }
                arc(to: 1, unit).stroke(paint.faint, style: StrokeStyle(lineWidth: 6 * unit, lineCap: .round))
                if let place = face.place {
                    arc(to: place, unit).stroke(paint.fill, style: StrokeStyle(lineWidth: 6 * unit, lineCap: .round))
                        .widgetAccentable()
                }
                if paint.full {
                    arc(to: 1, unit).stroke(
                        Color.black,
                        style: StrokeStyle(lineWidth: 2 * unit, lineCap: .round, dash: [0.1 * unit, 6.3 * unit]))
                }
                if let place = face.place {
                    let turn = Angle.degrees(135 + 270 * place).radians
                    Circle().fill(paint.marker)
                        .frame(width: 10 * unit, height: 10 * unit)
                        .overlay(Circle().stroke(Color.black, lineWidth: 2 * unit))
                        .offset(x: 24 * unit * cos(turn), y: 24 * unit * sin(turn))
                }
                VStack(spacing: 0) {
                    Text(face.text).display(17 * unit).foregroundStyle(paint.text)
                    Text("HRV MS").label(7 * unit).foregroundStyle(paint.label)
                }
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(width: 38 * unit)
            }
            .frame(width: side, height: side)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func arc(to part: Double, _ unit: CGFloat) -> some Shape {
        Circle().inset(by: 6 * unit).trim(from: 0, to: 0.75 * part).rotation(.degrees(135))
    }
}

private struct WideHRV: View {
    let face: HRVFace
    let paint: HRVPaint

    var body: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text(face.label).label(8).foregroundStyle(paint.label)
                HStack(alignment: .firstTextBaseline, spacing: 2) {
                    Text(face.text).display(28)
                    if face.known { Text("ms").display(12) }
                }
                .foregroundStyle(paint.text)
                Text(face.known ? face.against ?? "No usual yet" : "No reading yet")
                    .font(Type.sans(10)).foregroundStyle(paint.muted)
            }
            .fixedSize()
            VStack(alignment: .trailing, spacing: 2) {
                if !face.line.isEmpty { HRVLine(face: face, paint: paint) }
                if let read = face.read {
                    Text(read).label(8).foregroundStyle(paint.muted).lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { if paint.full { RoundedRectangle(cornerRadius: 16).fill(Color.ink) } }
    }
}

/// Today's readings in time order, the newest one marked, over a dashed line at his usual.
private struct HRVLine: View {
    let face: HRVFace
    let paint: HRVPaint

    var body: some View {
        Canvas { context, size in
            let box = CGRect(origin: .zero, size: size).insetBy(dx: 5, dy: 6)
            func height(_ y: Double) -> CGFloat { box.maxY - box.height * y }
            let points = face.line.map { CGPoint(x: box.minX + box.width * $0.x, y: height($0.y)) }
            func dot(_ at: CGPoint, _ radius: CGFloat) -> Path {
                Path(ellipseIn: CGRect(x: at.x - radius, y: at.y - radius, width: 2 * radius, height: 2 * radius))
            }
            if let usual = face.usualHeight {
                var path = Path()
                path.move(to: CGPoint(x: 0, y: height(usual)))
                path.addLine(to: CGPoint(x: size.width, y: height(usual)))
                context.stroke(
                    path, with: .color(paint.full ? .dim : paint.muted), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
            }
            var path = Path()
            path.addLines(points)
            context.stroke(
                path, with: .color(paint.fill), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round))
            // With a reading every few minutes, dots would run into each other.
            if points.count <= 12 {
                for point in points.dropLast() { context.fill(dot(point, 1.5), with: .color(paint.fill)) }
            }
            if let newest = points.last {
                context.fill(dot(newest, 3.5), with: .color(paint.marker))
                context.stroke(dot(newest, 3.5), with: .color(paint.fill), lineWidth: 1.5)
            }
        }
        .frame(height: 34)
        .widgetAccentable()
    }
}

// MARK: Previews

extension BodyFaceEntry {
    /// A made-up Ready score for the previews. A day in the year 9999 is never old.
    fileprivate static func made(_ ready: Double?, _ band: String? = nil, day: String = "9999-01-01") -> BodyFaceEntry {
        var body = PackBody(day: day)
        body.ready = ready.map { .init(day: day, value: $0, band: band) }
        return BodyFaceEntry(face: BodyFace(body, at: .now))
    }
}

#Preview("Go", as: .accessoryCircular) {
    ReadyWidget()
} timeline: {
    BodyFaceEntry.made(72, "Go")
}

#Preview("Ease off", as: .accessoryCircular) {
    ReadyWidget()
} timeline: {
    BodyFaceEntry.made(48, "Ease off")
}

#Preview("Rest", as: .accessoryCircular) {
    ReadyWidget()
} timeline: {
    BodyFaceEntry.made(23, "Rest")
}

#Preview("Old score", as: .accessoryCircular) {
    ReadyWidget()
} timeline: {
    BodyFaceEntry.made(64, "Go", day: "2000-01-01")
}

#Preview("No score", as: .accessoryCircular) {
    ReadyWidget()
} timeline: {
    BodyFaceEntry.made(nil)
}

extension LoadEntry {
    /// A made-up Load for the previews, with an aim of 11.5 to 14.5. A day in the year 9999 is never old.
    fileprivate static func made(_ load: Double?, _ look: LoadChoice, day: String = "9999-01-01") -> LoadEntry {
        var body = PackBody(day: day)
        body.load = load.map { .init(day: day, value: $0) }
        body.loadTop = 21
        body.ready = .init(day: day, value: 72, band: "Go", from: 11.5, to: 14.5)
        return LoadEntry(part: LoadFace(BodyFace(body, at: .now), choice: look))
    }
}

#Preview("Muscle", as: .accessoryCircular) {
    LoadWidget()
} timeline: {
    LoadEntry.made(4.2, .muscle)
    LoadEntry.made(12.6, .muscle)
    LoadEntry.made(9.2, .muscle, day: "2000-01-01")
    LoadEntry.made(nil, .muscle)
}

#Preview("Pulse", as: .accessoryCircular) {
    LoadWidget()
} timeline: {
    LoadEntry.made(4.2, .pulse)
    LoadEntry.made(19, .pulse)
    LoadEntry.made(9.2, .pulse, day: "2000-01-01")
    LoadEntry.made(nil, .pulse)
}

#Preview("Bundle", as: .accessoryCircular) {
    LoadWidget()
} timeline: {
    LoadEntry.made(4.2, .bundle)
    LoadEntry.made(17.3, .bundle)
    LoadEntry.made(9.2, .bundle, day: "2000-01-01")
    LoadEntry.made(nil, .bundle)
}
