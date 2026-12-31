// Draws the watch's Body page as it is built, with the app's own views, on a Mac and with no simulator. Every number is
// made up. From the repo root: bash docs/design/dec31-watch-readings/source/watch.sh <folder>
//
// The stand-ins and `picture` are those of docs/design/dec30-one-app/source/watch.swift. sheets.cjs beside this file
// lays the new list under these pictures.
import AppKit
import SwiftUI

@testable import FuelCore

// MARK: What a Mac does not have

/// The watch's taps and its screen size: the largest watch, the only size mTOR is laid out for.
final class WKInterfaceDevice {
    enum Haptic { case click, success, notification, directionUp, directionDown, failure, retry, start, stop }
    static func current() -> WKInterfaceDevice { WKInterfaceDevice() }
    func play(_ haptic: Haptic) {}
    var screenBounds: CGRect { CGRect(x: 0, y: 0, width: 211, height: 257) }
}

/// The crown: a Mac has none, and the pictures show each screen at rest.
enum Crown { case low, medium, high }
extension View {
    func digitalCrownRotation(
        _ value: Binding<Double>, from: Double, through: Double, by: Double? = nil, sensitivity: Crown = .high,
        isContinuous: Bool = false, isHapticFeedbackEnabled: Bool = true
    ) -> some View { self }
    func digitalCrownRotation(_ value: Binding<Double>) -> some View { self }
}

/// The workout under way in Health: a heart rate and calories to show.
@MainActor final class LiveWorkout {
    var heart: (rate: Int, at: Date)? = (rate: 112, at: .now)
    var averageHeart: Int? = 104
    var kcal: Int? = 212
    func discard() {}
}

/// The app's model, with the app's own stores in a temporary folder and nothing from Health or the phone.
@MainActor final class WatchModel {
    let store: WatchStore?
    let workouts: WorkoutStore?
    let live = LiveWorkout()
    var vibration = Vibration.longThreeShort
    var endedByPack = 0
    var hrv: [HRVReading] = []
    var ready: LiveReady?
    var slept = false
    var why: LiveWhy.Line?
    var day: String { watch?.pack?.body?.day(at: .now, slept: slept) ?? Day.name(.now) }
    var watch: WatchStore? { store }
    var training: WorkoutStore? { workouts }

    /// `pack`: nil is a watch that has had nothing from the iPhone.
    init(folder: URL, pack: Data?) {
        if let pack { try! pack.write(to: folder.appending(path: "pack.json")) }
        store = try? WatchStore(folder: folder)
        workouts = store.map { WorkoutStore(watch: $0, folder: folder) }
    }

    func log(_ entry: Entry) -> Bool { (try? store?.log(entry)) != nil }
    func answer(_ workout: Entry.Key, _ mine: Pack.Felt) -> Pack.Felt? { mine }
    func saveApple(_ score: Int, answers: AppleAnswers, sleepScore: Int?) -> (entry: Entry, shown: Double?)? { nil }
    func train(_ change: (WorkoutStore) throws -> Void) -> Bool {
        guard let workouts else { return false }
        return (try? change(workouts)) != nil
    }
    func choose(_ vibration: Vibration) { self.vibration = vibration }
    func saveWorkout(skipHealth: Bool) async -> Bool? { nil }
    func refresh() {}
    func askForHealth() async {}
    func readReady(atOnce: Bool = false, redraw: Bool = false) async {}
    func readHRV() async {}
    func receiveFromPhone() async {}
    /// How asking the iPhone for the pack goes.
    enum Ask { case quiet, asking, noAnswer, nothingThere }
    var ask = Ask.quiet
    func retry() {}
}

// MARK: The pictures

nonisolated(unsafe) var out = URL(fileURLWithPath: ".")
let wide: CGFloat = 211, high: CGFloat = 257, corner: CGFloat = 52
/// A set is logged in kg, and the made-up program is in lb.
let lbPerKg = 2.204_622_621_8

/// One screen as the watch shows it: 211 by 257 points, two pixels to a point. `tall`: as long as the screen's whole
/// list, to show what a scroll brings up. `dots`: which of the five pages it is, for the dots at the foot.
@MainActor func picture(
    _ name: String, look: Look = .light, dots page: Int? = nil, tall: CGFloat? = nil, clock: Bool = true,
    @ViewBuilder _ screen: () -> some View
) {
    let height = tall ?? high
    let whole = ZStack(alignment: .top) {
        look.ground
        screen().frame(width: wide, height: height, alignment: .top)
        if let page { PageDots(count: WatchPage.allCases.count, current: page) }
        // The time is the system's on the Black look: drawn here in its place. Light draws its own.
        if clock {
            if look == .light { Clock().environment(\.look, .light) } else {
                Text("9:41").label(10, medium: true).foregroundStyle(look.text)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                    .padding(.top, 13).padding(.trailing, 21)
            }
        }
    }
    .frame(width: wide, height: height)
    .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
    .environment(\.look, look)
    let host = NSHostingView(rootView: whole)
    host.frame = CGRect(x: 0, y: 0, width: wide, height: height)
    let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    window.contentView = host
    window.backgroundColor = .clear
    host.layoutSubtreeIfNeeded()
    // What a screen does as it appears, such as measuring its words, happens on the next turns of the loop.
    RunLoop.main.run(until: Date().addingTimeInterval(0.25))
    host.layoutSubtreeIfNeeded()
    let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: Int(wide * 2), pixelsHigh: Int(height * 2), bitsPerSample: 8,
        samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    bitmap.size = host.bounds.size
    host.cacheDisplay(in: host.bounds, to: bitmap)
    try! bitmap.representation(using: .png, properties: [:])!.write(to: out.appending(path: "\(name).png"))
    print(name)
}

