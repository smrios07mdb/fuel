import Foundation
import Testing

@testable import FuelCore

/// The taps given and when, on a time the test moves itself. `late` is added to every sleep.
@MainActor
private final class Wrist {
    static let start = Date(timeIntervalSinceReferenceDate: 0)
    var now = start
    var late: TimeInterval = 0
    var taps: [Vibration.Tap] = []
    var times: [TimeInterval] = []
    /// Runs in the pause after this many taps.
    var inPause: (after: Int, run: @MainActor () async -> Void)?

    var timing: Rest.Timing {
        Rest.Timing(
            now: { self.now },
            sleep: { seconds in
                self.now += seconds + self.late
                if let pause = self.inPause, pause.after == self.taps.count {
                    self.inPause = nil
                    await pause.run()
                }
            })
    }

    lazy var player = VibrationPlayer(timing: timing) {
        self.taps.append($0)
        self.times.append(self.now.timeIntervalSince(Self.start))
    }
}

@Test func thePatternsDifferFromOneAlertAndFromTwoQuickTaps() {
    #expect(Vibration.allCases.count == 3)
    #expect(Vibration.usual.beats.map(\.tap) == [.long, .short, .short, .short])
    for vibration in Vibration.allCases {
        #expect(vibration.beats.count > 2)
        #expect(vibration.beats[0].pause == 0)
        // With about 0.4 s for the last tap itself it stays under 2 s.
        #expect(vibration.beats.map(\.pause).reduce(0, +) < 1.6)
        // Taps closer than this run into each other.
        #expect(vibration.beats.dropFirst().allSatisfy { $0.pause >= 0.3 })
        // Two short taps and then a longer gap would be Daedalus's.
        let gaps = vibration.beats.dropFirst().map(\.pause)
        if vibration.beats[0].tap == .short { #expect(gaps[1] <= gaps[0]) }
    }
    #expect(Set(Vibration.allCases.map { $0.beats.map(\.tap) }).count == 3)
}

@Test func theChoiceIsKept() throws {
    let name = "vibration-\(UUID().uuidString)"
    let defaults = try #require(UserDefaults(suiteName: name))
    defer { defaults.removePersistentDomain(forName: name) }

    #expect(Vibration.kept(in: defaults) == .longThreeShort)
    for vibration in Vibration.allCases {
        vibration.keep(in: defaults)
        #expect(Vibration.kept(in: try #require(UserDefaults(suiteName: name))) == vibration)
    }
    // Such as one a later version had.
    defaults.set("gone", forKey: "workoutVibration")
    #expect(Vibration.kept(in: defaults) == .longThreeShort)
}

@Test(arguments: Vibration.allCases) @MainActor
func aPatternPlaysOnceWithItsPauses(vibration: Vibration) async {
    let wrist = Wrist()

    await wrist.player.play(vibration)

    #expect(wrist.taps == vibration.beats.map(\.tap))
    var due = 0.0
    for (beat, time) in zip(vibration.beats, wrist.times) {
        due += beat.pause
        #expect(abs(time - due) < 0.001)
    }
}

@Test @MainActor
func theRestPlaysThePatternAtItsEnd() async {
    let wrist = Wrist()

    await Rest.wait(until: wrist.now + 90, timing: wrist.timing) {
    } tap: {
        await wrist.player.play(.longThreeShort)
    }

    #expect(wrist.taps == [.long, .short, .short, .short])
    #expect(wrist.times.first == 90)
}

/// "Start set", a skip or a changed rest cancels the wait, also while the pattern plays.
@Test(.timeLimit(.minutes(1)), arguments: [0, 1, 2, 3])
func aSkippedRestStopsThePattern(after taps: Int) {
    onOwnQueue { await skipARest(after: taps) }
}

@MainActor
private func skipARest(after taps: Int) async {
    let wrist = Wrist()
    let end = wrist.now + 90
    let (paused, pause) = AsyncStream.makeStream(of: Void.self)
    let (skipped, skip) = AsyncStream.makeStream(of: Void.self)
    // Not cancelled with the wait: the pause is over only once the skip is in.
    let skipping = Task(executorPreference: OwnQueue.shared) { for await _ in skipped {} }
    wrist.inPause = (taps, {
        pause.finish()
        await skipping.value
    })
    let wait = Task(executorPreference: OwnQueue.shared) {
        await Rest.wait(until: end, timing: wrist.timing) {
        } tap: {
            await wrist.player.play(.longThreeShort)
        }
    }
    for await _ in paused {}

    wait.cancel()
    skip.finish()
    await wait.value

    #expect(wrist.taps.count == taps)
}

/// Another choice in Settings, or a rest that ends while one is tried.
@Test @MainActor
func aNewPatternStopsTheOneBefore() async {
    let wrist = Wrist()
    wrist.inPause = (1, {
        let due = wrist.now
        await wrist.player.play(.fourEven)
        // The old pattern wakes on time, so it is not lateness that stops it.
        wrist.now = due
    })

    await wrist.player.play(.longShortLong)

    #expect(wrist.taps == [.long, .short, .short, .short, .short])
}

@Test(arguments: [(0.3, 4), (1.1, 1), (600.0, 1)]) @MainActor
func aPatternTheAppSleptThroughIsNotFinishedLate(late: TimeInterval, taps: Int) async {
    let wrist = Wrist()
    wrist.late = late

    await wrist.player.play(.fourEven)

    #expect(wrist.taps.count == taps)
}
