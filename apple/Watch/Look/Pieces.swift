import FuelCore
import SwiftUI

// The pieces of the biology look (`docs/watch-look.md`, "The biology look"), with the shapes of
// `docs/look-culture/screens/source/screens.py`. None of them moves by itself.

/// A meal as three joined circles: protein top left, carbs right, fat below. A bigger circle means more grams.
struct MealMolecule: View {
    let total: Pack.Macros

    var body: some View {
        Canvas { context, size in
            var context = context
            context.scaleBy(x: size.width / 46, y: size.height / 46)
            var bonds = Path()
            bonds.addLines([CGPoint(x: 15, y: 15), CGPoint(x: 33, y: 22), CGPoint(x: 17, y: 34)])
            context.stroke(bonds, with: .color(.ink), style: StrokeStyle(lineWidth: 3, lineJoin: .round))
            for (x, y, grams, colour) in [(15, 15, total.p, Color.lime), (33, 22, total.c, .aqua), (17, 34, total.f, .sun)] {
                let radius = WatchPieces.atom(grams: grams)
                let atom = Path(ellipseIn: CGRect(
                    x: Double(x) - radius, y: Double(y) - radius, width: 2 * radius, height: 2 * radius))
                context.fill(atom, with: .color(colour))
                context.stroke(atom, with: .color(.ink), lineWidth: 2)
            }
        }
        .frame(width: 26, height: 26)
        // The grams are in text beside it.
        .accessibilityHidden(true)
    }
}

/// The cell's edge as a ring: violet for what is left, aqua for eaten, with dots on it. What it holds is inside.
struct CellRing<Inside: View>: View {
    @Environment(\.look) private var look
    /// The part eaten, from 0 to 1.
    let part: Double
    @ViewBuilder let inside: Inside

    private let size: CGFloat = 146
    private let line: CGFloat = 10

    var body: some View {
        // The ring's middle is 6 in from the edge, so that its own stroke stays inside.
        let inset = line / 2 + 1
        let round = CGFloat.pi * (size - 2 * inset)
        let apart = round / (round / 8.2).rounded()
        let ring = Circle().inset(by: inset)
        ZStack {
            Circle().inset(by: inset).fill(look == .black ? Color.ink : .white)
            ring.stroke(Color.violet, lineWidth: line)
            if part > 0 {
                ring.trim(from: 0, to: part)
                    .stroke(Color.aqua, style: StrokeStyle(lineWidth: line, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            ring.stroke(look.ground, style: StrokeStyle(lineWidth: 3, lineCap: .round, dash: [0.1, apart - 0.1]))
            VStack(spacing: 0) { inside }
        }
        .frame(width: size, height: size)
    }
}

/// A bead for each 10 g of the protein target, lime when eaten. They sit 2 up and down in turn.
struct ProteinChain: View {
    @Environment(\.look) private var look
    let count, filled: Int

    var body: some View {
        GeometryReader { space in
            // Smaller when a large target would not fit at 7.
            let bead = min(7, (space.size.width - 2 * CGFloat(count - 1)) / CGFloat(count))
            HStack(spacing: 2) {
                ForEach(0..<count, id: \.self) { index in
                    Circle().fill(index < filled ? Color.lime : .violet)
                        .overlay(Circle().strokeBorder(look == .light ? Color.ink : .black, lineWidth: 1.5))
                        .frame(width: bead, height: bead)
                        .offset(y: index % 2 == 1 ? 2 : -2)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .frame(height: 11)
        .accessibilityElement()
        .accessibilityLabel("Protein chain, \(filled) of \(count) beads eaten")
    }
}

/// Seven dots round the time of a rest, filled aqua as it runs. A circle, or an oval where there is less height
/// than the time needs across.
struct RestDots: View {
    @Environment(\.look) private var look
    let filled: Int
    let width, height: CGFloat

    var body: some View {
        let radius = min(max(height * 7 / 116, 5), 7)
        let across = width / 2 - radius - 2, down = height / 2 - radius - 2
        ZStack {
            ForEach(0..<WatchPieces.restDots, id: \.self) { index in
                let turn = Double(index) / Double(WatchPieces.restDots) * 2 * .pi - .pi / 2
                Group {
                    if index < filled {
                        Circle().fill(Color.aqua)
                            .overlay(Circle().stroke(look == .light ? Color.ink : .aqua, lineWidth: 2))
                    } else {
                        Circle().stroke(look.toDo, style: StrokeStyle(lineWidth: 2, dash: [3, 3]))
                    }
                }
                .frame(width: 2 * radius, height: 2 * radius)
                .offset(x: across * CGFloat(cos(turn)), y: down * CGFloat(sin(turn)))
            }
        }
        .frame(width: width, height: height)
        .accessibilityHidden(true)
    }
}

/// Tor asleep, on a screen with nothing on it yet. Drawn in a box of 64. On black there is no line round the body.
struct SleepingTor: View {
    @Environment(\.look) private var look

    var body: some View {
        Canvas { context, size in
            var context = context
            context.scaleBy(x: size.width / 64, y: size.height / 64)
            func point(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
            var blob = Path()
            blob.move(to: point(32, 8))
            blob.addCurve(to: point(55, 30), control1: point(45, 8), control2: point(54, 17))
            blob.addCurve(to: point(32, 57), control1: point(56, 45), control2: point(47, 56))
            blob.addCurve(to: point(9, 31), control1: point(17, 58), control2: point(8, 46))
            blob.addCurve(to: point(32, 8), control1: point(10, 17), control2: point(19, 8))
            blob.closeSubpath()
            context.fill(blob, with: .color(.violetTint))
            if look == .light { context.stroke(blob, with: .color(.ink), lineWidth: 2.5) }
            var face = Path()
            for x in [19.0, 35] {
                face.move(to: point(x, 31))
                face.addCurve(to: point(x + 10, 31), control1: point(x + 2, 34), control2: point(x + 8, 34))
            }
            face.move(to: point(29, 42))
            face.addCurve(to: point(35, 42), control1: point(31, 43.5), control2: point(33, 43.5))
            context.stroke(face, with: .color(.ink), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
            var z = Path()
            z.addLines([point(50, 6), point(57, 6), point(50, 14), point(57, 14)])
            context.stroke(
                z, with: .color(look == .light ? .ink : .dim),
                style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        }
        .frame(width: 44, height: 44)
        .accessibilityHidden(true)
    }
}
