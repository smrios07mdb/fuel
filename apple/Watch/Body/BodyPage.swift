import FuelCore
import SwiftUI

/// Sleep, Tor as the ATP score and Load in one row under their names, the Load to aim for and the two readings
/// (`docs/body.md`, "Watch"). The block shows only on a day that is not Go, or to say what is missing.
struct BodyPage: View {
    @Environment(\.look) private var look
    let model: WatchModel
    /// Whether it is the page on screen. The pages beside it are drawn too.
    let shown: Bool
    /// Opens the screen for Apple's score.
    let ask: () -> Void

    var body: some View {
        // Drawn again each minute, so that yesterday's scores dim at midnight with nothing from the phone.
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                screen(
                    BodyFace(pack.body, live: model.ready, at: .now),
                    HRVFace(model.hrv, usual: pack.body?.rmssd, at: .now), needsUpdate: watch.needsUpdate)
            } else {
                NoPack(model: model)
            }
        }
        .onChange(of: shown, initial: true) {
            if shown { Task { await model.askForHealth() } }
        }
    }

    /// Tor and the block show the live ATP, as the face does. The Load aim is the morning's.
    private func screen(_ face: BodyFace, _ hrv: HRVFace, needsUpdate: Bool) -> some View {
        VStack(spacing: 0) {
            TopRow(label: "Body")
            // On a Go day the readings are on screen at once. It scrolls to what comes after.
            ScrollView {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        score("Sleep", face.sleepWords) {
                            MitoPart(mito: Mito(face), ground: ground).frame(width: 57, height: 57)
                        }
                        Spacer(minLength: 0)
                        score(BodyScores.name, face.readyWords) {
                            TorPart(tor: Tor(face), full: true, ground: look == .light ? .light : .black)
                                .frame(width: 59, height: 59)
                        }
                        Spacer(minLength: 0)
                        score("Load", face.loadWords) {
                            LoadPart(drawing: LoadDrawing(face), ground: ground)
                                .frame(width: 57, height: 57)
                        }
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 7)
                    if let aim = face.aim { aimLine(aim) }
                    // Above the block and the readings, so that it shows as the screen opens.
                    if !needsUpdate, let warning = face.warning {
                        // Ink on sun in both looks: sun text cannot be read on the Light ground.
                        Text(warning).font(Type.sans(14, .bold)).foregroundStyle(Color.ink)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.horizontal, 10).padding(.vertical, 1)
                            .background(Color.sun, in: RoundedRectangle(cornerRadius: 10))
                            .padding(.horizontal, Screen.side)
                            .padding(.top, 4)
                    }
                    let morning = needsUpdate ? nil : face.morningSays
                    if let words = needsUpdate ? BodyFace.Block(title: "Update mTOR", line: "Update mTOR on your watch.")
                        : face.screenBlock
                    {
                        block(
                            words, needsUpdate ? nil : face.band?.colour, morning: morning,
                            // Already said over the block.
                            saysAim: !needsUpdate && face.aim != nil)
                            .padding(.top, 8)
                    } else if let morning {
                        line(Text(morning).font(Type.sans(16, .bold)))
                    }
                    HStack(spacing: 6) {
                        tile("HRV", hrv.text, old: hrv.old, words: hrv.words)
                        tile(
                            face.restingDaily ? "Rest, day" : "Rest HR", face.resting.text, old: face.resting.old,
                            words: restingWords(face))
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 8)
                    askRow.padding(.top, 8)
                }
                .padding(.bottom, Screen.dots + 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(8, clear: Screen.dots)
        }
    }

    private var ground: DrawingGround { look == .light ? .light : .black }

    /// Sleep, ATP or Load, about 60 wide, with its name over it.
    private func score(_ name: String, _ words: String, @ViewBuilder drawing: () -> some View) -> some View {
        VStack(spacing: 2) {
            Text(name).font(Type.sans(14)).foregroundStyle(look.muted)
            drawing().frame(width: 60, height: 60)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// "Aim 11.5 to 14.5". The Load itself is in the heart above it.
    private func aimLine(_ aim: BodyFace.Aim) -> some View {
        let lead = Text(aim.lead).font(Type.sans(16))
        return line(aim.range.map { Text("\(lead) \(Text($0).font(Type.sans(16, .bold)))") } ?? lead)
    }

    /// A plain line under the drawings.
    private func line(_ words: Text) -> some View {
        words
            .foregroundStyle(look.text)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Screen.side)
            .padding(.top, 6)
    }

    private var askRow: some View {
        Button(action: ask) {
            HStack(spacing: 0) {
                Text("What does Apple say?").font(Type.sans(14, .bold)).fixedSize()
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).accessibilityHidden(true)
            }
            .foregroundStyle(look.text)
            .padding(.horizontal, 10)
            .frame(height: 44)
            .background(look.card, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(look.line, lineWidth: look.border))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, Screen.side)
        .accessibilityHint("Saves Apple's Readiness score")
    }

    /// In the band's colour, with its word, on an Ease off or Rest day. A plain card when there is no Ready today.
    /// `saysAim` leaves out the line with the Load range.
    private func block(_ words: BodyFace.Block, _ colour: Color?, morning: String?, saysAim: Bool) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(words.title).display(17).foregroundStyle(colour == nil ? look.text : .ink)
            if !saysAim {
                Text(words.line).font(Type.sans(14, .medium))
                    .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let morning {
                Text(morning).font(Type.sans(14, .bold))
                    .foregroundStyle(colour == nil ? look.text : .ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, look == .black ? 10 : 12)
        .padding(.vertical, 8)
        .background(colour ?? look.card, in: RoundedRectangle(cornerRadius: 14))
        .overlay {
            if look == .light || colour == nil {
                RoundedRectangle(cornerRadius: 14).strokeBorder(look.line, lineWidth: look.border)
            }
        }
        .padding(.horizontal, Screen.side)
        .accessibilityElement(children: .combine)
    }

    private func tile(_ name: String, _ value: String, old: Bool, words: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(name).font(Type.sans(14, .bold)).foregroundStyle(look.muted)
            Text(value).display(17).foregroundStyle(old ? look.old : look.text)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8 + look.border)
        .padding(.vertical, 7)
        .background(look.card, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(look.line, lineWidth: look.border))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    private func restingWords(_ face: BodyFace) -> String {
        guard face.resting != .unknown else { return "Resting heart rate, no number yet" }
        return "Resting heart rate \(face.resting.text) beats a minute"
            + (face.restingDaily ? ", Apple's value for the day" : "") + (face.resting.old ? ", from an earlier day" : "")
    }
}

extension Look {
    fileprivate var border: CGFloat { self == .black ? 1 : 2 }
}
