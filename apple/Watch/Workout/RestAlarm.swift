import FuelCore
import Foundation
import UserNotifications
import WatchKit

/// Taps the wrist when the rest is over. With a workout session the app runs with the wrist down and does it
/// itself, with the vibration he chose. Without one, such as with Health refused or not yet answered, the system
/// does it with a notification, whose vibration no app can change.
@MainActor
final class RestAlarm {
    private static let id = "rest"
    private var end: Date?
    private var next = ""
    private var alone = false
    private var wait: Task<Void, Never>?
    private var trial: Task<Void, Never>?
    private let player = VibrationPlayer { WKInterfaceDevice.current().play($0 == .long ? .notification : .start) }

    /// Asks to notify, the first time only. False when it may not.
    static func ask() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) == true
    }

    /// Call after each change. Nil when no rest runs.
    func set(_ end: Date?, next: String, session: Bool) {
        // The notification names the next set, which an Undo changes while the same rest runs.
        guard end != self.end || alone == session || alone && next != self.next else { return }
        (self.end, alone, self.next) = (end, !session, next)
        wait?.cancel()
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.id])
        guard let end, end > .now else { return }
        wait = Task {
            await Rest.wait(until: end) {
                if !session { await self.notify(end, next: next) }
            } tap: {
                if session {
                    await self.player.play(.kept())
                } else {
                    WKInterfaceDevice.current().play(.notification)
                }
            }
        }
    }

    /// Plays a pattern now, for the choice in Settings.
    func play(_ vibration: Vibration) {
        trial?.cancel()
        trial = Task { await player.play(vibration) }
    }

    private func notify(_ end: Date, next: String) async {
        guard await Self.ask(), !Task.isCancelled else { return }
        let left = end.timeIntervalSinceNow
        guard left > 0 else { return }
        let content = UNMutableNotificationContent()
        content.title = "Rest over"
        content.body = next
        content.sound = .default
        let center = UNUserNotificationCenter.current()
        try? await center.add(
            UNNotificationRequest(
                identifier: Self.id, content: content,
                trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
        // Skipped while it was being added.
        if Task.isCancelled { center.removePendingNotificationRequests(withIdentifiers: [Self.id]) }
    }
}
