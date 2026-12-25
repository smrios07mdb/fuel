import FuelCore
import SwiftUI
import WidgetKit

// Each widget of `docs/widgets.md`. The words and numbers come ready from `WidgetFace`. A view fills the whole widget,
// and is laid out for the smallest iPhone first: `compact` is up to 165 high.

// MARK: Medium

/// Tor in the middle of a cell, as the ATP score, with two readings on each side.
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
                    MediumTor(face: face, compact: compact)
                        .offset(y: compact ? -4 : -7)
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
        // Tor's raised hand is level with this number, and on the smallest iPhone a thousand or more would reach it.
        let tight = compact && face.mood == .proud && face.kcalReading.text.count > 4
        return (
            // With a score there, the words are not under Tor.
            Stat(
                icon: .kcal, name: "Kcal", reading: face.kcalReading,
                under: face.kcal == nil && face.band != nil ? WidgetFace.open : nil, right: true, compact: compact,
                number: tight ? 22 : 24),
            Stat(icon: .protein, name: "Protein", reading: face.proteinReading, right: true, compact: compact)
        )
    }
}

/// Tor on its nucleus, with the sticker on its foot.
private struct MediumTor: View {
    let face: WidgetFace
    let compact: Bool

    var body: some View {
        let room: CGFloat = compact ? 100 : 112
        TorScore(face: face, width: compact ? 90 : 106)
            .frame(width: room, height: room)
            .background {
                Nucleus().padding(
                    compact
                        ? EdgeInsets(top: -4, leading: -4, bottom: -2, trailing: -5)
                        : EdgeInsets(top: -9, leading: -10, bottom: -7, trailing: -11))
            }
            .overlay(alignment: .bottom) {
                Group {
                    if let band = face.band {
                        Sticker(band: band)
                    } else {
                        Text(WidgetFace.open).font(Type.sans(14, .bold))
                    }
                }
                .fixedSize()
                .offset(y: compact ? 13 : 15)
            }
    }
}

// MARK: Large

/// The cell on top, four health cells on dotted paper under it.
struct LargeView: View {
    @Environment(\.oneColour) private var oneColour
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
        // Where the cell is lower, all three shrink alike.
        let scale: CGFloat = compact ? 84 / 88 : 1
        let (row, drawing, tor) = (88 * scale, 78 * scale, 76 * scale)
        let ground: DrawingGround = oneColour ? .tint : .violet
        return ZStack {
            Organelles()
            Membrane()
            VStack(spacing: 0) {
                HStack(spacing: 0) {
                    score("Sleep", face.asleep == .unknown ? nil : "\(face.asleep.text) \(face.asleep.unit)") {
                        MitoPart(mito: Mito(face), ground: ground).frame(width: drawing, height: drawing)
                            .frame(height: row)
                    }
                    score("ATP", face.band?.rawValue) { TorScore(face: face, width: tor).frame(height: row) }
                    score("Load", face.aim) {
                        LoadPart(drawing: LoadDrawing(face), ground: ground)
                            .frame(width: drawing, height: drawing).frame(height: row)
                    }
                }
                Spacer(minLength: 0)
                HStack(spacing: 10) {
                    Text(face.line).display(22).minimumScaleFactor(0.65).row(28)
                    Spacer(minLength: 0)
                    if let band = face.band { Sticker(band: band).fixedSize() }
                }
                .padding(EdgeInsets(top: 0, leading: 6, bottom: 0, trailing: 8))
            }
            .padding(EdgeInsets(top: compact ? 6 : 10, leading: 16, bottom: compact ? 11 : 14, trailing: 16))
        }
        .foregroundStyle(.white)
    }

    private func score(_ name: String, _ under: String?, _ drawing: () -> some View) -> some View {
        VStack(spacing: 0) {
            drawing()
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
            ZStack(alignment: .topLeading) {
                Organelles()
                Membrane(compact: compact)
                TorScore(face: face, width: compact ? 68 : 86, arms: false)
                    .background {
                        Nucleus().padding(
                            compact
                                ? EdgeInsets(top: -3, leading: -4, bottom: -2, trailing: -5)
                                : EdgeInsets(top: -6, leading: -6, bottom: -5, trailing: -7))
                    }
                    .offset(x: compact ? 14 : 15, y: compact ? 12 : 15)
                if let band = face.band {
                    Sticker(band: band, small: true).fixedSize()
                        .frame(width: 56)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(.trailing, 9)
                        .padding(.top, compact ? 30 : 36)
                }
                VStack(alignment: .leading, spacing: 0) {
                    Text(face.band == nil ? WidgetFace.open : "ATP").display(22).minimumScaleFactor(0.9).row(23)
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
        GeometryReader { box in
            // Tor at 56 and the longest line need about 170.
            let compact = box.size.width < 170
            HStack(spacing: compact ? 5 : 9) {
                TorScore(face: face, width: compact ? 46 : 56, arms: false)
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(face.lockBox.enumerated()), id: \.offset) { i, line in
                        Text(line).font(Type.sans(14, i == 0 ? .bold : .medium)).row(16)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, compact ? 6 : 8)
            .frame(width: box.size.width, height: box.size.height)
        }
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
            TorScore(face: face, width: min(box.size.width, box.size.height) * 66 / 76, arms: false)
                .frame(width: box.size.width, height: box.size.height)
        }
        .environment(\.oneColour, true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.readyWords)
    }
}

/// The heart beside Tor's circle: 60 wide in a circle of 76, by the rules for one colour.
struct LoadCircleView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let side = min(box.size.width, box.size.height) * 60 / 76
            LoadPart(drawing: LoadDrawing(face), ground: .tint).frame(width: side, height: side)
                .frame(width: box.size.width, height: box.size.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.loadCircleWords)
    }
}
