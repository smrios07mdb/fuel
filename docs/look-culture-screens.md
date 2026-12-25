# Riptide Culture: the rest of the screens

Sergio approved these on Dec 23, 2026 at 3:09 PM Eastern ("I like everything"), and chose the watch face parts later the same day. They carry the look in `docs/look-culture.md` to the screens that file did not draw. The phone screens and the watch face parts are built. Pictures of the phone screens as built are in `docs/look-culture/built`.

Read `docs/look-culture.md` first: the idea, the pieces and the signal rules are there and are not repeated here. Every meal, exercise and number in the pictures is made up.

`docs/look-culture/screens/source/screens.py` draws every picture and holds the exact shapes and sizes. It takes its pieces from `docs/look-culture/source/gen.py`.

## Rules for building from these pictures

1. The pictures set the shapes and where things sit. The words, buttons and what each screen does stay as the app has them today.
2. Colours and text sizes follow `docs/look.md` on the phone and `docs/watch-look.md` on the watch. Where a picture has a colour or size that those files do not list, use the nearest one they do list.
3. The app has four tabs (Today, Foods, Train, Progress) and Settings is the gear on Today. The older pictures in `docs/look-culture/` show a Settings tab. The gear is right.
4. A sheet stays a sheet.

## New ideas, not in the app today

Sergio saw these in the pictures and liked them. Each needs its own small piece of logic, so build each only when a task names it:

| Idea | Where | What it shows |
| --- | --- | --- |
| FIG. 4, protein beads | Progress, charts | one bead per day for the last 14 days, lime when protein reached that day's target |
| FIG. 5, switch days | Progress, charts | for each of the last 6 weeks, how many days had all three signals in |
| What flips the switch | Daily targets | the three signals with the numbers they need, from the targets above |
| Its molecule | New ingredient | the molecule for the numbers typed so far |
| Snapshot dishes | Backup | one dish for each of the last 7 days, filled when that day has a snapshot |
| Lifted in all | Workout done | the weight times reps of every ticked set, added up |
| Kcal burned | Workout done | the workout's kcal |
| Saved to Apple Health | Workout done | a line that says the workout reached Apple Health |
| FIG. 3, food against burn | Progress, charts | for each of the last 6 weeks, average kcal eaten a day against average kcal burned, with the target |
| 6 weeks and 6 months | Progress, charts | two chart ranges in place of 90 days, beside 30 days and All |
| Over-target notice | Today, over target | a line under the cell with the kcal over |

## Phone

Each picture is 390 points wide, drawn at 2x.

| Screen | Picture |
| --- | --- |
| Today, first day | ![Today, first day](look-culture/screens/today-first-day.png) |
| Today, over target | ![Today, over target](look-culture/screens/today-over-target.png) |
| Foods | ![Foods](look-culture/screens/foods.png) |
| New ingredient | ![New ingredient](look-culture/screens/new-ingredient.png) |
| New meal | ![New meal](look-culture/screens/new-meal.png) |
| Log weight | ![Log weight](look-culture/screens/log-weight.png) |
| Train, the day | ![Train, the day](look-culture/screens/train-day.png) |
| Workout done | ![Workout done](look-culture/screens/workout-done.png) |
| No program yet | ![No program yet](look-culture/screens/no-program.png) |
| Swap exercise | ![Swap exercise](look-culture/screens/swap-exercise.png) |
| Progress, charts | ![Progress, charts](look-culture/screens/progress-charts.png) |
| Settings | ![Settings](look-culture/screens/settings.png) |
| Daily targets | ![Daily targets](look-culture/screens/daily-targets.png) |
| Apple Health | ![Apple Health](look-culture/screens/apple-health.png) |
| Backup | ![Backup](look-culture/screens/backup.png) |
| mTOR did not open | ![mTOR did not open](look-culture/screens/did-not-open.png) |

What each piece does on these screens:

