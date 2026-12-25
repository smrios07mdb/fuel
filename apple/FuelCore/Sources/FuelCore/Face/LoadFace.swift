import Foundation

/// The three looks Load had before the heart (`docs/today-health.md`, "Load is a heart"). Nothing is drawn from them.
/// The watch's "Load look" setting still names them.
public enum LoadLook: String, CaseIterable, Sendable {
    case muscle, pulse, bundle

    /// The look of the day `date` falls on: the days since Jan 1, 2026, divided by 3. A remainder of 0 is the
    /// muscle, 1 the pulse, 2 the bundle.
    public static func daily(_ date: Date, timeZone: TimeZone = .current) -> LoadLook {
        // Counted between the two days' names in UTC, where no day is an hour short.
        let calendar = HealthDays.calendar(TimeZone(identifier: "UTC")!)
        let first = HealthDays.start(of: "2026-01-01", calendar: calendar)!
        let day = HealthDays.start(of: Day.name(date, timeZone: timeZone), calendar: calendar) ?? first
        let days = calendar.dateComponents([.day], from: first, to: day).day ?? 0
        // Also for a clock set before 2026, where the remainder is negative.
        return allCases[(days % allCases.count + allCases.count) % allCases.count]
    }
}

/// The choice "Load look", made in Settings on the watch or the iPhone. The watch app writes the one that counts and the
/// face part reads it (`docs/watch-sync.md`, "The Load look").
public enum LoadChoice: String, CaseIterable, Sendable {
    case daily, muscle, pulse, bundle

    /// In the folder the watch app and the face parts share.
    static let file = "load-look.txt"

    public var name: String {
        switch self {
        case .daily: "Change every day"
        case .muscle: "The muscle"
        case .pulse: "The pulse"
        case .bundle: "The bundle"
        }
    }

    public func look(on date: Date, timeZone: TimeZone = .current) -> LoadLook {
        LoadLook(rawValue: rawValue) ?? .daily(date, timeZone: timeZone)
    }

    /// Change every day until he picks, and when what is kept cannot be read.
    public static func kept(in folder: URL?) -> LoadChoice {
        (try? folder.flatMap { try Files.read($0.appending(path: file)) })
            .flatMap { LoadChoice(rawValue: String(decoding: $0, as: UTF8.self)) } ?? .daily
    }

    public func keep(in folder: URL?) throws {
        guard let folder else { return }
        try Files.write(Data(rawValue.utf8), to: folder.appending(path: Self.file))
    }
}

/// The round Load part at one time: what it says and which look it has.
public struct LoadFace: Equatable, Sendable {
    public let face: BodyFace
    public let look: LoadLook
    public var date: Date { face.date }

    public init(_ face: BodyFace, choice: LoadChoice, timeZone: TimeZone = .current) {
        (self.face, look) = (face, choice.look(on: face.date, timeZone: timeZone))
    }

    /// The midnights that are given ahead, so that the look changes with the phone away and no new timeline.
    static let midnights = 7

    /// Now, then each of the next midnights. It only reads the folder.
    public static func timeline(folder: URL?, now: Date = .now, timeZone: TimeZone = .current) -> [LoadFace] {
        let body = folder.flatMap { try? WatchStore(folder: $0, now: now, readOnly: true) }?.pack?.body
        let choice = LoadChoice.kept(in: folder)
        var dates = [now]
        for _ in 0..<midnights { dates.append(Day.next(dates[dates.count - 1], timeZone: timeZone)) }
        return dates.map {
            LoadFace(BodyFace(body, at: $0, timeZone: timeZone), choice: choice, timeZone: timeZone)
        }
    }
}

/// What the drawing is put on.
public enum DrawingGround: CaseIterable, Sendable {
    /// The violet cell of an iPhone widget.
    case violet
    case light, black
    /// One colour: a tinted face, a tinted or clear Home Screen or the lock screen, where only how solid a colour is
    /// counts.
    case tint
}

/// The numbers the heart is drawn from, in a box of 56 (`heart` in `docs/cell-looks/source/heart.py`). The heights are
/// level, though the heart is tilted.
public struct LoadDrawing: Equatable, Sendable {
    public enum State: Equatable, Sendable { case today, old, noScore }

    /// From the top of the box down to its foot.
    public struct Span: Equatable, Sendable {
        public let top, bottom: Double
    }

    public static let box = 56.0
    /// Where a Load of 0 stands, and where one at the top of its scale does: the foot of the heart and the top of its
    /// body. The two vessels stand above that.
    public static let foot = 53.0
    public static let high = 11.0

    public let state: State
    /// The Load with one decimal, or two dashes.
    public let number: String
    /// Where the pink starts, down to the foot. Nil with nothing done.
    public let level: Double?
    /// What is over the aim, in red: from the Load down to the top of the aim. Nil unless the Load is over it, both
    /// as they show.
    public let over: Span?
    /// The two marks on the wall, from the high end of the aim down to the low end. Nil with no aim or no score of
    /// today.
    public let marks: Span?

    public init(_ face: BodyFace) {
        let state: State = face.load == .unknown ? .noScore : face.load.old ? .old : .today
        self.init(state, face.load.text, face.load.part, state == .today ? face.loadAim : nil)
    }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace) {
        let state: State = face.load == .unknown ? .noScore : .today
        self.init(state, face.load.text, face.load.part, state == .today ? face.aimPart : nil)
    }

    /// `part` and `aim` are how far along the scale they are, from 0 to 1.
    private init(_ state: State, _ number: String, _ part: Double, _ aim: ClosedRange<Double>?) {
        func height(_ part: Double) -> Double { Self.foot - (Self.foot - Self.high) * part }
        (self.state, self.number) = (state, number)
        level = state != .noScore && part > 0 ? height(part) : nil
        over = aim.flatMap { part > $0.upperBound ? Span(top: height(part), bottom: height($0.upperBound)) : nil }
        marks = aim.map { Span(top: height($0.upperBound), bottom: height($0.lowerBound)) }
    }

    /// Made-up numbers for the drawing beside a choice in the watch's Settings: 12.6 inside an aim of 11.5 to 14.5.
    public static let sample = LoadDrawing(.today, "12.6", 12.6 / 21, 11.5 / 21...14.5 / 21)
}
