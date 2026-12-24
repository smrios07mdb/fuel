import Foundation
import Testing

@testable import FuelCore

@MainActor
private final class Seen {
    var taps = 0
    var answered = false
    var cancelled = false
}

/// A time the test moves itself. A sleep takes no real time and wakes `late` seconds after it should.
@MainActor
private final class TestTime {
    var now = Date(timeIntervalSinceReferenceDate: 0)

    func timing(late: TimeInterval = 0, before: @escaping @MainActor @Sendable () async -> Void = {}) -> Rest.Timing {
        Rest.Timing(
            now: { self.now },
            sleep: { seconds in
                await before()
                self.now += seconds + late
            })
    }
}

/// The question stays open until the tap, so a wait that needs its answer first never ends.
@Test(.timeLimit(.minutes(1))) @MainActor
func theTapDoesNotWaitForTheNotificationQuestion() async {
    let seen = Seen()
    let time = TestTime()
    let end = time.now + 90
    let (question, answer) = AsyncStream.makeStream(of: Void.self)
    let (asking, asked) = AsyncStream.makeStream(of: Void.self)

    // The rest is not over before the question is up.
    await Rest.wait(until: end, timing: time.timing { for await _ in asking {} }) {
        asked.finish()
        for await _ in question {}
        seen.answered = true
    } tap: {
        #expect(!seen.answered)
        #expect(time.now == end)
        seen.taps += 1
        answer.finish()
    }

    #expect(seen.taps == 1)
    #expect(seen.answered)
}

@Test(arguments: [(2.9, 1), (3.0, 0), (600.0, 0)]) @MainActor
func aTapMuchTooLateIsNotGiven(late: TimeInterval, taps: Int) async {
    let seen = Seen()
    let time = TestTime()

    await Rest.wait(until: time.now + 90, timing: time.timing(late: late)) {
    } tap: {
        seen.taps += 1
    }

    #expect(seen.taps == taps)
}

@Test(.timeLimit(.minutes(1))) @MainActor
func aChangedRestStopsTheNotificationAndTheTap() async {
    let seen = Seen()
    let (scheduling, started) = AsyncStream.makeStream(of: Void.self)
    let wait = Task {
        await Rest.wait(until: .now + 600) {
            started.finish()
            try? await Task.sleep(for: .seconds(600))
            seen.cancelled = Task.isCancelled
        } tap: {
            seen.taps += 1
        }
    }
    for await _ in scheduling {}

    wait.cancel()
    await wait.value

    #expect(seen.cancelled)
    #expect(seen.taps == 0)
}

@Test @MainActor
func aRestLongOverDoesNotTap() async {
    let seen = Seen()

    await Rest.wait(until: .now - 4) {
    } tap: {
        seen.taps += 1
    }

    #expect(seen.taps == 0)
}
