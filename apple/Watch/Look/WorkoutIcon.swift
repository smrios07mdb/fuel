import FuelCore
import SwiftUI

/// The drawing of a lifting workout: Tor holds a bar whose plates are mitochondria. It is "weights" of
/// `WORKOUT_ICONS` in `page/today.js`, in the same box of 32, with bolder lines and fewer parts for the watch
/// (docs/look.md, "Workout drawings"). The watch shows a workout only when one done on it ends, and that is lifting,
/// so this is the one drawing it has.
struct WorkoutIcon: View {
    /// The side of its square, in points.
    var side: CGFloat = 24

    private static let lilac = Color(hex: 0xB5A1FF)
    /// The lime row of the Candy finish in docs/three-cells.md: the light top, the body, the foot and the shade.
    private static let light = Color(hex: 0xE3FF79)
    private static let body = Color(hex: 0xD2FA3C)
    private static let foot = Color(hex: 0xB2EC1C)
    private static let shade = Color(hex: 0x76C506)
    /// Where Tor stands in the box of 32, and half his width.
    private static let centre = CGPoint(x: 16, y: 19.5)
    private static let half: CGFloat = 7.3

    var body: some View {
        Canvas { context, size in
            let unit = size.width / 32
            context.fill(
                Path(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: size.width * 0.3, style: .continuous),
                with: .color(Self.lilac))
            context.scaleBy(x: unit, y: unit)
            Self.draw(&context)
        }
        .frame(width: side, height: side)
        .accessibilityHidden(true)
    }

    private static func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }

    private static func oval(_ x: CGFloat, _ y: CGFloat, _ rx: CGFloat, _ ry: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: x - rx, y: y - ry, width: 2 * rx, height: 2 * ry))
    }

    private static func line(_ points: [CGPoint]) -> Path {
        var path = Path()
        path.addLines(points)
        return path
    }

    private static func draw(_ context: inout GraphicsContext) {
        let ink = GraphicsContext.Shading.color(.ink)
        let thick = StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)
        let edge = StrokeStyle(lineWidth: 1.8, lineCap: .round, lineJoin: .round)
        // The bar, and a mitochondrion at each end with one fold inside.
        context.stroke(line([point(3, 7), point(29, 7)]), with: ink, style: StrokeStyle(lineWidth: 2.8, lineCap: .round))
        for x in [CGFloat(5), 27] {
            let plate = oval(x, 7, 3, 5.4)
            context.fill(plate, with: .color(.pink))
            context.stroke(plate, with: ink, style: edge)
            context.stroke(
                line([point(x - 1.4, 7.6), point(x, 6.2), point(x + 1.4, 7.6)]), with: ink,
                style: StrokeStyle(lineWidth: 1.3, lineCap: .round, lineJoin: .round))
        }
        // Arms and legs: an ink line that ends in a fist or a foot, behind the body.
        for arm in [[point(10.5, 17), point(10, 7.5)], [point(21.5, 17), point(22, 7.5)]] {
            context.stroke(line(arm), with: ink, style: thick)
            let fist = oval(arm[1].x, arm[1].y, 2.2, 2.2)
            context.fill(fist, with: .color(body))
            context.stroke(fist, with: ink, style: StrokeStyle(lineWidth: 1.5))
        }
        for leg in [[point(13, 26), point(12.5, 28.3)], [point(19, 26), point(19.5, 28.3)]] {
            context.stroke(line(leg), with: ink, style: thick)
            let foot = oval(leg[1].x, leg[1].y + 0.6, 2.6, 1.8)
            context.fill(foot, with: .color(body))
            context.stroke(foot, with: ink, style: StrokeStyle(lineWidth: 1.5))
        }
        // Tor's body in Candy: lit from the top, shaded at the foot, with a gloss. `place` takes a point of his box of 56.
        let scale = half / 26.2
        func place(_ x: Double, _ y: Double) -> CGPoint {
            point(centre.x + (CGFloat(x) - 28) * scale, centre.y + (CGFloat(y) - 28) * scale)
        }
        var blob = line(Tor.outline().map { place($0.x, $0.y) })
        blob.closeSubpath()
        var inside = context
        inside.clip(to: blob)
        inside.fill(
            blob,
            with: .linearGradient(
                Gradient(stops: [
                    .init(color: light, location: 0), .init(color: body, location: 0.3), .init(color: foot, location: 1),
                ]),
                startPoint: place(20, 0), endPoint: place(36, 56)))
        let low = place(31, 60)
        inside.fill(oval(low.x, low.y, 32 * scale, 12 * scale), with: .color(shade.opacity(0.45)))
        let high = place(21, 8.6)
        var gloss = inside
        gloss.translateBy(x: high.x, y: high.y)
        gloss.rotate(by: .degrees(-17))
        gloss.fill(oval(0, 0, 13.5 * scale, 5.2 * scale), with: .color(.white.opacity(0.6)))
        context.stroke(blob, with: ink, style: StrokeStyle(lineWidth: 2, lineJoin: .round))
        // His face: two eyes and a smile.
        for x in [centre.x - 2.5, centre.x + 2.5] {
            context.fill(oval(x, centre.y - 1.5, 1.3, 1.3), with: ink)
        }
        var smile = Path()
        smile.move(to: point(centre.x - 2, centre.y + 1.6))
        smile.addQuadCurve(to: point(centre.x + 2, centre.y + 1.6), control: point(centre.x, centre.y + 3.9))
        context.stroke(smile, with: ink, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
    }
}
