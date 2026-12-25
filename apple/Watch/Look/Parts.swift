import SwiftUI

/// The screen of the Ultra: every screen is laid out from its edges, as the pictures are.
enum Screen {
    static let side: CGFloat = 13
    static let top: CGFloat = 13

    /// From the foot of the screen to the lowest button, where no page dots are under it.
    static func foot(_ look: Look) -> CGFloat { look == .black ? 10 : 12 }
    /// The same on a page: its dots are under the button.
    static let pageFoot: CGFloat = 17
    /// The height at the foot of a page that the dots take.
    static let dots: CGFloat = 13
}

/// The dots at the foot of each page: how many pages there are and which one is on screen.
struct PageDots: View {
    @Environment(\.look) private var look
    let count, current: Int

    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<count, id: \.self) { page in
                Circle().fill(page == current ? look.text : look.otherPage).frame(width: 5, height: 5)
            }
        }
        .padding(.bottom, 5)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        .allowsHitTesting(false)
        .accessibilityElement()
        .accessibilityLabel("Page \(current + 1) of \(count)")
    }
}

extension Look {
    /// The dot of a page that is not on screen: in Light the colour of `docs/watch-flows/today-light.png`.
    fileprivate var otherPage: Color { self == .black ? line : Color(hex: 0xC9C2E0) }
}

extension View {
    /// Fades a list out above its foot, so that it goes under the buttons or the page dots there. `clear` is
    /// the part at the very foot that shows none of it. Give the list's content as much room at its end.
    func fadedFoot(_ fade: CGFloat, clear: CGFloat = 0) -> some View {
        mask {
            VStack(spacing: 0) {
                Color.black
                LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom).frame(height: fade)
                Color.clear.frame(height: clear)
            }
        }
    }
}

/// The label on the left of the top row. The time on the right is the system's, or `Clock` in Light.
struct TopRow: View {
    @Environment(\.look) private var look
    @Environment(\.heart) private var heart
    let label: String
    /// For a label that is a name. Set to true when it does not fit here, and left so: the screen then shows
    /// it whole further down.
    var cut: Binding<Bool>?
    /// On a screen whose words are 14 or more: DM Sans in normal case, and the heart rate as large.
    var large = false
    /// Said in place of a `large` label that does not fit, such as beside the heart rate.
    var shorter: String?

    var body: some View {
        HStack(spacing: 0) {
            words
                .foregroundStyle(large ? look.text : look.muted)
                .lineLimit(1)
                .background {
                    if let cut {
                        // Proposed the room the label got: the whole words fit in it, or they were cut.
                        ViewThatFits(in: .horizontal) {
                            Text(label).label().fixedSize().hidden()
                            Color.clear.onAppear { cut.wrappedValue = true }
                        }
                        .accessibilityHidden(true)
                    }
                }
            if let heart {
                Spacer(minLength: 2)
                HeartChip(heart: heart, large: large).fixedSize()
            }
            // A long name stops further from the time's place, clear of an hour of two digits. The short
            // labels need that room themselves.
            Spacer(minLength: cut != nil || heart == nil ? 7 : 2)
            // The time's place: a long label stops before it, with a heart rate or without.
            Color.clear.frame(width: large ? 33 : 27)
        }
        .frame(height: large ? 18 : 14)
            // A large label starts a little further left, to keep its room beside the heart rate.
            .padding(.leading, large ? 17 : 21)
            .padding(.trailing, 21)
            // The taller row has the same middle, level with the time.
            .padding(.top, large ? Screen.top - 2 : Screen.top)
    }

    @ViewBuilder
    private var words: some View {
        if !large {
            Text(label).label()
        } else if let shorter {
            ViewThatFits(in: .horizontal) {
                Text(label).fixedSize()
                Text(shorter)
            }
            .font(Type.sans(14, .bold))
        } else {
            Text(label).font(Type.sans(14, .bold))
        }
    }
}

/// The time on the right of the top row, for Light only. watchOS draws its own in white, which the Light ground
/// would hide, and has no call to colour it: Light hides that one and draws this.
struct Clock: View {
    @Environment(\.look) private var look

    var body: some View {
        TimelineView(.everyMinute) { context in
            Text(context.date.formatted(.dateTime.hour(.defaultDigits(amPM: .omitted)).minute()))
                .label(medium: true)
                .foregroundStyle(look.text)
                .frame(height: 14)
                .padding(.top, Screen.top)
                .padding(.trailing, 21)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
        }
        .allowsHitTesting(false)
    }
}

/// A full width pill, 44 high. `fill` is lime for the next step and nil for a plain button.
struct PillStyle: ButtonStyle {
    var fill: Color?

    func makeBody(configuration: Configuration) -> some View {
        Pill(configuration: configuration, fill: fill)
    }

    private struct Pill: View {
        @Environment(\.look) private var look
        let configuration: Configuration
        let fill: Color?

        var body: some View {
            configuration.label
                .font(Type.sans(15, .bold))
                .foregroundStyle(fill == nil ? look.text : .ink)
                .frame(maxWidth: .infinity)
                .frame(height: 44)
                .background(fill ?? look.card, in: Capsule())
                .overlay {
                    if look == .light {
                        Capsule().strokeBorder(Color.ink, lineWidth: 2)
                    } else if fill == nil {
                        Capsule().strokeBorder(look.line, lineWidth: 1)
                    }
                }
                .background(Capsule().fill(look.shadow).offset(x: 2, y: 2))
                .contentShape(Capsule())
                .opacity(configuration.isPressed ? 0.7 : 1)
        }
    }
}

/// The dashed line between rows.
struct DashedLine: View {
    @Environment(\.look) private var look

    var body: some View {
        Canvas { context, size in
            var path = Path()
            path.move(to: CGPoint(x: 0, y: size.height / 2))
            path.addLine(to: CGPoint(x: size.width, y: size.height / 2))
            context.stroke(path, with: .color(look.line), style: StrokeStyle(lineWidth: 1, dash: [4, 3]))
        }
        .frame(height: 1)
    }
}

/// A small pill of capitals on a colour.
struct Chip: View {
    @Environment(\.look) private var look
    let words: String
    let fill: Color

    var body: some View {
        Text(words).label(9, medium: true)
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 6)
            .frame(height: 14)
            .background(fill, in: Capsule())
            .overlay {
                if look == .light {
                    Capsule().strokeBorder(Color.ink, lineWidth: 1)
                }
            }
    }
}

/// The screen of a watch that has nothing to show yet: a title, what to do, and at most one button.
struct MessageScreen: View {
    @Environment(\.look) private var look
    let title: String
    let text: String
    var retry: (() -> Void)?

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "mTOR")
            VStack(alignment: .leading, spacing: 8) {
                Text(title).display(23).foregroundStyle(look.text)
                Text(text).font(Type.sans(12)).foregroundStyle(look.muted)
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16)
            .padding(.top, 44)
            Spacer(minLength: 0)
            if let retry {
                Button("Try again", action: retry)
                    .buttonStyle(PillStyle())
                    .padding(.horizontal, Screen.side)
                    .padding(.bottom, Screen.pageFoot)
            }
        }
    }
}
