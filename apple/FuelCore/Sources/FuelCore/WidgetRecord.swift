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
        /// Seconds.
        public var asleep: Double?
        public var hrv, resting, breathing, burn: Reading?

        public init(day: String, loadTop: Double) { (self.day, self.loadTop) = (day, loadTop) }
    }

    public struct Amounts: Codable, Equatable, Sendable {
        public var kcal, p: Double

        public init(kcal: Double, p: Double) { (self.kcal, self.p) = (kcal, p) }
        init(_ all: Pack.Macros) { self.init(kcal: all.kcal, p: all.p) }
    }

    /// `training` and `eaten` are about `day` only.
    public struct Food: Codable, Equatable, Sendable {
        public var day: String
        public var training: Bool
        public var rest, train, eaten: Amounts
        /// The workout still to do, such as "Push day".
        public var workout: String?

        public init(day: String, training: Bool, rest: Amounts, train: Amounts, eaten: Amounts, workout: String? = nil) {
            (self.day, self.training, self.rest, self.train) = (day, training, rest, train)
            (self.eaten, self.workout) = (eaten, workout)
        }
    }

    /// Whether there are scores to give: Apple Health was connected when the page last said. Nil until it has.
    public var scores: Bool?
    public var body: Body?
    public var food: Food?
    /// The choice of the Load look, a `LoadChoice`. Nil, or a word this version does not know, means "daily".
    public var loadLook: String?

    public init(scores: Bool? = nil, body: Body? = nil, food: Food? = nil, loadLook: String? = nil) {
        (self.scores, self.body, self.food, self.loadLook) = (scores, body, food, loadLook)
    }

    // MARK: Made by the app

    /// Takes the food and the Load look from the page's pack, and the page's word on whether scores may be shown. True when they may be now
    /// and might not before: then nothing worked them out yet, so call `takeBody` next.
    @discardableResult
    public mutating func take(pack json: Data, scores: Bool) -> Bool {
        let turnedOn = scores && self.scores != true
        self.scores = scores
        if !scores { body = nil }
        // A pack that does not read leaves the last food, which has its day, and the last look.
        if let pack = try? JSONDecoder().decode(Pack.self, from: json) {
            (food, loadLook) = (Food(pack), pack.loadLook?.choice)
        }
        return turnedOn
    }

    /// Today's scores and readings from the files in `folder`, the one `fuel.json` is in. While Apple Health is not connected
    /// there are none. While the readings are read again after an update the last ones stand. So they do when this throws, such as
    /// while the phone is locked.
    public mutating func takeBody(folder: URL, now: Date = .now, calendar: Calendar) throws {
        guard scores == true else { return body = nil }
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
        (band, from, to, asleep) = (reply.band, reply.loadFrom, reply.loadTo, reply.asleep)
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
        // A day marked by hand is the mark. Else it is a training day because sets are done, and then the program's
        // next workout is one for another day.
        // On a marked day the sets say it: the page sends a day with nothing left to do only when it was trained today.
        let done = pack.training && pack.mark != true || pack.program?.days.contains(where: \.finished) == true
        let next = pack.program.flatMap { program in
            program.days.first { $0.cycle == program.next.cycle && $0.day == program.next.day }?.name
        }
        self.init(
            day: pack.day, training: pack.mark ?? pack.training, rest: .init(pack.targets.rest),
            train: .init(pack.targets.train), eaten: .init(pack.eaten),
            workout: done || pack.mark == false ? nil : next)
    }
}

extension Pack.Workout {
    /// Something was done, and every exercise has its sets or is skipped.
    fileprivate var finished: Bool {
        func done(_ exercise: Pack.Exercise) -> Int { exercise.rows.count(where: \.done) }
        return exercises.contains { done($0) > 0 } && exercises.allSatisfy { $0.skipped || done($0) >= $0.sets }
    }
}
