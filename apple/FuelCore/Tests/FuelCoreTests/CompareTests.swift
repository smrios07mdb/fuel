import Foundation
import Testing

@testable import FuelCore
@testable import fuel_compare

// Every row here is made up. The real export is private and never comes near this repository.
@Suite struct CompareTests {
    @Test func aPlainExportIsReadByColumnName() throws {
        let old = try Compare.old("Date,Sleep,Recovery,Load,Note\r\n2030-01-02,80%,61,5.5,\"a, \"\"b\"\"\"\r\n2030-01-01,70,,4,\r\n")
        #expect(
            old == [
                .init(day: "2030-01-01", sleep: 70, ready: nil, load: 4),
                .init(day: "2030-01-02", sleep: 80, ready: 61, load: 5.5),
            ])
    }

    @Test func theBandsOwnColumnsGoByWakeDayAndStrainIsOnOurScale() throws {
        let csv = """
            Cycle start time,Recovery score %,Day Strain,Wake onset,Sleep performance %
            2030-01-01 23:10:00,60,10.5,2030-01-02 07:00:00,85
            2030-01-02 23:30:00,40,21,,
            """
        #expect(
            try Compare.old(csv) == [
                .init(day: "2030-01-02", sleep: 85, ready: 60, load: 10.5),
                .init(day: "2030-01-03", sleep: nil, ready: 40, load: 21),
            ])
    }

    @Test func aBadFileSaysWhichRowAndNeverTheValue() {
        for (csv, says) in [
            ("", "empty"), ("a,b\n1,2", "no column with the day"), ("date,x\n2030-01-01,2", "no column with a sleep"),
            ("date,sleep\n1/2/30,71", "Row 2"), ("date,sleep\n2030-01-01,7x1", "Row 2"),
        ] {
            #expect {
                try Compare.old(csv)
            } throws: { error in
                "\(error)".contains(says) && !"\(error)".contains("7x1") && !"\(error)".contains("1/2/30")
            }
        }
    }

    @Test func theTableHasBothTheGapAndTheAverages() {
        var (a, b) = (BodyScores.Row(k: "2030-01-01"), BodyScores.Row(k: "2030-01-02"))
        (a.sleep, a.ready, a.load) = (80, 50, 5.5)
        b.sleep = 70
        let table = Compare.table(
            [.init(day: "2030-01-01", sleep: 70, ready: 60, load: 5), .init(day: "2030-01-02", sleep: 74)], [a, b],
            bands: try! ScoreSettings.bundled().ready.bands)
        let lines = table.split(separator: "\n").map { $0.split(separator: " ").map(String.init) }
        #expect(lines[2] == ["2030-01-01", "80", "70", "+10", "50", "60", "-10", "5.5", "5.0", "+0.5"])
        #expect(lines[3] == ["2030-01-02", "70", "74", "-4", "-", "-", "-", "-", "-", "-"])
        #expect(table.contains("Sleep: average gap 7.0 over 2 days. Ours minus the band's is +3.0 on average."))
        #expect(table.contains("Load: average gap 0.5 over 1 day."))
        // 50 is Ease off and 60 is Go to mTOR, and both are yellow to the old band.
        #expect(table.contains("ATP: same mTOR band on 0 of 1 day (0%)."))
        #expect(table.contains("ATP: same colour by the old band's own cut-offs on 1 of 1 day (100%)."))
    }

    /// One of Apple's scores, made up, with the live ATP then. Nil is a log from a day with no live number.
    private func apple(_ score: Int, ours: Double?, hour: Int) -> Entry {
        var said: AppleOurs? = AppleOurs()
        if let ours { said?.value = ours } else { said?.morning = 72 }
        return Entry.apple(
            score, ours: said, at: Date(timeIntervalSince1970: 1_893_456_000 + Double(hour) * 3600), timeZone: .gmt,
            id: "made-up-\(hour)")
    }

    @Test func applesScoresCountTheSameRangeWithTheLiveNumbersFour() throws {
        let ranges = try ScoreSettings.bundled().live.ranges
        // 6 and 7 are one range, 4 and 5 are not, and neither are 7 and 8, though each pair is one point apart.
        let scores = [
            apple(6, ours: 70, hour: 8), apple(4, ours: 50, hour: 12), apple(7, ours: 80, hour: 15),
            apple(1, ours: 0, hour: 18), apple(9, ours: nil, hour: 20),
        ]
        let pairs = Compare.pairs(scores)
        #expect(pairs.map(\.ours) == [7, 5, 8, 0] && Compare.sameRange(pairs, ranges) == 2)
        #expect((0...10).map { Compare.range(of: Double($0), ranges) } == [3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0])
        // The same rule as the watch's word for a number.
        let settings = try ScoreSettings.bundled()
        #expect((0...10).allSatisfy { ranges[Compare.range(of: Double($0), ranges)].word == settings.liveWord(Double($0)) })
        // 57 is Go to the morning ATP's bands, and they are not asked: a 6 is in the second range.
        #expect(Compare.range(of: 5.7, ranges) == 1)
        let table = Compare.appleTable(scores, ranges: ranges, timeZone: .gmt)
        let lines = table.split(separator: "\n").map { $0.split(separator: " ").map(String.init) }
        #expect(table.hasPrefix("Both on 0 to 10. The ranges are the live ATP's own: Empty 0 to 1, Low 2 to 4, Steady 5 to 7, Charged 8 to 10."))
        #expect(lines[2] == ["2030-01-01", "08:00", "6", "Steady", "7", "Steady", "+1"])
        #expect(lines[4] == ["2030-01-01", "15:00", "7", "Steady", "8", "Charged", "+1"])
        #expect(table.contains("Live ATP: average gap 1.0 over 4 scores. Ours minus Apple's is +0.5 on average."))
        #expect(table.contains("Live ATP: same range on 2 of 4 scores (50%)."))
        #expect(table.contains("1 more of Apple's scores has no live number of ours."))
        // A number kept from before the whole tens: 45 is 4.5, which is Steady and prints as 5, with no gap to a 5.
        let half = Compare.appleTable([apple(5, ours: 45, hour: 9)], ranges: ranges, timeZone: .gmt)
        #expect(half.split(separator: "\n")[2].split(separator: " ").map(String.init)
            == ["2030-01-01", "09:00", "5", "Steady", "5", "Steady", "+0"])
        // The fit's own count goes by the same four ranges.
        #expect((0...10).allSatisfy { 3 - AppleFit.range(Double($0)) == Compare.range(of: Double($0), ranges) })
        #expect(Compare.appleTable([scores[4]], ranges: ranges, timeZone: .gmt).contains("none has a live ATP"))
    }

    @Test func theSharedFileIsReadOutsideARepositoryOnly() throws {
        let folder = URL.temporaryDirectory.appending(path: "compare-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appending(path: "shared.json")
        let scores = String(decoding: try JSONEncoder().encode([apple(6, ours: 60, hour: 8)]), as: UTF8.self)
        try Data(#"{"format":"mtor-apple-scores","version":1,"timeZone":"GMT","scores":\#(scores),"days":[]}"#.utf8)
            .write(to: file)
        #expect(try Compare.run([file.path]).contains("Live ATP: same range on 1 of 1 score (100%)."))
        try Data(#"{"format":"something else","scores":[]}"#.utf8).write(to: file)
        #expect {
            try Compare.run([file.path])
        } throws: { "\($0)".contains("is not a file of Apple's scores") }
        try FileManager.default.createDirectory(at: folder.appending(path: ".git"), withIntermediateDirectories: true)
        #expect {
            try Compare.run([file.path])
        } throws: { "\($0)".contains("inside a git repository") }
    }

    @Test func itRefusesACopyWithoutTheLogOrInsideARepositoryAndRunsOutside() throws {
        let folder = URL.temporaryDirectory.appending(path: "compare-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        var day = BodyDays.Day(k: "2030-01-01")
        day.heart = .init(minute: [1], bpm: [50])
        try JSONEncoder().encode([day]).write(to: folder.appending(path: "Body/2030-01.json"))
        let csv = folder.appending(path: "old.csv")
        try Data("date,load\n2030-01-01,2\n".utf8).write(to: csv)
        let calendar = HealthDays.calendar(.gmt)
        #expect {
            try Compare.run([csv.path, folder.path], calendar: calendar)
        } throws: { "\($0)".contains("no fuel.json") }
        try Data(#"{"profile":{"age":40},"training":{"blocks":{}}}"#.utf8).write(to: folder.appending(path: "fuel.json"))
        // A copy from before the last change of the records, then one of now.
        let done = folder.appending(path: "Body/read.json")
        try Data(#"{"version":5,"until":0,"found":[]}"#.utf8).write(to: done)
        #expect {
            try Compare.run([csv.path, folder.path], calendar: calendar)
        } throws: { "\($0)".contains("older mTOR") }
        try Data(#"{"version":8,"until":0,"found":[]}"#.utf8).write(to: done)
        #expect(try Compare.run([csv.path, folder.path], calendar: calendar).contains("average gap 2.0 over 1 day."))

        try FileManager.default.createDirectory(at: folder.appending(path: ".git"), withIntermediateDirectories: true)
        #expect {
            try Compare.run([csv.path, folder.path], calendar: calendar)
        } throws: { "\($0)".contains("inside a git repository") }
    }
}
