import Foundation

// What the watch's food and weight screens make and show.

extension Pack.Meal {
    /// The usual amount, added up.
    public var total: Pack.Macros {
        items.reduce(into: Pack.Macros()) { total, food in
            total.kcal += food.kcal
            total.p += food.p
            total.c += food.c
            total.f += food.f
        }
    }
}

extension Entry {
    /// The meal in its usual amount, in the slot for the time of day. A saved meal keeps its name as the group;
    /// a recent food is one food on its own and has none.
    public static func meal(
        _ meal: Pack.Meal, saved: Bool, at date: Date = .now, timeZone: TimeZone = .current
    ) -> Entry {
        var entry = Entry(.meal, at: date, timeZone: timeZone)
        entry.slot = Day.meal(date, timeZone: timeZone)
        entry.group = saved ? meal.name : nil
        entry.items = meal.items
        return entry
    }

    public static func undo(_ id: String, at date: Date = .now, timeZone: TimeZone = .current) -> Entry {
        var entry = Entry(.undo, at: date, timeZone: timeZone)
        entry.of = id
        return entry
    }

    /// Today's weight, as picked on the watch in tenths of `unit`.
    public static func weight(
        tenths: Int, unit: String, at date: Date = .now, timeZone: TimeZone = .current
    ) -> Entry {
        var entry = Entry(.weight, at: date, timeZone: timeZone)
        entry.kg = BodyWeight.kg(tenths: tenths, unit: unit)
        return entry
    }
}

/// Weights are kg everywhere and shown in the pack's unit, to one decimal. The sums are the page's `toDisp`
/// and `toKg`, so the phone shows the number that was picked.
public enum BodyWeight {
    static let kgPerLb = 0.45359237

    public static func tenths(kg: Double, unit: String) -> Int {
        Int(((unit == "lb" ? kg / kgPerLb : kg) * 10).rounded())
    }

    public static func kg(tenths: Int, unit: String) -> Double {
        let value = Double(tenths) / 10
        return ((unit == "lb" ? value * kgPerLb : value) * 1000).rounded() / 1000
    }

    public static func text(tenths: Int) -> String {
        "\(tenths / 10).\(tenths % 10)"
    }
}

/// What is left of a target, as a whole number. Past the target it is the amount over.
public struct Remaining: Equatable, Sendable {
    public let amount: Int
    public let over: Bool

    /// The target and the amount eaten are each rounded before one is taken from the other, as the page does
    /// (`foodFigs`), so that every screen shows the same number.
    public init(target: Double, eaten: Double) {
        let whole = Int(target.rounded()) - Int(eaten.rounded())
        (amount, over) = (abs(whole), whole < 0)
    }

    public var word: String { over ? "over" : "left" }

    /// The part of the target already eaten, from 0 to 1.
    public static func eaten(left: Double, target: Double) -> Double {
        target > 0 ? min(max((target - left) / target, 0), 1) : 0
    }
}

extension Day {
    /// How an earlier day is named beside its weight: "today", "yesterday", "on Monday", or "on Dec 2" from a
    /// week back.
    public static func since(_ day: String, today: String) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        guard let then = formatter.date(from: day), let now = formatter.date(from: today),
            let days = calendar.dateComponents([.day], from: then, to: now).day
        else { return "on \(day)" }
        switch days {
        case 0: return "today"
        case 1: return "yesterday"
        case 2..<7: formatter.dateFormat = "EEEE"
        default: formatter.dateFormat = "MMM d"
        }
        return "on \(formatter.string(from: then))"
    }
}
