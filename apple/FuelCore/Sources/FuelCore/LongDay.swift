import Foundation

/// The day of his ATP does not end at midnight but with the next night's sleep (`docs/body.md`, "Past midnight"). The iPhone
/// and the watch both go by this.
public enum LongDay {
    /// With no new night the day ends this long after he woke, if that is past its midnight.
    static let hours = 24.0
    /// Less sleep than this after midnight is a nap: the day goes on.
    static let nightFrom = BodyDays.napUnder

    static func end(wake: Double) -> Date { Date(timeIntervalSince1970: wake / 1000 + hours * 3600) }

    /// The time the iPhone works the scores out for. While yesterday still goes on that is its last second, so that every
    /// screen shows that day as it ended. Else it is `now`. `folder` is the one `fuel.json` is in.
    public static func now(folder: URL, _ now: Date = .now, calendar: Calendar) -> Date {
        (try? goesOn(folder, now, calendar)).flatMap { $0 } ?? now
    }

    private static func goesOn(_ folder: URL, _ now: Date, _ calendar: Calendar) throws -> Date? {
        let (settings, store) = (try ScoreSettings.bundled(), BodyStore(folder: folder))
        let today = calendar.startOfDay(for: now)
        let dates = (-settings.usual.days...0).map { calendar.startOfDay(for: BodyDays.add($0, to: today, calendar)) }
        let known = Dictionary(
            try store.days(
                from: HealthDays.key(dates[0], calendar), through: HealthDays.key(today, calendar), calendar: calendar,
                now: now
            ).map { ($0.k, $0) }) { first, _ in first }
        var records = dates.map { date in
            let k = HealthDays.key(date, calendar)
            return known[k] ?? BodyDays.Day(k: k)
        }
        guard let last = records.dropLast().last?.night, now < end(wake: last.wake),
            (records[records.count - 1].night?.asleep ?? 0) < nightFrom
        else { return nil }
        records[records.count - 1].night = nil
        // What is kept while the readings are read again may end before last night.
        guard BodyScores.nightAhead(records, dates, now: now, settings.sleep, calendar), try !store.updating() else {
            return nil
        }
        // With no ATP yesterday there is nothing to keep, and one of today takes over at once.
        let rows = try BodyScores.rows(
            folder: folder, from: dates[dates.count - 2], through: today, settings: settings, now: now, calendar: calendar)
        guard rows.count == 2, rows[0].ready != nil, rows[1].ready == nil else { return nil }
        return today.addingTimeInterval(-1)
    }
}

extension PackBody {
    /// The day the watch shows at `now`: the one of this ATP while it goes on, else the date. `slept` is that the watch has
    /// read the next night, which the phone may not have sent yet.
    public func day(at now: Date, slept: Bool = false, timeZone: TimeZone = .current) -> String {
        let today = Day.name(now, timeZone: timeZone)
        guard off != true, !slept, let ready, ready.day != today, let end = longEnd(ready), let wake = live?.wake,
            wake <= now.timeIntervalSince1970 * 1000, now < end
        else { return today }
        return ready.day
    }

    /// When the day shown at `now` is over with nothing new from anywhere: the next midnight, or later while his ATP's day
    /// goes on past it.
    func dayEnds(after now: Date, slept: Bool, timeZone: TimeZone) -> Date {
        let midnight = Day.next(now, timeZone: timeZone)
        guard off != true, !slept, let ready, day(at: now, timeZone: timeZone) == ready.day, let end = longEnd(ready) else {
            return midnight
        }
        return ready.day == Day.name(now, timeZone: timeZone) ? max(midnight, end) : end
    }

    /// Nil when the phone says that a newer day has begun, and from an older phone app, which sends no time of waking.
    private func longEnd(_ ready: Ready) -> Date? {
        day == ready.day ? live?.wake.map(LongDay.end) : nil
    }
}
