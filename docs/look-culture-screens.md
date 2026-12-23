# Riptide Culture: the rest of the screens

Sergio approved these on Dec 23, 2026 at 3:09 PM Eastern ("I like everything"), except the watch face parts, which he has not chosen yet. They carry the look in `docs/look-culture.md` to the screens that file did not draw. Nothing here is built yet.

Read `docs/look-culture.md` first: the idea, the pieces and the signal rules are there and are not repeated here. Every meal, exercise and number in the pictures is made up.

`docs/look-culture/screens/source/screens.py` draws every picture and holds the exact shapes and sizes. It takes its pieces from `docs/look-culture/source/gen.py`.

## Rules for building from these pictures

1. The pictures set the shapes and where things sit. The words, buttons and what each screen does stay as the app has them today, with "Fuel" written as "mTOR".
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

One size: 211 by 257 points, drawn at 2x. `docs/watch-look.md` still holds for colours, sizes, words, buttons and gestures. These pictures change shapes only.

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

Food scrolls. Its picture shows the whole list; the two coral marks at the edges show where the 257 point screen ends.

This answers the three questions in `docs/look-culture.md`:

1. The ring drawing is the top of screen 1, Food. It takes the place of the violet block. Tor's line sits under it and the saved meals follow.
2. Where the drawing and `docs/watch-look.md` differ on a colour or size, `docs/watch-look.md` wins, apart from the ring itself: violet for what is left, aqua for eaten, with dots on it.
3. The other screens:

| Screen | What changes |
| --- | --- |
| Meal logged | the tick sits in a lit signal lamp; a line says which signal came in, if one did; the protein chain shows under it |
| Log weight | the number sits in a petri dish; the dish is the focused box, lime ring in Black and lime fill in Light |
| Today's workout | muscle fibre blocks, one per set, and a line that says whether the Lift signal is in |
| One exercise | the set bars become muscle fibre blocks: striped lime when done, solid for the current set, dashed to do |
| Rest timer | seven dots round the time fill aqua as the rest runs, in place of the ring; "Recharging." before the next set |
| Rest over | seven filled dots under "Go" |
| Finish workout | all fibre blocks striped, and "Lift signal is in" |
| No program yet | Tor dozing beside the title |

Every other watch screen in `docs/watch-look.md` stays as it is, with fibre blocks wherever it has set bars.

## Not decided

The watch face parts. Four looks are drawn on the design canvas, and Sergio has not picked one. Build the face as `docs/watch-look.md` has it until he does.
