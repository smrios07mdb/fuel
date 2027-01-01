import Foundation
import Testing

@testable import FuelCore
@testable import fuel_compare

// Apple's score beside ours: saving, undo, the way to the phone, the average and the file. Every number is made up.

private let utc = TimeZone(identifier: "UTC")!
private let calendar = HealthDays.calendar(utc)
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let day: TimeInterval = 86_400

private func fixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func ours(_ value: Double?, morning: Double = 72) -> AppleOurs {
    var ours = AppleOurs()
    (ours.value, ours.morning) = (value, morning)
    return ours
}

private func score(_ id: String, _ score: Int = 7, ours value: Double? = 60, at date: Date = noon) -> Entry {
    .apple(score, ours: value.map { ours($0) }, at: date, timeZone: utc, id: id)
}

private func back(_ id: String, _ of: String, at date: Date = noon + 60) -> Entry {
    .appleUndo(of: score(of), at: date, timeZone: utc, id: id)
}

/// One with a heading and a word of each kind.
private func worded(_ id: String, at date: Date = noon) -> Entry {
    var answers = AppleAnswers()
    answers.tap(.raising, of: .fitness)
    answers.pick("steady", of: .fitness)
    answers.pick("favorable", of: .vitals)
    answers.tap(.lowering, of: .sleep)
    return .apple(8, marks: answers.marks, words: answers.words, ours: nil, at: date, timeZone: utc, id: id)
}

private final class Queue: EntryTransport {
    let ready = true
    var queued: Set<String> = []
    var messages: [[String: Any]] = []
    func send(_ message: [String: Any], id: String) { messages.append(message) }
}

/// A watch and a phone. The page is left out, as it never sees these.
private struct Pair {
    let watchFolder, phoneFolder: URL
    let watch: WatchStore
    let inbox: Inbox
    var scores: AppleScores { AppleScores(folder: phoneFolder) }

    func sent() -> [Data] {
        let queue = Queue()
        WatchSender(store: watch, transport: queue).flush(now: noon)
        return queue.messages.compactMap(Wire.entryData)
    }

    func confirm(now: Date = noon) throws {
        let pack = try Wire.adding(nil, added: scores.added(now: now), to: fixture("pack"))
        try watch.receive(try #require(Wire.received(Wire.pack(pack))), now: now)
    }
}

private func withPair(_ body: (Pair) throws -> Void) throws {
    let root = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: root) }
    let (watch, phone) = (root.appending(path: "watch"), root.appending(path: "phone"))
    try body(
        Pair(
            watchFolder: watch, phoneFolder: phone, watch: WatchStore(folder: watch, now: noon),
            inbox: Inbox(folder: phone)))
}

@Suite struct AppleScoresTests {
    // MARK: Saving on the watch

