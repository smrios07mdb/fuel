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
        #expect(table.contains("Ready: same mTOR band on 0 of 1 day (0%)."))
        #expect(table.contains("Ready: same colour by the old band's own cut-offs on 1 of 1 day (100%)."))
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
        try Data(#"{"version":4,"until":0,"found":[]}"#.utf8).write(to: done)
        #expect {
            try Compare.run([csv.path, folder.path], calendar: calendar)
        } throws: { "\($0)".contains("older mTOR") }
        try Data(#"{"version":5,"until":0,"found":[]}"#.utf8).write(to: done)
        #expect(try Compare.run([csv.path, folder.path], calendar: calendar).contains("average gap 2.0 over 1 day."))

        try FileManager.default.createDirectory(at: folder.appending(path: ".git"), withIntermediateDirectories: true)
        #expect {
            try Compare.run([csv.path, folder.path], calendar: calendar)
        } throws: { "\($0)".contains("inside a git repository") }
    }
}
