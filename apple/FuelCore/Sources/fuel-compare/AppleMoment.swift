import Foundation
import FuelCore

/// What `scores.json` says under `sleep` about what Late and Broken take from Sleep.
struct SleepWeights: Hashable {
    var late, broken: Double

    init(_ late: Double, _ broken: Double) { (self.late, self.broken) = (late, broken) }
    init(_ rules: ScoreSettings.Sleep) { self.init(rules.lateTakes, rules.brokenTakes) }

    /// Sleep of a day, 0 to 100, as `BodyScores` works it out.
    func score(_ row: BodyScores.Row, _ rules: ScoreSettings.Sleep) -> Double? {
        guard let asleep = row.asleep, let needed = row.needed, needed > 0 else { return nil }
        var rules = rules
        (rules.lateTakes, rules.brokenTakes) = (late, broken)
        return BodyScores.SleepParts(hours: asleep / needed, late: row.late, broken: row.broken, rules).score
    }
}

/// The three parts of the live ATP, in the order Activity, Vitals, Sleep.
typealias Parts = SIMD3<Double>

/// One of Apple's scores with the live ATP as it stood at that minute. Nothing that came later is in it.
struct AppleMoment {
    /// How sensitive a part is, as a multiple of today's number in `scores.json`: at 2 it takes twice as much to pull the
    /// part down as far.
    static let steps: [Double] = [0.5, 0.6, 0.72, 0.85, 1, 1.18, 1.4, 1.7, 2]
    static let today = 4

    enum Missing: String, Error, CaseIterable {
        case noDay = "the file has no readings of that day"
        case noNight = "he had not woken yet, or slept again after it"
        case noMorning = "mTOR had no morning ATP that day"
        case noUsual = "too few nights before it for a usual"
    }

    let score: AppleScore
    /// Activity and Vitals at each of `steps`.
    let activity, vitals: [Double]
    /// What hours up past his usual took off then. The fit does not move it: Apple says nothing of it.
    let late: Double
    let hasSleep: Bool
    /// How many of the days its usuals look back over are not in the file. The file goes back from the scores saved in
    /// mTOR, so one from the plain list can have few days before it, where the watch had them all.
    let daysNotInFile: Int
    /// Minutes since the last workout ended, and whether there was a nap.
    let sinceWorkout: Double?
    let napped: Bool
    let hour: Int
    /// Of that day, for the fit of Sleep.
    let night: BodyScores.Row
    private let sleeps: [BodyScores.Row]
    /// What the phone would have sent of the new inputs.
    private let inputs: PackBody.Live.Inputs?
    private let naps: LiveDay
    private let now: Date
    private let clock: Calendar
    private let settings: ScoreSettings

    /// `today` are the weights in use.
    static func make(_ score: AppleScore, _ file: AppleFile, _ settings: ScoreSettings) -> Result<AppleMoment, Missing> {
        .init { () throws(Missing) in try AppleMoment(score, file, settings) }
    }

