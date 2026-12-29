import Foundation
import FuelCore

/// The daily scores of an old band, from its history export, beside ours. Only for tuning, and only on the Mac: the
/// export is private, so it is read where it is and nothing is written anywhere.
enum Compare {
    struct Problem: Error, CustomStringConvertible {
        let description: String
        init(_ description: String) { self.description = description }
    }

    struct Old: Equatable {
        var day: String
        var sleep, ready, load: Double?
    }

    /// The names each column can have, in lower case. The first one found counts.
    private static let dayNames = ["date", "day", "wake onset", "wake time"]
    private static let startNames = ["cycle start time"]
    private static let sleepNames = ["sleep", "sleep %", "sleep score", "sleep performance %"]
    private static let readyNames = ["ready", "ready %", "readiness", "recovery", "recovery %", "recovery score %"]
    private static let loadNames = ["load"]
    /// Strain runs from 0 to 21, as Load does.
    private static let strainNames = ["strain", "day strain"]

    /// One row a day, oldest first. Where a day has more than one, the first with a score counts for that score.
    static func old(_ csv: String) throws -> [Old] {
        let lines = fields(csv)
        guard let header = lines.first?.map({ $0.trimmingCharacters(in: .whitespaces).lowercased() }) else {
            throw Problem("The history export is empty.")
        }
        func column(_ names: [String]) -> Int? { names.compactMap { header.firstIndex(of: $0) }.first }
        let (day, start) = (column(dayNames), column(startNames))
        let (sleep, ready) = (column(sleepNames), column(readyNames))
        let (load, strain) = (column(loadNames), column(strainNames))
        guard day != nil || start != nil else { throw Problem("The history export has no column with the day.") }
        guard [sleep, ready, load, strain].contains(where: { $0 != nil }) else {
            throw Problem("The history export has no column with a sleep, recovery or strain score.")
        }

        var days: [String: Old] = [:]
        for (n, line) in lines.enumerated().dropFirst() where line.contains(where: { !$0.isEmpty }) {
            func text(_ column: Int?) -> String? {
                guard let column, column < line.count else { return nil }
                let text = line[column].trimmingCharacters(in: .whitespaces)
                return text.isEmpty ? nil : text
            }
            func number(_ column: Int?) throws -> Double? {
                guard let text = text(column) else { return nil }
                guard let number = Double(text.hasSuffix("%") ? String(text.dropLast()) : text), number.isFinite else {
                    // The row, never the value: what is printed can end up in a task.
                    throw Problem("Row \(n + 1) of the history export has a score that is not a number.")
                }
                return number
            }
            guard let k = text(day).map(key) ?? text(start).map(wakeDay) else { continue }
            guard let k else {
                throw Problem("Row \(n + 1) of the history export has a date that does not start as 2030-01-31.")
            }
            var old = days[k] ?? Old(day: k)
            let ours = try number(load) ?? number(strain)
            old.sleep = try old.sleep ?? number(sleep)
            old.ready = try old.ready ?? number(ready)
            old.load = old.load ?? ours
            days[k] = old
        }
        return days.values.sorted { $0.day < $1.day }
    }

    private static func key(_ text: String) -> String? {
        let k = String(text.prefix(10))
        return k.wholeMatch(of: /\d{4}-\d{2}-\d{2}/) == nil ? nil : k
    }

    /// The band starts a day when he falls asleep, which is most often the evening before. Half a day later it is
    /// the day he woke up, as ours are named.
    private static func wakeDay(_ text: String) -> String? {
        guard key(text) != nil else { return nil }
        let utc = Date.ISO8601FormatStyle(dateSeparator: .dash, dateTimeSeparator: .space, timeZone: .gmt)
        guard let start = try? utc.year().month().day().time(includingFractionalSeconds: false)
            .parse(String(text.prefix(19)))
        else { return key(text) }
        return key(utc.year().month().day().format(start.addingTimeInterval(12 * 3600)))
    }

