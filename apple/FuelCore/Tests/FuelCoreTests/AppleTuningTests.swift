import Foundation
import Testing

@testable import FuelCore
@testable import fuel_compare

// Every person, reading and score here is made up (`MadeUpApple`). The real file never comes near this repository.

private let settings = MadeUpApple.settings
private let calendar = MadeUpApple.calendar

private func words(_ found: AppleTuning.Finding) -> String {
    AppleTuning.report(found, settings).joined(separator: "\n")
}

@Suite struct AppleListTests {
    private func list(_ text: String) throws -> [AppleScore] { try AppleScore.list(text) { _ in calendar } }

    @Test func aPlainListIsReadWithDecimalsAndBothClocks() throws {
        let all = try list("# made up\n2030-01-01 7:30 AM 6.5\n\n2030-01-01,19:05,7\r\n2030-01-02\t12:10pm\t10\n")
        #expect(all.map(\.value) == [6.5, 7, 10] && all.map(\.exact) == [true, false, false])
        #expect(all.map { $0.at.timeIntervalSince(MadeUpApple.first) / 60 } == [450, 1145, 1440 + 730])
        // A whole number is anything that rounds to it.
        #expect(all[1].range == 6.5...7.5 && all[0].range.contains(6.5) && !all[0].range.contains(6.6))
    }

    @Test func aBadLineIsNamedAndNotRepeated() {
        for bad in ["2030-01-02 7:30", "2030-01-02 7:30 11", "1/2/30 7:30 6", "2030-02-30 7:30 6", "2030-01-02 25:30 6", "2030-01-02 13:30 PM 6", "2030-01-02 7:30 6 7"] {
            #expect {
                try list("2030-01-01 7:30 6\n" + bad)
            } throws: { "\($0)".contains("Line 2") && !"\($0)".contains(bad) }
        }
    }

    @Test func theSameScoreInBothCountsOnceWithItsDecimal() throws {
        let entry = Entry.apple(
            7, marks: .init(sleep: .lowering), sleepScore: 70, ours: nil, at: MadeUpApple.first + 27_030, timeZone: calendar.timeZone)
        let saved = try #require(AppleScore.saved(entry))
        let all = try AppleScore.joined([saved], list("2030-01-01 7:30 6.8\n2030-01-01 9:30 5"))
        #expect(all.map(\.value) == [6.8, 5] && all[0].exact && all[0].marks.sleep == .lowering && all[0].sleepScore == 70)
        // Another number a minute later is another score.
        #expect(try AppleScore.joined([saved], list("2030-01-01 7:31 5")).count == 2)
        #expect(AppleScore.saved(.appleUndo(of: entry)) == nil)
    }
}

@Suite struct AppleMomentTests {
    /// The day and the time of the last look.
    private func last(_ world: MadeUpApple) -> AppleScore {
        AppleScore(day: world.looks.last!.day, at: world.looks.last!.at, value: 6)
    }

    @Test func nothingAfterTheMinuteCounts() throws {
        var world = MadeUpApple(days: 4, seed: 11)
        let index = try #require(world.records.lastIndex { !$0.workouts.isEmpty })
        // In the morning, before the workout of that day.
        let score = AppleScore(day: world.records[index].k, at: world.looks.first { $0.day == world.records[index].k }!.at, value: 6)
        let before = try AppleMoment.make(score, AppleFile(world.shared()), settings).get()

        let (start, now) = (world.records[index].start!, score.at.timeIntervalSince1970 * 1000)
        let minute = Int((now - start) / 60_000)
        var day = world.records[index]
        for n in day.heart!.minute.indices where day.heart!.minute[n] >= minute { day.heart!.bpm[n] = 185 }
        for n in day.hrvAwake!.minute.indices where day.hrvAwake!.minute[n] >= minute { day.hrvAwake!.ms[n] = 5 }
        for hour in (minute / 60)..<24 { day.activeByHour![hour] = 900 }
        (day.active, day.steps, day.burn, day.resting) = (9000, 40_000, 9000, 95)
        day.naps.append(.init(start: now - 600_000, end: now + 600_000, asleep: 1200))
        day.workouts.append(.init(start: now + 600_000, end: now + 7_200_000, name: "Running", effort: 10))
        world.records[index] = day
        world.lifting.append(.init(start: now - 600_000, end: now + 3_600_000))
        world.sets += [now + 60_000, now + 120_000]
        let after = try AppleMoment.make(score, AppleFile(world.shared()), settings).get()

        let weights = SleepWeights(settings.sleep)
        #expect(after.vitals == before.vitals && after.sleep(weights) == before.sleep(weights) && !after.napped)
        // The workout under way in mTOR holds back its own ten minutes, as on the watch.
        #expect(abs(after.activity[AppleMoment.today] - before.activity[AppleMoment.today]) < 0.02)
        #expect(before.activity[AppleMoment.today] != 0)
    }

