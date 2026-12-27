import Foundation

/// What Today and the scores take from mTOR's own data, `fuel.json`: the ticked working sets, when each
/// workout began and ended, the weights (kg by day) and the age in the profile.
/// Warm-up sets are kept apart in that file and are not here.
public struct TrainingLog: Sendable {
    public struct HardSet: Equatable, Sendable {
        public var day: String
        /// When it was ticked, in milliseconds since 1970. Nil for sets brought in from an older tracker.
        public var at: Double?
        /// The name of the program day it was ticked in. Nil for one the program no longer has.
        public var name: String?

        public init(day: String, at: Double? = nil, name: String? = nil) {
            (self.day, self.at, self.name) = (day, at, name)
        }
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
        // In the order of the blocks' ids, so that the same file always reads the same.
        sets = (file.training?.blocks ?? [:]).sorted { $0.key < $1.key }.flatMap { _, block in
            func done(_ logged: [File.Logged], named: Bool) -> [HardSet] {
                logged.compactMap { set in
                    guard set.done == true, let day = set.date else { return nil }
                    return HardSet(day: day, at: set.at, name: named ? block.name(of: set) : nil)
                }
            }
            return done(block.sets ?? [], named: true) + done(block.unfit ?? [], named: false)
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

    /// The program day whose sets were ticked on `day`: those ticked between `from` and `to` first, then the last
    /// ticked. `trainedName` in `page/today.js` picks the same one, so a change is made in both.
    func dayName(on day: String, from: Double?, to: Double?) -> String? {
        var best: (name: String, inside: Bool, at: Double)?
        for set in sets where set.day == day {
            guard let name = set.name else { continue }
            let at = set.at ?? 0
            let inside = if let from, let to, at != 0 { at >= from && at <= to } else { false }
            if let best, !(inside && !best.inside || inside == best.inside && at >= best.at) { continue }
            best = (name, inside, at)
        }
        return best?.name
    }

    private struct File: Decodable {
        struct Training: Decodable { let blocks: [String: Block]? }
        /// `unfit` holds sets of slots the program no longer has. They were still done.
        /// `times` goes by "cycle|day" of the program.
        struct Block: Decodable {
            let sets, unfit: [Logged]?
            let times: [String: Time]?
            let program: Lenient<Program>?

            func name(of set: Logged) -> String? {
                guard let program = program?.value, let cycles = program.cycles, let cycle = set.cycle, let day = set.day,
                    cycles.indices.contains(cycle), let plan = cycles[cycle].plan, let days = program.plans?[plan],
                    days.indices.contains(day)
                else { return nil }
                return days[day].name
            }
        }
        /// Only the names of its days. A program that does not read this way names none, and the rest of the log stands.
        struct Program: Decodable {
            struct Cycle: Decodable { let plan: String? }
            struct Day: Decodable { let name: String? }
            let cycles: [Cycle]?
            let plans: [String: [Day]]?
        }
        struct Lenient<Value: Decodable>: Decodable {
            let value: Value?
            init(from decoder: any Decoder) throws { value = try? Value(from: decoder) }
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
