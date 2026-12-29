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
            // The dots go flatter for a next set of two or three lines over the "Change" line.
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
                // Wider than the buttons, so that "Next: warm-up 2, 140 × 4" stays on one line.
                nextLine(next)
                    .padding(.horizontal, 6)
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

    /// The next set, on one line. A name that needs more takes up to three, and the dots are then the oval.
    /// One too long even then is cut in the middle, so that the weight and reps stay: "Go" shows it whole.
    private func nextLine(_ next: (name: String, amount: String)) -> some View {
        // The weight and reps stay on one line.
        let amount = next.amount.replacingOccurrences(of: " ", with: "\u{00A0}")
        return (Text("Next: \(next.name)\(amount.isEmpty ? "" : ", ")").foregroundStyle(look.muted)
            + Text(amount).font(Type.sans(16, .bold)).foregroundStyle(look.text))
            .font(Type.sans(16))
            .lineLimit(3).truncationMode(.middle).multilineTextAlignment(.center)
            .lineSpacing(-2)
            .fixedSize(horizontal: false, vertical: true)
    }

    /// The dots and the time in them, in a room of this width and height.
    private func dots(across: CGFloat, down: CGFloat) -> some View {
        // With height to spare it is a circle. With less, an oval, so that the time stays clear of the dots.
        // The flatter it is, the wider, so that the dots under the time stand to its sides.
        let width = down >= 104 ? down : min(across, down >= 80 ? 132 : 176)
        return ZStack {
            RestDots(filled: WatchPieces.restDotsFilled(left: part), width: width, height: down)
            // In the circle, 32 is the largest size that clears the side dots. Its frame is as high as its line, so
            // that it is drawn at that size, and as wide as the widest time up to 9:59. A longer one shrinks.
            let large = down >= 104
            Text(Rest.clock(left)).display(large ? 32 : 27).foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.7).frame(width: large ? 71 : 76, height: large ? 39 : 29)
                // The dots show how far the rest is. VoiceOver does not read them, so it says it here.
                .accessibilityLabel("\(Rest.clock(left)) of \(Rest.clock(total))")
        }
    }
}

/// The set just logged, with "Change": 36 high inside a dashed line. All of it is the button, and its tap
/// reaches 40.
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
                    .lineLimit(2).multilineTextAlignment(.center).lineSpacing(-2)
                Text("Change").font(Type.sans(14, .bold)).foregroundStyle(look.text).fixedSize()
            }
            .padding(.horizontal, 8)
            .frame(maxWidth: .infinity)
            .frame(height: 36)
            .overlay(Capsule().strokeBorder(look.line, style: StrokeStyle(lineWidth: 1, dash: [4, 3])))
            .contentShape(Capsule().inset(by: -2))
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
