import SwiftUI

/// The newest heart rate, or none yet.
struct Heart: Equatable {
    var rate: Int?
    var at: Date?
}

extension EnvironmentValues {
    /// Set during a workout: the top row then shows the chip.
    @Entry var heart: Heart?
}

/// Beats a minute in the top row. Two dashes when there is none, or none for a minute.
struct HeartChip: View {
    @Environment(\.look) private var look
    let heart: Heart

    var body: some View {
        TimelineView(.periodic(from: .now, by: 15)) { context in
            let fresh = heart.at.map { context.date.timeIntervalSince($0) < 60 } ?? false
            let rate = Text(fresh ? heart.rate.map(String.init) ?? "--" : "--")
            HStack(spacing: 2) {
                Image(systemName: "heart.fill").font(.system(size: 9))
                rate.font(Type.sans(14, .bold))
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 5)
            .frame(height: 18)
            .background(Color.pink, in: Capsule())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(fresh ? "Heart rate \(heart.rate ?? 0)" : "No heart rate")
        }
    }
}
