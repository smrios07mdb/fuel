import ImageIO
import SwiftUI

/// A made-up picture of Apple's Readiness page, drawn here. It says what Apple's says, in two arrangements, as the real
/// page cannot be kept in this public repository. Every number is made up. `test/apple/Phone/DoubleTap.swift` draws it too.
@MainActor struct MadeUpPage {
    struct Row {
        var title, line: String
    }

    static let raising = [
        Row(title: "Fitness", line: "Your activity has been lower than usual over the past few days."),
        Row(title: "Vitals", line: "Overnight vitals were typical."),
        Row(title: "Sleep Score", line: "Recent sleep score average has been higher than usual."),
    ]

    var sleep: (String, String)? = ("68", "OK")
    var readiness: (String, String)? = ("7", "Ready")
    /// A small line under the word on each card.
    var notes: (sleep: String, readiness: String)?
    var raising = MadeUpPage.raising
    var lowering: [Row] = []
    var dark = false
    /// The two cards under each other, with the number at the right.
    var stacked = false
    /// Bigger text, as in Settings on the iPhone.
    var size = 1.0
    /// How much of the page a picture has, from the top, in points.
    var height = 874.0

    private func card(_ name: String, _ said: (String, String)?, _ note: String?) -> some View {
        let number = Text(said?.0 ?? "").font(.system(size: 44 * size, weight: .semibold, design: .rounded))
        let word = Text(said?.1 ?? "").font(.system(size: 17 * size, weight: .medium)).foregroundStyle(.secondary)
        return Group {
            if stacked {
                HStack {
                    Text(name).font(.system(size: 17 * size, weight: .semibold))
                    Spacer()
                    number
                    word
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    Label(name, systemImage: "bed.double.fill").font(.system(size: 15 * size, weight: .semibold))
                    number
                    word
                    if let note { Text(note).font(.system(size: 15 * size)) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(16)
        .background(dark ? Color(white: 0.12) : .white, in: RoundedRectangle(cornerRadius: 20))
    }

    private func list(_ heading: String, _ rows: [Row]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(heading).font(.system(size: 20 * size, weight: .bold)).padding(.top, 12)
            ForEach(rows, id: \.title) { row in
                VStack(alignment: .leading, spacing: 4) {
                    Text(row.title).font(.system(size: 17 * size, weight: .semibold))
                    Text(row.line).font(.system(size: 15 * size)).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .background(dark ? Color(white: 0.12) : .white, in: RoundedRectangle(cornerRadius: 16))
            }
        }
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("9:41")
                Spacer()
                Text("82")
            }
            .font(.system(size: 16, weight: .semibold)).padding(.horizontal, 24)
            Text("Readiness").font(.system(size: 17, weight: .semibold)).frame(maxWidth: .infinity)
            let cards = Group {
                if sleep != nil { card("Sleep", sleep, notes?.sleep) }
                if readiness != nil { card("Readiness", readiness, notes?.readiness) }
            }
            if stacked { VStack(spacing: 10) { cards } } else { HStack(spacing: 12) { cards } }
            if !raising.isEmpty { list("Raising Your Score", raising) }
            if !lowering.isEmpty { list("Lowering Your Score", lowering) }
            Spacer(minLength: 0)
        }
        .padding(16)
        .frame(width: 402, alignment: .top)
        .background(dark ? Color.black : Color(white: 0.95))
        .environment(\.colorScheme, dark ? .dark : .light)
    }

    /// As the iPhone takes it: three pixels to a point.
    func png() -> Data {
        let renderer = ImageRenderer(
            content: page.frame(height: height, alignment: .top).clipped().background(dark ? .black : Color(white: 0.95)))
        renderer.scale = 3
        let data = NSMutableData()
        let file = CGImageDestinationCreateWithData(data, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(file, renderer.cgImage!, nil)
        CGImageDestinationFinalize(file)
        return data as Data
    }
}
