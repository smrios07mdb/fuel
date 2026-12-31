// Draws every screen of the watch app with the app's own views, on a Mac and with no simulator. Every word and number
// is made up. From the repo root: bash docs/design/dec30-one-app/source/watch.sh <folder> <pack.json> <day>
//
// watch.sh compiles this with copies of the app's views. Nothing of a view is changed but `import WatchKit`. What a
// Mac does not have is stood in for below: the crown, the watch's taps, and the model, which here holds the app's own
// stores in a temporary folder. The pack comes from the real page, and the scores of the day are added here.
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
        let page = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))
        let day = CommandLine.arguments[3]
        _ = NSApplication.shared
        // The page's own fonts, as Type.register does from the app's bundle.
        for file in (try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: "fonts"), includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        home(page, day)
        body(page, day)
        workout(page, day)
        food(page, day)
        first()
    }

    /// The pack of the page with the day's scores in it, as the iPhone adds them.
    static func scored(_ page: Data, _ body: PackBody?) -> Data {
        var pack = try! JSONDecoder().decode(Pack.self, from: page)
        pack.body = body
        return try! JSONEncoder().encode(pack)
    }

    /// A day's three scores. `aim`: the Load to aim for.
    static func scores(
        _ day: String, sleep: Double?, atp: Double?, band: String = "Go", load: Double?, aim: (Double, Double)? = (11.5, 14.5)
    ) -> PackBody {
        var body = PackBody(day: day)
        if let sleep { body.sleep = PackBody.Score(day: day, value: sleep) }
        if let atp { body.ready = PackBody.Ready(day: day, value: atp, band: band, from: aim?.0, to: aim?.1, trend: "level") }
        if let load { body.load = PackBody.Score(day: day, value: load) }
        // Made-up heart readings come with an ATP: the resting rate and his usual heart rate variability.
        if atp != nil {
            body.resting = PackBody.Resting(day: day, value: 52)
            body.rmssd = PackBody.Usual(mean: 60, low: 48, high: 72)
        }
        return body
    }

    /// The five pages a swipe moves between, as they open. Then each whole list, and two in the Black look.
    @MainActor static func home(_ page: Data, _ day: String) {
        let model = watch(scored(page, scores(day, sleep: 84, atp: 72, load: 12.6)))
        picture("01-body", dots: 0) { BodyPage(model: model, shown: true) {} }
        picture("02-body-whole", dots: 0, tall: 420) { BodyPage(model: model, shown: true) {} }
        picture("10-train", dots: 1) { TrainScreen(model: model, shown: true, covered: false, fix: { _ in }) {} }
        picture("30-food", dots: 2) { FoodScreen(model: model) { _ in } }
        picture("31-food-whole", dots: 2, tall: 420) { FoodScreen(model: model) { _ in } }
        picture("34-weight", dots: 3) { WeightScreen(model: model, shown: true) }
        picture("35-settings", dots: 4) { SettingsScreen(model: model) }
        picture("08-apple") { AppleScreen(model: model) {} }
        picture("40-body-black", look: .black, dots: 0) { BodyPage(model: model, shown: true) {} }
        picture("41-train-black", look: .black, dots: 1) { TrainScreen(model: model, shown: true, covered: false, fix: { _ in }) {} }
        picture("42-food-black", look: .black, dots: 2) { FoodScreen(model: model) { _ in } }
    }

    /// Body on other days: a hard one, a rest day, a score from yesterday, the first week, nothing at all, a warning.
    @MainActor static func body(_ page: Data, _ day: String) {
        let format = DateFormatter()
        format.dateFormat = "yyyy-MM-dd"
        let before = format.string(from: format.date(from: day)!.addingTimeInterval(-86_400))
        var warned = scores(day, sleep: 84, atp: 72, load: 12.6)
        warned.warnings = [BodyScores.Warning(id: "wrist", diff: 0.8)]
        var learning = scores(day, sleep: 84, atp: nil, load: 4.2)
        learning.learning = true
        let days: [(String, PackBody?)] = [
            ("03-body-ease-off", scores(day, sleep: 48, atp: 41, band: "Ease off", load: 17.3)),
            ("04-body-rest", scores(day, sleep: 20, atp: 31, band: "Rest", load: 2.4, aim: (0, 10.5))),
            ("05-body-learning", learning),
            ("06-body-old", scores(before, sleep: 84, atp: 72, load: 12.6)),
            ("07-body-none", nil),
            ("09-body-warning", warned),
        ]
        for (name, body) in days {
            let model = watch(scored(page, body))
            picture(name, dots: 0) { BodyPage(model: model, shown: true) {} }
        }
    }

    /// One workout from its first warm-up set to Done.
    @MainActor static func workout(_ page: Data, _ day: String) {
        let model = watch(scored(page, scores(day, sleep: 84, atp: 72, load: 12.6)))
        guard let training = model.training, let next = model.watch?.nextWorkout else { return print("no workout in the pack") }
        training.open(next)
        // Started three quarters of an hour ago.
        training.start(now: Date().addingTimeInterval(-2700))
        let heart = Heart(rate: 112, at: .now)
        func set(_ name: String, look: Look = .light, changing: WorkoutStep? = nil) {
            guard let workout = training.workout, let step = changing ?? training.session?.place else { return }
            picture(name, look: look) {
                SetScreen(
                    training: training, workout: workout, step: step, changing: changing != nil, dialed: Dialed(), overview: {},
                    words: {}, openNote: {}, save: { _, _ in }, undo: changing == nil ? nil : {}
                ).environment(\.heart, heart)
            }
        }
        func rest(_ name: String, look: Look = .light, wristDown: Bool = false) {
            guard let rest = training.session?.rest else { return print("no rest for", name) }
            picture(name, look: look, clock: !wristDown) {
                RestScreen(training: training, rest: rest, lime: .constant(false), add: { _ in }, done: {}, change: { _ in })
                    .environment(\.heart, heart).environment(\.isLuminanceReduced, wristDown)
            }
        }
        var done: WorkoutStep?
        var (warm, work) = (0, 0)
        // Every set of the first exercise. A set ticked a quarter of an hour ago has its rest over.
        while let step = training.session?.place, step.slot == 0 {
            if step.warmup { warm += 1 } else { work += 1 }
            if step.warmup && warm == 1 { set("12-set-warm-up") }
            if !step.warmup && work == 1 {
                set("13-set")
                // Swap is offered for an exercise with something to pick, before its first working set.
                picture("21-swap") { SwapScreen(training: training, slot: 0, pick: { _ in }, back: {}).environment(\.heart, heart) }
                set("43-set-black", look: .black)
            }
            let over = !step.warmup && work == 2
            try? training.tick(
                step, weight: step.warmup ? nil : 25 / lbPerKg, reps: step.warmup ? nil : 9, now: over ? Date().addingTimeInterval(-900) : .now)
            if step.warmup && warm == 1 { rest("14-rest-warm-up") }
            if !step.warmup && work == 1 {
                done = step
                rest("15-rest")
                rest("44-rest-black", look: .black)
            }
            if over {
                rest("16-rest-over")
                rest("17-wrist-down", look: .black, wristDown: true)
            }
            training.endRest()
        }
        guard let workout = training.workout else { return }
        var open = OpenExercise()
        func list(_ name: String, tall: CGFloat? = nil) {
            picture(name, tall: tall) {
                OverviewScreen(
                    training: training, workout: workout, open: .constant(open), press: { _, _ in }, close: {}, change: { _ in },
                    end: {}
                ).environment(\.heart, heart)
            }
        }
        list("18-workout")
        open.tap(0)
        list("19-workout-open", tall: 420)
        if let done { set("20-change-a-set", changing: done) }
        if let exercise = workout.exercise(0) {
            picture("22-how-to") {
                WordsScreen(exercise: exercise, target: training.target(exercise)) {}.environment(\.heart, heart)
            }
            picture("23-note") {
                NoteScreen(name: exercise.name, note: exercise.yourNote ?? "No note.") {}.environment(\.heart, heart)
            }
        }
        // The rest of the workout, then its end.
        while let step = training.session?.place {
            try? training.tick(step, weight: step.warmup ? nil : 40 / lbPerKg, reps: step.warmup ? nil : 13)
            training.endRest()
        }
        picture("24-end") { FinishScreen(model: model, training: training, back: {}, dontSave: {}, saved: { _ in }).environment(\.heart, heart) }
        picture("25-dont-save") {
            DontSaveScreen(sets: training.takeBackCount, warmups: training.takeBackWarmups, keep: {}, delete: {})
                .environment(\.heart, heart)
        }
        if let block = training.session?.block, let summary = training.summary() {
            let key = Entry.Key(block: block, cycle: workout.cycle, day: workout.day)
            picture("26-how-hard") { FeltScreen(model: model, workout: key) { _ in } }
            let saved = SavedWorkout(key: key, summary: summary, averageHeart: 104, kcal: 212, inHealth: true)
            var felt = Pack.Felt()
            felt.effort = 7
            picture("27-done") { SavedScreen(model: model, saved: saved, felt: felt) {} }
        }
    }

    /// A meal logged, with Undo.
    @MainActor static func food(_ page: Data, _ day: String) {
        let model = watch(scored(page, nil))
        guard let meal = model.watch?.pack?.saved.first else { return }
        let total = meal.items.reduce(into: Pack.Macros(kcal: 0, p: 0, c: 0, f: 0)) { sum, item in
            sum.kcal += item.kcal
            sum.p += item.p
            sum.c += item.c
            sum.f += item.f
        }
        picture("32-meal-logged") { LoggedScreen(model: model, logged: Logged(id: "made-up", name: meal.name, total: total)) {} }
    }

    /// A watch that has had nothing from the iPhone yet.
    @MainActor static func first() {
        let model = watch(nil)
        picture("50-first-body", dots: 0) { BodyPage(model: model, shown: true) {} }
        picture("51-first-train", dots: 1) { TrainScreen(model: model, shown: true, covered: false, fix: { _ in }) {} }
        picture("52-first-food", dots: 2) { FoodScreen(model: model) { _ in } }
    }
}
