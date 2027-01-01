import Foundation

/// Body age (`docs/body.md`, "Body age"): how many years each of nine inputs adds to his real age or takes from it, as
/// Whoop Age does. Here is the rule alone. What goes into it is in `BodyAgeInputs.swift`, and what the page gets is in
/// `BodyAgeReply.swift`. It is an estimate of another app's number, and no medical test.
public enum BodyAge {
    public enum Sex: String, Sendable { case m, f }

    /// The nine inputs, in the order Whoop has them. Each is a mean over days: hours asleep, 0 to 100 for sleep on time,
    /// steps a day, minutes a week for the two kinds of cardio and for lifting, ml a kg a minute, beats a minute, and
    /// the percent of the weight that is not fat.
    public enum Input: String, Codable, CaseIterable, Sendable {
        case sleep, onTime, steps, easy, hard, lift, vo2max, resting, lean
    }

    /// Every number of the rule, from `scores.json`.
    public struct Settings: Codable, Equatable, Sendable {
        /// A target that changes with age. Between two ages it runs straight, and outside them it stays.
        public struct ByAge: Codable, Equatable, Sendable {
            public var ages, men, women: [Double]
        }

        public struct Targets: Codable, Equatable, Sendable {
            public var sleep, onTime, lift, restingMen, restingWomen: Double
            public var steps, easy, hard, vo2max, lean: ByAge
        }

        /// What a step away from the target is worth, in years.
        public struct Years: Codable, Equatable, Sendable {
            /// For each hour. Over the target only the first `sleepLongMost` counts, and none over `sleepTooLong` hours.
            public var sleepShort, sleepLong, sleepLongMost, sleepTooLong: Double
            /// For each point.
            public var onTimeUnder, onTimeOver: Double
            /// For each 1,000 steps. Over the target only the first `stepsOverMost` steps count.
            public var stepsUnder, stepsOver, stepsOverMost: Double
            /// For each minute, up to `easyMost` of them.
            public var easy, easyMost: Double
            /// `hardNone` with no hard minutes, and for each minute from `hardOverFrom` to `hardMost`.
            public var hardNone, hardOver, hardOverFrom, hardMost: Double
            /// `liftNone` with no lifting, and for the natural log of how many times the target it is, up to `liftMost`.
            public var liftNone, liftLog, liftMost: Double
            /// For each point and each beat.
            public var vo2maxMen, vo2maxWomen, resting: Double
            /// For each percent under the target. Over it nothing counts.
            public var leanUnder: Double
        }

        /// How the watch's readings are brought to what Whoop's band reads in the same nights.
        public struct Watch: Codable, Equatable, Sendable {
            public var sleepAddsHours, restingAddsBeats: Double
            /// A night with less sleep than this is a part of one, and no day has this few steps.
            public var nightLeastHours, stepsLeast: Double
            /// Sleep on time: the start, less so much for each hour asleep or awake that differs from a night before.
            public var onTimeStart, onTimePerHour: Double
            public var onTimeNights, onTimeLeastNights: Int
        }

        /// Cardio and lifting. A zone is a part of the way from resting to top heart rate.
        public struct Zones: Codable, Equatable, Sendable {
            public var easyFrom, hardFrom: Double
            /// The resting heart rate is the mean of this many days.
            public var restingDays, restingLeastNights: Int
            /// A workout outside these lengths was started by mistake, or never ended.
            public var leastMinutes, mostMinutes: Int
            /// A workout needs this many minutes with a heart rate, its own or this close to it.
            public var reachMinutes, leastReadings: Int
            /// What counts as lifting beside strength training, by the words of `HealthReader` and `WorkoutKind`.
            public var liftNames, liftKinds: [String]
        }

        /// `start` is the pace when the last 30 days are just like the 6 months.
        public struct Pace: Codable, Equatable, Sendable { public var start, factor, least, most: Double }

        /// A level outside these is a typing mistake.
        public struct Level: Codable, Equatable, Sendable { public var least, most: Double }

