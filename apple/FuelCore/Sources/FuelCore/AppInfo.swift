import Foundation

public enum AppInfo {
    public static let name = "mTOR"
    /// Storage the watch app and the watch face share.
    public static let appGroup = "group.io.github.smrios07mdb.fuel"
    /// Apple Health's heart rate variability as RMSSD, new in iOS and watchOS 27. It is named by its string because
    /// GitHub's Macs, which build for TestFlight, have no SDK with `.heartRateVariabilityRMSSD` yet. Health has no
    /// type for it on an older system.
    public static let rmssd = "HKQuantityTypeIdentifierHeartRateVariabilityRMSSD"
}
