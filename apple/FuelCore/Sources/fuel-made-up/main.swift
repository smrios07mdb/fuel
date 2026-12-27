import FuelCore
import Foundation

// The made-up readings for test/apple/open.mjs, which opens the finished apps before they go to TestFlight. Every number
// here is made up. They go through the same `BodyStore`, `AppleScores` and `WatchStore` as the apps', so the files are
// the apps' own. The next version's check runs this one's `fill`, built with this one's FuelCore: keep how it is called.
//
//   fuel-made-up fill <folder> <days>   phone/Body and phone/Apple beside phone/fuel.json, and watch/ from pack.json
//   fuel-made-up scores <folder>        what the two apps must show for today, as JSON

struct Refused: Error { let text: String }

/// A number from 0 up to 1 that is always the same for the same place.
func chance(_ a: Int, _ b: Int = 0) -> Double {
    var x = UInt64(truncatingIfNeeded: a &* 1_000_003 &+ b) &+ 0x9E37_79B9_7F4A_7C15
    x = (x ^ (x >> 30)) &* 0xBF58_476D_1CE4_E5B9
    x = (x ^ (x >> 27)) &* 0x94D0_49BB_1331_11EB
    return Double((x ^ (x >> 31)) % 10_000) / 10_000
}

struct MadeUp: BodyStore.Source {
    let start, now: Date
    let lifting: [Range<Date>]
    let calendar: Calendar
    private let watch = "com.apple.health.made-up-watch"

    func first(_ kind: BodyStore.Kind) async throws -> Date? { start }
    func heart(day: Range<Date>) async throws -> [BodyDays.Beat] { [] }

    func readings(days: [Range<Date>], nights: Range<Date>) async throws -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        var read = BodyDays.Readings()
        var day = calendar.startOfDay(for: nights.lowerBound)
        while day < nights.upperBound {
            let next = calendar.date(byAdding: .day, value: 1, to: day)!
            add(day, to: &read, awake: days.contains(day))
            day = next
        }
        return read
    }

    private func add(_ day: Date, to read: inout BodyDays.Readings, awake: Bool) {
        let number = Int(day.timeIntervalSince1970 / 86400)
        func at(_ hours: Double) -> Date { day.addingTimeInterval(hours * 3600) }
        // Up at about 6:45, after about seven and a half hours.
        let wake = at(6.5 + chance(number, 1) / 2)
        let bed = wake.addingTimeInterval(-(7 + chance(number, 2)) * 3600)
        let stages: [BodyDays.Stage] = [.core, .deep, .core, .rem, .awake]
        var from = bed
        var turn = 0
        while from < wake {
            let stage = stages[turn % stages.count]
            let to = min(from.addingTimeInterval(stage == .awake ? 240 : 1500), wake)
            read.sleep.append(.init(start: from, end: to, stage: stage, source: watch))
            (from, turn) = (to, turn + 1)
        }
        func sample(_ at: Date, _ value: Double) -> BodyDays.Sample {
            .init(start: at, end: at.addingTimeInterval(60), value: value, source: watch)
        }
        for i in 0..<40 {
            let at = bed.addingTimeInterval(Double(i) * 600 + 300)
            read.hrv.append(sample(at, 50 + chance(number, 3) * 16 + chance(number, 100 + i) * 6))
            read.breathing.append(sample(at, 13.8 + chance(number, 4) * 0.5))
        }
        read.wrist.append(.init(start: bed, end: wake, value: 34.4 + chance(number, 5) * 0.3, source: watch))
        guard awake else { return }

        read.resting.append(sample(at(12), 51 + chance(number, 6) * 4))
        if number % 7 == 0 { read.vo2max.append(sample(at(12), 45 + chance(number, 7))) }
        for hour in 0..<24 where at(Double(hour)) < now {
            read.steps[at(Double(hour))] = (7..<22).contains(hour) ? (chance(number, 10 + hour) * 1200).rounded() : 0
            read.energy[at(Double(hour))] = (7..<22).contains(hour) ? 120 : 75
        }
        let walk = at(7.5)..<at(8)
        if walk.upperBound < now {
            read.workouts.append(
                .init(start: walk.lowerBound, end: walk.upperBound, name: "Walking", source: watch, estimated: 3))
        }
        let lift = lifting.first { calendar.isDate($0.lowerBound, inSameDayAs: day) }
        if let lift {
            read.workouts.append(
                .init(
                    start: lift.lowerBound, end: lift.upperBound, name: "Strength training",
                    source: "io.github.smrios07mdb.fuel", rated: 7))
        }
        // Every minute of the day has a heart rate.
        for minute in 0..<1440 {
            let time = day.addingTimeInterval(Double(minute) * 60)
            guard time < now else { break }
            let base: Double =
                if lift?.contains(time) == true { 125 } else if walk.contains(time) { 98 } else if time < wake { 50 } else { 70 }
            read.heart.append(.init(at: time, bpm: base + chance(number, 1000 + minute) * (base > 110 ? 30 : 8)))
        }
    }
}