    private init(_ score: AppleScore, _ file: AppleFile, _ settings: ScoreSettings) throws(Missing) {
        let clock = file.clock(of: score.day)
        let now = score.at
        let ms = now.timeIntervalSince1970 * 1000
        guard HealthDays.key(now, clock) == score.day, let whole = file.days.first(where: { $0.k == score.day }),
            let last = file.daily.first(where: { $0.k == score.day })
        else { throw .noDay }
        guard let night = whole.night, let wake = last.wake, max(night.wake, wake) <= ms else { throw .noNight }
        guard let ready = last.ready else { throw .noMorning }

        let midnight = clock.startOfDay(for: now)
        // From here on nothing that came after the score. The heart rate of a minute counts once the minute is over.
        let minutes = Int((ms - midnight.timeIntervalSince1970 * 1000) / 60_000)
        func early(_ minute: [Int]) -> Int { minute.firstIndex { $0 >= minutes } ?? minute.count }
        var day = whole
        if var heart = whole.heart {
            let count = early(heart.minute)
            (heart.minute, heart.bpm) = (Array(heart.minute.prefix(count)), Array(heart.bpm.prefix(count)))
            day.heart = heart
        }
        if var hrv = whole.hrvAwake {
            let count = early(hrv.minute)
            (hrv.minute, hrv.ms) = (Array(hrv.minute.prefix(count)), Array(hrv.ms.prefix(count)))
            hrv.steps = Array(hrv.steps.prefix(count))
            day.hrvAwake = hrv
        }
        day.naps.removeAll { $0.end > ms }
        // One is saved when it ends.
        day.workouts.removeAll { $0.end > ms }
        // Totals and Apple's resting heart rate are of the whole day, which was not over.
        (day.resting, day.vo2max, day.steps, day.burn, day.active) = (nil, nil, nil, nil, nil)
        (day.stepsByHour, day.burnByHour, day.activeByHour) = (nil, nil, nil)

        // As the watch counts a workout in mTOR: not before it is over.
        let own = WorkoutStore.Own(
            underWay: file.lifting.last { $0.start < ms && $0.end > ms }?.start,
            finished: file.lifting.filter { $0.end <= ms && $0.end > midnight.timeIntervalSince1970 * 1000 }
                .map { .init(start: $0.start, end: $0.end) })
        let counted = min(ms, own.underWay ?? ms)
        day.active = Self.active(whole, day.heart, wake: wake, until: counted, midnight, file, clock)

        let known = Dictionary(file.daily.map { ($0.k, $0) }) { first, _ in first }
        let records = Dictionary(file.days.map { ($0.k, $0) }) { first, _ in first }
        let dates = (-settings.live.usual.days...0).map { BodyDays.add($0, to: midnight, clock) }
        let keys = dates.map { HealthDays.key($0, clock) }
        var rows = keys.map { known[$0] ?? BodyScores.Row(k: $0) }
        rows[rows.count - 1].load = nil
        daysNotInFile = keys.dropLast().count { known[$0] == nil }
        let days = keys.dropLast().map { records[$0] ?? BodyDays.Day(k: $0) } + [day]
        let log = TrainingLog(
            sets: file.sets.filter { $0 <= counted }.map {
                .init(day: HealthDays.key(Date(timeIntervalSince1970: $0 / 1000), clock), at: $0)
            },
            sessions: file.lifting.filter { $0.end <= ms }.map { .init(start: $0.start, end: $0.end) }, age: file.age)
        guard var live = LiveReady.usuals(rows, days, log, settings: settings, calendar: clock),
            live.sleep != nil || live.night?.hrv != nil
        else { throw .noUsual }

        var body = PackBody(day: score.day)
        body.ready = .init(day: score.day, value: ready)
        if let resting = live.resting, let top = live.top,
            let load = BodyScores.load(ofLast: days, dates, log, resting: resting, top: top, settings)
        {
            body.load = .init(day: score.day, value: load)
        }
        // Sleep comes later, by the weights it is asked for.
        (live.sleep, live.recentSleep) = (nil, nil)
        inputs = live.inputs
        body.live = live
        let read = LiveDay(day, midnight: midnight)
        let all = Self.steps.map { step -> LiveReady? in
            LiveReady(body, read, own: own, now: now, settings: settings.scaled(step), calendar: clock)
        }
        (activity, vitals) = (all.map { $0?.activity.number ?? 0 }, all.map { $0?.vitals.number ?? 0 })
        late = all.compactMap { $0 }.first?.late ?? 0

        var empty = BodyDays.Day(k: score.day)
        empty.naps = day.naps
        (naps, napped) = (LiveDay(empty, midnight: midnight), !day.naps.isEmpty)
        sleeps = rows.map { row in
            var kept = BodyScores.Row(k: row.k)
            (kept.asleep, kept.needed, kept.late, kept.broken) = (row.asleep, row.needed, row.late, row.broken)
            return kept
        }
        (self.score, self.now, self.clock, self.settings, self.night) = (score, now, clock, settings, last)
        hour = clock.component(.hour, from: now)
        sinceWorkout = (day.workouts.map(\.end) + own.finished.map(\.end)).max().map { (ms - $0) / 60_000 }
        hasSleep = sleeps.last.flatMap { SleepWeights(settings.sleep).score($0, settings.sleep) } != nil
    }

    /// What is set against Apple's sleep score: the separate score with the new inputs, and Sleep by these weights without.
    func sleepScore(_ weights: SleepWeights) -> Double? {
        (settings.live.inputs.new ? inputs?.sleep : nil) ?? weights.score(night, settings.sleep)
    }

