import Foundation

/// Everything the watch needs to work alone, as the page worked it out (`makePack` in `page/data.js`).
/// Loads and weights are kg, and `unit` says which to show. The texts are ready to show.
public struct Pack: Codable, Equatable, Sendable {
    public struct Macros: Codable, Equatable, Sendable {
        public var kcal, p, c, f: Double

        public init(kcal: Double = 0, p: Double = 0, c: Double = 0, f: Double = 0) {
            (self.kcal, self.p, self.c, self.f) = (kcal, p, c, f)
        }
    }

    public struct Targets: Codable, Equatable, Sendable {
        public var rest, train: Macros
    }

    public struct Meal: Codable, Equatable, Sendable {
        public var name: String
        public var items: [Entry.Item]
    }

    public struct Weight: Codable, Equatable, Sendable {
        public struct Earlier: Codable, Equatable, Sendable {
            public var day: String
            public var kg: Double
        }

        public var day: String
        public var kg: Double
        /// The watch entry that logged it, and what stands without it, for an Undo here.
        public var from: String?
        public var before: Earlier?

        public init(day: String, kg: Double) {
            (self.day, self.kg) = (day, kg)
        }
    }

    public struct Program: Codable, Equatable, Sendable {
        public struct Position: Codable, Equatable, Sendable {
            public var cycle, day: Int
        }

        public var block, name: String
        /// The workout the phone's Train tab would open on.
        public var next: Position
        /// The days left in that cycle and the next, and any trained today, in order.
        public var days: [Workout]
    }

    /// How hard a workout felt, 1 to 10, and whether he had caffeine before it. A field is nil when it was not
    /// answered: `caffeine` false means he said no.
    public struct Felt: Codable, Equatable, Sendable {
        public var effort: Int?
        public var caffeine: Bool?

        public init(effort: Int? = nil, caffeine: Bool? = nil) {
            (self.effort, self.caffeine) = (effort, caffeine)
        }
    }

    public struct Workout: Codable, Equatable, Sendable {
        public struct Step: Codable, Equatable, Sendable {
            public var text, amount: String
            public var optional, done: Bool
        }

        public struct Rest: Codable, Equatable, Sendable {
            public var between, last: Double?
        }

        public var cycle, day: Int
        /// True when the day was saved on the watch: it is done, also with sets left. Nil otherwise, and from an
        /// older phone app.
        public var saved: Bool?
        /// The answers the phone holds, on a day trained today. Nil with none, and from an older phone app.
        /// `WatchStore.felt` adds what waits here.
        public var felt: Felt?
        public var name, cycleName: String
        public var minutes: Double?
        public var general: [Step]
        public var warmupRest: Rest
        public var exercises: [Exercise]
    }

    public struct Exercise: Codable, Equatable, Sendable {
        public struct Load: Codable, Equatable, Sendable {
            public var weight, reps: Double?
        }

        /// A working set: what a tap on Done would log.
        public struct Row: Codable, Equatable, Sendable {
            public var weight, reps: Double?
            public var done: Bool
        }

        /// A warm-up set as it stands: `weight` and `reps` are the changed numbers, else the program's suggestion.
        public struct Warmup: Codable, Equatable, Sendable {
            public var percent: Double
            public var reps: String
            public var weight: Double?
            public var done: Bool
        }

        public var slot: Int
        public var exercise, name: String
        public var sets: Int
        public var reps: String
        public var rest: Double
        public var step: Double?
        public var superset: String
        public var skipped: Bool
        /// The watch entry that skipped it. Nil when it was skipped on the phone, and from an older phone app.
        public var skipFrom: String?
        public var cue, note, last, target: String
        public var lastSets: [Load]
        public var rows: [Row]
        public var warmups: [Warmup]
        /// What the slot can be swapped to, as the phone's swap sheet offers it. Nil from an older phone app, and
        /// when there is nothing to swap to: the watch then offers no Swap.
        public var swaps: [Choice]?
        /// True when the slot holds another exercise than the program's.
        public var swapped: Bool?
        /// The exercise the phone puts back when the watch takes back every set of this one. Set only when a set from
        /// the watch swapped the slot.
        public var before: String?
        /// The note Sergio typed for this exercise on the iPhone. Nil with none, and from an older phone app. `note`
        /// is the program's words.
        public var myNote: String?
    }

    /// One thing to swap to: the slot as the phone would fill it right after that swap.
    public struct Choice: Codable, Equatable, Sendable {
        public var exercise, name: String
        public var rest: Double
        public var step: Double?
        public var cue, last, target: String
        public var lastSets: [Exercise.Load]
        public var rows: [Exercise.Row]
        public var warmups: [Exercise.Warmup]
        /// The one the program has in that slot.
        public var original: Bool?
        /// Its own note: a note stays with the exercise, not the slot.
        public var myNote: String?
    }

    /// Load's colour and the card, each the word of its choice. They stay words here, so that a pack with a word this
    /// version does not know still reads: `LoadColour(saved:)` and `ScoreCard(saved:)` make it the first choice.
    public struct Colours: Codable, Equatable, Sendable {
        public var load, card: String?

        public init(load: String? = nil, card: String? = nil) { (self.load, self.card) = (load, card) }
    }

