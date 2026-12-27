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

/// Sleeps that stay asleep: each one ends when its task is cancelled, or when the test wakes them all.
@MainActor
private final class Held {
    /// Gives one value for each sleep that began.
    let asleep = AsyncStream.makeStream(of: Void.self)
    private var sleepers: [AsyncStream<Void>.Continuation] = []

    func sleep() async {
        let (over, wake) = AsyncStream.makeStream(of: Void.self)
        sleepers.append(wake)
        asleep.continuation.yield()
        for await _ in over {}
    }

    func wakeAll() {
        for sleeper in sleepers { sleeper.finish() }
    }
}

/// A queue of its own for a task and its child tasks. A turn on Swift's shared pool can come after all the other tests,
/// which has taken over a minute on GitHub's small Mac.
private final class OwnQueue: TaskExecutor {
    static let shared = OwnQueue()
    private let queue = DispatchQueue(label: "rest-wait-tests")

    func enqueue(_ job: consuming ExecutorJob) {
        let job = UnownedJob(job)
        queue.async { job.runSynchronously(on: self.asUnownedTaskExecutor()) }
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

/// Not `async`, so it takes one turn on Swift's shared pool and no more. A later turn can come after all the other
/// tests, past the limit. The rest itself runs on the test's own queue and the main actor.
@Test(.timeLimit(.minutes(1)))
func aChangedRestStopsTheNotificationAndTheTap() {
    let done = DispatchSemaphore(value: 0)
    Task(executorPreference: OwnQueue.shared) {
        await changeARest()
        done.signal()
    }
    #expect(done.wait(timeout: .now() + 60) == .success)
}

@MainActor
private func changeARest() async {
    let seen = Seen()
    let time = TestTime()
    let held = Held()
    let end = time.now + 600
    let rest: @MainActor @Sendable () async -> Void = {
        await Rest.wait(until: end, timing: time.timing { await held.sleep() }) {
            await held.sleep()
            seen.cancelled = Task.isCancelled
        } tap: {
            seen.taps += 1
        }
    }
    let wait = Task(executorPreference: OwnQueue.shared) { await rest() }
    // Both the rest and the notification are asleep.
    var asleep = 0
    for await _ in held.asleep.stream {
        asleep += 1
        if asleep == 2 { break }
    }

    wait.cancel()
    // What the cancel did not stop ends now, at the rest's end, so it fails the checks below and does not hang.
    held.wakeAll()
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