    /// The part Sleep at each of `steps`, with Sleep of every day worked out by these weights.
    func sleep(_ weights: SleepWeights) -> [Double] {
        let rows = sleeps.map { row in
            var row = row
            row.sleep = weights.score(row, settings.sleep)
            return row
        }
        guard let usual = LiveReady.usuals(rows, [], TrainingLog(), settings: settings, calendar: clock),
            let today = rows.last
        else { return Self.steps.map { _ in 0 } }
        var live = PackBody.Live()
        (live.sleep, live.recentSleep, live.inputs) = (usual.sleep, usual.recentSleep, inputs)
        var body = PackBody(day: today.k)
        (body.ready, body.live) = (.init(day: today.k, value: 0), live)
        body.sleep = today.sleep.map { .init(day: today.k, value: $0) }
        return Self.steps.map {
            LiveReady(body, naps, now: now, settings: settings.scaled($0), calendar: clock)?.sleep.number ?? 0
        }
    }

    /// Active calories from waking to a minute. The file has them by the hour, and the total of the hour under way also has
    /// what came after. So that hour is worked out from its heart rate so far, by what his heart rate burned on the days
    /// before.
    private static func active(
        _ whole: BodyDays.Day, _ heart: BodyDays.Heart?, wake: Double, until end: Double, _ midnight: Date, _ file: AppleFile,
        _ clock: Calendar
    ) -> Double? {
        guard let hours = whole.activeByHour, hours.count == 24, end > wake else { return nil }
        /// The beats above rest of the minutes of each hour of the clock, as though each minute had the mean of its hour.
        func beats(_ heart: BodyDays.Heart?, _ start: Date, _ clock: Calendar) -> [Double?] {
            var all = [[Double]](repeating: [], count: 24)
            for (minute, bpm) in zip(heart?.minute ?? [], heart?.bpm ?? []) {
                all[clock.component(.hour, from: start.addingTimeInterval(Double(minute) * 60))].append(max(0, bpm - rest))
            }
            return all.map { $0.isEmpty ? nil : $0.reduce(0, +) / Double($0.count) }
        }
        let past = file.days.filter { $0.k < whole.k }.suffix(28)
        let resting = past.compactMap(\.resting)
        let rest = resting.isEmpty ? 60 : resting.reduce(0, +) / Double(resting.count)
        var (burned, above) = (0.0, 0.0)
        for day in past {
            guard let active = day.activeByHour, active.count == 24 else { continue }
            let clock = file.clock(of: day.k)
            guard let start = HealthDays.start(of: day.k, calendar: clock) else { continue }
            for (kcal, beats) in zip(active, beats(day.heart, start, clock)) {
                if let beats { (burned, above) = (burned + kcal, above + beats * 60) }
            }
        }
        let (first, last) = (
            clock.component(.hour, from: Date(timeIntervalSince1970: wake / 1000)),
            clock.component(.hour, from: Date(timeIntervalSince1970: end / 1000))
        )
        let from = wake < midnight.timeIntervalSince1970 * 1000 ? 0 : first
        var sum = from < last ? hours[from..<last].reduce(0, +) : 0
        let began = clock.dateInterval(of: .hour, for: Date(timeIntervalSince1970: end / 1000))?.start.timeIntervalSince1970
        if above > 0, let began, let now = beats(heart, midnight, clock)[last] {
            sum += burned / above * now * (end / 1000 - max(began, wake / 1000)) / 60
        }
        return sum
    }
}

extension ScoreSettings {
    /// The same rule with every part `step` times as hard to pull down.
    func scaled(_ step: Double) -> ScoreSettings { scaled(SIMD3(repeating: step)) }

    func scaled(_ steps: SIMD3<Double>) -> ScoreSettings {
        var all = self
        all.live.activity.worstAtUsuals *= steps[0]
        for vital in Self.vitals where vital.path != \.dayHeart { all.live.vitals[keyPath: vital.path].full *= steps[1] }
        // Its free spreads are the typical ones, as with the new inputs, so only the way from there to full is scaled.
        let heart = live.vitals.dayHeart
        all.live.vitals.dayHeart.full = heart.spare + (heart.full - heart.spare) * steps[1]
        all.live.inputs.vitals.offWidth *= steps[1]
        all.live.sleep.worstUnder *= steps[2]
        return all
    }

    /// The same rule with the new inputs of the live ATP, or with the old ones.
    func with(newInputs: Bool) -> ScoreSettings {
        var all = self
        all.live.inputs.new = newInputs
        return all
    }

    static var vitals: [(name: String, path: WritableKeyPath<Live.Vitals, Live.Vital>)] {
        [
            ("hrv", \.hrv), ("resting", \.resting), ("breathing", \.breathing), ("wrist", \.wrist), ("oxygen", \.oxygen),
            ("dayHRV", \.dayHRV), ("dayHeart", \.dayHeart),
        ]
    }
}
