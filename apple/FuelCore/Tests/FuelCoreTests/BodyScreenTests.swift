import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is the day shown, and 70 days come before it.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

/// 24 hours with this much in each of the hours given.
private func hours(_ each: Double, _ which: Range<Int>) -> [Double] {
    (0..<24).map { which.contains($0) ? each : 0 }
}

/// Up and down around a middle, so there is a spread.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    let asleep = (7.4 + move * 0.2) * 3600
    record.night = .init(bed: ms(day, -1), wake: ms(day, 7), inBed: 8 * 3600, asleep: asleep)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 6, 80, 55 - move * 3)
    (record.breathing, record.wrist) = (14 + move * 0.3, 34.5 + move * 0.1)
    // 1,000 steps and 100 kcal in each hour from 8 to 18.
    (record.steps, record.stepsByHour) = (10_000, hours(1000, 8..<18))
    (record.burn, record.burnByHour) = (1000, hours(100, 8..<18))
    record.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 60, count: 30))
    return record
}

private func made(
    _ shown: Int = 0, now: Date = date(0, 12), readUntil: Date? = date(0, 12), nights: Int = 70,
    log: TrainingLog = TrainingLog(age: 40), _ change: (inout BodyDays.Day) -> Void = { _ in }
) -> BodyScreen.Reply {
    var days = (-nights...0).map(usualDay)
    change(&days[days.count - 1 + shown])
    return BodyScreen.reply(
        days, log, day: date(shown), readUntil: readUntil, now: now, settings: settings, calendar: calendar)
}

private func number(_ reply: BodyScreen.Reply, _ id: String) -> BodyScreen.Number {
    reply.numbers.first { $0.id == id }!
}

