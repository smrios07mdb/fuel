import FuelCore
import SwiftUI
import WidgetKit

// Each widget of `docs/widgets.md`. The words and numbers come ready from `WidgetFace`. A view fills the whole widget,
// and is laid out for the smallest iPhone first: `compact` is up to 165 high.

// MARK: Medium

/// Ready in the middle of a cell, with two readings on each side.
struct MediumView: View {
    let face: WidgetFace
    /// Kcal and protein on the right, in place of HRV and Burn.
    let food: Bool

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            ZStack {
                Organelles()
                Membrane(compact: compact)
                HStack(spacing: compact ? 6 : 8) {
                    column(.leading, left(compact))
                    MediumReady(face: face, size: compact ? 100 : 112, number: compact ? 30 : 34)
                        .offset(y: compact ? -3 : -6)
                    column(.trailing, right(compact))
                }
                // The source counts from inside the edge, which is 2 wide.
                .padding(.vertical, compact ? 11 : 17)
                .padding(.horizontal, compact ? 14 : 18)
            }
        }
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(food ? face.bodyFoodWords : face.bodyWords)
    }

    private func column(_ side: HorizontalAlignment, _ stats: (some View, some View)) -> some View {
        VStack(alignment: side, spacing: 0) {
            stats.0
            Spacer(minLength: 0)
            stats.1
        }
        .frame(maxWidth: .infinity, alignment: side == .leading ? .leading : .trailing)
    }

    private func load(right: Bool, _ compact: Bool) -> Stat {
        Stat(icon: .load, name: "Load", reading: face.loadReading, under: face.aim, right: right, compact: compact)
    }

    private func left(_ compact: Bool) -> (Stat, Stat) {
        (
            Stat(icon: .sleep, name: "Sleep", reading: face.asleep, compact: compact),
            food ? load(right: false, compact) : Stat(icon: .hrv, name: "HRV", reading: face.hrv, compact: compact)
        )
    }

    private func right(_ compact: Bool) -> (Stat, Stat) {
        guard food else {
            return (
                load(right: true, compact),
                Stat(icon: .burn, name: "Burn", reading: face.burn, right: true, compact: compact)
            )
        }
        return (
            // With a score there, the words are not under the circle.
            Stat(
                icon: .kcal, name: "Kcal", reading: face.kcalReading,
                under: face.kcal == nil && face.band != nil ? WidgetFace.open : nil, right: true, compact: compact),
            Stat(icon: .protein, name: "Protein", reading: face.proteinReading, right: true, compact: compact)
        )
    }
}

/// The big Ready circle in its nucleus, with Tor looking over it and the sticker on its foot.
private struct MediumReady: View {
    let face: WidgetFace
    let size, number: CGFloat

    var body: some View {
        ScoreRing(dial: face.ready, unit: "%", fill: face.band?.colour ?? .dim, size: size, line: 11, number: number)
            .background { Nucleus().padding(EdgeInsets(top: -7, leading: -8, bottom: -5, trailing: -9)) }
            .overlay(alignment: .topLeading) {
                TorView(mood: face.mood, width: 44).rotationEffect(.degrees(-14)).offset(x: -12, y: -12)
            }
            .overlay(alignment: .bottom) {
                if let band = face.band {
                    Sticker(band: band).fixedSize().offset(y: 13)
                } else {
                    Text(WidgetFace.open).font(Type.sans(14, .bold)).fixedSize().offset(y: 11)
                }
            }
    }
}

// MARK: Large

/// The cell on top, four health cells on dotted paper under it.
struct LargeView: View {
    let face: WidgetFace

    /// The cell's part of the height. The rest is for the four cells, which need 146.
    static func top(_ height: CGFloat) -> CGFloat { min(192, height - 146) }

