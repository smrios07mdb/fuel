# Watch look

The look of mTOR on the Apple Watch. Sergio approved the pictures on Dec 23, 2026 at 7:33 AM Eastern. Building tasks copy this file and the pictures in `docs/watch/`. They do not invent a look. Every meal, exercise and number in the pictures is made up.

Screens 4 to 7 and the phone-away screens are the workout design in `docs/watch-design.md`, fitted to the smaller watches with no other change. Screens 1 to 3, 8 and 9 are new and follow the same rules. The phone look in `docs/look.md` stays light only.

The watch has two looks, Black and Light, with a switch on the Settings screen. Build both until Sergio picks one.

## Pictures

Every screen is in `docs/watch/` as `NAME-LOOK-SIZE.png`: look is `black` or `light`, size is `42`, `46` or `49` (mm). They are drawn at 2x. The table shows 46 mm.

| Screen | Black | Light |
| --- | --- | --- |
| 1. Food | ![1. Food, black](watch/food-black-46.png) | ![1. Food, light](watch/food-light-46.png) |
| 2. Meal logged | ![2. Meal logged, black](watch/food-logged-black-46.png) | ![2. Meal logged, light](watch/food-logged-light-46.png) |
| 3. Log weight | ![3. Log weight, black](watch/weight-black-46.png) | ![3. Log weight, light](watch/weight-light-46.png) |
| 4. Today's workout | ![4. Today's workout, black](watch/today-black-46.png) | ![4. Today's workout, light](watch/today-light-46.png) |
| 5. One exercise | ![5. One exercise, black](watch/set-black-46.png) | ![5. One exercise, light](watch/set-light-46.png) |
| 6. Rest timer | ![6. Rest timer, black](watch/rest-black-46.png) | ![6. Rest timer, light](watch/rest-light-46.png) |
| 7. Finish workout | ![7. Finish workout, black](watch/done-black-46.png) | ![7. Finish workout, light](watch/done-light-46.png) |
| 8. Look switch and waiting line | ![8. Look switch and waiting line, black](watch/look-black-46.png) | ![8. Look switch and waiting line, light](watch/look-light-46.png) |
| 9. Watch face number | ![9. Watch face number, black](watch/face-black-46.png) | ![9. Watch face number, light](watch/face-light-46.png) |
| Phone away, today | ![Phone away, today, black](watch/away-today-black-46.png) | ![Phone away, today, light](watch/away-today-light-46.png) |
| Phone away, done | ![Phone away, done, black](watch/away-done-black-46.png) | ![Phone away, done, light](watch/away-done-light-46.png) |

The Food list scrolls. `food-scrolled-black.png` and `food-scrolled-light.png` show all of it.

## Screen sizes

| Watch | Points | Corner | Side edge | Top edge |
| --- | --- | --- | --- | --- |
| 42 mm | 187 by 223 | 42 | 10 | 11 |
| 46 mm | 208 by 248 | 46 | 12 | 12 |
| 49 mm | 211 by 257 | 50 | 13 | 13 |

The 42 and 46 mm point sizes were not checked against Apple's pages. Check them in the simulator before relying on them.

## Colours

| Name | Hex | Use |
| --- | --- | --- |
| lime | #C6F432 | the next step, done, the focused box |
| violet | #5B2EFF | the rest ring, and the block that holds kcal left and protein left |
| aqua | #3DDBCB | eaten: the meters in the violet block and the watch face gauge |
| pink | #FF9BDD | body: heart rate chip, avg bpm, kcal burned, the LAST weight chip |
| sun | #FFC736 | not synced |
| ink | #14102B | text on every colour above except violet |
| ink on colour | #2B2547 | small labels on lime and pink |
| white | #FFFFFF | text on violet and on ink |
| violet tint | #E4DAFF | the empty part of a meter; the rest ring's track in Light |

Black look:

| Name | Hex | Use |
| --- | --- | --- |
| ground | #000000 | the screen |
| card | #221A47 | boxes, tiles, plain buttons, the rest ring's track |
| line | #4B4180 | 1 pt card borders, 1 pt dashed row lines |
| text | #FFFFFF | text on ground and card |
| muted | #C3BCE0 | second lines and labels |

Light look:

| Name | Hex | Use |
| --- | --- | --- |
| ground | #FBF7FF | the screen |
| card | #FFFFFF | boxes, tiles, plain buttons |
| ink | #14102B | text, 2 pt borders, 1 pt dashed row lines, the hard shadow (2 right, 2 down, no blur) on buttons, the focused box and the violet block |
| muted | #4A4563 | second lines and labels |

The focused box, the one the crown changes: Black gives it a 3 pt lime border, Light fills it lime. A small bar on its right edge shows the crown is tied to it: lime in Black, ink in Light.

The Rest over screen is full lime in both looks, with an ink button and white text. Wrist down is always black.

## Type

Bricolage Grotesque 800, letter spacing -0.02em: titles and numbers. DM Sans: text and buttons. DM Mono: labels and chips, in capitals, letter spacing 0.04em.

| Part | 42 mm | 46 mm | 49 mm |
| --- | --- | --- | --- |
| Screen title | 20 | 22 | 23 |
| Number in a set or weight box | 32 | 38 | 40 |
| Number in the violet block | 23 | 26 | 27 |
| Rest time in the ring | 26 | 30 | 31 |
| Number in a done tile | 15 | 17 | 18 |

Same at every size: button text DM Sans 700 15. Meal name DM Sans 500 13, its second line 10, its kcal Bricolage 16. Second lines 12. Workout row DM Sans 500 12. Top label, time and box labels DM Mono 10. Chips DM Mono 500 9. Tile labels DM Mono 8.

## Sizes and tap sizes

Nothing you tap is under 44 points high.

| Part | Size |
| --- | --- |
| Button | 44 high, full width, pill |
| Two buttons side by side (Rest) | 44 high, 6 apart |
| Meal row | 44 high, full width; the whole row is the tap |
| Black and Light switch | 44 high, full width, pill, two halves |
| Set and weight boxes | 58 high at 42 mm, 70 at 46, 75 at 49; corners 14 |
| Violet block | corners 14; meters 6 high |
| Done tiles | 34 high at 42 mm, 38 at 46, 40 at 49; corners 10; not tapped |
| Rest ring | 94 across at 42 mm, 112 at 46, 116 at 49; stroke 8% of its width |
| Lime tick circle (Meal logged) | 34 across; not tapped |
| Top row | 14 high: label left, heart rate chip in the middle during a workout, time right |

At 42 mm the Today list shows two exercises and "+ 4 more". At 46 and 49 mm it shows three and "+ 3 more".

## Words

Exact text. Numbers and names are examples.

| Screen | Top label | Buttons | Other text |
| --- | --- | --- | --- |
| Food | FOOD | none; tap a meal row to log it | "KCAL LEFT", "G PROTEIN LEFT", "SAVED", "RECENT"; each row: name, "24 g protein", "310" over "KCAL" |
| Meal logged | LOGGED | "Undo" | meal name, "310 kcal, 24 g protein", "330 kcal left today" |
| Log weight | WEIGHT | "Save" | "LB" (or "KG"), chip "LAST", "181.8 lb on Monday" |
| Today's workout | TODAY | "Start" | day name, "6 exercises, about 55 min", "+ 3 more" |
| One exercise | SET 2 OF 3 | "Done" with a tick before it | exercise name, "Last 180 × 8. Aim 185 × 8", "LB", "REPS" |
| Rest timer | REST | "+15 s", "Skip rest" | "OF 2:00", "Next: set 3, 185 × 8" |
| Finish workout | DONE | "Close" | "TIME", "SETS", "AVG BPM", "KCAL BURNED", "Saved to Apple Health" |
| Settings | SETTINGS | "Black", "Light" | title "Look", chip "NOT SYNCED YET", "3 entries wait for your iPhone.", "They send when it is near." With 1 entry: "1 entry waits for your iPhone." |
| Phone away, today | TODAY | "Start" | chip "NOT SYNCED YET", "2 workouts" |
| Phone away, done | DONE | "Close" | chip "NOT SYNCED", "Saved on the watch" |
| Watch face | none | none | the kcal left number over "KCAL" |

## How the new screens behave

- Food: one tap on a meal logs it and shows Meal logged. Meal logged goes back to Food by itself after a few seconds, or on a tap outside Undo. Undo takes the entry off and goes back to Food.
- Log weight: the crown changes the number by 0.1. Save is the lime button. The Action button and Double Tap do Save.
- Settings: the chosen half of the switch is white with ink text in Black, ink with white text in Light. The look changes at once. The sun chip and its two lines show only while entries wait; with none waiting, they are not drawn.
- Watch face: the number is kcal left. The gauge fills aqua as you eat. Round shape: a ring around the number. Corner shape: an arc along the corner with the number inside it. The face itself belongs to Apple, so the Black and Light pictures only show the number on a dark and on a light face.
