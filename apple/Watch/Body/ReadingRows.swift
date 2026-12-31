import FuelCore
import SwiftUI

/// The iPhone's "Health today, against usual" on the Body screen: a heading and a row for each reading ticked in Edit
/// (`docs/body.md`, "Watch"). The words are `ReadingList`'s. A row is not tapped.
struct ReadingRows: View {
    @Environment(\.look) private var look
    let list: ReadingList

    var body: some View {
        VStack(spacing: 0) {
            if let title = list.title {
                Text(title).font(Type.sans(14, .bold)).foregroundStyle(look.muted)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 9).padding(.bottom, 3)
                    .accessibilityAddTraits(.isHeader)
            }
            ForEach(list.rows) { row in
                let first = row.id == list.rows.first?.id
                if !first { Rectangle().fill(look == .light ? Color.violetTint : look.line).frame(height: 1) }
                reading(row).padding(.top, first ? 1 : 5).padding(.bottom, 6)
            }
            if let note = list.note {
                Text(note).font(Type.sans(16)).foregroundStyle(look.text)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 8)
            }
        }
        .padding(.horizontal, Screen.side)
    }

    private func reading(_ row: ReadingList.Row) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(row.name).font(Type.sans(16, .bold)).foregroundStyle(look.text)
                .fixedSize(horizontal: false, vertical: true)
            // The chip stands at the right end of the number's line, and under it when the three do not fit on one.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 0) {
                    number(row)
                    Spacer(minLength: 5)
                    if let chip = row.chip { pill(chip) }
                }
                VStack(alignment: .trailing, spacing: 2) {
                    number(row).frame(maxWidth: .infinity, alignment: .leading)
                    if let chip = row.chip { pill(chip) }
                }
            }
            if let under = row.under {
                Text(under).font(Type.sans(14, .medium)).foregroundStyle(look.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(row.spoken)
    }

    private func number(_ row: ReadingList.Row) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(row.number).display(20).monospacedDigit().foregroundStyle(row.old ? look.old : look.text)
            if let unit = row.unit { Text(unit).font(Type.sans(14, .medium)).foregroundStyle(look.muted) }
        }
        .lineLimit(1)
        .fixedSize()
    }

    /// Lime, sun or plain, with how far from usual. In Black the coloured ones have no line.
    private func pill(_ chip: ReadingList.Chip) -> some View {
        let plain = chip.tone == .neither
        let fill: Color = chip.tone == .good ? .lime : chip.tone == .look ? .sun : look.card
        let edge: Color = look == .light ? .ink : plain ? look.line : .clear
        return HStack(spacing: 4) {
            if let up = chip.up { Arrow(up: up).frame(width: 10, height: 8) }
            Text(chip.text).font(Type.sans(14, .bold)).lineLimit(1)
        }
        .foregroundStyle(plain ? look.text : Color.ink)
        .padding(.horizontal, 7)
        .frame(height: 20)
        .background(fill, in: Capsule())
        .overlay(Capsule().strokeBorder(edge, lineWidth: look == .light ? 1.5 : 1))
        .fixedSize()
    }

    /// The iPhone's arrow, a filled triangle.
    private struct Arrow: Shape {
        let up: Bool

        func path(in rect: CGRect) -> Path {
            let (point, foot) = up ? (rect.minY, rect.maxY) : (rect.maxY, rect.minY)
            var path = Path()
            path.move(to: CGPoint(x: rect.minX, y: foot))
            path.addLine(to: CGPoint(x: rect.midX, y: point))
            path.addLine(to: CGPoint(x: rect.maxX, y: foot))
            path.closeSubpath()
            return path
        }
    }
}