    var body: some View {
        GeometryReader { box in
            let top = Self.top(box.size.height)
            VStack(spacing: 0) {
                cell(compact: top < 192).frame(height: top)
                paper(compact: top < 192).frame(maxHeight: .infinity, alignment: .top)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.largeWords)
    }

    private func cell(compact: Bool) -> some View {
        let size: CGFloat = compact ? 84 : 88
        // The smaller ring has room for the number alone.
        let unit = compact ? "" : "%"
        return ZStack {
            Organelles()
            Membrane()
            VStack(spacing: 0) {
                HStack(spacing: 0) {
                    score("Sleep", face.asleep == .unknown ? nil : "\(face.asleep.text) \(face.asleep.unit)") {
                        ScoreRing(dial: face.sleep, unit: unit, fill: .pink, size: size, number: 24)
                    }
                    score("Ready", face.band?.rawValue) {
                        ScoreRing(dial: face.ready, unit: unit, fill: face.band?.colour ?? .dim, size: size, number: 24)
                    }
                    score("Load", face.aim) {
                        ScoreRing(dial: face.load, fill: .pink, size: size, number: 22, aim: face.aimPart)
                    }
                }
                Spacer(minLength: 0)
                HStack(spacing: 10) {
                    Text(face.line).display(22).minimumScaleFactor(0.65).row(28)
                    Spacer(minLength: 0)
                    if let band = face.band { Sticker(band: band).fixedSize() }
                    TorView(mood: face.mood, width: 40)
                }
                .padding(.leading, 6)
            }
            .padding(EdgeInsets(top: compact ? 6 : 10, leading: 16, bottom: compact ? 11 : 14, trailing: 16))
        }
        .foregroundStyle(.white)
    }

    private func score(_ name: String, _ under: String?, _ ring: () -> ScoreRing) -> some View {
        VStack(spacing: 0) {
            ring()
            Text(name).font(Type.sans(16, .bold)).row(19)
            Text(under ?? " ").font(Type.sans(14)).row(17)
        }
        .frame(maxWidth: .infinity)
    }

    private func paper(compact: Bool) -> some View {
        let gap: CGFloat = compact ? 6 : 8
        return Grid(horizontalSpacing: gap, verticalSpacing: gap) {
            GridRow {
                HealthCell(icon: .hrv, name: "HRV", reading: face.hrv, chip: face.hrvChip, compact: compact)
                HealthCell(icon: .resting, name: "Resting", reading: face.resting, chip: face.restingChip, compact: compact)
            }
            GridRow {
                HealthCell(
                    icon: .breathing, name: "Breathing", reading: face.breathing, chip: face.breathingChip,
                    compact: compact)
                HealthCell(icon: .burn, name: "Burn", reading: face.burn, chip: face.burnChip, compact: compact)
            }
        }
        .padding(.horizontal, 11)
        .padding(.top, compact ? 6 : 9)
    }
}

/// One reading against its usual, in a cell on the paper.
private struct HealthCell: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let icon: IconDrawing
    let name: String
    let reading: WidgetFace.Reading
    let chip: WidgetFace.Chip?
    let compact: Bool

    var body: some View {
        let dark = scheme == .dark
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: compact ? 1 : 2) {
            HStack(spacing: 7) {
                IconTile(icon: icon, size: 28)
                Text(name).font(Type.sans(14, .bold)).row(17)
            }
            // A long number leaves out its unit first, and is then a little smaller.
            ViewThatFits(in: .horizontal) {
                numbers(24, unit: true)
                numbers(24, unit: false)
                numbers(22, unit: false)
            }
        }
        .foregroundStyle(oneColour || dark ? .white : Color.ink)
        .padding(.horizontal, compact ? 9 : 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: compact ? 63 : 71)
        .background {
            if oneColour {
                shape.fill(.white.opacity(0.1))
            } else {
                shape.fill(dark ? Color.inkCell : .white)
                shape.strokeBorder(dark ? Color.inkLine : .ink, lineWidth: 2)
            }
        }
    }

    private func numbers(_ size: CGFloat, unit: Bool) -> some View {
        HStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(reading.text).display(size).row(25)
                if unit, !reading.unit.isEmpty { Text(reading.unit).font(Type.sans(14, .medium)).row(17) }
            }
            .fixedSize()
            Spacer(minLength: 2)
            if let chip { ChipView(chip: chip) }
        }
    }
}

struct LargeGround: View {
    var body: some View {
        GeometryReader { box in
            let top = LargeView.top(box.size.height)
            ZStack(alignment: .top) {
                Paper()
                Color.violet.frame(height: top)
                Color.ink.frame(height: 2).offset(y: top - 2)
                PaperEdge()
            }
        }
    }
}

// MARK: Small

