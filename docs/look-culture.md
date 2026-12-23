# The look: Riptide Culture

Sergio approved this on Dec 23, 2026: Riptide, drawn with shapes from a biology lab. It is a nod to mTOR, the switch in a cell that turns on muscle growth. It is not built yet. `docs/look.md` stays the rule until the task that builds this look changes it.

Everything in `docs/look.md` still holds (colours, text pairs, fonts, borders, hard shadows, tap size) except for the pieces in the table below and the changes listed at the end. Where a piece in that table differs from `docs/look.md`, the piece wins. If a picture differs in any other way that the list does not name, follow `docs/look.md`. For example, the meal sheet stays a sheet.

Pictures are in `docs/look-culture/`. All exercises, meals and numbers in them are made up.

| Picture | Shows |
| --- | --- |
| `look-sheet.png` | every piece on one sheet |
| `today-switch-off.png`, `today-switch-on.png` | Today before and after the last meal of the day |
| `log-a-meal.png` | the meal sheet |
| `workout-rest.png` | a workout with the rest bar |
| `progress.png` | the week and two charts |
| `watch-today.png` | the watch, black look, 211 by 257 points |
| `logo-ideas.png` | four icon ideas; Sergio chose A, the cell |

`docs/look-culture/source/gen.py` draws every screen and holds the exact shapes, sizes and SVG paths. Read it before you build a piece. `logo.py` draws the icons.

## The idea

The app is a cell. Three signals turn on the mTOR switch:

| Signal | Is in when |
| --- | --- |
| Lift | today's workout is done. On a rest day it counts as in. |
| Protein | protein eaten reaches the day's target |
| Energy | kcal eaten reaches 85% of the day's target |

The 85% line and the rest day rule are the designer's guesses. Ask Sergio before you ship them.

Under the signals, one sentence says how many are in and what to do next, for example "1 of 3 signals in. Add the chicken rice bowl to send the other two." With all three in: "3 of 3 signals in. The switch is on. Tor is building."

On the meal sheet, Tor's line says what is left to bring in the signals: kcal up to the 85% line, and protein up to the target. It is not the kcal left for the day. In the pictures that is 525 kcal, as on Today, while 960 kcal is left for the day. A signal that is already in is left out of the line. What Tor says when both food signals are in is not decided: ask Sergio before you build it.

## The pieces

| Piece | What it is | Where |
| --- | --- | --- |
| Cell | The violet hero block becomes a wobbly shape. Its edge is a 10px ink line with a row of small violet tint dots on it, and the card shadow. | Today |
| Protein chain | 19 beads on a line, one bead per 10 g of the protein target, rounded down. Lime when eaten, violet when not. Beads sit 3px up and down in turn. | inside the cell |
| Energy bar | The kcal meter, 22px tall, filled aqua with thin slanted ink lines. | inside the cell |
| mTOR switch | A pill switch, 84 by 36. Off: violet tint, knob left, "OFF". On: lime, knob right, "ON". It shows a state. It is not a button. | inside the cell, on a white rounded shape |
| Signal lamps | Three rows. In: a lime dot with a solid ink border. Not in: a white dot with a dashed border, and how much is left. | beside the switch |
| Tor | The mascot, a round cell with a face. Dozing and violet tint while the switch is off. Lime, awake, arms up when it is on. | above the switch, the meal sheet, the watch |
| Muscle fibre | Sets as blocks in a row: lime with thin ink stripes when done, dashed when not. | Today's workout card, top of a workout |
| Meal molecule | Three joined circles: protein top left, carbs right, fat below. A bigger circle means more grams. No letters inside: its place says which circle is which, and the grams are in text beside it. | every meal and food row |
| Petri dish | A double ring. Holds one number that stands alone, or fills from the bottom as a day's food nears its target. | weight on Today, the seven days on Progress |
| Lab sticker | A small label, DM Mono 12, 2px ink border, 4px corners, tilted 2 or 3 degrees. Names a card ("FIG. 1") or points at the next best step ("FLIPS THE SWITCH"). At most one per card. | card corners, the meal sheet |
| Rest dots | Seven dots that fill aqua as the rest runs, with "Recharging." before the next set. | the rest bar |
| Graph paper | A faint dot grid on the page ground, and a faint grid behind charts. | every screen |
| Tab icons | Today a cell, Foods a flask, Train two atoms joined like a dumbbell, Progress a DNA twist. Settings is unchanged. | tab bar |
| Plus button | Lime, with a ring of ink dots inside its edge. | tab bar |

