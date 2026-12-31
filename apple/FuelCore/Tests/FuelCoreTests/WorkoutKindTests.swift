import Foundation
import HealthKit
import Testing

@testable import FuelCore

// The kind of a workout: said and drawn, and nothing worked out by it. Every number here is made up.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func workout(
    _ day: Int, from hour: Double, minutes: Double, _ name: String = "Workout", kind: String? = nil
) -> BodyDays.Workout {
    .init(start: ms(day, hour), end: ms(day, hour + minutes / 60), name: name, kind: kind)
}

/// A day with these workouts, and an even heart rate from 9:00 for two hours.
private func record(_ day: Int, _ workouts: [BodyDays.Workout]) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    record.resting = 60
    record.heart = .init(minute: Array(540..<660), bpm: Array(repeating: 130, count: 120))
    record.workouts = workouts
    return record
}

/// Old records in a store: what is asked of Health to name them.
private actor Health: BodyStore.Source {
    var asked = 0
    let found: [(start: Date, end: Date, kind: String)]

    init(_ found: [(start: Date, end: Date, kind: String)]) { self.found = found }

    func first(_ kind: BodyStore.Kind) -> Date? { kind == .workouts ? found.first?.start : nil }
    func readings(days: [Range<Date>], nights: Range<Date>) -> BodyDays.Readings { .init() }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }
    func kinds(in time: Range<Date>) -> [(start: Date, end: Date, kind: String)] {
        asked += 1
        return found.filter { time.contains($0.start) }
    }
}

