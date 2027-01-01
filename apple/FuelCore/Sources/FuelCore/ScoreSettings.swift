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
        /// Against the mean of the nights before. The minutes that are free on each side, then what each further one adds,
        /// up to 1. Earlier it grows with the root, over `earlyOf`.
        public struct Late: Codable, Equatable, Sendable {
            public var nights, leastNights: Int
            public var lateSpare, perMinuteLate, earlySpare, perRootEarly, earlyOf: Double
        }

        /// Minutes awake that are free, and how many more take all of `brokenTakes`.
        public struct Broken: Codable, Equatable, Sendable {
            public var spareMinutes, fullAfterMinutes: Double
        }

        /// The hours needed, in minutes. The Load of the day before adds along an S curve.
        public struct Need: Codable, Equatable, Sendable {
            public var startMinutes, leastMinutes, mostMinutes: Double
            public var loadAddsMost, loadMiddle, loadWidth: Double
            /// What it adds when neither that Load nor a usual one is known.
            public var unknownLoadAdds: Double
            /// The part of what the last night fell short of its own need that is added.
            public var shortfallShare: Double
            /// The Sleep page names the night before as the reason for a higher need once it added this many minutes.
            /// The other reason, a hard day, is a Load of `week.hardLoad` or more.
            public var reasonShortMinutes: Double
        }

        /// "What cost you most" on the Sleep page: a part that took fewer points has no row, and so many rows at most.
        public struct Cost: Codable, Equatable, Sendable {
            public var leastPoints: Double
            public var mostRows: Int
        }

        /// How long the heart took to settle after falling asleep: until its steady rate is within `withinBeats` of the
        /// night's lowest. The Sleep page says so when that was `overMinutes` or more over his usual, and
        /// `overSpreads` of his own spread over it. It is in no score.
        public struct HeartSettle: Codable, Equatable, Sendable {
            public var withinBeats, overMinutes, overSpreads: Double
        }

        /// The Sleep page says a stage is well away from his usual when its share of the night is `spreads` of his own
        /// spread from it, and `leastPoints` percent of the night or more. It is in no score.
        public struct Stages: Codable, Equatable, Sendable {
            public var spreads, leastPoints: Double
        }

        /// Where the Sleep cell changes colour (`docs/three-cells.md`, "Sleep"): blue from `good` up, half full of
        /// blue from `medium` up, red under it. From `sparks` up a good night has two sparks. They are in no score.
        public struct Steps: Codable, Equatable, Sendable {
            public var good, medium, sparks: Double

            public init(good: Double, medium: Double, sparks: Double) {
                (self.good, self.medium, self.sparks) = (good, medium, sparks)
            }

            /// Sergio's pick of Dec 29, 2026. A settings file from before the steps has none, and gets these.
            public static let first = Steps(good: 67, medium: 34, sparks: 75)

            /// The steps of `scores.json`, read once.
            public static let bundled = (try? ScoreSettings.bundled())?.sleep.colourSteps ?? first
        }

        /// The share of the hours needed that scores 0. From there Sleep rises evenly to 100 at all of them.
        public var hoursZeroAt: Double
        /// The most that falling asleep off his usual time, and time awake, each take away, as a share of what the hours
        /// give.
        public var lateTakes, brokenTakes: Double
        public var late: Late
        public var broken: Broken
        public var need: Need
        public var cost: Cost
        public var heartSettle: HeartSettle
        public var stages: Stages
        /// These are of the reading Sleep on time, and of his usual wake time. Sleep itself has `late`.
        public var onTimeNights, onTimeLeastNights: Int
        public var onTimeZeroAtHoursOff: Double
        /// After midnight the night that ends today is still to come until this long after his usual wake time, which
        /// is taken as this hour while there is none.
        public var usualWakeIfUnknownHour, lateWakeHours: Double
        /// A move to a time zone this many hours away or more leaves On time out, for so many nights for each hour.
        public var moveLeastHours, moveNightsPerHour: Double
        /// Nil in a settings file from before the Sleep cell had colours.
        public var steps: Steps?

        /// The steps to draw by.
        public var colourSteps: Steps { steps ?? .first }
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

    /// The live ATP on the watch (`LiveReady`). Activity, Vitals and Sleep each run from -1 to 1, and 0 is his usual. The
    /// weakest part leads: from `base`, each part above 0 adds up to `raise`, the largest penalty comes off in full, and
    /// `share` of the others. A `share` of 0 is "only the worst part counts", and 1 is a plain sum. All are starting guesses,
    /// to be fitted.
    public struct Live: Codable, Equatable, Sendable {
        /// What a part at its worst takes off.
        public struct Penalties: Codable, Equatable, Sendable {
            public var activity, vitals, sleep: Double
        }

        /// The usuals of this score. The morning ATP has windows of its own.
        public struct Usual: Codable, Equatable, Sendable {
            public var days, leastNights: Int
            /// A shorter night counts in no usual.
            public var leastHoursAsleep: Double
        }

        /// The days before today that still count. Each counts for `keep` of the one after it, so they ease over days.
        public struct Recent: Codable, Equatable, Sendable {
            public var days, leastDays: Int
            public var keep: Double
        }

        /// Load and active calories, each as a share of his usual whole day, weighted into one share.
        public struct Activity: Codable, Equatable, Sendable {
            public var loadWeight, activeWeight: Double
            /// His usual is never taken as less than these, or a walk after easy weeks would cost a lot.
            public var leastLoad, leastActive: Double
            /// Today alone is at its worst at this many usual days: `(share / worstAtUsuals) ^ growth`.
            public var worstAtUsuals, growth: Double
            /// Recent days this near to usual are steady, and at `recentFull` from it they count in full.
            public var recentSpare, recentFull: Double
        }

        /// One reading, in spreads on the good or the bad side of its usual.
        public struct Vital: Codable, Equatable, Sendable {
            /// A spread is never taken as less than this, or than this share of the usual.
            public var leastSpread, leastShare: Double
            /// The first `spare` spreads count for nothing, and from `full` it counts in full.
            public var spare, full: Double
            /// How far down and up it can take Vitals, from 0 to 1.
            public var low, high: Double
        }

        public struct Vitals: Codable, Equatable, Sendable {
            /// Of the night.
            public var hrv, resting, breathing, wrist, oxygen: Vital
            /// Since he woke.
            public var dayHRV, dayHeart: Vital
        }

        public struct Sleep: Codable, Equatable, Sendable {
            /// Points of Sleep under his usual that are the worst, and over it that are the best.
            /// Older versions of the watch app have these two fixed, so they stay in the points of the Sleep of then.
            public var worstUnder, bestOver: Double
            /// How many points of today's Sleep are one of those. The phone divides by it (`LiveReady.usuals`).
            public var sleepPointsAsOne: Double
            /// How much the recent nights count beside last night.
            public var recentWeight: Double
            /// What an hour of nap adds to the part.
            public var napPerHour: Double
        }

        /// What counts as a reading at rest in the daytime.
        public struct AtRest: Codable, Equatable, Sendable {
            /// A reading this soon after a workout is not one at rest.
            public var afterWorkoutMinutes: Double
            /// A reading of heart rate variability with more steps than this around it was taken while he moved.
            public var mostSteps: Double
            /// The day's heart rate is cut in blocks this long, and each with a reading counts once: a workout has many
            /// readings a minute, and rest one every few minutes. With fewer than `leastBlocks` there is none.
            public var blockMinutes, leastBlocks: Int
            /// The heart rate that this share of the blocks is under.
            public var share: Double
            /// Heart rate variability is the middle one of the last `hrvReadings` of the last `hrvHours`.
            public var hrvReadings: Int
            public var hrvHours: Double
            public var hrvLeastReadings: Int
            /// The usual of an hour is from the readings of that hour and this many before and after it.
            public var hourReach: Int
        }

        /// The heart rate at rest of each hour of the clock. How it counts is `vitals.dayHeart`.
        public struct HeartByHour: Codable, Equatable, Sendable {
            /// The heart rate that this share of an hour's minutes is under. An hour with fewer than `leastMinutes` has none.
            public var share: Double
            public var leastMinutes: Int
            /// This soon after a workout an hour is not one at rest.
            public var afterWorkoutMinutes: Double
            /// The number is the mean of the last `hours` that count among the `lookBack` hours before, from `leastHours`.
            public var hours, leastHours, lookBack: Int
        }

        /// What hours up past his usual take off.
        public struct Late: Codable, Equatable, Sendable {
            /// The usuals are the means of this many days before, from `leastDays` of them.
            public var days, leastDays: Int
            /// The first `freeHours` cost nothing, then each hour takes `perHour` off the number's 0 to 10, `most` at most.
            public var freeHours, perHour, most: Double
            /// A day awake outside these hours is in no usual.
            public var leastHoursAwake, mostHoursAwake: Double
            /// Nor is a bedtime outside these, in minutes from midnight: below zero for before it.
            public var earliestBedtime, latestBedtime: Double
        }

        /// The new inputs (`LiveInputs`, `docs/body.md`, "New inputs for the live number"). They count only while `new` is
        /// true.
        public struct Inputs: Codable, Equatable, Sendable {
            /// The separate sleep score: three parts, each its points less what is taken off.
            public struct Sleep: Codable, Equatable, Sendable {
                public var durationPoints, fullHours, perHourShortSquared: Double
                public var bedtimePoints: Double
                /// How many nights back the usual bedtime goes, and how many of them it needs.
                public var bedtimeNights, bedtimeLeastNights: Int
                /// Minutes later and earlier than usual that are free, and what the rest takes off.
                public var lateSpare, perMinuteLate, earlySpare, perRootEarly: Double
                /// The same for minutes awake.
                public var interruptionPoints, awakeSpare, perMinuteAwake: Double
            }

            /// Effort times minutes, the last `days` against the last `usualDays`.
            public struct Training: Codable, Equatable, Sendable {
                public var days, usualDays: Int
                /// His usual day is never taken as less than this.
                public var leastUsual: Double
                /// As shares of usual: this near is steady, and from `full` it counts in full.
                public var spare, full: Double
            }

            public struct Vitals: Codable, Equatable, Sendable {
                /// This near to usual is typical and lowers nothing. `offWidth` spreads further it lowers in full.
                public var typicalSpreads, offWidth: Double
                /// What a night with no reading off gives at least.
                public var typicalRaises: Double
            }

            public var new: Bool
            public var sleep: Sleep
            public var training: Training
            public var vitals: Vitals
        }

        /// One of the four ranges of the live number. They are its own: the morning ATP keeps `Ready.bands`.
        public struct Range: Codable, Equatable, Sendable {
            public var word: String
            /// On the number's own 0 to 10.
            public var from: Int
        }

        public var base, raise: Double
        /// Highest first.
        public var ranges: [Range]
        /// Whether the watch shows the number before it is rounded: 88, where the whole number shows as 90.
        public var showExact: Bool
        public var penalties: Penalties
        public var share: Double
        /// A part this far under 0 is marked as lowering the score, and one this far over 0 as raising it. Between the two
        /// it is neutral. Both are above 0, so that no part that takes points off is called raising.
        public var loweringFrom, raisingFrom: Double
        public var usual: Usual
        public var recent: Recent
        public var activity: Activity
        public var vitals: Vitals
        public var sleep: Sleep
        public var atRest: AtRest
        public var heartByHour: HeartByHour
        public var late: Late
        public var inputs: Inputs
    }

    /// The word of the range a live number is in, by its 0 to 10. Every app works it out from the number, so that an older
    /// watch app's own word for it never shows on a newer iPhone.
    public func liveWord(_ score: Double) -> String? {
        live.ranges.first { score.rounded() >= Double($0.from) }?.word
    }

    /// When a night's wrist temperature or breathing rate is worth a warning of its own, against the mean of the 30 days
    /// before. It has to be above that mean, both far in spreads and far enough in itself. A night below it never
    /// warns.
    public struct Warning: Codable, Equatable, Sendable {
        public var spreads: Double
        /// Degrees C, and breaths a minute.
        public var wristDegrees, breaths: Double
    }

    public struct Load: Codable, Equatable, Sendable {
        /// A minute at `x` of the way from resting to top heart rate earns `x * minuteScale * e^(minuteGrowth * x)`
        /// points, and none under `leastFraction`.
        public var leastFraction, minuteScale, minuteGrowth: Double
        /// Heart rate undercounts lifting, so each minute of it adds this on top. mTOR's own choice: it stays when
        /// another maker changes how it scores lifting.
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
        /// The day's Load only, never a workout's (`BodyScores.dayLoad`).
        public var quickStart: QuickStart

        /// A second curve, `top * (1 - e^(-soft / points))`, joined to the first as `(M^blend + Q^blend)^(1/blend)`. A
        /// minute's soft points are its points, from none at `from` of the way up to all of them at `full`.
        public struct QuickStart: Codable, Equatable, Sendable {
            public var from, full, top, points, blend: Double
        }
        public var effortLowFraction, effortHighFraction: Double
        /// Heart rate sets a workout's Load when at least this share of its minutes has one. Under it the effort score
        /// does, if there is one: the watch may have come off after a minute.
        public var leastHeartShare: Double
        /// Effort scores run higher than heart rate, so their points are multiplied by how the two compared in his own
        /// workouts of that name, once there are `effortLeastWorkouts` with both. Until then by `effortScale`.
        public var effortScale: Double
        public var effortLeastWorkouts: Int
        public var longestGapMinutes: Int
        public var topHeartAtBirth, topHeartDropPerYear, ageIfNotSet: Double
        /// Resting heart rate is the mean of Apple's values of the `usual.days` before, once this many of them have
        /// one. With fewer it is the day's own value, then the mean of the few, then `restingIfUnknown`.
        public var restingLeastDays: Int
        public var restingIfUnknown: Double
    }

    /// The chips beside the readings.
    public struct Numbers: Codable, Equatable, Sendable {
        /// Breathing this close to usual is the same.
        public var breathingSame: Double
    }

    /// The page behind a walk or a workout (`BodyWorkout`).
    public struct WorkoutPage: Codable, Equatable, Sendable {
        /// A minute this far from resting to top heart rate, or further, is hard.
        public var hardFraction: Double
        /// Where mTOR's own zones 2 to 5 start, from resting to top heart rate, for when Apple Health gives none. The
        /// first is `load.leastFraction` and the third is `hardFraction`.
        public var zoneFractions: [Double]
        /// A name has a usual Load once this many earlier workouts of it, in the last `usual.days`, have one.
        public var usualLeast: Int
        /// The page lists this many earlier ones of the name, from the last `lastDays`.
        public var lastCount, lastDays: Int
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
        /// For the last meal, food logged before this hour of the next morning is still the day's.
        public var dayEndsHour: Int
        /// Dinner, or a last food, logged before this hour was not eaten then.
        public var morningEndsHour: Int
        /// A dinner copied from another day before this hour was not eaten then.
        public var dinnerFromHour: Int
        public var muscleSets: Int
        public var muscleGroups: [Group]
    }

    /// "What moved it" (`BodyMoved`). Why each limit is what it is: `docs/body.md`, "What moved a reading".
    public struct Moved: Codable, Equatable, Sendable {
        /// The least days like the one shown, and unlike it, behind a pattern.
        public var leastDays: Int
        /// A gap shows when it is over this many times the reading's usual change from day to day.
        public var leastChanges: Double
        /// A day this far under the usual Load is an easy one. A hard one is `week.hardLoad`.
        public var easyUnder: Double
        /// Breathing looks for a hard day in this many days before.
        public var hardDays: Int
        public var mealBeforeHour: Int
        public var shortNightHours: Double
        /// The bedtime row alone counts this many days before, for its nights and its usual change. A late night is
        /// one where he fell asleep over `lateBedtimeMinutes` after his usual.
        public var bedtimeDays: Int
        public var lateBedtimeMinutes: Double
        /// Late and short nights are "mostly the same nights" when this share of the nights that were either were both.
        public var sameNightsShare: Double
        /// An hour at the end of a stretch with less than this share of its gap is not part of it.
        public var hourEndShare: Double
        public var mostRows: Int
    }

    public var usual: Usual
    public var numbers: Numbers
    public var sleep: Sleep
    public var ready: Ready
    public var live: Live
    public var warning: Warning
    public var load: Load
    public var workoutPage: WorkoutPage
    public var week: Week
    public var habits: Habits
    public var moved: Moved
    public var age: BodyAge.Settings

    public static func bundled() throws -> ScoreSettings {
        guard let url = Bundle.module.url(forResource: "scores", withExtension: "json") else {
            throw CocoaError(.fileNoSuchFile)
        }
        return try JSONDecoder().decode(ScoreSettings.self, from: Data(contentsOf: url))
    }
}
