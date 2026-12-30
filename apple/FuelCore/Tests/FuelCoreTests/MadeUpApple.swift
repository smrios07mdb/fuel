import Foundation

@testable import FuelCore
@testable import fuel_compare

/// A made-up person with made-up readings, and a made-up Apple that scores them by a rule we know.
struct MadeUpApple {
    /// Numbers that look like chance and are the same on every run (SplitMix64).
    struct Dice: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state &+= 0x9E37_79B9_7F4A_7C15
            var z = state
            z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
            z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
            return z ^ (z >> 31)
        }
        mutating func one() -> Double { Double.random(in: 0..<1, using: &self) }
        mutating func bell() -> Double { (-2 * log(1 - one())).squareRoot() * cos(2 * .pi * one()) }
    }

    /// The rule of the made-up Apple.
    struct Truth {
        var base = 7.6, raise = 1.6
        /// Of Activity, Vitals and Sleep.
        var penalties = Parts(3.5, 6.5, 4)
        var share: Double
        /// As multiples of the numbers in `scores.json`.
        var steps = Parts(0.72, 1.18, 1.4)
        var sleep = SleepWeights(0.5, 0.35)
        /// How far Apple is from its own rule, in its points: what we can't rebuild.
        var noise = 0.4

        /// `late` is what the watch took off then, which no fit moves.
        func score(_ parts: Parts, late: Double) -> Double {
            AppleFit.score(parts, late: late, [base, raise, penalties[0], penalties[1], penalties[2], 0, 0, 0, share])
        }
    }

    static let settings = try! ScoreSettings.bundled()
    static let calendar = HealthDays.calendar(TimeZone(identifier: "UTC")!)
    /// 2030-01-01.
    static let first = Date(timeIntervalSince1970: 1_893_456_000)
    static let before = 56

    var records: [BodyDays.Day] = []
    var lifting: [BodyDays.Stretch] = []
    var sets: [Double] = []
    /// When he looks at Apple's score.
    var looks: [(day: String, at: Date)] = []

    /// `days` with scores, after `before` days without.
    init(days: Int, seed: UInt64) {
        var dice = Dice(state: seed)
        var ill = 0.0
        for index in -Self.before..<days {
            let midnight = Self.first + Double(index) * 86400
            let start = midnight.timeIntervalSince1970 * 1000
            func ms(_ hour: Double) -> Double { start + (hour * 60).rounded() * 60_000 }
            var day = BodyDays.Day(k: HealthDays.key(midnight, Self.calendar))
            (day.start, day.end) = (start, start + 86_400_000)

            ill = max(0, ill - 0.4)
            if dice.one() < 0.07 { ill = 1.6 }
            let short = dice.one() < 0.25
            let asleep = min(max((short ? 5.4 : 7.6) + 0.5 * dice.bell(), 4.2), 9.2)
            let inBed = asleep / min(max(0.9 + 0.05 * dice.bell(), 0.7), 0.99)
            let wake = min(max(7 + (short ? 0.8 : 0.35) * dice.bell(), 5.5), 9)
            day.night = .init(
                bed: ms(wake - inBed), wake: ms(wake), inBed: (inBed * 3600).rounded(), asleep: (asleep * 3600).rounded(),
                sleeping: [.init(start: ms(wake - inBed), end: ms(wake))], zone: "UTC")
            let off = ill + (short ? 0.4 : 0)
            (day.hrv, day.hrvReadings) = (60 * (1 + 0.1 * dice.bell() - 0.15 * off), 60)
            day.breathing = 14 + 0.3 * dice.bell() + 0.6 * ill
            day.wrist = 35 + 0.15 * dice.bell() + 0.35 * ill
            day.resting = 54 + dice.bell() + 3 * off

            let trains = dice.one() < 0.55
            let begins = dice.one() < 0.3 ? 11.0 : 17.0
            let length = trains ? 0.6 + 1.1 * dice.one() : 0
            let effort = 120 + 35 * dice.one()
            let lifts = dice.one() < 0.5
            let naps = short && dice.one() < 0.4
            func isHard(_ hour: Double) -> Bool { trains && hour >= begins && hour < begins + length }
            var (minutes, bpm): ([Int], [Double]) = ([], [])
            var active = [Double](repeating: 0, count: 24)
            for minute in 0..<1440 {
                let hour = Double(minute) / 60
                let isAsleep = hour < wake || hour >= 23
                active[minute / 60] += isAsleep ? 0 : isHard(hour) ? (effort - 60) / 10 : 0.45
                guard minute % (isHard(hour) ? 3 : 10) == 0 else { continue }
                minutes.append(minute)
                let still = isAsleep ? 50 + dice.bell() : 68 + 4 * dice.bell()
                bpm.append((isHard(hour) ? effort + 5 * dice.bell() : still + 3 * off).rounded())
            }
            day.heart = .init(minute: minutes, bpm: bpm)
            day.activeByHour = active.map { $0.rounded() }
            day.active = active.reduce(0, +).rounded()
            let looked = (0..<7).map { 8 * 60 + 20 + $0 * 110 }
            day.hrvAwake = .init(
                minute: looked, ms: looked.map { _ in 40 * (1 + 0.15 * dice.bell() - 0.1 * off) }, steps: looked.map { _ in 0 })
            if naps { day.naps = [.init(start: ms(14), end: ms(14.75), asleep: 2700)] }
            if trains {
                let (from, to) = (ms(begins), ms(begins + length))
                day.workouts = [.init(start: from, end: to, name: lifts ? "Strength training" : "Running", fuel: lifts ? true : nil)]
                if lifts {
                    lifting.append(.init(start: from, end: to))
                    sets += stride(from: from, through: to, by: 300_000).map(\.self)
                }
            }
            records.append(day)
            guard index >= 0 else { continue }
            looks.append((day.k, midnight + 9.2 * 3600))
            if trains { looks.append((day.k, midnight + ((begins + length) * 60 + 6).rounded() * 60)) }
            if naps { looks.append((day.k, midnight + 15.1 * 3600)) }
            looks.append((day.k, midnight + 22.4 * 3600))
        }
    }

    /// The same person with what the new inputs of the live ATP are made of: a stretch awake in each night, a bedtime that
    /// moves, and an effort score on each workout.
    func withStages(seed: UInt64) -> MadeUpApple {
        var (all, dice) = (self, Dice(state: seed))
        for index in all.records.indices {
            if var night = all.records[index].night {
                let awake = (dice.one() < 0.25 ? 50 : 10) * 60_000 * (0.5 + dice.one())
                let middle = (night.bed + night.wake) / 2
                night.awake = awake / 1000
                night.sleeping = [
                    .init(start: night.bed, end: middle - awake / 2), .init(start: middle + awake / 2, end: night.wake),
                ]
                all.records[index].night = night
            }
            for n in all.records[index].workouts.indices {
                all.records[index].workouts[n].effort = (3 + 6 * dice.one()).rounded()
            }
        }
        return all
    }

    /// As the phone shares it. Without entries it only has the readings.
    func shared(_ scores: [Entry] = []) throws -> Data {
        let log = TrainingLog(
            sets: sets.map { .init(day: HealthDays.key(Date(timeIntervalSince1970: $0 / 1000), Self.calendar), at: $0) },
            sessions: lifting.map { .init(start: $0.start, end: $0.end) }, age: 40)
        let daily = BodyScores.rows(
            records, log, from: Self.first - Double(Self.before) * 86400,
            through: HealthDays.start(of: records.last!.k, calendar: Self.calendar)!, settings: Self.settings,
            calendar: Self.calendar)
        return try AppleShare(
            made: 1, timeZone: "UTC", scores: scores, days: records, daily: daily,
            lifting: lifting.map { .init(start: $0.start, end: $0.end) }, sets: sets, age: 40, rules: Self.settings
        ).data()
    }

    /// Apple's scores of every look by a rule, with its marks and its sleep score on the first look of a day.
    func scored(_ truth: Truth, seed: UInt64, _ settings: ScoreSettings = settings) throws -> [Entry] {
        var dice = Dice(state: seed)
        let file = try AppleFile(shared())
        var seen: Set<String> = []
        return looks.compactMap { look in
            let blank = AppleScore(day: look.day, at: look.at, value: 0)
            guard case .success(let moment) = AppleMoment.make(blank, file, settings) else { return nil }
            func place(_ step: Double) -> Double {
                AppleMoment.steps.firstIndex { abs($0 - step) < 1e-9 }.map(Double.init)!
            }
            let parts = Parts(
                moment.activity.at(place(truth.steps[0])), moment.vitals.at(place(truth.steps[1])),
                moment.sleep(truth.sleep).at(place(truth.steps[2])))
            let score = min(max(truth.score(parts, late: moment.late) + truth.noise * dice.bell(), 0), 10)
            func mark(_ part: Double) -> AppleMarks.Mark { part <= -settings.live.loweringFrom ? .lowering : .raising }
            let night = seen.insert(look.day).inserted ? moment.sleepScore(truth.sleep) : nil
            return Entry.apple(
                Int(score.rounded()), marks: .init(activity: mark(parts[0]), vitals: mark(parts[1]), sleep: mark(parts[2])),
                sleepScore: night.map { Int(min(max($0 + 2 * dice.bell(), 0), 100).rounded()) }, ours: nil, at: look.at,
                timeZone: Self.calendar.timeZone, id: "\(look.at.milliseconds)")
        }
    }

    static func finding(days: Int, seed: UInt64, _ truth: Truth) throws -> (found: AppleTuning.Finding, file: AppleFile) {
        let world = MadeUpApple(days: days, seed: seed).withStages(seed: seed)
        let file = try AppleFile(world.shared(world.scored(truth, seed: seed &+ 99)))
        return (try AppleTuning.finding(file, [], settings), file)
    }
}