    /// The phone's pack and the watch's rule, from the readings as they stood then, against the file read back later.
    @Test func itIsWhatTheWatchShowedAtThatMinute() throws {
        // At the last look of the day, and twice near midnight, far enough past his usual bedtime to cost him.
        for (seed, upLate) in [(UInt64(3), false), (4, false), (5, false), (6, false), (3, true), (4, true)] {
            let world = MadeUpApple(days: 2, seed: seed).withStages(seed: seed)
            var score = last(world)
            if upLate { score = AppleScore(day: score.day, at: calendar.startOfDay(for: score.at) + 23.8 * 3600, value: 6) }

            let folder = FileManager.default.temporaryDirectory.appending(path: "apple-\(UUID().uuidString)")
            defer { try? FileManager.default.removeItem(at: folder) }
            let body = folder.appending(path: "Body")
            try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
            var records = world.records
            let minute = Int(score.at.timeIntervalSince(calendar.startOfDay(for: score.at)) / 60)
            var day = records.removeLast()
            let count = day.heart!.minute.count { $0 < minute }
            day.heart = .init(minute: Array(day.heart!.minute.prefix(count)), bpm: Array(day.heart!.bpm.prefix(count)))
            // The hour under way has the same burn a minute all through, as he is awake and at rest.
            let hour = minute / 60
            day.active = day.activeByHour![..<hour].reduce(0, +) + day.activeByHour![hour] * Double(minute % 60) / 60
            day.resting = nil
            records.append(day)
            for (month, days) in Dictionary(grouping: records, by: { String($0.k.prefix(7)) }) {
                try JSONEncoder().encode(days).write(to: body.appending(path: "\(month).json"))
            }
            let sets = world.sets.map { at in
                let n = world.lifting.firstIndex { $0.start <= at && at <= $0.end }!
                return #"{"done":true,"date":"\#(HealthDays.key(Date(timeIntervalSince1970: at / 1000), calendar))","at":\#(Int(at)),"cycle":\#(n),"day":0}"#
            }
            let times = world.lifting.enumerated().map { n, one in #""\#(n)|0":{"start":\#(Int(one.start)),"end":\#(Int(one.end))}"# }
            try Data(
                #"{"foods":[],"profile":{"age":40},"training":{"blocks":{"made-up":{"sets":[\#(sets.joined(separator: ","))],"times":{\#(times.joined(separator: ","))}}}}}"#.utf8
            ).write(to: folder.appending(path: "fuel.json"))

            let pack = try PackBody.make(folder: folder, now: score.at, calendar: calendar)
            for settings in [settings, settings.with(newInputs: true)] {
                let moment = try AppleMoment.make(score, AppleFile(world.shared()), settings).get()
                let live = try #require(
                    LiveReady(pack, LiveDay(day, midnight: calendar.startOfDay(for: score.at)), now: score.at, settings: settings, calendar: calendar))
                #expect(abs(live.vitals.number - moment.vitals[AppleMoment.today]) < 0.02)
                #expect(abs(live.sleep.number - moment.sleep(SleepWeights(settings.sleep))[AppleMoment.today]) < 0.02, "\(live.sleep.number)")
                #expect(abs(live.activity.number - moment.activity[AppleMoment.today]) < 0.06, "\(live.activity.number) \(moment.activity[AppleMoment.today])")
                #expect(live.late == moment.late && (!upLate || moment.late > 0), "\(live.late) \(moment.late)")
            }
        }
    }

