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
        /// Where the Load to aim for ends, in spreads from his usual Load. It starts where the band below ends.
        public var loadToSpreads: Double
    }

    /// How the Load to aim for is kept sensible when his days are very even or very easy.
    public struct Aim: Codable, Equatable, Sendable {
        /// The spread of his Load is never taken as less than this, and no range is narrower.
        public var leastSpread: Double
        /// The lowest range never ends under this, so that a walk still fits in a day of rest.
        public var leastTop: Double
        /// The ends are rounded to this.
        public var step: Double
    }

    public struct Ready: Codable, Equatable, Sendable {
        public var weights: Parts
        /// A very even month would make a small change look large, so the spread is never taken as less than this.
        /// For heart rate variability it is in logs: 0.06 is about 6%.
        public var leastSpread: Parts
        /// With less than this share of the weights known there is no number.
        public var leastWeightKnown: Double
        /// A night with fewer readings of heart rate variability than this has none.
        public var hrvLeastReadings: Int
        /// How much of it is last night. The rest is the mean of the last `hrvWeekNights` nights, last night too.
        public var hrvLastNightShare: Double
        public var hrvWeekNights: Int
        /// The resting heart rate of a night is the lowest middle value of any stretch this long, with this many
        /// readings in it.
        public var sleepingHeartMinutes, sleepingHeartLeastReadings: Int
        public var mostSpreadsFromUsual, curveSteepness, curveStart: Double
        public var wristFreeDegrees, wristPointsPerDegree, wristMostPoints: Double
        /// Highest first.
        public var bands: [Band]
        public var aim: Aim
    }

    public struct Load: Codable, Equatable, Sendable {
        public var leastFraction, minuteScale, minuteGrowth, pointsFor63Percent, pointsPerHardSet: Double
        public var effortLowFraction, effortHighFraction: Double
        /// Heart rate sets a workout's Load when at least this share of its minutes has one. Under it the effort score
        /// does, if there is one: the watch may have come off after a minute.
        public var leastHeartShare: Double
        /// Effort scores run higher than heart rate, so their points are multiplied by how the two compared in his own
        /// workouts of that name, once there are `effortLeastWorkouts` with both. Until then by `effortScale`.
        public var effortScale: Double
        public var effortLeastWorkouts: Int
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
