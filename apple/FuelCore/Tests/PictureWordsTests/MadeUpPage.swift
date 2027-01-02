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
    /// Set to draw the page as the Health app lays it out, with this in place of the cards and lists above.
    var health: Health?

    /// The layout of Jan 1, 2027: the large score, then the parts, with Health's tab bar floating over the foot.
    struct Health {
        struct Part {
            var name, line: String
            var chart = false
            /// A number in a ring on the right of the line.
            var ring: String?
        }
        var parts = [
            Part(name: "Fitness", line: "Your activity has been steady over the last couple of days"),
            Part(name: "Vitals, Overnight", line: "Typical", chart: true),
            Part(name: "Sleep Score", line: "Recent sleep score average has been about usual"),
        ]
        var heading = "Raising Your Score"
        var tabBar = true
        /// Scrolled down past the score: the parts start under the page's title.
        var scrolled = false
        /// How far the parts are moved down, in points. It says how much of them the tab bar covers.
        var lower = 0.0
    }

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

    private var paper: Color { dark ? Color(white: 0.12) : .white }

    /// A small icon with the blue round check mark on it.
    private func ticked(_ icon: String) -> some View {
        Image(systemName: icon).font(.system(size: 20 * size)).frame(width: 34, height: 30)
            .overlay(alignment: .bottomTrailing) {
                Image(systemName: "checkmark.circle.fill").font(.system(size: 12 * size)).foregroundStyle(.blue)
            }
    }

    private func part(_ part: Health.Part) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 5) {
                Image(systemName: "checkmark.circle.fill")
                Text(part.name)
                Image(systemName: "chevron.right").foregroundStyle(.secondary)
            }
            .font(.system(size: 15 * size, weight: .semibold)).foregroundStyle(.blue)
            HStack(alignment: .bottom, spacing: 16) {
                Text(part.line).font(.system(size: 20 * size, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let ring = part.ring {
                    Text(ring).font(.system(size: 17 * size, weight: .bold, design: .rounded))
                        .frame(width: 48, height: 48).overlay(Circle().stroke(.teal, lineWidth: 6))
                }
                if part.chart {
                    HStack(alignment: .bottom, spacing: 5) {
                        ForEach([18.0, 26, 22, 30, 24, 28], id: \.self) { high in
                            Capsule().fill(.gray).frame(width: 6, height: high)
                        }
                    }
                }
            }
        }
        .padding(16)
        .background(paper, in: RoundedRectangle(cornerRadius: 22))
    }

    private var tabBar: some View {
        HStack(spacing: 0) {
            ForEach([("Insights", "sparkles"), ("Longevity", "figure.walk"), ("Browse", "square.grid.2x2.fill")], id: \.0) {
                name, icon in
                VStack(spacing: 3) {
                    Image(systemName: icon).font(.system(size: 20))
                    Text(name).font(.system(size: 10, weight: .semibold))
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(height: 62)
        .background(paper, in: Capsule())
        .overlay(Capsule().stroke(.gray.opacity(0.4)))
        .padding(.leading, 92).padding(.trailing, 20).padding(.bottom, 20)
    }

    private func healthPage(_ health: Health) -> some View {
        VStack(spacing: 10) {
            HStack {
                Text("9:41")
                Spacer()
                Text("82")
            }
            .font(.system(size: 16, weight: .semibold)).padding(.horizontal, 24)
            Text("Readiness").font(.system(size: 17, weight: .semibold)).padding(.bottom, 6)
            if !health.scrolled {
                Text(readiness?.0 ?? "").font(.system(size: 110 * size, weight: .semibold, design: .rounded))
                HStack(spacing: 22) { ForEach(["circle.circle", "circle.grid.3x3.fill", "bed.double.fill"], id: \.self, content: ticked) }
                Text(readiness?.1 ?? "").font(.system(size: 34 * size, weight: .bold)).padding(.top, 8)
                Text("Your body looks set for a usual day, so keep to the plan you made.")
                    .font(.system(size: 17 * size)).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
            }
            VStack(alignment: .leading, spacing: 10) {
                Text(health.heading).font(.system(size: 22 * size, weight: .bold)).padding(.top, 10)
                ForEach(health.parts, id: \.name, content: part)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, health.lower)
        }
        .padding(16)
        .frame(width: 402, height: height, alignment: .top)
        .clipped()
        .overlay(alignment: .bottom) { if health.tabBar { tabBar } }
        .background(dark ? Color.black : Color(white: 0.95))
        .environment(\.colorScheme, dark ? .dark : .light)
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
        let cards = page.frame(height: height, alignment: .top).clipped().background(dark ? .black : Color(white: 0.95))
        let renderer = ImageRenderer(content: Group { if let health { healthPage(health) } else { cards } })
        renderer.scale = 3
        let data = NSMutableData()
        let file = CGImageDestinationCreateWithData(data, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(file, renderer.cgImage!, nil)
        CGImageDestinationFinalize(file)
        return data as Data
    }
}
