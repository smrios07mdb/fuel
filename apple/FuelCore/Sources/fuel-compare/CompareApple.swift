import Foundation
import FuelCore

/// Apple's Readiness as he logged it, beside the live ATP at that moment, from the file that Settings on the iPhone
/// shares (`docs/body.md`, "Apple's score beside ours"). Both run from 0 to 10 and have the same four ranges, so "same
/// range" is counted with those and never with the morning ATP's three bands.
extension Compare {
    /// What is read of the shared file. The readings in it are for the fit, and are passed over here.
    private struct Shared: Decodable {
        var format: String
        var timeZone: String?
        var scores: [Entry]
    }

    /// One of Apple's scores with our live number then, both on 0 to 10.
    struct Pair: Equatable {
        var at: Int64
        var apple, ours: Double
    }

    /// The scores that have a live number of ours, oldest first. Ours counts as a tenth of itself, as it does in Settings.
    static func pairs(_ scores: [Entry]) -> [Pair] {
        scores.sorted { $0.at < $1.at }.compactMap { one in
            guard let apple = one.score, let ours = one.ours?.value else { return nil }
            return Pair(at: one.at, apple: Double(apple), ours: ours / 10)
        }
    }

    /// Which of the live number's ranges a score on 0 to 10 is in, 0 for the highest. A score between two whole numbers
    /// goes by the whole number it shows as.
    static func range(of score: Double, _ ranges: [ScoreSettings.Live.Range]) -> Int {
        ranges.firstIndex { score.rounded() >= Double($0.from) } ?? ranges.count
    }

    /// On how many of the scores the two are in the same of the four ranges.
    static func sameRange(_ pairs: [Pair], _ ranges: [ScoreSettings.Live.Range]) -> Int {
        pairs.count { range(of: $0.apple, ranges) == range(of: $0.ours, ranges) }
    }

    /// Each score with ours, then the averages and the count of the same range.
    static func appleTable(_ scores: [Entry], ranges: [ScoreSettings.Live.Range], timeZone: TimeZone) -> String {
        let pairs = pairs(scores)
        guard !pairs.isEmpty else {
            return "\(scores.count) of Apple's scores, and none has a live \(BodyScores.name) of ours to compare with."
        }
        func pad(_ text: String, _ width: Int) -> String {
            String(repeating: " ", count: max(0, width - text.count)) + text
        }
        func word(_ score: Double) -> String {
            let index = range(of: score, ranges)
            return ranges.indices.contains(index) ? ranges[index].word : "-"
        }
        let clock = DateFormatter()
        (clock.locale, clock.timeZone, clock.dateFormat) = (Locale(identifier: "en_US_POSIX"), timeZone, "yyyy-MM-dd HH:mm")
        let wide = max(7, (ranges.map(\.word.count).max() ?? 0) + 2)
        var lines = [
            "Both on 0 to 10. The ranges are the live \(BodyScores.name)'s own: "
                + ranges.reversed().enumerated().map { n, range in
                    let to = n == ranges.count - 1 ? 10 : ranges.reversed()[n + 1].from - 1
                    return "\(range.word) \(range.from) to \(to)"
                }.joined(separator: ", ") + ".",
            pad("When", 16) + pad("Apple", 7) + pad("range", wide) + pad("ours", 7) + pad("range", wide) + pad("gap", 7),
        ]
        for pair in pairs {
            // Rounded as the range is, a half up: 4.5 prints as 5 beside Steady, never as 4.
            let (apple, ours) = (pair.apple.rounded(), pair.ours.rounded())
            let when = clock.string(from: Date(timeIntervalSince1970: Double(pair.at) / 1000))
            lines.append(
                when + pad(String(format: "%.0f", apple), 7) + pad(word(pair.apple), wide)
                    + pad(String(format: "%.0f", ours), 7) + pad(word(pair.ours), wide)
                    + pad(String(format: "%+.0f", ours - apple), 7))
        }
        let count = Double(pairs.count)
        let gaps = pairs.map { $0.ours - $0.apple }
        let same = sameRange(pairs, ranges)
        let scored = pairs.count == 1 ? "score" : "scores"
        lines += [
            "",
            String(
                format: "Live \(BodyScores.name): average gap %.1f over \(pairs.count) \(scored). Ours minus Apple's is %+.1f on average.",
                gaps.reduce(0) { $0 + abs($1) } / count, gaps.reduce(0, +) / count),
            "Live \(BodyScores.name): same range on \(same) of \(pairs.count) \(scored) (\(Int((Double(same) / count * 100).rounded()))%).",
        ]
        if pairs.count < scores.count {
            let more = scores.count - pairs.count
            lines.append("\(more) more of Apple's scores \(more == 1 ? "has" : "have") no live number of ours.")
        }
        return lines.joined(separator: "\n")
    }

    /// The file from Settings, Apple Health, "Share": read where it is, and nothing is written.
    static func apple(_ path: URL) throws -> String {
        guard let data = try? Data(contentsOf: path), let shared = try? JSONDecoder().decode(Shared.self, from: data),
            shared.format == "mtor-apple-scores"
        else {
            throw Problem("\(path.lastPathComponent) is not a file of Apple's scores shared from mTOR.\n\n\(help)")
        }
        let zone = shared.timeZone.flatMap(TimeZone.init(identifier:)) ?? .current
        return appleTable(shared.scores, ranges: try ScoreSettings.bundled().live.ranges, timeZone: zone)
    }
}