| Piece | Where it goes |
| --- | --- |
| Cell | Today's hero, as before. Workout done is a lime cell that says "Signal 1 is in". |
| Meal molecule | every food and meal row in Foods, New meal and Swap-style lists; a large one on New ingredient and on the whole-meal total |
| Petri dish | the weight number on Log weight; an empty dashed dish when there is no weigh-in or no program; the snapshot days on Backup |
| Muscle fibre | under each exercise on Train, and across the top of a finished workout |
| Lab sticker | chart cards ("FIG. 3") and "3 SIGNALS" on Daily targets; still at most one per card |
| Tor | dozing on empty screens and beside "2 signals to go"; awake on Daily targets, where all three lamps are shown lit as an example; with crossed eyes and a plaster on "mTOR did not open" |
| Coral | Today over target: the energy bar turns coral and the hero number reads "kcal over" |

## Watch

One size: 211 by 257 points, drawn at 2x. `docs/watch-look.md` still holds for colours, sizes, words, buttons and gestures. These pictures change shapes and add the lines below.

Every approved word stays. Each new line joins the approved words and replaces none:

| Screen | New line | Approved words it sits with |
| --- | --- | --- |
| Food | "1 of 3 signals in", "Switch is off" | "960 KCAL LEFT" and "40 G PROTEIN LEFT", now inside the ring |
| Meal logged | "Protein signal is in", when one came in | "320 kcal left today" |
| Today's workout | "Lift signal is not in yet" | "2 exercises, about 25 min" |
| Rest timer | "Recharging." | "Next: set 3, 45 × 7" |
| Finish workout | "Lift signal is in" | "Saved to Apple Health", or "Saved on the watch" |