struct SmallReadyView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            let size: CGFloat = compact ? 84 : 96
            ZStack(alignment: .topLeading) {
                Organelles()
                Membrane(compact: compact)
                ScoreRing(
                    dial: face.ready, unit: "%", fill: face.band?.colour ?? .dim, size: size,
                    line: compact ? 9 : 10, number: compact ? 24 : 30, margin: compact ? 7 : 8
                )
                .background { Nucleus().padding(EdgeInsets(top: 2, leading: 2, bottom: 3, trailing: 1)) }
                .offset(x: compact ? 5 : 8, y: compact ? 2 : 4)
                VStack(spacing: compact ? 4 : 6) {
                    TorView(mood: face.mood, width: compact ? 38 : 46)
                    if let band = face.band { Sticker(band: band, small: true).fixedSize() }
                }
                .frame(width: compact ? 50 : 56)
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.trailing, compact ? 8 : 10)
                .padding(.top, compact ? 10 : 12)
                VStack(alignment: .leading, spacing: 0) {
                    Text(face.band == nil ? WidgetFace.open : "Ready").display(22).minimumScaleFactor(0.9).row(23)
                    ForEach(lines, id: \.self) { Text($0).font(Type.sans(14, .medium)).row(16) }
                }
                .padding(EdgeInsets(top: 0, leading: compact ? 14 : 16, bottom: compact ? 12 : 13, trailing: 10))
                .frame(maxHeight: .infinity, alignment: .bottom)
            }
        }
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.scoreWords)
    }

    private var lines: [String] {
        guard face.band != nil else { return [face.noScore] }
        return ["Load \(face.load.text)", face.aim].compactMap { $0 }
    }
}

struct SmallFoodView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            VStack(alignment: .leading, spacing: 0) {
                if let kcal = face.kcal, let protein = face.protein {
                    amount(kcal.text, "kcal", kcal.word)
                    MitochondrionBar(part: kcal.eaten, over: kcal.over).padding(.top, 6)
                    Spacer(minLength: 0)
                    if protein.met {
                        Text("Protein met").display(24).minimumScaleFactor(0.9).row(32)
                    } else {
                        amount(protein.text, "g protein", "left")
                    }
                } else {
                    Text(WidgetFace.open).display(22).minimumScaleFactor(0.85).row(32)
                    MitochondrionBar(part: 0, over: false).padding(.top, 6)
                    Spacer(minLength: 0)
                    Text("No targets yet").font(Type.sans(14, .bold)).row(32)
                }
                BeadChain(filled: face.beadsFilled).padding(.top, 6)
            }
            .padding(.vertical, box.size.height < 165 ? 14 : 16)
            .padding(.horizontal, box.size.height < 165 ? 14 : 16)
        }
        .foregroundStyle(oneColour || scheme == .dark ? .white : Color.ink)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.foodWords)
    }

    /// The words go in two short lines when the number leaves no room for one.
    private func amount(_ number: String, _ unit: String, _ word: String) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(number).display(30).row(32)
                Text("\(unit) \(word)").font(Type.sans(14, .bold)).row(17)
            }
            .fixedSize()
            HStack(spacing: 5) {
                Text(number).display(30).row(32)
                VStack(alignment: .leading, spacing: 0) {
                    Text(unit).font(Type.sans(14, .bold)).row(15)
                    Text(word).font(Type.sans(14, .bold)).row(15)
                }
            }
            .fixedSize()
        }
    }
}

struct PaperGround: View {
    var body: some View {
        ZStack {
            Paper()
            PaperEdge()
        }
    }
}

// MARK: Lock screen

struct LockBoxView: View {
    let face: WidgetFace

    var body: some View {
        HStack(spacing: 5) {
            Drawing(
                pieces: TorDrawing.line(asleep: face.mood == .asleep), box: CGSize(width: 64, height: 60), width: 36)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(face.lockBox.enumerated()), id: \.offset) { i, line in
                    Text(line).font(Type.sans(14, i < 2 ? .bold : .medium)).row(16)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 6)
        .frame(maxHeight: .infinity)
        .environment(\.oneColour, true)
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.scoreWords)
    }
}

struct LockCircleView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let scale = min(box.size.width, box.size.height) / 76
            let ring = Circle().inset(by: 7 * scale)
            ZStack {
                ring.stroke(.white.opacity(0.3), lineWidth: 7 * scale)
                if face.band != nil {
                    ring.trim(from: 0, to: face.ready.part)
                        .stroke(.white, style: StrokeStyle(lineWidth: 7 * scale, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                        .widgetAccentable()
                    Text(face.ready.text).display(face.ready.text.count > 2 ? 22 : 26).fixedSize()
                } else {
                    VStack(spacing: 0) {
                        ForEach(WidgetFace.open.split(separator: " ").map(String.init), id: \.self) {
                            Text($0).font(Type.sans(14, .bold)).fixedSize().frame(height: 15)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.band == nil ? WidgetFace.open : "Ready \(face.ready.text)")
    }
}
