import Foundation
import Testing

@testable import FuelCore

// The list of readings on the watch's first screen (`docs/design/dec31-watch-readings`). Every number is made up.
private let zone = TimeZone(identifier: "America/New_York")!
private let calendar = HealthDays.calendar(zone)
private let today = "2030-06-20"

private func time(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
    calendar.date(from: DateComponents(year: 2030, month: 6, day: day, hour: hour, minute: minute))!
}

private func number(
    _ id: String, _ value: Double?, diff: Double? = nil, usual: Double? = 1, tone: String? = nil
) -> BodyScreen.Number {
    BodyScreen.Number(id: id, value: value, usual: usual, diff: diff, tone: tone)
}

private let ten: [BodyScreen.Number] = [
    number("hrv", 62, diff: 4, tone: "good"), number("resting", 51, diff: -2, tone: "good"),
    number("breathing", 14.6, diff: 0.8, tone: "look"), number("steps", 6240, diff: 410, tone: "good"),
    number("onTime", 86, diff: -5, tone: "look"), number("burn", 1480, diff: -60),
    number("wrist", 35.8, diff: 0.1), number("vo2max", 46.2, diff: 0.4, tone: "good"), number("weight", nil),
    number("asleep", 25_920, diff: -1440, tone: "look"),
]
private let order = [
    "hrv", "resting", "breathing", "onTime", "steps", "burn", "asleep", "weight", "wrist", "vo2max",
]

private func pack(
    _ numbers: [BodyScreen.Number]? = ten, chosen: [String]? = order, day: String = today, counted: Date? = time(20, 14, 10),
    off: Bool? = nil, unit: String = "lb"
) throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    var body = PackBody(day: day)
    (body.numbers, body.counted, body.off) = (numbers, counted.map { $0.timeIntervalSince1970 * 1000 }, off)
    (pack.body, pack.chosen, pack.unit) = (body, chosen, unit)
    return pack
}

private func read(_ pack: Pack, weight: Pack.Weight? = nil, at date: Date = time(20, 14, 30)) throws -> ReadingList {
    try #require(
        ReadingList(pack, weight: weight, at: date, timeZone: zone, locale: Locale(identifier: "en_US")))
}

private func row(_ list: ReadingList, _ id: String) throws -> ReadingList.Row {
    try #require(list.rows.first { $0.id == id })
}

/// The row as it reads across: number, unit, arrow and chip, third line.
private func reads(_ row: ReadingList.Row) -> String {
    let chip = row.chip.map { ($0.up.map { $0 ? "▲" : "▼" } ?? "") + $0.text }
    return [row.number, row.unit, chip, row.under].compactMap { $0 }.joined(separator: " | ")
}

/// The system sets a narrow space before "PM".
private func plain(_ text: String) -> String { text.replacingOccurrences(of: "\u{202F}", with: " ") }