func fill(_ folder: URL, days: Int) async throws {
    let (phone, watch) = (folder.appending(path: "phone"), folder.appending(path: "watch"))
    let (now, calendar) = (Date.now, HealthDays.calendar())
    let log = try TrainingLog(Data(contentsOf: phone.appending(path: FileStore.dataFile)))
    let lifting = log.sessions.map {
        Date(timeIntervalSince1970: $0.start / 1000)..<Date(timeIntervalSince1970: $0.end / 1000)
    }
    let start = calendar.date(byAdding: .day, value: -days, to: calendar.startOfDay(for: now))!
    try await BodyStore(folder: phone).update(
        from: MadeUp(start: start, now: now, lifting: lifting, calendar: calendar), now: now, calendar: calendar)
    // A phone with Apple Health connected (BodyReads.swift).
    try Data().write(to: phone.appending(path: "health-connected"))

    // Apple's Readiness, as he types it in on the watch. These are in no backup, so an update must keep them.
    let inbox = Inbox(folder: phone)
    for back in 1...5 {
        var ours = AppleOurs()
        (ours.value, ours.morning) = (60 + Double(back), 64)
        let score = Entry.apple(
            4 + back % 4, marks: .init(activity: .lowering, vitals: .raising, sleep: .notShown), sleepScore: 80 + back,
            ours: ours, at: calendar.date(byAdding: .day, value: -back, to: now)!)
        try inbox.receive(score.data())
    }
    guard try AppleScores(folder: phone).take(from: inbox, now: now) else { throw Refused(text: "no Apple scores") }

    let body = try PackBody.make(folder: phone, now: now, calendar: calendar)
    try body.keep(in: phone)
    let pack = try Wire.adding(body, to: Data(contentsOf: folder.appending(path: "pack.json")))
    try FileManager.default.createDirectory(at: watch, withIntermediateDirectories: true)
    let store = try WatchStore(folder: watch, now: now)
    try store.receive(.pack(pack), now: now)
    guard let meal = store.pack?.saved.first else { throw Refused(text: "the watch cannot read the pack") }
    // Two entries that the iPhone does not have yet: these are on the watch only, so an update must keep them.
    try store.log(.meal(meal, saved: true))
    var weight = Entry(.weight)
    weight.kg = 82.5
    try store.log(weight)
}

/// As the screen reader says them.
struct Shown: Encodable { let sleep, atp, load: String }

func scores(_ folder: URL) throws -> [String: Shown] {
    let calendar = HealthDays.calendar()
    let day = try BodyScreen.reply(
        folder: folder.appending(path: "phone"), day: Day.name(.now), calendar: calendar)
    // As BodyPage in the watch app draws it: the live ATP, here with nothing read from Health since the pack came.
    let body = try WatchStore(folder: folder.appending(path: "watch"), readOnly: true).pack?.body
    let live = LiveReady(body, nil, settings: try ScoreSettings.bundled(), calendar: calendar)
    let face = BodyFace(body, live: live, at: .now)
    guard let sleep = day.sleep, let ready = day.ready, let load = day.load, let band = day.band, face.band != nil,
        ![face.sleep, face.ready, face.load].contains(where: { $0 == .unknown || $0.old })
    else { throw Refused(text: "the made-up data has no scores for today") }
    return [
        "phone": Shown(
            sleep: "\(Int(sleep.rounded()))", atp: "\(BodyScores.name) \(Int(ready.rounded())) percent, \(band)",
            load: String(format: "%.1f", load)),
        "watch": Shown(sleep: face.sleepWords, atp: face.readyWords, load: face.loadWords),
    ]
}

do {
    let arguments = CommandLine.arguments
    switch arguments.dropFirst().first {
    case "fill" where arguments.count == 4:
        guard let days = Int(arguments[3]) else { throw Refused(text: "the days are not a number") }
        try await fill(URL(filePath: arguments[2]), days: days)
    case "scores" where arguments.count == 3:
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        print(String(decoding: try encoder.encode(scores(URL(filePath: arguments[2]))), as: UTF8.self))
    default: throw Refused(text: "use: fuel-made-up fill <folder> <days>, or fuel-made-up scores <folder>")
    }
} catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
