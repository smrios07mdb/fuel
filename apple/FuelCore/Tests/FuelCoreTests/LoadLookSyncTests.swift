import Foundation
import Testing

@testable import FuelCore

// "The Load look" in docs/watch-sync.md, on the watch's side. The page's side of the same rules is in
// test/app.test.mjs. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01, the day the fixtures are about.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
/// When an older watch app last wrote its pick: a week before.
private let picked = noon - 7 * 86_400

private func ms(_ date: Date) -> Int64 { date.milliseconds }

/// The fixture's pack with another pick, or without the field, as the iPhone app sends it.
private func pack(_ choice: String?, at: Date = noon, added: [String] = []) throws -> Wire.Received {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var json = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
    json["loadLook"] = choice.map { ["choice": $0, "at": ms(at)] as [String: Any] }
    json["added"] = added
    return .pack(try JSONSerialization.data(withJSONObject: json))
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try body(folder)
}

/// What the watch app does at its start: the one-time send, then the file for the face part.
private func start(_ folder: URL, now: Date = noon) throws -> WatchStore {
    let watch = try WatchStore(folder: folder, now: now)
    try watch.sendEarlierLoadLook(timeZone: utc) {
        try #require(FileManager.default.attributesOfItem(atPath: $0.path)[.modificationDate] as? Date)
    }
    try watch.keepLoadLook()
    return watch
}

/// The file as an older watch app left it.
private func earlier(_ word: String, in folder: URL) throws {
    let file = folder.appending(path: LoadChoice.file)
    try Data(word.utf8).write(to: file)
    try FileManager.default.setAttributes([.modificationDate: picked], ofItemAtPath: file.path)
}

@Suite struct LoadLookSyncTests {
    @Test func theWatchShowsThePacksPickAndSaysWhenItChanged() throws {
        try withFolder { folder in
            let watch = try start(folder)
            #expect(watch.loadPick == nil && watch.waiting.isEmpty)
            try watch.receive(pack("bundle"), now: noon)
            #expect(try watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .bundle)
            #expect(try !watch.keepLoadLook())
            try watch.receive(pack("daily"), now: noon)
            #expect(try watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .daily)
        }
    }

    @Test func aWaitingPickShowsBeforeThePacksUntilThePhoneHasIt() throws {
        try withFolder { folder in
            let watch = try start(folder)
            try watch.receive(pack("bundle", at: noon - 60), now: noon)
            try watch.pickLoadLook(.pulse, at: noon, timeZone: utc)
            try watch.keepLoadLook()
            let entry = try #require(watch.waiting.first)
            #expect(entry.kind == .look && entry.choice == "pulse" && entry.version == 2)
            #expect(entry.at == ms(noon) && entry.day == "2030-01-01")
            #expect(LoadChoice.kept(in: folder) == .pulse)
            // A pack from before the phone had it changes nothing, also after a restart.
            try watch.receive(pack("muscle", at: noon - 30), now: noon)
            #expect(try !watch.keepLoadLook())
            #expect(try start(folder).loadPick == .pulse)
            // A pick on the iPhone that is later than this one: the phone passed over the entry and confirms it.
            let next = try start(folder)
            try next.receive(pack("muscle", at: noon + 60, added: [entry.id]), now: noon + 90)
            #expect(try next.keepLoadLook())
            #expect(next.waiting.isEmpty && LoadChoice.kept(in: folder) == .muscle)
        }
    }

    /// The phone keeps the later pick, so a pick made on the watch is later than the one it replaces.
    @Test func aPickIsLaterThanTheOneItReplacesAlsoWithTheWatchsClockBehind() throws {
        try withFolder { folder in
            let watch = try start(folder)
            try watch.receive(pack("bundle", at: noon), now: noon)
            try watch.pickLoadLook(.pulse, at: noon - 3600, timeZone: utc)
            #expect(watch.waiting.map(\.at) == [ms(noon) + 1])
            try watch.pickLoadLook(.muscle, at: noon - 3500, timeZone: utc)
            #expect(watch.waiting.map(\.at) == [ms(noon) + 1, ms(noon) + 2])
            #expect(watch.loadPick == .muscle)
            try watch.pickLoadLook(.daily, at: noon + 10, timeZone: utc)
            #expect(watch.waiting.last?.at == ms(noon + 10) && watch.loadPick == .daily)
        }
    }

