import Foundation

public enum AppInfo {
    public static let name = "mTOR"
    /// The version and build of the app or face part that runs, such as "1.0 (71)". Build 0 was made on the Mac.
    public static var build: String {
        func value(_ key: String) -> String { Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "?" }
        return "\(value("CFBundleShortVersionString")) (\(value("CFBundleVersion")))"
    }
    /// Storage the watch app and the watch face share.
    public static let appGroup = "group.io.github.smrios07mdb.fuel"
    /// Apple Health's heart rate variability as RMSSD, new in iOS and watchOS 27. It is named by its string so
    /// that the app also builds with an SDK older than 27, which has no `.heartRateVariabilityRMSSD`. Health has no
    /// type for it on an older system.
    public static let rmssd = "HKQuantityTypeIdentifierHeartRateVariabilityRMSSD"
}
