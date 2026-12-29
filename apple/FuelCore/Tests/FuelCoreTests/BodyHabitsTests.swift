import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is today, and the habits are looked for on the 30 days before it.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled().habits
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }
private let days = Array(-30 ... -1)

/// A log and scores to change. Until then every score is 60 and nothing is logged, so no habit is known but sets.
private struct Made {
    var log = HabitLog(proteinTarget: 150)
    var rows = (-30...0).map { day in
        var row = BodyScores.Row(k: key(day))
        (row.ready, row.sleep) = (60, 60)
        return row
    }
    var records = (-30...0).map { BodyDays.Day(k: key($0)) }

    /// The scores of the night after `day` and the morning it ends in.
    mutating func after(_ day: Int, ready: Double? = 60, sleep: Double? = 60) {
        (rows[day + 31].ready, rows[day + 31].sleep) = (ready, sleep)
    }
    mutating func eat(_ day: Int, protein: Double = 100, kcal: Double = 2600, at hour: Double? = nil) {
        log.food[key(day)] = [.init(slot: "Dinner", kcal: kcal, protein: protein, at: hour.map { ms(day, $0) })]
    }
    mutating func walk(_ day: Int, _ steps: Double) { records[day + 30].steps = steps }
    var reply: BodyHabits.Reply {
        BodyHabits.reply(rows, records, (-30...0).map { date($0) }, log, settings, calendar)
    }
}

@Suite struct BodyHabitsTests {
    @Test func theCutOffsAreTheOnesAskedFor() {
        #expect(settings.days == 30 && settings.leastDays == 5 && settings.leastGap == 4)
        #expect(settings.mealAfterHour == 21 && settings.asleepBeforeHour == 23)
        #expect(settings.dayEndsHour == 4 && settings.morningEndsHour == 12)
        #expect(settings.dinnerFromHour == 17)
        #expect(settings.muscleSets == 20 && settings.steps == 8000)
    }