    public var format: String
    public var version: Int
    public var at: Int64
    /// The phone's date when it made the pack. `eaten` and `training` are about this day.
    public var day: String
    public var unit: String
    public var targets: Targets
    public var training: Bool
    /// Set when the day was marked as a training or a rest day by hand.
    public var mark: Bool?
    public var eaten: Macros
    public var saved, recent: [Meal]
    public var weight: Weight?
    public var program: Program?
    /// His last caffeine answer, for any workout. It only marks that half of the choice. Nil before the first, and from
    /// an older phone app.
    public var caffeineLast: Bool?
    /// The two choices for the scores (`docs/watch-sync.md`, "The two colours in the pack"). Nil from an older phone app.
    public var colours: Colours?
    /// The readings ticked in Edit on Today, in his order, by their ids in `body.numbers`. Nil from an older phone app.
    public var chosen: [String]?
    /// The entries now in the phone's data. The watch forgets them.
    public var added: [String]
    /// Entries done before this are dropped: asked for on the phone after older data was brought back.
    public var dropBefore: Int64
    /// Send again each entry done from this time on that the phone had and `added` lacks, such as after older data was
    /// brought back there. What was dropped or erased on purpose is from before it. From an older phone app it is nil,
    /// or there only after a restore in mTOR.
    public var sendAgainFrom: Int64?
    /// Sleep, Ready and Load. Nil from an older phone app, and before Apple Health was read.
    public var body: PackBody?
}

extension Pack {
    /// Why a watch cannot read this pack, with the name of the field, such as "program.days[0].exercises[2].rest is
    /// missing". Nil when it can.
    static func fault(in json: Data) -> String? {
        do {
            _ = try JSONDecoder().decode(Pack.self, from: json)
            return nil
        } catch DecodingError.dataCorrupted(let context) where context.codingPath.isEmpty {
            // The system does not say where a fraction stands for a whole number, or a text that is broken.
            return "\(place(in: json) ?? "the pack") does not read"
        } catch { return words(error) }
    }

    private static func place(in json: Data) -> String? {
        let tree: Any
        do {
            tree = try JSONSerialization.jsonObject(with: json)
        } catch {
            // The last field name before the place where it breaks. A quote inside a text has a backslash before it.
            guard let index = (error as NSError).userInfo["NSJSONSerializationErrorIndex"] as? Int else { return nil }
            return String(decoding: json.prefix(index), as: UTF8.self)
                .matches(of: /[{,]\s*"([A-Za-z]+)"\s*:/).last.map { String($0.1) }
        }
        // With only the first few fractions left in it the pack reads, and with one more it does not: that one.
        func fails(_ count: Int) -> (Bool, last: String?) {
            var (left, last) = (count, String?.none)
            func cut(_ value: Any, _ path: String) -> Any {
                if let fields = value as? [String: Any] {
                    return Dictionary(uniqueKeysWithValues: fields.sorted { $0.key < $1.key }.map { key, value in
                        (key, cut(value, path.isEmpty ? key : "\(path).\(key)"))
                    })
                }
                if let list = value as? [Any] { return list.enumerated().map { cut($1, "\(path)[\($0)]") } }
                guard let number = value as? NSNumber, Int64(exactly: number.doubleValue) == nil else { return value }
                guard left > 0 else { return 0 }
                (left, last) = (left - 1, path)
                return number
            }
            let data = try? JSONSerialization.data(withJSONObject: cut(tree, ""))
            return (data.map { (try? JSONDecoder().decode(Pack.self, from: $0)) == nil } ?? true, last)
        }
        var (reads, breaks) = (0, 1)
        guard !fails(0).0 else { return nil }
        while !fails(breaks).0 {
            // Every fraction is in, and it still reads.
            guard breaks < 1 << 20 else { return nil }
            (reads, breaks) = (breaks, breaks * 2)
        }
        while breaks - reads > 1 {
            let middle = (reads + breaks) / 2
            if fails(middle).0 { breaks = middle } else { reads = middle }
        }
        return fails(breaks).last
    }

    /// An error in words for a log, with the field and never its value: the system's own words can hold that.
    static func words(_ error: any Error) -> String {
        func name(_ path: [any CodingKey]) -> String {
            let name = path.reduce("") { text, key in
                key.intValue.map { "\(text)[\($0)]" } ?? (text.isEmpty ? key.stringValue : "\(text).\(key.stringValue)")
            }
            return name.isEmpty ? "the pack" : name
        }
        switch error {
        case DecodingError.keyNotFound(let key, let context): return "\(name(context.codingPath + [key])) is missing"
        case DecodingError.valueNotFound(let type, let context): return "\(name(context.codingPath)) is null, not \(type)"
        case DecodingError.typeMismatch(let type, let context): return "\(name(context.codingPath)) is not \(type)"
        case DecodingError.dataCorrupted(let context): return "\(name(context.codingPath)) does not read"
        case EncodingError.invalidValue(_, let context): return "\(name(context.codingPath)) cannot be written"
        default:
            let error = error as NSError
            return "\(error.domain) \(error.code)"
        }
    }

    /// Load's colour as chosen on the iPhone. The watch has no card, so it reads this one only.
    public var loadColour: LoadColour { LoadColour(saved: colours?.load) }
}

extension Pack.Exercise {
    /// Sergio's note, whole, as the note screen shows it. Nil with nothing to read.
    public var yourNote: String? {
        let words = myNote?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return words.isEmpty ? nil : words
    }

    /// The same on the one line it has under the exercise name.
    public var yourNoteLine: String? {
        yourNote?.split(whereSeparator: \.isNewline).joined(separator: " ")
    }
}
