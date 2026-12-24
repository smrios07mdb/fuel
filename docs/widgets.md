# iPhone widgets, in the cell look

Sergio approved these on Dec 24, 2026 at 9:10 AM Eastern ("Build all of them"). Nothing here is built yet.

His words, the same morning, on the plain widgets in `docs/body/iphone-widgets.png`: "I want the icon to be larger with info like the whoop screenshot I sent you", then "It looks good, but where are my cells drawings and making it funky?"

This file replaces the "iPhone widgets" section of `docs/body.md` and its picture. The scores, the bands and how they are worked out still come from `docs/body.md` and the shared core. Every number in the pictures is made up.

`docs/widgets/source/gen.py` draws every picture and holds the exact sizes, colours and SVG paths. Read it before you build a piece. Tor, the score circle and the icons come from `docs/today-health/source/gen.py`.

| Picture | What it shows |
| --- | --- |
| ![On your iPhone](widgets/on-your-iphone.png) | Home screen, the large widget, lock screen |
| ![Every widget](widgets/every-widget.png) | Each widget beside the earlier plain one |
| ![How it changes](widgets/how-it-changes.png) | The medium widget in Go, Go after training, Ease off, Rest |

## What makes a widget a cell

1. Violet ground (`#5B2EFF`), a 2 px ink line at the edge, and a wobbly dotted white line 6 px inside it: the membrane. iOS cuts the widget's outer shape, so the edge itself stays plain and the wobble is the dotted line.
2. Faint cell insides behind the numbers, in darker violet only (`organelles` in the source): a mitochondrion, a few vesicles, one strand. They never sit under text.
3. Tor, once per widget. Awake when Ready is Go or Ease off, flexing once Load is inside today's aim, asleep when Ready is Rest.
4. The band as a tilted lab sticker: GO lime, EASE OFF yellow, REST coral. The score circle takes the same colour. The band comes from the shared core, never a cutoff of the widget's own.
5. Each reading has its cell biology icon from `ICONS`, on its tint, 28 to 30 px.

## The widgets

| Widget | Size | Holds |
| --- | --- | --- |
| A. Body | Medium | Ready circle in the middle on a lighter blob (the nucleus), Tor peeking over it, sticker under it. Left: Sleep, HRV. Right: Load with today's aim, always with the word aim ("1.2 aim 6–8", never "of"), Burn. List this one first. |
| B. Body and food | Medium | The same, with Sleep and Load on the left and kcal left and protein left on the right. |
| Large | Large | The cell on top: Sleep, Ready and Load circles (Load with the lime aim bracket), one short line from Tor, the sticker. Under it, on dotted paper, four health cells: HRV, resting heart rate, breathing, burn, each with an up, down or same chip against usual. |
| Ready | Small | Ready circle, Tor, sticker, "Ready", and Load with its aim. |
| Food left | Small | Dotted paper ground. Kcal left over the striped mitochondrion bar, protein left over the bead chain. |
| Lock screen | Line, box, circle | iOS draws these in one colour. Line: "Ready 72, Go · Load 1.2". Box: Tor as a line drawing, Ready and band, Load and aim. Circle: the Ready ring and number. |

A tap opens Today. Food left opens Foods.

## Rules

- Widgets are still pictures. Tor and the sticker change when the numbers change; nothing moves by itself. Do not promise or fake animation.
- Sizes: numbers 22 px or more, labels and units 14, nothing under 14. This is the one place a label may be 14: `docs/today-health.md` rule 1 holds everywhere else.
- No score yet, or an old one: the circle is dim with no band colour, no sticker, Tor asleep, and the words "Open mTOR".
- The violet cell is the same in light and dark. The two paper widgets (Food left, the lower half of Large) turn to an ink ground with white text in dark.
- iOS can also show Home Screen widgets tinted or clear, in one colour. Check each widget there: readings and the circle must stay readable, and the organelles may be dropped. This was not drawn.
- The line widget above the clock is plain text; iOS styles it.
