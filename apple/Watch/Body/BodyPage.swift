import FuelCore
import SwiftUI

/// Sleep, Tor as the ATP score and Load in one row, the band's block and the two readings (`docs/body.md`, "Watch",
/// and `watch` in `docs/cell-looks/source/gen.py`).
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
            // The row and the block are on screen at once. It scrolls to the readings and the last row.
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
                            // The same look as the round face part that day.
                            let drawn = model.loadChoice.look(on: face.date)
                            LoadPart(drawing: LoadDrawing(face), look: drawn, ground: ground, ringed: ground == .light)
                                .frame(width: 57, height: 57)
                        }
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 7)
                    loadLine(face)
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
                    block(
                        needsUpdate ? .init(title: "Update mTOR", line: "Update mTOR on your watch.") : face.block,
                        needsUpdate ? nil : face.band?.colour, trend: needsUpdate ? nil : face.trend,
                        morning: needsUpdate ? nil : face.morningSays,
                        // Already said over the block.
                        saysAim: !needsUpdate && face.aimSays != nil)
                        .padding(.top, 8)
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

    /// Sleep, ATP or Load, about 60 wide, with its name under it.
    private func score(_ name: String, _ words: String, @ViewBuilder drawing: () -> some View) -> some View {
        VStack(spacing: 2) {
            drawing().frame(width: 60, height: 60)
            Text(name).font(Type.sans(14)).foregroundStyle(look.muted)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// "Load 1.2. Aim 6 to 8.", on two lines when the numbers are long.
    @ViewBuilder
    private func loadLine(_ face: BodyFace) -> some View {
        let words = [
            face.loadSays.map { Text($0).font(Type.sans(16, .bold)) },
            face.aimSays.map { Text($0).font(Type.sans(16)) },
        ].compactMap { $0 }
        if let first = words.first {
            words.dropFirst().reduce(first) { Text("\($0) \($1)") }
                .foregroundStyle(look.text)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Screen.side)
                .padding(.top, 6)
        }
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

    /// In the band's colour, with its word and which way heart rate variability has gone. A plain card when there is
    /// no Ready today. `saysAim` leaves out the line with the Load range.
    private func block(_ words: BodyFace.Block, _ colour: Color?, trend: String?, morning: String?, saysAim: Bool)
        -> some View
    {
        let title = Text(words.title).display(17).foregroundStyle(colour == nil ? look.text : .ink)
        return VStack(alignment: .leading, spacing: 1) {
            if let trend {
                let trend = Text(trend).font(Type.sans(14, .bold))
                    .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                // Beside the word, or under it where there is no room.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 6) {
                        title.fixedSize()
                        Spacer(minLength: 0)
                        trend.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 1) {
                        title
                        trend
                    }
                }
            } else {
                title
            }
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
