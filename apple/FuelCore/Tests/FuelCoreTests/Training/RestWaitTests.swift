import Foundation
import Testing

@testable import FuelCore

@MainActor
private final class Seen {
    var taps = 0
    var answered = false
    var cancelled = false
}

/// The question stays open until the tap, so a wait that needs its answer first never ends.
@Test(.timeLimit(.minutes(1))) @MainActor
func theTapDoesNotWaitForTheNotificationQuestion() async {
    let seen = Seen()
    let (question, answer) = AsyncStream.makeStream(of: Void.self)

    await Rest.wait(until: .now + 0.05) {
        for await _ in question {}
        seen.answered = true
    } tap: {
        #expect(!seen.answered)
        seen.taps += 1
        answer.finish()
    }

    #expect(seen.taps == 1)
    #expect(seen.answered)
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
