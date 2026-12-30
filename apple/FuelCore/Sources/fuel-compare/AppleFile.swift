import Foundation
import FuelCore

/// The file that Settings on the phone shares (`AppleShare` in FuelCore), as it is read back here.
struct AppleFile: Decodable {
    struct Lifting: Decodable {
        var start, end: Double
    }

    var format: String
    var version: Int
    var timeZone: String
    var scores: [Entry]
    var days: [BodyDays.Day]
    var daily: [BodyScores.Row]
    var lifting: [Lifting]
    var sets: [Double]
    var age: Double?

    init(_ data: Data) throws {
        struct Head: Decodable { var format: String?, version: Int? }
        guard let head = try? JSONDecoder().decode(Head.self, from: data), head.format == "mtor-apple-scores" else {
            throw Compare.Problem("This is not the file that mTOR shares from Settings, Apple Health.")
        }
        guard head.version == 1, let file = try? JSONDecoder().decode(AppleFile.self, from: data) else {
            throw Compare.Problem("This file is from another version of mTOR. Update this repository and mTOR, then share it again.")
        }
        // The file's daily Loads, which the usual and the recent days come from, are by the rule of the app that made
        // it. The Load of the day itself is worked out here. Two rules would be two scales in one number.
        struct Made: Decodable {
            struct Rules: Decodable { var load: ScoreSettings.Load }
            var rules: Rules
        }
        guard let made = try? JSONDecoder().decode(Made.self, from: data), let mine = try? ScoreSettings.bundled().load,
            made.rules.load == mine
        else {
            throw Compare.Problem(
                "This file was made with another Load rule than this repository has, so its usual Loads are on another scale. "
                    + "Update this repository and mTOR on the iPhone, then share the file again.")
        }
        self = file
    }

    /// The clock a day was lived by: the phone's, or on a day elsewhere the one whose midnight its readings were filed by.
    func clock(of k: String) -> Calendar {
        let home = HealthDays.calendar(TimeZone(identifier: timeZone) ?? .current)
        guard let start = days.first(where: { $0.k == k })?.start, let own = HealthDays.start(of: k, calendar: home),
            own.timeIntervalSince1970 * 1000 != start, let utc = HealthDays.start(of: k, calendar: HealthDays.calendar(.gmt)),
            let zone = TimeZone(secondsFromGMT: Int(utc.timeIntervalSince1970 - start / 1000))
        else { return home }
        return HealthDays.calendar(zone)
    }
}

/// One of Apple's scores, from the watch or from the plain list.
struct AppleScore: Equatable {
    var day: String
    var at: Date
    var value: Double
    /// Written with a decimal. A whole number can be anything that rounds to it.
    var exact = false
    var marks = AppleMarks()
    var sleepScore: Double?
    /// The live ATP that the watch showed then, 0 to 100.
    var shown: Double?

    /// What Apple's own number can have been.
    var range: ClosedRange<Double> { exact ? value - 0.05...value + 0.05 : value - 0.5...value + 0.5 }

    static func saved(_ entry: Entry) -> AppleScore? {
        guard entry.kind == .apple, entry.of == nil, let score = entry.score else { return nil }
        return AppleScore(
            day: entry.day, at: Date(timeIntervalSince1970: Double(entry.at) / 1000), value: Double(score),
            marks: entry.marks ?? AppleMarks(), sleepScore: entry.sleepScore.map(Double.init), shown: entry.ours?.value)
    }

    /// The plain list: a day, a time and a score on each line, such as "2030-01-31 7:30 AM 6.5". Commas and tabs are as
    /// good as spaces. An empty line and one that starts with # are passed over.
    static func list(_ text: String, clock: (String) -> Calendar) throws -> [AppleScore] {
        try text.split(omittingEmptySubsequences: false, whereSeparator: \.isNewline).enumerated().compactMap { n, line in
            let words = line.split { $0.isWhitespace || $0 == "," || $0 == "\u{FEFF}" }.map(String.init)
            guard let first = words.first, !first.hasPrefix("#") else { return nil }
            // The line, never what it says: what is printed can end up in a task.
            let bad = Compare.Problem(
                "Line \(n + 1) of the list is not a day, a time and a score from 0 to 10, such as: 2030-01-31 7:30 AM 6.5")
            var rest = words.dropFirst()
            let calendar = clock(first)
            guard first.wholeMatch(of: /\d{4}-\d{2}-\d{2}/) != nil, let midnight = HealthDays.start(of: first, calendar: calendar),
                HealthDays.key(midnight, calendar) == first,
                let time = rest.popFirst()?.wholeMatch(of: /(\d{1,2}):(\d{2})(?i:(am|pm))?/),
                var hour = Int(time.1), let minute = Int(time.2), minute < 60
            else { throw bad }
            var half = time.3.map { $0.lowercased() }
            if half == nil, let next = rest.first?.lowercased(), ["am", "pm"].contains(next) {
                half = next
                rest.removeFirst()
            }
            if let half {
                guard (1...12).contains(hour) else { throw bad }
                hour = hour % 12 + (half == "pm" ? 12 : 0)
            }
            guard hour < 24, rest.count == 1, let text = rest.first, let value = Double(text), (0...10).contains(value),
                let at = calendar.date(bySettingHour: hour, minute: minute, second: 0, of: midnight)
            else { throw bad }
            return AppleScore(day: first, at: at, value: value, exact: text.contains("."))
        }
    }

    /// Both together, oldest first. One in the list from the same few minutes as a saved one is the same score read twice:
    /// its decimal is taken over and it does not count again.
    static func joined(_ saved: [AppleScore], _ list: [AppleScore]) -> [AppleScore] {
        var all = saved
        for one in list {
            let same = all.firstIndex {
                $0.day == one.day && abs($0.at.timeIntervalSince(one.at)) <= 120 && $0.value.rounded() == one.value.rounded()
            }
            guard let same else {
                all.append(one)
                continue
            }
            if one.exact { (all[same].value, all[same].exact) = (one.value, true) }
        }
        return all.sorted { $0.at < $1.at }
    }
}
