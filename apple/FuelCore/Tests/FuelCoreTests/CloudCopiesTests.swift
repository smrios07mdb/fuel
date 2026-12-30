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

    func text(_ day: String) throws -> String {
        try String(contentsOf: folder.appending(path: CloudCopies.name(day: day)), encoding: .utf8)
    }

    /// Nothing can be added to the folder or renamed in it, as when a write fails.
    func lock(_ locked: Bool) throws {
        try FileManager.default.setAttributes(
            [.posixPermissions: locked ? 0o500 : 0o700], ofItemAtPath: folder.path(percentEncoded: false))
    }
}

/// A backup file with food on the first `days` days of 2029. `note` makes the data differ.
private func backup(days: Int, note: String = "") -> String {
    let log = (0..<days).map { #""2029-01-\#(String(format: "%02d", $0 + 1))":{"entries":[{}]}"# }
    return #"{"format":"fuel-backup","version":2,"log":{\#(log.joined(separator: ","))},"weights":{},"note":"\#(note)"}"#
}

private let today = "2030-01-01"

/// A backup with these foods on these days, and these saved foods.
private func dated(_ days: [String: [String]], saved: [String] = []) -> String {
    let log = days.sorted { $0.key < $1.key }.map { day, ids in
        let entries = ids.map { #"{"id":"\#($0)"}"# }.joined(separator: ",")
        return #""\#(day)":{"entries":[\#(entries)]}"#
    }
    let foods = saved.map { #"{"id":"\#($0)"}"# }.joined(separator: ",")
    return #"{"format":"fuel-backup","version":2,"weights":{},"foods":[\#(foods)],"log":{\#(log.joined(separator: ","))}}"#
}

/// A backup as the page writes it: the ids of the foods logged today, how many sets are done today, and when the
/// file was made.
private func logged(_ foods: [String], sets: Int = 0, made: Int = 1, weighed: Bool = false) -> String {
    let done = (0..<sets).map { #"{"cycle":0,"day":0,"slot":0,"set":\#($0),"done":true,"date":"\#(today)"}"# }
    let entries = foods.map { #"{"id":"\#($0)","kcal":400}"# }
    let weights = weighed ? #""\#(today)":80"# : ""
    return #"""
        {"format":"fuel-backup","version":2,"meta":{"lastBackup":\#(made)},"weights":{\#(weights)},
         "log":{"\#(today)":{"entries":[\#(entries.joined(separator: ","))]}},
         "training":{"blocks":{"a":{"sets":[\#(done.joined(separator: ","))]}}}}
        """#
}

private func day(_ offset: Int, from start: String = "2030-01-01") -> String {
    let format = Date.ISO8601FormatStyle().year().month().day()
    let first = try! format.parse(start)
    return first.addingTimeInterval(Double(offset) * 86_400).formatted(format)
}

@Test func oneCopyADayWhichHoldsWhatWasLoggedSince() throws {
    let drive = Drive()
    var mine: Set<String> = []
    func add(_ text: String, day: String = today) throws -> CloudCopies.Added {
        try drive.copies.add(text, day: day, mine: mine) { mine.insert($0) }
    }
    #expect(try add(logged(["breakfast"])) == .written(fewer: false))
    let full = logged(["breakfast", "lunch"], sets: 3, made: 2, weighed: true)
    #expect(try add(full) == .written(fewer: false))
    #expect(try drive.names() == ["fuel-backup-2030-01-01.json"])
    #expect(try drive.text(today) == full, "the page's text as it is")

    // Only the time it was made differs: nothing to write, today or on a new day.
    #expect(try add(logged(["breakfast", "lunch"], sets: 3, made: 3, weighed: true)) == .already)
    #expect(try add(logged(["breakfast", "lunch"], sets: 3, made: 4, weighed: true), day: "2030-01-02") == .already)
    #expect(try drive.text(today) == full)
    #expect(try drive.names().count == 1)

    // A food deleted on this phone goes from its own copy.
    #expect(try add(logged(["lunch"], sets: 3, made: 5, weighed: true)) == .written(fewer: false))
    #expect(try !drive.text(today).contains("breakfast"))
}

@Test func anEmptyOrNewlyInstalledAppNeverReplacesAFullerCopy() throws {
    let drive = Drive()
    let full = logged(["breakfast", "lunch"], sets: 3, weighed: true)
    _ = try drive.copies.add(full, day: today)
    var mine: Set<String> = []
    func add(_ text: String) throws -> CloudCopies.Added {
        try drive.copies.add(text, day: today, mine: mine) { mine.insert($0) }
    }
    // A new install: empty, then with something of its own, then with more foods than the copy has.
    #expect(try add(#"{"log":{},"weights":{}}"#) == .empty)
    #expect(try add(logged(["new"])) == .kept)
    #expect(try add(logged(["new", "newer", "newest"], sets: 5, weighed: true)) == .kept)
    // All the foods, and one set or the weigh-in short.
    #expect(try add(logged(["breakfast", "lunch"], sets: 2, weighed: true)) == .kept)
    #expect(try add(logged(["breakfast", "lunch"], sets: 3)) == .kept)
    #expect(try drive.text(today) == full)

    // With all the copy holds, such as after Import backup, it is written, and is this install's from then on.
    #expect(try add(logged(["breakfast", "lunch", "dinner"], sets: 3, weighed: true)) == .written(fewer: false))
    #expect(try add(logged(["lunch", "dinner"], sets: 3, weighed: true)) == .written(fewer: false))
}

@Test func anEntryOnAWrongDateIsDeletedAndTheNextMealIsStillCopied() throws {
    let drive = Drive()
    var mine: Set<String> = []
    func add(_ days: [String: [String]]) throws -> CloudCopies.Added {
        try drive.copies.add(dated(days), day: today, mine: mine) { mine.insert($0) }
    }
    _ = try add([today: ["breakfast"], "2029-12-24": ["wrong-date"]])
    // Deleted: one logged day fewer than the copy.
    #expect(try add([today: ["breakfast"]]) == .written(fewer: false))
    #expect(try add([today: ["breakfast", "lunch"]]) == .written(fewer: false))
    #expect(try drive.text(today) == dated([today: ["breakfast", "lunch"]]))
}

@Test func thisPhonesOwnCopyIsKeptAfterALargeLoss() throws {
    // Much of it gone: many days, or a new set of saved foods as after an erase.
    let week = Dictionary(uniqueKeysWithValues: (0..<5).map { (day(-$0), ["food\($0)"]) })
    let saved = (0..<20).map { "seed\($0)" }
    for (full, after) in [
        (dated(week), dated([today: ["new"]])),
        (dated([today: ["a"], "2029-12-31": ["b"]], saved: saved), dated([today: ["new"]], saved: ["other"])),
    ] {
        let drive = Drive()
        var mine: Set<String> = []
        _ = try drive.copies.add(full, day: today, mine: mine) { mine.insert($0) }
        #expect(try drive.copies.add(after, day: today, mine: mine) == .kept)
        #expect(try drive.text(today) == full)
    }
}

@Test func aRefreshThatFailsLeavesTheLastGoodCopy() throws {
    let drive = Drive()
    let good = logged(["breakfast"])
    _ = try drive.copies.add(good, day: today)
    // A file cut short on its way here is no backup.
    let more = logged(["breakfast", "lunch"])
    #expect(throws: CloudCopies.NotABackup.self) { try drive.copies.add(String(more.dropLast(20)), day: today) }
    try drive.lock(true)
    #expect(throws: (any Error).self) { try drive.copies.add(more, day: today) }
    try drive.lock(false)
    #expect(try drive.text(today) == good)
    #expect(try drive.names() == [CloudCopies.name(day: today)])
}

@Test func bringingTodayUpToDateLeavesTheEarlierDaysAsTheyAre() throws {
    let drive = Drive()
    // More than are kept: only the first copy of a day removes old ones.
    let days = (0..<20).map { day($0, from: "2029-12-01") }
    for one in days { try drive.put(CloudCopies.name(day: one), backup(days: 1, note: one)) }
    try drive.put(CloudCopies.name(day: today), logged(["breakfast"]))
    #expect(try drive.copies.add(logged(["breakfast", "lunch"]), day: today) == .written(fewer: false))
    #expect(try drive.copies.copies().count == 21)
    for one in days { #expect(try drive.text(one) == backup(days: 1, note: one)) }
}

@Test func aDamagedCopyOfTodayIsWrittenAgain() throws {
    let drive = Drive()
    try drive.put(CloudCopies.name(day: today), "damaged")
    #expect(try drive.copies.add(logged(["breakfast"]), day: today) == .written(fewer: false))
    #expect(try drive.text(today) == logged(["breakfast"]))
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
    for one in days { _ = try drive.copies.add(backup(days: 3, note: one), day: one) }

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
    #expect(try drive.copies.add(backup(days: 4, note: "more"), day: "2030-02-02") == .written(fewer: false))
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

/// A backup with one food logged today and a made-up morning note on each of these days.
private func noted(_ days: [String], food: Bool = true) -> String {
    let notes = days.map { #""\#($0)":{"at":1894600000000,"rested":4}"# }.joined(separator: ",")
    let log = food ? #""\#(today)":{"entries":[{"id":"lunch"}]}"# : ""
    return #"{"format":"fuel-backup","version":2,"weights":{},"log":{\#(log)},"mornings":{\#(notes)}}"#
}

@Test func aCopyFromAnotherInstallWithAMorningNoteThisOneLacksIsKept() throws {
    let drive = Drive()
    let full = noted([today])
    _ = try drive.copies.add(full, day: today)
    var mine: Set<String> = []
    func add(_ text: String) throws -> CloudCopies.Added {
        try drive.copies.add(text, day: today, mine: mine) { mine.insert($0) }
    }
    // The same food and no note, or a note on another day: the copy's note would be lost.
    #expect(try add(noted([])) == .kept)
    #expect(try add(noted(["2029-12-31"])) == .kept)
    #expect(try drive.text(today) == full)
    // With the copy's note and one more, it is written.
    #expect(try add(noted(["2029-12-31", today])) == .written(fewer: false))
}

@Test func morningNotesAloneGetACopyAndCountAsLoggedDays() throws {
    let drive = Drive()
    // A skipped day is a record too.
    let skipped = #"{"log":{},"weights":{},"mornings":{"2029-12-30":{"at":1894500000000}}}"#
    #expect(CloudCopies.loggedDays(Data(skipped.utf8)) == 1)
    #expect(CloudCopies.loggedDays(Data(noted([today, "2029-12-31"]).utf8)) == 2)
    #expect(try drive.copies.add(noted(["2029-12-30", "2029-12-31"], food: false), day: "2029-12-31") == .written(fewer: false))
    // The next day's file lost a note: it is written, said to hold fewer days, and the copy before stays.
    #expect(try drive.copies.add(noted(["2029-12-31"], food: false), day: today) == .written(fewer: true))
    #expect(try drive.names().count == 2)
}

@Test func aFileThatIsOnlyInTheCloudIsStillACopy() throws {
    let drive = Drive()
    try drive.put(".fuel-backup-2030-01-01.json.icloud", "placeholder")
    let found = try drive.copies.copies()
    #expect(found.map(\.day) == ["2030-01-01"])
    #expect(found.map(\.onPhone) == [false])
    // It cannot be read here, so it may be the fuller one: it is left alone.
    #expect(throws: (any Error).self) { try drive.copies.add(backup(days: 1), day: "2030-01-01") }
    #expect(try drive.names() == [".fuel-backup-2030-01-01.json.icloud"])
}

/// What the stand-in iCloud says about uploads, and whether it is on.
private final class Sky: @unchecked Sendable {
    var folder: URL?
    var upload = CloudUpload.done
    var uploads: [String: CloudUpload] = [:]
    /// The names iCloud says it has, beyond what the folder shows. Nil while it cannot say.
    var listed: Set<String>? = []

    func backup(memory: URL) -> CloudBackup {
        CloudBackup(
            memory: memory, folder: { self.folder },
            upload: { self.uploads[$0.lastPathComponent] ?? self.upload },
            listed: { self.listed })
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

    let status = await sky.backup(memory: memory).copy(backup(days: 1, note: "new"), day: day(20))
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
    #expect(await cloud.copy(backup(days: 2, note: "new"), day: "2030-01-03").fewer == false)
}

@Test func todaysCopyIsBroughtUpToDateAfterTheAppIsOpenedAgain() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    _ = await sky.backup(memory: memory).copy(logged(["breakfast", "lunch"]), day: today)
    // Its own copy, so a food deleted since goes from it.
    let status = await sky.backup(memory: memory).copy(logged(["lunch"]), day: today)
    #expect(status == CloudStatus(day: today, uploaded: today))
    #expect(try drive.text(today) == logged(["lunch"]))
}

// Such as an iPhone restored from a backup made at breakfast: the old phone's copy of the day has more.
@Test func aCopyFromAnotherPhoneIsKeptAndSaid() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(logged(["breakfast"]), day: today)
    let other = logged(["breakfast", "lunch", "dinner"], sets: 2)
    try drive.put(CloudCopies.name(day: today), other)

    var status = await cloud.copy(logged(["breakfast", "snack"]), day: today)
    #expect(status == CloudStatus(day: today, uploaded: today, kept: true))
    #expect(try drive.text(today) == other)
    #expect(await sky.backup(memory: memory).status().kept, "also after the app is opened again")
    status = await cloud.copy(logged(["breakfast", "lunch", "dinner", "snack"], sets: 2), day: today)
    #expect(status.kept == false)
}

@Test func aFailedRefreshIsSaidAndTheCopyStays() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(logged(["breakfast"]), day: today)
    try drive.lock(true)
    let status = await cloud.copy(logged(["breakfast", "lunch"]), day: today)
    try drive.lock(false)
    #expect(status.problem == .write)
    #expect(try drive.text(today) == logged(["breakfast"]))
    #expect(await cloud.copy(logged(["breakfast", "lunch"]), day: today).problem == nil)
    #expect(try drive.text(today) == logged(["breakfast", "lunch"]))
}

@Test func whileANewerVersionUploadsTheDayStillCountsAsUploaded() async {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(logged(["breakfast"]), day: today)
    sky.upload = .waiting
    let status = await cloud.copy(logged(["breakfast", "lunch"]), day: today)
    #expect(status == CloudStatus(day: today, uploaded: today, waiting: true))
}

// A new or restored iPhone: iCloud has the old phone's copy of today, and the folder does not show it yet.
@Test func nothingIsWrittenWhileTheFolderIsNotListedYet() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    let thin = logged(["breakfast"]), full = logged(["breakfast", "lunch", "dinner"], sets: 2)

    sky.listed = nil
    var status = await cloud.copy(thin, day: today)
    #expect(status.problem == .unlisted)
    #expect(await sky.backup(memory: memory).status().problem == .unlisted, "also after the app is opened again")
    #expect((try? drive.names()) == nil)

    // iCloud knows of it before the file is here. It cannot be read, so it is not made a second time.
    sky.listed = [CloudCopies.name(day: today)]
    status = await cloud.copy(thin, day: today)
    #expect(status.problem == .write)
    #expect((try? drive.names()) == nil)

    // It arrives.
    try drive.put(CloudCopies.name(day: today), full)
    status = await cloud.copy(thin, day: today)
    #expect(status == CloudStatus(day: today, uploaded: today, kept: true))
    #expect(try drive.text(today) == full)
}

@Test func aDayTheFolderShowsIsBroughtUpToDateWithoutICloudsList() async throws {
    let drive = Drive(), sky = Sky(), memory = Drive().folder.appending(path: "cloud.json")
    sky.folder = drive.folder
    let cloud = sky.backup(memory: memory)
    _ = await cloud.copy(logged(["breakfast"]), day: today)
    sky.listed = nil
    #expect(await cloud.copy(logged(["breakfast", "lunch"]), day: today).problem == nil)
    #expect(try drive.text(today) == logged(["breakfast", "lunch"]))
}

// Such as a copy from a save and one from leaving mTOR moments later, both waiting for iCloud's list.
@Test func anOlderCopyThatIsAnsweredLastDoesNotReplaceTheNewerOne() async throws {
    let drive = Drive(), memory = Drive().folder.appending(path: "cloud.json")
    // A list that holds each answer until it is given here.
    let (asked, ask) = AsyncStream.makeStream(of: CheckedContinuation<Set<String>?, Never>.self)
    var questions = asked.makeAsyncIterator()
    let cloud = CloudBackup(
        memory: memory, folder: { drive.folder }, upload: { _ in .done },
        listed: { await withCheckedContinuation { _ = ask.yield($0) } })

    async let first = cloud.copy(logged(["breakfast"]), day: today)
    let older = await questions.next()
    async let second = cloud.copy(logged(["breakfast", "lunch"]), day: today)
    let newer = await questions.next()

    newer?.resume(returning: [])
    let status = await second
    older?.resume(returning: [])
    _ = await first

    #expect(status.problem == nil)
    #expect(try drive.text(today) == logged(["breakfast", "lunch"]))
}
