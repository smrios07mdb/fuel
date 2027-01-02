import AppIntents
import FuelCore
import PictureWords
import SwiftUI

// A double tap on the iPhone's back (`docs/body.md`, "A double tap on the iPhone"): a shortcut takes a screenshot of
// Apple's Readiness page and hands it to this action. iOS 26 is the first with a button in such a notice.

@available(iOS 26.0, *)
struct LogReadiness: AppIntent {
    static let title: LocalizedStringResource = "Log Apple’s Readiness"
    static let description = IntentDescription(
        "Reads the score from a screenshot of Readiness in the Health app and saves it in mTOR. The picture is not kept.")

    /// The screenshot of the action before it is filled in by itself.
    @Parameter(
        title: "Screenshot", supportedContentTypes: [.image], inputConnectionBehavior: .connectToPreviousIntentResult)
    var screenshot: IntentFile

    static var parameterSummary: some ParameterSummary { Summary("Log Apple’s Readiness from \(\.$screenshot)") }

    @MainActor func perform() async throws -> some IntentResult & ShowsSnippetIntent {
        let time = Date.now
        // The picture is only ever in memory. Our own number of this moment is worked out meanwhile.
        async let live: Void = BodyReads.shared.freshLive(within: .seconds(8))
        let read = try? await PictureText.readiness(in: screenshot.data)
        await live
        let shown = ShowReadiness()
        if let read {
            do {
                let (added, now) = try PhoneLink.shared.save(read, at: time)
                switch added {
                case .saved(let entry): (shown.state, shown.id) = (.saved, entry.id)
                case .already(let entry): (shown.state, shown.id) = (.already, entry.id)
                case .filled(let entry, let new, let what):
                    (shown.state, shown.id, shown.added, shown.differs) = (.filled, entry.id, new.text, what)
                case .differs(let entry, let what): (shown.state, shown.id, shown.differs) = (.differs, entry.id, what)
                case .noScore: shown.state = .noScore
                }
                shown.now = now
                shown.there = read.there.map(\.name)
                // Settings counts it.
                NotificationCenter.default.post(name: PhoneLink.arrived, object: nil)
            } catch {
                shown.state = .failed
            }
        }
        return .result(snippetIntent: shown)
    }
}

/// The notice. iOS asks for it again after Undo, so it says what stands then.
@available(iOS 26.0, *)
struct ShowReadiness: SnippetIntent {
    enum State: String, AppEnum {
        case saved, already, filled, differs, noScore, unread, failed
        static let typeDisplayRepresentation: TypeDisplayRepresentation = "Notice"
        static let caseDisplayRepresentations: [State: DisplayRepresentation] = [
            .saved: "Saved", .already: "Already saved", .filled: "Added", .differs: "Not changed", .noScore: "No score",
            .unread: "Not read", .failed: "Not saved",
        ]
    }

    static let title: LocalizedStringResource = "Apple’s Readiness"
    static let isDiscoverable = false

    @Parameter(title: "State") var state: State
    @Parameter(title: "Log") var id: String
    @Parameter(title: "ATP") var now: Double?
    /// The names of the parts seen on the picture.
    @Parameter(title: "Parts seen") var there: [String]
    /// What the picture added to the log, as text (`AppleAdded`).
    @Parameter(title: "Added") var added: String?
    /// Where the picture says something else than the log.
    @Parameter(title: "Differs") var differs: [String]

    init() { (state, id, there, differs) = (.unread, "", [], []) }

    private var notice: AppleNotice {
        switch state {
        case .unread: return .unread
        case .failed: return .failed
        case .noScore: return .noScore
        case .saved, .already, .filled, .differs:
            guard let entry = try? PhoneLink.shared.apple.score(id) else { return .undone }
            let what: AppleScores.Added =
                switch state {
                case .already: .already(entry)
                case .filled: .filled(entry, added.flatMap(AppleAdded.init(text:)) ?? AppleAdded(), differs: differs)
                case .differs: .differs(entry, differs)
                default: .saved(entry)
                }
            let seen = Set(ApplePart.allCases.filter { there.contains($0.name) })
            return AppleNotice(what, shown: now, there: seen)
        }
    }

    @MainActor func perform() async throws -> some IntentResult & ShowsSnippetView {
        .result(view: ReadinessNotice(notice: notice))
    }
}

@available(iOS 26.0, *)
struct UndoReadiness: AppIntent {
    static let title: LocalizedStringResource = "Undo Apple’s Readiness"
    static let isDiscoverable = false

    @Parameter(title: "Log") var id: String
    /// Only what a second picture added (`AppleAdded`). Without it the log goes.
    @Parameter(title: "Added") var added: String?

    init() {}
    init(id: String, added: AppleAdded? = nil) { (self.id, self.added) = (id, added?.text) }

    @MainActor func perform() async throws -> some IntentResult {
        if let added = added.flatMap(AppleAdded.init(text:)) {
            try PhoneLink.shared.apple.takeBack(added, from: id)
        } else {
            try PhoneLink.shared.apple.takeBack(id)
        }
        NotificationCenter.default.post(name: PhoneLink.arrived, object: nil)
        return .result()
    }
}

@available(iOS 26.0, *)
private struct ReadinessNotice: View {
    let notice: AppleNotice
    /// Darker than iOS's own grey, which is hard to read at this size.
    private let quiet = Color.primary.opacity(0.7)

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(notice.title).font(.headline)
            if !notice.rows.isEmpty {
                Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 14, verticalSpacing: 6) {
                    ForEach(notice.rows, id: \.name) { row in
                        GridRow {
                            Text(row.name).foregroundStyle(quiet)
                            Text(row.said)
                        }
                    }
                }
            }
            Text(notice.note).foregroundStyle(quiet)
            if let next = notice.next { Text(next) }
            if let id = notice.undo {
                Button(intent: UndoReadiness(id: id, added: notice.added)) { Text("Undo").frame(maxWidth: .infinity, minHeight: 32) }
                    .buttonStyle(.bordered)
            }
        }
        .font(.body)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }
}
