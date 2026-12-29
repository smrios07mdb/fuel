import Foundation
import Testing

@testable import FuelCore

// The new inputs of the live ATP (`docs/body.md`, "New inputs for the live number"). Every number and every day is made up.

private let bundled = try! ScoreSettings.bundled()
private let new: ScoreSettings = {
    var all = bundled
    all.live.inputs.new = true
    return all
}()
private let calendar = HealthDays.calendar(TimeZone(identifier: "UTC")!)
/// 2030-01-01, today.
private let midnight = Date(timeIntervalSince1970: 1_893_456_000)

private func near(_ a: Double?, _ b: Double) -> Bool { a.map { abs($0 - b) < 1e-6 } ?? false }

private func key(_ ago: Int) -> String { HealthDays.key(BodyDays.add(-ago, to: midnight, calendar), calendar) }

/// Asleep from 11 PM to 7 AM, `ago` days before today, with this many minutes awake in the middle.
private func record(_ ago: Int, late: Double = 0, awake: Double = 0, zone: String? = nil, offset: Double = 0) -> BodyDays.Day {
    var day = BodyDays.Day(k: key(ago))
    let start = midnight.timeIntervalSince1970 * 1000 - Double(ago) * 86_400_000 - offset * 3_600_000
    let (bed, wake) = (start + (late - 60) * 60_000, start + 7 * 3_600_000)
    let middle = start + 3 * 3_600_000
    day.night = .init(
        bed: bed, wake: wake, inBed: (wake - bed) / 1000, asleep: (wake - bed) / 1000 - awake * 60, awake: awake * 60,
        sleeping: [.init(start: bed, end: middle), .init(start: middle + awake * 60_000, end: wake)], zone: zone)
    return day
}

/// The pack of a usual day: Load 9, 500 active kcal, Sleep 80.
private func body(_ change: (inout PackBody.Live) -> Void = { _ in }) -> PackBody {
    var body = PackBody(day: "2030-01-01")
    (body.ready, body.sleep) = (.init(day: body.day, value: 72), .init(day: body.day, value: 80))
    var live = PackBody.Live()
    live.wake = midnight.timeIntervalSince1970 * 1000 + 7 * 3_600_000
    (live.load, live.recentLoad, live.sleep, live.recentSleep, live.active, live.recentActive) = (9, 9, 80, 80, 500, 500)
    live.night = night()
    change(&live)
    body.live = live
    return body
}

/// Each reading this many spreads above its usual.
private func night(hrv: Double = 0, resting: Double = 0, breathing: Double = 0) -> PackBody.Live.Night {
    var night = PackBody.Live.Night()
    night.hrv = .init(value: 60 + 6 * hrv, mean: 60, spread: 6)
    night.resting = .init(value: 50 + 2 * resting, mean: 50, spread: 2)
    night.breathing = .init(value: 14 + 0.5 * breathing, mean: 14, spread: 0.5)
    return night
}

private func live(_ body: PackBody, _ settings: ScoreSettings) -> LiveReady {
    LiveReady(body, nil, now: midnight + 8 * 3600, settings: settings, calendar: calendar)!
}

@Suite struct NewSleepScoreTests {
    private let rules = bundled.live.inputs.sleep
    private func score(_ hours: Double, late: Double? = 0, awake: Double? = 0) -> Double {
        LiveInputs.sleepScore(asleep: hours * 3600, late: late, awake: awake.map { $0 * 60 }, rules)
    }

    @Test func theThreePartsAddUpToAHundred() {
        #expect(rules.durationPoints + rules.bedtimePoints + rules.interruptionPoints == 100)
        #expect(score(8.3, late: 17, awake: 12) == 100 && score(11, late: -40) == 100)
        // 2 hours short takes 12.4 of the 50, half an hour next to nothing.
        #expect(score(6.3) == 88 && score(7.8) == 99 && score(3) == 50)
        // An hour later costs far more than an hour earlier.
        #expect(score(9, late: 60) == 90 && score(9, late: -60) == 98 && score(9, late: 300) == 70)
        #expect(score(9, awake: 32) == 95 && score(9, awake: 200) == 80)
        #expect(score(0, late: 600, awake: 600) == 0)
    }

