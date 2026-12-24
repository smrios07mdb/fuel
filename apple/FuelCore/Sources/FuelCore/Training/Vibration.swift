import Foundation

/// How the end of a rest feels on the wrist during a workout session, so that he knows it is mTOR without looking.
/// Two quick taps are the Daedalus app's: no pattern here may have just two, or start with two and then a gap.
public enum Vibration: String, CaseIterable, Sendable {
    case longThreeShort, longShortLong, fourEven

    /// The watch has no way to make its own vibration, so each of these is one of its preset taps.
    public enum Tap: Sendable { case long, short }

    /// A tap, and the pause before it, counted from the start of the tap before. The system drops or delays a
    /// tap that starts while the last one still plays, so a pause covers that whole tap.
    public struct Beat: Equatable, Sendable {
        public let pause: TimeInterval
        public let tap: Tap
    }

    public static let usual = longThreeShort

    public var beats: [Beat] {
        switch self {
        case .longThreeShort: [Beat(pause: 0, tap: .long)] + [0.65, 0.35, 0.35].map { Beat(pause: $0, tap: .short) }
        case .longShortLong:
            [Beat(pause: 0, tap: .long), Beat(pause: 0.65, tap: .short), Beat(pause: 0.45, tap: .long)]
        case .fourEven: [0, 0.4, 0.4, 0.4].map { Beat(pause: $0, tap: .short) }
        }
    }

    public var name: String {
        switch self {
        case .longThreeShort: "One long, three short"
        case .longShortLong: "Long, short, long"
        case .fourEven: "Four even taps"
        }
    }

    private static let key = "workoutVibration"

    /// The one he chose on this watch, or the usual one.
    public static func kept(in defaults: UserDefaults = .standard) -> Vibration {
        defaults.string(forKey: key).flatMap(Vibration.init) ?? usual
    }

    public func keep(in defaults: UserDefaults = .standard) { defaults.set(rawValue, forKey: Self.key) }
}

/// Plays one pattern at a time: a new one stops the one before it.
@MainActor
public final class VibrationPlayer {
    private let timing: Rest.Timing
    private let tap: @MainActor (Vibration.Tap) -> Void
    private var turn = 0

    public init(timing: Rest.Timing = .system, tap: @escaping @MainActor (Vibration.Tap) -> Void) {
        (self.timing, self.tap) = (timing, tap)
    }

    /// Returns when the pattern is over. Cancelling the task it runs in stops it before the next tap.
    public func play(_ vibration: Vibration) async {
        turn += 1
        let mine = turn
        for beat in vibration.beats {
            if beat.pause > 0 {
                let due = timing.now().addingTimeInterval(beat.pause)
                await timing.sleep(beat.pause)
                // The app was asleep in the pause: the rest of the pattern would come out of nowhere.
                guard timing.now().timeIntervalSince(due) < 1 else { return }
            }
            guard !Task.isCancelled, mine == turn else { return }
            tap(beat.tap)
        }
    }
}
