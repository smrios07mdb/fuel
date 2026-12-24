import Foundation

/// What the Body tab and the scores take from mTOR's own data, `fuel.json`: the ticked working sets, when each
/// workout began and ended, the weights (kg by day) and the age in the profile.
/// Warm-up sets are kept apart in that file and are not here.
public struct TrainingLog: Sendable {
    public struct HardSet: Equatable, Sendable {
        public var day: String
        /// When it was ticked, in milliseconds since 1970. Nil for sets brought in from an older tracker.
        public var at: Double?

        public init(day: String, at: Double? = nil) { (self.day, self.at) = (day, at) }
    }

    /// From the first tick of a workout to the last one, in milliseconds since 1970. A workout from the watch also has
    /// the time around them, from Start to Save there, and `watch` says so.
    public struct Session: Equatable, Sendable {
        public var start, end: Double
        public var watch: Bool

        public init(start: Double, end: Double, watch: Bool = false) {
            (self.start, self.end, self.watch) = (start, end, watch)
        }
    }

    public var sets: [HardSet]
    public var sessions: [Session]
    public var age: Double?
    public var weights: [String: Double]

    public init(
        sets: [HardSet] = [], sessions: [Session] = [], age: Double? = nil, weights: [String: Double] = [:]
    ) {
        (self.sets, self.sessions, self.age, self.weights) = (sets, sessions, age, weights)
    }

    /// Throws when it is not mTOR's data: a Load without its sets would be wrong and not look it.
    public init(_ data: Data) throws {
        let file = try JSONDecoder().decode(File.self, from: data)
        let logged = (file.training?.blocks ?? [:]).values.flatMap { ($0.sets ?? []) + ($0.unfit ?? []) }
        sets = logged.compactMap { set in
            guard set.done == true, let day = set.date else { return nil }
            return HardSet(day: day, at: set.at)
        }
        sessions = (file.training?.blocks ?? [:]).values.flatMap { block -> [Session] in
            // As the page counts them: a workout with no ticked set left was not done.
            let done = Set(((block.sets ?? []) + (block.unfit ?? [])).compactMap { set in
                set.done == true ? set.cycle.flatMap { cycle in set.day.map { "\(cycle)|\($0)" } } : nil
            })
            return (block.times ?? [:]).compactMap { key, time in
                done.contains(key) && time.end > time.start
                    ? Session(start: time.start, end: time.end, watch: time.from != nil) : nil
            }
        }.sorted { ($0.start, $0.end) < ($1.start, $1.end) }
        age = file.profile?.age
        weights = file.weights ?? [:]
    }

    private struct File: Decodable {
        struct Training: Decodable { let blocks: [String: Block]? }
        /// `unfit` holds sets of slots the program no longer has. They were still done.
        /// `times` goes by "cycle|day" of the program.
        struct Block: Decodable {
            let sets, unfit: [Logged]?
            let times: [String: Time]?
        }
        /// `from` is the id of the watch's entry for the workout.
        struct Time: Decodable {
            let start, end: Double
            let from: String?
        }
        struct Logged: Decodable {
            let done: Bool?
            let date: String?
            let at: Double?
            let cycle, day: Int?
        }
        struct Profile: Decodable {
            let age: Double?
            enum Key: CodingKey { case age }
            init(from decoder: any Decoder) throws {
                // A cleared field can hold something other than a number.
                age = try? decoder.container(keyedBy: Key.self).decode(Double.self, forKey: .age)
            }
        }
        let training: Training?
        let profile: Profile?
        let weights: [String: Double]?
    }
}
