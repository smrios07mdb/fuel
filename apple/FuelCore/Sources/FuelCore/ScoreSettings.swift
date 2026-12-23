import Foundation

/// Every weight and cut-off of the three scores, read from `scores.json` beside this file. The iPhone app and
/// `fuel-compare` read the same file, so tuning is an edit there. `docs/body.md` says what each group does.
public struct ScoreSettings: Codable, Equatable, Sendable {
    public struct Usual: Codable, Equatable, Sendable {
        public var days: Int
        /// A reading has a usual to be judged against once this many nights before it have one.
        public var leastNights: Int
    }

    public struct Sleep: Codable, Equatable, Sendable {
        public var hoursAsleepWeight, onTimeWeight, timeInBedWeight: Double
        public var hoursNeeded, extraHoursPerLoadPointAboveUsual: Double
        public var shortfallNights: Int
        public var shortfallShare, mostExtraHours: Double
        public var onTimeNights, onTimeLeastNights: Int
        public var onTimeZeroAtHoursOff: Double
    }

    /// One number for each reading Ready is made of.
    public struct Parts: Codable, Equatable, Sendable {
        public var hrv, resting, sleep, breathing: Double
    }

    public struct Band: Codable, Equatable, Sendable {
        public var word: String
        public var from: Int
        public var loadFrom, loadTo: Double
    }

    public struct Ready: Codable, Equatable, Sendable {
        public var weights: Parts
        /// A very even month would make a small change look large, so the spread is never taken as less than this.
        public var leastSpread: Parts
        /// With less than this share of the weights known there is no number.
        public var leastWeightKnown: Double
        public var mostSpreadsFromUsual, curveSteepness, curveStart: Double
        public var wristFreeDegrees, wristPointsPerDegree, wristMostPoints: Double
        /// Highest first.
        public var bands: [Band]
    }

    public struct Load: Codable, Equatable, Sendable {
        public var leastFraction, minuteScale, minuteGrowth, pointsFor63Percent, pointsPerHardSet: Double
        public var effortLowFraction, effortHighFraction: Double
        public var longestGapMinutes: Int
        public var topHeartAtBirth, topHeartDropPerYear, ageIfNotSet, restingIfUnknown: Double
    }

    /// The chips beside the readings.
    public struct Numbers: Codable, Equatable, Sendable {
        /// Breathing this close to usual is the same.
        public var breathingSame: Double
    }

    public var usual: Usual
    public var numbers: Numbers
    public var sleep: Sleep
    public var ready: Ready
    public var load: Load

    public static func bundled() throws -> ScoreSettings {
        guard let url = Bundle.module.url(forResource: "scores", withExtension: "json") else {
            throw CocoaError(.fileNoSuchFile)
        }
        return try JSONDecoder().decode(ScoreSettings.self, from: Data(contentsOf: url))
    }
}
