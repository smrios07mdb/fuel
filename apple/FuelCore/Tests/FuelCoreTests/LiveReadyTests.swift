import Foundation
import Testing

@testable import FuelCore

// ATP through the day on the watch. Every number and every day here is made up.

private let utc = TimeZone(identifier: "UTC")!
private let calendar = HealthDays.calendar(utc)
private let settings = try! ScoreSettings.bundled()
/// Tuesday 2030-01-01, the day the fixture pack is about.
private let midnight = Date(timeIntervalSince1970: 1_893_456_000)
private let today = "2030-01-01"

private func at(_ hour: Double) -> Date { midnight + hour * 3600 }
private func ms(_ hour: Double) -> Double { at(hour).timeIntervalSince1970 * 1000 }

/// The morning and the usuals from the phone: awake at 7, usual Load 9, usual heart rate at rest 66.
private func morning(_ value: Double = 72, _ change: (inout PackBody.Live) -> Void = { _ in }) -> PackBody {
    var body = PackBody(day: today)
    body.ready = .init(day: today, value: value, band: "Go", from: 11.5, to: 14.5)
    body.loadTop = 21
    var live = PackBody.Live()
    (live.wake, live.resting, live.top) = (ms(7), 55, 180)
    (live.load, live.sleep, live.recentLoad, live.recentSleep) = (9, 82, 9, 82)
    live.heart = .init(mean: 66, spread: 4)
    change(&live)
    body.live = live
    return body
}

/// A reading every 5 minutes from 7 up to `hour`, but where `busy` has one each minute.
private func beats(to hour: Double, bpm: Double = 66, busy: [(from: Double, to: Double, bpm: Double)] = [])
    -> [BodyDays.Beat]
{
    stride(from: 7 * 60, to: hour * 60, by: 1).compactMap { minute in
        let clock = minute / 60
        if let one = busy.first(where: { $0.from <= clock && clock < $0.to }) { return .init(at: at(clock), bpm: one.bpm) }
        return minute.truncatingRemainder(dividingBy: 5) == 0 ? .init(at: at(clock), bpm: bpm) : nil
    }
}

private func slept(_ from: Double, _ to: Double) -> BodyDays.Sleep {
    .init(start: at(from), end: at(to), stage: .core, source: "com.apple.health.made-up")
}

private func trained(_ from: Double, _ to: Double, _ name: String) -> BodyDays.Trained {
    .init(start: at(from), end: at(to), name: name, source: "com.apple.health.made-up")
}

private func day(
    _ heart: [BodyDays.Beat]?, sleep: [BodyDays.Sleep]? = [], workouts: [BodyDays.Trained]? = [], to hour: Double = 21
) -> LiveDay {
    var day = LiveDay(at(hour), calendar)
    day.take(heart: heart, from: midnight, sleep: sleep, workouts: workouts, now: at(hour), calendar: calendar)
    return day
}

private func live(_ body: PackBody?, _ day: LiveDay?, own: WorkoutStore.Own = .init(), at hour: Double = 21) -> LiveReady? {
    LiveReady(body, day, own: own, now: at(hour), settings: settings, calendar: calendar)
}

private func value(_ body: PackBody?, _ day: LiveDay?, at hour: Double = 21) -> Double? { live(body, day, at: hour)?.value }

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

private func pottering(to hour: Double, bpm: Double = 66) -> [BodyDays.Beat] {
    beats(to: hour, bpm: bpm, busy: [(9, 9.5, 95)])
}

@Suite struct LiveReadyDays {
    /// The table in the pull request: the value and band at 7 AM, 1 PM and 9 PM.
    @Test(arguments: [
        ("rest day", 72.0, [72.0, 70, 70], ["Go", "Go", "Go"]),
        ("easy walk", 72, [72, 66, 66], ["Go", "Go", "Go"]),
        ("hard lift", 72, [72, 69, 51], ["Go", "Go", "Ease off"]),
        ("nap", 72, [72, 70, 76], ["Go", "Go", "Go"]),
        ("bad night", 34, [34, 23, 23], ["Rest", "Rest", "Rest"]),
    ])
    func aMadeUpDay(name: String, start: Double, values: [Double], bands: [String]) {
        let body = name == "bad night" ? morning(start) { ($0.recentSleep, $0.recentLoad) = (70, 11) } : morning(start)
        let got = [7.0, 13, 21].map { hour -> LiveReady? in
            var (busy, sleep, workouts) = ([(9.0, 9.5, 95.0)], [BodyDays.Sleep](), [BodyDays.Trained]())
            switch name {
            case "easy walk":
                busy.append((12, 12.75, 105))
                if hour > 12 { workouts = [trained(12, 12.75, "Walking")] }
            case "hard lift":
                busy.append((17, 18.25, 135))
                if hour > 18 { workouts = [trained(17, 18.25, "Strength training")] }
            case "nap": if hour > 14 { sleep = [slept(14, 14.75)] }
            default: break
            }
            let bpm = name == "bad night" ? 73.0 : name == "hard lift" ? 69 : 66
            return live(
                body, day(beats(to: hour, bpm: bpm, busy: busy), sleep: sleep, workouts: workouts, to: hour), at: hour)
        }
        #expect(got.map { $0?.value } == values)
        #expect(got.map { $0?.band } == bands)
        #expect(got.allSatisfy { $0?.morning == start })
    }

