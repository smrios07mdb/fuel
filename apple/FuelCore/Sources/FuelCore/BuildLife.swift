import Foundation

/// How long a TestFlight build works. Apple stops opening it 90 days after the upload. The build is stamped with the
/// moment it was made, which is minutes before that.
public struct BuildLife: Equatable, Sendable {
    public static let days = 90
    /// How many days before the end the warning begins.
    public static let warned = 14

    /// The last day it works, and the first day of the warning, as `yyyy-mm-dd`.
    public let until, warnFrom: String

    /// `built` is `FuelBuiltAt` in Info.plist, such as "2030-01-15T12:00:00Z". It is empty in a build from the Mac, which
    /// lasts by another rule: nil then, and for text that is not a moment.
    public init?(built: String?, calendar: Calendar = HealthDays.calendar()) {
        guard let built, let made = try? Date(built, strategy: .iso8601),
            let end = calendar.date(byAdding: .day, value: Self.days, to: made),
            let warning = calendar.date(byAdding: .day, value: -Self.warned, to: end)
        else { return nil }
        until = HealthDays.key(end, calendar)
        warnFrom = HealthDays.key(warning, calendar)
    }
}
