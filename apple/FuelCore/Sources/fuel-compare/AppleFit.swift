import Foundation
import FuelCore

/// Fits the rule of the live ATP ("the weakest part leads", `docs/body.md`) to Apple's scores: Sleep to Apple's sleep
/// score first, then how sensitive each part is and what it takes off, then the share. Each number is held near today's
/// one, and moves as far as the scores ask for, so a few days move little.
struct AppleFit {
    /// The numbers that are fitted, in this order in `Rule.numbers`.
    enum Number: Int, CaseIterable {
        case base, raise, activity, vitals, sleep, activityStep, vitalsStep, sleepStep, share

        /// How far from today's one is likely before any score is seen, and where it ends.
        var scale: Double {
            switch self {
            case .base: 1
            case .raise: 0.7
            case .activity, .vitals, .sleep: 1.5
            case .activityStep, .vitalsStep, .sleepStep: 2
            case .share: 0.3
            }
        }
        var limits: ClosedRange<Double> {
            switch self {
            case .base: 4...10
            case .raise: 0...3
            case .activity, .vitals, .sleep: 0...10
            // A place in `AppleMoment.steps`.
            case .activityStep, .vitalsStep, .sleepStep: 0...Double(AppleMoment.steps.count - 1)
            case .share: 0...1
            }
        }
    }

    struct Rule: Equatable {
        var numbers: [Double]
        var sleep: SleepWeights

        init(_ settings: ScoreSettings) {
            let live = settings.live
            let middle = Double(AppleMoment.today)
            numbers = [
                live.base, live.raise, live.penalties.activity, live.penalties.vitals, live.penalties.sleep, middle, middle,
                middle, live.share,
            ]
            sleep = SleepWeights(settings.sleep)
        }

        subscript(number: Number) -> Double {
            get { numbers[number.rawValue] }
            set { numbers[number.rawValue] = newValue }
        }

        /// As a multiple of today's number.
        func step(_ number: Number) -> Double { AppleMoment.steps.at(self[number]) }
    }

    /// One score, ready to be compared with.
    struct Point {
        var day: Int
        var low, high: Double
        var late: Double
        /// Each part at each of `AppleMoment.steps`.
        var activity, vitals, sleep: [Double]
        /// Under which heading Apple had each part: -1 lowering, 1 raising, 0 not known.
        var marks: Parts
    }

    /// How close a rule comes, over the scores it was asked about.
    struct Closeness: Equatable {
        var count = 0
        var gap = 0.0
        var within, sameRange: Int

        init(_ pairs: [(ours: Double, score: AppleScore)]) {
            count = pairs.count
            // A whole number is set against the whole number we would show, and one with a decimal against ours unrounded.
            let gaps = pairs.map { abs(($0.score.exact ? $0.ours : $0.ours.rounded()) - $0.score.value) }
            gap = gaps.isEmpty ? 0 : gaps.reduce(0, +) / Double(count)
            within = gaps.count { $0 <= 1 + 1e-9 }
            sameRange = pairs.count { AppleFit.range($0.ours) == AppleFit.range($0.score.value) }
        }

        /// Worse in any of the three.
        func isWorse(than other: Closeness) -> Bool {
            gap > other.gap + 1e-9 || within < other.within || sameRange < other.sameRange
        }
    }

    struct Likely: Equatable {
        var low, high: Double
    }

    /// Which of Apple's four ranges a score is in: 0 to 1, 2 to 4, 5 to 7, 8 to 10.
    static func range(_ score: Double) -> Int { [2, 5, 8].count { score.rounded() >= $0 } }

    let moments: [AppleMoment]
    let today: Rule
    /// The days with a score that can be used, in order.
    let days: [String]
    /// From how far under 0 a part of ours is lowering the score.
    var lowering: Double { settings.live.loweringFrom }
    private let settings: ScoreSettings
    private let place: [Int]
    /// Apple's sleep score of each day that has one, with the first moment of that day.
    private let nights: [(day: Int, apple: Double, moment: AppleMoment)]
    private let choices: [SleepWeights]
    /// Sleep of each of `nights` by each of `choices`.
    private let sleeps: [[Double]]
    private let cache = Cache()