@Suite struct BodyScreenTests {
    @Test func readingsAreSetAgainstTheirUsualAsShown() {
        let reply = made {
            ($0.hrv, $0.resting, $0.breathing) = (54.4, 54, 14.1)
        }
        #expect(reply.ok && reply.readings && reply.k == key(0))
        #expect(reply.numbers.map(\.id) == [
            "hrv", "resting", "breathing", "steps", "onTime", "burn", "wrist", "vo2max", "weight", "asleep",
        ])
        let hrv = number(reply, "hrv")
        #expect(hrv.value == 54 && hrv.usual == 50 && hrv.diff == 4 && hrv.tone == "good")
        let resting = number(reply, "resting")
        #expect(resting.diff == -1 && resting.tone == "good")
        // A tenth of a breath is the same.
        let breathing = number(reply, "breathing")
        #expect(breathing.value == 14.1 && breathing.usual == 14 && breathing.diff == 0 && breathing.tone == nil)
        #expect(number(made { $0.breathing = 13.5 }, "breathing").tone == "look")
        #expect(number(made { $0.hrv = 44 }, "hrv").tone == "look")
        #expect(number(made { $0.resting = 59 }, "resting").tone == "look")
    }

    @Test func wristTemperatureIsWorthALookOnlyPastHalfADegreeAbove() {
        #expect(number(made { $0.wrist = 34.8 }, "wrist").tone == nil)
        #expect(number(made { $0.wrist = 35.2 }, "wrist").tone == "look")
        // Far below usual is shown as below usual, and is not worth a look.
        let below = made { $0.wrist = 33.8 }
        #expect(number(below, "wrist").diff == -0.7 && number(below, "wrist").tone == nil && below.warnings == nil)
    }

    @Test func todaysStepsAndBurnAreSetAgainstTheSameTimeOfDay() {
        // Read at 12:30: each day before had four and a half hours of 1,000 steps by then.
        let reply = made(now: date(0, 15), readUntil: date(0, 12.5)) {
            ($0.steps, $0.burn) = (3900, 520)
        }
        let steps = number(reply, "steps")
        #expect(steps.value == 3900 && steps.usual == 4500 && steps.diff == -600 && steps.tone == "look")
        let burn = number(reply, "burn")
        #expect(burn.usual == 450 && burn.diff == 70 && burn.tone == nil)
    }

    @Test func aDayThatIsOverUsesFullDays() {
        let reply = made(-1) { $0.steps = 11_000 }
        let steps = number(reply, "steps")
        #expect(steps.usual == 10_000 && steps.diff == 1000 && steps.tone == "good")
        #expect(reply.tonight == nil)
    }

    @Test func sleepOnTimeIsTheMeanOfSevenNights() {
        let onTime = number(made(), "onTime")
        #expect(onTime.value == 100 && onTime.usual == 100 && onTime.nights == 7 && onTime.diff == 0)
    }

    @Test func weightIsKgWithNoDifferenceAndVO2MaxKeepsItsDay() {
        let weights = [key(0): 81.5, key(-1): 81.0, key(-2): 82.0]
        let days = (-70...0).map { n -> BodyDays.Day in
            var day = usualDay(n)
            if n == -3 { day.vo2max = 46.2 }
            if n < -9 && n > -13 { day.vo2max = 45 }
            return day
        }
        let reply = BodyScreen.reply(
            days, TrainingLog(weights: weights), day: today, readUntil: nil, now: date(0, 12), settings: settings,
            calendar: calendar)
        let weight = number(reply, "weight")
        #expect(weight.value == 81.5 && weight.usual == 81.5 && weight.diff == nil && weight.tone == nil)
        let vo2 = number(reply, "vo2max")
        #expect(vo2.value == 46.2 && vo2.usual == 45 && vo2.measured == key(-3) && vo2.tone == "good")
    }

    @Test func thePointsAddUpFromAUsualNight() {
        let reply = made {
            ($0.hrv, $0.resting) = (58, 52)
            $0.wrist = 35.3
        }
        #expect(reply.usualNight == 68)
        #expect(reply.parts.map(\.id) == ["hrv", "resting", "sleep", "breathing"])
        #expect(reply.warnings == [.init(id: "wrist", diff: 0.8)] && reply.trend == .level)
        let points = reply.parts.reduce(0) { $0 + ($1.points ?? 0) }
        #expect(abs(points - (reply.ready! - 68)) <= 2)
        #expect(reply.parts[0].points! > 0 && reply.parts[1].points! > 0)
        // The usual is the one Ready judges by, which leans to recent nights, and the range is the plain middle half.
        let hrv = reply.parts[0]
        #expect(hrv.value == 58 && abs(hrv.usual! - 50) < 1 && hrv.low == 44 && hrv.high == 56)
    }

    @Test func aDayWithNoNumberSaysWhy() {
        let few = made { $0.hrvReadings = 7 }
        #expect(few.ready == nil && few.why == .fewHRV && few.hrvReadings == 7 && few.hrvNeeded == 20)
        #expect(few.parts.map(\.id) == ["resting", "sleep", "breathing"])
        // The other bars are set against the plain usual then.
        #expect(few.parts.allSatisfy { $0.points == nil && $0.usual != nil })
        #expect(made { ($0.hrv, $0.hrvReadings) = (nil, nil) }.why == .noHRV)
        #expect(made { $0.night = nil }.why == .noSleep)
        #expect(made().why == nil && made().hrvNeeded == nil)
    }

    @Test func readyIsSetAgainstItsUsualAndCarriesTheLoadRange() {
        let reply = made { ($0.hrv, $0.resting) = (60, 51) }
        #expect(reply.readyDiff == reply.ready! - reply.readyUsual! && reply.readyDiff! > 0)
        #expect(reply.band == "Go" && reply.loadFrom! < reply.loadTo!)
    }

    @Test func applesRestingHeartRateIsMarkedAndOneFromSleepIsNot() {
        let daily = made()
        #expect(number(daily, "resting").daily == true && daily.parts[1].daily == true)
        #expect(daily.parts[0].daily == nil && number(daily, "hrv").daily == nil)
        let slept = made {
            $0.night!.sleeping = [.init(start: ms(0, -1), end: ms(0, 7))]
            $0.heart = .init(minute: Array(180..<240), bpm: Array(repeating: 49, count: 60))
        }
        let resting = number(slept, "resting")
        // No night before has one from sleep, so there is no usual to set it against.
        #expect(resting.value == 49 && resting.daily == nil && resting.usual == nil)
        #expect(slept.parts[1].value == 49 && slept.parts[1].daily == nil)
    }

    @Test func tonightIsTheUsualWakeLessTheSleepNeeded() {
        let plain = made().tonight!

        #expect(plain.wake == 7 * 60 && plain.fromLoad > 0)
        #expect(plain.bed == 1440 + plain.wake - plain.base - plain.fromLoad)
        // A hard hour today asks for more.
        let hard = made {
            $0.workouts = [.init(start: ms(0, 9), end: ms(0, 10), name: "Running", effort: 9)]
        }.tonight!
        #expect(hard.fromLoad > plain.fromLoad && hard.usualLoad == nil && hard.base == plain.base)
        #expect(hard.bed == plain.bed - (hard.fromLoad - plain.fromLoad))
    }

    @Test func afterMidnightTheBedtimeIsForTheNightThatEndsToday() {
        var days = (-70...0).map(usualDay)
        // A hard hour that day asks for more sleep the night after it.
        days[days.count - 1].workouts = [.init(start: ms(0, 9), end: ms(0, 10), name: "Running", effort: 9)]
        func reply(_ day: Int, at hour: Double) -> BodyScreen.Reply {
            BodyScreen.reply(
                days, TrainingLog(age: 40), day: date(day), readUntil: date(day, hour), now: date(day, hour),
                settings: settings, calendar: calendar)
        }
        let before = reply(0, at: 23.9)
        #expect((before.tonight?.fromLoad ?? 0) > 0)
        // 18 minutes after midnight, and up to 2 hours after his usual wake time, the night is still to come.
        for hour in [0.3, 8.9] {
            let night = reply(1, at: hour)
            #expect(night.tonight == before.tonight)
            #expect(night.why?.rawValue == "nightAhead")
        }
        // Later with no night, it was not recorded, and the bedtime is for the night after.
        let missed = reply(1, at: 9.1)
        #expect(missed.why == .noSleep && missed.tonight?.usualLoad == true)
    }

    @Test func theWatchIsNotToldAfterMidnightThatNoSleepWasRecorded() throws {
        let folder = URL.temporaryDirectory.appending(path: "ahead-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        for (month, days) in Dictionary(grouping: (-70 ... -1).map(usualDay), by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        func why(_ hour: Double) throws -> String? {
            try PackBody.make(folder: folder, now: date(0, hour), calendar: calendar).why
        }
        #expect(try why(0.3) == "nightAhead")
        #expect(try why(12) == "noSleep")
    }

    @Test func oneWorkoutRecordedByTwoAppsIsOneRow() {
        let reply = made {
            $0.workouts = [
                .init(start: ms(0, 7), end: ms(0, 7.5), name: "Walking"),
                .init(start: ms(0, 7.1), end: ms(0, 7.5), name: "Walking"),
                .init(start: ms(0, 9), end: ms(0, 10), name: "Strength training", fuel: true),
                .init(start: ms(0, 9), end: ms(0, 10.1), name: "Functional strength training"),
            ]
        }
        // Both records stay, and the second of each is marked for My day to leave out.
        // The row is mTOR's own, and else the longest.
        #expect(reply.workouts.map(\.again) == [nil, true, nil, true])
        #expect(reply.workouts.filter { $0.again != true }.map(\.name) == ["Walking", "Strength training"])
    }

    /// What the large widget's Sleep bar is drawn from.
    @Test func lastNightComesWithTheSleepItNeeded() {
        let reply = made()
        #expect((reply.asleep ?? 0) > 0 && (reply.needed ?? 0) > 0)
    }

    @Test func underSevenNightsItSaysHowManyAreIn() {
        let reply = made(nights: 4)
        #expect(reply.learning == true && reply.ready == nil && reply.band == nil)
        #expect(reply.nights == 4 && reply.nightsNeeded == 7)
        // No usual yet, so no difference either.
        #expect(number(reply, "hrv").value != nil && number(reply, "hrv").usual == nil)
        #expect(reply.parts.map(\.id) == ["hrv", "resting", "sleep", "breathing"])
        #expect(reply.parts.allSatisfy { $0.usual == nil && $0.points == nil })
    }

    @Test func aDayWithNoReadingsSaysSo() {
        let reply = made { $0 = BodyDays.Day(k: key(0)) }
        #expect(!reply.readings && reply.sleep == nil && reply.ready == nil && reply.load == nil)
        #expect(reply.parts.isEmpty && reply.workouts.isEmpty)
        #expect(number(reply, "steps").value == nil)
    }

    @Test func workoutsCarryTheirTimesAndWhichAreMTORs() {
        let sets = Array(repeating: TrainingLog.HardSet(day: key(0), at: ms(0, 9.5)), count: 18)
        let reply = made(log: TrainingLog(sets: sets, age: 40)) {
            $0.workouts = [
                .init(start: ms(0, 7), end: ms(0, 7.5), name: "Walking"),
                .init(start: ms(0, 9), end: ms(0, 10), name: "Strength training", fuel: true),
            ]
        }
        #expect(reply.workouts.map(\.fuel) == [nil, true])
        #expect(reply.workouts.map(\.sets) == [nil, 18])
        #expect(reply.workouts[1].start == ms(0, 9) && reply.workouts[1].end == ms(0, 10))
    }

    @Test func theDayIsReadFromTheFilesAndABadDayIsRefused() async throws {
        let folder = URL.temporaryDirectory.appending(path: "screen-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        for (month, days) in Dictionary(grouping: (-70...0).map(usualDay), by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        try Data(#"{"weights":{"2030-06-20":80}}"#.utf8).write(to: folder.appending(path: FileStore.dataFile))
        let reply = try BodyScreen.reply(folder: folder, day: key(0), now: date(0, 12), calendar: calendar)
        #expect(reply.ready != nil && number(reply, "weight").value == 80)
        #expect(try !BodyScreen.reply(folder: folder, day: "not a day", calendar: calendar).ok)
    }

    @Test func theWeekIsTheSevenDaysUpToTheDayWithTheirATP() {
        let reply = made()
        let week = reply.week!
        #expect(week.marks.map(\.k) == (-6...0).map(key))
        #expect(week.marks.last?.ready == reply.ready && week.marks.last?.band == reply.band)
        #expect(week.marks.allSatisfy { $0.ready != nil && $0.load == nil && $0.lift == nil })
        #expect(!week.title.isEmpty)
        // A day that is over ends its own 7.
        #expect(made(-3).week!.marks.map(\.k) == (-9 ... -3).map(key))
    }

    @Test func theWeekSaysThatATPDippedAfterHardDaysAsTheWeekViewDoes() {
        var days = (-70...0).map(usualDay)
        let end = days.count - 1
        for back in [3, 2] {
            days[end - back].heart = .init(minute: Array(600..<720), bpm: Array(repeating: 170, count: 120))
        }
        (days[end - 1].hrv, days[end - 1].resting) = (36, 64)
        let screen = BodyScreen.reply(
            days, TrainingLog(age: 40), day: today, readUntil: date(0, 12), now: date(0, 12), settings: settings,
            calendar: calendar)
        let week = BodyWeek.reply(
            days, TrainingLog(age: 40), HabitLog(), span: .week, now: date(0, 12), settings: settings,
            calendar: calendar)
        #expect(screen.week?.title.hasPrefix("ATP dipped after two hard days") == true, "\(screen.week!.title)")
        #expect(screen.week?.title == week.title)
        #expect(screen.week?.marks.map(\.ready) == week.marks.map(\.ready))
        #expect(screen.week?.marks.allSatisfy { $0.load == nil } == true)
    }

    @Test func aDayWithNoATPSaysTheDaysBeforeAreBelow() {
        let today = made { $0.night = nil }.week!
        #expect(today.marks.last?.ready == nil)
        #expect(today.title == "No ATP today. The six days before are below.")
        #expect(made(-3) { $0.night = nil }.week!.title == "No ATP that day. The six days before are below.")
        // With no number on any of them it says that instead.
        #expect(made(nights: 4).week!.title == "No ATP yet for these days.")
    }

    @Test func todayCarriesTheWatchsNewestLiveNumberAndItIsNotKept() throws {
        let folder = URL.temporaryDirectory.appending(path: "live-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        for name in ["Body", "ATP"] {
            try FileManager.default.createDirectory(at: folder.appending(path: name), withIntermediateDirectories: true)
        }
        for (month, days) in Dictionary(grouping: (-70...0).map(usualDay), by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        // Read in full by this version, so that today's answer is kept.
        try Data(#"{"version":8,"until":0,"found":[]}"#.utf8).write(to: folder.appending(path: "Body/read.json"))
        func read(_ day: Int) throws -> BodyScreen.Reply {
            try BodyScreen.reply(folder: folder, day: key(day), now: date(0, 12), calendar: calendar)
        }
        #expect(try read(0).live == nil)
        func record(_ hour: Double, _ value: Int, _ more: String = "") -> String {
            let part = #"{"number":0,"readings":{}}"#
            return #"{"at":\#(Int(ms(0, hour))),"day":"\#(key(0))","value":\#(value),"morning":72,"band":"Ease off","#
                + #""activity":{"number":-0.5,"mark":"Lowering","readings":{}},"vitals":{"number":0,"mark":"Neutral","#
                + #""readings":{}},"sleep":\#(part),"watch":"1.0 (71)"\#(more)}"#
        }
        try Data(#"{"format":"mtor-atp","version":1,"off":false,"records":[\#(record(9, 70)),\#(record(11, 50))]}"#.utf8)
            .write(to: folder.appending(path: ReadyLog.file))
        let live = try read(0).live!
        // The watch sent "Ease off", the morning's word, as its app did before the live number had ranges of its own.
        #expect(live.value == 50 && live.at == Int64(ms(0, 11)) && live.day == key(0) && live.band == "Steady")
        #expect(live.activity == "Lowering" && live.vitals == "Neutral" && live.sleep == nil)
        // A record from an older watch app has no time of a check.
        #expect(live.checked == nil)
        let checked = record(11, 50, #","checked":\#(Int(ms(0, 11.5)))"#)
        try Data(#"{"format":"mtor-atp","version":1,"off":false,"records":[\#(checked)]}"#.utf8)
            .write(to: folder.appending(path: ReadyLog.file))
        #expect(try read(0).live?.checked == Int64(ms(0, 11.5)) && read(0).live?.at == live.at)
        // The number this iPhone worked out counts when its readings are newer. The card goes on with the watch's.
        #expect(try read(0).liveNow?.from == .watch && read(0).liveNow?.at == Int64(ms(0, 11.5)))
        let mine = record(11.75, 60, #","shown":63,"read":\#(Int(ms(0, 11.7)))"#)
        try Data(#"{"format":"mtor-atp","version":1,"off":false,"records":[\#(checked)],"mine":\#(mine)}"#.utf8)
            .write(to: folder.appending(path: ReadyLog.file))
        let now = try read(0).liveNow
        #expect(now?.from == .iphone && now?.shown == 63 && now?.read == Int64(ms(0, 11.7)))
        #expect(try read(0).live?.at == live.at && read(-1).liveNow == nil)
        #expect(BodyScreen.kept(in: folder)?.liveNow == nil)
        // A day that is over has none, and the copy kept for after an update holds none.
        #expect(try read(-1).live == nil)
        #expect(BodyScreen.kept(in: folder)?.live == nil && BodyScreen.kept(in: folder)?.week != nil)
    }

    @Test func hourlyTotalsBecomeADaysHoursByTheClock() {
        var read = BodyDays.Readings()
        read.steps = [date(0, 8): 300.4, date(0, 17): 200.4]
        read.energy = [date(0, 0): 70, date(0, 8): 150]
        let day = BodyDays.days(read, in: today..<date(1), calendar: calendar)[0]
        #expect(day.steps == 501 && day.stepsByHour?[8] == 300 && day.stepsByHour?[17] == 200)
        #expect(day.burn == 220 && day.burnByHour?[0] == 70 && day.burnByHour?.count == 24)
    }
}