/// A new watch with the pack, in a folder of its own.
@MainActor func watch(_ pack: Data?) -> WatchModel {
    let folder = FileManager.default.temporaryDirectory.appending(path: "mtor-one-app-\(UUID().uuidString)")
    try! FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let model = WatchModel(folder: folder, pack: pack)
    // A day with an ATP has made-up heart rate variability readings from the last hours too.
    if model.watch?.pack?.body?.rmssd != nil {
        model.hrv = [(5.0, 58.0), (3, 66), (1, 63)].map { HRVReading(at: Date().addingTimeInterval(-$0.0 * 3600), ms: $0.1) }
    }
    return model
}

@main struct Draw {
    @MainActor static func main() throws {
        out = URL(fileURLWithPath: CommandLine.arguments[1])
        // The made-up pack of the tests. The day's scores are added here, as the iPhone adds them.
        let page = try Data(contentsOf: URL(fileURLWithPath: "apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json"))
        _ = NSApplication.shared
        for file in (try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: "fonts"), includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        let today = Day.name(.now)
        let before = Day.name(Date().addingTimeInterval(-86_400))
        for (look, name) in [(Look.light, "light"), (Look.black, "black")] {
            let good = watch(scored(page, scores(today, sleep: 84, atp: 72, load: 12.6)))
            picture("body-\(name)", look: look, dots: 0) { BodyPage(model: good, shown: true) {} }
            picture("body-whole-\(name)", look: look, tall: 330) { BodyPage(model: good, shown: true) {} }
            let old = watch(scored(page, scores(before, sleep: 84, atp: 72, load: 12.6)))
            picture("old-whole-\(name)", look: look, tall: 330) { BodyPage(model: old, shown: true) {} }
            // A day with a live ATP, the usual state by day: "This morning 72" and the line of why stand above the list.
            var body = scores(today, sleep: 84, atp: 72, load: 12.6)
            var usuals = PackBody.Live()
            usuals.wake = (Date().timeIntervalSince1970 - 3600) * 1000
            // His usual Sleep and Load, so that the live number has something to go by.
            (usuals.sleep, usuals.recentSleep, usuals.load, usuals.recentLoad) = (80, 80, 10, 10)
            body.live = usuals
            let rules = try JSONDecoder().decode(
                ScoreSettings.self, from: Data(contentsOf: URL(fileURLWithPath: "apple/FuelCore/Sources/FuelCore/scores.json")))
            let live = watch(scored(page, body))
            live.ready = LiveReady(body, nil, now: .now, settings: rules, calendar: .current)
            live.why = LiveWhy.Line(words: "Weights saved. 7 spent", spoken: "Weights saved. 7 points spent")
            picture("live-whole-\(name)", look: look, tall: 330) { BodyPage(model: live, shown: true) {} }
            // The same day with a warning, which stands under the aim.
            body.warnings = [BodyScores.Warning(id: "wrist", diff: 0.8)]
            let warned = watch(scored(page, body))
            (warned.ready, warned.why) = (live.ready, live.why)
            picture("warned-whole-\(name)", look: look, tall: 360) { BodyPage(model: warned, shown: true) {} }
            let none = watch(nil)
            picture("none-\(name)", look: look, dots: 0) { BodyPage(model: none, shown: true) {} }
        }
    }

    static func scored(_ page: Data, _ body: PackBody?) -> Data {
        var pack = try! JSONDecoder().decode(Pack.self, from: page)
        // These drawings are from before the list was built: with none sent the page has the two tiles they start from.
        (pack.body, pack.chosen) = (body, nil)
        return try! JSONEncoder().encode(pack)
    }

    static func scores(_ day: String, sleep: Double, atp: Double, load: Double) -> PackBody {
        var body = PackBody(day: day)
        body.sleep = PackBody.Score(day: day, value: sleep)
        body.ready = PackBody.Ready(day: day, value: atp, band: "Go", from: 11.5, to: 14.5, trend: "level")
        body.load = PackBody.Score(day: day, value: load)
        body.loadTop = 21
        body.resting = PackBody.Resting(day: day, value: 51)
        body.rmssd = PackBody.Usual(mean: 60, low: 48, high: 72)
        return body
    }
}