    private final class Cache { var points: [SleepWeights: [Point]] = [:] }

    init(_ moments: [AppleMoment], _ settings: ScoreSettings) {
        (self.moments, self.settings, today) = (moments, settings, Rule(settings))
        let days = Set(moments.map(\.score.day)).sorted()
        self.days = days
        place = moments.map { days.firstIndex(of: $0.score.day)! }
        var nights: [(day: Int, apple: Double, moment: AppleMoment)] = []
        for (moment, day) in zip(moments, place) where !nights.contains(where: { $0.day == day }) {
            if let apple = moment.score.sleepScore, moment.hasSleep { nights.append((day, apple, moment)) }
        }
        self.nights = nights
        let whole = 20
        // Together they never take all of it.
        let grid = (0..<whole).flatMap { late in
            (0..<(whole - late)).map { broken in
                SleepWeights(Double(late) / Double(whole), Double(broken) / Double(whole))
            }
        }
        // The separate sleep score of the new inputs has no weights to fit.
        choices = [SleepWeights(settings.sleep)] + (settings.live.inputs.new ? [] : grid)
        sleeps = choices.map { weights in nights.map { $0.moment.sleepScore(weights) ?? 0 } }
    }

    // MARK: The rule

    /// As `LiveReady.score`, not rounded. A test keeps the two the same. Plain numbers and no lists or vectors: a fit asks
    /// this a million times, and a debug build is slow at those.
    static func score(_ parts: Parts, late: Double = 0, _ rule: [Double]) -> Double {
        score(parts.x, parts.y, parts.z, late, rule)
    }

    private static func score(_ a: Double, _ b: Double, _ c: Double, _ late: Double, _ rule: [Double]) -> Double {
        var (up, off, worst) = (0.0, 0.0, 0.0)
        if a > 0 { up += a } else { off = -a * rule[2]; worst = off }
        if b > 0 { up += b } else { let lost = -b * rule[3]; off += lost; if lost > worst { worst = lost } }
        if c > 0 { up += c } else { let lost = -c * rule[4]; off += lost; if lost > worst { worst = lost } }
        let score = rule[0] + up * rule[1] - worst - rule[8] * (off - worst) - late
        return score < 0 ? 0 : score > 10 ? 10 : score
    }

    private static func parts(_ point: Point, _ rule: [Double]) -> Parts {
        Parts(point.activity.at(rule[5]), point.vitals.at(rule[6]), point.sleep.at(rule[7]))
    }

    private func points(_ weights: SleepWeights) -> [Point] {
        if let known = cache.points[weights] { return known }
        let points = zip(moments, place).map { moment, day in
            let score = moment.score
            func side(_ mark: AppleMarks.Mark?) -> Double { mark == .lowering ? -1 : mark == .raising ? 1 : 0 }
            return Point(
                day: day, low: score.range.lowerBound, high: score.range.upperBound, late: moment.late,
                activity: moment.activity, vitals: moment.vitals, sleep: moment.sleep(weights),
                marks: Parts(side(score.marks.activity), side(score.marks.vitals), side(score.marks.sleep)))
        }
        cache.points[weights] = points
        return points
    }

    /// What a rule says for each score, not rounded.
    func scores(_ rule: Rule) -> [Double] {
        points(rule.sleep).map { Self.score(Self.parts($0, rule.numbers), late: $0.late, rule.numbers) }
    }

    func parts(_ rule: Rule) -> [Parts] { points(rule.sleep).map { Self.parts($0, rule.numbers) } }

    // MARK: Fitting

    /// Points of Apple's score, of a part from -1 to 1, and of Sleep, that ours is off by in any case.
    private static let (miss, partMiss, sleepMiss) = (0.7, 0.15, 5.0)

    /// Half the square of a miss, and past 1.5 a straight line: one odd score must not turn the rule.
    private static func cost(_ miss: Double) -> Double { miss <= 1.5 ? miss * miss / 2 : 1.5 * miss - 1.125 }

