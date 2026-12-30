import Foundation

/// The one line under Tor on the watch's Body screen: why the live ATP last changed (`docs/body.md`, "Why the live number
/// changed"). It names the cause and the points, with no advice. The watch app and the face part both work it out after
/// each read and keep it in one small file, since a workout's points are the fall since the last look before it began.
public struct LiveWhy: Codable, Equatable, Sendable {
    public static let file = "live-why.json"

    public struct Line: Codable, Equatable, Sendable {
        /// As on the screen: "Lifting saved. 7 spent".
        public var words: String
        /// As VoiceOver says it: "Lifting saved. 7 points spent".
        public var spoken: String
    }

    /// The watch's number from one time on, milliseconds since 1970.
    struct Look: Codable, Equatable, Sendable {
        var at, shown: Double
        /// What the hours up took then, and the day's heart rate reading. Nil from an app before they were kept.
        var late, dayHeart: Double?
    }

    /// No more looks than this are kept. The oldest go first.
    static let most = 300

    /// The day of the live number it is about. Another day's says nothing.
    var day: String
    /// The watch's number through the day: one for each look at which it, or what a look keeps with it, had changed,
    /// oldest first.
    var looks: [Look]
    /// The end of the newest saved workout that was seen, milliseconds since 1970.
    var trained: Double?
    /// Hours asleep in the naps that were seen.
    var napped = 0.0
    /// Whether the day's heart rate had run far over his usual.
    var heart = false
    /// The words about the hours up past his usual, as they last were.
    var late: String?
    public var line: Line?

    // MARK: The words

    /// "45 min", "1 hour", "1.5 hours": to 5 minutes under an hour, then in half hours that are over.
    static func span(_ hours: Double) -> (words: String, spoken: String) {
        let minutes = Int((hours * 12).rounded()) * 5
        guard minutes >= 60 else { return ("\(minutes) min", "\(minutes) minutes") }
        let halves = minutes / 30
        let words = halves == 2 ? "1 hour" : halves % 2 == 0 ? "\(halves / 2) hours" : "\(halves / 2).5 hours"
        return (words, words)
    }

    /// "Nap, 1 hour. 15 back", with the cause and then what the points did.
    private static func line(_ cause: (words: String, spoken: String), _ points: Double, _ did: String) -> Line {
        let n = Int(points.rounded())
        return Line(words: "\(cause.words). \(n) \(did)", spoken: "\(cause.spoken). \(n) \(n == 1 ? "point" : "points") \(did)")
    }

    /// Nil while the hours up cost under a point.
    static func late(_ live: LiveReady) -> Line? {
        let points = (live.late * 10).rounded()
        guard points >= 1 else { return nil }
        let span = span(live.seen.lateHours)
        return line(("Up \(span.words) past your usual", "Up \(span.spoken) past your usual"), points, "off")
    }

    /// Nil with no nap, and for one that gives back under a point.
    static func nap(_ live: LiveReady) -> Line? {
        guard live.seen.napped > 0, live.seen.napBack.rounded() >= 1 else { return nil }
        let span = span(live.seen.napped)
        return line(("Nap, \(span.words)", "Nap, \(span.spoken)"), live.seen.napBack, "back")
    }

    /// It has no points: the fall is in the number, and it holds for the day.
    static func heart(_ live: LiveReady) -> Line? {
        live.seen.heartHours.map {
            let words = "Heart rate far over your usual for \($0) \($0 == 1 ? "hour" : "hours")"
            return Line(words: words, spoken: words)
        }
    }

