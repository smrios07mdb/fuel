import Foundation
import Testing

@testable import FuelCore

// The numbers of the heart, and the three looks it took the place of, which the watch's setting still names. All data
// is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let yesterday = "2029-12-31"

private func body(
    _ load: Double?, from: Double? = 11.5, to: Double? = 14.5, top: Double? = 21, loadDay: String = today,
    readyDay: String = today
) -> PackBody {
    var body = PackBody(day: today)
    body.load = load.map { .init(day: loadDay, value: $0) }
    body.loadTop = top
    body.ready = .init(day: readyDay, value: 72, band: "Go", from: from, to: to)
    return body
}

private func drawing(_ body: PackBody?) -> LoadDrawing { LoadDrawing(BodyFace(body, at: noon, timeZone: utc)) }

private func near(_ a: Double?, _ b: Double) -> Bool { a.map { abs($0 - b) < 0.001 } ?? false }

private func near(_ span: LoadDrawing.Span?, _ top: Double, _ bottom: Double) -> Bool {
    near(span?.top, top) && near(span?.bottom, bottom)
}

/// A Load of 0 stands at 53 and one of 21 at 11, so each point of Load is 2.
@Suite struct LoadDrawingTests {
    /// Load, where the pink starts, and where the red does. The aim is 11.5 to 14.5.
    @Test(arguments: [
        (4.2, 44.6, nil),
        (12.6, 27.8, nil),
        (15.4, 22.2, 22.2),
        (17.3, 18.4, 18.4),
        (21.0, 11.0, 11.0),
    ] as [(Double, Double, Double?)])
    func eachLoadThroughADay(load: Double, level: Double, red: Double?) {
        let heart = drawing(body(load))
        #expect(heart.state == .today)
        #expect(heart.number == String(format: "%.1f", load))
        #expect(near(heart.level, level))
        // The red runs from the Load down to the top of the aim, 14.5.
        if let red { #expect(near(heart.over, red, 24)) } else { #expect(heart.over == nil) }
        // The marks run from the high end of the aim to the low end, whatever the Load.
        #expect(near(heart.marks, 24, 30))
    }

    /// The Load and the aim are compared as they show: 14.54 reads 14.5, which is not over an aim that ends there.
    @Test(arguments: [14.5, 14.54, 14.46])
    func aLoadAtTheTopOfTheAimHasNoRed(load: Double) {
        let heart = drawing(body(load))
        #expect(heart.number == "14.5" && heart.over == nil)
        #expect(near(heart.level, 24))
        #expect(near(drawing(body(14.56)).over, 23.8, 24))
    }

    /// A Rest day: one mark round the foot, and red from 10.5 up.
    @Test(arguments: [nil, 0.0] as [Double?])
    func anAimFromNothingStartsAtTheFoot(from: Double?) {
        let low = drawing(body(2.4, from: from, to: 10.5))
        #expect(near(low.marks, 32, 53) && low.over == nil)
        #expect(near(drawing(body(12.2, from: from, to: 10.5)).over, 28.6, 32))
    }

    @Test func withNoAimThereAreNoMarksAndNoRed() {
        for body in [body(17.3, from: nil, to: nil), body(17.3, readyDay: yesterday)] {
            let heart = drawing(body)
            #expect(heart.state == .today && heart.marks == nil && heart.over == nil)
            #expect(near(heart.level, 18.4))
        }
    }

    @Test func nothingDoneHasNoPink() {
        #expect(drawing(body(0)).level == nil)
        #expect(drawing(body(0.04)).level == nil)
        #expect(near(drawing(body(30)).level, 11))
    }

    @Test func anOldScoreHasNoMarksAndNoRed() {
        let heart = drawing(body(17.3, loadDay: yesterday))
        #expect(heart.state == .old && heart.number == "17.3")
        #expect(near(heart.level, 18.4))
        #expect(heart.marks == nil && heart.over == nil)
    }

    @Test func noScoreIsTwoDashesOnTheUnlitHeart() {
        for heart in [drawing(body(nil)), drawing(nil)] {
            #expect(heart.state == .noScore && heart.number == "--")
            #expect(heart.level == nil && heart.marks == nil && heart.over == nil)
        }
    }

    @Test func anIPhoneWidgetDrawsFromItsOwnFace() {
        var kept = WidgetRecord.Body(day: today, loadTop: 21)
        (kept.ready, kept.load, kept.band, kept.from, kept.to) = (72, 14.54, "Go", 11.5, 14.5)
        let record = WidgetRecord(scores: true, body: kept)
        let heart = LoadDrawing(WidgetFace(record, at: noon, timeZone: utc))
        #expect(heart == drawing(body(14.54)) && heart.over == nil)
        kept.load = 17.3
        let over = LoadDrawing(WidgetFace(WidgetRecord(scores: true, body: kept), at: noon, timeZone: utc))
        #expect(over == drawing(body(17.3)) && over.over != nil)
        // An old score is shown as none there.
        let later = LoadDrawing(WidgetFace(record, at: noon + 86_400, timeZone: utc))
        #expect(later == drawing(nil))
    }

    /// A phone app from before Load ran to 21 sends no top, and its Load and aim run to 10.
    @Test func aPackOnTheOldScaleDrawsTheSame() {
        let old = drawing(body(6, from: 5.5, to: 7, top: nil))
        let new = drawing(body(12.6, from: 11.55, to: 14.7))
        #expect(old.number == "6.0")
        #expect(near(old.level, new.level ?? 0))
        #expect(old.over == nil)
    }

    @Test func anAimOffTheScaleOrBackwardsIsHeldInside() {
        #expect(BodyFace(body(9, from: 25, to: 30), at: noon, timeZone: utc).loadAim == 1...1)
        #expect(BodyFace(body(9, from: 14, to: 7), at: noon, timeZone: utc).loadAim == (14.0 / 21)...(14.0 / 21))
        #expect(BodyFace(body(9, top: 0), at: noon, timeZone: utc).loadAim == nil)
    }
}

private func day(_ name: String, _ hour: Int = 12, _ minute: Int = 0, _ zone: TimeZone = utc) -> Date {
    let calendar = HealthDays.calendar(zone)
    let start = HealthDays.start(of: name, calendar: calendar)!
    return calendar.date(bySettingHour: hour, minute: minute, second: 0, of: start)!
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

@Suite struct LoadLookTests {
    /// The dates and their looks are in a file the page's tests read too, so the two rules cannot drift apart. It has
    /// the first days, both clock changes, a new year, a leap day and a clock set back before the first day.
    @Test func theDayPicksTheLook() throws {
        let url = try #require(Bundle.module.url(forResource: "load-days", withExtension: "json", subdirectory: "Fixtures"))
        let days = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: url))
        #expect(days.count >= 10)
        for (name, look) in days {
            #expect(LoadLook.daily(day(name), timeZone: utc).rawValue == look, "\(name)")
        }
    }

