import FuelCore
import SwiftUI
import WatchKit

/// "What does Apple say?": the crown sets Apple's Readiness and Save keeps it. The three marks under it are optional,
/// and so is Apple's sleep score, which only the first log of a day asks for (`docs/body.md`, "Apple's score beside
/// ours"). All of its text is 14 or more.
struct AppleScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let close: () -> Void

    /// Where the crown is. It starts in the middle and says nothing until it is turned.
    @State private var crown = 5.0
    @State private var turned = false
    @State private var marks = AppleMarks()
    /// Apple's sleep score, by the same rule. A tap gives it the crown.
    @State private var sleepCrown = 80.0
    @State private var sleepTurned = false
    @State private var saved: Entry?
    @State private var failed = false
    private enum Field { case score, sleep }
    @FocusState private var focused: Field?

    private var score: Int { Int(crown.rounded()) }
    private var sleepScore: Int { Int(sleepCrown.rounded()) }
    private var first: Bool { model.watch?.isFirstAppleScore(on: Day.name(.now)) ?? false }

    var body: some View {
        Group {
            if let saved {
                AppleSaved(entry: saved, undo: { undo(saved, thenClose: true) }, close: close)
            } else {
                entry
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(look.ground)
        .alert("Not saved. Try again.", isPresented: $failed) {}
        // So that what is saved beside it is mTOR's number of now.
        .task { await model.readReady() }
        // It does not go back while it says the Undo was not saved. The time starts over once that is closed.
        .task(id: failed ? "" : saved?.id ?? "") {
            guard saved != nil, !failed else { return }
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { close() }
        }
    }

    private var entry: some View {
        VStack(spacing: 0) {
            Button(action: close) {
                HStack(spacing: 3) {
                    Image(systemName: "chevron.left").font(.system(size: 14, weight: .bold))
                    Text("Body").font(Type.sans(14, .bold))
                }
                .foregroundStyle(look.text)
                .padding(.leading, 21).padding(.trailing, 30)
                .padding(.top, 10)
                .frame(height: 44, alignment: .top)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Back to Body")
            .frame(maxWidth: .infinity, alignment: .leading)
            // The part that can be tapped reaches a little over the box, which takes no taps.
            .padding(.bottom, -12)
            .zIndex(1)
            // It scrolls only on the first log of a day, to the Undo of an earlier day's.
            ScrollView {
                VStack(spacing: 0) {
                    box
                    Button("Save", action: save)
                        .buttonStyle(PillStyle(fill: turned ? .lime : nil))
                        .handGestureShortcut(.primaryAction, isEnabled: turned)
                        .disabled(!turned)
                        .padding(.top, 6)
                    HStack(spacing: 6) {
                        mark("Activity", \.activity)
                        mark("Vitals", \.vitals)
                    }
                    .padding(.top, 6)
                    HStack(spacing: 6) {
                        mark("Sleep", \.sleep)
                        if first {
                            sleepField
                        } else if let last = model.watch?.lastAppleScore {
                            undoTile(last)
                        }
                    }
                    .padding(.top, 6)
                    if first, let last = model.watch?.lastAppleScore { undoTile(last).padding(.top, 6) }
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.foot(.black))
            }
            .scrollBounceBehavior(.basedOnSize)
        }
    }

    private var box: some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        // The box the crown is on is lime in Light and has a lime edge in Black.
        let mine = focused != .sleep, on = mine && look == .light
        return VStack(spacing: 0) {
            Text(turned ? "Apple says" : "Turn the crown").font(Type.sans(14, .medium))
                .foregroundStyle(on ? Color.inkOnColour : look.muted)
                .frame(height: 17)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(turned ? "\(score)" : "–").display(40).foregroundStyle(on ? Color.ink : look.text)
                Text("of 10").font(Type.sans(14, .medium)).foregroundStyle(on ? Color.inkOnColour : look.muted)
            }
            .frame(height: 38)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 61)
        .background(on ? .lime : look.card, in: shape)
        .overlay(shape.strokeBorder(edge(mine), lineWidth: width(mine)))
        .overlay(alignment: .trailing) {
            // The bar that says the crown is tied to this box.
            if mine { RoundedRectangle(cornerRadius: 2).fill(on ? Color.ink : .lime).frame(width: 6, height: 22) }
        }
        .background(shape.fill(look.shadow).offset(x: 2, y: 2))
        .focusable()
        .focused($focused, equals: .score)
        .focusEffectDisabled()
        .digitalCrownRotation(
            $crown, from: 0, through: 10, by: 1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true
        )
        .onAppear { focused = .score }
        .onTapGesture { focused = .score }
        .onChange(of: score) { turned = true }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Apple's Readiness")
        .accessibilityValue(turned ? "\(score) of 10" : "Not set")
        .accessibilityAdjustableAction { direction in
            crown = min(max(crown + (direction == .increment ? 1 : -1), 0), 10)
        }
    }

    private func edge(_ mine: Bool) -> Color { mine && look == .black ? .lime : look.line }
    private func width(_ mine: Bool) -> CGFloat { look == .light ? 2 : mine ? 3 : 1 }

    /// One of Apple's three marks. A tap goes through the three answers and back to none.
    private func mark(_ name: String, _ which: WritableKeyPath<AppleMarks, AppleMarks.Mark?>) -> some View {
        let mark = marks[keyPath: which]
        let word = AppleMarks.Mark.word(mark)
        return Button {
            marks[keyPath: which] = AppleMarks.Mark.after(mark)
        } label: {
            tile(name, word, set: mark != nil, fill: mark == .raising ? .lime : mark == .lowering ? .sun : nil)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel("\(name), optional")
        .accessibilityValue(mark == nil ? "Not set" : word)
    }

    /// Apple's sleep score, 0 to 100. Passing over it takes nothing. A tap while it has the crown takes the number away.
    private var sleepField: some View {
        let mine = focused == .sleep
        return tile(
            "Sleep score", sleepTurned ? "\(sleepScore)" : mine ? "Turn crown" : "Add", set: sleepTurned || mine,
            fill: mine && look == .light ? .lime : nil, crown: mine
        )
        .focusable()
        .focused($focused, equals: .sleep)
        .focusEffectDisabled()
        .digitalCrownRotation(
            $sleepCrown, from: 0, through: 100, by: 1, sensitivity: .medium, isContinuous: false,
            isHapticFeedbackEnabled: true
        )
        .onChange(of: sleepScore) { sleepTurned = true }
        .onTapGesture {
            if mine { sleepTurned = false } else { focused = .sleep }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Apple's sleep score, optional")
        .accessibilityValue(sleepTurned ? "\(sleepScore) of 100" : "Not set")
        .accessibilityAdjustableAction { direction in
            sleepCrown = min(max(sleepCrown + (direction == .increment ? 1 : -1), 0), 100)
        }
    }

    private func undoTile(_ last: Entry) -> some View {
        Button {
            undo(last, thenClose: false)
        } label: {
            tile("Undo \(last.score ?? 0)", time(last), set: false, fill: nil, title: true)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel("Undo the last score, \(last.score ?? 0), \(time(last))")
    }

    /// `title` is for a button that does something: its name is the strong line.
    private func tile(
        _ name: String, _ words: String, set: Bool, fill: Color?, crown: Bool = false, title: Bool = false
    ) -> some View {
        // Rounder than the other cards: the lowest two sit in the corners of the screen.
        let shape = RoundedRectangle(cornerRadius: 18)
        return VStack(spacing: 0) {
            Text(name).font(Type.sans(14, title ? .bold : .regular))
                .foregroundStyle(fill != nil ? .inkOnColour : title ? look.text : look.muted)
            Text(words).font(Type.sans(14, set ? .bold : .regular))
                .foregroundStyle(fill != nil ? .ink : set ? look.text : look.muted)
        }
        .fixedSize()
        .frame(maxWidth: .infinity)
        .frame(height: 46)
        .background(fill ?? look.card, in: shape)
        .overlay(shape.strokeBorder(edge(crown), lineWidth: width(crown)))
        .contentShape(shape)
    }

    private func time(_ entry: Entry) -> String {
        let date = Date(timeIntervalSince1970: Double(entry.at) / 1000)
        let clock = date.formatted(date: .omitted, time: .shortened)
        return entry.day == Day.name(.now) ? clock : date.formatted(.dateTime.weekday(.abbreviated).hour().minute())
    }

    private func save() {
        guard turned else { return }
        guard
            let entry = model.saveApple(score, marks: marks, sleepScore: first && sleepTurned ? sleepScore : nil)
        else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        saved = entry
    }

    private func undo(_ entry: Entry, thenClose: Bool) {
        // Left open when it could not be saved, so that Undo can be tapped again.
        guard model.log(.appleUndo(entry.id)) else { return failed = true }
        if thenClose { close() }
    }
}

/// What was saved, with Undo. It goes back to Body by itself, or on a tap outside Undo.
struct AppleSaved: View {
    @Environment(\.look) private var look
    let entry: Entry
    let undo: () -> Void
    let close: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            Image(systemName: "checkmark")
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(Color.ink)
                .frame(width: 34, height: 34)
                .background(Color.lime, in: Circle())
                .overlay {
                    if look == .light { Circle().strokeBorder(Color.ink, lineWidth: 2) }
                }
                .padding(.top, 62)
                .accessibilityHidden(true)
            Text("Saved: \(entry.score ?? 0) of 10").display(23).foregroundStyle(look.text)
                .frame(height: 28)
                .padding(.top, 6)
            Text(ours).font(Type.sans(14)).foregroundStyle(look.muted)
                .frame(height: 19)
            Spacer(minLength: 0)
            Button("Undo", action: undo)
                .buttonStyle(PillStyle())
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.foot(look))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
        .onTapGesture(perform: close)
    }

    private var ours: String {
        if let value = entry.ours?.value { return "ATP now \(Int(value)) of 100" }
        if let morning = entry.ours?.morning { return "ATP this morning \(Int(morning))" }
        return "No ATP today"
    }
}