@Suite struct WorkoutKindTests {
    @Test func theKindsLoadHasNoWordForHaveOne() {
        #expect(WorkoutKind.words(64) == "Jump rope")
        #expect(WorkoutKind.words(47) == "Table tennis")
        // Strength and walking are said by their names. Other, and a number Apple adds later, stay "Workout".
        for activity: UInt in [20, 50, 52, 3000, 999] { #expect(WorkoutKind.words(activity) == nil) }
    }

    @Test func aKindChangesNoNumberAndOneRecordGivesItToTheOther() {
        // Two records of one workout: only the shorter knows it was jump rope.
        func days(_ kind: String?) -> [BodyDays.Day] {
            [record(0, [workout(0, from: 9, minutes: 33), workout(0, from: 9, minutes: 30, kind: kind)])]
        }
        func page(_ kind: String?) -> (BodyScreen.Reply, BodyLoad.Reply) {
            let (days, log, now) = (days(kind), TrainingLog(age: 40), date(1, 12))
            return (
                BodyScreen.reply(
                    days, log, day: date(0), readUntil: now, now: now, settings: settings, calendar: calendar),
                BodyLoad.reply(
                    days, log, day: date(0), readUntil: now, now: now, settings: settings, calendar: calendar))
        }
        var ((screen, load), (plain, without)) = (page("Jump rope"), page(nil))
        #expect(screen.workouts.first { $0.again != true }?.kind == "Jump rope")
        #expect(load.sessions?.map(\.kind) == ["Jump rope"])
        for i in screen.workouts.indices { screen.workouts[i].kind = nil }
        load.sessions?[0].kind = nil
        #expect(screen == plain)
        #expect(load == without)
    }

    @Test func theWorkoutPageSaysWhenTheEarlierOnesAreNotAllItsKind() {
        func page(_ earlier: String?) -> BodyWorkout.Reply {
            let now = workout(0, from: 9, minutes: 30, kind: "Jump rope")
            let days = [record(-3, [workout(-3, from: 9, minutes: 30, kind: earlier)]), record(0, [now])]
            return BodyWorkout.reply(
                days, TrainingLog(age: 40), day: date(0), start: now.start, name: "Workout", settings: settings,
                calendar: calendar)
        }
        #expect(page("Jump rope").last?.count == 1 && page("Jump rope").mixed == nil)
        #expect(page(nil).mixed == true)
        #expect(page("Squash").mixed == true)
        // They are compared all the same: the usual and the earlier ones are what they were.
        #expect(page("Squash").last == page("Jump rope").last)
    }

    // A node test holds this list against `HealthReader.name` and `kindOf`, so the watch says the iPhone's words.
    @Test func theWatchHasTheWordsOfTheIPhoneForEveryKind() {
        let named: [(HKWorkoutActivityType, String)] = [
            (.walking, "Walk"), (.running, "Run"), (.cycling, "Bike"), (.hiking, "Hike"), (.swimming, "Swim"),
            (.rowing, "Rowing"), (.elliptical, "Elliptical"), (.stairClimbing, "Stairs"), (.stairs, "Stairs"),
            (.traditionalStrengthTraining, "Weights"), (.functionalStrengthTraining, "Functional strength"),
            (.coreTraining, "Core"), (.highIntensityIntervalTraining, "HIIT"), (.crossTraining, "Cross training"),
            (.mixedCardio, "Mixed cardio"), (.yoga, "Yoga"), (.pilates, "Pilates"), (.flexibility, "Flexibility"),
            (.cooldown, "Cooldown"), (.cardioDance, "Dance"), (.socialDance, "Dance"), (.boxing, "Boxing"),
            (.kickboxing, "Boxing"), (.martialArts, "Martial arts"), (.climbing, "Climbing"), (.tennis, "Tennis"),
            (.pickleball, "Pickleball"), (.basketball, "Basketball"), (.soccer, "Soccer"), (.golf, "Golf"),
            (.downhillSkiing, "Skiing"), (.crossCountrySkiing, "Skiing"), (.snowboarding, "Snowboarding"),
        ]
        for (type, words) in named { #expect(WorkoutKind.shown(type.rawValue) == words) }
        #expect(WorkoutKind.shown(HKWorkoutActivityType.jumpRope.rawValue) == "Jump rope")
        #expect(WorkoutKind.shown(HKWorkoutActivityType.other.rawValue) == nil)
    }

    @Test func whatMovedItNamesOneWorkoutOfTwoRecordsOnce() {
        // 500 steps in each hour from 7 AM to 2 PM, on the days before by 20 more or less. Today 3,000 from 9.
        var days = (-30...0).map { day in
            var record = BodyDays.Day(k: key(day))
            let hours = (0..<24).map { (7..<14).contains($0) ? 500 + Double(abs(day) % 3 - 1) * 20 : 0 }
            (record.steps, record.stepsByHour) = (hours.reduce(0, +), hours)
            return record
        }
        var hours = (0..<24).map { (7..<14).contains($0) ? 500.0 : 0 }
        hours[9] = 3000
        (days[30].steps, days[30].stepsByHour) = (hours.reduce(0, +), hours)
        // Two apps recorded it. The longer record, the one that stays, does not know the kind.
        days[30].workouts = [
            workout(0, from: 9, minutes: 40), workout(0, from: 9, minutes: 30, kind: "Jump rope"),
        ]
        let reply = BodyMoved.reply(
            days, TrainingLog(), HabitLog(), id: "steps", day: today, readUntil: date(0, 14), now: date(0, 14),
            settings: settings, calendar: calendar)
        #expect(reply.rows.map(\.detail) == ["Jump rope was in these hours. Your usual is 500."])
    }

    @Test func workoutsSavedBeforeAKindWasKeptAreNamedOnce() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "kinds-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        let body = folder.appending(path: "Body")
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        let until = date(-1, 12).timeIntervalSinceReferenceDate
        try Data(#"{"found":["workouts"],"until":\#(until),"last":\#(until),"version":8}"#.utf8)
            .write(to: body.appending(path: "read.json"))
        // Months before the days read again: a jump rope, one of an unknown kind and a walk.
        var old = BodyDays.Day(k: key(-150))
        old.steps = 3000
        old.workouts = [
            workout(-150, from: 9, minutes: 30), workout(-150, from: 12, minutes: 20),
            workout(-150, from: 18, minutes: 35, "Walking"),
        ]
        let month = String(old.k.prefix(7))
        try JSONEncoder().encode([old]).write(to: body.appending(path: "\(month).json"))
        let health = Health([(date(-150, 9), date(-150, 9.5), "Jump rope")])
        let store = BodyStore(folder: folder)

        try await store.update(from: health, now: date(0, 12), calendar: calendar)
        var named = old
        named.workouts[0].kind = "Jump rope"
        #expect(try store.days(from: old.k, through: old.k) == [named])
        try await store.update(from: health, now: date(0, 13), calendar: calendar)
        #expect(await health.asked == 1)
    }

    @Test func aReadOfTheWorkoutsAloneNamesThemForThePage() async throws {
        let health = MadeUpHealth(calendar)
        var held = MadeUpHealth.Held()
        func session(_ day: Int, _ kind: String?, source: String = MadeUpHealth.watch) -> MadeUpHealth.Session {
            .init(
                workout: .init(
                    start: date(day, 9), end: date(day, 9.5), name: "Workout", kind: kind, seconds: 1800, kcal: 200,
                    source: source))
        }
        held.sessions = [session(-200, "Jump rope"), session(-100, nil), session(-90, "Squash", source: MadeUpHealth.mTOR)]
        health.held = held
        let folder = FileManager.default.temporaryDirectory.appending(path: "kinds-\(UUID().uuidString)")
        let reads = HealthReads(health, calendar: calendar)
        let reply = await reads.kinds(since: key(-200), in: folder, now: date(0, 12))
        #expect(reply.ok && reply.days.isEmpty)
        #expect(
            reply.workouts == [
                .init(day: key(-200), name: "Workout", kind: "Jump rope", min: 30, kcal: 200),
                .init(day: key(-100), name: "Workout", min: 30, kcal: 200),
            ])
        #expect(health.totalsAsked.isEmpty, "no burn or weight is read again")
        let found = try await reads.kinds(in: date(-201)..<date(0))
        #expect(found.map(\.kind) == ["Jump rope", "Squash"])
    }
}
