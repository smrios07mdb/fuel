import FuelCore
import SwiftUI

/// The rest: seven dots that fill round the time left, the next set, and the set just logged with "Change". At zero
/// it turns into "Go". With the wrist down only the time left and the next set show.
struct RestScreen: View {
    @Environment(\.isLuminanceReduced) private var wristDown
    let training: WorkoutStore
    let rest: Rest
    @Binding var lime: Bool
    /// Adds seconds to the rest, or takes them off.
    let add: (Double) -> Void
    /// Ends the rest: "Skip rest" and "Start set".
    let done: () -> Void
    /// "Change", on the set just logged.
    let change: (WorkoutStep) -> Void

    var body: some View {
        // In step with the end, so that the time changes on the second.
        TimelineView(.periodic(from: rest.start, by: 1)) { context in
            let left = rest.left(context.date)
            Group {
                if wristDown {
                    WristDownScreen(time: left > 0 ? Rest.clock(left) : "Go", next: next)
                } else if left > 0 {
                    CountdownScreen(
                        left: left, total: rest.total, part: rest.part(context.date), next: training.nextWords,
                        logged: training.restedSet, add: add, skip: done, change: change)
                } else {
                    GoScreen(training: training, start: done)
                }
            }
            .onChange(of: left == 0 && !wristDown, initial: true) { _, go in lime = go }
        }
        .onDisappear { lime = false }
    }

    private var next: String {
        guard let words = training.nextWords else { return "" }
        return "Next: " + (words.amount.isEmpty ? words.name : words.amount)
    }
}

private struct CountdownScreen: View {
    @Environment(\.look) private var look
    let left: Int
    let total: Int
    let part: Double
    let next: (name: String, amount: String)?
    /// Nil once that set is undone.
    let logged: (step: WorkoutStep, amount: String)?
    let add: (Double) -> Void
    let skip: () -> Void
    let change: (WorkoutStep) -> Void
    @State private var clicks = 0.0
    @FocusState private var crown: Bool

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "Rest")
            // Takes the height the words and buttons leave: less with the "Change" line or a long name.
            GeometryReader { space in
                dots(across: space.size.width, down: min(space.size.height, 116))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            // The dots go flatter for a next set of three lines over the "Change" line.
            .frame(minHeight: 58)
            .padding(.top, 1)
            .focusable()
            .focused($crown)
            .focusEffectDisabled()
            .digitalCrownRotation(
                $clicks, from: -1000, through: 1000, by: 1, sensitivity: .low, isContinuous: false,
                isHapticFeedbackEnabled: true
            )
            .onChange(of: Int(clicks.rounded())) { was, now in add(Double(now - was) * 15) }
            .onAppear { crown = true }
            if let next {
                // Two lines where the "Change" line is under them, or three for a name that needs them.
                nextLine(next, lines: logged == nil ? 3 : 2)
                    .padding(.horizontal, Screen.side)
            }
            if let logged {
                ChangeLine(step: logged.step, amount: logged.amount) { change(logged.step) }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 2)
            }
            HStack(spacing: 6) {
                Button("+15 s") { add(15) }.buttonStyle(PillStyle())
                Button("Skip rest", action: skip).buttonStyle(PillStyle()).handGestureShortcut(.primaryAction)
            }
            .padding(.horizontal, Screen.side)
            .padding(.top, logged == nil ? 9 : 4)
            .padding(.bottom, 13)
        }
    }

    /// The next set, in up to this many lines. "Recharging." is left out when the name needs its room. A name
    /// too long even then is cut in the middle, so that the weight and reps stay: "Go" shows it whole.
    private func nextLine(_ next: (name: String, amount: String), lines: Int) -> some View {
        func words(_ lead: String) -> some View {
            (Text("\(lead)\(next.name)\(next.amount.isEmpty ? "" : ", ")").foregroundStyle(look.muted)
                + Text(next.amount).font(Type.sans(16, .bold)).foregroundStyle(look.text))
                .font(Type.sans(16))
                .truncationMode(.middle).multilineTextAlignment(.center)
                .lineSpacing(-2)
        }
        let full = "Recharging. Next: "
        // The room: the whole line up to its limit, or the name without "Recharging." on up to three.
        return ZStack {
            words(full).lineLimit(lines)
            words("Next: ").lineLimit(3)
        }
        .fixedSize(horizontal: false, vertical: true)
        .hidden()
        .overlay {
            ViewThatFits(in: .vertical) {
                words(full).fixedSize(horizontal: false, vertical: true)
                words("Next: ").fixedSize(horizontal: false, vertical: true)
                words("Next: ").lineLimit(3)
            }
        }
    }

    /// The dots and the time in them, in a room of this width and height.
    private func dots(across: CGFloat, down: CGFloat) -> some View {
        // With height to spare it is a circle. With less, an oval, so that the time stays clear of the dots.
        // The flatter it is, the wider, so that the dots under the time stand beside "of 1:45".
        let width = down >= 104 ? down : min(across, down >= 80 ? 132 : 176)
        return ZStack {
            RestDots(filled: WatchPieces.restDotsFilled(left: part), width: width, height: down)
            VStack(spacing: 0) {
                let size: CGFloat = down >= 104 ? 37 : 27
                Text(Rest.clock(left)).display(size).foregroundStyle(look.text)
                    .lineLimit(1).minimumScaleFactor(0.7).frame(width: 76, height: size + 2)
                Text("of \(Rest.clock(total))").font(Type.sans(14)).foregroundStyle(look.muted)
                    .lineLimit(1).frame(height: 17)
            }
            .accessibilityElement(children: .combine)
        }
    }
}

