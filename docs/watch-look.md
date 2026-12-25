# Watch look

The set screen's buttons, the rest screen, the exercise list, More, changing a set, ending a workout, Today's list and Swap now follow `docs/watch-flows.md`. Where the two differ on those screens, that file wins.

The look of mTOR on the Apple Watch. Sergio approved the five new screens on Dec 23, 2026 at 7:33 AM Eastern: food, meal logged with Undo, log weight, the Look switch with the waiting line, and the watch face. He approved the workout screens earlier (pull request 18). Building tasks copy this file and the pictures in `docs/watch/`. They do not invent a look. Every meal, exercise and number in the pictures is made up.

Screens 4 to 7, the phone-away screens and the other workout screens are the design in `docs/watch-design.md`, unchanged: their pictures are the same files as in `docs/watch-design/`. Screens 1 to 3, 8 and 9 are new and follow the same rules. This file calls the app mTOR. The phone look in `docs/look.md` stays light only.

The watch has two looks, Black and Light, with a switch on the Settings screen. Build both until Sergio picks one.

## Pictures

Every screen is in `docs/watch/` as `NAME-LOOK.png`, where look is `black` or `light`. They are drawn at 2x.

| Screen | Black | Light |
| --- | --- | --- |
| 1. Food | ![1. Food, black](watch/food-black.png) | ![1. Food, light](watch/food-light.png) |
| 2. Meal logged | ![2. Meal logged, black](watch/food-logged-black.png) | ![2. Meal logged, light](watch/food-logged-light.png) |
| 3. Log weight | ![3. Log weight, black](watch/weight-black.png) | ![3. Log weight, light](watch/weight-light.png) |
| 4. Today's workout | ![4. Today's workout, black](watch/today-black.png) | ![4. Today's workout, light](watch/today-light.png) |
| 5. One exercise | ![5. One exercise, black](watch/set-black.png) | ![5. One exercise, light](watch/set-light.png) |
| 6. Rest timer | ![6. Rest timer, black](watch/rest-black.png) | ![6. Rest timer, light](watch/rest-light.png) |
| 7. Finish workout | ![7. Finish workout, black](watch/done-black.png) | ![7. Finish workout, light](watch/done-light.png) |
| 8. Look switch and waiting line | ![8. Look switch and waiting line, black](watch/look-black.png) | ![8. Look switch and waiting line, light](watch/look-light.png) |
| 9. Watch face number | ![9. Watch face number, black](watch/face-black.png) | ![9. Watch face number, light](watch/face-light.png) |
| Phone away, today | ![Phone away, today, black](watch/away-today-black.png) | ![Phone away, today, light](watch/away-today-light.png) |
| Phone away, done | ![Phone away, done, black](watch/away-done-black.png) | ![Phone away, done, light](watch/away-done-light.png) |
| Rest over | ![Rest over, black](watch/go-black.png) | ![Rest over, light](watch/go-light.png) |
| Exercise list, scroll up | ![Exercise list, scroll up, black](watch/list-black.png) | ![Exercise list, scroll up, light](watch/list-light.png) |
| More, swipe left | ![More, swipe left, black](watch/more-black.png) | ![More, swipe left, light](watch/more-light.png) |
| Superset | ![Superset, black](watch/superset-black.png) | ![Superset, light](watch/superset-light.png) |
| Warm-up | ![Warm-up, black](watch/warmup-black.png) | ![Warm-up, light](watch/warmup-light.png) |
| No program yet | ![No program yet, black](watch/no-program-black.png) | ![No program yet, light](watch/no-program-light.png) |
| Wrist down | ![Wrist down, black](watch/wrist-down-black.png) | ![Wrist down, light](watch/wrist-down-light.png) |

Wrist down is black in both looks, so its two files are the same.

The Food list scrolls. `food-scrolled-black.png` and `food-scrolled-light.png` show all of it, at the same width.

## Screen size

One size only: Sergio's Apple Watch Ultra 4 (49 mm). mTOR is for his watch alone, so do not build or test layouts for other sizes. This replaces the line about other watches in `docs/watch-design.md`.

The screen is 211 by 257 points, which is 422 by 514 pixels at 2x. Apple's [Ultra 4 tech specs](https://support.apple.com/en-us/148758) give the pixels, and the Ultra 4 simulator in Xcode gives the same at 2x.

The pictures round the screen corners at about 50. The simulator reports 57. No text falls outside 57. On the two Light "Done" screens, the edge of the button shadow does.

Side edge 13, top edge 13.

The bottom edge runs from the foot of the screen to the lowest button. The Light button shadow is not counted; it reaches 2 closer.

| Screens with a button | Black | Light |
| --- | --- | --- |
| Meal logged, Log weight | 10 | 12 |
| Workout screens, apart from the two below | 13 | 13 |
| Done | 11 | 11 |
| Phone away, done | 9 | 7 |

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
| dim | #8C84B8 | all text on the wrist-down screen; in Black, the dashed outline of anything still to do |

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

The focused box, the one the crown changes: Black gives it a lime border, Light fills it lime. A small bar on its right edge shows the crown is tied to it: lime in Black, ink in Light.

Border widths: build each screen as its picture shows it. The focused border is 2 pt on the set screens and 3 pt on Log weight. `docs/watch-design.md` writes the set screen's as 4 pt, which is its width in picture pixels. In Light, the workout pictures draw tile and box borders 1 pt and the new pictures 2 pt.

Set bars, one per set, and the circles in the exercise list show where you are:

| State | Black | Light | Set bar | List circle |
| --- | --- | --- | --- | --- |
| done | lime | lime with an ink edge | filled | filled, with a tick |
| current | white | ink | filled | ring with a dot |
| to do | dim | ink | dashed outline, empty | dashed outline, empty |

The Rest over screen is full lime in both looks, with an ink button and white text. Wrist down is always black.

## Type

Bricolage Grotesque 800, letter spacing -0.02em: titles and numbers. DM Sans: text and buttons. DM Mono: labels and chips, in capitals, letter spacing 0.04em.

The workout sizes marked "about" are measured from the approved pictures.

The set screen, the note screen and the Body screen follow the reading rules in `docs/today-health.md`: their words are 14 or more, and the top label and heart rate are DM Sans 700 14, the label in normal case. The time at top right keeps its size, as on every screen. The other screens are as below.

| Part | Size |
| --- | --- |
| Screen title | 23 on the new screens; 24 on Today; about 20 on the other workout screens |
| Number in a set or weight box | 40 |
| Number in the violet block | 27 |
| "Go" | about 54 |
| Wrist-down time | about 58 |
| Rest time in the ring | about 37 |
| Number in a done tile | about 20 |

Button text DM Sans 700 15. Meal name DM Sans 500 13, its second line 10, its kcal Bricolage 16. Second lines 12. Workout row DM Sans 500 12. Top label, time and box labels DM Mono 10. Chips DM Mono 500 9. Tile labels DM Mono about 9.

## Sizes and tap sizes

Nothing you tap is under 44 points high, with one exception: the exercise list rows are 35 apart in the approved picture.

| Part | Size |
| --- | --- |
| Button | 44 high, full width, pill |
| Two buttons side by side (Rest) | 44 high, 6 apart |
| Meal row | 44 high, full width; the whole row is the tap |
| Black and Light switch | 44 high, full width, pill, two halves |
| Workout vibration switch | the same pill in three parts; a long tap is a bar of 15 by 6, a short one a dot of 6 |
| Set and weight boxes | 75 high; corners 14 |
| Violet block | corners 14; meters 6 high |
| Done tiles | 52 high; corners 14; not tapped |
| Set bars (set, superset, warm-up) | 5 high, 4 apart, pill ends; about 164 across in all, split evenly; not tapped |
| Rest ring | about 115 across; stroke about 11 |
| Start set, Try again, End workout | 44 high, full width, pill |
| Exercise list rows | 35 apart; the current row's highlight is 33 high. That is the smallest: a name on two lines makes its row higher |
| More tiles | about 61 high, two by two, 6 apart |
| Lime tick circle (Meal logged) | 34 across; not tapped |
| Top row | 14 high: label left, heart rate chip in the middle during a workout, time right |

The Today list shows three exercises and "+ 3 more". With the sync chip it shows two and no "more" line.

A long name takes a second line rather than smaller text, on every workout screen. Today then shows fewer exercises, as many as fit above the button, and counts the rest in "+ N more". A label in the top row that is a name and does not fit is shown whole right under it: as the first line of what scrolls, or above the tiles on More, on two lines at most.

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
| Rest over | REST OVER | "Start set" | "Go", "Set 3 of 3", "Incline press, 185 lb × 8" |
| Exercise list | workout name, "PUSH A" | none; tap a row to jump to it | each row: exercise name, "3/3" |
| More | exercise name, "CABLE FLY" | "Skip set", "Swap", "Add set", "Pause", "End workout" | under the first four: "Undo after", "4 choices", "One more", "Stops clock" |
| Note, from a tap on the note under the name | NOTE | "Back to set" | exercise name, the whole note, "Change it on the iPhone." |
| Superset | SUPERSET A 1/2 | "Done, next" with a tick before it | exercise name, "Then Lateral raise, no rest", "LB", "REPS" |
| Warm-up | WARM-UP 1/2 | "Done" with a tick before it | exercise name, "Working sets start at 185", "LB", "REPS" |
| No program yet | mTOR | "Try again" | "No program yet", "Open mTOR on your iPhone once, near the watch. After that the watch works alone." |
| Wrist down | REST | none | "1:24", "Next: 185 × 8" |
| Settings | SETTINGS | "Black", "Light" | title "Look", title "Workout vibration" with the chosen pattern's name under its switch ("One long, three short", "Long, short, long" or "Four even taps"), chip "NOT SYNCED YET", "3 entries wait for your iPhone.", "They send when it is near." With 1 entry: "1 entry waits for your iPhone." Then title "Load look" with "Change daily", "The muscle", "The pulse", "The bundle". "Change daily" becomes "Change every day" when the choice is shared with the iPhone (`docs/today-health.md`, "Load has three looks") |
| Phone away, today | TODAY | "Start" | chip "NOT SYNCED YET", "2 workouts" |
| Phone away, done | DONE | "Close" | chip "NOT SYNCED", "Saved on the watch" |
| Watch face | none | none | the kcal left number over "KCAL" |

## How the new screens behave

- Food: one tap on a meal logs it and shows Meal logged. Meal logged goes back to Food by itself after a few seconds, or on a tap outside Undo. Undo takes the entry off and goes back to Food.
- Log weight: the crown changes the number by 0.1. Save is the lime button. Double Tap does Save. The Action button does not: watchOS hands it to an app only to start a workout or a dive, and during one.
- Settings: the chosen half of the switch is white with ink text in Black, ink with white text in Light. The look changes at once. The sun chip and its two lines show only while entries wait; with none waiting, they are not drawn.
- The live ATP, on Settings, under the vibration switch: title "ATP now 50", then a row each for Activity, Vitals and Sleep with its mark and number ("Raising +0.4", "Neutral -0.2", "Lowering -0.4", or "No readings"), then "−1 to +1, and 0 is your usual. mTOR’s own estimate." It shows only while there is a live number (`docs/body.md`, "ATP through the day"). The pictures do not have it.
- Workout vibration, on Settings: how the end of a rest feels while a workout session runs. A tap on a pattern plays it at once and keeps it on the watch; a tap on the chosen one plays it again. The first choice is one long and three short. No pattern may feel like two quick taps, which are the Daedalus app's. Without a session the system's notification taps, and its vibration cannot be changed. The pictures of Settings are from before this switch.
- Watch face: the number is kcal left. The gauge fills aqua as you eat. Round shape: a ring around the number. Corner shape: an arc along the corner with the number inside it. The unfilled part of the gauge is #2A2A2E on a dark face and violet tint on a light face. The plain circles stand for other apps' items. The face itself belongs to Apple, so the Black and Light pictures only show the number on a dark and on a light face.

Not drawn yet: the second ask after "End workout", the Swap choices and the Undo after "Skip set".