    @Test func aClearHelperShowsItsPointsAndBothDayCounts() {
        var made = Made()
        for day in days {
            let hit = day >= -22
            made.eat(day, protein: hit ? 149.6 : 120)
            made.after(day, ready: hit ? 69 : 60)
        }
        let reply = made.reply
        #expect(reply.helps == [
            .init(id: "protein", name: "Protein target hit", outcome: "ready", points: 9, with: 22, without: 8)
        ])
        #expect(reply.hurts.isEmpty)
    }

    @Test func aPastDayIsHeldAgainstTheProteinTargetItHad() {
        var made = Made()
        // 150 g until day -15, then 100 g. The target of now is higher than both.
        made.log.proteinTarget = 200
        made.log.keptProtein = [key(-30): 150, key(-15): 100]
        for day in days {
            let hit = day % 2 == 0
            made.eat(day, protein: day < -15 ? (hit ? 150 : 149) : (hit ? 100 : 99))
            made.after(day, ready: hit ? 69 : 60)
        }
        #expect(made.reply.helps == [
            .init(id: "protein", name: "Protein target hit", outcome: "ready", points: 9, with: 15, without: 15)
        ])
    }

    @Test func aDayBeforeTheFirstKeptTargetGoesByTheTargetOfNow() {
        let log = HabitLog(proteinTarget: 200, keptProtein: ["2030-06-03": 150, "2030-06-10": 100])
        #expect(log.proteinTarget(on: "2030-06-02") == 200)
        #expect(log.proteinTarget(on: "2030-06-03") == 150)
        #expect(log.proteinTarget(on: "2030-06-09") == 150)
        #expect(log.proteinTarget(on: "2030-06-12") == 100)
        #expect(HabitLog().proteinTarget(on: "2030-06-12") == nil)
    }

    @Test func aClearHurterIsHeldAgainstTheOutcomeItMovesMost() {
        var made = Made()
        for day in days {
            let late = day % 3 == 0
            made.eat(day, at: late ? 21.5 : 19)
            made.after(day, ready: late ? 56 : 60, sleep: late ? 70 : 76)
        }
        let reply = made.reply
        #expect(reply.helps.isEmpty)
        #expect(reply.hurts == [
            .init(id: "lateMeal", name: "Last meal after 9 PM", outcome: "sleep", points: -6, with: 10, without: 20)
        ])
    }

    @Test func withTooFewDaysThereIsNoLineAndItSaysHowManyMore() {
        var made = Made()
        for day in days {
            made.walk(day, day >= -4 ? 9000 : 4000)
            made.after(day, sleep: day >= -4 ? 90 : 60)
        }
        #expect(made.reply.helps.isEmpty && made.reply.hurts.isEmpty && made.reply.compared == 0)
        #expect(made.reply.next == .init(id: "steps", name: "8,000 steps or more", with: 1, without: 0))
        // One more day with it is enough. Exactly 8,000 counts.
        made.walk(-5, 8000)
        made.after(-5, sleep: 90)
        #expect(made.reply.helps.map(\.with) == [5] && made.reply.compared == 1)
    }

    @Test func nothingLoggedNeedsFiveDaysOnEachSide() {
        var made = Made()
        for day in days { made.after(day, ready: nil, sleep: nil) }
        #expect(made.reply.next.map { [$0.with, $0.without] } == [5, 5])
    }

    @Test func aGapUnderFourShowsNoLineAndFourDoes() {
        func gap(_ points: Double) -> BodyHabits.Reply {
            var made = Made()
            for day in days {
                made.walk(day, day >= -10 ? 9000 : 4000)
                // The mean of the 10 days is `points` above, in whole scores.
                made.after(day, ready: day >= -10 ? 60 + points.rounded(.down) + (day >= -9 && points != 4 ? 1 : 0) : 60)
            }
            return made.reply
        }
        #expect(gap(3).helps.isEmpty && gap(3).compared == 1)
        #expect(gap(4).helps.map(\.points) == [4])
    }

    @Test func twoHabitsOnTheSameDaysBothShowAndSaySo() {
        var made = Made()
        for day in days {
            let both = day % 2 == 0
            made.eat(day, protein: both ? 160 : 100)
            made.walk(day, both ? 9000 : 4000)
            made.after(day, ready: both ? 70 : 60)
        }
        #expect(made.reply.helps.map(\.id) == ["protein", "steps"])
        #expect(made.reply.helps.map(\.sameAs) == [nil, "Protein target hit"])
        #expect(made.reply.helps.map(\.opposite) == [nil, nil])
        // One day apart, and they are two habits again.
        made.walk(-1, 9000)
        #expect(made.reply.helps.map(\.sameAs) == [nil, nil])
    }

    @Test func aHabitAndItsOppositeOnTheSameDaysSaySoToo() {
        var made = Made()
        for day in days {
            let hit = day % 2 == 0
            made.eat(day, protein: hit ? 160 : 100, kcal: hit ? 2600 : 2199)
            made.after(day, ready: hit ? 70 : 60)
        }
        #expect(made.reply.helps.map(\.id) == ["protein"])
        #expect(made.reply.hurts.map(\.name) == ["Under 2,200 kcal"])
        #expect(made.reply.hurts.first?.points == -10 && made.reply.hurts.first?.sameAs == "Protein target hit")
        #expect(made.reply.hurts.first?.opposite == true)
    }

    @Test func largerGapsComeFirst() {
        var made = Made()
        for day in days {
            let (hit, walked) = (day % 2 == 0, day % 3 == 0)
            made.eat(day, protein: hit ? 160 : 100)
            made.walk(day, walked ? 9000 : 4000)
            made.after(day, ready: 60 + (hit ? 5 : 0) + (walked ? 12 : 0))
        }
        #expect(made.reply.helps.map(\.id) == ["steps", "protein"])
    }

    @Test func aMealTimeIsOnlyUsedWhenItIsKnown() {
        /// The first five days are late ones, and `change` spoils one of them.
        func late(_ change: (inout Made) -> Void) -> Int? {
            var made = Made()
            for day in days {
                made.eat(day, at: day < -25 ? 22 : 19)
                made.after(day, ready: day < -25 ? 50 : 60)
            }
            change(&made)
            return made.reply.hurts.first?.with
        }
        #expect(late { _ in } == 5)
        // No time, filled in the next day, or breakfast logged at 10 PM: not known, so 4 days are left.
        #expect(late { $0.log.food[key(-30)]![0].at = nil } == nil)
        #expect(late { $0.log.food[key(-30)]![0].at = ms(-29, 9) } == nil)
        #expect(late { $0.log.food[key(-30)]!.append(.init(slot: "Breakfast", kcal: 1, protein: 1, at: ms(-30, 22))) } == nil)
        // Breakfast at 8:30 PM is still before the habit's 9 PM.
        #expect(late { $0.log.food[key(-30)]!.append(.init(slot: "Breakfast", kcal: 1, protein: 1, at: ms(-30, 20.5))) } == 5)
        // A snack after midnight still belongs to the evening.
        #expect(late { $0.log.food[key(-30)]![0].at = ms(-29, 0.5) } == 5)
        #expect(late { $0.log.food[key(-25)]![0].at = ms(-25, 21) } == 6)
    }

    @Test func foodBeforeFourCountsWithTheEveningBefore() {
        func food(_ slot: String, _ day: Int, _ hour: Double) -> HabitLog.Food {
            .init(slot: slot, kcal: 500, protein: 30, at: ms(day, hour))
        }
        /// The last meal of yesterday, with dinner at 7 PM and what `change` does to the log.
        func last(_ change: (inout HabitLog) -> Void = { _ in }) -> Double? {
            var log = HabitLog()
            log.food[key(-1)] = [food("Dinner", -1, 19)]
            change(&log)
            return BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21)
        }
        /// A snack filed under the new day, which is still open.
        func snack(_ hour: Double) -> Double? {
            last { $0.logged[key(0)] = [food("Snacks", 0, hour)] }
        }
        let dinner = 19.0 * 60
        #expect(last() == dinner)
        #expect(last { $0.food[key(-1)]!.append(food("Snacks", -1, 23 + 40.0 / 60)) } == 23 * 60.0 + 40)
        #expect(snack(20.0 / 60) == 24 * 60.0 + 20)
        #expect(snack(3 + 59.0 / 60) == 27 * 60.0 + 59)
        #expect(snack(4) == dinner)
        // The same on the day it is filed under: before 4 it is the evening before's, from 4 it is that day's.
        #expect(last { $0.food[key(-1)]!.append(food("Snacks", -1, 3 + 59.0 / 60)) } == dinner)
        #expect(last { $0.food[key(-1)] = [food("Snacks", -1, 20.0 / 60)] } == nil)
        // A food with no time under the new day cannot be placed, so it says nothing about yesterday.
        #expect(last { $0.logged[key(0)] = [.init(slot: "Snacks", kcal: 1, protein: 1)] } == dinner)
        // Breakfast written down after midnight is a meal written in one go.
        #expect(last { $0.logged[key(0)] = [food("Breakfast", 0, 0.5)] } == nil)
    }

    @Test func aFoodCopiedAfterMidnightWasNotEatenThen() {
        func food(_ slot: String, _ day: Int, _ hour: Double, copied: Bool = false) -> HabitLog.Food {
            .init(slot: slot, kcal: 500, protein: 30, at: ms(day, hour), copied: copied)
        }
        /// The last meal of yesterday, with `eaten` filed under it and `next` under the new day.
        func last(_ eaten: [HabitLog.Food], next: [HabitLog.Food] = []) -> Double? {
            let log = HabitLog(food: [key(-1): eaten], logged: [key(0): next])
            return BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21)
        }
        let dinner = food("Dinner", -1, 19), evening = 19.0 * 60
        // Copy last day at 12:30 AM, into the new day or back into yesterday.
        let meals = ["Breakfast", "Dinner", "Snacks"]
        #expect(last([dinner], next: meals.map { food($0, 0, 0.5, copied: true) }) == evening)
        #expect(last([dinner, food("Snacks", 0, 0.5, copied: true)]) == evening)
        // A snack typed then was eaten then.
        #expect(last([dinner], next: [food("Snacks", 0, 0.5)]) == 24 * 60.0 + 30)
        // A dinner only copied back after midnight has no time, so lunch is not the last meal.
        #expect(last([food("Lunch", -1, 13), food("Dinner", 0, 0.5, copied: true)]) == nil)
        // A copy made in the evening still counts.
        #expect(last([dinner, food("Snacks", -1, 22, copied: true)]) == 22 * 60.0)
    }

    @Test func aDinnerLoggedInTheMorningHasNoTime() {
        /// The last meal of yesterday, with these slots logged at `hour` of the day `filled`.
        func last(_ slots: [String], filled: Int = -1, at hour: Double = 8) -> Double? {
            var log = HabitLog()
            log.food[key(-1)] = slots.map { .init(slot: $0, kcal: 500, protein: 30, at: ms(filled, hour)) }
            return BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21)
        }
        // Copy last day at 8 AM, into today or into yesterday.
        #expect(last(["Breakfast", "Lunch", "Dinner"]) == nil)
        #expect(last(["Breakfast", "Lunch", "Dinner"], filled: 0) == nil)
        // Without a dinner in the copy, 8 AM is still no last meal.
        #expect(last(["Breakfast", "Snacks"]) == nil)
        #expect(last(["Dinner"], at: 11 + 59.0 / 60) == nil)
        #expect(last(["Dinner"], at: 12) == 12 * 60.0)
        // Also when something was eaten later that day.
        var log = HabitLog()
        log.food[key(-1)] = [
            .init(slot: "Dinner", kcal: 700, protein: 40, at: ms(-1, 8)),
            .init(slot: "Snacks", kcal: 200, protein: 5, at: ms(-1, 15)),
        ]
        #expect(BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21) == nil)
        // Copy last day at 12:30 AM: the dinner is in advance, so a snack at 3 PM is not the last meal.
        log.food[key(-1)]![0].at = ms(-1, 0.5)
        #expect(BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21) == nil)
        // A snack from that night is only left to the evening before.
        log.food[key(-1)]![0].slot = "Snacks"
        #expect(BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21) == 15 * 60.0)
    }

    @Test func aDinnerCopiedWellBeforeDinnerTimeHasNoTime() {
        func food(_ slot: String, _ hour: Double, copied: Bool = false) -> HabitLog.Food {
            .init(slot: slot, kcal: 500, protein: 30, at: ms(-1, hour), copied: copied)
        }
        func last(_ eaten: [HabitLog.Food]) -> Double? {
            let log = HabitLog(food: [key(-1): eaten])
            return BodyHabits.lastMeal(log, key(-1), settings, DayZones(calendar), inOneGoFrom: 21)
        }
        // Copy last day at 1 PM, then eat as planned.
        #expect(last(["Breakfast", "Lunch", "Dinner"].map { food($0, 13, copied: true) }) == nil)
        #expect(last([food("Lunch", 12), food("Dinner", 16 + 59.0 / 60, copied: true)]) == nil)
        // Nor is a later snack the last meal: dinner may have come after it.
        #expect(last([food("Dinner", 13, copied: true), food("Snacks", 18)]) == nil)
        // A dinner logged at 7 PM, or copied from 5 PM on, was eaten then.
        #expect(last([food("Dinner", 19)]) == 19 * 60.0)
        #expect(last([food("Dinner", 17, copied: true)]) == 17 * 60.0)
        // One dinner food typed in the evening says when dinner was.
        #expect(last([food("Dinner", 13, copied: true), food("Dinner", 19)]) == 19 * 60.0)
        // Only a copy: a dinner typed at 1 PM was eaten then.
        #expect(last([food("Dinner", 13)]) == 13 * 60.0)
        // A lunch copied at 1 PM says nothing about dinner.
        #expect(last([food("Lunch", 13, copied: true), food("Dinner", 19)]) == 19 * 60.0)
    }

    @Test func lateSnacksAfterMidnightStillHurt() {
        var made = Made()
        for day in days {
            let late = day % 3 == 0
            made.eat(day, at: 19)
            // Filed under the next day, as mTOR does.
            if late { made.log.logged[key(day + 1)] = [.init(slot: "Snacks", kcal: 200, protein: 5, at: ms(day + 1, 20.0 / 60))] }
            made.after(day, ready: late ? 56 : 60, sleep: late ? 70 : 76)
        }
        #expect(made.reply.hurts == [
            .init(id: "lateMeal", name: "Last meal after 9 PM", outcome: "sleep", points: -6, with: 10, without: 20)
        ])
    }

    @Test func asleepBeforeElevenIsTheNightThatFollowsAndIsHeldAgainstReadyOnly() {
        var made = Made()
        for day in days {
            let early = day % 2 == 0
            // In bed at 10 PM each night. Asleep at 10:30 PM, or half past midnight.
            let asleep = early ? ms(day, 22.5) : ms(day + 1, 0.5)
            made.records[day + 31].night = .init(
                bed: ms(day, 22), wake: ms(day + 1, 7), inBed: 9 * 3600, asleep: 6 * 3600,
                sleeping: [.init(start: asleep, end: ms(day + 1, 7))])
            made.after(day, ready: early ? 65 : 60, sleep: early ? 90 : 60)
        }
        #expect(made.reply.helps == [
            .init(id: "bedtime", name: "Asleep before 11 PM", outcome: "ready", points: 5, with: 15, without: 15)
        ])
    }

    @Test func bigDaysForOneMuscleGroupNameItWhenItIsAlwaysTheSame() {
        var made = Made()
        for day in [-30, -25, -20, -15, -10] {
            made.log.sets[key(day)] = ["legs": 20, "arms": 3]
            made.after(day, ready: 49)
        }
        made.log.sets[key(-5)] = ["legs": 19]
        #expect(made.reply.hurts == [
            .init(id: "sets", name: "20 or more sets for legs", outcome: "ready", points: -11, with: 5, without: 25)
        ])
        made.log.sets[key(-10)] = ["back": 21]
        #expect(made.reply.hurts.map(\.name) == ["20 or more sets for one muscle group"])
    }

    @Test func todayIsNotADayOfTheComparison() {
        var made = Made()
        for day in days { made.walk(day, 4000) }
        made.walk(0, 9000)
        #expect(made.reply.next.map { [$0.with, $0.without] } == [5, 0])
    }

    @Test func theLogGivesCompleteDaysTheTargetAndSetsByMuscleGroup() throws {
        let file = #"""
            {"targets":{"p":150,"kcal":2600},
             "targetHistory":{"2030-05-01":{"kcal":2400,"p":130,"c":200,"f":70,"train":{"kcal":2700,"c":275}}},"log":{
              "2030-06-01":{"complete":true,"entries":[{"slot":"Dinner","kcal":700,"p":50,"at":1906500000000},{"slot":"Lunch","kcal":300,"p":20,"copied":true}]},
              "2030-06-02":{"complete":false,"entries":[{"slot":"Lunch","kcal":300,"p":20}]},
              "2030-06-03":{"complete":true,"entries":[]},"2030-06-04":null},
             "training":{"blocks":{"a":{"program":{"exercises":{
                "x":{"name":"X","muscles":["Quads","Back"]},"y":{"name":"Y","muscles":["Hamstrings"]},"z":{"name":"Z"},
                "s":{"name":"S","muscles":["Lateral delts"]},"i":{"name":"I","muscles":["Imaginary"]}}},
              "sets":[{"done":true,"date":"2030-06-01","exercise":"x"},{"done":false,"date":"2030-06-01","exercise":"x"},
                {"done":true,"date":"2030-06-01","exercise":"z"},{"done":true,"date":"2030-06-01","exercise":"s"},
                {"done":true,"date":"2030-06-01","exercise":"i"}],
              "unfit":[{"done":true,"date":"2030-06-01","exercise":"y"}]}}}}
            """#
        let log = try HabitLog(Data(file.utf8), groups: settings.muscleGroups)
        #expect(log.proteinTarget == 150)
        #expect(log.keptProtein == ["2030-05-01": 130])
        #expect(log.food == ["2030-06-01": [
            .init(slot: "Dinner", kcal: 700, protein: 50, at: 1_906_500_000_000), .init(slot: "Lunch", kcal: 300, protein: 20, copied: true),
        ]])
        #expect(log.sets == ["2030-06-01": ["legs": 2, "shoulders": 1, "imaginary": 1]])
        // The day still open says nothing of its own, but what was eaten after midnight is filed there.
        #expect(log.logged.keys.sorted() == ["2030-06-01", "2030-06-02"])
        #expect(throws: (any Error).self) { try HabitLog(Data("not data".utf8), groups: []) }
    }
}