/// The set just logged, with "Change": 40 high inside a dashed line. All of it is the button.
private struct ChangeLine: View {
    @Environment(\.look) private var look
    let step: WorkoutStep
    let amount: String
    let action: () -> Void

    var body: some View {
        let name = "\(step.warmup ? "Warm-up" : "Set") \(step.index + 1)"
        // Only the space after the colon may end a line.
        let logged = Text(amount.replacingOccurrences(of: " ", with: "\u{00A0}"))
            .font(Type.sans(14, .bold)).foregroundStyle(look.text)
        Button(action: action) {
            HStack(spacing: 8) {
                (Text(amount.isEmpty ? name : "\(name): ").foregroundStyle(look.muted) + logged)
                    .font(Type.sans(14))
                    .lineLimit(2).multilineTextAlignment(.center)
                Text("Change").font(Type.sans(14, .bold)).foregroundStyle(look.text).fixedSize()
            }
            .padding(.horizontal, 8)
            .frame(maxWidth: .infinity)
            .frame(height: 40)
            .overlay(Capsule().strokeBorder(look.line, style: StrokeStyle(lineWidth: 1, dash: [4, 3])))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Change \(name.lowercased()), \(amount)")
    }
}

/// The rest is over. All lime, in both looks.
private struct GoScreen: View {
    let training: WorkoutStore
    let start: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Rest over").font(Type.sans(14, .bold)).foregroundStyle(Color.inkOnColour)
                .frame(height: 18).padding(.leading, 17).padding(.top, Screen.top - 2)
            VStack(alignment: .leading, spacing: 0) {
                Text("Go").display(54).frame(height: 56).padding(.top, 12)
                // Every dot filled: the rest is over.
                HStack(spacing: 4) {
                    ForEach(0..<WatchPieces.restDots, id: \.self) { _ in
                        Circle().fill(Color.aqua).overlay(Circle().strokeBorder(Color.ink, lineWidth: 2))
                            .frame(width: 14, height: 14)
                    }
                }
                .padding(.top, 4).padding(.bottom, 8)
                .accessibilityHidden(true)
                if let step = training.session?.place, let exercise = training.workout?.exercise(step.slot) {
                    let count = step.warmup ? exercise.warmups.count : training.lines(exercise).count
                    let amount = training.amount(step, named: true)
                    Text("\(step.warmup ? "Warm-up" : "Set") \(step.index + 1) of \(count)")
                        .font(Type.sans(16, .bold)).frame(height: 21)
                    Text(amount.isEmpty ? exercise.name : "\(exercise.name), \(amount)").font(Type.sans(16))
                        .lineLimit(3).truncationMode(.middle)
                }
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 16)
            Spacer(minLength: 0)
            Button(action: start) {
                Text("Start set").font(Type.sans(15, .bold)).foregroundStyle(.white)
                    .frame(maxWidth: .infinity).frame(height: 44)
                    .background(Color.ink, in: Capsule())
                    .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .handGestureShortcut(.primaryAction)
            .padding(.horizontal, Screen.side)
            .padding(.bottom, 13)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.lime)
    }
}

private struct WristDownScreen: View {
    let time: String
    let next: String

    var body: some View {
        VStack(spacing: 0) {
            Text("Rest").font(Type.sans(14, .bold))
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(height: 18).padding(.leading, 9).padding(.top, Screen.top - 2)
            Spacer()
            Text(time).display(58).lineLimit(1).minimumScaleFactor(0.7).frame(height: 62)
            Text(next).font(Type.sans(16)).lineLimit(2).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true).padding(.top, 5)
            Spacer()
        }
        .foregroundStyle(Color.dim)
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black)
    }
}