    @Test func aScoreThatCannotBeSetAgainstOursSaysWhy() throws {
        let world = MadeUpApple(days: 2, seed: 3)
        let file = try AppleFile(world.shared())
        func why(_ day: String, _ hours: Double) -> AppleMoment.Missing? {
            let midnight = HealthDays.start(of: day, calendar: calendar)!
            guard case .failure(let why) = AppleMoment.make(.init(day: day, at: midnight + hours * 3600, value: 6), file, settings) else {
                return nil
            }
            return why
        }
        #expect(why("2030-01-02", 22) == nil && why("2030-01-02", 1) == .noNight)
        #expect(why("2031-01-02", 22) == .noDay && why(file.days[2].k, 22) == .noMorning)
    }
}

@Suite struct AppleFitTests {
    typealias Truth = MadeUpApple.Truth

    @Test func theRuleIsTheOneOfTheWatch() {
        var dice = MadeUpApple.Dice(state: 1)
        for _ in 0..<200 {
            let parts = Parts(dice.one() * 2 - 1, dice.one() * 2 - 1, dice.one() * 2 - 1)
            var live = settings.live
            (live.base, live.raise, live.share) = (5 + 4 * dice.one(), 2 * dice.one(), dice.one())
            live.penalties = .init(activity: 8 * dice.one(), vitals: 8 * dice.one(), sleep: 8 * dice.one())
            let p = live.penalties
            let late = 2 * dice.one()
            let rule = [live.base, live.raise, p.activity, p.vitals, p.sleep, 0, 0, 0, live.share]
            let ours = AppleFit.score(parts, late: late, rule)
            let watch = LiveReady.score(activity: parts[0], vitals: parts[1], sleep: parts[2], late: late, live)
            #expect(abs(ours - watch) < 1e-9)
        }
        #expect([0, 1.4, 1.5, 4.4, 4.5, 7.4, 7.5, 10].map(AppleFit.range) == [0, 0, 1, 1, 2, 2, 3, 3])
    }

    @Test func aWholeNumberCountsAsAnythingThatRoundsToIt() {
        func gap(_ ours: Double, _ value: Double, exact: Bool) -> Double {
            AppleFit.Closeness([(ours, AppleScore(day: "", at: .now, value: value, exact: exact))]).gap
        }
        #expect(gap(6.6, 7, exact: false) == 0 && gap(7.4, 7, exact: false) == 0 && gap(7.6, 7, exact: false) == 1)
        #expect(abs(gap(6.6, 7.0, exact: true) - 0.4) < 1e-9)
    }

    /// The most likely range of each number but the share has the made-up one in it, for this many of them.
    private func inRange(_ found: AppleTuning.Finding, _ truth: Truth) -> (hits: Int, width: Double) {
        let steps = (0..<3).map { n in Double(AppleMoment.steps.firstIndex { abs($0 - truth.steps[n]) < 1e-9 }!) }
        let numbers = [truth.base, truth.raise, truth.penalties[0], truth.penalties[1], truth.penalties[2]] + steps
        let ranges = zip(AppleFit.Number.allCases, numbers).map { ($0, $1, found.fit.likely($0, found.rule)) }
        return (
            ranges.count { $0.1 >= $0.2.low - 1e-9 && $0.1 <= $0.2.high + 1e-9 },
            ranges.reduce(0) { $0 + ($1.2.high - $1.2.low) / $1.0.scale }
        )
    }