"FLIPS THE SWITCH" goes on the one food in the list that would bring in every missing signal. If none would, no sticker.

## The logo

The wordmark is "mTOR" in Bricolage Grotesque 800. The O is a lime cell with a ring of light dots on its ink edge and a violet nucleus, up and right of centre.

The app icon is that cell alone on violet: `docs/look-culture/logo/mtor-app-icon-1024.png` (square, the phone rounds it) and the two SVG files beside it.

## The watch

`docs/watch-look.md` is the approved watch look, and it still holds: its screens, colours, sizes, words and buttons.

`watch-today.png` is a drawing in the new look, black only: the ring around "kcal left" is the cell edge, aqua for eaten on violet, with black dots on it. Tor and "1 of 3 signals in" sit under it. The light look and the other watch screens are not drawn.

Sergio has not decided how this drawing fits `docs/watch-look.md`. Ask him before you build any watch part, and follow `docs/watch-look.md` until he answers:

1. Which screen is it? Its numbers belong to screen 1, Food. Its name, Today, is that of screen 4, which lists the workout and has Start. The drawing has no list and no button. It could also be a new screen.
2. Which wins where they differ? The drawing has a violet ring (violet there is the rest ring and the block for kcal and protein left), "kcal left" at 38 (27 in that block), lime "40 g protein" (lime there is the next step, done and the focused box), lilac text (#D9D2F2, not one of its colours) and a dark disc inside the ring (#14102B, its colour for text).
3. How do the pieces go on the other screens and on the light look?

## What changes in docs/look.md when this is built

1. Meal molecules colour protein lime, carbs aqua and fat sun. Today the rule says never to tell them apart by colour. The fixed places (protein top left, carbs right, fat below) also tell the circles apart, so colour is never the only sign. The grams are in text beside each molecule.
2. Lime also means a signal that is in, and aqua also fills the rest dots.
3. The pictures use a few sizes off the six-size scale (44, 32, 26, 22). Build them at the nearest size on the scale: 40, 28, 28, 20.
4. Tor and the switch change state with no animation, like everything else, unless Sergio asks for one.
5. Charts get a faint grid in violet tint behind the line. `docs/look.md` says charts have no gridlines.
6. Lab stickers take colours off their meaning: sun on "FIG." (sun means look again) and aqua on "7 DISHES" (aqua means eaten).
7. Violet is used outside the hero block: the nucleus in the wordmark and the ground of the app icon.
8. Lime is also the cell in the wordmark and app icon, and the protein chain's beads for protein eaten (`docs/look.md` uses aqua for eaten).
9. Violet tint is also dozing Tor, the switch when off and the row of dots on the cell edge. Aqua tint is the ground of Tor's line on the meal sheet. Pink is Tor's cheeks. The page colour makes the light dots on the wordmark cell. Lime is the points on the growth curve chart.
10. Two colours are new: #D5C8F5 for the graph paper dots, and #E9FBA6, a pale lime ring round a lamp that is in (`docs/look.md` has no lime tint).
11. The cell has a 10px ink edge and a shadow 6 right and 7 down. The switch panel, Tor's box on the meal sheet and the workout target box have uneven corners. Stickers have 4px corners. The switch and the petri dish have the button shadow, though they are not buttons.
12. In the hero block, the protein chain takes the place of the protein meter. On Progress, petri dishes take the place of the week's bars.
