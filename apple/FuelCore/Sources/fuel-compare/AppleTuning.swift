import Foundation
import FuelCore

/// `fuel-compare apple`: fits the live ATP to Apple's Readiness and says how close it comes. Only on the Mac. It reads the
/// file where it is, writes nothing and changes no weight.
enum AppleTuning {
    /// How often made-up scores gave back the rule they were made by (`docs/body.md`): from the first on, now and then
    /// wrong, and from the second on, seldom.
    static let (firstGoal, goal) = (21, 28)
    static let listName = "Apple scores.txt"

    static let help = """
        Fits mTOR's live ATP to Apple's Readiness and prints how close it comes. It changes nothing.

        1. On the iPhone: mTOR, Settings, Apple Health, Share scores and readings, AirDrop, this Mac.
        2. swift run -c release --package-path apple/FuelCore fuel-compare apple

        It takes the newest file named "mTOR and Apple scores" in Downloads. For another one, put its path at the end.
        Scores from before the watch had the screen can go in "\(listName)" beside it, or in a file after that path: one on
        each line, with its day and time, such as 2030-01-31 7:30 AM 6.5

        It fits the old and the new inputs (docs/body.md) and sets them side by side. The full report is of the ones in use in
        scores.json. Put --new or --old before the path for the full report of those.
        """

    struct Finding {
        var scores: [AppleScore]
        var missing: [AppleMoment.Missing: Int]
        var fit: AppleFit
        /// The rule from all days, with the share fitted only when that was called for.
        var rule: AppleFit.Rule
        var sharesFitted: Bool
        var shares: AppleFit.Shares?
        var today, middle, fitted: AppleFit.Closeness
        /// On how many held-out days the fitted rule came nearer than today's, and on how many less near.
        var nearer = 0, further = 0
        var isOffered: Bool
        var usesNewInputs: Bool

        var days: Int { Set(scores.map(\.day)).count }
    }

    static func run(
        _ arguments: [String], downloads: URL = .downloadsDirectory, settings: ScoreSettings? = nil
    ) throws -> String {
        var arguments = arguments
        let asked = arguments.first.flatMap { ["--new": true, "--old": false][$0] }
        if asked != nil { arguments.removeFirst() }
        guard arguments.count <= 2, arguments.first?.hasPrefix("-") != true else { throw Compare.Problem(help) }
        let path = try arguments.first.map { URL(filePath: $0) } ?? newest(in: downloads)
        var list = arguments.count == 2 ? URL(filePath: arguments[1]) : nil
        if list == nil {
            let beside = path.deletingLastPathComponent().appending(path: listName)
            if FileManager.default.fileExists(atPath: beside.path) { list = beside }
        }
        func text(_ url: URL) throws -> Data {
            let url = url.standardizedFileURL.resolvingSymlinksInPath()
            if Compare.isInRepository(url) {
                throw Compare.Problem(
                    "\(url.lastPathComponent) is inside a git repository. Keep private data outside, then run again.")
            }
            guard let data = try? Data(contentsOf: url) else {
                throw Compare.Problem("\(url.lastPathComponent) could not be read.\n\n\(help)")
            }
            return data
        }
        let file = try AppleFile(text(path))
        let extra = try list.map { url in
            try AppleScore.list(String(decoding: text(url), as: UTF8.self), clock: file.clock)
        }
        let bundled = try settings ?? ScoreSettings.bundled()
        let settings = bundled.with(newInputs: asked ?? bundled.live.inputs.new)
        let found = try finding(file, extra ?? [], settings)
        let other = try finding(file, extra ?? [], settings.with(newInputs: !settings.live.inputs.new))
        let both = settings.live.inputs.new ? (old: other, new: found) : (old: found, new: other)
        let read = "Read \(path.lastPathComponent)" + (list.map { " and \($0.lastPathComponent)" } ?? "") + "."
        return ([read, ""] + sideBySide(old: both.old, new: both.new, inUse: bundled.live.inputs.new) + [""]
            + ["FULL REPORT, \(settings.live.inputs.new ? "NEW" : "OLD") INPUTS", ""] + report(found, settings))
            .joined(separator: "\n")
    }

