import FuelCore
import SwiftUI
import WidgetKit

/// A score in a ring, on the Body screen and in the round face parts: `dial` in `docs/body/source/gen.py`.
struct ScoreDial: View {
    let dial: BodyFace.Dial
    let size: CGFloat
    var line: CGFloat = 6
    let number: CGFloat
    let fill, track, edge, text: Color

    var body: some View {
        // The edge shows 2 on each side of the ring.
        let ring = Circle().inset(by: line)
        ZStack {
            ring.stroke(edge, lineWidth: line * 10 / 6)
            ring.stroke(track, lineWidth: line)
            ring.trim(from: 0, to: dial.part)
                .stroke(fill, lineWidth: line)
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
            Text(dial.text).display(number)
                .foregroundStyle(text)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(width: size - line * 4)
        }
        .frame(width: size, height: size)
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
