import Foundation

/// The three looks of Load, on the round face part (`docs/body.md`, "Watch") and the large iPhone widget. Their
/// shapes are `stack`, `pulse` and `bundle` in `docs/body/load-face/source/gen.py`.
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
    /// One colour: a tinted face or a tinted or clear Home Screen, where only how solid a colour is counts.
    case tint
}

/// The numbers the three looks are drawn from, in a box of 56.
public struct LoadDrawing: Equatable, Sendable {
    public enum State: Equatable, Sendable { case today, old, noScore }

    /// From the top of the box down to its foot.
    public struct Span: Equatable, Sendable {
        public let top, bottom: Double
    }

    /// One stripe of the muscle. Pink runs from `lit` down to the stripe's foot, and there is none when nil.
    public struct Stripe: Equatable, Sendable {
        public let span: Span
        public let lit: Double?
    }

    /// One heartbeat of the pulse, from `x` to `x + beatWidth`.
    public struct Beat: Equatable, Sendable {
        public enum Kind: Equatable, Sendable {
            case done
            /// Still missing to reach the low end of the aim.
            case missing
            /// Past the high end of the aim.
            case over
        }

        public let x: Double
        public let kind: Kind
    }

    /// One round fibre of the bundle, by its middle.
    public struct Fibre: Equatable, Sendable {
        public enum Kind: Equatable, Sendable {
            case done, rest
            /// Still missing to reach the low end of the aim.
            case aim
        }

        public let x, y: Double
        public let kind: Kind
    }

    public static let box = 56.0

    public let state: State
    /// The Load with one decimal, or two dashes.
    public let number: String
    /// How far Load is along its scale, from 0 to 1.
    private let part: Double
    /// Nil when there is no lime to draw: no aim range, or no score of today.
    private let aim: ClosedRange<Double>?

    public init(_ face: BodyFace) {
        state = face.load == .unknown ? .noScore : face.load.old ? .old : .today
        number = face.load.text
        part = face.load.part
        aim = state == .today ? face.loadAim : nil
    }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace) {
        state = face.load == .unknown ? .noScore : .today
        number = face.load.text
        part = face.load.part
        aim = state == .today ? face.aimPart : nil
    }

    private init(number: String, part: Double, aim: ClosedRange<Double>) {
        (state, self.number, self.part, self.aim) = (.today, number, part, aim)
    }

    /// Made-up numbers that show a look in Settings, the ones of the iPhone's page: 12.6 inside an aim of 11.5 to 14.5.
    public static let sample = LoadDrawing(number: "12.6", part: 12.6 / 21, aim: 11.5 / 21...14.5 / 21)

    // MARK: Against the aim

    /// How many beats or fibres there are to draw, how many of them are done, and how many of those are past the aim.
    /// Under the low end one is always left to do, and over the high end the last is always past it, also when Load
    /// and the aim round to the same count.
    private func marks(_ count: (Double) -> Int) -> (total: Int, done: Int, over: Int) {
        let done = state == .noScore ? 0 : count(part)
        guard let aim else { return (done, done, 0) }
        if part < aim.lowerBound {
            let total = max(count(aim.lowerBound), 1)
            return (total, min(done, total - 1), 0)
        }
        if part > aim.upperBound {
            let total = max(done, 1)
            return (total, total, max(1, total - count(aim.upperBound)))
        }
        return (done, done, 0)
    }

    // MARK: The muscle

    public static let discRadius = 26.5
    public static let pillWidth = 4.8
    /// The left edge of each of the two lime pills.
    public static let pillXs = [0.6, 50.6]

    private static let discTop = 3.5
    private static let discFoot = 52.5

    private func height(_ part: Double) -> Double { Self.discFoot - (Self.discFoot - Self.discTop) * part }

    /// Seven stripes of 3 points of Load each, from the foot up.
    public var stripes: [Stripe] {
        let tall = (Self.discFoot - Self.discTop) / 7
        return (0..<7).map { i in
            let bottom = Self.discFoot - Double(i) * tall - 0.55
            let top = Self.discFoot - Double(i + 1) * tall + 0.55
            let lit = max(top, min(bottom, height(part)))
            return Stripe(
                span: Span(top: top, bottom: bottom), lit: state != .noScore && bottom - lit > 0.4 ? lit : nil)
        }
    }

    /// From the low end of the aim to the high end.
    public var pill: Span? { aim.map { Span(top: height($0.upperBound), bottom: height($0.lowerBound)) } }

    // MARK: The pulse

    public static let beatWidth = 11.4

    private static func beatCount(_ part: Double) -> Int { min(4, Int(part * 4 + 0.5)) }

    /// None with no Load of at least an eighth of the scale, and none to aim for.
    public var beats: [Beat] {
        let (total, done, over) = marks(Self.beatCount)
        let start = Self.box / 2 - Self.beatWidth * Double(max(total, 1)) / 2
        return (0..<total).map { i in
            Beat(
                x: start + Double(i) * Self.beatWidth,
                kind: i >= done ? .missing : i >= done - over ? .over : .done)
        }
    }

    // MARK: The bundle

    public static let fibreRadius = 3.05
    /// The line under the number that the bundle's middle row sits on.
    private static let bundleMiddle = 40.0

    private static func fibreCount(_ part: Double) -> Int { Int(part * 19 + 0.5) }

    /// 19 fibres in rows of 3, 4, 5, 4 and 3 under the number, from the foot up and left to right: the order they turn
    /// pink in.
    public var fibres: [Fibre] {
        let step = 6.8
        let (total, done, _) = marks(Self.fibreCount)
        let rows: [(down: Double, count: Int)] = [(2, 3), (1, 4), (0, 5), (-1, 4), (-2, 3)]
        var places: [(x: Double, y: Double)] = []
        for row in rows {
            let first = Self.box / 2 - Double(row.count - 1) / 2 * step
            for k in 0..<row.count {
                places.append((first + Double(k) * step, Self.bundleMiddle + row.down * step * 0.866))
            }
        }
        return places.enumerated().map { i, place in
            Fibre(x: place.x, y: place.y, kind: i < done ? .done : i < total ? .aim : .rest)
        }
    }
}