    @Test func theWatchWritesWhatTheFixtureHolds() throws {
        let expected = try #require(JSONSerialization.jsonObject(with: fixture("apple-entries")) as? [NSDictionary])
        var mine = ours(60)
        (mine.activity, mine.vitals, mine.sleep) = (-0.45, 0, 0.8)
        let at = Date(timeIntervalSince1970: 1_893_502_800)
        let first = Entry.apple(
            7, marks: .init(activity: .lowering, vitals: .notShown, sleep: .raising), sleepScore: 88, ours: mine, at: at,
            timeZone: utc, id: "p1")
        let third = Entry.apple(
            8, marks: .init(activity: .raising, sleep: .notShown), words: .init(activity: "steady", vitals: "favorable"),
            ours: nil, at: at + 86_400, timeZone: utc, id: "p3")
        let made = [
            first, Entry.appleUndo(of: first, at: at + 60, timeZone: utc, id: "p2"),
            third, Entry.appleUndo(of: third, at: at + 86_460, timeZone: utc, id: "p4"),
        ]
        let written = try made.map { try #require(JSONSerialization.jsonObject(with: $0.data()) as? NSDictionary) }
        #expect(written == expected)
        // The other kinds keep the version that an older phone app adds.
        #expect(Entry(.weight).version == 1)
    }

    @Test func aSavedScoreOutlivesARestartWithItsTimeAndOurNumber() throws {
        try withPair { pair in
            try pair.watch.log(score("r1", 0))
            let again = try WatchStore(folder: pair.watchFolder, now: noon + 5)
            #expect(again.lastAppleScore == score("r1", 0))
            #expect(again.lastAppleScore?.at == 1_893_499_200_000 && again.lastAppleScore?.ours?.value == 60)
        }
    }

    @Test func eachPartHasApplesWordsThenOther() {
        #expect(ApplePart.allCases.map(\.name) == ["Fitness", "Vitals", "Sleep"])
        #expect(ApplePart.fitness.words.map(\.name) == ["Lower than usual", "Steady", "Higher than usual", "Other"])
        // They mean what Reduced and Increased meant, so a score saved with those reads the same.
        #expect(ApplePart.fitness.words.map(\.id) == ["reduced", "steady", "increased", "other"])
        #expect(ApplePart.vitals.words.map(\.name) == ["Favorable", "Typical", "Slightly Off", "Notably Off", "Other"])
        #expect(ApplePart.sleep.words.map(\.name) == ["Higher than usual", "About usual", "Lower than usual", "Other"])
        #expect(ApplePart.sleep.words.map(\.id) == ["aboveUsual", "aboutUsual", "belowUsual", "other"])
        // A level is not a comparison: none of the old Sleep ids comes back.
        #expect(Set(ApplePart.sleep.words.map(\.id)).isDisjoint(with: ["veryHigh", "high", "ok", "low", "veryLow"]))
    }

    @Test func aWordAndAHeadingAreApart() {
        var answers = AppleAnswers()
        #expect(answers.said(.fitness) == "Add")
        answers.tap(.lowering, of: .fitness)
        #expect(answers.said(.fitness) == "Lowering" && answers.word(.fitness) == nil)
        // The same word under either heading, and neither is made from the other.
        answers.pick("steady", of: .fitness)
        #expect(answers.said(.fitness) == "Steady" && answers.mark(.fitness) == .lowering)
        answers.tap(.raising, of: .fitness)
        #expect(answers.said(.fitness) == "Steady" && answers.mark(.fitness) == .raising)
        answers.pick("aboutUsual", of: .sleep)
        #expect(answers.mark(.sleep) == nil && answers.said(.sleep) == "About usual")
        // Again takes each away.
        answers.tap(.raising, of: .fitness)
        answers.pick("steady", of: .fitness)
        answers.pick("aboutUsual", of: .sleep)
        #expect(answers == AppleAnswers())
        // A part is its own.
        answers.pick("typical", of: .vitals)
        #expect(answers.words == .init(vitals: "typical") && answers.marks == .init())
    }

    @Test func notShownHasNoWordAndNoHeading() {
        var answers = AppleAnswers()
        answers.tap(.raising, of: .vitals)
        answers.pick("favorable", of: .vitals)
        answers.notShown(.vitals)
        #expect(answers.said(.vitals) == "Not shown" && answers.word(.vitals) == nil && answers.mark(.vitals) == .notShown)
        answers.pick("typical", of: .vitals)
        #expect(answers.said(.vitals) == "Typical" && answers.mark(.vitals) == nil)
        answers.notShown(.vitals)
        answers.tap(.lowering, of: .vitals)
        #expect(answers.said(.vitals) == "Lowering")
        answers.notShown(.vitals)
        answers.notShown(.vitals)
        #expect(answers == AppleAnswers())
    }

    @Test func onlyAScoreWithWordsHasTheNewerVersion() {
        let bare = Entry.apple(5, ours: nil)
        #expect(bare.marks == nil && bare.words == nil && bare.sleepScore == nil && bare.version == 2)
        #expect(Entry.apple(5, marks: .init(sleep: .raising), ours: nil).version == 2)
        #expect(worded("r1").version == 3)
        #expect(Entry.appleUndo(of: bare).version == 2 && Entry.appleUndo(of: worded("r1")).version == 3)
    }

    /// A score kept before the words, as it lies in the file.
    @Test func anOlderScoreKeepsItsMarksAndHasNoWord() throws {
        try withPair { pair in
            let old = """
                {"at":1893502800000,"day":"2030-01-01","format":"fuel-entry","id":"o2","kind":"apple",
                "marks":{"activity":"raising","sleep":"notShown"},"score":6,"version":2}
                """
            try pair.inbox.receive(Data(old.utf8))
            try pair.scores.take(from: pair.inbox, now: noon)
            let kept = try #require(try pair.scores.scores().first)
            #expect(kept.marks == .init(activity: .raising, sleep: .notShown) && kept.words == nil)
            let file = try #require(try AppleShare.make(folder: pair.phoneFolder, now: noon, calendar: calendar))
            #expect(file.scores == [kept])
        }
    }

    /// A watch app from before Jan 1, 2027 sends Sleep as a level, and a newer one sends how it compares with usual. The
    /// phone, the file and `fuel-compare` take each as it is.
    @Test func theOldWordsAndTheNewOnesAreBothKeptAsTheyCame() throws {
        try withPair { pair in
            let old = Entry.apple(
                6, words: .init(activity: "increased", sleep: "high"), ours: nil, at: noon, timeZone: utc, id: "w1")
            let new = Entry.apple(
                6, words: .init(activity: "increased", sleep: "aboveUsual"), ours: nil, at: noon + 60, timeZone: utc,
                id: "w2")
            for entry in [old, new] { try pair.inbox.receive(entry.data()) }
            try pair.scores.take(from: pair.inbox, now: noon + 120)
            #expect(try pair.scores.scores() == [old, new])
            let file = try #require(try AppleShare.make(folder: pair.phoneFolder, now: noon, calendar: calendar))
            #expect(try AppleFile(file.data()).scores.map(\.words) == [old.words, new.words])
        }
    }

    @Test func theWordsAndTheMarksReachThePhoneAndTheFileOnce() throws {
        try withPair { pair in
            try pair.watch.log(worded("r1"))
            let again = try WatchStore(folder: pair.watchFolder, now: noon + 5)
            #expect(again.lastAppleScore == worded("r1"))
            let arrived = pair.sent()
            for data in arrived + arrived { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            for data in arrived { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon + 60)
            #expect(try pair.scores.scores() == [worded("r1")])
            let file = try #require(try AppleShare.make(folder: pair.phoneFolder, now: noon, calendar: calendar))
            let json = try #require(JSONSerialization.jsonObject(with: file.data()) as? [String: Any])
            let score = try #require((json["scores"] as? [[String: Any]])?.first)
            #expect(score["words"] as? NSDictionary == ["activity": "steady", "vitals": "favorable"])
            #expect(score["marks"] as? NSDictionary == ["activity": "raising", "sleep": "lowering"])
            try pair.confirm()
            #expect(pair.watch.waiting.isEmpty)
        }
    }

    @Test func undoTakesBackAScoreWithWords() throws {
        try withPair { pair in
            try pair.watch.log(worded("r1"))
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            try pair.confirm()
            try pair.watch.log(.appleUndo(of: worded("r1"), at: noon + 60, timeZone: utc, id: "u1"))
            #expect(pair.watch.lastAppleScore == nil)
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.scores().isEmpty)
        }
    }

    /// The phone keeps a word added after it was built.
    @Test func aWordThePhoneDoesNotKnowIsKeptAsItCame() throws {
        try withPair { pair in
            let entry = Entry.apple(
                5, words: .init(activity: "madeUpWord"), ours: nil, at: noon, timeZone: utc, id: "n1")
            try pair.inbox.receive(entry.data())
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.scores().first?.words?.activity == "madeUpWord")
        }
    }