    @Test func aPartThatIsNotKnownLeavesItsPointsToTheOthers() {
        #expect(score(6.3, late: nil) == ((38.0 + 20) / 70 * 100).rounded())
        #expect(score(6.3, late: nil, awake: nil) == 76)
    }

    @Test func theUsualBedtimeIsOfThe13NightsBefore() {
        // An hour late today. The night 14 days ago is far off and is not in it.
        var days = (1...14).reversed().map { record($0, late: $0 == 14 ? 400 : 0) } + [record(0, late: 60)]
        // 7 hours asleep: 45 of 50. An hour late: 20 of 30.
        #expect(LiveInputs.sleepScores(days, rules, calendar).last! == 85)
        // With 2 nights before it there is no usual bedtime, and with 3 there is.
        for n in days.indices.dropLast(3) { days[n].night = nil }
        #expect(LiveInputs.sleepScores(days, rules, calendar).last! == ((45.0 + 20) / 70 * 100).rounded())
        days[days.count - 4] = record(3)
        #expect(LiveInputs.sleepScores(days, rules, calendar).last! == 85)
        #expect(LiveInputs.sleepScores(days, rules, calendar)[0] == nil)
    }

    @Test func aBedtimeIsReadByTheClockWhereHeSlept() {
        // 11 PM in Tokyo is 11 PM, though the phone's clock said 2 PM.
        let days = (1...13).reversed().map { record($0) } + [record(0, zone: "Asia/Tokyo", offset: 9)]
        #expect(LiveInputs.sleepScores(days, rules, calendar).last! == LiveInputs.sleepScores(days, rules, calendar)[12])
    }

    @Test func onlyMinutesAwakeInsideTheSleepCount() {
        func score(_ change: (inout BodyDays.Night) -> Void) -> Double? {
            var day = record(0, awake: 32)
            change(&day.night!)
            return LiveInputs.sleepScores([day], rules, calendar)[0]
        }
        let plain = score { _ in }
        // Half an hour more awake in bed before the first sleep.
        #expect(score { $0.awake! += 1800 } == plain)
        // The watch was off for part of the gap.
        #expect(score { $0.awake = 600 }! > plain!)
        // No stages: only the hours are left.
        #expect(score { $0.awake = nil } == LiveInputs.sleepScore(asleep: 8 * 3600 - 32 * 60, late: nil, awake: nil, rules))
    }
}

@Suite struct TrainingPercentTests {
    /// 29 days and today. `effort` for an hour on every other day.
    private func days(_ effort: (Int) -> Double?) -> [BodyDays.Day] {
        (0...29).reversed().map { ago in
            var day = record(ago)
            let at = midnight.timeIntervalSince1970 * 1000 - Double(ago) * 86_400_000 + 17 * 3_600_000
            if ago % 2 == 1 { day.workouts = [.init(start: at, end: at + 3_600_000, name: "Running", effort: effort(ago))] }
            return day
        }
    }

    @Test func itIsEffortTimesMinutesOfAWeekAgainstFour() {
        // 4 sessions in the last 7 days and 14 in 28, each 300: 171 a day against 150.
        #expect(LiveInputs.training(days { _ in 5 }, bundled) == 14)
        // Nothing for a week: 10 sessions in 28 days, and none in the last 7.
        #expect(LiveInputs.training(days { $0 <= 7 ? nil : 5 }, bundled) == -100)
        // A harder week than usual.
        #expect(LiveInputs.training(days { $0 <= 7 ? 10 : 5 }, bundled)! > 70)
    }

    @Test func todayIsNotInIt() {
        var all = days { _ in 5 }
        all[29].workouts = all[28].workouts
        #expect(LiveInputs.training(all, bundled) == 14)
    }

    @Test func withTooLittleToGoByThereIsNone() {
        #expect(LiveInputs.training(days { _ in nil }, bundled) == nil)
        #expect(LiveInputs.training(Array(days { _ in 5 }.suffix(28)), bundled) == nil)
        #expect(LiveInputs.training(Array(days { _ in 5 }.suffix(29)), bundled) != nil)
        // Days in the list with nothing read are no history.
        var empty = days { _ in 5 }
        for n in 0..<5 { empty[n] = BodyDays.Day(k: empty[n].k) }
        #expect(LiveInputs.training(empty, bundled) == nil)
    }

