import Foundation

/// Which time zone's midnight each day starts at. A day that was read keeps the start it was filed by, so after a move
/// the days before it stay as they were. The day of the move runs from midnight in the old zone to midnight in the new
/// one: 21 hours after a move of 3 hours east, 27 after one west. So each minute is in one day, and in one only.
/// After a move west that lands when the old zone is already a date ahead, the new zone starts with the next date where
/// he is, so his evening keeps its date. That holds too when the last read had begun that date: it begins again there,
/// and what was read of it counts for the date before.
struct DayZones: Sendable {
    struct Change: Codable, Equatable, Sendable {
        /// The first day of this zone, yyyy-MM-dd.
        var from: String
        /// Its name, such as America/New_York.
        var zone: String
        /// When the move was first seen: the phone was in this zone by then. Nil for the first zone, and for a move
        /// found before this was kept.
        var at: Date?
    }

    /// Oldest first.
    private(set) var changes: [Change]
    private var calendars: [Calendar]

    /// Every day by the one calendar.
    init(_ calendar: Calendar) {
        (changes, calendars) = ([Change(from: "", zone: calendar.timeZone.identifier)], [calendar])
    }

    /// `kept` is what was in force up to `until`, the last read, and he moved some time between that and `now`. The day it
    /// is now still began in the old zone, and the next one is the first by the calendar. When the last read is longer
    /// ago, that is taken to have been the day after it. "The day it is now" is the earlier of the dates the two clocks
    /// show, but never one before the day of the last read. When that day is ahead of the date here, the first day by the
    /// calendar is the next date here.
    init(_ calendar: Calendar, kept: [Change]?, until: Date?, now: Date) {
        self.init(calendar)
        let known = (kept ?? []).compactMap { change in
            TimeZone(identifier: change.zone).map { (change, HealthDays.calendar($0)) }
        }
        guard let until, !known.isEmpty else { return }
        (changes, calendars) = (known.map(\.0), known.map(\.1))
        let zone = calendar.timeZone.identifier
        guard changes[changes.count - 1].zone != zone else { return }
        let here = HealthDays.key(now, calendar)
        let last = key(until)
        let from = last > here ? next(here) : max(next(last), min(next(next(last)), next(key(now)), next(here)))
        // Back before a day began in the zone he was in.
        while let last = changes.last, last.from >= from {
            changes.removeLast()
            calendars.removeLast()
        }
        guard changes.last?.zone != zone else { return }
        changes.append(changes.isEmpty ? Change(from: "", zone: zone) : Change(from: from, zone: zone, at: now))
        calendars.append(calendar)
    }

    func calendar(of k: String) -> Calendar {
        calendars[changes.lastIndex { $0.from <= k } ?? 0]
    }

    /// The clock where he was at a time. On the day of a move that is the old zone until the move was seen and the new
    /// one after, though the whole day is filed by the old one. On any other day it is the zone of the day.
    func calendar(at date: Date) -> Calendar {
        for i in changes.indices.dropFirst().reversed() {
            let begins = HealthDays.start(of: changes[i].from, calendar: calendars[i]) ?? .distantPast
            if date >= min(changes[i].at ?? begins, begins) { return calendars[i] }
        }
        return calendars[0]
    }

    /// The name of that zone, for the page to write a time in milliseconds by.
    func zone(at ms: Double) -> String { calendar(at: Date(timeIntervalSince1970: ms / 1000)).timeZone.identifier }

    func start(of k: String) -> Date {
        let calendar = calendar(of: k)
        return HealthDays.start(of: k, calendar: calendar).map { calendar.startOfDay(for: $0) } ?? .distantPast
    }

    /// The day a time is in.
    func key(_ date: Date) -> String {
        var k = HealthDays.key(date, calendars[calendars.count - 1])
        while date < start(of: k) { k = Self.add(-1, to: k) }
        while date >= start(of: next(k)) { k = next(k) }
        return k
    }

    func next(_ k: String) -> String { Self.add(1, to: k) }

    /// The days of a stretch, each from its own midnight to the next. A day that a move leaves no time in is left out.
    func days(in range: Range<Date>) -> [(k: String, time: Range<Date>)] {
        var days: [(k: String, time: Range<Date>)] = []
        var k = key(range.lowerBound)
        while start(of: k) < range.upperBound {
            let from = max(start(of: k), days.last?.time.upperBound ?? .distantPast)
            let to = start(of: next(k))
            if from < to { days.append((k, from..<to)) }
            k = next(k)
        }
        return days
    }

    /// The start of the day a time is in, and of the first day of its month.
    func startOfDay(_ date: Date) -> Date { start(of: key(date)) }
    func startOfMonth(_ date: Date) -> Date { start(of: key(date).prefix(7) + "-01") }

    /// The start of the first day of the month after.
    func nextMonth(_ date: Date) -> Date {
        // 31 days after the 1st is always in the next month.
        start(of: Self.add(31, to: key(date).prefix(7) + "-01").prefix(7) + "-01")
    }

    /// Days on the calendar, which no time zone changes.
    static func add(_ days: Int, to k: String) -> String {
        guard let date = HealthDays.start(of: k, calendar: plain) else { return k }
        return HealthDays.key(BodyDays.add(days, to: date, plain), plain)
    }

    private static let plain = HealthDays.calendar(TimeZone(secondsFromGMT: 0)!)
}