    @Test func theWordsNameBothNumbers() {
        #expect(live(morning(), day(pottering(to: 21)))?.words == "This morning 72, now 70")
    }

    @Test func theScoreStaysOnItsScale() {
        let all = beats(to: 21, bpm: 100, busy: [(9, 12, 170)])
        let low = live(morning(4) { ($0.recentLoad, $0.recentSleep) = (21, 10) }, day(all))
        #expect(low?.value == 0 && low?.band == "Rest")
        #expect(low?.load == -30 && low?.heart == -12 && low?.history == -4)
        let high = live(morning(99) { ($0.recentLoad, $0.recentSleep) = (1, 100) }, day([], sleep: [slept(14, 15.9)]))
        #expect(high?.value == 100 && high?.nap == 8 && high?.history == 4)
    }

    @Test func theDaysBeforeComeInSlowlyFromTheMorningNumber() {
        let body = morning { $0.recentLoad = 12 }
        #expect([7, 8, 10, 21].map { live(body, nil, at: $0)?.history } == [0, -1, -3, -3])
    }

    @Test func aHeartRateUnderUsualOrALittleOverCostsNothing() {
        #expect(live(morning(), day(beats(to: 21, bpm: 58)))?.heart == 0)
        #expect(live(morning(), day(beats(to: 21, bpm: 68)))?.heart == 0)
        #expect(live(morning(), day(beats(to: 21, bpm: 72)))?.heart == -4)
        // Under an hour of readings says nothing yet.
        #expect(live(morning(), day(beats(to: 7.8, bpm: 90), to: 8), at: 8)?.heart == 0)
    }

    @Test func aWorkoutAndTheHourAfterItAreNotRest() {
        // Calm to 10, a workout to 13, still high to 14, and seen at 14.
        let heart = beats(to: 14, busy: [(10, 13, 140), (13, 14, 95)])
        #expect(live(morning(), day(heart, workouts: [trained(10, 13, "Running")], to: 14), at: 14)?.heart == 0)
        #expect(live(morning(), day(heart, to: 14), at: 14)?.heart == 0)
        let long = beats(to: 14, busy: [(7.5, 14, 95)])
        #expect(live(morning(), day(long, to: 14), at: 14)?.heart == -12)
    }

    @Test func aWorkoutUnderWayCountsAsOne() {
        let heart = day(beats(to: 18, busy: [(17, 18, 135)]), to: 18)
        let (without, with) = (live(morning(), heart, at: 18)!, live(morning(), heart, own: .init(underWay: ms(17)), at: 18)!)
        #expect(with.load < without.load)
        let done = day(
            beats(to: 18, busy: [(17, 18, 135)]), workouts: [trained(17, 18, "Strength training")], to: 18)
        #expect(live(morning(), done, at: 18)?.load == with.load)
        // One left open for hours was never ended.
        #expect(live(morning(), heart, own: .init(underWay: ms(9)), at: 18) == without)
    }

    @Test func thePhonesLoadCountsWhenItIsHigher() {
        var body = morning()
        body.load = .init(day: today, value: 9)
        #expect(value(body, day(pottering(to: 21))) == 62)
        #expect(value(body, nil) == 62)
        body.load = .init(day: "2029-12-31", value: 18)
        #expect(value(body, nil) == 72)
        body.load = .init(day: today, value: 0.1)
        #expect(value(body, day(pottering(to: 21))) == 70)
    }
}

