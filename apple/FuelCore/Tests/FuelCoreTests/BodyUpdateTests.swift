import Foundation
import Testing

@testable import FuelCore

// An update of the app that has the readings read again. Every number here is made up.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let today = "2030-06-20"

private func at(_ day: String, _ hour: Double = 0) -> Date {
    HealthDays.start(of: day, calendar: calendar)!.addingTimeInterval(hour * 3600)
}
private func day(_ count: Int) -> String { HealthDays.key(BodyDays.add(count, to: at(today), calendar), calendar) }
private let noon = at(today, 12)

/// A year of nights and steps. After the update Health gives 100 steps more, to tell the new records from the old.
private actor Health: BodyStore.Source {
    var more = 0.0
    var asked: [Range<Date>] = []
    var lockedAfter = Int.max
    var refused = false
    let first = at(day(-365))

    func updated() { more = 100 }
    func refuse(_ on: Bool) { refused = on }
    func lock(after count: Int) { lockedAfter = count }
    func forget() -> [Range<Date>] {
        defer { asked = [] }
        return asked
    }

    func first(_ kind: BodyStore.Kind) -> Date? { !refused && [.sleep, .hrv, .steps].contains(kind) ? first : nil }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }

    func readings(days: [Range<Date>], nights: Range<Date>) throws -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        if asked.count >= lockedAfter { throw CocoaError(.fileReadNoPermission) }
        asked.append(days)
        var read = BodyDays.Readings()
        for count in -365...0 {
            let (wake, move) = (at(day(count), 7), Double(-count % 3))
            let bed = wake.addingTimeInterval(-8 * 3600)
            if days.contains(at(day(count))) { read.steps[at(day(count), 10)] = 5000 + more }
            guard bed < nights.upperBound, wake > nights.lowerBound else { continue }
            read.sleep.append(.init(start: bed, end: wake, stage: .core, source: "com.apple.health.WATCH"))
            for i in 0..<40 {
                let start = bed.addingTimeInterval(Double(i) * 600 + 60)
                read.hrv.append(
                    .init(start: start, end: start.addingTimeInterval(60), value: 50 + move * 4, source: "com.apple.health.WATCH"))
            }
        }
        return read
    }
}

private actor Count {
    var value = 0
    func add() { value += 1 }
}