    /// From 28 days it finds the numbers, how low parts add up, and the weights of Sleep. Fewer days already bring it
    /// nearer, but the share waits, whatever they hint at, and it says how unsure it is. Not every made-up month has enough
    /// days with two low parts to move the share: `docs/body.md` has how many do.
    @Test(arguments: [0.0, 1]) func itFindsAMadeUpRule(share: Double) throws {
        let truth = Truth(share: share)
        let (found, _) = try MadeUpApple.finding(days: 28, seed: 3, truth)
        #expect(found.isOffered && found.sharesFitted && abs(found.rule[.share] - share) < 0.25)
        #expect(found.fitted.gap < 0.5 && found.fitted.gap < found.today.gap / 2 && found.fitted.gap < found.middle.gap / 2)
        #expect(found.fitted.within * 20 >= found.fitted.count * 19)
        let shares = try #require(found.shares)
        #expect((share == 0 ? shares.worstOnly : shares.sum) == shares.best)
        let month = inRange(found, truth)
        #expect(month.hits >= 6)
        let text = words(found)
        #expect(text.contains("Goal of 28 days reached") && !text.contains("FIRST TUNING"))
        #expect(text.contains("live.share") && !text.contains("live.share stays") && AppleTuning.sureness(found) != .first)

        let gaps = found.fit.sleepGaps()
        #expect(gaps.fitted < gaps.today && gaps.fitted < 2.5)
        #expect(abs(found.rule.sleep.late - truth.sleep.late) <= 0.1 && abs(found.rule.sleep.broken - truth.sleep.broken) <= 0.1)

        for days in [5, 10] {
            let (found, _) = try MadeUpApple.finding(days: days, seed: 3, truth)
            // With the share held, a few days of a plain sum are not always matched well enough to offer.
            if share == 0 { #expect(found.isOffered && found.fitted.gap < found.today.gap && found.fitted.gap < found.middle.gap) }
            #expect(found.rule[.share] == 0.35 && !found.sharesFitted && AppleTuning.sureness(found) == (found.isOffered ? .first : .none))
            let few = inRange(found, truth)
            #expect(few.hits >= 6 && few.width > month.width)
            let text = words(found)
            #expect(text.contains("\(days) of 28 days, and of the first mark of 21. THIS IS A FIRST TUNING"))
            #expect(text.contains("HOW SURE: not sure") && text.contains("the share stays at 0.35"))
        }
    }

    /// Apple by chance: no rule fits. By luck one can still do better on the days left out, and only then is it offered.
    @Test func weightsThatDoWorseOnDaysLeftOutAreNeverOffered() throws {
        var refused = 0
        for seed in 1...4 as ClosedRange<UInt64> {
            let world = MadeUpApple(days: 6, seed: seed)
            var dice = MadeUpApple.Dice(state: seed)
            let scores = world.looks.map {
                Entry.apple(Int(dice.one() * 11), ours: nil, at: $0.at, timeZone: calendar.timeZone)
            }
            let found = try AppleTuning.finding(AppleFile(world.shared(scores)), [], settings)
            let text = words(found)
            #expect(text.contains("WEIGHTS: none to offer") != found.isOffered && text.contains("live.base") == found.isOffered)
            if found.isOffered {
                #expect(!found.fitted.isWorse(than: found.today) && found.fitted.gap < found.middle.gap)
            } else {
                refused += 1
            }
        }
        #expect(refused >= 2)
    }

    /// Many days do not make it sure when no weights are offered.
    @Test func withNothingToOfferItIsNeverSure() throws {
        var refused = 0
        for seed in 1...2 as ClosedRange<UInt64> {
            let world = MadeUpApple(days: 22, seed: seed)
            var dice = MadeUpApple.Dice(state: seed)
            let scores = world.looks.map {
                Entry.apple(Int(dice.one() * 11), ours: nil, at: $0.at, timeZone: calendar.timeZone)
            }
            var found = try AppleTuning.finding(AppleFile(world.shared(scores)), [], settings)
            #expect(found.fit.days.count >= AppleTuning.firstGoal)
            if !found.isOffered { refused += 1 }
            // Also with the clearest answer there can be on how low parts add up.
            for shares in [found.shares, .init(worstOnly: 1, worstLeads: 0, sum: 0), .init(worstOnly: 0, worstLeads: 1, sum: 0)] {
                (found.isOffered, found.shares) = (false, shares)
                let text = words(found)
                #expect(text.contains("HOW SURE: not sure. The scores do not support any weights yet."))
                #expect(text.contains("WEIGHTS: none to offer") && !text.contains("fairly sure") && !text.contains("sure of the"))
            }
        }
        #expect(refused >= 1)
    }

    /// The file goes back from the first saved score, so an older one from the list has fewer days before it.
    @Test func aScoreOnAShortHistoryIsCountedAndSaid() throws {
        let world = MadeUpApple(days: 3, seed: 3)
        let file = try AppleFile(world.shared(world.scored(Truth(share: 0.35), seed: 1)))
        let full = try AppleTuning.finding(file, [], settings)
        #expect(full.fit.moments.allSatisfy { $0.daysNotInFile == 0 } && !words(full).contains("short history"))

        let old = AppleScore(day: file.days[14].k, at: Date(timeIntervalSince1970: file.days[14].start! / 1000 + 22 * 3600), value: 6)
        let found = try AppleTuning.finding(file, [old], settings)
        #expect(found.fit.moments.first?.score.day == old.day && found.fit.moments.first?.daysNotInFile == 49 - 14)
        #expect(words(found).contains("1 of those used rests on a short history: the file does not have all 49 days before."))
    }

    @Test func underThreeDaysNothingIsFitted() throws {
        let (found, _) = try MadeUpApple.finding(days: 2, seed: 3, Truth(share: 0))
        #expect(!found.isOffered && words(found).contains("It takes 3 days"))
    }

    @Test func itNamesTheDaysThatAreMissing() throws {
        let world = MadeUpApple(days: 4, seed: 7)
        let all = AppleMarks(activity: .raising, vitals: .raising, sleep: .raising)
        let scores = world.looks.map { Entry.apple(7, marks: all, ours: nil, at: $0.at, timeZone: calendar.timeZone) }
        let text = words(try AppleTuning.finding(AppleFile(world.shared(scores)), [], settings))
        #expect(text.contains("two or more parts lowering at once: 0 days") && text.contains("Apple at 2-4: 0 days"))
        #expect(!text.contains("nothing lowering:") && !text.contains("Apple at 5-7:"))
    }
}

/// The old inputs of the live ATP and the new ones, on the same scores (`docs/body.md`, "New inputs for the live number").
@Suite struct AppleInputsTests {
    private let new = settings.with(newInputs: true)