    /// Each file has all scores so far, so the newest one is enough.
    static func newest(in folder: URL) throws -> URL {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        struct Head: Decodable { var made: Int64 }
        let made = files.filter { $0.lastPathComponent.hasPrefix("mTOR and Apple scores") && $0.pathExtension == "json" }
            .compactMap { url in
                (try? JSONDecoder().decode(Head.self, from: Data(contentsOf: url))).map { (url: url, made: $0.made) }
            }
        guard let last = made.max(by: { $0.made < $1.made }) else {
            throw Compare.Problem("There is no file named \"mTOR and Apple scores\" in \(folder.lastPathComponent).\n\n\(help)")
        }
        return last.url
    }

    static func finding(_ file: AppleFile, _ extra: [AppleScore], _ settings: ScoreSettings) throws -> Finding {
        let scores = AppleScore.joined(file.scores.compactMap(AppleScore.saved), extra)
        guard !scores.isEmpty else { throw Compare.Problem("There is no score of Apple's in the file yet.") }
        var moments: [AppleMoment] = []
        var missing: [AppleMoment.Missing: Int] = [:]
        for score in scores {
            switch AppleMoment.make(score, file, settings) {
            case .success(let moment): moments.append(moment)
            case .failure(let why): missing[why, default: 0] += 1
            }
        }
        let fit = AppleFit(moments, settings)
        let none = AppleFit.Closeness([])
        var found = Finding(
            scores: scores, missing: missing, fit: fit, rule: fit.today, sharesFitted: false, today: none, middle: none,
            fitted: none, isOffered: false, usesNewInputs: settings.live.inputs.new)
        guard !moments.isEmpty else { return found }
        let mine = fit.scores(fit.today)
        found.today = fit.closeness(mine)
        guard fit.days.count >= 3 else { return found }
        found.middle = fit.closeness(fit.middleGuesses())

        var held = fit.heldOut(share: false)
        found.fitted = fit.closeness(held)
        found.rule = fit.fit(fit.all, share: false)
        found.shares = fit.shares(found.rule)
        if fit.days.count >= firstGoal {
            // The share moves only when the scores clearly say so: today's is outside where it most likely is, and on days left
            // out the average gap is no larger for it. The other two measures jump by whole scores, too coarse for this.
            let free = fit.fit(fit.all, share: true)
            let likely = fit.likely(.share, free)
            if !(likely.low...likely.high).contains(fit.today[.share]) {
                let other = fit.heldOut(share: true)
                if fit.closeness(other).gap <= found.fitted.gap + 1e-9 {
                    (held, found.fitted, found.rule, found.sharesFitted) = (other, fit.closeness(other), free, true)
                }
            }
        }
        for day in fit.days {
            func gap(_ ours: [Double]) -> Double {
                fit.closeness(ours).count == 0 ? 0
                    : AppleFit.Closeness(
                        zip(ours, moments).filter { $1.score.day == day }.map { ($0, $1.score) }).gap
            }
            let (new, old) = (gap(held), gap(mine))
            if new < old - 1e-9 { found.nearer += 1 } else if new > old + 1e-9 { found.further += 1 }
        }
        found.isOffered =
            found.fitted.gap < found.today.gap - 1e-9 && !found.fitted.isWorse(than: found.today)
            && found.fitted.gap < found.middle.gap && found.nearer > found.further
        return found
    }

    // MARK: What it prints