    /// Else a fit reads answers he never gave.
    @Test func aSkippedMarkIsKeptApartFromOneAppleDoesNotShow() throws {
        try withPair { pair in
            let none = AppleMarks(activity: .notShown, vitals: .notShown, sleep: .notShown)
            for (id, marks) in [("r1", AppleMarks()), ("r2", none), ("r3", .init(vitals: .notShown))] {
                try pair.watch.log(.apple(6, marks: marks, ours: nil, at: noon, timeZone: utc, id: id))
            }
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            let kept = try pair.scores.scores()
            func marks(_ id: String) throws -> NSDictionary? {
                let one = try #require(kept.first { $0.id == id })
                let object = try #require(JSONSerialization.jsonObject(with: one.data()) as? NSDictionary)
                return object["marks"] as? NSDictionary
            }
            #expect(try marks("r1") == nil)
            #expect(try marks("r2") == ["activity": "notShown", "vitals": "notShown", "sleep": "notShown"])
            #expect(try marks("r3") == ["vitals": "notShown"])
            #expect(AppleScores.summary(kept).twoLowering == 0)
        }
    }

    @Test func ourSideIsTheLiveNumberWithItsPartsElseTheMorningOne() throws {
        var body = PackBody(day: today)
        body.ready = .init(day: today, value: 71.6)
        body.load = .init(day: today, value: 9)
        var usual = PackBody.Live()
        (usual.wake, usual.load, usual.recentLoad) = (noon.timeIntervalSince1970 * 1000 - 4 * 3_600_000, 9, 12)
        usual.points = effortPoints(9)
        body.live = usual
        let live = LiveReady(body, nil, now: noon, settings: try .bundled(), calendar: calendar)
        let both = try #require(AppleOurs(live, body, day: today))
        #expect(both.value == 50 && both.morning == 72)
        // Usual Load so far, after days a third over usual. The other two are not known, which is not 0.
        #expect(both.activity == -0.38 && both.vitals == nil && both.sleep == nil && both.load == nil)

        #expect(AppleOurs(nil, body, day: today) == ours(nil))
        #expect(AppleOurs(live, body, day: "2030-01-02") == nil)
        #expect(AppleOurs(nil, body.withoutScores, day: today) == nil && AppleOurs(nil, nil, day: today) == nil)
    }

