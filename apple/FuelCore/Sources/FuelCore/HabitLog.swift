import Foundation

/// What the habits in `BodyHabits.swift` take from mTOR's own data, `fuel.json`: the food of each day, the protein
/// target and the ticked working sets of each muscle group.
public struct HabitLog: Sendable {
    public struct Food: Equatable, Sendable {
        public var slot: String
        public var kcal, protein: Double
        /// When it was logged, in milliseconds since 1970. Nil for food logged before mTOR kept the time.
        public var at: Double?

        public init(slot: String, kcal: Double, protein: Double, at: Double? = nil) {
            (self.slot, self.kcal, self.protein, self.at) = (slot, kcal, protein, at)
        }
    }

    /// The food of the days marked complete. A day still open can lack a meal, so it says nothing.
    public var food: [String: [Food]]
    /// The protein target of now.
    public var proteinTarget: Double?
    /// The protein target from a day on, as mTOR kept it (`targetHistory`). Each holds until the next.
    public var keptProtein: [String: Double]
    /// Sets by day, then by muscle group. A set counts once, for the main muscle of its exercise.
    public var sets: [String: [String: Int]]

    public init(
        food: [String: [Food]] = [:], proteinTarget: Double? = nil, keptProtein: [String: Double] = [:],
        sets: [String: [String: Int]] = [:]
    ) {
        (self.food, self.proteinTarget, self.keptProtein, self.sets) = (food, proteinTarget, keptProtein, sets)
    }

    /// The protein target a day had: the last one kept by then. A day before the first goes by the target of now.
    func proteinTarget(on day: String) -> Double? {
        keptProtein.filter { $0.key <= day }.max { $0.key < $1.key }?.value ?? proteinTarget
    }

    /// Throws when it is not mTOR's data.
    public init(_ data: Data, groups: [ScoreSettings.Habits.Group]) throws {
        let file = try JSONDecoder().decode(File.self, from: data)
        proteinTarget = file.targets?.p
        keptProtein = (file.targetHistory ?? [:]).compactMapValues(\.p)
        food = [:]
        for case let (day, record?) in file.log ?? [:] where record.complete == true {
            let entries = (record.entries ?? []).map {
                Food(slot: $0.slot ?? "", kcal: $0.kcal ?? 0, protein: $0.p ?? 0, at: $0.at)
            }
            if !entries.isEmpty { food[day] = entries }
        }
        sets = [:]
        for block in (file.training?.blocks ?? [:]).values {
            for set in (block.sets ?? []) + (block.unfit ?? []) where set.done == true {
                guard let day = set.date, let exercise = set.exercise,
                    let muscle = block.program?.exercises?[exercise]?.muscles?.first
                else { continue }
                sets[day, default: [:]][HabitLog.group(of: muscle, groups), default: 0] += 1
            }
        }
    }

    /// The group a muscle is in. A muscle no group knows is a group of its own.
    static func group(of muscle: String, _ groups: [ScoreSettings.Habits.Group]) -> String {
        let parts = muscle.lowercased().split { !$0.isLetter }
        return groups.first { group in
            group.words.contains { word in parts.contains { $0.hasPrefix(word) } }
        }?.name ?? muscle.lowercased()
    }

    private struct File: Decodable {
        struct Day: Decodable {
            let entries: [Entry]?
            let complete: Bool?
        }
        struct Entry: Decodable {
            let slot: String?
            let kcal, p, at: Double?
        }
        struct Targets: Decodable { let p: Double? }
        struct Training: Decodable { let blocks: [String: Block]? }
        /// `unfit` holds sets of slots the program no longer has. They were still done.
        struct Block: Decodable {
            let program: Program?
            let sets, unfit: [Logged]?
        }
        struct Program: Decodable { let exercises: [String: Exercise]? }
        struct Exercise: Decodable { let muscles: [String]? }
        struct Logged: Decodable {
            let done: Bool?
            let date, exercise: String?
        }
        let log: [String: Day?]?
        let targets: Targets?
        let targetHistory: [String: Targets]?
        let training: Training?
    }
}