    /// Comma separated values, with quoted fields, as a list of rows.
    private static func fields(_ csv: String) -> [[String]] {
        var (rows, row, field, quoted): ([[String]], [String], String, Bool) = ([], [], "", false)
        var rest = Substring(csv.hasPrefix("\u{FEFF}") ? String(csv.dropFirst()) : csv)
        while let next = rest.popFirst() {
            if quoted {
                if next != "\"" {
                    field.append(next)
                } else if rest.first == "\"" {
                    field.append(rest.removeFirst())
                } else {
                    quoted = false
                }
            } else if next == "\"" {
                quoted = true
            } else if next == "," {
                row.append(field)
                field = ""
            } else if next.isNewline {
                rows.append(row + [field])
                (row, field) = ([], "")
            } else {
                field.append(next)
            }
        }
        if !row.isEmpty || !field.isEmpty { rows.append(row + [field]) }
        return rows
    }

    /// On how many of the days with both numbers they land in the same band: cut where mTOR cuts Ready, and cut where
    /// the old band coloured its own, red to 33 and green from 67.
    static func matches(_ pairs: [(mine: Double, his: Double)], _ bands: [ScoreSettings.Band]) -> [String] {
        guard !pairs.isEmpty else { return [] }
        func line(_ what: String, _ band: (Double) -> Int) -> String {
            let same = pairs.count { band($0.mine) == band($0.his) }
            let share = Int((Double(same) / Double(pairs.count) * 100).rounded())
            let days = pairs.count == 1 ? "day" : "days"
            return "\(BodyScores.name): same \(what) on \(same) of \(pairs.count) \(days) (\(share)%)."
        }
        return [
            line("mTOR band", { score in bands.firstIndex { score >= Double($0.from) } ?? bands.count }),
            line("colour by the old band's own cut-offs", { $0 >= 67 ? 2 : $0 >= 34 ? 1 : 0 }),
        ]
    }

    /// Both sets of scores a day, then the averages over the days that have both.
    static func table(_ old: [Old], _ ours: [BodyScores.Row], bands: [ScoreSettings.Band]) -> String {
        let rows = Dictionary(ours.map { ($0.k, $0) }) { first, _ in first }
        func text(_ value: Double?, _ places: Int, sign: Bool = false) -> String {
            pad(value.map { String(format: sign ? "%+.\(places)f" : "%.\(places)f", $0) } ?? "-", 7)
        }
        func pad(_ text: String, _ width: Int) -> String {
            String(repeating: " ", count: max(0, width - text.count)) + text
        }
        var lines = [
            "              Sleep, %               ATP, %                 Load, 0 to 21",
            "Day        " + String(repeating: pad("ours", 7) + pad("band", 7) + pad("gap", 7) + "  ", count: 3),
        ]
        let scores: [(name: String, places: Int, ours: (BodyScores.Row) -> Double?, old: (Old) -> Double?)] = [
            ("Sleep", 0, \.sleep, \.sleep), (BodyScores.name, 0, \.ready, \.ready), ("Load", 1, \.load, \.load),
        ]
        var gaps = [[Double]](repeating: [], count: scores.count)
        var ready: [(mine: Double, his: Double)] = []
        for day in old {
            var line = day.day + " "
            for (n, score) in scores.enumerated() {
                let (mine, his) = (rows[day.day].flatMap(score.ours), score.old(day))
                let gap = mine.flatMap { mine in his.map { mine - $0 } }
                if let gap { gaps[n].append(gap) }
                line += text(mine, score.places) + text(his, score.places) + text(gap, score.places, sign: true) + "  "
            }
            lines.append(line)
        }
        for day in old {
            if let mine = rows[day.day]?.ready, let his = day.ready { ready.append((mine, his)) }
        }
        lines.append("")
        for (n, score) in scores.enumerated() {
            let gaps = gaps[n]
            guard !gaps.isEmpty else {
                lines.append("\(score.name): no day has both scores.")
                continue
            }
            let count = Double(gaps.count)
            let size = gaps.reduce(0) { $0 + abs($1) } / count
            let lean = gaps.reduce(0, +) / count
            lines.append(
                String(
                    format: "\(score.name): average gap %.1f over \(gaps.count) \(gaps.count == 1 ? "day" : "days"). Ours minus the band's is %+.1f on average.",
                    size, lean))
            if score.name == BodyScores.name { lines += matches(ready, bands) }
        }
        return lines.joined(separator: "\n")
    }