@Suite struct BodyUpdateTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "update-\(UUID().uuidString)")
    private var body: URL { folder.appending(path: "Body") }
    private var store: BodyStore { BodyStore(folder: folder) }

    /// The records as version `version` of the rules left them: the whole year, read up to `read`.
    private func before(_ version: Int, read: Date = at(today, 9)) async throws -> Health {
        let health = Health()
        try await store.update(from: health, now: read, calendar: calendar)
        // The day's scores were on screen, on the widgets and on the watch.
        _ = try screen(HealthDays.key(read, calendar), now: read)
        try PackBody.make(folder: folder, now: read, calendar: calendar).keep(in: folder)
        let file = body.appending(path: "read.json")
        var state = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        state["version"] = version
        try JSONSerialization.data(withJSONObject: state).write(to: file)
        await health.updated()
        _ = await health.forget()
        return health
    }

    private func screen(_ k: String = today, now: Date = noon) throws -> BodyScreen.Reply {
        try BodyScreen.reply(folder: folder, day: k, now: now, calendar: calendar)
    }
    private func steps() throws -> [Double?] { try store.days(from: day(-365), through: today).map(\.steps) }
    private func update(
        _ health: Health, _ now: Date = noon, recent: @Sendable () async -> Void = {},
        found: @Sendable () async -> Void = {}
    ) async throws {
        try await store.update(from: health, now: now, calendar: calendar, recent: recent, found: found)
    }
    private func clean() { try? FileManager.default.removeItem(at: folder) }

    @Test func theOldRecordsStayUntilTheMonthsTodayNeedsAreInAndOlderOnesUntilTheirTurn() async throws {
        defer { clean() }
        let health = try await before(5), store = store
        #expect(try store.progress(calendar: calendar) == .init(at: at(today, 9).timeIntervalSince1970 * 1000, updating: true))
        let old = try screen()
        #expect(old.ready != nil && old.updating == true && old.of == nil)
        #expect(old.at == at(today, 9).timeIntervalSince1970 * 1000)

        try await update(health) {
            // 91 days before June 20 is in March: from there on the records are new, and before it still the old ones.
            #expect(await health.forget().map(\.lowerBound) == ["2030-03-01", "2030-04-01", "2030-05-01", "2030-06-01"].map { at($0) })
            let days = try! store.days(from: day(-365), through: today)
            #expect(days.count == 366)
            #expect(days.allSatisfy { $0.steps == ($0.k < "2030-03-01" ? 5000 : 5100) })
            #expect(try! store.progress(calendar: calendar)?.updating == nil)
            #expect(try! store.progress(calendar: calendar)?.reached == "2030-03-01")
        }
        #expect(try steps() == Array(repeating: 5100, count: 366))
        let new = try screen()
        #expect(new.ready == old.ready && new.updating == nil && new.at == nil)
        #expect(!FileManager.default.fileExists(atPath: body.appending(path: "Next").path))
        // The next read is an ordinary one.
        _ = await health.forget()
        try await update(health)
        #expect(await health.forget().map(\.lowerBound) == [at("2030-06-18")])
    }

    @Test(arguments: [4, 5, 6]) func aPhoneLockedInTheMiddleKeepsTheOldRecordsAndGoesOnThere(_ version: Int) async throws {
        defer { clean() }
        let health = try await before(version)
        func files() throws -> [String: Data] {
            let names = try FileManager.default.contentsOfDirectory(atPath: body.path).filter { $0 != "Next" }
            return try Dictionary(uniqueKeysWithValues: names.map { ($0, try Data(contentsOf: body.appending(path: $0))) })
        }
        let (kept, shown) = (try files(), try screen())
        #expect(shown.ready != nil && shown.updating == true)
        await health.lock(after: 2)
        await #expect(throws: CocoaError.self) { try await update(health) }
        #expect(try files() == kept)
        #expect(try screen() == shown)

        // Opened again: the two months that were in are not read again, but for the last week of them.
        _ = await health.forget()
        await health.lock(after: .max)
        try await update(health, at(today, 13)) {
            #expect(await health.forget().map(\.lowerBound) == ["2030-04-24", "2030-05-01", "2030-06-01"].map { at($0) })
        }
        #expect(try steps() == Array(repeating: 5100, count: 366))
        #expect(try screen().updating == nil)
    }

    @Test func olderMonthsCutOffHalfwayKeepTheOldOnesAndGoOn() async throws {
        defer { clean() }
        let health = try await before(5)
        await health.lock(after: 6)
        await #expect(throws: CocoaError.self) { try await update(health) }
        // January and February are new, and nothing is missing.
        #expect(try store.days(from: day(-365), through: today).allSatisfy { $0.steps == ($0.k < "2030-01-01" ? 5000 : 5100) })
        #expect(try steps().count == 366)
        #expect(try screen().updating == nil)
        _ = await health.forget()
        await health.lock(after: .max)
        try await update(health)
        #expect(await health.forget().prefix(2).map(\.lowerBound) == ["2030-06-18", "2029-12-01"].map { at($0) })
        #expect(try steps() == Array(repeating: 5100, count: 366))
    }

    /// The app can stop after the new months are written and before its state is.
    @Test func aSwapThatWasCutOffIsDoneAgain() async throws {
        defer { clean() }
        let health = try await before(5)
        await health.lock(after: 3)
        await #expect(throws: CocoaError.self) { try await update(health) }
        let next = body.appending(path: "Next")
        try Data(contentsOf: next.appending(path: "2030-04.json")).write(to: body.appending(path: "2030-04.json"))
        #expect(try screen().ready != nil)
        #expect(try steps().count == 366)
        await health.lock(after: .max)
        try await update(health)
        #expect(try steps() == Array(repeating: 5100, count: 366))
    }

    @Test func recordsThatDoNotDecodeOrGiveWrongScoresLeaveTheLastScoresWithTheirTime() async throws {
        for broken in [true, false] {
            defer { clean() }
            let health = try await before(broken ? 5 : 4)
            if broken { try Data(#"[{"day":1}]"#.utf8).write(to: body.appending(path: "2030-05.json")) }
            #expect(throws: BodyStore.Outdated.self) { try steps() }
            let last = try screen()
            #expect(last.ok && last.readings && last.ready != nil && last.updating == true)
            #expect(last.at == at(today, 9).timeIntervalSince1970 * 1000)
            // The next morning they are those of the day before, and an earlier day has none.
            let later = try screen(day(1), now: at(day(1), 8))
            #expect(later.k == day(1) && later.of == today && later.ready == last.ready && later.tonight == nil)
            let past = try screen(day(-3))
            #expect(past.ok && !past.readings && past.updating == true)

            try await update(health)
            #expect(try steps() == Array(repeating: 5100, count: 366))
            #expect(try screen().ready == last.ready)
        }
    }

    @Test func anOldStateThatDoesNotDecodeLosesNothingEither() async throws {
        defer { clean() }
        let health = try await before(5)
        try Data("not json".utf8).write(to: body.appending(path: "read.json"))
        #expect(try screen().ready != nil)
        #expect(try store.progress(calendar: calendar) == .init(updating: true))
        try await update(health)
        #expect(try steps() == Array(repeating: 5100, count: 366))
    }

    /// Access was taken away, or Health is still empty after a restore. No read is under way.
    @Test(arguments: [4, 5]) func aHealthThatGivesNothingIsNotAnUpdateUnderWay(_ version: Int) async throws {
        defer { clean() }
        let health = try await before(version)
        let shown = try screen()
        #expect(shown.updating == true && shown.nothing == nil)
        await health.refuse(true)
        for _ in 0..<2 { try await update(health) }
        let read = at(today, 9).timeIntervalSince1970 * 1000
        #expect(try store.progress(calendar: calendar) == .init(at: read, updating: true, nothing: true))
        let reply = try screen()
        #expect(reply.nothing == true && reply.ready == shown.ready && reply.at == read)

        // Allowed again: the read is under way as soon as one month is in, and then ends as any other.
        await health.refuse(false)
        await health.lock(after: 1)
        await #expect(throws: CocoaError.self) { try await update(health) }
        #expect(try store.progress(calendar: calendar) == .init(at: read, updating: true))
        await health.lock(after: .max)
        try await update(health)
        #expect(try steps() == Array(repeating: 5100, count: 366))
        #expect(try screen().updating == nil && screen().nothing == nil)
    }

    /// After nothing was found, the page's line changes only when it asks again, so it is told at once.
    @Test func aReadThatFindsSomethingAgainIsToldBeforeTheMonthsAreIn() async throws {
        defer { clean() }
        let health = try await before(5)
        await health.refuse(true)
        let told = Count()
        try await update(health, found: { await told.add() })
        #expect(await told.value == 0)
        #expect(try screen().nothing == true)

        await health.refuse(false)
        try await update(health) {
            #expect(await told.value == 1)
        } found: {
            await told.add()
            // No month is in yet, and a page that asks now gets the line for a read under way.
            #expect(await health.asked.isEmpty)
            let shown = try! screen()
            #expect(shown.updating == true && shown.nothing == nil)
        }
        #expect(await told.value == 1)
        // An ordinary read has `recent` alone.
        try await update(health, found: { await told.add() })
        #expect(await told.value == 1)
    }

    private func reading(_ id: String, _ k: String = today, now: Date = noon) throws -> BodyReading.Reply {
        try BodyReading.reply(folder: folder, id: id, day: k, now: now, calendar: calendar)
    }
    private func tile(_ id: String, _ k: String = today, now: Date = noon) throws -> BodyScreen.Number? {
        try screen(k, now: now).numbers.first { $0.id == id }
    }

    @Test func thePageBehindATileFollowsTheTileThroughAnUpdate() async throws {
        defer { clean() }
        let health = try await before(5)
        for id in BodyReading.ids {
            let reply = try reading(id)
            try #expect(reply.ok && reply.updating == true && reply.of == nil && reply.now == tile(id), "\(id)")
            #expect(reply.at == at(today, 9).timeIntervalSince1970 * 1000)
        }
        #expect(try reading("hrv").month?.marks.last?.k == today)

        try await update(health)
        let after = try reading("hrv")
        try #expect(after.updating == nil && after.at == nil && after.now == tile("hrv"))
    }

    @Test func thePageShowsTheDayTheShownTilesAreFrom() async throws {
        defer { clean() }
        // The old records end before last night, so the tiles are yesterday's.
        _ = try await before(5, read: at(day(-1), 9))
        let reply = try reading("hrv")
        #expect(try screen().of == day(-1))
        #expect(reply.k == today && reply.of == day(-1) && reply.updating == true)
        try #expect(reply.now?.value != nil && reply.now == tile("hrv"))
        #expect(reply.week?.marks.last?.k == day(-1))
    }

    @Test func recordsThatCannotBeUsedLeaveTheShownTileAndSayAnUpdateIsUnderWay() async throws {
        defer { clean() }
        _ = try await before(4)
        for id in BodyReading.ids {
            let reply = try reading(id)
            try #expect(reply.ok && reply.updating == true && reply.now == tile(id), "\(id)")
            #expect(reply.week == nil && reply.month == nil && reply.half == nil && reply.low == nil)
        }
        #expect(try reading("hrv").now?.value != nil)
        let later = try reading("hrv", day(1), now: at(day(1), 8))
        try #expect(later.k == day(1) && later.of == today && later.now == tile("hrv", day(1), now: at(day(1), 8)))
        // An earlier day has no tiles to show.
        let past = try reading("hrv", day(-3))
        #expect(past.ok && past.updating == true && past.now == nil && past.week == nil)
    }

    /// Health started the app while the phone was locked, so it holds no last scores.
    @Test func anAppThatCouldNotReadItsLastWatchScoresReadsThemAgain() async throws {
        defer { clean() }
        _ = try await before(4)
        let kept = try #require(PackBody.kept(in: folder))
        #expect(kept.ready != nil)
        #expect(try PackBody.next(after: nil, folder: folder, now: noon, calendar: calendar) == kept)
    }

    /// A morning: the last read was the evening before, and mTOR is opened.
    @Test func untilLastNightIsReadTheLastScoresStandInWithTheirDay() async throws {
        defer { clean() }
        let evening = at(day(-1), 22), morning = at(today, 7.9), health = Health()
        try await store.update(from: health, now: evening, calendar: calendar)
        let last = try screen(day(-1), now: evening)
        #expect(last.ready != nil)

        let empty = try screen(now: morning)
        // This is what the page drew as a day with no information.
        #expect(!empty.readings && empty.ready == nil && empty.numbers.allSatisfy { $0.value == nil })
        for waits in [BodyScreen.Waits.reading, .failed] {
            let shown = empty.shown(while: waits, folder: folder, now: morning, calendar: calendar)
            #expect(shown.k == today && shown.of == day(-1) && shown.ready == last.ready && shown.sleep == last.sleep)
            #expect(shown.at == evening.timeIntervalSince1970 * 1000)
            #expect(shown.updating == true && shown.waits == waits && shown.tonight == nil)
        }
        // With no read under way it is what it is, and so is any other day.
        #expect(empty.shown(while: nil, folder: folder, now: morning, calendar: calendar) == empty)
        #expect(last.shown(while: .reading, folder: folder, now: morning, calendar: calendar) == last)

        try await store.update(from: health, now: morning, calendar: calendar)
        let new = try screen(now: morning)
        #expect(new.ready != nil && new.shown(while: .reading, folder: folder, now: morning, calendar: calendar) == new)
    }

    /// The very first read has no last scores.
    @Test func withNoLastScoresTodaySaysThatItWaits() async throws {
        defer { clean() }
        let shown = try screen().shown(while: .reading, folder: folder, now: noon, calendar: calendar)
        #expect(shown.waits == .reading && shown.updating == true && !shown.readings && shown.of == nil && shown.at == nil)
    }

    /// Updated overnight: the old records end before last night, which is no night without the watch.
    @Test func beforeLastNightIsReadTodayShowsTheScoresOfTheDayBefore() async throws {
        defer { clean() }
        _ = try await before(5, read: at(day(-1), 21))
        for kept in [true, false] {
            if !kept { try FileManager.default.removeItem(at: body.appending(path: "today.json")) }
            let reply = try screen()
            #expect(reply.k == today && reply.of == day(-1) && reply.ready != nil && reply.updating == true)
            #expect(reply.at == at(day(-1), 21).timeIntervalSince1970 * 1000)
        }
    }

    @Test(arguments: [4, 5]) func theWatchAndTheWidgetsKeepTheirLastScores(_ version: Int) async throws {
        defer { clean() }
        let read = at(day(-1), 21)
        let health = try await before(version, read: read)
        let last = try #require(PackBody.kept(in: folder))
        #expect(last.ready != nil)
        var record = WidgetRecord(scores: true)
        var body = WidgetRecord.Body(day: day(-1), loadTop: 21)
        (body.sleep, body.ready) = (last.sleep?.value, last.ready?.value)
        record.body = body
        func look() throws {
            #expect(try PackBody.next(after: last, folder: folder, now: noon, calendar: calendar) == last)
            #expect(PackBody.kept(in: folder) == last)
            try record.takeBody(folder: folder, now: noon, calendar: calendar)
            #expect(record.body == body)
        }
        try look()
        await health.lock(after: 2)
        await #expect(throws: CocoaError.self) { try await update(health) }
        try look()
        await health.lock(after: .max)
        try await update(health)
        #expect(try PackBody.next(after: last, folder: folder, now: noon, calendar: calendar).ready?.day == today)
        try record.takeBody(folder: folder, now: noon, calendar: calendar)
        #expect(record.body?.day == today && record.body?.ready != nil)
    }

    @Test func aWidgetWithNothingYetGetsTheLastScoresUnderTheirOwnDay() async throws {
        defer { clean() }
        _ = try await before(4, read: at(day(-1), 21))
        var record = WidgetRecord(scores: true)
        try record.takeBody(folder: folder, now: noon, calendar: calendar)
        #expect(record.body?.day == day(-1) && record.body?.ready != nil)
        try FileManager.default.removeItem(at: body.appending(path: "today.json"))
        var none = WidgetRecord(scores: true)
        try none.takeBody(folder: folder, now: noon, calendar: calendar)
        #expect(none.body == nil)
    }
}