@Suite struct LiveReadyMissing {
    @Test func withNoMorningNumberThereIsNoLiveOne() {
        let full = day(pottering(to: 21))
        var body = morning()
        body.ready = nil
        #expect(live(nil, full) == nil && live(body, full) == nil)
        body = morning()
        body.ready?.day = "2029-12-31"
        #expect(live(body, full) == nil)
        #expect(live(morning().withoutScores, full) == nil)
    }

    @Test func aMissingReadingChangesNothing() {
        #expect(value(morning(), nil) == 72)
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil)) == 72)
        #expect(value(morning(), day([])) == 72)
        // Each part goes by itself.
        #expect(value(morning(), day(nil, sleep: [slept(14, 14.75)], workouts: nil)) == 78)
        #expect(value(morning(), day(pottering(to: 21), sleep: nil, workouts: nil)) == 70)
    }

    @Test func aMissingUsualChangesNothing() {
        let heart = day(beats(to: 21, bpm: 90, busy: [(9, 10, 150)]))
        let none = morning { $0 = .init() }
        #expect(value(none, heart) == 72)
        #expect(live(morning { $0.load = nil }, heart)?.load == 0)
        #expect(live(morning { $0.top = nil }, heart)?.load == 0)
        #expect(live(morning { $0.heart = nil }, heart)?.heart == 0)
        let hard = { (live: inout PackBody.Live) in (live.recentLoad, live.recentSleep) = (15, nil) }
        #expect(live(morning(72, hard), nil)?.history == -4)
        #expect(live(morning { hard(&$0); $0.wake = nil }, nil)?.history == 0)
    }

    @Test func aPackFromAnOlderPhoneKeepsTheMorningNumber() throws {
        var old = morning()
        old.live = nil
        let data = try JSONEncoder().encode(old)
        #expect(!String(decoding: data, as: UTF8.self).contains("\"live\""))
        let read = try JSONDecoder().decode(PackBody.self, from: data)
        #expect(live(read, day(pottering(to: 21))) == nil)
        #expect(LiveDay(at(12), calendar).next(read, now: at(12), atOnce: true, calendar: calendar) == nil)
        #expect(BodyFace(read, live: nil, at: at(12), timeZone: utc).line == "ATP 72, Go · LOAD --")
    }

    @Test func anOlderWatchReadsTheNewPack() throws {
        /// The body as the watch app read it before `live`.
        struct Older: Decodable { var day: String, ready: PackBody.Ready?, loadTop: Double? }
        let older = try JSONDecoder().decode(Older.self, from: JSONEncoder().encode(morning()))
        #expect(older.ready == morning().ready && older.loadTop == 21)
        // And a field a newer phone adds is passed over.
        let newer = Data(#"{"day":"2030-01-01","live":{"wake":5,"later":{"a":1}}}"#.utf8)
        #expect(try JSONDecoder().decode(PackBody.self, from: newer).live?.wake == 5)
    }
}

