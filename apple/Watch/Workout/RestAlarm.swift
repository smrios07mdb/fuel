import Foundation
import UserNotifications
import WatchKit

/// Taps the wrist when the rest is over. With a workout session the app runs with the wrist down and does it
/// itself. Without one, such as with Health refused or not yet answered, the system does it with a notification.
@MainActor
final class RestAlarm {
    private static let id = "rest"
    private var end: Date?
    private var alone = false
    private var wait: Task<Void, Never>?

    /// Call after each change. Nil when no rest runs.
    func set(_ end: Date?, next: String, session: Bool) {
        guard end != self.end || alone == session else { return }
        (self.end, alone) = (end, !session)
        wait?.cancel()
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.id])
        guard let end, end > .now else { return }
        wait = Task {
            if !session { await notify(end, next: next) }
            try? await Task.sleep(for: .seconds(max(end.timeIntervalSinceNow, 0)))
            // Late when the app was asleep: the notification has tapped by then.
            guard !Task.isCancelled, Date.now.timeIntervalSince(end) < 3 else { return }
            WKInterfaceDevice.current().play(.notification)
        }
    }

    private func notify(_ end: Date, next: String) async {
        let center = UNUserNotificationCenter.current()
        guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true, !Task.isCancelled else { return }
        let left = end.timeIntervalSinceNow
        guard left > 0 else { return }
        let content = UNMutableNotificationContent()
        content.title = "Rest over"
        content.body = next
        content.sound = .default
        try? await center.add(
            UNNotificationRequest(
                identifier: Self.id, content: content,
                trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
        // Skipped while it was being added.
        if Task.isCancelled { center.removePendingNotificationRequests(withIdentifiers: [Self.id]) }
    }
}
