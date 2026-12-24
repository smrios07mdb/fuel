import FuelCore
import SwiftUI
import WatchKit

/// What is left today, then the saved meals and recent foods of the pack. One tap on a row logs it.
struct FoodScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let logged: (Logged) -> Void
    @State private var failed = false

    var body: some View {
        // Drawn again each minute, so that the numbers start again after midnight with nothing from the phone.
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                list(watch, pack)
            } else {
                NoPack(model: model)
            }
        }
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    private func list(_ watch: WatchStore, _ pack: Pack) -> some View {
        VStack(spacing: 0) {
            TopRow(label: "FOOD").padding(.bottom, 6)
            ScrollView {
                VStack(spacing: 0) {
                    if watch.needsUpdate {
                        Text("Update mTOR on your watch")
                            .font(Type.sans(12)).foregroundStyle(look.text).padding(.bottom, 6)
                    }
                    // Plain values, not the store: it is the same object after a tap, so a view given it would
                    // not be drawn again.
                    let day = Day.name(.now)
                    if let left = watch.left(on: day), let target = watch.targets(on: day) {
                        LeftBlock(left: left, target: target)
                    }
                    section("SAVED", pack.saved, saved: true)
                    section("RECENT", pack.recent, saved: false)
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.dots + 12)
            }
            .fadedFoot(12, clear: Screen.dots)
        }
    }

    @ViewBuilder
    private func section(_ title: String, _ meals: [Pack.Meal], saved: Bool) -> some View {
        if !meals.isEmpty {
            Text(title).label()
                .foregroundStyle(look.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
                .frame(height: 20, alignment: .bottom)
                .padding(.leading, 8)
                .padding(.bottom, 1)
            ForEach(Array(meals.enumerated()), id: \.offset) { index, meal in
                MealRow(meal: meal) { log(meal, saved: saved) }
                    .overlay(alignment: .top) {
                        if index > 0 { DashedLine().allowsHitTesting(false) }
                    }
            }
        }
    }

    private func log(_ meal: Pack.Meal, saved: Bool) {
        let entry = Entry.meal(meal, saved: saved)
        guard model.log(entry) else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        logged(Logged(id: entry.id, name: meal.name, total: meal.total))
    }
}

/// The violet block: kcal and protein left, or over, and how much of each target is eaten.
private struct LeftBlock: View {
    @Environment(\.look) private var look
    let left, target: Pack.Macros

    var body: some View {
        HStack(spacing: 10) {
            column(left.kcal, of: target.kcal, "KCAL")
            column(left.p, of: target.p, "G PROTEIN")
        }
        .padding(.horizontal, 9)
        .padding(.top, 6)
        .padding(.bottom, 8)
        .background(Color.violet, in: RoundedRectangle(cornerRadius: 14))
        .overlay {
            if look == .light {
                RoundedRectangle(cornerRadius: 14).strokeBorder(Color.ink, lineWidth: 2)
            }
        }
        .background(RoundedRectangle(cornerRadius: 14).fill(look.shadow).offset(x: 2, y: 2))
    }

    private func column(_ left: Double, of target: Double, _ unit: String) -> some View {
        let remaining = Remaining(left)
        return VStack(alignment: .leading, spacing: 0) {
            Text(remaining.amount.formatted()).display(27).lineLimit(1).frame(height: 29)
            Text("\(unit) \(remaining.word.uppercased())").label().lineLimit(1).frame(height: 13)
            Meter(part: Remaining.eaten(left: left, target: target))
                .padding(.top, 4)
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

private struct Meter: View {
    let part: Double

    var body: some View {
        GeometryReader { space in
            ZStack(alignment: .leading) {
                Color.violetTint
                Color.aqua.frame(width: space.size.width * part)
            }
            .clipShape(Capsule())
            .overlay(Capsule().strokeBorder(Color.ink, lineWidth: 1))
        }
        .frame(height: 6)
    }
}

/// The whole row is the tap.
private struct MealRow: View {
    @Environment(\.look) private var look
    let meal: Pack.Meal
    let tap: () -> Void

    var body: some View {
        let total = meal.total
        Button(action: tap) {
            HStack(spacing: 6) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(meal.name).font(Type.sans(13, .medium)).foregroundStyle(look.text)
                        .lineLimit(1).frame(height: 15)
                    Text("\(Int(total.p.rounded())) g protein").font(Type.sans(10)).foregroundStyle(look.muted)
                        .frame(height: 12)
                }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 0) {
                    Text(Int(total.kcal.rounded()).formatted()).display(16).foregroundStyle(look.text)
                        .frame(height: 17)
                    Text("KCAL").label(8).foregroundStyle(look.muted).frame(height: 10)
                }
                .fixedSize()
            }
            .padding(.horizontal, 4)
            .frame(height: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// A watch that never received a pack, or whose data could not be read.
struct NoPack: View {
    let model: WatchModel

    var body: some View {
        if model.watch == nil {
            MessageScreen(title: "Not read", text: "The data on your watch could not be read. It is kept.")
        } else if model.watch?.needsUpdate == true {
            MessageScreen(title: "Update mTOR", text: "Update mTOR on your watch", retry: model.retry)
        } else {
            MessageScreen(
                title: "No program yet",
                text: "Open mTOR on your iPhone once, near the watch. After that the watch works alone.",
                retry: model.retry)
        }
    }
}
