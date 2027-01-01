import FuelCore
import SwiftUI
import WatchKit

/// "What does Apple say?": the crown sets Apple's Readiness and Save keeps it. The three parts under it are optional,
/// each with its own list of Apple's words, and so is Apple's sleep score, which only the first log of a day asks for
/// (`docs/body.md`, "Apple's score beside ours"). All of its text is 14 or more.
struct AppleScreen: View {
    @Environment(\.look) private var look
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    let model: WatchModel
    let close: () -> Void

    /// Where the crown is. It starts in the middle and says nothing until it is turned.
    @State private var crown = 5.0
    @State private var turned = false
    @State private var answers = AppleAnswers()
    /// The part whose list is open.
    @State private var picking: ApplePart?
    /// Apple's sleep score, by the same rule. A tap gives it the crown.
    @State private var sleepCrown = 80.0
    @State private var sleepTurned = false
    @State private var saved: Entry?
    /// The live number as the watch showed it when that one was saved.
    @State private var shownThen: Double?
    @State private var failed = false
    private enum Field { case score, sleep }
    @FocusState private var focused: Field?

    private var score: Int { Int(crown.rounded()) }
    private var sleepScore: Int { Int(sleepCrown.rounded()) }
    private var first: Bool { model.watch?.isFirstAppleScore(on: Day.name(.now)) ?? false }