    /// Also over both clock changes, where a day is not 24 hours.
    @Test func theLookChangesAtTheWatchsMidnightOnly() {
        let zone = TimeZone(identifier: "America/New_York")!
        for name in ["2026-12-24", "2026-03-08", "2026-11-01"] {
            let first = LoadLook.daily(day(name, 0, 0, zone), timeZone: zone)
            #expect(LoadLook.daily(day(name, 23, 59, zone), timeZone: zone) == first)
            let next = LoadLook.daily(day(name, 23, 59, zone) + 60, timeZone: zone)
            #expect(next != first)
            let order = LoadLook.allCases
            #expect(order.firstIndex(of: next) == (order.firstIndex(of: first)! + 1) % 3)
        }
    }

    @Test func changeEveryDayIsTheStartAndTheChoiceIsKept() throws {
        #expect(LoadChoice.allCases.map(\.name) == ["Change every day", "The muscle", "The pulse", "The bundle"])
        #expect(LoadChoice.kept(in: nil) == .daily)
        try withFolder { folder in
            #expect(LoadChoice.kept(in: folder) == .daily)
            for choice in LoadChoice.allCases {
                try choice.keep(in: folder)
                #expect(LoadChoice.kept(in: folder) == choice)
            }
            try Data("something else".utf8).write(to: folder.appending(path: LoadChoice.file))
            #expect(LoadChoice.kept(in: folder) == .daily)
        }
    }

    @Test func aPickedLookStaysWhateverTheDay() {
        for name in ["2026-01-01", "2026-01-02", "2026-01-03"] {
            #expect(LoadChoice.muscle.look(on: day(name), timeZone: utc) == .muscle)
            #expect(LoadChoice.pulse.look(on: day(name), timeZone: utc) == .pulse)
            #expect(LoadChoice.bundle.look(on: day(name), timeZone: utc) == .bundle)
            #expect(LoadChoice.daily.look(on: day(name), timeZone: utc) == LoadLook.daily(day(name), timeZone: utc))
        }
    }

    @Test func theTimelineHasAnEntryAtEachMidnight() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(body(12.6), to: Data(contentsOf: url))), now: noon)

            let entries = LoadFace.timeline(folder: folder, now: noon, timeZone: utc)
            #expect(entries.map(\.date) == [noon] + (1...7).map { day("2030-01-01", 0) + Double($0) * 24 * 3600 })
            #expect(entries.map(\.look) == entries.map { LoadLook.daily($0.date, timeZone: utc) })
            #expect(Set(entries.prefix(3).map(\.look)).count == 3)
            // With the phone away, the score is old from the first midnight on and keeps its number.
            #expect(entries.map(\.face.load.old) == [false] + Array(repeating: true, count: 7))
            #expect(entries.allSatisfy { $0.face.load.text == "12.6" })

            try LoadChoice.bundle.keep(in: folder)
            #expect(LoadFace.timeline(folder: folder, now: noon, timeZone: utc).allSatisfy { $0.look == .bundle })
        }
        #expect(LoadFace.timeline(folder: nil, now: noon, timeZone: utc).allSatisfy { $0.face.load == .unknown })
    }
}