    /// Scores saved before the live ATP had its three parts keep the four it had.
    @Test func anOlderScoreKeepsItsFourParts() throws {
        try withPair { pair in
            let old = """
                {"at":1893502800000,"day":"2030-01-01","format":"fuel-entry","id":"o1","kind":"apple","ours":{"heart":-2.5,
                "history":0,"load":-9.13,"morning":72,"nap":0,"value":60},"score":7,"version":2}
                """
            try pair.inbox.receive(Data(old.utf8))
            try pair.scores.take(from: pair.inbox, now: noon)
            let kept = try #require(try pair.scores.scores().first?.ours)
            #expect(kept.load == -9.13 && kept.heart == -2.5 && kept.nap == 0 && kept.history == 0)
            #expect(kept.value == 60 && kept.activity == nil)
        }
    }

    // MARK: Undo

    @Test func undoTakesBackTheLastOneAndThenTheOneBefore() throws {
        try withPair { pair in
            #expect(pair.watch.lastAppleScore == nil)
            try pair.watch.log(score("r1", 4))
            try pair.watch.log(score("r2", 8, at: noon + 10))
            #expect(pair.watch.lastAppleScore?.id == "r2")
            try pair.watch.log(back("u1", "r2"))
            #expect(pair.watch.lastAppleScore?.id == "r1")
            for data in pair.sent() { try pair.inbox.receive(data) }
            #expect(try pair.scores.take(from: pair.inbox, now: noon))
            #expect(try pair.scores.scores().map(\.id) == ["r1"])
            try pair.confirm()
            #expect(pair.watch.waiting.isEmpty && pair.watch.lastAppleScore?.id == "r1")
        }
    }

