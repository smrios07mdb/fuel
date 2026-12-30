import Foundation

/// What the iPhone widgets show, in one small file that the app writes and the widgets read (`docs/watch-sync.md`,
/// "The copy for the iPhone widgets"). Nil is not known, never zero.
public struct WidgetRecord: Codable, Equatable, Sendable {
    /// One reading against its usual, as `BodyScreen.Number` has it.
    public struct Reading: Codable, Equatable, Sendable {
        public var value: Double
        /// 0 is the same as usual.
        public var diff: Double?
        /// "good" or "look".
        public var tone: String?

        public init(_ value: Double, diff: Double? = nil, tone: String? = nil) {
            (self.value, self.diff, self.tone) = (value, diff, tone)
        }
    }

    public struct Body: Codable, Equatable, Sendable {
        public var day: String
        public var sleep, ready, load: Double?
        /// The top of the scale that Load and its aim are on.
        public var loadTop: Double
        /// The word of Ready's band, from the shared rules.
        public var band: String?
        /// The Load to aim for.
        public var from, to: Double?
        /// Seconds: how long he slept, and how long he needed to. A file of an older app has no `needed`.
        public var asleep, needed: Double?
        public var hrv, resting, breathing, burn: Reading?
        /// How long the day goes on past its midnight with nothing newer (`LongDay`). Nil with no Ready, and in a file of an
        /// older app.
        public var until: Date?

        public init(day: String, loadTop: Double) { (self.day, self.loadTop) = (day, loadTop) }
    }

    public struct Amounts: Codable, Equatable, Sendable {
        public var kcal, p: Double

        public init(kcal: Double, p: Double) { (self.kcal, self.p) = (kcal, p) }
        init(_ all: Pack.Macros) { self.init(kcal: all.kcal, p: all.p) }
    }

    /// What the page last said. `training`, `mark` and `eaten` are about `day` only.
    public struct Food: Codable, Equatable, Sendable {
        public var day: String
        public var training: Bool
        /// Set when the day was marked by hand: then no set changes it. A file of an older app has none.
        public var mark: Bool?
        public var rest, train, eaten: Amounts

        public init(
            day: String, training: Bool, mark: Bool? = nil, rest: Amounts, train: Amounts, eaten: Amounts
        ) {
            (self.day, self.training, self.mark) = (day, training, mark)
            (self.rest, self.train, self.eaten) = (rest, train, eaten)
        }
    }

    /// Whether there are scores to give: Apple Health was connected when the page last said. Nil until it has.
    public var scores: Bool?
    public var body: Body?
    public var food: Food?
    /// What came from the watch since, by day. It is kept apart from `food`, so that a meal the page takes in is never
    /// counted twice. Nil with none.
    public var waiting: [String: Waiting]?
    /// The two choices of the last pack: the card the widgets stand on, and Load's colour. Nil in a file from before them.
    public var colours: Pack.Colours?

    public init(scores: Bool? = nil, body: Body? = nil, food: Food? = nil) {
        (self.scores, self.body, self.food) = (scores, body, food)
    }

    // MARK: Made by the app

    /// Takes the food from the page's pack, and the page's word on whether scores may be shown. True when they may be now
    /// and might not before: then nothing worked them out yet, so call `takeBody` next. The pack may hold what waited, so
    /// that is gone until `takeWaiting`, which comes next too.
    @discardableResult
    public mutating func take(pack json: Data, scores: Bool) -> Bool {
        let turnedOn = scores && self.scores != true
        self.scores = scores
        if !scores { body = nil }
        // A pack that does not read leaves the last food, which has its day.
        if let pack = try? JSONDecoder().decode(Pack.self, from: json) {
            (food, waiting) = (Food(pack), nil)
            colours = pack.colours
        }
        return turnedOn
    }

    /// Today's scores and readings from the files in `folder`, the one `fuel.json` is in. While Apple Health is not connected
    /// there are none. While the readings are read again after an update the last ones stand. So they do when this throws, such as
    /// while the phone is locked.
    public mutating func takeBody(folder: URL, now: Date = .now, calendar: Calendar) throws {
        guard scores == true else { return body = nil }
        let now = LongDay.now(folder: folder, now, calendar: calendar)
        let day = HealthDays.key(now, calendar)
        let updating = try BodyStore(folder: folder).updating()
        if updating, let body, body.sleep != nil || body.ready != nil || body.load != nil { return }
        var reply = try BodyScreen.reply(folder: folder, day: day, now: now, calendar: calendar)
        if updating, !reply.readings { return }
        reply.k = reply.of ?? day
        body = Body(reply, loadTop: try ScoreSettings.bundled().load.top)
    }

    // MARK: The file

    /// `folder` is the shared one, `FaceNumbers.folderName` in the app group.
    static func file(_ folder: URL) -> URL { folder.appending(path: "widget.json") }

    /// Nil with no file, or one that cannot be read.
    public static func kept(in folder: URL) -> WidgetRecord? {
        (try? Files.read(file(folder))).flatMap { $0 }
            .flatMap { try? JSONDecoder().decode(WidgetRecord.self, from: $0) }
    }

    /// Open from the first unlock after a start, for the lock screen, and out of the phone's backup.
    public func keep(in folder: URL) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var url = Self.file(folder)
        try JSONEncoder().encode(self).write(
            to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
    }
}

extension WidgetRecord.Body {
    init(_ reply: BodyScreen.Reply, loadTop: Double) {
        self.init(day: reply.k, loadTop: loadTop)
        (sleep, ready, load) = (reply.sleep, reply.ready, reply.load)
        (band, from, to) = (reply.band, reply.loadFrom, reply.loadTo)
        until = reply.ready == nil ? nil : reply.wake.map(LongDay.end)
        (asleep, needed) = (reply.asleep, reply.needed)
        func reading(_ id: String) -> WidgetRecord.Reading? {
            guard let number = reply.numbers.first(where: { $0.id == id }), let value = number.value else { return nil }
            return WidgetRecord.Reading(value, diff: number.diff, tone: number.tone)
        }
        (hrv, resting) = (reading("hrv"), reading("resting"))
        (breathing, burn) = (reading("breathing"), reading("burn"))
    }
}

extension WidgetRecord.Food {
    /// Nil with no targets saved.
    init?(_ pack: Pack) {
        guard pack.targets.rest.kcal > 0 else { return nil }
        // A day marked by hand is the mark. Else it is a training day because sets are done.
        self.init(
            day: pack.day, training: pack.mark ?? pack.training, mark: pack.mark, rest: .init(pack.targets.rest),
            train: .init(pack.targets.train), eaten: .init(pack.eaten))
    }
}
