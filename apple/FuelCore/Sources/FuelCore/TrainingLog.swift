import Foundation

/// What the Body tab and the scores take from mTOR's own data, `fuel.json`: the ticked working sets, the weights (kg
/// by day) and the age in the profile.
/// Warm-up sets are kept apart in that file and are not here.
public struct TrainingLog: Sendable {
    public struct HardSet: Equatable, Sendable {
        public var day: String
        /// When it was ticked, in milliseconds since 1970. Nil for sets brought in from an older tracker.
        public var at: Double?

        public init(day: String, at: Double? = nil) { (self.day, self.at) = (day, at) }
    }

    public var sets: [HardSet]
    public var age: Double?
    public var weights: [String: Double]

    public init(sets: [HardSet] = [], age: Double? = nil, weights: [String: Double] = [:]) {
        (self.sets, self.age, self.weights) = (sets, age, weights)
    }

    /// Throws when it is not mTOR's data: a Load without its sets would be wrong and not look it.
    public init(_ data: Data) throws {
        let file = try JSONDecoder().decode(File.self, from: data)
        let logged = (file.training?.blocks ?? [:]).values.flatMap { ($0.sets ?? []) + ($0.unfit ?? []) }
        sets = logged.compactMap { set in
            guard set.done == true, let day = set.date else { return nil }
            return HardSet(day: day, at: set.at)
        }
        age = file.profile?.age
        weights = file.weights ?? [:]
    }

    private struct File: Decodable {
        struct Training: Decodable { let blocks: [String: Block]? }
        /// `unfit` holds sets of slots the program no longer has. They were still done.
        struct Block: Decodable { let sets, unfit: [Logged]? }
        struct Logged: Decodable {
            let done: Bool?
            let date: String?
            let at: Double?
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
