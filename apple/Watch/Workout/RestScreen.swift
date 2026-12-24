import FuelCore
import SwiftUI

/// The rest: a ring that empties, the time left, the next set, and the set just logged with "Change". At zero it
/// turns into "Go". With the wrist down only the time left and the next set show.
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
    /// Nil after a warm-up, and once that set is undone.
    let logged: (step: WorkoutStep, amount: String)?
    let add: (Double) -> Void
    let skip: () -> Void
    let change: (WorkoutStep) -> Void
    @State private var clicks = 0.0
    @FocusState private var crown: Bool

    var body: some View {
        // With the "Change" line the ring is 84 across, so that the line fits.
        let small = logged != nil
        let stroke: CGFloat = small ? 10 : 11
        VStack(spacing: 0) {
            TopRow(label: "REST")
            // Gives way when the next exercise's name takes two lines.
            if small { Spacer(minLength: 5).frame(maxHeight: 8) }
            ZStack {
                Circle().stroke(look == .black ? look.card : .violetTint, lineWidth: stroke)
                Circle().trim(from: 0, to: part)
                    .stroke(Color.violet, style: StrokeStyle(lineWidth: stroke, lineCap: small ? .butt : .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 0) {
                    Text(Rest.clock(left)).display(small ? 27 : 37).foregroundStyle(look.text)
                        .lineLimit(1).minimumScaleFactor(0.7).frame(height: small ? 30 : 40)
                    Text("OF \(Rest.clock(total))").label().foregroundStyle(look.muted)
                }
                .padding(.horizontal, small ? 10 : 12)
                .accessibilityElement(children: .combine)
            }
            // Half of the stroke lies outside these.
            .frame(width: small ? 74 : 104, height: small ? 74 : 104)
            .padding(small ? stroke / 2 : 0)
            .padding(.top, small ? 0 : 14)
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
                (Text("Next: \(next.name)\(next.amount.isEmpty ? "" : ", ")").foregroundStyle(look.muted)
                    + Text(next.amount).font(Type.sans(12, .bold)).foregroundStyle(look.text))
                    .font(Type.sans(12))
                    // Cut in the middle: the weight and reps at the end stay.
                    .lineLimit(2).truncationMode(.middle).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, 16).padding(.top, small ? 5 : 11)
            }
            Spacer(minLength: 0)
            if let logged {
                ChangeLine(number: logged.step.index + 1, amount: logged.amount) { change(logged.step) }
                    .padding(.horizontal, Screen.side)
                    .padding(.bottom, 9)
            }
            HStack(spacing: 6) {
                Button("+15 s") { add(15) }.buttonStyle(PillStyle())
                Button("Skip rest", action: skip).buttonStyle(PillStyle()).handGestureShortcut(.primaryAction)
            }
            .padding(.horizontal, Screen.side)
            .padding(.bottom, 13)
        }
    }
}

/// The set just logged, with "Change": 40 high inside a dashed line. All of it is the button.
private struct ChangeLine: View {
    @Environment(\.look) private var look
    let number: Int
    let amount: String
    let action: () -> Void

    var body: some View {
        // Only the space after the colon may end a line.
        let logged = Text(amount.replacingOccurrences(of: " ", with: "\u{00A0}"))
            .font(Type.sans(14, .bold)).foregroundStyle(look.text)
        Button(action: action) {
            HStack(spacing: 8) {
                (Text(amount.isEmpty ? "Set \(number)" : "Set \(number): ").foregroundStyle(look.muted) + logged)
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
        .accessibilityLabel("Change set \(number), \(amount)")
    }
}

/// The rest is over. All lime, in both looks.
private struct GoScreen: View {
    let training: WorkoutStore
    let start: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("REST OVER").label().foregroundStyle(Color.inkOnColour)
                .frame(height: 14).padding(.horizontal, 21).padding(.top, Screen.top)
            VStack(alignment: .leading, spacing: 0) {
                Text("Go").display(54).frame(height: 56).padding(.top, 39)
                if let step = training.session?.place, let exercise = training.workout?.exercise(step.slot) {
                    let count = step.warmup ? exercise.warmups.count : training.lines(exercise).count
                    let amount = training.amount(step, named: true)
                    Text("\(step.warmup ? "Warm-up" : "Set") \(step.index + 1) of \(count)")
                        .font(Type.sans(15, .bold)).frame(height: 20).padding(.top, 2)
                    Text(amount.isEmpty ? exercise.name : "\(exercise.name), \(amount)").font(Type.sans(13))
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
            Text("REST").label()
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(height: 14).padding(.horizontal, 21).padding(.top, Screen.top)
            Spacer()
            Text(time).display(58).lineLimit(1).minimumScaleFactor(0.7).frame(height: 62)
            Text(next).font(Type.sans(13)).lineLimit(2).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true).padding(.top, 5)
            Spacer()
        }
        .foregroundStyle(Color.dim)
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black)
    }
}