    private func loss(_ rule: [Double], _ points: [Point]) -> Double {
        var sum = 0.0
        let lowering = lowering
        /// Apple has two headings. A part of ours that is not lowering counts as raising (`docs/body.md`).
        func mark(_ mark: Double, _ part: Double) {
            let over = mark < 0 ? part + lowering : -part - lowering
            if mark != 0, over > 0 { sum += Self.cost(over / Self.partMiss) }
        }
        for point in points {
            let (a, b, c) = (point.activity.at(rule[5]), point.vitals.at(rule[6]), point.sleep.at(rule[7]))
            let ours = Self.score(a, b, c, point.late, rule)
            if ours < point.low {
                sum += Self.cost((point.low - ours) / Self.miss)
            } else if ours > point.high {
                sum += Self.cost((ours - point.high) / Self.miss)
            }
            mark(point.marks.x, a)
            mark(point.marks.y, b)
            mark(point.marks.z, c)
        }
        for number in 0..<Self.scales.count {
            let away = (rule[number] - today.numbers[number]) / Self.scales[number]
            sum += away * away / 2
        }
        return sum
    }

    /// Of every number but the share, which is last: any share is as likely as another.
    private static let scales = Number.allCases.filter { $0 != .share }.map(\.scale)

    /// Looks a step up and a step down in each number, and halves the steps when none is better.
    private func fitted(_ start: Rule, _ points: [Point], held: Set<Number>) -> (rule: Rule, loss: Double) {
        var rule = start
        var best = loss(rule.numbers, points)
        let free = Number.allCases.filter { !held.contains($0) }
        var size = 0.5
        while size > 0.02 {
            var better = false
            for number in free {
                for side in [size, -size] {
                    var next = rule
                    next[number] = min(
                        max(rule[number] + side * number.scale, number.limits.lowerBound), number.limits.upperBound)
                    let loss = loss(next.numbers, points)
                    if loss < best - 1e-7 { (rule, best, better) = (next, loss, true) }
                }
            }
            if !better { size /= 2 }
        }
        return (rule, best)
    }

    /// The weights of Sleep that come nearest to Apple's sleep score on some nights.
    private func sleepWeights(_ used: [Int]) -> Int {
        guard used.count >= 3 else { return 0 }
        var best = (choice: 0, loss: Double.infinity)
        let mine = choices[0]
        for (n, one) in choices.enumerated() {
            var sum = 0.0
            for night in used {
                sum += Self.cost(max(abs(sleeps[n][night] - nights[night].apple) - 0.5, 0) / Self.sleepMiss)
            }
            let (a, b) = (one.late - mine.late, one.broken - mine.broken)
            sum += (a * a + b * b + (a + b) * (a + b)) / 0.08
            if sum < best.loss { best = (n, sum) }
        }
        return best.choice
    }

    /// The average gap to Apple's sleep score on nights held out, one at a time: by today's weights and by fitted ones.
    private func sleepGaps(_ used: [Int]) -> (today: Double, fitted: Double) {
        var (mine, fitted) = (0.0, 0.0)
        for night in used {
            let choice = sleepWeights(used.filter { $0 != night })
            mine += abs(sleeps[0][night] - nights[night].apple)
            fitted += abs(sleeps[choice][night] - nights[night].apple)
        }
        let count = Double(max(used.count, 1))
        return (mine / count, fitted / count)
    }

    var sleepNights: Int { nights.count }
    func sleepGaps() -> (today: Double, fitted: Double) { sleepGaps(Array(nights.indices)) }

    /// The whole fit on some days. Sleep keeps today's weights unless others come nearer on nights held out.
    func fit(_ used: Set<Int>, share: Bool) -> Rule {
        var start = today
        let sleep = nights.indices.filter { used.contains(nights[$0].day) }
        let gaps = sleepGaps(sleep)
        if gaps.fitted < gaps.today { start.sleep = choices[sleepWeights(sleep)] }
        let points = points(start.sleep).filter { used.contains($0.day) }
        let held = fitted(start, points, held: [.share]).rule
        guard share else { return held }
        // From more than one side: the share can have two valleys.
        return [today[.share], 0, 1].map { value in
            var from = held
            from[.share] = value
            return fitted(from, points, held: [])
        }.min { $0.loss < $1.loss }!.rule
    }

