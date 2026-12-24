import Foundation
import Testing

@testable import FuelCore

/// A temporary folder stands in for the app's folder in iCloud Drive. All data is made up.
private struct Drive {
    let folder = URL.temporaryDirectory.appending(path: "cloud-\(UUID().uuidString)", directoryHint: .isDirectory)
    var copies: CloudCopies { CloudCopies(folder: folder) }

    func put(_ name: String, _ text: String) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Data(text.utf8).write(to: folder.appending(path: name))
    }

    func names() throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false)).sorted()
    }
}

/// A backup file with food on the first `days` days of 2029.
private func backup(days: Int) -> String {
    let log = (0..<days).map { #""2029-01-\#(String(format: "%02d", $0 + 1))":{"entries":[{}]}"# }
    return #"{"format":"fuel-backup","version":2,"log":{\#(log.joined(separator: ","))},"weights":{}}"#
}

private func day(_ offset: Int, from start: String = "2030-01-01") -> String {
    let format = Date.ISO8601FormatStyle().year().month().day()
    let first = try! format.parse(start)
    return first.addingTimeInterval(Double(offset) * 86_400).formatted(format)
}

@Test func oneCopyADayAndASecondSaveAddsNone() throws {
    let drive = Drive()
    #expect(try drive.copies.add(backup(days: 1), day: "2030-01-01") == .written(fewer: false))
    #expect(try drive.copies.add(backup(days: 2), day: "2030-01-01") == .already)
    #expect(try drive.names() == ["fuel-backup-2030-01-01.json"])
    let kept = try String(contentsOf: drive.folder.appending(path: "fuel-backup-2030-01-01.json"), encoding: .utf8)
    #expect(kept == backup(days: 1), "a copy is never written over, and holds the page's text as it is")
    #expect(try drive.copies.add(backup(days: 2), day: "2030-01-02") == .written(fewer: false))
    #expect(try drive.names().count == 2)
}

@Test func fourteenDaysAndSixMonthsAreKeptAndOtherFilesStay() throws {
    let drive = Drive()
    let others = [
        "fuel-backup-2029-01-01 2.json", "fuel-backup-2029-01-01.json.bak", "mtor-backup-2029-01-01.json",
        "notes.txt", "my fuel-backup-2029-01-01.json", "fuel-backup-2029-1-1.json",
    ]
    for name in others { try drive.put(name, "made up") }
    // A copy a day through 9 months.
    let days = (0..<273).map { day($0) }
    for one in days { _ = try drive.copies.add(backup(days: 3), day: one) }

    let newest = days.suffix(14)
    // The last day of each of April to September. September's is among the newest 14.
    let monthly = ["2030-04-30", "2030-05-31", "2030-06-30", "2030-07-31", "2030-08-31", "2030-09-30"]
    let kept = Set(newest).union(monthly)
    #expect(kept.count == 19)
    #expect(try Set(drive.copies.copies().map(\.day)) == kept)
    #expect(try drive.names() == (others + kept.map(CloudCopies.name)).sorted())
}

@Test func monthsWithoutACopyDoNotCount() {
    let days = ["2030-12-01", "2030-06-02", "2030-06-01", "2029-02-01"]
    #expect(CloudCopies.kept(days) == Set(days), "a long gap removes nothing")
}

@Test func aSmallerCopyRemovesNothing() throws {
    let drive = Drive()
    let days = (0..<20).map { day($0) }
    for one in days { try drive.put(CloudCopies.name(day: one), backup(days: 5)) }
    #expect(try drive.copies.add(backup(days: 4), day: "2030-02-01") == .written(fewer: true))
    #expect(try drive.copies.copies().count == 21)
    // As many as the copy before: the old ones go again.
    #expect(try drive.copies.add(backup(days: 4), day: "2030-02-02") == .written(fewer: false))
    #expect(try drive.copies.copies().count == 14, "each month's newest is among the 14")
}

@Test func aCopyBeforeThatCannotBeReadRemovesNothing() throws {
    let drive = Drive()
    for one in (0..<20).map({ day($0) }) { try drive.put(CloudCopies.name(day: one), "damaged") }
    #expect(try drive.copies.add(backup(days: 4), day: "2030-02-01") == .written(fewer: false))
    #expect(try drive.copies.copies().count == 21)
}

@Test func aBackupWithNothingLoggedAndAFileThatIsNoBackupAreNotWritten() throws {
    let drive = Drive()
    #expect(try drive.copies.add(backup(days: 0), day: "2030-01-01") == .empty)
    #expect(throws: CloudCopies.NotABackup.self) { try drive.copies.add("made up", day: "2030-01-01") }
    #expect(throws: CloudCopies.NotABackup.self) { try drive.copies.add(backup(days: 1), day: "../x") }
    #expect(try drive.copies.copies().isEmpty)
}

@Test func weighInsAndDoneSetsAreLoggedDaysToo() {
    let file = #"""
        {"log":{"2030-01-01":{"entries":[{}]},"2030-01-02":{"entries":[]}},
         "weights":{"2030-01-01":80,"2030-01-03":80},
         "training":{"blocks":{"a":{"sets":[{"done":true,"date":"2030-01-04"},{"done":false,"date":"2030-01-05"}],
                                    "unfit":[{"done":true,"date":"2030-01-06"}]}}}}
        """#
    let count = CloudCopies.loggedDays(Data(file.utf8))
    #expect(count == 4)
}

@Test func aFileThatIsOnlyInTheCloudIsStillACopy() throws {
    let drive = Drive()
    try drive.put(".fuel-backup-2030-01-01.json.icloud", "placeholder")
    let found = try drive.copies.copies()
    #expect(found.map(\.day) == ["2030-01-01"])
    #expect(found.map(\.onPhone) == [false])
    #expect(try drive.copies.add(backup(days: 1), day: "2030-01-01") == .already)
}

/// What the stand-in iCloud says about uploads, and whether it is on.
private final class Sky: @unchecked Sendable {
    var folder: URL?
    var upload = CloudUpload.done
    var uploads: [String: CloudUpload] = [:]

    func backup(memory: URL) -> CloudBackup {
        CloudBackup(
            memory: memory, folder: { self.folder },
            upload: { self.uploads[$0.lastPathComponent] ?? self.upload })
    }
}

@Test func aCopyCountsOnlyOnceItIsUploaded() async {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)

    sky.upload = .waiting
    var status = await cloud.copy(backup(days: 1), day: "2030-01-01")
    #expect(status == CloudStatus(day: "2030-01-01", uploaded: nil, waiting: true))
    #expect(CloudBackup.lastUploaded(memory: memory) == nil)

    sky.upload = .done
    status = await cloud.status()
    #expect(status == CloudStatus(day: "2030-01-01", uploaded: "2030-01-01"))

    sky.uploads["fuel-backup-2030-01-02.json"] = .failed(.full)
    status = await cloud.copy(backup(days: 2), day: "2030-01-02")
    #expect(status == CloudStatus(day: "2030-01-02", uploaded: "2030-01-01", problem: .full))
    #expect(CloudBackup.lastUploaded(memory: memory) == "2030-01-01")
}

@Test func theNewestUploadedCopyStaysWhenTheNewerOnesAreAllWaiting() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let days = (0..<20).map { day($0) }
    for one in days { try drive.put(CloudCopies.name(day: one), backup(days: 1)) }
    // iCloud filled up after the third day.
    sky.upload = .failed(.full)
    for one in days.prefix(3) { sky.uploads[CloudCopies.name(day: one)] = .done }

    let status = await sky.backup(memory: memory).copy(backup(days: 1), day: day(20))
    #expect(status.uploaded == "2030-01-03")
    let kept = Set((days + [day(20)]).suffix(14)).union(["2030-01-03"])
    #expect(try Set(drive.copies.copies().map(\.day)) == kept)
}

@Test func withICloudOffNothingIsWrittenAndTheLastUploadIsRemembered() async {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(backup(days: 1), day: "2030-01-01")
    sky.folder = nil
    let status = await cloud.copy(backup(days: 2), day: "2030-01-02")
    #expect(status == CloudStatus(uploaded: "2030-01-01", problem: .off))
    #expect((try? drive.names()) == ["fuel-backup-2030-01-01.json"])
}

@Test func aFailedWriteIsSaidUntilOneWorks() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    var status = await cloud.copy("made up", day: "2030-01-01")
    #expect(status.problem == .write)
    #expect(await cloud.status().problem == .write)
    status = await cloud.copy(backup(days: 1), day: "2030-01-01")
    #expect(status.problem == nil)
}

@Test func theWarningStaysWhileTheSmallerCopyIsTheNewest() async {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(backup(days: 3), day: "2030-01-01")
    #expect(await cloud.copy(backup(days: 2), day: "2030-01-02").fewer)
    #expect(await sky.backup(memory: memory).status().fewer, "also after the app is opened again")
    #expect(await cloud.copy(backup(days: 2), day: "2030-01-03").fewer == false)
}