| Screen | Black | Light |
| --- | --- | --- |
| 1. Food | ![1. Food, black](look-culture/watch/food-black.png) | ![1. Food, light](look-culture/watch/food-light.png) |
| 2. Meal logged | ![2. Meal logged, black](look-culture/watch/food-logged-black.png) | ![2. Meal logged, light](look-culture/watch/food-logged-light.png) |
| 3. Log weight | ![3. Log weight, black](look-culture/watch/weight-black.png) | ![3. Log weight, light](look-culture/watch/weight-light.png) |
| 4. Today's workout | ![4. Today's workout, black](look-culture/watch/today-black.png) | ![4. Today's workout, light](look-culture/watch/today-light.png) |
| 5. One exercise | ![5. One exercise, black](look-culture/watch/set-black.png) | ![5. One exercise, light](look-culture/watch/set-light.png) |
| 6. Rest timer | ![6. Rest timer, black](look-culture/watch/rest-black.png) | ![6. Rest timer, light](look-culture/watch/rest-light.png) |
| 7. Finish workout | ![7. Finish workout, black](look-culture/watch/done-black.png) | ![7. Finish workout, light](look-culture/watch/done-light.png) |
| No program yet | ![No program yet, black](look-culture/watch/no-program-black.png) | ![No program yet, light](look-culture/watch/no-program-light.png) |
| Rest over | ![Rest over](look-culture/watch/go.png) | the same in both looks |

Food scrolls. Its picture shows what is on the screen when it opens. Turning the crown brings up the rest of the meals: [black](look-culture/watch/food-scrolled-black.png), [light](look-culture/watch/food-scrolled-light.png).

This answers the three questions in `docs/look-culture.md`:

1. The ring drawing is the top of screen 1, Food. It takes the place of the violet block. Tor's line sits under it and the saved meals follow.
2. Where the drawing and `docs/watch-look.md` differ on a colour or size, `docs/watch-look.md` wins, apart from two things. One is the ring itself: violet for what is left, aqua for eaten, with dots on it. The other is the Finish workout tiles: they are 40 high, as drawn here, not 52.
3. The other screens:

| Screen | What changes |
| --- | --- |
| Meal logged | the tick sits in a lit signal lamp; a line says which signal came in, if one did; the protein chain shows under it |
| Log weight | the number sits in a petri dish; the dish is the focused box, lime ring in Black and lime fill in Light |
| Today's workout | muscle fibre blocks, one per set, and a line that says whether the Lift signal is in |
| One exercise | the set bars become muscle fibre blocks: striped lime when done, solid for the current set, dashed to do |
| Rest timer | seven dots round the time fill aqua as the rest runs, in place of the ring; "Recharging." before the next set |
| Rest over | seven filled dots under "Go" |
| Finish workout | all fibre blocks striped, and "Lift signal is in"; the tiles are 40 high, so both lines and the button fit |
| No program yet | Tor dozing beside the title |

Every other watch screen in `docs/watch-look.md` stays as it is, with fibre blocks wherever it has set bars.

## Watch face: the newest HRV reading

Sergio chose this on Dec 23, 2026 at 3:21 PM Eastern: the main face part reads heart rate variability, and the kcal left part in `docs/watch-look.md` stays as a second part he can add beside it.

| Round and corner | Wide |
| --- | --- |
| ![HRV, round and corner](look-culture/watch/face-hrv.png) | ![HRV, wide](look-culture/watch/face-hrv-wide.png) |

| Part | Shows |
| --- | --- |
| Round | the newest reading in ms, "HRV MS" under it, and a pink arc with a white marker for where a sleep reading sits in his usual range |
| Corner | the same number and arc along the corner |
| Wide | "HRV NOW", the number, for a sleep reading how far it is above or below usual, today's readings as a line with the newest one marked, and the time of the newest reading |

Rules:

1. Pink is the body colour, as in `docs/watch-look.md`. The round and wide parts have an ink (#14102B) ground of their own, so they look the same on a dark and on a light face. The corner part has no ground. On a dark face its number is white and "HRV MS" is pink. On a light face both are ink, the arc stays pink on a violet tint (#E4DAFF) track, the marker is ink, and an older reading is muted (#4A4563).
2. The number is the newest reading the watch has taken. The app cannot make the watch take one, so the wide part always says when the reading was taken. Never call it live.
3. A reading from a day before today shows dim. With no reading yet, show two dashes.
4. Compare with usual only when the newest reading was taken asleep, by the sleep in Apple Health. Usual and its range come from sleep readings, by the Body rules in `docs/body.md`. Sergio chose this on Dec 23, 2026.
   - A daytime reading shows its number, with no "usual" text, no dashed usual line, no arc marker and no pink fill. The wide part keeps the time and today's line. The corner shows the time where the arc was.
   - The rule is the same for the round, corner and wide parts.
   - With no usual yet, leave out the same things.
   - The face built on Dec 23 still compares every reading. Changing it is its own task.
   - Its corner part also still uses the dark face colours on a light face. Changing that is its own task.
5. Use the face's own tint where the face asks for it.

How it works, checked on Dec 23, 2026:

- Apple says the Ultra 4 measures heart rate variability [as often as every five minutes](https://www.apple.com/newsroom/2026/09/apple-advances-health-and-fitness-capabilities-using-apple-intelligence/). It does not say how many of those readings reach Apple Health, where mTOR reads them. Count them on Sergio's watch.
- A face part gets [about 40 to 70 refreshes a day](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date), which is one every 15 to 60 minutes. Health wakes a watch app for a new reading [once an hour at most](https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery(for:frequency:withcompletion:)). So the number can be up to an hour behind the watch, and the app's words promise no rate.
- The number is Apple’s RMSSD, the measure Body uses. The watch also has an older one, SDNN, which has a different scale and is not mixed in.
- The arc runs over the normal range in `docs/body.md`, the middle half of the last 30 nights. A reading outside it sits at the end of the arc. Usual comes from nights and a daytime reading can differ for no bad reason, so the two are not compared.
- "HRV NOW" is the label on a day that has a reading. On an older reading it is "HRV", and the time names the day.

The four other face looks on the design canvas (the cell, plain, signals, protein beads) were not chosen. Do not build them.
