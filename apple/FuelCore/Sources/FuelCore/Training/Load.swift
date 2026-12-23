import Foundation

/// Loads are kg everywhere and shown in the pack's unit, to at most two decimals, as the page shows them.
public enum LoadText {
    public static func shown(kg: Double, unit: String) -> Double {
        round((unit == "lb" ? kg / BodyWeight.kgPerLb : kg) * 100) / 100
    }

    public static func kg(shown: Double, unit: String) -> Double {
        round((unit == "lb" ? shown * BodyWeight.kgPerLb : shown) * 1000) / 1000
    }

    public static func number(_ value: Double) -> String {
        value.formatted(
            .number.precision(.fractionLength(0...2)).grouping(.never).locale(Locale(identifier: "en_US_POSIX")))
    }

    /// "185 × 8", or the part of it that is known: "8 reps", "185 lb", or nothing.
    public static func set(kg: Double?, reps: Double?, unit: String, named: Bool = false) -> String {
        let weight = kg.map { number(shown(kg: $0, unit: unit)) }
        switch (weight, reps.map(number)) {
        case (let weight?, let reps?): return named ? "\(weight) \(unit) × \(reps)" : "\(weight) × \(reps)"
        case (nil, let reps?): return "\(reps) reps"
        case (let weight?, nil): return "\(weight) \(unit)"
        case (nil, nil): return ""
        }
    }
}

/// A number the crown changes, one step a click. A blank one stays blank until the crown is turned, and then
/// starts at `base`.
public struct Dial: Equatable, Sendable {
    public let start: Double?
    public let base: Double
    public let step: Double

    public init(start: Double?, base: Double = 0, step: Double) {
        (self.start, self.base, self.step) = (start, max(base, 0), step > 0 ? step : 1)
    }

    public func value(turned clicks: Int) -> Double? {
        guard clicks != 0 else { return start }
        let value: Double
        if let start {
            value = start + Double(clicks) * step
        } else {
            value = base + Double(clicks > 0 ? clicks - 1 : clicks) * step
        }
        return round(max(value, 0) * 100) / 100
    }

    /// The clicks down to zero, where the crown stops.
    public var lowest: Int { -Int(((start ?? base) / step).rounded(.up)) }
}