    @Test func anEarlierPickIsSentOnceWithTheDateTheFileHas() throws {
        try withFolder { folder in
            try earlier("muscle", in: folder)
            let watch = try start(folder)
            let entry = try #require(watch.waiting.first)
            #expect(entry.kind == .look && entry.choice == "muscle" && entry.version == 2)
            #expect(entry.at == ms(picked) && entry.day == "2029-12-25")
            // Not again, also after the phone has it and the watch has forgotten it.
            #expect(try start(folder).waiting == [entry])
            let next = try start(folder)
            try next.receive(pack("muscle", at: picked, added: [entry.id]), now: noon)
            try next.pickLoadLook(.pulse, at: noon, timeZone: utc)
            try next.keepLoadLook()
            #expect(try start(folder, now: noon + 3 * 86_400).waiting.map(\.choice) == ["pulse"])
        }
    }

    /// The first pack comes from an iPhone where the look was picked after the watch's: that one wins.
    @Test func theOneTimeSendLosesToANewerPickOnTheIPhone() throws {
        try withFolder { folder in
            try earlier("muscle", in: folder)
            let watch = try start(folder)
            let id = try #require(watch.waiting.first?.id)
            try watch.receive(pack("bundle", at: noon - 60), now: noon)
            // It waits, so it still shows.
            #expect(try !watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .muscle)
            try watch.receive(pack("bundle", at: noon - 60, added: [id]), now: noon)
            #expect(try watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .bundle)
        }
    }

    @Test func changeEveryDayOrNoPickAtAllSendsNothing() throws {
        for word in ["daily", "something else", nil] {
            try withFolder { folder in
                if let word { try earlier(word, in: folder) }
                let watch = try start(folder)
                #expect(watch.waiting.isEmpty, "\(word ?? "no file")")
                // Also not later, when the file has a pick the pack brought.
                try watch.receive(pack("bundle"), now: noon)
                try watch.keepLoadLook()
                #expect(try start(folder).waiting.isEmpty)
            }
        }
    }

    /// Writing the file would give it a new date, and the earlier pick would then beat a newer one.
    @Test func nothingIsWrittenBeforeTheDateIsRead() throws {
        try withFolder { folder in
            try earlier("muscle", in: folder)
            struct NotRead: Error {}
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(pack("bundle"), now: noon)
            #expect(throws: NotRead.self) { try watch.sendEarlierLoadLook { _ in throw NotRead() } }
            #expect(try !watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .muscle)
            // The next start reads it.
            #expect(try start(folder).waiting.map(\.at) == [ms(picked)])
        }
    }

    @Test func aPackWithoutTheFieldLeavesTheWatchItsOwn() throws {
        try withFolder { folder in
            try earlier("pulse", in: folder)
            let watch = try start(folder)
            // An older iPhone app keeps the entry and confirms nothing.
            try watch.receive(pack(nil), now: noon)
            #expect(try !watch.keepLoadLook())
            #expect(watch.loadPick == .pulse && watch.waiting.count == 1)
            try watch.pickLoadLook(.bundle, at: noon, timeZone: utc)
            #expect(try watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .bundle)
        }
        try withFolder { folder in
            try earlier("daily", in: folder)
            let watch = try start(folder)
            try watch.receive(pack(nil), now: noon)
            #expect(watch.loadPick == nil)
            #expect(try !watch.keepLoadLook())
        }
    }

    @Test func aWordTheWatchDoesNotKnowIsChangeEveryDay() throws {
        try withFolder { folder in
            let watch = try start(folder)
            try watch.receive(pack("bundle"), now: noon)
            try watch.keepLoadLook()
            try watch.receive(pack("ribbon"), now: noon)
            #expect(watch.loadPick == .daily)
            #expect(try watch.keepLoadLook())
            #expect(LoadChoice.kept(in: folder) == .daily)
        }
    }
}