    var body: some View {
        Group {
            if let saved {
                AppleSaved(entry: saved, shown: shownThen, undo: { undo(saved, thenClose: true) }, close: close)
            } else if let picking {
                ApplePartList(part: picking, answers: $answers) { self.picking = nil }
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
        .task(id: failed || voiceOver ? "" : saved?.id ?? "") {
            guard saved != nil, !failed, !voiceOver else { return }
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { close() }
        }
    }

    private var entry: some View {
        // The sleep score or Undo is always under the three parts, so the foot fades to say there is more. At the top
        // of the list the fade is under the words of the Sleep row, on one line or two, in both looks.
        let fade: CGFloat = 6
        return VStack(spacing: 0) {
            AppleBack(name: "Body", action: close)
                // The part that can be tapped reaches a little over the box, which takes no taps.
                .padding(.bottom, -14)
                .zIndex(1)
            // Back from a list it is built anew, at the top: the number and the three rows all show there.
            ScrollView {
                VStack(spacing: 2) {
                    box
                    ForEach(ApplePart.allCases, id: \.self) { part in row(part) }
                    if first { sleepField }
                    if let last = model.watch?.lastAppleScore { undoTile(last) }
                }
                .padding(.horizontal, Screen.side)
                // What is under the fold goes out under Save.
                .padding(.bottom, fade)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(fade)
            // Always in reach, so that a log without the parts is the crown and Save.
            Button("Save", action: save)
                .buttonStyle(PillStyle(fill: turned ? .lime : nil))
                .handGestureShortcut(.primaryAction, isEnabled: turned)
                .disabled(!turned)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.foot(.black))
        }
    }

    private var box: some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        // The box the crown is on is lime in Light and has a lime edge in Black.
        let mine = focused != .sleep, on = mine && look == .light
        return HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(turned ? "Apple says" : "Turn crown").font(Type.sans(14, .medium))
                .foregroundStyle(on ? Color.inkOnColour : look.muted)
            Spacer(minLength: 0)
            Text(turned ? "\(score)" : "–").display(32).foregroundStyle(on ? Color.ink : look.text)
            Text("of 10").font(Type.sans(14, .medium)).foregroundStyle(on ? Color.inkOnColour : look.muted)
        }
        .lineLimit(1)
        .padding(.leading, 12).padding(.trailing, 20)
        .frame(maxWidth: .infinity)
        .frame(height: 42)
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

    /// One of the three parts: its word, with its heading as an arrow and a colour. A tap opens its list. A word too
    /// long to stand beside the part's name goes under it.
    private func row(_ part: ApplePart) -> some View {
        let mark = answers.mark(part), said = answers.said(part)
        let set = mark != nil || answers.word(part) != nil
        let fill: Color? = mark == .raising ? .lime : mark == .lowering ? .sun : nil
        let shape = RoundedRectangle(cornerRadius: 14)
        let heading: String? = mark == .raising ? "Raising" : mark == .lowering ? "Lowering" : nil
        // A word and its heading are both read. Without a word the row says the heading itself.
        let both: String = [said, heading].compactMap(\.self).joined(separator: ", ")
        let spoken: String = answers.word(part) != nil ? both : set ? said : "Not set"
        return Button {
            picking = part
        } label: {
            let name = Text(part.name).font(Type.sans(14))
                .foregroundStyle(fill != nil ? .inkOnColour : look.muted)
            let word = Text(said).font(Type.sans(14, set ? .bold : .regular))
                .foregroundStyle(fill != nil ? .ink : set ? look.text : look.muted)
            HStack(spacing: 5) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 5) {
                        name
                        Spacer(minLength: 0)
                        word
                    }
                    VStack(alignment: .leading, spacing: -2) {
                        name
                        word
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if heading != nil {
                    Image(systemName: mark == .raising ? "arrow.up" : "arrow.down")
                        .font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                }
            }
            .lineLimit(1)
            .padding(.horizontal, 12)
            .frame(maxWidth: .infinity)
            // 40, not the 44 of a tap target: on the largest watch the three can still be read with the number and Save.
            .frame(height: 40)
            .background(fill ?? look.card, in: shape)
            .overlay(shape.strokeBorder(edge(false), lineWidth: width(false)))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel("\(part.name), optional")
        .accessibilityValue(spoken)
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
            let kept = model.saveApple(score, answers: answers, sleepScore: first && sleepTurned ? sleepScore : nil)
        else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        (saved, shownThen) = (kept.entry, kept.shown)
    }

    private func undo(_ entry: Entry, thenClose: Bool) {
        // Left open when it could not be saved, so that Undo can be tapped again.
        guard model.log(.appleUndo(of: entry)) else { return failed = true }
        if thenClose { close() }
    }
}

/// The way back, at the top left.
private struct AppleBack: View {
    @Environment(\.look) private var look
    let name: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 3) {
                Image(systemName: "chevron.left").font(.system(size: 14, weight: .bold))
                Text(name).font(Type.sans(14, .bold))
            }
            .foregroundStyle(look.text)
            .padding(.leading, 21).padding(.trailing, 30)
            .padding(.top, 10)
            .frame(height: 44, alignment: .top)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Back to \(name == "Body" ? "Body" : "the score")")
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// One part's list: Raising and Lowering, one tap each, then Apple's words from best to worst, Other and Not shown.
/// A word closes it, and so does Not shown. The crown scrolls it.
private struct ApplePartList: View {
    @Environment(\.look) private var look
    let part: ApplePart
    @Binding var answers: AppleAnswers
    let close: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            AppleBack(name: part.name, action: close)
                .padding(.bottom, -6)
                .zIndex(1)
            ScrollView {
                VStack(spacing: 6) {
                    HStack(spacing: 6) {
                        heading("Raising", .raising, fill: .lime)
                        heading("Lowering", .lowering, fill: .sun)
                    }
                    ForEach(part.words, id: \.id) { word in
                        line(word.name, picked: answers.word(part) == word.id) {
                            answers.pick(word.id, of: part)
                            if answers.word(part) != nil { close() }
                        }
                    }
                    line("Not shown", picked: answers.mark(part) == .notShown) {
                        answers.notShown(part)
                        if answers.mark(part) == .notShown { close() }
                    }
                }
                .padding(.horizontal, Screen.side)
                .padding(.top, 2)
                .padding(.bottom, Screen.foot(look))
            }
        }
    }

    private func heading(_ name: String, _ mark: AppleMarks.Mark, fill: Color) -> some View {
        let on = answers.mark(part) == mark
        return Button {
            answers.tap(mark, of: part)
        } label: {
            card(fill: on ? fill : nil, picked: false) {
                Text(name).font(Type.sans(14, .bold)).foregroundStyle(on ? Color.ink : look.text)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }

    private func line(_ name: String, picked: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            card(fill: nil, picked: picked) {
                // No gap beside the spacer's own: "Higher than usual" in bold needs the room beside the checkmark.
                HStack(spacing: 0) {
                    // Two lines on a watch narrower than the Ultra, where the longest words do not fit on one.
                    Text(name).font(Type.sans(16, picked ? .bold : .medium)).foregroundStyle(look.text)
                        .lineLimit(2)
                    Spacer(minLength: 5)
                    if picked {
                        Image(systemName: "checkmark").font(.system(size: 14, weight: .bold)).foregroundStyle(look.text)
                    }
                }
                .padding(.horizontal, 12)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(picked ? .isSelected : [])
    }

    private func card(fill: Color?, picked: Bool, @ViewBuilder content: () -> some View) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        return content()
            .lineLimit(1)
            .frame(maxWidth: .infinity)
            .frame(height: 44)
            .background(fill ?? look.card, in: shape)
            // The picked word has a lime edge in Black and a heavier ink one in Light.
            .overlay(
                shape.strokeBorder(
                    picked && look == .black ? .lime : look.line, lineWidth: picked ? 3 : look == .light ? 2 : 1)
            )
            .contentShape(shape)
    }
}

/// What was saved, with Undo. It goes back to Body by itself, or on a tap outside Undo. With VoiceOver on it stays.
struct AppleSaved: View {
    @Environment(\.look) private var look
    let entry: Entry
    /// The live number as the Body screen and the face show it, which can sit between two whole scores.
    let shown: Double?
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
                // VoiceOver's way out that keeps the score.
                .accessibilityAddTraits(.isButton)
                .accessibilityHint("Closes")
                .accessibilityAction { close() }
            Text(AppleOurs.saved(entry.ours, shown: shown)).font(Type.sans(14)).foregroundStyle(look.muted)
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
}
