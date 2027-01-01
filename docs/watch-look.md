# Watch look

The set screen's buttons, the rest screen, the exercise list, More, changing a set, ending a workout, Train's list and Swap now follow `docs/watch-flows.md`. Where the two differ on those screens, that file wins.

The look of mTOR on the Apple Watch. Sergio approved the five new screens on Dec 23, 2026 at 7:33 AM Eastern: food, meal logged with Undo, log weight, the Look switch with the waiting line, and the watch face. He approved the workout screens earlier (pull request 18). Building tasks copy this file and the pictures in `docs/watch/`. They do not invent a look. Every meal, exercise and number in the pictures is made up.

Screens 4 to 7, the phone-away screens and the other workout screens are the design in `docs/watch-design.md`, unchanged: their pictures are the same files as in `docs/watch-design/`. Screens 1 to 3, 8 and 9 are new and follow the same rules. This file calls the app mTOR. The phone look in `docs/look.md` stays light only.

On Dec 30, 2026 Sergio approved three changes (`docs/design/dec30-one-app`, fixes 5 and 8): the workout page is named Train as on the iPhone, a watch with nothing from the iPhone says "No data yet", and the weight dish is pink. Pictures older than that show the earlier names and a lime dish.

The watch has two looks, Black and Light, with a switch on the Settings screen. Build both until Sergio picks one.

## The biology look

The watch app has the biology look of `docs/look-culture-screens.md`, with the changes of `docs/today-health.md`. Where this part differs from the rest of this file, or from `docs/watch-flows.md` on a font, a row line or the rest ring, this part is what the app does. The words table and the buttons below still hold.

The pictures here were drawn from the app's own views on a Mac, at 211 × 257, with made-up data. They are not from a simulator or a watch. The time at the top right is drawn in place of the system's.