    /// What the day starts from: the part that leads when one lowers the number, else how Sleep was. Nil when neither is
    /// known.
    static func start(_ live: LiveReady, _ rules: ScoreSettings.Live) -> Line? {
        let parts = [
            (live.sleep, rules.penalties.sleep, "Sleep under your usual. Sleep leads"),
            (live.vitals, rules.penalties.vitals, "Night readings off. Vitals lead"),
            (live.activity, rules.penalties.activity, "Hard days behind you. Activity leads"),
        ]
        // Of two that take as much, the first here.
        let lowest = parts.filter { $0.0.mark == .lowering }.enumerated().max {
            (-$0.element.0.number * $0.element.1, -$0.offset) < (-$1.element.0.number * $1.element.1, -$1.offset)
        }?.element
        let words =
            lowest?.2
            ?? live.sleep.mark.map { $0 == .raising ? "Sleep over your usual" : "Sleep near your usual" }
        return words.map { Line(words: $0, spoken: $0) }
    }

    // MARK: From one look to the next

    /// The line after a look at `live`, at `now`. `kept` is what the last look left, nil for none.
    static func next(_ kept: LiveWhy?, _ live: LiveReady, _ rules: ScoreSettings.Live, now: Date = .now) -> LiveWhy {
        let (seen, late) = (live.seen, late(live))
        let at = now.timeIntervalSince1970 * 1000
        let dayHeart = live.vitals.readings["dayHeart"] ?? 0
        let look = Look(at: at, shown: live.shown, late: live.late, dayHeart: dayHeart)
        var new = LiveWhy(
            day: live.day, looks: [look], trained: seen.trained?.end, napped: seen.napped,
            heart: seen.heartHours != nil, late: late?.words)
        guard let kept, kept.day == live.day else {
            // The first look of the day. What a workout before it took is not known, so it has no line.
            new.line = late ?? heart(live) ?? nap(live) ?? start(live, rules)
            return new
        }
        new.line = kept.line
        // A clock set back must leave them in order.
        let before = kept.looks.filter { $0.at < at }
        let same = before.last.map { ($0.shown, $0.late, $0.dayHeart) == (look.shown, look.late, look.dayHeart) } == true
        new.looks = Array((same ? before : before + [look]).suffix(most))
        // In this order: of two that came between two looks, the later one here is the one that goes on moving.
        // A workout in another app lowers the number while it is under way, at each look. So its points are counted from
        // the last look before it began, not from the last look. With no look before it they are not known.
        // The hours up and the heart rate have lines of their own: the number now is taken with what they were then.
        if let workout = seen.trained, workout.end > kept.trained ?? 0,
            let start = kept.looks.last(where: { $0.at <= workout.start })
        {
            let then = live.shown(late: start.late ?? live.late, dayHeart: start.dayHeart ?? dayHeart, rules)
            if start.shown - then >= 1 {
                new.line = line(("\(workout.name) saved", "\(workout.name) saved"), start.shown - then, "spent")
            }
        }
        if seen.napped > kept.napped, let nap = nap(live) { new.line = nap }
        if !kept.heart, let heart = heart(live) { new.line = heart }
        if let late, late.words != kept.late { new.line = late }
        return new
    }

    // MARK: Kept on the watch

    private static func kept(in folder: URL) -> LiveWhy? {
        (try? Files.read(folder.appending(path: file))).flatMap { $0 }
            .flatMap { try? JSONDecoder().decode(LiveWhy.self, from: $0) }
    }

    /// Call after each read, with the number it gave. The app and the face part both do: either may be the one that sees
    /// a change.
    public static func note(_ live: LiveReady?, in folder: URL?, settings: ScoreSettings, now: Date = .now) {
        guard let live, let folder else { return }
        let kept = kept(in: folder)
        let new = next(kept, live, settings.live, now: now)
        guard new != kept, let data = try? JSONEncoder().encode(new) else { return }
        try? Files.writeApart(data, to: folder.appending(path: file))
    }

    /// The line to show under `live`. Nil with no live number, and when what is kept is of another day.
    public static func line(for live: LiveReady?, in folder: URL?) -> Line? {
        guard let live, let folder, let kept = kept(in: folder), kept.day == live.day else { return nil }
        return kept.line
    }
}
