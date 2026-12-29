import Foundation
import Testing

@testable import FuelCore

/// A made-up iPhone. A body read waits until the test lets it go, and each step is noted.
@MainActor private final class MadeUpPhone: BodyRuns.Phone {
    struct Locked: Error {}

    var isUnlocked = true
    var isConnected = false
    var pageWorks = true
    var lines: [String] = []
    var bodyReads = 0
    /// Lets a waiting body read go on, with an error or without.
    private var waiting: CheckedContinuation<Void, any Error>?
    private(set) var woken: (@MainActor @Sendable (@escaping () -> Void) -> Void)?
    private(set) var queryFailed: (@MainActor @Sendable () -> Void)?
    private(set) var outOfTime: (@MainActor () -> Void)?
    var follows = 0
    var timeLeft = 0
    /// Whether a waiting body read has older days to go, and so calls `recent`.
    var olderLeft = true
    /// A body read with the records as the phone keeps them, in place of the waiting one.
    var records: (@Sendable (@Sendable () async -> Void, @Sendable () async -> Void) async throws -> Void)?

    /// How far the test lets `records` go.
    var step = 0
    func reaches(_ step: Int) async { await until { self.step >= step } }

    func connect() { isConnected = true }

    func follow(
        _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        follows += 1
        (self.woken, queryFailed) = (woken, failed)
    }

    func readPage(since: String) async -> HealthDays.Reply {
        lines.append("page")
        return pageWorks ? .init(ok: true, days: [], workouts: []) : .failed
    }

    func readBody(recent: @escaping @Sendable () async -> Void, found: @escaping @Sendable () async -> Void)
        async throws
    {
        bodyReads += 1
        lines.append("body")
        if let records { return try await records(recent, found) }
        try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { waiting = $0 }
        } onCancel: {
            Task { @MainActor in self.end(CancellationError()) }
        }
        if olderLeft { await recent() }
    }

    func end(_ error: (any Error)? = nil) {
        if let error { waiting?.resume(throwing: error) } else { waiting?.resume() }
        waiting = nil
    }

    func takeTime(outOfTime: @escaping @MainActor () -> Void) -> @MainActor () -> Void {
        timeLeft += 1
        self.outOfTime = outOfTime
        return { self.timeLeft -= 1 }
    }

    func refreshScores() { lines.append("scores") }
    func tellPage() { lines.append("tell") }
    func ended(_ error: (any Error)?) { lines.append(error == nil ? "ended" : "failed") }

    /// Waits until this holds. A test that never gets there fails.
    func until(_ holds: () -> Bool, _ line: SourceLocation = #_sourceLocation) async {
        for _ in 0..<2000 where !holds() { try? await Task.sleep(for: .milliseconds(1)) }
        #expect(holds(), sourceLocation: line)
    }
    var isReading: Bool { waiting != nil }
    /// Gives what must not happen the time to happen.
    func settle() async { try? await Task.sleep(for: .milliseconds(30)) }
}

@MainActor @Suite struct BodyRunsTests {
    private let phone = MadeUpPhone()
    private let runs: BodyRuns

    init() { runs = BodyRuns(phone: phone) }

    @Test func nothingIsFollowedBeforeAReadOfThePageHasWorked() async {
        runs.start()
        #expect(phone.follows == 0)
        phone.pageWorks = false
        #expect(await runs.page(since: "2030-01-01") == .failed)
        #expect(phone.follows == 0 && !phone.isConnected)
        phone.pageWorks = true
        #expect(await runs.page(since: "2030-01-01").ok)
        #expect(phone.follows == 1 && phone.isConnected)
        // Once is enough.
        _ = await runs.page(since: "2030-01-01")
        runs.start()
        #expect(phone.follows == 1)
    }

    @Test func aReadTellsThePageOnceTodaysMonthsAreInAndAtTheEnd() async {
        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        #expect(done == 0 && phone.timeLeft == 1)
        phone.end()
        await phone.until { done == 1 }
        #expect(phone.lines == ["body", "scores", "tell", "ended", "scores", "tell"])
        #expect(phone.timeLeft == 0)
    }