    var all: Set<Int> { Set(days.indices) }

    /// What a fit says for each score when the whole day of that score was left out of it.
    func heldOut(share: Bool) -> [Double] {
        var out = [Double](repeating: 0, count: moments.count)
        for day in days.indices {
            let ours = scores(fit(all.subtracting([day]), share: share))
            for n in moments.indices where place[n] == day { out[n] = ours[n] }
        }
        return out
    }

    /// The middle one of the scores of the other days.
    func middleGuesses() -> [Double] {
        moments.indices.map { n in
            let others = moments.indices.filter { place[$0] != place[n] }.map { moments[$0].score.value }.sorted()
            return others.isEmpty ? 5 : others[others.count / 2]
        }
    }

    func closeness(_ ours: [Double]) -> Closeness { Closeness(zip(ours, moments).map { ($0, $1.score) }) }

    // MARK: How sure

    /// How many times wider the doubt is than `miss` alone says: more when a rule comes less close than that.
    private func doubt(_ rule: Rule, _ points: [Point]) -> Double {
        let misses = zip(points, scores(rule)).map { max($0.low - $1, $1 - $0.high, 0) }
        let square = misses.reduce(0) { $0 + $1 * $1 } / Double(max(misses.count, 1))
        return max(1, 2 * square / (Self.miss * Self.miss))
    }

    /// Where a number most likely is. On made-up scores the true one was in it about 3 times in 4: as far to each side as the scores and the usual distance from today's
    /// numbers still allow, with the other numbers moved along. The share moves too, also where the rule keeps it: it is
    /// not known, and that is part of the doubt.
    func likely(_ number: Number, _ rule: Rule) -> Likely {
        let points = points(rule.sleep)
        let most = 0.82 * doubt(rule, points)
        let start = fitted(rule, points, held: [])
        func end(_ side: Double) -> Double {
            var from = start.rule
            var last = from[number]
            let limit = side > 0 ? number.limits.upperBound : number.limits.lowerBound
            while last != limit {
                let next = side > 0 ? min(last + number.scale / 5, limit) : max(last - number.scale / 5, limit)
                from[number] = next
                let one = fitted(from, points, held: [number])
                if one.loss - start.loss > most { return last }
                (from, last) = (one.rule, next)
            }
            return last
        }
        return Likely(low: min(end(-1), rule[number]), high: max(end(1), rule[number]))
    }

    /// The three ways Apple can put low parts together, by the share, and how likely each is. Any share is as likely as
    /// another before a score is seen.
    struct Shares: Equatable {
        /// Under 0.2 only the worst part counts, from 0.65 up it is close to a plain sum, and between them the worst leads.
        var worstOnly, worstLeads, sum: Double
        var best: Double { max(worstOnly, worstLeads, sum) }
    }

    func shares(_ rule: Rule) -> Shares {
        let points = points(rule.sleep)
        let values = stride(from: 0.025, to: 1, by: 0.05).map(\.self)
        let losses = values.map { value in
            var from = rule
            from[.share] = value
            return fitted(from, points, held: [.share]).loss
        }
        let least = losses.min() ?? 0
        let doubt = doubt(rule, points)
        let chances = losses.map { exp((least - $0) / doubt) }
        let all = chances.reduce(0, +)
        func part(_ range: Range<Double>) -> Double {
            zip(values, chances).filter { range.contains($0.0) }.reduce(0) { $0 + $1.1 } / all
        }
        return Shares(worstOnly: part(0..<0.2), worstLeads: part(0.2..<0.65), sum: part(0.65..<1.01))
    }
}

extension [Double] {
    /// The value at a place between two of them.
    func at(_ place: Double) -> Double {
        var low = Int(place)
        if low > count - 2 { low = count - 2 }
        return self[low] + (self[low + 1] - self[low]) * (place - Double(low))
    }
}