    @Test func undoWorksAfterThePhoneHasTheScore() throws {
        try withPair { pair in
            try pair.watch.log(score("r1"))
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            try pair.confirm()
            #expect(pair.watch.waiting.isEmpty && pair.watch.lastAppleScore?.id == "r1")
            try pair.watch.log(back("u1", "r1"))
            #expect(pair.watch.lastAppleScore == nil)
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.summary() == .init())
        }
    }

    @Test func anUndoThatArrivesFirstKeepsItsScoreOut() throws {
        try withPair { pair in
            try pair.inbox.receive(back("u1", "r1").data())
            try pair.scores.take(from: pair.inbox, now: noon)
            try pair.inbox.receive(score("r1").data())
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.scores().isEmpty)
            #expect(try Set(pair.scores.added(now: noon)) == ["r1", "u1"])
        }
    }

    @Test func onlyTheFirstOfADayAsksForTheSleepScore() throws {
        try withPair { pair in
            #expect(pair.watch.isFirstAppleScore(on: today))
            try pair.watch.log(score("r0", at: noon - day))
            #expect(pair.watch.isFirstAppleScore(on: today))
            try pair.watch.log(score("r1"))
            #expect(!pair.watch.isFirstAppleScore(on: today) && pair.watch.isFirstAppleScore(on: "2030-01-02"))
            try pair.watch.log(back("u1", "r1"))
            #expect(pair.watch.isFirstAppleScore(on: today))
        }
    }

    // MARK: The way to the phone

    @Test func deliveredTwiceAndAcrossRestartsEachCountsOnce() throws {
        try withPair { pair in
            try pair.watch.log(score("r1", 4))
            try pair.watch.log(score("r2", 8, at: noon + 10))
            let arrived = pair.sent()
            #expect(arrived.count == 2)
            for data in arrived + arrived.reversed() { try pair.inbox.receive(data) }
            #expect(try pair.scores.take(from: pair.inbox, now: noon))
            #expect(try pair.inbox.waiting().isEmpty)
            #expect(try !pair.scores.take(from: pair.inbox, now: noon))

            // The confirmation was lost, so the watch sends both once more. `scores` opens the file anew each time.
            #expect(pair.sent().count == 2)
            for data in arrived { try pair.inbox.receive(data) }
            try pair.scores.take(from: pair.inbox, now: noon + 3600)
            #expect(try pair.scores.scores().map(\.id) == ["r1", "r2"])
            #expect(try pair.scores.summary().count == 2)
            try pair.confirm(now: noon + 3600)
            #expect(pair.watch.waiting.isEmpty && pair.sent().isEmpty)
        }
    }

    @Test func stoppedBeforeTheInboxLetsGoTheNextTryDoublesNothing() throws {
        try withPair { pair in
            try pair.inbox.receive(score("r1").data())
            let before = try pair.inbox.waiting()
            try pair.scores.take(from: pair.inbox, now: noon)
            for text in before { try pair.inbox.receive(Data(text.utf8)) }
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.summary().count == 1)
            #expect(try pair.inbox.waiting().isEmpty)
        }
    }

    @Test func thePagesEntriesStayInTheInbox() throws {
        try withPair { pair in
            var weight = Entry(.weight, at: noon, timeZone: utc, id: "w1")
            weight.kg = 80
            var undo = Entry(.undo, at: noon, timeZone: utc, id: "u9")
            undo.of = "w1"
            var newer = score("r9")
            newer.version = 4
            let badSleep = Entry.apple(7, sleepScore: 101, ours: nil, at: noon, timeZone: utc, id: "r7")
            for entry in [weight, undo, newer, score("r1"), score("r8", 11), badSleep] { try pair.inbox.receive(entry.data()) }
            try pair.inbox.receive(Data("not an entry".utf8))
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.inbox.waiting().count == 6)
            #expect(try pair.scores.scores().map(\.id) == ["r1"])
        }
    }

    @Test func anIdLeavesThePackAfter60DaysAndTheScoreStays() throws {
        try withPair { pair in
            for entry in [score("r1"), score("r2"), back("u1", "r2")] { try pair.inbox.receive(entry.data()) }
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.added(now: noon + 59 * day).count == 3)
            #expect(try pair.scores.added(now: noon + 61 * day).isEmpty)
            try pair.inbox.receive(score("r3", at: noon + 61 * day).data())
            try pair.scores.take(from: pair.inbox, now: noon + 61 * day)
            #expect(try pair.scores.scores().map(\.id) == ["r1", "r3"])
        }
    }

    @Test func theFileStaysOutOfThePhonesBackup() throws {
        try withPair { pair in
            try pair.inbox.receive(score("r1").data())
            try pair.scores.take(from: pair.inbox, now: noon)
            let folder = pair.phoneFolder.appending(path: "Apple")
            #expect(try folder.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
            #expect(FileManager.default.fileExists(atPath: folder.appending(path: "scores.json").path))
        }
    }

    // MARK: An older app on either side

    @Test func anOlderPhoneAppHoldsItAndTheUpdateAddsIt() throws {
        try withPair { pair in
            try pair.watch.log(score("r1"))
            // The older app writes it to its inbox, says nothing of it in its pack, and is told that it is newer.
            let queue = Queue()
            WatchSender(store: pair.watch, transport: queue).flush(now: noon)
            #expect(queue.messages.first?["version"] as? Int == 2)
            for data in pair.sent() { try pair.inbox.receive(data) }
            try pair.watch.receive(.pack(fixture("pack")), now: noon + 90 * day)
            #expect(pair.watch.waiting.map(\.id) == ["r1"] && pair.watch.lastAppleScore?.id == "r1")
            #expect(try pair.inbox.waiting().count == 1)
            // Updated.
            try pair.scores.take(from: pair.inbox, now: noon + 90 * day)
            #expect(try pair.scores.scores() == [score("r1")])
            try pair.confirm(now: noon + 90 * day)
            #expect(pair.watch.waiting.isEmpty)
        }
    }

    /// The app before the words takes `apple` up to version 2, and leaves what is above it in the inbox.
    @Test func aPhoneAppFromBeforeTheWordsHoldsTheScoreAndItsUndo() throws {
        try withPair { pair in
            try pair.watch.log(worded("r1"))
            try pair.watch.log(.appleUndo(of: worded("r1"), at: noon + 60, timeZone: utc, id: "u1"))
            try pair.watch.log(score("r2", at: noon + 120))
            let queue = Queue()
            WatchSender(store: pair.watch, transport: queue).flush(now: noon)
            #expect(queue.messages.map { $0["version"] as? Int } == [3, 3, 2])
            for data in pair.sent() { try pair.inbox.receive(data) }
            // Updated: what waited is all there, and the undo still counts.
            try pair.scores.take(from: pair.inbox, now: noon + 90 * day)
            #expect(try pair.scores.scores().map(\.id) == ["r2"])
            #expect(try pair.inbox.waiting().isEmpty)
        }
    }

    /// A watch app from before the words sends marks only.
    @Test func anOlderWatchAppsScoreIsTakenWithNoWord() throws {
        try withPair { pair in
            let old = Entry.apple(4, marks: .init(vitals: .lowering), ours: nil, at: noon, timeZone: utc, id: "o1")
            #expect(old.version == 2)
            try pair.inbox.receive(old.data())
            try pair.scores.take(from: pair.inbox, now: noon)
            #expect(try pair.scores.scores() == [old])
            #expect(try pair.scores.scores().first?.words == nil)
        }
    }

    @Test func anOlderWatchAppPassesOverTheIdsAndAPackWithNoneIsAsBefore() throws {
        try withPair { pair in
            var weight = Entry(.weight, at: noon, timeZone: utc, id: "w1")
            weight.kg = 80
            try pair.watch.log(weight)
            let json = try fixture("pack")
            let old = try JSONDecoder().decode(Pack.self, from: json)
            let new = try Wire.adding(nil, added: ["r1"], to: json)
            #expect(try JSONDecoder().decode(Pack.self, from: new).added == old.added + ["r1"])
            #expect(try Wire.adding(nil, added: [], to: json) == json)
            // It logs and sends as before.
            try pair.watch.receive(.pack(new), now: noon)
            #expect(pair.watch.waiting.map(\.id) == ["w1"] && pair.watch.pack?.version == 1)
        }
    }

    // MARK: On the iPhone

    @Test func theAverageIsOfTheDistancesOnApplesScale() {
        // 1.0 under, 0.5 over, and one with no number of ours.
        let all = [
            score("r1", 7, ours: 60, at: noon - 9 * day), score("r2", 5, ours: 55), score("r3", 9, ours: nil),
        ]
        #expect(
            AppleScores.summary(all) == .init(count: 3, days: 2, compared: 2, off: 0.8, first: "2029-12-23", last: today))
        #expect(AppleScores.summary([score("r3", ours: nil)]).off == nil)
        #expect(AppleScores.summary([]) == .init())
    }

    @Test func theSummaryCountsDaysAndScoresWithTwoMarksLowering() {
        let marks: [AppleMarks] = [
            .init(activity: .lowering, sleep: .lowering), .init(activity: .lowering, vitals: .raising), .init(),
            .init(activity: .lowering, vitals: .lowering, sleep: .lowering),
        ]
        let all = marks.enumerated().map { index, marks in
            Entry.apple(4, marks: marks, ours: nil, at: noon + Double(index / 3) * day, timeZone: utc, id: "r\(index)")
        }
        let summary = AppleScores.summary(all)
        #expect(summary.count == 4 && summary.days == 2 && summary.goal == 28 && summary.twoLowering == 2)
    }

    @Test func theFileHoldsTheSameDaysAndThe30Before() throws {
        try withPair { pair in
            #expect(try AppleShare.make(folder: pair.phoneFolder, now: noon, calendar: calendar) == nil)
            try pair.inbox.receive(score("r1").data())
            try pair.inbox.receive(score("r2", at: noon - 60 * day).data())
            try pair.scores.take(from: pair.inbox, now: noon)

            // A record a day for 114 days, up to the day after.
            let body = pair.phoneFolder.appending(path: "Body")
            try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
            let records = (-112...1).map { index -> BodyDays.Day in
                var one = BodyDays.Day(k: HealthDays.key(noon + Double(index) * day, calendar))
                one.heart = .init(minute: [600], bpm: [60])
                one.activeByHour = Array(repeating: 20, count: 24)
                return one
            }
            for (month, days) in Dictionary(grouping: records, by: { String($0.k.prefix(7)) }) {
                try JSONEncoder().encode(days).write(to: body.appending(path: "\(month).json"))
            }
            let tick = noon.milliseconds
            let log = """
                {"foods":[],"profile":{"age":40},"training":{"blocks":{"made-up":{"sets":[
                {"done":true,"date":"2030-01-01","at":\(tick),"cycle":0,"day":0},
                {"done":true,"date":"2029-11-07","at":\(tick - 55 * 86_400_000),"cycle":0,"day":1}],
                "times":{"0|0":{"start":\(tick - 60_000),"end":\(tick)}}}}}}
                """
            try Data(log.utf8).write(to: pair.phoneFolder.appending(path: "fuel.json"))

            let file = try #require(try AppleShare.make(folder: pair.phoneFolder, now: noon, calendar: calendar))
            // 50 days for each, as the live ATP looks 49 back. Between the two are 10 days that belong to neither.
            #expect(file.days.count == 100 && file.daily.map(\.k) == file.days.map(\.k))
            #expect(file.days.first?.k == "2029-09-14" && file.days.last?.k == today)
            #expect(!file.days.contains { $0.k > "2029-11-02" && $0.k < "2029-11-13" })
            #expect(file.scores.map(\.id) == ["r2", "r1"] && file.age == 40)
            #expect(file.lifting.count == 1 && file.sets == [Double(tick)])

            let json = try #require(JSONSerialization.jsonObject(with: file.data()) as? [String: Any])
            #expect(json["format"] as? String == "mtor-apple-scores" && json["version"] as? Int == 1)
            #expect((json["days"] as? [[String: Any]])?.last?["heart"] != nil && json["rules"] != nil)
            #expect(((json["days"] as? [[String: Any]])?.last?["activeByHour"] as? [Double])?.count == 24)
            #expect(AppleShare.name(noon, timeZone: utc) == "mTOR and Apple scores 2030-01-01.json")
        }
    }
}