    /// 30 days are all in the months today's scores need. 200 are not.
    @Test(arguments: [30, 200]) func aReadRefreshesOnceAndAlsoEarlyWhileOlderDaysAreLeft(days: Int) async {
        let folder = FileManager.default.temporaryDirectory.appending(path: "runs-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = MadeUpSteps(since: days)
        let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
        let noon = HealthDays.start(of: "2030-06-20", calendar: calendar)!.addingTimeInterval(12 * 3600)
        phone.records = { recent, found in
            try await BodyStore(folder: folder).update(
                from: health, now: noon, calendar: calendar, recent: recent, found: found)
        }
        var done = 0
        runs.update { done += 1 }
        await phone.until { done == 1 }
        let once = ["body", "ended", "scores", "tell"]
        #expect(phone.lines == (days == 30 ? once : ["body", "scores", "tell", "ended", "scores", "tell"]))
        phone.lines = []
        runs.update { done += 1 }
        await phone.until { done == 2 }
        #expect(phone.lines == once)
    }

    /// New steps start a second round, so the first one's end is not the read's.
    @Test(arguments: ["time up", "page", "locked"]) func aSecondRoundThatIsCutOffStillShowsTheFirst(_ cut: String)
        async throws
    {
        phone.isConnected = true
        phone.olderLeft = false
        runs.start()
        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        let woken = try #require(phone.woken)
        woken { done += 1 }
        await phone.settle()
        phone.end()
        await phone.until { phone.bodyReads == 2 && phone.isReading }
        #expect(phone.lines == ["body", "body"])

        switch cut {
        case "time up":
            let outOfTime = try #require(phone.outOfTime)
            outOfTime()
            // At once, while the time is still the app's.
            #expect(phone.lines == ["body", "body", "scores", "tell"])
        case "page": _ = await runs.page(since: "2030-01-01")
        default: phone.end(MadeUpPhone.Locked())
        }
        await phone.until { done == 2 && phone.timeLeft == 0 && !phone.isReading }
        await phone.settle()
        #expect(phone.lines.filter { $0 == "scores" }.count == 1)
        #expect(phone.lines.filter { $0 == "tell" }.count >= 1)
        if cut != "locked" { #expect(phone.lines.filter { $0 != "page" } == ["body", "body", "scores", "tell"]) }
    }

    /// Health hears that the app is done, and the read is made up for at the unlock.
    @Test func newStepsWhileLockedAreReadAtTheUnlock() async throws {
        phone.isConnected = true
        runs.start()
        phone.isUnlocked = false
        var done = 0
        let woken = try #require(phone.woken)
        woken { done += 1 }
        #expect(done == 1 && phone.lines.isEmpty)

        phone.isUnlocked = true
        runs.unlocked()
        await phone.until { phone.isReading }
        phone.end()
        await phone.until { phone.lines.last == "tell" && phone.timeLeft == 0 }
        // Nothing is owed any more.
        runs.unlocked()
        await phone.settle()
        #expect(phone.bodyReads == 1)
    }

    @Test func aReadThatFailedIsOwedAndOneThatWasNotAskedForIsNot() async {
        phone.isConnected = true
        runs.unlocked()
        await phone.settle()
        #expect(phone.bodyReads == 0)

        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        phone.end(MadeUpPhone.Locked())
        await phone.until { done == 1 }
        // No scores from a read that failed, and the page is told all the same.
        #expect(phone.lines == ["body", "failed", "tell"])
        runs.unlocked()
        await phone.until { phone.bodyReads == 2 && phone.isReading }
        phone.end()
        await phone.until { phone.timeLeft == 0 }
    }

    @Test func aQueryThatHealthEndedIsStartedAgainAtTheUnlock() async throws {
        phone.isConnected = true
        runs.start()
        let failed = try #require(phone.queryFailed)
        failed()
        runs.unlocked()
        #expect(phone.follows == 2)
        await phone.until { phone.isReading }
        phone.end()
        await phone.until { phone.timeLeft == 0 }
    }

    /// From the page's ask until today's months are in, also in the moment between the two reads.
    @Test func todayWaitsUntilItsReadingsAreIn() async {
        #expect(runs.waits == nil)
        #expect(await runs.page(since: "2030-01-01").ok)
        #expect(runs.waits == .reading)
        runs.update()
        await phone.until { phone.isReading }
        #expect(runs.waits == .reading)
        phone.end()
        await phone.until { phone.lines.contains("tell") }
        // Older years can still be on their way.
        #expect(runs.waits == nil)
        await phone.until { phone.timeLeft == 0 }
        #expect(runs.waits == nil)
    }

    @Test func aReadThatFailedIsNotAnEmptyDay() async {
        phone.pageWorks = false
        _ = await runs.page(since: "2030-01-01")
        #expect(runs.waits == .failed)

        phone.pageWorks = true
        _ = await runs.page(since: "2030-01-01")
        runs.update()
        await phone.until { phone.isReading }
        phone.end(MadeUpPhone.Locked())
        await phone.until { phone.lines.last == "tell" }
        #expect(runs.waits == .failed)

        runs.update()
        #expect(runs.waits == .reading)
        await phone.until { phone.isReading }
        phone.end()
        await phone.until { phone.timeLeft == 0 }
        #expect(runs.waits == nil)
    }

    /// The app can be in front a moment before the files open.
    @Test func aPageReadOnALockedPhoneIsMadeUpForAtTheUnlock() async {
        phone.isConnected = true
        (phone.isUnlocked, phone.pageWorks) = (false, false)
        _ = await runs.page(since: "2030-01-01")
        phone.isUnlocked = true
        runs.unlocked()
        await phone.until { phone.isReading }
        phone.end()
        await phone.until { phone.lines.last == "tell" && phone.timeLeft == 0 }
    }

    @Test func whenTheTimeIsUpItIsGivenBackOnceAndTheReadStops() async throws {
        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        let outOfTime = try #require(phone.outOfTime)
        outOfTime()
        #expect(done == 1 && phone.timeLeft == 0)
        await phone.until { !phone.isReading }
        await phone.settle()
        #expect(done == 1 && phone.timeLeft == 0)
        #expect(phone.lines == ["body"])
    }

    @Test func twoAskedForTogetherAreOneReadAndNewStepsMeanwhileMakeItGoRoundAgain() async throws {
        phone.isConnected = true
        runs.start()
        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        runs.update { done += 1 }
        let woken = try #require(phone.woken)
        woken { done += 1 }
        await phone.settle()
        #expect(phone.bodyReads == 1)
        phone.end()
        await phone.until { phone.bodyReads == 2 && phone.isReading }
        #expect(done == 0)
        #expect(runs.waits == .reading)
        phone.end()
        await phone.until { done == 3 }
        #expect(phone.bodyReads == 2 && phone.timeLeft == 0)
        #expect(runs.waits == nil)

        // Nothing is left over that would hide a later read that fails.
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        phone.end(MadeUpPhone.Locked())
        await phone.until { done == 4 }
        #expect(runs.waits == .failed)
    }

    /// An update that joined the one under way has today's readings when that one has them. New readings that came
    /// meanwhile are in only after the next round.
    @Test(arguments: [false, true]) func olderYearsKeepNoUpdateWaitingThatJoined(newReadings: Bool) async {
        var done = 0
        phone.records = { [phone] recent, _ in
            await phone.reaches(1)
            await recent()
            // The older years, which fail in the end.
            await phone.reaches(2)
            throw MadeUpPhone.Locked()
        }
        runs.update { done += 1 }
        await phone.until { phone.bodyReads == 1 }
        runs.update(newReadings: newReadings) { done += 1 }
        await phone.settle()
        #expect(runs.waits == .reading)
        phone.step = 1
        await phone.until { phone.lines.contains("tell") }
        #expect(runs.waits == (newReadings ? .reading : nil))
        phone.step = 2
        await phone.until { done == 2 }
        #expect(phone.bodyReads == 1)
        #expect(runs.waits == (newReadings ? .failed : nil))
    }

    @Test func thePagesReadStopsTheOtherAndGoesNext() async {
        var done = 0
        runs.update { done += 1 }
        await phone.until { phone.isReading }
        #expect(await runs.page(since: "2030-01-01").ok)
        await phone.until { done == 1 }
        #expect(phone.lines == ["body", "page"])
        // As the page does after its read.
        runs.update()
        await phone.until { phone.bodyReads == 2 && phone.isReading }
        phone.end()
        await phone.until { phone.timeLeft == 0 }
    }
}