    /// The week as `days` has it, with one more record beside yesterday's hour.
    private func week(_ change: (inout BodyDays.Workout) -> Void) -> Double? {
        var all = days { _ in 5 }
        var other = all[28].workouts[0]
        change(&other)
        all[28].workouts.append(other)
        return LiveInputs.training(all, bundled)
    }

    @Test func twoRecordsOfOneWorkoutCountEachMinuteOnce() {
        #expect(week { _ in } == 14)
        // Another app began 10 minutes later and ended with it.
        #expect(week { $0.start += 600_000 } == 14)
        // Apple's estimate gives way to his own score, whichever is higher.
        #expect(week { ($0.effort, $0.estimated) = (9, true) } == 14)
        // Of two of the same kind the higher one counts, and minutes outside the overlap do too.
        #expect(week { $0.effort = 9 }! > 14)
        #expect(week { $0.end += 1_800_000 }! > 14)
    }

    @Test func aStrengthWorkoutThatWasNeverEndedDoesNotCount() {
        let hour = 3_600_000.0
        #expect(week { ($0.name, $0.end) = ("Strength training", $0.start + 9 * hour) } == 14)
        #expect(week { ($0.fuel, $0.end) = (true, $0.start + 9 * hour) } == 14)
        // One of 3 hours is a workout.
        #expect(week { ($0.name, $0.end) = ("Strength training", $0.start + 3 * hour) }! > 14)
    }

    @Test func oneWalkAfterIdleWeeksIsNotALot() {
        // 30 minutes at effort 2, two days ago.
        var all = days { _ in nil }
        all[27].workouts = [.init(start: 0, end: 1_800_000, name: "Walking", effort: 2)]
        #expect(LiveInputs.training(all, bundled)! < 50)
    }
}

@Suite struct NewInputsTests {
    private func inputs(_ change: (inout PackBody.Live.Inputs) -> Void) -> PackBody {
        body {
            var inputs = PackBody.Live.Inputs()
            change(&inputs)
            $0.inputs = inputs
        }
    }

    @Test func theSwitchIsOffAndThenNothingChanges() {
        #expect(!bundled.live.inputs.new)
        let sent = inputs { ($0.sleep, $0.usualSleep, $0.recentSleep, $0.training, $0.active) = (40, 90, 60, 80, 2000) }
        #expect(live(sent, bundled) == live(body(), bundled))
        #expect(live(sent, new) != live(body(), new))
    }

    @Test func theSleepScoresAreNeverMixed() {
        let sent = inputs { ($0.sleep, $0.usualSleep, $0.recentSleep) = (80, 90, 90) }
        #expect(near(live(sent, new).sleep.number, -0.5))
        // With one of the two missing, all three are the old ones.
        #expect(live(inputs { ($0.sleep, $0.recentSleep) = (40, 40) }, new).sleep == live(body(), bundled).sleep)
    }