    /// How close the old and the new inputs come on the same scores.
    static func sideBySide(old: Finding, new: Finding, inUse: Bool) -> [String] {
        var lines = ["OLD AND NEW INPUTS. In use: \(inUse ? "new" : "old").", "", row(["", "Average gap", "Within 1", "Same range"])]
        func add(_ name: String, _ one: AppleFit.Closeness) {
            guard one.count > 0 else { return }
            lines.append(row([name, String(format: "%.2f", one.gap), share(one.within, one.count), share(one.sameRange, one.count)]))
        }
        add("Old, today's weights", old.today)
        add("New, today's weights", new.today)
        add("Old, fitted weights", old.fitted)
        add("New, fitted weights", new.fitted)
        guard lines.count > 3 else { return [lines[0], "No score can be used yet."] }
        if new.fit.sleepNights > 0 {
            lines.append(
                String(
                    format: "Against Apple's sleep score, on average: Sleep is %.1f points off, the new sleep score %.1f.",
                    old.fit.sleepGaps().today, new.fit.sleepGaps().today))
        }
        return lines + ["Fitted: each day judged by a fit that did not see it. A few days can put either one ahead by chance."]
    }

    static func report(_ found: Finding, _ settings: ScoreSettings) -> [String] {
        let fit = found.fit
        let used = fit.moments.count
        var lines = ["Private: these numbers are from your health readings. Do not paste them in a task or a pull request.", ""]
        lines.append(
            "\(plural(found.scores.count, "score")) on \(plural(found.days, "day")). \(used) can be used, on \(plural(fit.days.count, "day")).")
        for why in AppleMoment.Missing.allCases {
            if let count = found.missing[why] { lines.append("  \(count) left out: \(why.rawValue).") }
        }
        let short = fit.moments.count { $0.daysNotInFile > 0 }
        if short > 0 {
            lines.append(
                "  \(short) of those used \(short == 1 ? "rests" : "rest") on a short history: the file does not have all \(settings.live.usual.days) days before. Our side can differ there from what the watch showed.")
        }
        lines.append(goals(fit.days.count))
        guard fit.days.count >= 3 else {
            return lines + ["", "It takes 3 days that can be used to fit anything. Log a few more and run this again."]
        }

        lines += ["", "HOW CLOSE, each day judged by a fit that did not see it", ""]
        lines.append(row(["", "Average gap", "Within 1", "Same range"]))
        for (name, one) in [("Today's weights", found.today), ("Fitted weights", found.fitted), ("Always the middle", found.middle)] {
            lines.append(row([name, String(format: "%.2f", one.gap), share(one.within, one.count), share(one.sameRange, one.count)]))
        }
        lines.append(
            "The fit came nearer than today's weights on \(found.nearer) of \(plural(fit.days.count, "day")), and less near on \(found.further). Ranges: 0-1, 2-4, 5-7, 8-10.")
        if let off = shown(fit) {
            lines.append(String(format: "Today's weights, worked out again here, are %.1f from what the watch showed then, on average.", off))
        }

        lines += [""] + sleep(found) + marks(found)
        lines += [""] + weights(found, settings)
        lines += [""] + sure(found)
        return lines + [""] + kinds(found)
    }

    private static func goals(_ days: Int) -> String {
        if days >= goal { return "Goal of \(goal) days reached." }
        let left = "\(days) of \(goal) days"
        return days >= firstGoal
            ? "\(left). Past the first mark of \(firstGoal)."
            : "\(left), and of the first mark of \(firstGoal). THIS IS A FIRST TUNING. It does not settle the rule."
    }

    /// How far today's weights are here from the number that the watch showed at the time, in Apple's points.
    private static func shown(_ fit: AppleFit) -> Double? {
        let gaps = zip(fit.scores(fit.today), fit.moments).compactMap { ours, moment in
            moment.score.shown.map { abs(ours.rounded() - $0 / 10) }
        }
        return gaps.isEmpty ? nil : gaps.reduce(0, +) / Double(gaps.count)
    }

    private static func sleep(_ found: Finding) -> [String] {
        let nights = found.fit.sleepNights
        guard nights >= 4 else {
            return ["Sleep: \(plural(nights, "night")) with Apple's sleep score. It takes 4 to fit ours to it."]
        }
        let gaps = found.fit.sleepGaps()
        guard !found.usesNewInputs else {
            return [String(format: "The new sleep score against Apple's, \(nights) nights: %.1f points off. It has no weights to fit.", gaps.today)]
        }
        let kept = found.rule.sleep == found.fit.today.sleep ? " Today's weights stay." : ""
        return [
            String(
                format: "Sleep against Apple's sleep score, \(nights) nights: %.1f points off by today's weights, %.1f fitted.\(kept)",
                gaps.today, gaps.fitted)
        ]
    }