    /// A made-up Apple that looks at the new inputs: with them we come nearer than with the old ones.
    @Test func theInputsAppleUsesComeNearer() throws {
        let world = MadeUpApple(days: 12, seed: 5).withStages(seed: 6)
        let file = try AppleFile(world.shared(world.scored(.init(share: 0.35), seed: 7, new)))
        let (old, now) = try (AppleTuning.finding(file, [], settings), AppleTuning.finding(file, [], new))
        #expect(!old.usesNewInputs && now.usesNewInputs && old.fit.moments.count == now.fit.moments.count)
        #expect(now.fitted.gap < old.fitted.gap, "\(now.fitted.gap) \(old.fitted.gap)")
        #expect(now.fit.sleepGaps().today < 2.5 && now.fit.sleepGaps().today < old.fit.sleepGaps().today)
        // It has no weights to fit, so none of Sleep's own move.
        #expect(now.rule.sleep == now.fit.today.sleep && now.fit.sleepGaps().today == now.fit.sleepGaps().fitted)
        let text = AppleTuning.report(now, new).joined(separator: "\n")
        #expect(text.contains("The new sleep score against Apple's") && !text.contains("sleep.lateTakes"))
        #expect(text.contains("live.inputs.vitals.offWidth") == now.isOffered)
    }

    @Test func aRunSetsBothSideBySideAndReportsTheOnesAskedFor() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "apple-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let world = MadeUpApple(days: 4, seed: 7).withStages(seed: 8)
        try world.shared(world.scored(.init(share: 0.35), seed: 1)).write(
            to: folder.appending(path: "mTOR and Apple scores 2030-01-04.json"))
        func run(_ arguments: [String], _ settings: ScoreSettings = settings) throws -> [String] {
            try AppleTuning.run(arguments, downloads: folder, settings: settings).components(separatedBy: "FULL REPORT, ")
        }
        let old = try run([])
        let asked = try run(["--new"])
        for text in [old, asked] {
            for name in ["Old, today's", "New, today's", "Old, fitted", "New, fitted"] { #expect(text[0].contains(name)) }
        }
        #expect(old[0] == asked[0] && old[0].contains("In use: old.") && old[1].hasPrefix("OLD") && asked[1].hasPrefix("NEW"))
        let on = try run([], new)
        #expect(on[0].contains("In use: new.") && on[1] == asked[1])
        #expect(try run(["--old"], new)[1] == old[1])
        #expect(throws: Compare.Problem.self) { try run(["--both"]) }
    }
}

@Suite struct AppleCommandTests {
    private func inFolder(_ work: (URL) throws -> Void) throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "apple-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        try work(folder)
    }

