import FuelCore
import SwiftUI

/// Sleep or Load on the watch's Body screen: a score in a ring in a box of 60, with today's aim as a lime bracket
/// outside it. `wring` in `docs/tor-everywhere/source/gen.py`.
struct ScoreDial: View {
    @Environment(\.look) private var look
    let dial: BodyFace.Dial
    /// Parts of the circle. No aim, no bracket.
    var aim: ClosedRange<Double>?

    var body: some View {
        // In a box of 60: the ring's middle is 21.5 out, and the bracket's 28.5.
        let ring = Circle().inset(by: 8.5)
        ZStack {
            ring.stroke(look.line, lineWidth: 9.5)
            ring.stroke(look == .black ? look.card : .violetTint, lineWidth: 6.5)
            ring.trim(from: 0, to: dial.part)
                .stroke(dial.old ? Color.dim : .pink, lineWidth: 6.5)
                .rotationEffect(.degrees(-90))
            if let aim {
                let bracket = Circle().inset(by: 1.5).trim(from: aim.lowerBound, to: aim.upperBound)
                bracket.stroke(Color.ink, style: StrokeStyle(lineWidth: 5, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                bracket.stroke(Color.lime, style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            // "11.3" is set smaller than "84", to stay inside the ring.
            Text(dial.text).display(dial.text.count > 3 ? 14.5 : 16)
                .foregroundStyle(dial.old ? look.old : look.text)
                .fixedSize()
        }
        .frame(width: 60, height: 60)
    }
}

extension BodyFace.Band {
    var colour: Color {
        switch self {
        case .go: .lime
        case .easeOff: .sun
        case .rest: .coral
        }
    }
}
