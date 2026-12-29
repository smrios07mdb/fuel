import Foundation
import Testing

@testable import FuelCore

private let dataKey = FileStore.dataKey
private let keptKey = "fuel.v1.unreadable"

/// A store in its own empty folder, removed after the test.
private func withStore(_ body: (FileStore, URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(FileStore(folder: folder), folder)
}

private func contents(_ folder: URL, _ name: String) -> String? {
    try? String(contentsOf: folder.appending(path: name), encoding: .utf8)
}

@Test func theDataIsFuelJSONAndTheOneBeforeItIsKept() throws {
    try withStore { store, folder in
        #expect(try store.value(for: dataKey) == nil)
        try store.set("first", for: dataKey)
        try store.set("second", for: dataKey, keepingPrevious: true)
        #expect(contents(folder, "fuel.json") == "second")
        #expect(contents(folder, "fuel.previous.json") == "first")
        // A save with nothing new does not push the previous one out.
        try store.set("second", for: dataKey, keepingPrevious: true)
        #expect(contents(folder, "fuel.previous.json") == "first")
        // A second start reads the same data.
        #expect(try FileStore(folder: folder).value(for: dataKey) == "second")
    }
}

@Test func anUnreadableFileNeverBecomesThePreviousGoodOne() throws {
    try withStore { store, folder in
        try store.set("good", for: dataKey)
        try store.set("good too", for: dataKey, keepingPrevious: true)
        try Data("damaged".utf8).write(to: folder.appending(path: "fuel.json"))

        let text = try #require(try store.value(for: dataKey))
        try store.set(text, for: keptKey)
        try store.set("new", for: dataKey)

        #expect(contents(folder, keptKey) == "damaged")
        #expect(contents(folder, "fuel.previous.json") == "good")
        #expect(contents(folder, "fuel.json") == "new")
    }
}

@Test func bytesThatAreNotTextAreKeptExactly() throws {
    try withStore { store, folder in
        let damaged = Data([0x7B, 0xFF, 0xFE, 0x7D])
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try damaged.write(to: folder.appending(path: "fuel.json"))

        let text = try #require(try store.value(for: dataKey))
        #expect(text.hasPrefix("\u{FFFD}"))
        try store.set(text, for: keptKey)

        #expect(try Data(contentsOf: folder.appending(path: keptKey)) == damaged)
    }
}

@Test func aWriteThatFailsSaysSoAndLeavesTheFileAsItWas() throws {
    try withStore { store, folder in
        try store.set("good", for: dataKey)
        // A folder nothing can be added to, as far as an atomic write is concerned.
        try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
        defer { try? FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path) }

        #expect(throws: (any Error).self) { try store.set("new", for: dataKey) }
        #expect(store.answer(#"{"fuel":"set","key":"fuel.v1","value":"new"}"#) == #"{"ok":false}"#)
        #expect(contents(folder, "fuel.json") == "good")
    }
}

@Test func aFileThatCannotBeReadIsNeverWrittenOver() throws {
    try withStore { store, folder in
        try store.set("good", for: dataKey)
        let file = folder.appending(path: "fuel.json").path
        try FileManager.default.setAttributes([.posixPermissions: 0o000], ofItemAtPath: file)
        #expect(throws: (any Error).self) { _ = try store.value(for: dataKey) }

        // Also once it can be read again: the page is still holding an empty log.
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file)
        #expect(throws: FileStore.Failure.self) { try store.set("empty", for: dataKey) }
        #expect(contents(folder, "fuel.json") == "good")
    }
}

@Test func theCallsFromThePageAreAnsweredInJSON() throws {
    try withStore { store, _ in
        #expect(store.answer(#"{"fuel":"get","key":"fuel.v1"}"#) == #"{"ok":true}"#)
        #expect(store.answer(#"{"fuel":"set","key":"fuel.v1","value":"a","keepPrevious":false}"#) == #"{"ok":true}"#)
        #expect(store.answer(#"{"fuel":"get","key":"fuel.v1"}"#).contains(#""value":"a""#))
        #expect(store.answer(#"{"fuel":"set","key":"fuel.v1.unreadable.open","value":"x"}"#) == #"{"ok":true}"#)
        #expect(store.answer(#"{"fuel":"remove","key":"fuel.v1.unreadable.open"}"#) == #"{"ok":true}"#)
        #expect(store.answer(#"{"fuel":"get","key":"fuel.v1.unreadable.open"}"#) == #"{"ok":true}"#)
    }
}

@Test(arguments: ["../outside", "fuel.v1/../x", "fuel.v1.unreadable/..", "fuel.json", ""])
func aKeyCannotNameAnyOtherFile(key: String) throws {
    try withStore { store, _ in
        #expect(throws: FileStore.Failure.self) { try store.set("x", for: key) }
    }
}

@Test func theDataCannotBeRemoved() throws {
    try withStore { store, folder in
        try store.set("good", for: dataKey)
        #expect(throws: FileStore.Failure.self) { try store.remove(dataKey) }
        #expect(contents(folder, "fuel.json") == "good")
    }
}

/// The page saves its starter data on a phone that has nothing. Twice, and both files would hold only that.
@Test func aPhoneWithOnlyThePreviousFileIsNotAnEmptyOne() throws {
    try withStore { store, folder in
        try store.set("a year of food", for: dataKey)
        try store.set("a year of food and lunch", for: dataKey, keepingPrevious: true)
        try FileManager.default.removeItem(at: folder.appending(path: "fuel.json"))

        let again = FileStore(folder: folder)
        #expect(try again.value(for: dataKey) == "a year of food")
        try again.set("a year of food and dinner", for: dataKey, keepingPrevious: true)
        #expect(contents(folder, "fuel.json") == "a year of food and dinner")
        #expect(contents(folder, "fuel.previous.json") == "a year of food")
    }
}

@Test func aPreviousFileThatCannotBeReadIsNotAnEmptyPhoneEither() throws {
    try withStore { store, folder in
        try store.set("first", for: dataKey)
        try store.set("second", for: dataKey, keepingPrevious: true)
        try FileManager.default.removeItem(at: folder.appending(path: "fuel.json"))
        let previous = folder.appending(path: "fuel.previous.json").path
        try FileManager.default.setAttributes([.posixPermissions: 0o000], ofItemAtPath: previous)
        defer { try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: previous) }

        #expect(throws: (any Error).self) { try store.value(for: dataKey) }
        #expect(throws: (any Error).self) { try store.set("starter data", for: dataKey) }
        #expect(contents(folder, "fuel.json") == nil)
    }
}