| Screen | Black | Light |
| --- | --- | --- |
| Food | ![Food, black](look-culture/built/watch/food-black.png) | ![Food, light](look-culture/built/watch/food-light.png) |
| Food, scrolled | ![Food scrolled, black](look-culture/built/watch/food-scrolled-black.png) | ![Food scrolled, light](look-culture/built/watch/food-scrolled-light.png) |
| Meal logged | ![Meal logged, black](look-culture/built/watch/food-logged-black.png) | ![Meal logged, light](look-culture/built/watch/food-logged-light.png) |
| Log weight | ![Log weight, black](look-culture/built/watch/weight-black.png) | ![Log weight, light](look-culture/built/watch/weight-light.png) |
| Train | ![Train, black](look-culture/built/watch/today-black.png) | ![Train, light](look-culture/built/watch/today-light.png) |
| A workout of 24 sets | ![Train, 24 sets, black](look-culture/built/watch/many-sets-black.png) | ![Train, 24 sets, light](look-culture/built/watch/many-sets-light.png) |
| A workout of 24 sets, saved | ![Done, 24 sets, black](look-culture/built/watch/many-sets-done-black.png) | ![Done, 24 sets, light](look-culture/built/watch/many-sets-done-light.png) |
| One exercise | ![Set, black](look-culture/built/watch/set-black.png) | ![Set, light](look-culture/built/watch/set-light.png) |
| One exercise, with a note | ![Set with a note, black](look-culture/built/watch/set-note-black.png) | ![Set with a note, light](look-culture/built/watch/set-note-light.png) |
| Warm-up | ![Warm-up, black](look-culture/built/watch/set-warmup-black.png) | ![Warm-up, light](look-culture/built/watch/set-warmup-light.png) |
| Rest after a set | ![Rest with Change, black](look-culture/built/watch/rest-change-black.png) | ![Rest with Change, light](look-culture/built/watch/rest-change-light.png) |
| Rest, long next exercise | ![Rest, long name, black](look-culture/built/watch/rest-long-black.png) | ![Rest, long name, light](look-culture/built/watch/rest-long-light.png) |
| Rest, longer still | ![Rest, longer name, black](look-culture/built/watch/rest-longer-black.png) | ![Rest, longer name, light](look-culture/built/watch/rest-longer-light.png) |
| Rest with no set to change | ![Rest, black](look-culture/built/watch/rest-black.png) | ![Rest, light](look-culture/built/watch/rest-light.png) |
| Rest over (lime in both looks) | ![Rest over](look-culture/built/watch/go.png) | the same |
| Wrist down (black in both looks) | ![Wrist down](look-culture/built/watch/wrist-down.png) | the same |
| Finish workout | ![Done, black](look-culture/built/watch/done-black.png) | ![Done, light](look-culture/built/watch/done-light.png) |
| No data yet | ![No data yet, black](look-culture/built/watch/no-program-black.png) | ![No data yet, light](look-culture/built/watch/no-program-light.png) |
| End workout? | ![End workout, black](look-culture/built/watch/end-black.png) | ![End workout, light](look-culture/built/watch/end-light.png) |
| Don't save | ![Don't save, black](look-culture/built/watch/dont-save-black.png) | ![Don't save, light](look-culture/built/watch/dont-save-light.png) |
| Workout screen | ![Workout, black](look-culture/built/watch/workout-black.png) | ![Workout, light](look-culture/built/watch/workout-light.png) |
| Workout screen, one opened | ![Opened, black](look-culture/built/watch/workout-open-black.png) | ![Opened, light](look-culture/built/watch/workout-open-light.png) |
| Other day | ![Other day, black](look-culture/built/watch/other-day-black.png) | ![Other day, light](look-culture/built/watch/other-day-light.png) |
| Swap | ![Swap, black](look-culture/built/watch/swap-black.png) | ![Swap, light](look-culture/built/watch/swap-light.png) |
| Notes | ![Notes, black](look-culture/built/watch/notes-black.png) | ![Notes, light](look-culture/built/watch/notes-light.png) |
| Settings | ![Settings, black](look-culture/built/watch/settings-black.png) | ![Settings, light](look-culture/built/watch/settings-light.png) |

### The pieces

| Piece | What it is |
| --- | --- |
| Cell ring | On Food, a small gauge 50 across, stroke 8: violet for what is left, aqua for eaten kcal, with dots in the screen's colour on it. Nothing is inside it. Beside it: kcal left or over (24), then protein left or over (20; lime on black, ink on Light), each number on one line with its words. So two meals show above the page dots (`docs/design/dec29-calmer`, screen 7). |
| Meal molecule | 26 across, on each meal row: protein lime at top left, carbs aqua at right, fat sun below. A bigger circle means more grams. |
| Protein chain | On Meal logged: a bead for each 10 g of the protein target, lime when eaten, violet when not. |
| Petri dish | The weight box, 124 across: a pink ring in Black, pale pink fill in Light, as on the iPhone, with the crown's bar beside it. |
| Muscle fibre | In place of the set bars, one block a set: lime with ink stripes when done, solid for the set on screen, dashed to do. 10 high, 8 where the set screen is short of room. Train and Done show one for every set of the workout: a block too narrow for more has one stripe in its middle. |
| Rest dots | Seven dots round the time, in place of the ring, filled aqua as the rest runs: a circle, or an oval where a next set of two lines or more leaves less height. One line, "Next:" and the set, stands under them. Seven filled dots sit under "Go". |
| Tor | Asleep beside "No data yet". Tor is on no other screen of the watch app. |
| App icon | The cell of `docs/look-culture/logo/`. |

The lamp round the tick, the signal lines and the switch are not built (`docs/today-health.md`). Nothing moves by itself.

### Reading rules

`docs/today-health.md`, "Reading rules", on every watch screen:

- Words are 14 or more. Names and sentences are 16, names in bold. Units, chips, second lines and labels are 14. Buttons stay 15.
- Normal case, in DM Sans. The words table below writes some words in capitals: they are the approved words, not their case.
- The top row is DM Sans 700 14, in the text colour. The time keeps its size.
- A light solid line sits between rows: violet tint in Light, the line colour in Black. A dashed line means not done yet, and the outline of the "Change" line.
- Done tiles are 40 high on Done, so that the fibre blocks and both lines fit, and 52 on "End workout?".

## Pictures

The first approved pictures, from before the biology look. Every screen is in `docs/watch/` as `NAME-LOOK.png`, where look is `black` or `light`. They are drawn at 2x.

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

## Today's readings on the face

The wide part with two readings and the round part for each one (`docs/body.md`, "Watch", has their rules). Built as drawn in part 3 of `docs/design/dec31-watch-readings`, with the iPhone's drawings in place of the ones in that picture. Drawn from the parts' own views on a Mac, with made-up data, by `docs/design/dec31-watch-readings/source/face.sh`. Not yet seen on a watch.

![On a face](design/dec31-watch-readings/built/3-watch-face.png)

![Each round part](design/dec31-watch-readings/built/4-round-parts.png)

| Piece | What it is |
| --- | --- |
| Round part, ground | A circle: #1B1638 on a dark face, white with an ink line of 1.5 on a light one, and 16% white in one colour. |
| Drawing | 15 across in a part of 40, before the arrow. It takes the tint on a face of one colour. |
| Arrow | A filled triangle, 8 by 7. Lime, sun or white on a dark face, ink on a light one. |
| Number | Bricolage 800, 17 in a part of 40, and 14 from four characters. On a light face it keeps 6 clear of each side, and is drawn smaller where it must be, so that it stays inside the ink ring. |
| Wide part | Two lines: the name in DM Sans 700 14, muted; the number in Bricolage 17; how far from usual in DM Sans 700 14, in the arrow's colour. |
| Not of now | The number in #8C84B8 on a dark face, muted #4A4563 on a light one, and half white in one colour, with no arrow. The time of an old count is in the same colour. |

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
| violet | #5B2EFF | what is left, on the cell ring; protein still to eat, on the chain |
| aqua | #3DDBCB | eaten: the cell ring and the watch face gauge; the rest dots |
| pink | #FF9BDD | body: heart rate chip, avg bpm, kcal burned, the LAST weight chip; in Black, the weight dish's ring and bar |
| pink tint | #FFE4F5 | in Light, the weight dish |
| sun | #FFC736 | not synced |
| ink | #14102B | text on every colour above except violet |
| ink on colour | #2B2547 | small labels on lime and pink |
| white | #FFFFFF | text on violet and on ink |
| violet tint | #E4DAFF | the line between rows in Light; Tor asleep |
| dim | #8C84B8 | all text on the wrist-down screen; in Black, the dashed outline of anything still to do |

Black look:

| Name | Hex | Use |
| --- | --- | --- |
| ground | #000000 | the screen |
| card | #221A47 | boxes, tiles, plain buttons |
| line | #4B4180 | 1 pt card borders, 1 pt row lines |
| text | #FFFFFF | text on ground and card |
| muted | #C3BCE0 | second lines and labels |

Light look:

| Name | Hex | Use |
| --- | --- | --- |
| ground | #FBF7FF | the screen |
| card | #FFFFFF | boxes, tiles, plain buttons |
| ink | #14102B | text, 2 pt borders, the hard shadow (2 right, 2 down, no blur) on buttons, the focused box and the weight dish |
| muted | #4A4563 | second lines and labels |

The focused box, the one the crown changes: Black gives it a lime border, Light fills it lime. A small bar on its right edge shows the crown is tied to it: lime in Black, ink in Light.

The weight dish is body pink instead, so that Save is the one lime thing on its page. Black gives it a pink ring and a pink bar. Light fills it pink tint and keeps the ink ring and bar.

Border widths: build each screen as its picture shows it. The focused border is 2 pt on the set screens and 3 pt on Log weight. `docs/watch-design.md` writes the set screen's as 4 pt, which is its width in picture pixels. In Light, the workout pictures draw tile and box borders 1 pt and the new pictures 2 pt.

Fibre blocks, one per set, and the circles in the exercise list show where you are:

| State | Black | Light | Fibre block | List circle |
| --- | --- | --- | --- | --- |
| done | lime | lime with an ink edge | striped | filled, with a tick |
| current | white | ink | filled | ring with a dot |
| to do | dim | ink | dashed outline, empty | dashed outline, empty |

The Rest over screen is full lime in both looks, with an ink button and white text. Wrist down is always black.

## Type

Bricolage Grotesque 800, letter spacing -0.02em: titles and numbers. DM Sans: text, buttons, labels and chips. DM Mono: only the time in Light, and the watch face parts.

The workout sizes marked "about" are measured from the approved pictures.

Every screen of the watch app follows the reading rules above. The sizes of titles and numbers:

| Part | Size |
| --- | --- |
| Screen title | 23; 24 on Train; 20 on the other workout screens and beside Tor |
| Number in a set box or the weight dish | 40 |
| Numbers beside the cell ring | 24 and 20; a wide one gets smaller, so that its words stay whole |
| "Go" | 54 |
| Wrist-down time | 58 |
| Rest time in the dots | 32, and 27 in the oval |
| Number in a done tile | 20 |

## Sizes and tap sizes

Nothing you tap is under 44 points high, with two exceptions. The exercise list rows are 35 apart in the approved picture. The three rows of "What does Apple say?" are 40: at 44 the Sleep row is cut off (`docs/text-size`).

| Part | Size |
| --- | --- |
| Button | 44 high, full width, pill |
| Two buttons side by side (Rest) | 44 high, 6 apart |
| Meal row | 48 high or more, full width; the whole row is the tap |
| Black and Light switch | 44 high, full width, pill, two halves |
| Workout vibration switch | the same pill in three parts; a long tap is a bar of 15 by 6, a short one a dot of 6 |
| Set and weight boxes | 75 high; corners 14 |
| Done tiles | 52 high; corners 14; not tapped |
| Fibre blocks (set, superset, warm-up, Today, Done) | 10 high, 3 apart, corners 4; split evenly; closer with a finer edge above 14 blocks; not tapped |
| Rest dots | up to 116 high; each 10 to 14 across |
| Start set, Try again, End workout | 44 high, full width, pill |
| Exercise list rows | 35 apart; the current row's highlight is 33 high. That is the smallest: a name on two lines makes its row higher |
| More tiles | about 61 high, two by two, 6 apart |
| Lime tick circle (Meal logged) | 34 across; not tapped |
| Top row | 14 high: label left, heart rate chip in the middle during a workout, time right |

The Train list shows three exercises and "+ 3 more". With the sync chip it shows two and no "more" line.

A long name takes a second line rather than smaller text, on every workout screen. Train then shows fewer exercises, as many as fit above the button, and counts the rest in "+ N more". A label in the top row that is a name and does not fit is shown whole right under it: as the first line of what scrolls, or above the tiles on More, on two lines at most.

## Words

Exact text. Numbers and names are examples.

| Screen | Top label | Buttons | Other text |
| --- | --- | --- | --- |
| Body | BODY | "What does Apple say?" | "Sleep", "ATP", "Load" over the cells; under them "Load aim 11.5 to 14.5" or "Load aim under 10.5", with the range in bold, and "Morning aim 11.5 to 14.5" once the live number has moved to another band (`docs/body.md`, "Watch"); "Against usual" and a row for each chosen reading, then "This morning 72" |
| Food | FOOD | none; tap a meal row to log it | "KCAL LEFT", "G PROTEIN LEFT", "SAVED", "RECENT"; each row: name, "24 g protein", "310" over "KCAL" |
| Meal logged | LOGGED | "Undo" | meal name, "310 kcal, 24 g protein", "330 kcal left today" |
| Log weight | WEIGHT | "Save" | "LB" (or "KG"), chip "LAST", "181.8 lb on Monday" |
| Train | TRAIN | "Start" | day name, "6 exercises, about 55 min", "+ 3 more" |
| One exercise | SET 2 OF 3 | "Done" with a tick before it | exercise name, "Last 180 × 8", "LB", "REPS"; "Target updates after sync." while the target waits |
| Rest timer | REST | "+15 s", "Skip rest" | "Next: set 3, 185 × 8" |
| Finish workout | DONE | "Close" | "TIME", "SETS", "AVG BPM", "KCAL BURNED", "Saved to Apple Health" |
| Rest over | REST OVER | "Start set" | "Go", "Set 3 of 3", "Incline press, 185 lb × 8" |
| Exercise list | workout name, "PUSH A" | none; tap a row to jump to it | each row: exercise name, "3/3" |
| More | exercise name, "CABLE FLY" | "Skip set", "Swap", "Add set", "Pause", "End workout" | under the first four: "Undo after", "4 choices", "One more", "Stops clock" |
| Note, from a tap on the note under the name | NOTE | "Back to set" | exercise name, the whole note, "Change it on the iPhone." |
| Superset | SUPERSET A 1/2 | "Done, next" with a tick before it | exercise name, "Then Lateral raise, no rest", "LB", "REPS" |
| Warm-up | WARM-UP 1/2 | "Done" with a tick before it | exercise name, "Working sets start at 185", "LB", "REPS" |
| No data yet | mTOR | "Try again" | "No data yet", "Open mTOR on your iPhone once, near the watch. After that the watch works alone." While it asks, the button is "Asking your iPhone…". With no answer: "Your iPhone did not answer. Unlock it, bring it near and open mTOR." When the iPhone has none: "Your iPhone has nothing to send yet. Open mTOR on it, then try again." |
| A pack that cannot be read | mTOR | "Try again" | "Not readable", "This watch cannot read what your iPhone sent. Update mTOR on both, then try again." With an older pack there is no such screen: Food and Settings say "New iPhone data could not be read. Update mTOR on both." |
| Wrist down | REST | none | "1:24", "Next: 185 × 8" |
| Settings | SETTINGS | "Black", "Light" | title "Look", title "Workout vibration" with the chosen pattern's name under its switch ("One long, three short", "Long, short, long" or "Four even taps"), chip "NOT SYNCED YET", "3 entries wait for your iPhone.", "They send when it is near." With 1 entry: "1 entry waits for your iPhone." |
| Phone away, today | TRAIN | "Start" | chip "NOT SYNCED YET", "2 workouts" |
| Phone away, done | DONE | "Close" | chip "NOT SYNCED", "Saved on the watch" |
| Watch face | none | none | the kcal left number over "KCAL" |

## How the new screens behave

- Food: one tap on a meal logs it and shows Meal logged. Meal logged goes back to Food by itself after a few seconds, or on a tap outside Undo. Undo takes the entry off and goes back to Food. With VoiceOver on it does not go back by itself: a double tap on the meal's name closes it.
- Log weight: the crown changes the number by 0.1, and so does a swipe up or down with VoiceOver. Save is the lime button. Double Tap does Save. The Action button does not: watchOS hands it to an app only to start a workout or a dive, and during one.
- Settings: the chosen half of the switch is white with ink text in Black, ink with white text in Light. The look changes at once. The sun chip and its two lines show only while entries wait; with none waiting, they are not drawn.
- The live ATP, on Settings, under the vibration switch: title "ATP now 50", then a row each for Activity, Vitals and Sleep with its mark and number ("Raising +0.4", "Neutral -0.2", "Lowering -0.4", or "No readings"), then "−1 to +1, and 0 is your usual. mTOR’s own estimate." It shows only while there is a live number (`docs/body.md`, "ATP through the day"). The pictures do not have it.
- Workout vibration, on Settings: how the end of a rest feels while a workout session runs. A tap on a pattern plays it at once and keeps it on the watch; a tap on the chosen one plays it again. The first choice is one long and three short. No pattern may feel like two quick taps, which are the Daedalus app's. Without a session the system's notification taps, and its vibration cannot be changed. The pictures of Settings are from before this switch.
- Watch face: the number is kcal left. The gauge fills aqua as you eat. Round shape: a ring around the number. Corner shape: an arc along the corner with the number inside it. The unfilled part of the gauge is #2A2A2E on a dark face and violet tint on a light face. The plain circles stand for other apps' items. The face itself belongs to Apple, so the Black and Light pictures only show the number on a dark and on a light face.

Not drawn yet: the second ask after "End workout", the Swap choices and the Undo after "Skip set".
