# iPhone widgets, in the cell look

Sergio approved these on Dec 24, 2026 at 9:10 AM Eastern ("Build all of them"). They are built in `apple/PhoneWidget`. What they say comes from `WidgetFace.swift` in FuelCore, and `docs/widgets/built` shows them as drawn by that code.

His words, the same morning, on the plain widgets in `docs/body/iphone-widgets.png`: "I want the icon to be larger with info like the whoop screenshot I sent you", then "It looks good, but where are my cells drawings and making it funky?"

This file replaces the "iPhone widgets" section of `docs/body.md` and its picture. The scores, the bands and how they are worked out still come from `docs/body.md` and the shared core. Every number in the pictures is made up.

`docs/widgets/source/gen.py` draws every picture and holds the exact sizes, colours and SVG paths. Read it before you build a piece. Tor, the score circle and the icons come from `docs/today-health/source/gen.py`.

| Picture | What it shows |
| --- | --- |
| ![On your iPhone](widgets/on-your-iphone.png) | Home screen, the large widget, lock screen |
| ![Every widget](widgets/every-widget.png) | Each widget beside the earlier plain one |
| ![How it changes](widgets/how-it-changes.png) | The medium widget in Go, Go after training, Ease off, Rest. The small widget and the lock box in Ease off and Rest |

`bash docs/widgets/source/render.sh` draws `docs/widgets/built` on a Mac from the widgets' own code: every state, the smallest and a larger size, dark, and one colour. Run it after a change to a widget.

## What makes a widget a cell

1. Violet ground (`#5B2EFF`), a 2 px ink line at the edge, and a wobbly dotted white line 6 px inside it: the membrane. iOS cuts the widget's outer shape, so the edge itself stays plain and the wobble is the dotted line.
2. Faint cell insides behind the numbers, in darker violet only (`organelles` in the source): a mitochondrion, a few vesicles, one strand. They never sit under text.
3. Tor, once per widget. Rest wins: on Rest, Tor is asleep whatever the Load. On Go or Ease off, Tor is awake, and flexes once Load is inside today's aim.
4. The band as a tilted lab sticker: GO lime, EASE OFF yellow, REST coral. The score circle takes the same colour. The band comes from the shared core, never a cutoff of the widget's own.
5. Each reading has its cell biology icon from `ICONS`, on its tint, 28 to 30 px.

## The widgets

| Widget | Size | Holds |
| --- | --- | --- |
| A. Body | Medium | Ready circle in the middle on a lighter blob (the nucleus), Tor peeking over it, sticker under it. Left: Sleep, HRV. Right: Load with today's aim on its own line under it, Burn. List this one first. |
| B. Body and food | Medium | The same, with Sleep and Load on the left and kcal left and protein left on the right. |
| Large | Large | The cell on top: Sleep, Ready and Load circles (Load on 0 to 21 with the lime aim bracket, and the aim under its name), one short line from Tor, the sticker. Under it, on dotted paper, four health cells: HRV, resting heart rate, breathing, burn, each with an up, down or same chip against usual. |
| Ready | Small | Ready circle top left. Beside it, Tor with the sticker under, neither on the circle; EASE OFF takes two lines. Below, "Ready", Load, and the aim on its own line. |
| Food left | Small | Dotted paper ground. Kcal left over the striped mitochondrion bar, protein left over the bead chain. |
| Lock screen | Line, box, circle | iOS draws these in one colour. Line: "Ready 72, Go · Load 4.2". Box: Tor as a line drawing beside four 14 px lines: "Ready 48", "Ease off", "Load 4.2", "aim 10.5–12.5". Circle: the Ready ring and number. |

A tap opens Today. Food left opens Foods.

## Rules

- Load runs from 0 to 21 (Sergio chose this on Dec 24, 2026). The rule is in `docs/body.md`.
- The Load aim has its own line, never beside the number: "aim 11.5–14.5". Keep the word aim, join the ends with a short dash, and never write "of". A Rest aim starts at 0 and reads "aim 0–10.5" in every widget, not "under 10.5".
- Draw each size to fit the smallest iPhone that runs iOS 18, then let larger phones add space. There the small widget is 148 × 148 pt, the medium 321 × 148 and the lock box 153 × 68. The small medium uses 9 × 12 pt padding, 28 px icons and a narrower middle column (`.M.c` in the source). The large widget was drawn only at 364 × 382, not at its smallest, 321 × 324.
- Widgets are still pictures. Tor and the sticker change when the numbers change; nothing moves by itself. Do not promise or fake animation.
- Sizes: readings 22 px or more; labels, units and the aim 14; nothing under 14. The lock box is all 14. This is the one place a label may be 14: `docs/today-health.md` rule 1 holds everywhere else.
- No score yet, or an old one: the circle is dim with no band colour, no sticker, Tor asleep, and the words "Open mTOR".
- Food on a new day, before the app has saved anything for it: show the day's full target as left, as the watch does, never yesterday's amount. Use the rest day target unless the day is already a training day. With no saved targets, show "Open mTOR".
- Over the kcal target: the amount over, with "over" in place of "left" ("120 over", "120 kcal over"), never a minus sign. The Food left bar is full, in coral.
- Protein target met: "Met" in place of the grams on the medium widget, "Protein met" on Food left, with every bead filled.
- The violet cell is the same in light and dark. The two paper widgets (Food left, the lower half of Large) turn to ink paper in dark, with white text and these colours. `every-widget.png` draws both.

| Part, in dark | Colour |
| --- | --- |
| Ground, and its dots | `#14102B`, dots `#2B2547` |
| Widget edge | `#4B4180` |
| Health cells | fill `#221A47`, border `#4B4180` |
| Lime chips | unchanged, ink text |
| "Same" chip and the burn chip | fill `#14102B`, border `#4B4180`, white text and arrow |
| Mitochondrion bar | empty part `#221A47`, border `#4B4180`; the aqua stripes stay |
| Bead chain | line `#8C84B8`; filled beads stay lime; empty beads fill `#221A47` with a dashed `#8C84B8` edge |
| Icon tiles | unchanged |
- iOS can also show Home Screen widgets tinted or clear, in one colour. Check each widget there: readings and the circle must stay readable, and the organelles may be dropped. This was not drawn.
- The line widget above the clock is plain text; iOS styles it.
