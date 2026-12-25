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
        /// For heart rate variability it is a share of the usual: 0.06 is 6% of it.
        public var leastSpread: Parts
        /// The usual leans to recent nights: it is weighted as over this many of them, and looks back `usualDays`.
        public var usualNights, usualDays: Int
        /// A night with fewer readings of heart rate variability than this has none, and no Ready.
        public var hrvLeastReadings: Int
        /// The resting heart rate of a night is the lowest middle value of any stretch this long, with this many
        /// readings in it.
        public var sleepingHeartMinutes, sleepingHeartLeastReadings: Int
        public var mostSpreadsFromUsual, curveSteepness, curveStart: Double
        public var trend: Trend
        /// Highest first.
        public var bands: [Band]
        public var aim: Aim
    }

    /// Which way heart rate variability has gone: the mean of the last `nights` against the mean of the nights before
    /// them, up to `Ready.usualDays` back.
    public struct Trend: Codable, Equatable, Sendable {
        public var nights: Int
        /// Of those nights, this many need a reading.
        public var leastNights: Int
        /// This far from the earlier mean, in their spreads, is up or down. Nearer is level.
        public var spreads: Double
    }

    /// The live ATP on the watch (`LiveReady`): `start` and the points of three parts, on 0 to 10. All are starting guesses,
    /// to be fitted. `mostOff` and `mostOn` are the most a part, or a reading in it, can take off or add. A part pulls the
    /// score down from `pullsFrom` points off, and helps from `helpsFrom` points on. Between them it is neutral.
    public struct Live: Codable, Equatable, Sendable {
        /// Load and active calories, each as a share of his usual whole day, weighted into one share.
        public struct Activity: Codable, Equatable, Sendable {
            public var loadWeight, activeWeight: Double
            /// His usual is never taken as less than these, or a walk after easy weeks would cost a lot.
            public var leastLoad, leastActive: Double
            /// Off for today so far: `pointsAtUsual * share ^ growth`.
            public var pointsAtUsual, growth: Double
            /// Off for each whole usual that the recent days were above usual, and on for under.
            public var recentPointsPerUsual: Double
            public var mostOff, mostOn, pullsFrom, helpsFrom: Double
        }

        /// One reading, in spreads on the good or the bad side of its usual.
        public struct Vital: Codable, Equatable, Sendable {
            /// A spread is never taken as less than this, or than this share of the usual.
            public var leastSpread, leastShare: Double
            /// The first `spare` spreads count for nothing, either way.
            public var spare: Double
            /// Points for each spread after those.
            public var off, on: Double
            public var mostOff, mostOn: Double
        }

        public struct Vitals: Codable, Equatable, Sendable {
            /// Of the night.
            public var hrv, resting, breathing, wrist: Vital
            /// Since he woke.
            public var dayHRV, dayHeart: Vital
            public var mostOff, mostOn, pullsFrom, helpsFrom: Double
        }

        public struct Sleep: Codable, Equatable, Sendable {
            /// The Sleep that neither helps nor hurts, and the points for each one under or over it.
            public var level, offPerPoint, onPerPoint: Double
            /// For each point the recent nights were from usual.
            public var recentPerPoint: Double
            public var napPerHour: Double
            public var mostOff, mostOn, pullsFrom, helpsFrom: Double
        }

        /// The days before today that count as recent. Of those, `leastDays` need the reading.
        public struct Recent: Codable, Equatable, Sendable {
            public var days, leastDays: Int
        }

        /// What counts as a reading at rest in the daytime.
        public struct AtRest: Codable, Equatable, Sendable {
            /// A reading this soon after a workout is not one at rest.
            public var afterWorkoutMinutes: Double
            /// The day's heart rate is cut in blocks this long, and each with a reading counts once: a workout has many
            /// readings a minute, and rest one every few minutes. With fewer than `leastBlocks` there is none.
            public var blockMinutes, leastBlocks: Int
            /// The heart rate that this share of the blocks is under.
            public var share: Double
            /// Heart rate variability is the middle one of the last `hrvReadings` of the last `hrvHours`.
            public var hrvReadings: Int
            public var hrvHours: Double
            public var hrvLeastReadings: Int
        }

        public var start: Double
        public var recent: Recent
        public var activity: Activity
        public var vitals: Vitals
        public var sleep: Sleep
        public var atRest: AtRest
    }

    /// When a night's wrist temperature or breathing rate is worth a warning of its own, against the mean of the 30 days
    /// before. It has to be both far in spreads and far enough in itself, either way.
    public struct Warning: Codable, Equatable, Sendable {
        public var spreads: Double
        /// Degrees C, and breaths a minute.
        public var wristDegrees, breaths: Double
    }

    public struct Load: Codable, Equatable, Sendable {
        public var leastFraction, minuteScale, minuteGrowth: Double
        /// Heart rate undercounts lifting, so each minute of it adds this on top.
        public var pointsPerLiftingMinute: Double
        /// In a session of mTOR's, a longer time than this between two ticks was not lifting: the later one came late.
        public var longestPauseMinutes: Int
        /// For a session whose sets have no tick times. Another app's record of it counts in place of mTOR's when it
        /// covers at least this share. Under it that record was cut short.
        public var leastRecordShare: Double
        /// A longer strength workout, by any app, was never ended. Its minutes do not count, but for the parts of one of
        /// mTOR's that its ticks show.
        public var longestSessionMinutes: Int
        /// Load is `curveScale * ln(1 + points / curvePoints)`, and never over `top`.
        public var curveScale, curvePoints, top: Double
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

    /// The week view: how far it goes back, and what its title calls a finding.
    public struct Week: Codable, Equatable, Sendable {
        public var monthDays, halfYearWeeks: Int
        /// A week with fewer days of a score than this has no mean of it.
        public var weekLeastDays: Int
        /// A day with this Load or more is a hard day.
        public var hardLoad: Double
        /// Ready dipped when it fell this far within `dipDays` days of the last hard day.
        public var dipPoints: Double
        public var dipDays: Int
        /// Ready rose or fell when its last days are this far from its first ones.
        public var trendPoints: Double
        /// One low day stands out when it is this far under the mean of the others.
        public var lowPoints: Double
    }

    /// What helps and what hurts: the cut-off of each habit, and when a line shows.
    public struct Habits: Codable, Equatable, Sendable {
        public struct Group: Codable, Equatable, Sendable {
            public var name: String
            /// A muscle is in the first group with a word that one of the muscle's own words starts with.
            public var words: [String]
        }

        /// Days looked back over, the least on each side, and the least points between the two sides.
        public var days, leastDays: Int
        public var leastGap: Double
        public var kcalUnder, steps: Double
        public var mealAfterHour, asleepBeforeHour: Int
        /// Food logged up to this hour of the next morning is still the day's.
        public var dayEndsHour: Int
        public var muscleSets: Int
        public var muscleGroups: [Group]
    }

    public var usual: Usual
    public var numbers: Numbers
    public var sleep: Sleep
    public var ready: Ready
    public var live: Live
    public var warning: Warning
    public var load: Load
    public var week: Week
    public var habits: Habits

    public static func bundled() throws -> ScoreSettings {
        guard let url = Bundle.module.url(forResource: "scores", withExtension: "json") else {
            throw CocoaError(.fileNoSuchFile)
        }
        return try JSONDecoder().decode(ScoreSettings.self, from: Data(contentsOf: url))
    }
}