    @Test func aWeekWellBelowUsualRaisesAndOneWellAboveLowers() {
        func activity(_ training: Double) -> LiveReady.Part { live(inputs { ($0.training, $0.active) = (training, 500) }, new).activity }
        #expect(near(activity(-50).number, 0.6) && activity(-50).mark == .raising)
        #expect(near(activity(50).number, -0.6) && activity(50).mark == .lowering)
        for steady in [-20.0, 0, 20] { #expect(near(activity(steady).number, 0)) }
        #expect(near(activity(-35).number, 0.3) && near(activity(-100).number, 0.6))
    }

    @Test func yesterdaysCaloriesCountAloneAndWhatIsMissingIsTheOldOne() {
        // A day of double the calories is 80% over and more.
        #expect(near(live(inputs { ($0.training, $0.active) = (0, 1000) }, new).activity.number, -0.4))
        // No percent: our own Load of the recent days, here double his usual.
        var old = inputs { $0.active = 500 }
        old.live?.recentLoad = 18
        #expect(near(live(old, new).activity.number, -0.6))
        // Nothing of the other kind at all.
        var alone = inputs { $0.training = -50 }
        alone.live?.active = nil
        alone.live?.recentActive = nil
        #expect(near(live(alone, new).activity.number, 1))
    }

    @Test func aTypicalNightRaisesAndOnlyPastItLowers() {
        func vitals(_ night: PackBody.Live.Night, _ settings: ScoreSettings = new) -> LiveReady.Part {
            live(body { $0.night = night }, settings).vitals
        }
        // The old rule: a usual night counts as nothing, and one still typical takes points off.
        #expect(vitals(night(), bundled).mark == .neutral && vitals(night(hrv: -1.5), bundled).mark == .lowering)
        for typical in [night(), night(hrv: -1.5), night(resting: 2), night(breathing: -1.9)] {
            #expect(near(vitals(typical).number, 0.3) && vitals(typical).mark == .raising)
        }
        #expect(near(vitals(night(hrv: -2.5)).number, -0.5) && near(vitals(night(hrv: -4)).number, -1))
        #expect(near(vitals(night(hrv: 3)).number, 1) && vitals(night(hrv: 3, resting: 3)).number == -1)
        // Nothing of the night known is no typical night.
        #expect(!vitals(.init()).known)
    }

    @Test func theDayIsJudgedApartFromTheNight() {
        let rules = new.live
        func number(_ night: [String: Double], _ day: [String: Double]) -> Double {
            LiveInputs.vitals(night: night, day: day, rules).number
        }
        #expect(near(number(["hrv": 1], ["dayHeart": -0.6]), 0.4) && near(number(["hrv": -1], ["dayHRV": 0.3]), -0.7))
        #expect(near(number(["hrv": 0], ["dayHeart": 0]), 0.3) && near(number([:], ["dayHeart": 0]), 0))
        #expect(number(["hrv": -1], ["dayHeart": -0.6]) == -1)
    }

    // MARK: Old and new apps

    @Test func aNewWatchWithAnOlderPhoneUsesTheOldSleepAndRecentDays() {
        let old = body { ($0.recentLoad, $0.recentActive, $0.recentSleep) = (18, 900, 60) }
        let (now, before) = (live(old, new), live(old, bundled))
        #expect(now.sleep == before.sleep && now.activity == before.activity && now.vitals.number > before.vitals.number)
    }

    @Test func anOlderWatchReadsTheNewPack() throws {
        /// `live` as the watch app read it before `inputs`.
        struct Older: Decodable {
            struct Live: Decodable { var wake, load, sleep: Double?, night: PackBody.Live.Night? }
            var live: Live?
        }
        let sent = inputs { ($0.sleep, $0.training) = (85, -35) }
        let data = try JSONEncoder().encode(sent)
        let older = try JSONDecoder().decode(Older.self, from: data).live
        #expect(older?.load == 9 && older?.night == sent.live?.night)
        #expect(try JSONDecoder().decode(PackBody.self, from: data) == sent)
    }

    @Test func thePhoneSendsThemWithTheSwitchOff() throws {
        let records = (0...49).reversed().map { ago in
            var day = record(ago)
            day.active = ago == 1 ? 900 : 500
            let at = midnight.timeIntervalSince1970 * 1000 - Double(ago) * 86_400_000 + 17 * 3_600_000
            if ago > 7 { day.workouts = [.init(start: at, end: at + 3_600_000, name: "Running", effort: 5)] }
            return day
        }
        let rows = records.map { day in
            var row = BodyScores.Row(k: day.k)
            (row.sleep, row.asleep, row.wake) = (80, day.night!.asleep, day.night!.wake)
            return row
        }
        func sent(_ records: [BodyDays.Day]) -> PackBody.Live.Inputs? {
            LiveReady.usuals(rows, records, TrainingLog(age: 40), settings: bundled, calendar: calendar)?.inputs
        }
        let inputs = try #require(sent(records))
        #expect(inputs.sleep == 100 && inputs.usualSleep == 100 && inputs.recentSleep == 100)
        #expect(inputs.training == -100 && inputs.active == 900)
        #expect(sent([]) == nil)
        // A short last night moves its own number and no usual.
        var short = records
        short[49].night?.asleep = 5 * 3600
        #expect(sent(short)!.sleep! < 80 && sent(short)?.usualSleep == 100)
    }
}