@Suite struct LiveDayTests {
    @Test func atMidnightTheNumberIsTheOldMorningOne() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: at(21))
            try watch.receive(.pack(Wire.adding(morning(), to: Data(contentsOf: url))), now: at(21))
            let now = live(morning(), day(beats(to: 21, busy: [(17, 18.25, 135)])))
            let faces = BodyFace.timeline(folder: folder, live: now, now: at(21), timeZone: utc)
            #expect(faces.map(\.date) == [at(21), at(24)])
            #expect(faces[0].ready.text == "59" && !faces[0].ready.old && faces[0].band == .go)
            #expect(faces[1].ready.text == "72" && faces[1].ready.old && faces[1].band == nil)
            #expect(faces[1].line == "ATP -- · LOAD --")
        }
        // Yesterday's morning number moves no more, and nothing is read for it.
        #expect(live(morning(), day(pottering(to: 21)), at: 24.1) == nil)
        #expect(LiveDay(at(24.1), calendar).next(morning(), now: at(24.1), atOnce: true, calendar: calendar) == nil)
    }

    @Test func yesterdaysReadingsAreNotTodays() throws {
        try withFolder { folder in
            let kept = day(pottering(to: 21))
            kept.keep(in: folder)
            #expect(LiveDay.kept(in: folder, now: at(22), calendar: calendar) == kept)
            #expect(LiveDay.kept(in: folder, now: at(25), calendar: calendar) == LiveDay(at(25), calendar))
            // Nor are they after a flight: the day began at another time there.
            let there = HealthDays.calendar(TimeZone(identifier: "Europe/Paris")!)
            #expect(LiveDay.kept(in: folder, now: at(21), calendar: there).day.heart == nil)
            #expect(LiveDay.kept(in: nil, now: at(21), calendar: calendar) == LiveDay(at(21), calendar))
        }
        var tomorrow = morning()
        tomorrow.day = "2030-01-02"
        tomorrow.ready?.day = "2030-01-02"
        let hard = day(beats(to: 21, busy: [(17, 18.25, 135)]))
        #expect(live(tomorrow, hard, at: 32)?.load == 0)
    }

    @Test func readsAreSmallAndNotTooOften() throws {
        var kept = LiveDay(at(12), calendar)
        let first = try #require(kept.next(morning(), now: at(12), atOnce: false, calendar: calendar))
        #expect(first.heart == midnight && first.sleep == at(7) && first.workouts == midnight)
        kept.take(
            heart: beats(to: 12), from: first.heart, sleep: [], workouts: [], now: at(12), calendar: calendar)
        #expect(kept.next(morning(), now: at(12.05), atOnce: false, calendar: calendar) == nil)
        #expect(kept.next(morning(), now: at(12.05), atOnce: true, calendar: calendar)?.heart == at(10.05 - 0.05))
        #expect(kept.next(morning(), now: at(12.4), atOnce: false, calendar: calendar)?.heart == at(10))
        kept.take(
            heart: beats(to: 12), from: midnight, sleep: nil, workouts: nil, now: at(12) + 42, calendar: calendar)
        #expect(kept.next(morning(), now: at(13), atOnce: false, calendar: calendar)?.heart == at(10))
        // The watch's clock was set back since.
        #expect(kept.next(morning(), now: at(11), atOnce: false, calendar: calendar)?.heart == at(9))
    }

    @Test func aLaterReadTakesThePlaceOfItsStretchOnly() {
        var kept = day(beats(to: 12), to: 12)
        let before = kept.day.heart!
        kept.take(
            heart: beats(to: 13, bpm: 80).filter { $0.at >= at(10) }, from: at(10), sleep: nil, workouts: nil,
            now: at(13), calendar: calendar)
        let heart = kept.day.heart!
        #expect(heart.minute == Array(stride(from: 420, to: 780, by: 5)))
        #expect(Array(heart.bpm.prefix(36)) == Array(before.bpm.prefix(36)) && heart.bpm.suffix(36).allSatisfy { $0 == 80 })
        #expect(kept.heartTo == at(13))
    }

    @Test func aFailedOrEmptyReadLeavesWhatWasThere() {
        let full = day(
            pottering(to: 12), sleep: [slept(10, 10.75)], workouts: [trained(9, 9.5, "Walking")], to: 12)
        var kept = full
        kept.take(heart: nil, from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day == full.day && kept.heartTo == at(12) && kept.asked == at(13))
        kept.take(heart: [], from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day == full.day && kept.heartTo == at(12))
        // A nap or a workout deleted in Health goes.
        kept.take(heart: nil, from: at(10), sleep: [], workouts: [], now: at(13), calendar: calendar)
        #expect(kept.day.naps.isEmpty && kept.day.workouts.isEmpty && kept.day.heart == full.day.heart)
    }

    @Test func aLongSleepInTheDaytimeIsNoNap() {
        #expect(live(morning(), day([], sleep: [slept(13, 15.5)]))?.nap == 0)
    }

    @Test func mTORsOwnWorkoutsAreReadFromTheWatchsFiles() throws {
        try withFolder { folder in
            #expect(WorkoutStore.own(in: folder) == .init() && WorkoutStore.own(in: nil) == .init())
            func put(_ json: String) throws {
                try Files.write(Data(json.utf8), to: folder.appending(path: WorkoutStore.file))
            }
            func own() -> WorkoutStore.Own { WorkoutStore.own(in: folder, now: at(21)) }
            try put(#"{"id":"a","start":1893520800000}"#)
            #expect(own() == .init(underWay: ms(18)))
            // A save that has not worked yet.
            try put(#"{"id":"a","start":1893520800000,"saving":1893524400000}"#)
            #expect(own() == .init(finished: [.init(start: ms(18), end: ms(19))]))
            try put(#"{"id":"a"}"#)
            #expect(own() == .init())
            var entry = Entry(.workout, at: at(19), timeZone: utc)
            (entry.start, entry.end) = (Int64(ms(18)), Int64(ms(19)))
            try WatchStore(folder: folder, now: at(19)).log(entry)
            #expect(own() == .init(finished: [.init(start: ms(18), end: ms(19))]))
        }
    }

    @Test func aWorkoutSavedWithoutHealthStillCounts() {
        let heart = beats(to: 21, busy: [(17, 18.25, 135), (18.25, 19.25, 95)])
        let lift = trained(17, 18.25, "Strength training")
        let own = WorkoutStore.Own(finished: [.init(start: ms(17), end: ms(18.25))])
        let inHealth = live(morning(), day(heart, workouts: [lift]))
        #expect(live(morning(), day(heart), own: own) == inHealth)
        #expect(live(morning(), day(heart))!.load > inHealth!.load)
        // In both, it counts once. With no heart rate either, its minutes still do.
        let mine = BodyDays.Trained(
            start: at(17), end: at(18.25), name: "Strength training", source: "io.github.smrios07mdb.fuel.watchkitapp")
        #expect(live(morning(), day(heart, workouts: [mine]), own: own) == inHealth)
        #expect(live(morning(), nil, own: own)!.load < -5)
        // The number does not jump up when the lift ends.
        let before = live(morning(), day(heart), own: .init(underWay: ms(17)), at: 18.25)!
        #expect(live(morning(), day(heart), own: own, at: 18.25)! == before)
        // Yesterday's is not today's.
        #expect(live(morning(), nil, own: .init(finished: [.init(start: ms(-6), end: ms(-5))]))?.load == 0)
    }

    @Test func effortAfterMidnightIsInTheMorningNumberAlready() {
        let night = (0..<120).map { BodyDays.Beat(at: midnight + Double($0) * 60, bpm: 140) }
        let danced = day(night + pottering(to: 21), workouts: [trained(0, 2, "Dance")])
        var body = morning { $0.loadAtWake = 15 }
        body.load = .init(day: today, value: 15)
        #expect(live(body, day(night, workouts: [trained(0, 2, "Dance")], to: 7), at: 7)?.value == 72)
        #expect(live(body, danced)?.load == live(morning(), day(pottering(to: 21)))?.load)
        // The phone's later Load costs what it would have after a quiet night.
        let rules = settings.load
        let points = 13 * (exp(15 / 4.9) - 1) + 13 * (exp(9 / 4.9) - 1)
        body.load?.value = BodyScores.squeeze(points, rules)
        #expect(abs(BodyScores.load(body.load!.value, without: 15, rules) - 9) <= 0.3)
        #expect(BodyScores.load(9, without: 0, rules) == 9 && BodyScores.load(9, without: 10, rules) == 0)
    }
}

@Suite struct LiveFaceTests {
    @Test func theFaceShowsTheLiveNumberAndItsBand() {
        let now = live(morning(), day(beats(to: 21, busy: [(16, 18.25, 140)])))!
        #expect(now.band == "Ease off")
        let (number, face) = (Int(now.value), BodyFace(morning(), live: now, at: at(21), timeZone: utc))
        #expect(face.ready.text == "\(number)" && face.ready.part == now.value / 100 && face.band == .easeOff)
        #expect(Tor(face).number == "\(number)" && Tor(face).eyes == .half)
        // The Load to aim for is the day's, and under another band's word it says it is from the morning.
        #expect(face.block == .init(title: "Ease off", line: "Morning aim 11.5 to 14.5"))
        let same = BodyFace(morning(), live: live(morning(), nil), at: at(21), timeZone: utc)
        #expect(same.block == .init(title: "Go", line: "Aim for Load 11.5 to 14.5"))
        #expect(face.bandLine == "ATP \(number), Ease off")
        #expect(BodyFace(nil, at: at(21), timeZone: utc).bandLine == "ATP -- · LOAD --")
        #expect(face.line == "ATP \(number), Ease off · LOAD --" && face.shortLine == "ATP \(number) · LOAD --")
        #expect(face.readyWords == "ATP, \(number) of 100, Ease off")
        // The Body screen gives none, and keeps the morning.
        let screen = BodyFace(morning(), at: at(21), timeZone: utc)
        #expect(screen.ready.text == "72" && screen.band == .go && screen.block.title == "Go")
    }
}

@Suite struct LiveUsualsTests {
    private func rows(_ change: (inout [BodyScores.Row]) -> Void = { _ in }) -> [BodyScores.Row] {
        var rows = (0...30).map { n in
            var row = BodyScores.Row(k: Day.name(at(12) + Double(n - 30) * 86_400, timeZone: utc))
            (row.sleep, row.ready, row.load) = (80, 60, 5)
            row.wake = ms(7) + Double(n - 30) * 86_400_000
            return row
        }
        change(&rows)
        return rows
    }

    /// A day of readings with the night before it, and the next night begun at 11 PM with a slow heart.
    private func record(_ row: BodyScores.Row, bpm: Double) -> BodyDays.Day {
        var day = BodyDays.Day(k: row.k)
        let wake = row.wake!
        day.night = .init(
            bed: wake - 8 * 3_600_000, wake: wake, inBed: 8 * 3600, asleep: 8 * 3600,
            sleeping: [.init(start: wake - 8 * 3_600_000, end: wake)])
        let minutes = Array(stride(from: 0, to: 1440, by: 5))
        day.heart = .init(minute: minutes, bpm: minutes.map { $0 < 420 || $0 >= 1380 ? 48 : bpm })
        day.resting = 54
        return day
    }

    @Test func thePhoneSendsTheUsuals() throws {
        let rows = rows { rows in
            for n in 27..<30 { (rows[n].load, rows[n].sleep) = (11, 70) }
            rows[30].load = 20
        }
        let days = rows.enumerated().map { record($1, bpm: $0 % 2 == 0 ? 64 : 68) }
        let live = try #require(LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar))
        #expect(live.wake == ms(7) && live.resting == 54 && live.top == 180)
        #expect(live.load == 5.6 && live.recentLoad == 11 && live.sleep == 79 && live.recentSleep == 70)
        // The sleep before midnight, at 48, is not heart rate at rest.
        #expect(live.heart == .init(mean: 66, spread: 2))
    }

    @Test func withFewDaysTheUsualsAreLeftOut() throws {
        let rows = rows { rows in
            for n in 0..<28 { (rows[n].load, rows[n].sleep) = (nil, nil) }
            rows[28].sleep = nil
        }
        let live = try #require(
            LiveReady.usuals(rows, [record(rows[29], bpm: 64)], TrainingLog(), settings: settings, calendar: calendar))
        #expect(live.load == nil && live.sleep == nil && live.heart == nil)
        #expect(live.recentLoad == 5 && live.recentSleep == nil)
        #expect(live.resting == 54 && live.top == 208 - 0.7 * 35)
    }

    @Test func theWatchGetsTheSameLoadAsThePhone() {
        let rows = rows()
        var days = rows.map { record($0, bpm: 66) }
        let busy = beats(to: 21, busy: [(12, 13, 150)])
        var watch = LiveDay(at(21), calendar)
        watch.take(heart: busy, from: midnight, sleep: [], workouts: [], now: at(21), calendar: calendar)
        days[30].heart = watch.day.heart
        let phone = BodyScores.rows(
            days, TrainingLog(age: 40), from: midnight, through: midnight, settings: settings, calendar: calendar)[0]
        let live = LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar)!
        let own = BodyScores.load(
            ofLast: [watch.day], [midnight], resting: live.resting!, top: live.top!, settings)
        #expect(own != nil && own == phone.load)
    }
    @Test func thePhoneSendsTheLoadHeWokeWith() {
        let rows = rows()
        var days = rows.map { record($0, bpm: 66) }
        func atWake(_ log: TrainingLog = TrainingLog(age: 40)) -> Double? {
            LiveReady.usuals(rows, days, log, settings: settings, calendar: calendar)?.loadAtWake
        }
        #expect(atWake() == 0)
        let danced = (0..<120).map { ($0, 140.0) }
        let quiet = days[30].heart!
        let later = zip(quiet.minute, quiet.bpm).filter { $0.0 >= 120 }.map { ($0.0, $0.0 >= 1080 ? 150 : $0.1) }
        days[30].heart = .init(minute: (danced + later).map(\.0), bpm: (danced + later).map(\.1))
        let whole = BodyScores.rows(
            days, TrainingLog(age: 40), from: midnight, through: midnight, settings: settings, calendar: calendar)[0]
        let early = atWake()!
        #expect(early > 10 && early < whole.load!)
        // A lift logged in mTOR alone, before bed and after waking.
        days[30].heart = quiet
        let lift = { (from: Double, to: Double) in
            TrainingLog(
                sets: stride(from: from, through: to, by: 0.25).map { .init(day: today, at: ms($0)) },
                sessions: [.init(start: ms(from), end: ms(to))], age: 40)
        }
        #expect(atWake(lift(0.5, 1.5))! > 5 && atWake(lift(17, 18)) == 0)
    }
}