    static let help = """
        Prints mTOR's Sleep, ATP and Load beside the daily scores of an old band, with the average gaps and on how
        many days the two ATP numbers land in the same band.

        1. Unlock the iPhone, connect it, and copy mTOR's data to a folder outside any repository:
           xcrun devicectl device copy from --device <name of the iPhone> --domain-type appDataContainer \\
             --domain-identifier io.github.smrios07mdb.fuel \\
             --source "Library/Application Support/Fuel" --destination <folder>
        2. swift run --package-path apple/FuelCore fuel-compare <history export.csv> <folder>

        Tune the numbers in apple/FuelCore/Sources/FuelCore/scores.json and run step 2 again.

        With one file, it prints Apple's Readiness scores as logged on the watch beside the live ATP at that moment,
        with the average gap and on how many scores the two are in the same of the live ATP's four ranges:

        1. On the iPhone, in Settings, Apple Health, share the file with Apple's scores to a folder outside any repository.
        2. swift run --package-path apple/FuelCore fuel-compare <shared file.json>

        To fit the live ATP's rule to Apple's Readiness instead: fuel-compare apple
        """

    static func run(_ arguments: [String], calendar: Calendar = HealthDays.calendar()) throws -> String {
        guard arguments.count == 1 || arguments.count == 2 else { throw Problem(help) }
        let paths = arguments.map { URL(filePath: $0).standardizedFileURL.resolvingSymlinksInPath() }
        for path in paths where isInRepository(path) {
            throw Problem("\(path.lastPathComponent) is inside a git repository. Keep private data outside, then run again.")
        }
        if paths.count == 1 { return try apple(paths[0]) }
        guard FileManager.default.fileExists(atPath: paths[1].appending(path: "Body").path) else {
            throw Problem("The folder has no Body folder in it. Copy mTOR's data from the iPhone first.\n\n\(help)")
        }
        guard FileManager.default.fileExists(atPath: paths[1].appending(path: FileStore.dataFile).path) else {
            // Load would be worked out without the logged sets and the age, and not look wrong.
            throw Problem(
                "The folder has no \(FileStore.dataFile) in it. Copy all of mTOR's data from the iPhone first.\n\n\(help)")
        }
        let store = BodyStore(folder: paths[1])
        guard try store.readUntil() != nil, try !store.updating() else {
            // Records from before a change of the rules lack what the scores now need, and Ready would stay empty.
            throw Problem(
                "The readings in the folder are from an older mTOR. Install the new one, open it, wait until Settings, Apple Health shows the scores, then copy again.\n\n\(help)")
        }
        let old = try old(String(contentsOf: paths[0], encoding: .utf8))
        guard let from = old.first.flatMap({ HealthDays.start(of: $0.day, calendar: calendar) }),
            let through = old.last.flatMap({ HealthDays.start(of: $0.day, calendar: calendar) })
        else { throw Problem("The history export has no day that can be read.") }
        let settings = try ScoreSettings.bundled()
        let ours = try BodyScores.rows(
            folder: paths[1], from: from, through: through, settings: settings, calendar: calendar)
        return table(old, ours, bands: settings.ready.bands)
    }

    static func isInRepository(_ url: URL) -> Bool {
        var folder = url
        while folder.path != "/" {
            if FileManager.default.fileExists(atPath: folder.appending(path: ".git").path) { return true }
            folder.deleteLastPathComponent()
        }
        return false
    }
}