    @Test func oneCommandTakesTheNewestFileAndTheListBesideIt() throws {
        try inFolder { folder in
            let world = MadeUpApple(days: 5, seed: 7)
            let scores = try world.scored(.init(share: 0.35), seed: 1)
            let file = folder.appending(path: "mTOR and Apple scores 2030-01-05.json")
            try world.shared(scores).write(to: file)
            try Data(#"{"made":0}"#.utf8).write(to: folder.appending(path: "mTOR and Apple scores 2030-01-04.json"))
            let alone = try AppleTuning.run([], downloads: folder)
            #expect(alone.contains("Read \(file.lastPathComponent).\n") && alone.contains("\(scores.count) scores on 5 days"))
            #expect(alone.contains("5 of 28 days, and of the first mark of 21. THIS IS A FIRST TUNING"))

            try Data("2030-01-03 13:00 6.4\n".utf8).write(to: folder.appending(path: AppleTuning.listName))
            let both = try AppleTuning.run([], downloads: folder)
            #expect(both.contains("\(scores.count + 1) scores on 5 days"))
            #expect(try AppleTuning.run([file.path], downloads: URL(filePath: "/nowhere")) == both)
            #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path).count == 3)
        }
    }

    @Test func aFileInARepositoryIsRefused() throws {
        try inFolder { folder in
            let (inside, outside) = (folder.appending(path: "repo/deep"), folder.appending(path: "out"))
            for one in [inside, outside, folder.appending(path: "repo/.git")] {
                try FileManager.default.createDirectory(at: one, withIntermediateDirectories: true)
            }
            let data = try MadeUpApple(days: 3, seed: 7).shared()
            for one in [inside, outside] { try data.write(to: one.appending(path: "a.json")) }
            try Data("2030-01-03 13:00 6.4\n".utf8).write(to: inside.appending(path: "list.txt"))
            for arguments in [[inside.appending(path: "a.json").path], [outside.appending(path: "a.json").path, inside.appending(path: "list.txt").path]] {
                #expect { try AppleTuning.run(arguments) } throws: { "\($0)".contains("inside a git repository") }
            }
        }
    }

    @Test func whatIsNotTheFileIsSaidPlainly() throws {
        try inFolder { folder in
            #expect { try AppleTuning.run([], downloads: folder) } throws: { "\($0)".contains("There is no file named") }
            let file = folder.appending(path: "a.json")
            for (text, says) in [("{}", "not the file"), (#"{"format":"mtor-apple-scores","version":9}"#, "another version")] {
                try Data(text.utf8).write(to: file)
                #expect { try AppleTuning.run([file.path]) } throws: { "\($0)".contains(says) }
            }
            try MadeUpApple(days: 3, seed: 7).shared().write(to: file)
            #expect { try AppleTuning.run([file.path]) } throws: { "\($0)".contains("no score of Apple's") }
        }
    }

    @Test func aFileMadeWithAnotherLoadRuleIsRefused() throws {
        // Its daily Loads are on the scale of the app that shared it, and the tool works out the day's own by its rule.
        let shared = try MadeUpApple(days: 3, seed: 7).shared()
        func file(_ change: (inout [String: Any]) -> Void) throws -> Data {
            var all = try #require(try JSONSerialization.jsonObject(with: shared) as? [String: Any])
            var rules = try #require(all["rules"] as? [String: Any])
            var load = try #require(rules["load"] as? [String: Any])
            change(&load)
            rules["load"] = load
            all["rules"] = rules
            return try JSONSerialization.data(withJSONObject: all)
        }
        #expect(try AppleFile(file { _ in }).daily.count == AppleFile(shared).daily.count)
        // The rule before Dec 29, 2026: other numbers, and no count of days for the resting heart rate.
        let before = try file {
            ($0["minuteGrowth"], $0["pointsPerLiftingMinute"], $0["curveScale"]) = (1.92, 1.5, 4.9)
            $0["restingLeastDays"] = nil
        }
        for old in [before, try file { $0["curveScale"] = 4.9 }, try file { $0["restingLeastDays"] = 7 }] {
            #expect { try AppleFile(old) } throws: { "\($0)".contains("another Load rule") && "\($0)".contains("share the file again") }
        }
        try inFolder { folder in
            let path = folder.appending(path: "a.json")
            try before.write(to: path)
            #expect { try AppleTuning.run([path.path]) } throws: { "\($0)".contains("another Load rule") }
        }
    }
}