    private static func marks(_ found: Finding) -> [String] {
        let parts = found.fit.parts(found.rule)
        let names: [(String, KeyPath<AppleMarks, AppleMarks.Mark?>)] = [
            ("Fitness", \.activity), ("Vitals", \.vitals), ("Sleep", \.sleep),
        ]
        let from = -found.fit.lowering
        return names.enumerated().compactMap { n, name in
            let told = zip(parts, found.fit.moments).compactMap { part, moment -> Bool? in
                let mark = moment.score.marks[keyPath: name.1]
                return mark == .lowering ? part[n] <= from : mark == .raising ? part[n] > from : nil
            }
            return told.isEmpty ? nil : "\(name.0): on the same side as Apple's mark in \(told.count { $0 }) of \(told.count)."
        }
    }

    private static func weights(_ found: Finding, _ settings: ScoreSettings) -> [String] {
        guard found.isOffered else {
            return ["WEIGHTS: none to offer. On days it had not seen, the fit was not better in every way than today's weights, or did not beat a fixed guess."]
        }
        let (rule, today, fit) = (found.rule, found.fit.today, found.fit)
        var lines = ["WEIGHTS TO TRY, in scores.json. Nothing was changed.", ""]
        lines.append(row(["", "Today", "Fitted", "Most likely"]))
        func add(_ name: String, _ number: AppleFit.Number, _ value: (Double) -> Double = { $0 }) {
            let likely = fit.likely(number, rule)
            lines.append(
                row([name, number2(value(today[number])), number2(value(rule[number])),
                    "\(number2(value(likely.low))) to \(number2(value(likely.high)))"]))
        }
        add("live.base", .base)
        add("live.raise", .raise)
        add("live.penalties.activity", .activity)
        add("live.penalties.vitals", .vitals)
        add("live.penalties.sleep", .sleep)
        if found.sharesFitted { add("live.share", .share) }
        add("live.activity.worstAtUsuals", .activityStep) { settings.live.activity.worstAtUsuals * AppleMoment.steps.at($0) }
        add("live.sleep.worstUnder", .sleepStep) { settings.live.sleep.worstUnder * AppleMoment.steps.at($0) }
        if found.usesNewInputs {
            add("live.inputs.vitals.offWidth", .vitalsStep) { settings.live.inputs.vitals.offWidth * AppleMoment.steps.at($0) }
        }
        add("live.vitals, other full, times", .vitalsStep) { AppleMoment.steps.at($0) }
        // Only the way from its free spreads to full is fitted, so it is given as the number to put there.
        let heart = settings.live.vitals.dayHeart
        add("live.vitals.dayHeart.full", .vitalsStep) { heart.spare + (heart.full - heart.spare) * AppleMoment.steps.at($0) }
        lines.append("On made-up scores the true number was in the most likely range about 3 times in 4.")
        if !found.sharesFitted { lines.append("live.share stays at \(number2(today[.share])).") }
        if rule.sleep != today.sleep {
            for (name, path) in [("sleep.lateTakes", \SleepWeights.late), ("sleep.brokenTakes", \.broken)] {
                lines.append(row([name, number2(today.sleep[keyPath: path]), number2(rule.sleep[keyPath: path]), ""]))
            }
            lines.append("The two under sleep also change the Sleep score on Today, and the morning ATP a little.")
        }
        return lines
    }

    /// In plain words, how far to trust it.
    static func sure(_ found: Finding) -> [String] {
        guard let shares = found.shares else { return [] }
        func percent(_ chance: Double) -> String { "\(Int((chance * 100).rounded()))%" }
        let days = found.fit.days.count
        var lines = [
            "HOW SURE: \(sureness(found).rawValue)",
            "How Apple puts low parts together: only the worst counts \(percent(shares.worstOnly)), the worst leads \(percent(shares.worstLeads)), close to a plain sum \(percent(shares.sum)).",
        ]
        if !found.isOffered {
            lines.append("No weights are offered, so that is a hint only and the share stays at \(number2(found.fit.today[.share])).")
        } else if days < firstGoal {
            lines.append("With \(plural(days, "day")) that is a hint only, so the share stays at \(number2(found.fit.today[.share])).")
        } else if !found.sharesFitted {
            lines.append("The scores do not clearly ask for another share, so it stays at \(number2(found.fit.today[.share])).")
        }
        return lines
    }