        /// Both windows end on the Sunday the numbers are of, with that day in them.
        public var halfYearDays, monthDays: Int
        /// An input needs this many days in a window. Lean mass needs one.
        public var leastDays: Int
        public var targets: Targets
        public var years: Years
        public var watch: Watch
        public var zones: Zones
        public var pace: Pace
        public var level: Level
    }

    public static func target(_ input: Input, age: Double, sex: Sex, _ settings: Settings) -> Double {
        let targets = settings.targets
        func at(_ table: Settings.ByAge) -> Double {
            let (ages, values) = (table.ages, sex == .m ? table.men : table.women)
            guard let above = ages.firstIndex(where: { $0 >= age }) else { return values[values.count - 1] }
            guard above > 0 else { return values[0] }
            let part = (age - ages[above - 1]) / (ages[above] - ages[above - 1])
            return values[above - 1] + (values[above] - values[above - 1]) * part
        }
        return switch input {
        case .sleep: targets.sleep
        case .onTime: targets.onTime
        case .steps: at(targets.steps)
        case .easy: at(targets.easy)
        case .hard: at(targets.hard)
        case .lift: targets.lift
        case .vo2max: at(targets.vo2max)
        case .resting: sex == .m ? targets.restingMen : targets.restingWomen
        case .lean: at(targets.lean)
        }
    }

    /// The years an input adds to the real age. Below zero it takes them off.
    public static func years(_ input: Input, _ value: Double, age: Double, sex: Sex, _ settings: Settings) -> Double {
        let each = settings.years
        let target = target(input, age: age, sex: sex, settings)
        let over = value - target
        switch input {
        case .sleep:
            if over < 0 { return -over * each.sleepShort }
            return value <= each.sleepTooLong ? -min(over, each.sleepLongMost) * each.sleepLong : 0
        case .onTime: return -over * (over < 0 ? each.onTimeUnder : each.onTimeOver)
        case .steps:
            return -(over < 0 ? over * each.stepsUnder : min(over, each.stepsOverMost) * each.stepsOver) / 1000
        case .easy: return -(min(value, each.easyMost) - target) * each.easy
        case .hard:
            if over < 0 { return -over / target * each.hardNone }
            return -max(min(value, each.hardMost) - each.hardOverFrom, 0) * each.hardOver
        case .lift:
            return over < 0 ? -over / target * each.liftNone : -each.liftLog * log(min(value, each.liftMost) / target)
        case .vo2max: return -over * perPoint(sex, settings)
        case .resting: return over * each.resting
        case .lean: return over < 0 ? -over * each.leanUnder : 0
        }
    }

    private static func perPoint(_ sex: Sex, _ settings: Settings) -> Double {
        sex == .m ? settings.years.vo2maxMen : settings.years.vo2maxWomen
    }

    /// The years of all inputs that are known.
    public static func years(_ values: [Input: Double], age: Double, sex: Sex, _ settings: Settings) -> Double {
        // In one order, so that the same values always add up to the same number.
        Input.allCases.reduce(0) { sum, input in
            sum + (values[input].map { years(input, $0, age: age, sex: sex, settings) } ?? 0)
        }
    }

    /// The VO2 max at which the rule gives this Whoop Age. Every other input is known, and this is the one Whoop does not
    /// share, so all that is left between the two numbers is put on it.
    public static func level(
        whoopAge: Double, values: [Input: Double], age: Double, sex: Sex, _ settings: Settings
    ) -> Double {
        var others = values
        others[.vo2max] = nil
        let left = whoopAge - age - years(others, age: age, sex: sex, settings)
        return target(.vo2max, age: age, sex: sex, settings) - left / perPoint(sex, settings)
    }

    /// 1 is a year older in a year. It is unproven: the start and the factor are fitted to the numbers of one band.
    public static func pace(month: Double, half: Double, _ settings: Settings) -> Double {
        min(max(settings.pace.start + settings.pace.factor * (month - half), settings.pace.least), settings.pace.most)
    }
}