@Suite struct ReadingListTests {
    @Test func theRowsReadAsOnTheIPhoneInHisOrder() throws {
        let list = try read(pack())
        #expect(list.title == "Against usual" && list.note == nil)
        #expect(list.rows.map(\.id) == order)
        #expect(list.rows.map(\.name).prefix(3) == ["Heart rate variability", "Resting heart rate", "Breathing rate"])
        #expect(list.rows.map(reads) == [
            "62 | ms | ▲4", "51 | bpm | ▼2", "14.6 | a minute | ▲0.8", "86 | % | ▼5", "6,240 | so far | ▲410",
            "1,480 | kcal so far | ▼60", "7:12 | h | ▼24 min", "––", "35.8 | °C | ▲0.1", "46.2 | ml/kg/min | ▲0.4",
        ])
        #expect(try row(list, "hrv").chip?.tone == .good)
        #expect(try row(list, "onTime").chip?.tone == .look)
        #expect(try row(list, "burn").chip?.tone == .neither)
        #expect(list.rows.allSatisfy { !$0.old })
    }

    @Test func aDifferenceOfNothingAndOfAnHourAndMore() throws {
        let list = try read(pack([number("hrv", 60, diff: 0), number("asleep", 30_000, diff: 3900)]))
        #expect(try reads(row(list, "hrv")) == "60 | ms | Same")
        #expect(try row(list, "hrv").spoken == "Heart rate variability, 60 milliseconds, Same as usual")
        #expect(try reads(row(list, "asleep")) == "8:20 | h | ▲1:05 h")
        #expect(
            try row(list, "asleep").spoken == "Hours of sleep, 8 hours 20 minutes, 1 hour 5 minutes above usual")
    }

    @Test func tooFewDaysForAUsualSaysSo() throws {
        let list = try read(pack([number("hrv", 62, usual: nil)]))
        #expect(try reads(row(list, "hrv")) == "62 | ms | No usual yet")
        #expect(try row(list, "hrv").spoken == "Heart rate variability, 62 milliseconds, No usual yet")
        // A number that is not there has two dashes: no unit, no chip and never a zero.
        #expect(try reads(row(list, "resting")) == "––")
        #expect(try row(list, "resting").spoken == "Resting heart rate, no number")
    }

    @Test func theThirdLineSaysADayOrANote() throws {
        var vo2max = number("vo2max", 46.2, diff: 0.4, tone: "good")
        vo2max.measured = "2030-06-12"
        var resting = number("resting", 54, diff: 1, tone: "look")
        resting.daily = true
        let list = try read(pack([vo2max, resting]))
        #expect(try reads(row(list, "vo2max")) == "46.2 | ml/kg/min | ▲0.4 | on Jun 12")
        #expect(
            try row(list, "resting").spoken == "Resting heart rate, 54 beats a minute, 1 above usual, Apple’s value for the day")
    }

    @Test func stepsAndBurnSayTheTimeOnceOverAnHourOld() throws {
        let fresh = try read(pack(), at: time(20, 15, 10))
        #expect(try reads(row(fresh, "steps")) == "6,240 | so far | ▲410")
        let late = try read(pack(), at: time(20, 15, 11))
        #expect(try plain(reads(row(late, "steps"))) == "6,240 | ▲410 | by 2:10 PM")
        #expect(try plain(reads(row(late, "burn"))) == "1,480 | kcal | ▼60 | by 2:10 PM")
        #expect(try plain(row(late, "steps").spoken) == "Steps, 6,240, 410 above usual, by 2:10 PM")
        // The others are taken once a day.
        #expect(try reads(row(late, "hrv")) == "62 | ms | ▲4")
        // With no time sent, nothing is said to be so far.
        let untimed = try read(pack(counted: nil))
        #expect(try reads(row(untimed, "burn")) == "1,480 | kcal | ▼60")
    }

    @Test func theHourRunsFromTheCountNotFromWhenItWasSent() throws {
        var sent = try pack(counted: time(20, 9, 0))
        sent.at = Int64(time(20, 12, 0).timeIntervalSince1970 * 1000)
        let list = try read(sent, at: time(20, 12, 5))
        #expect(try plain(reads(row(list, "steps"))) == "6,240 | ▲410 | by 9:00 AM")
        #expect(try plain(reads(row(list, "burn"))) == "1,480 | kcal | ▼60 | by 9:00 AM")
    }

    @Test func numbersFromAnEarlierDayAreOldWithNoColourAndSayTheirDay() throws {
        let yesterday = try read(pack(day: "2030-06-19", counted: time(19, 21, 40)), at: time(20, 0, 5))
        #expect(yesterday.title == "Yesterday, against usual")
        #expect(yesterday.rows.allSatisfy { $0.old && $0.chip?.tone ?? .neither == .neither })
        #expect(try plain(reads(row(yesterday, "steps"))) == "6,240 | ▲410 | by 9:40 PM")
        // 2030-06-17 was a Monday. A weekday names a day only within the week.
        #expect(try read(pack(day: "2030-06-17")).title == "Monday, against usual")
        #expect(try read(pack(day: "2030-06-12")).title == "Jun 12, against usual")
    }

    @Test func aWeightLoggedOnTheWatchShowsBeforeTheIPhoneHasIt() throws {
        let logged = Pack.Weight(day: today, kg: 82.3)
        let list = try read(pack(), weight: logged)
        #expect(try reads(row(list, "weight")) == "181.4 | lb")
        #expect(try row(list, "weight").spoken == "Weight, 181.4 pounds")
        // Once the list has that weight, its distance from usual is there too.
        var weight = number("weight", 82.3, diff: -0.6)
        weight.usual = 82.6
        let synced = try read(pack([weight]), weight: logged)
        #expect(try reads(row(synced, "weight")) == "181.4 | lb | ▼0.6")
        // Changed again here: the chip was the other weight's.
        let again = try read(pack([weight]), weight: Pack.Weight(day: today, kg: 82.8))
        #expect(try reads(row(again, "weight")) == "182.5 | lb")
        // Taken back here: the one in the list is not his any more.
        let taken = try read(pack([weight]), weight: Pack.Weight(day: "2030-06-18", kg: 82))
        #expect(try reads(row(taken, "weight")) == "––")
    }

    @Test func aWeightOfTodayInYesterdaysListIsAtFullStrength() throws {
        var weight = number("weight", 82, diff: -0.6)
        weight.usual = 82.3
        let old = try pack([number("hrv", 62, diff: 4, tone: "good"), weight], day: "2030-06-19", unit: "kg")
        let list = try read(old, weight: Pack.Weight(day: today, kg: 81.7))
        #expect(list.title == "Yesterday, against usual")
        #expect(try reads(row(list, "weight")) == "81.7 | kg | today")
        #expect(try !row(list, "weight").old && row(list, "hrv").old)
        #expect(try row(list, "weight").spoken == "Weight, 81.7 kilograms, today")
        // With none logged today, yesterday's stays, old and with no colour.
        let yesterdays = try read(old, weight: Pack.Weight(day: "2030-06-19", kg: 82))
        #expect(try reads(row(yesterdays, "weight")) == "82.0 | kg | ▼0.6")
        #expect(try row(yesterdays, "weight").old)
    }

    @Test func aWeightOfTheListsOwnDayStaysOnceThatDayIsOver() throws {
        var weight = number("weight", 82, diff: -0.6)
        weight.usual = 82.3
        let logged = Pack.Weight(day: "2030-06-19", kg: 82.3)
        // Logged here after the last sync, with the list's weight still the one it replaced, or still missing.
        for listed in [weight, number("weight", nil)] {
            let list = try read(pack([listed], day: "2030-06-19", unit: "kg"), weight: logged)
            #expect(list.title == "Yesterday, against usual")
            #expect(try reads(row(list, "weight")) == "82.3 | kg")
            #expect(try row(list, "weight").old)
            #expect(try row(list, "weight").spoken == "Weight, 82.3 kilograms")
        }
    }

    @Test func noneTickedSaysWhereToChoose() throws {
        let list = try read(pack(chosen: []))
        #expect(list.rows.isEmpty && list.title == nil)
        #expect(list.note == "No readings are chosen. Choose some on your iPhone: Today, then Edit.")
    }

    @Test func anOlderIPhoneAppAndNoAppleHealthHaveNoList() throws {
        // No list from the phone: the screen keeps its two tiles.
        #expect(try ReadingList(pack(chosen: nil), weight: nil, at: time(20, 14)) == nil)
        let off = try read(pack(nil, off: true))
        #expect(off.rows.isEmpty && off.title == nil && off.note == nil)
        // A reading this watch app does not know is passed over.
        #expect(try read(pack(chosen: ["glucose", "hrv"])).rows.map(\.id) == ["hrv"])
    }
}