    enum Sureness: String {
        case none = "not sure. The scores do not support any weights yet."
        case first = "not sure. A first tuning, on few days."
        case some = "fairly sure of the size of the weights, not of how low parts add up."
        case fair = "fairly sure of the weights and of how low parts add up."
        case sure = "sure of the weights and of how low parts add up."
    }

    static func sureness(_ found: Finding) -> Sureness {
        let (days, best) = (found.fit.days.count, found.shares?.best ?? 0)
        // A fit that fails on days left out says nothing, however many days there are.
        if !found.isOffered { return .none }
        if days < firstGoal { return .first }
        // With a likelier way than the one the weights keep, it is not known.
        if best < 0.75 || !found.sharesFitted && best != found.shares?.worstLeads { return .some }
        return days >= goal && best >= 0.9 ? .sure : .fair
    }

    /// Which kinds of day there are too few of. Apple's marks tell, and without them our own parts do.
    static func kinds(_ found: Finding) -> [String] {
        let least = 3
        let parts = found.fit.parts(found.rule)
        var days: [String: Set<String>] = [:]
        for (part, moment) in zip(parts, found.fit.moments) {
            let marks = moment.score.marks
            let low = [marks.activity, marks.vitals, marks.sleep].enumerated().map { n, mark in
                mark.map { $0 == .lowering } ?? (part[n] <= -found.fit.lowering)
            }
            var kinds = ["Apple at \(["0-1", "2-4", "5-7", "8-10"][AppleFit.range(moment.score.value)])"]
            if low.count(where: \.self) >= 2 { kinds.append(two) }
            for (n, name) in ["Fitness", "Vitals", "Sleep"].enumerated() where low[n] { kinds.append("\(name) lowering") }
            if !low.contains(true) { kinds.append("nothing lowering") }
            if let since = moment.sinceWorkout, since <= 60 { kinds.append("a score within an hour after a workout") }
            if moment.hour >= 20 { kinds.append("a score after 8 PM") }
            if moment.napped { kinds.append("a score after a nap") }
            for kind in kinds { days[kind, default: []].insert(moment.score.day) }
        }
        let wanted = [
            two, "Sleep lowering", "Vitals lowering", "Fitness lowering", "nothing lowering", "Apple at 0-1", "Apple at 2-4",
            "Apple at 5-7", "Apple at 8-10", "a score within an hour after a workout", "a score after 8 PM", "a score after a nap",
        ]
        let few = wanted.filter { (days[$0]?.count ?? 0) < least }
        guard !few.isEmpty else { return ["KINDS OF DAY: at least \(least) of each."] }
        return ["KINDS OF DAY STILL MISSING, under \(least) days each. The first tells most. Do not cause a bad day, only log on one."]
            + few.map { "  \($0): \(plural(days[$0]?.count ?? 0, "day"))" }
    }

    private static let two = "two or more parts lowering at once"

    private static func plural(_ count: Int, _ word: String) -> String { "\(count) \(word)\(count == 1 ? "" : "s")" }
    private static func share(_ part: Int, _ of: Int) -> String {
        "\(part) of \(of) (\(of == 0 ? 0 : Int((Double(part) / Double(of) * 100).rounded()))%)"
    }
    private static func number2(_ value: Double) -> String { String(format: "%.2f", value) }
    private static func row(_ cells: [String]) -> String {
        zip(cells, [32, 14, 16, 16]).map { $0.padding(toLength: max($1, $0.count), withPad: " ", startingAt: 0) }.joined()
            .replacing(/\s+$/, with: "")
    }
}
