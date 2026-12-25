# Today is health, food is behind Foods

Sergio approved these screens on Dec 24, 2026 at 8:44 AM Eastern ("Use these"). Today, Foods, the plus sheet and Train are built, and so are the other phone screens, with their pictures in `docs/look-culture/built`.

His words, the same morning: "Let's leave today for today and just health metrics, similar to whoop, move food for behind food. Make the cells and icons." Before that: "the app right now feels a bit too cluttered", and "do a readability and design best practices pass. Some things are hard to read."

Every meal, exercise and number in the pictures is made up.

`docs/today-health/source/gen.py` draws every picture and holds the exact shapes, sizes and SVG paths. Read it before you build a piece.

**The second score is shown as "ATP" on every screen.** "Ready" in older briefs and pictures means ATP. The data and the code keep the name `ready`. Sergio chose the name on Dec 24, 2026. The words Go, Ease off and Rest stay. "How ATP is worked out" opens with one line: "ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on."

**Tor shows ATP, in place of the ATP circle, on every screen.** Sergio chose this on Dec 25, 2026 at 9:16 AM Eastern ("Use Tor everywhere"), after seeing the pictures in `tor-everywhere/`. "Tor is the ATP score" below has the rules. The older design pictures here still show the circle and the small Tor beside the message.

**Sleep is a mitochondrion, and Load has three looks, in place of their circles.** Sergio chose the mitochondrion on Dec 25, 2026 at 9:58 AM Eastern ("F. The textbook bean"). The ask for Load, "with the 3 options in settings", came the same morning. "Sleep is a mitochondrion" and "Load has three looks" below have the rules. The mitochondrion is built on Today, the large iPhone widget and the watch's Body screen. The heart has since taken the place of the three looks in all of them. Every picture made before, the ones with Tor too, shows the two circles.

**Load is a heart, with its number inside.** Sergio chose this on Dec 25, 2026 at 1:19 PM Eastern ("Do the heart and the over limit should be red"), and at 1:41 PM that it replaces the three looks and their setting. "Load is a heart" below has the rules. It is built on Today in the iPhone app ("As built" under "The circles"), on the iPhone widgets, and on the watch's Body screen and round face part. The watch still has the "Load look" setting, which changes nothing now. Pictures made before still show the muscle, the pulse and the bundle, or circles. For Load, the heart wins over them.

## What this changes in the other design files

Where this file and an older one disagree, this file is right.

| Older file | What changes |
| --- | --- |
| `docs/look-culture.md` | Its Today picture (protein chain, energy bar, three signal lamps, the mTOR switch) is not Today any more. The chain and the bar move to Foods. The lamps and the switch are not on any screen: do not build them. Tor stays and shows the ATP score, with one more face for when something is wrong. |
| `docs/look-culture-screens.md` | Its Today, Foods, Train day and Progress pictures are replaced by the ones here. Its other screens stand, without the parts listed below. |
| `docs/body.md` | The Body tab goes away. Today takes its place and shows the same scores and readings. The scores, how they are worked out, the week view and "how ATP is worked out" stand, one tap from Today. The Show Body switch goes away. |
| `docs/look.md` | Gains the reading rules below. |

From `docs/look-culture-screens.md`, these go with the lamps and the switch:

- Daily targets: "What flips the switch", the "3 SIGNALS" sticker, and the Tor beside the lit lamps.
- Progress, charts: the switch days chart (FIG. 5).
- The dozing Tor beside "2 signals to go".
- Workout done: the words "Signal 1 is in". The cell stays lime.
- Watch: the lamp round the tick on Meal logged, and the lines "1 of 3 signals in", "Switch is off", "Protein signal is in", "Lift signal is not in yet" and "Lift signal is in".

The rest of those screens stays, with the protein beads, the muscle fibre blocks, "Recharging." and the dozing Tor on empty screens. The Tor with crossed eyes and a plaster stays on "mTOR did not open". Sergio chose this on Dec 24, 2026: "Let's add the crossed eyes so we know when something is wrong". `docs/look-culture/screens/source/screens.py` draws it.

Tabs become Today, Foods, plus, Train, Progress.

## Reading rules

These apply to every screen, old and new.

1. Everything you read is 16 px or more. 14 only for units and chips. 12 only for tab names. On the watch: 14 or more, and reading text 16.
2. Normal case. No small capitals, no DM Mono. Row names are bold.
3. A light solid line (`#E4DAFF`) sits between rows. A dashed ink line means "not done yet" or a target, nothing else.
4. Every number has its unit beside it.
5. Contrast is 4.5 to 1 or more. Anything you tap is 44 points or more.
6. One lime button on a screen. The plus is the exception.
7. One question per screen, with the answer first and few words.
8. Colour never carries a meaning alone: a word or an arrow says it too.

`source/audit.cjs` lists every text size and contrast in the pictures. On Dec 24 the smallest were 12 (tab names only) and 6.4 to 1.

## Today

![Today in the morning, after training and in the evening](today-health/today.png)

From top to bottom:

1. **The cell.** The violet card has a slightly uneven wall and a dotted membrane just inside it. In it: Sleep as a mitochondrion, Tor with the ATP score, Load as a heart, one message, one line under it, and at most one lime button.
2. **My day.** One row for each thing the body did: sleep, walks, workouts. Today's planned workout, while not done, is a row with a dashed line above it and the chip "Not done yet".
3. **Health today.** Six readings as small cells, two across: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn. Each has its icon, its number with the unit, and a chip that says how far it is from the usual. "Edit" chooses which readings show.
4. Two rows: "This week" and "How ATP is worked out".

No food eaten is on Today: no kcal eaten, no protein meters and no meal rows. Burn is in kcal, but it is what the body used. The message card is the one exception. After a workout its line can give the protein still to go, with a button to Foods. In the evening its line says food is done.

The gear carries a count when something needs a look (a day left open, Apple Health not connected, no backup yet). The list is in Settings. Today has no line for it.

### The circles

![Today with the three drawings](cell-looks/3-today.png)

There are no circles any more: each score is a piece of a cell, and the next three parts have their rules. Where a rule here or in another file still says "circle" for Sleep or Load, it means the drawing.

- Sleep fills to its score out of 100, and Load to its score out of 21. The older pictures draw Load out of 10.
- The aim is the "Load to aim for" range in `docs/body.md`. The heart marks it in lime, and the words "aim 11.5–14.5" stand under it, with a short dash as in the widgets, because "aim 11.5 to 14.5" nearly reaches the edge of the card. An aim from nothing reads "aim 0–10.5", not "aim under 10.5". With under 7 days of Load there is no mark and no aim line. The dash comes with the heart.
- All three drawings are 96 wide on Today, on one line, in a row 104 high.
- The second line under each: hours slept, the ATP word (Go, Ease off, Rest), the aim.
- VoiceOver says the same words as before, "to" in the aim included, and a tap does what it did on the circle.

As built, on made-up data:

![The cell early in the day, inside the aim, over it, over on a Rest day, with no score and with no aim](today-health/built/sleep-and-load.png)

![The heart through the day with an aim, on a Rest day and with none, and Sleep through the scores](today-health/built/heart.png)

- With no score the heart is unlit, with two white dashes and no marks. The line under it still gives the aim, when there is one.
- On a phone under about 390 wide the three drawings are a little narrower than 96, so that they stay apart.
- On a phone about 320 wide, a long aim can take a second line.

### Tor is the ATP score

![Today with Tor](tor-everywhere/2-iphone-today.png)

![How Tor changes](tor-everywhere/3-iphone-states.png)

![ATP opened, the week and the icon](tor-everywhere/4-iphone-more.png)

[Every place, now and with Tor](tor-everywhere/1-the-idea.png). `tor` in `tor-everywhere/source/gen.py` holds the shapes, in a box of 56. They are the ones of the round watch face part (`docs/body.md`, "Watch").

- Tor's body has the ATP word's colour: lime for Go, sun for Ease off, coral for Rest. The number is ink, inside, with no % sign. No ring, and no mouth where there is a number.
- The eyes say the same as the colour: open for Go, half shut for Ease off, shut for Rest.
- Once the day's Load is inside its aim, Tor flexes and has happy eyes. On Rest Tor never flexes. The iPhone and its widgets do this, the watch does not.
- With no score: white, a dashed ink line, eyes shut with a small z, and two dashes.
- On violet and on paper there is a 2 px ink line round Tor. On black there is none.
- Tor is 96 wide on Today, as Sleep and Load are, and 124 on ATP opened. A tap opens ATP, as on the circle. VoiceOver says the same words as before.
- The small Tor beside the message goes, so Tor is on the screen once. The evening has no sleeping Tor any more: the eyes follow the score all day.
- **The week.** Each day of the Week view is a small Tor, 26 wide, in its colour, with the number above it. Month and 6 months keep their dots: a mark there is 10 to 12 px wide.
- **The icon.** Tor with a small mouth and no number is the ATP icon, on Progress and on "How ATP is worked out". It replaces the mTOR switch.

As built, on made-up data:

- Today: [in the morning](today-health/built/today-morning.png), [after training](today-health/built/today-after-training.png) and [in the evening](today-health/built/today-evening.png).
- [Every state of Tor](today-health/built/tor-states.png): Go, Ease off, Rest, flexed, 100, no score and a past day.
- [ATP opened](today-health/built/atp.png), [the week](today-health/built/week.png) and [Progress](today-health/built/progress.png).
- iPad: [upright](today-health/built/wide-ipad-upright.png) and [sideways](today-health/built/wide-ipad-sideways.png).

### Sleep is a mitochondrion

![Sleep in every state](cell-looks/1-sleep.png)

The cell's power plant, drawn as a biology book draws it, so that it is recognised at once: a bean with a double wall, and folds that reach in from the top and the foot in turn. `bean` in `cell-looks/source/gen.py` holds the shapes, in a box of 56, with the colours for each ground (`GROUND` and `OLD`).

- **The pink part is the score.** It runs from the left end to that part of the bean's width: wall, inside and folds alike. The bean is tilted 10 degrees, and the edge of the pink tilts with it.
- The number is inside, white with an ink outline, with no % sign. The folds behind it are short, so it stays easy to read, also at 100.
- With no score: nothing is lit, and two dashes.
- On violet and on a light ground there is an ink line round the bean. On black there is none.
- An old score, which only the watch shows: the lit part is dim (#8C84B8). The number stays.
- In one colour, on a tinted or clear Home Screen: lit is white at 85%, unlit at 22%, and the outline of the number is a gap.
- Sleep has one look. The Sleep icon (the cells that carry a reading's name) does not change.

### Load is a heart

![The heart through a day, in the aim, over it and on a Rest day](cell-looks/6-heart.png)

![The heart on the watch, on the large widget and in one colour](cell-looks/7-heart-small.png)

Load is counted from heart rate, so it is the organ that does the work. Like the Sleep bean and Tor, it is one solid shape with its number inside. `heart` in `cell-looks/source/heart.py` holds the shapes, in a box of 56, with the colours for each ground (`GROUND` and `OLD`). It is the same heart on the iPhone, its widgets, the watch's Body screen and the round watch face part.

- **Pink rises from the foot as Load grows.** The foot of the heart is 0 and the top of its body is 21. The two vessels stand above that and never fill. The heart is tilted 8 degrees, but the edge of the pink is level.
- **What is over the aim is red**: the coral of Tor on Rest (#FF6B5E), from the top of the aim up to Load. Pink stays below it.
- **Today's aim is two lime marks on the wall**, from its low end to its high end, with an ink line round them. An aim from nothing is one mark round the foot. Load and the aim are compared as they show, with one decimal. With no aim there are no marks and no red.
- The number is the exact Load with one decimal, white with an ink outline. On every ground what is not done, the crease and the line round the heart have the bean's colours. On black there is no line round it.
- With no score: the unlit heart, two dashes, no marks.
- An old score, which only the watch shows: the pink part is dim (#8C84B8), the number has the bean's old colours, and there are no marks and no red.
- In one colour, on a tinted or clear Home Screen and on a face set to one colour: lit is white at 85%, unlit at 22%, the marks are white, and the outline of the number is a gap. Red cannot show there, so the part over the aim is solid white above a thin gap at the top of the aim.
- The Load icon, the striped muscle fibre beside Load's name, does not change.

**The setting "Load look" goes away**, on the iPhone and on the watch, and so does the look of the day. A pick saved by an older version must never be an error: `docs/watch-sync.md`, "The Load look", has the rules.

**The Lock Screen gets a Load circle** beside Tor's: `docs/widgets.md`.

### Load has three looks

The heart replaces all of this part. It stays here only until the heart is built on the iPhone, the widgets and the watch. The last of those builds removes it.

![Load in every state](cell-looks/2-load.png)

The muscle, the pulse and the bundle, as on the round watch face part. Their rules are in `docs/body.md`, "Watch", and `stack`, `pulse` and `bundle` in `docs/body/load-face/source/gen.py` hold the shapes, in a box of 56. `loadp` in `cell-looks/source/gen.py` puts them on each ground:

- On violet, what is not done is #4520D6, and the lines that are black on the watch face are ink. The muscle has a thin ink line round it, on violet and on a light ground.
- With no score: the unlit shape and two dashes. A Load under about 2.6 with no aim left to reach is a flat pulse, and that is right.

**The setting "Load look".** It has four choices: Change every day, The muscle, The pulse, The bundle.

![Load look in Settings](cell-looks/4-setting.png)

- It starts on Change every day: the muscle, the pulse and the bundle in turn, by the rule in `docs/body.md`. The day is today by the phone's clock, also while an earlier day is on the screen, so the look never changes with the day arrows.
- One choice counts for the iPhone, its widgets and the watch, and it can be changed on the iPhone and on the watch. The later pick wins. `docs/watch-sync.md`, "The Load look", has how it travels.
- On the iPhone it is a row in Settings, under "You", with the choice as its second line, and a page of its own. The website has no Load on it, so it has no such row. The large widget follows the iPhone's pick.
- On the watch it is the last part of Settings, where the face part's own choice was, a row to a choice with a small drawing of the look ([as built](look-culture/built/watch/settings-light.png)). A chosen look's drawing stands on white, as its colours cannot be read on lime.
- The page keeps the choice with its other settings, so a backup holds it. An older backup without it loads as Change every day.

### The message

One rule picks it. It never comes from a language model.

| When | Message | Line under it | Button |
| --- | --- | --- | --- |
| A workout is planned and not done | "ATP is 72. Push day fits." (Go), or what the ATP word asks for | how far ATP is from the usual | Start workout |
| Today's workout is done | "Push day is done. Load is on aim." (or under, or over it) | protein still to go, if any | Open Foods, only while protein or kcal are short |
| Evening, nothing left to do | "Asleep by 10:50 gets you 7:45." | "Training and food are done for today." | none |
| Rest day, before the evening | the ATP word and the aim | how far ATP is from the usual | none |

#### The exact rules

**Evening starts at 7:00 PM**, by the phone's clock. Sergio chose the hour on Dec 24, 2026. The same day he asked for "ATP" in place of "Ready". Asked again that day, with the message lines below written out, he answered "Confirm both": the lines and the 7 PM start.

What the words below mean:

- **Today's workout** is the one with a set ticked today. Without one, it is the next unfinished day of the current block.
- It is **done** when every set of every exercise that is not skipped is ticked. It is **planned** while it is not done and the day is not marked Rest day on Foods.
- A **rest day** is a day with no workout planned or done: marked Rest day, no program, or the program finished.
- Protein is **short** while some of the day's target is left. kcal are short while under 90% of the day's target. On a day marked complete, neither is.

The first rule that fits is used:

| # | When | Message | Line under it | Button |
| --- | --- | --- | --- | --- |
| 1 | A day before today | "Push day is done." if it was, else "ATP was 72." | how that day's ATP compared, and what it asked for, in the past tense | none |
| 2 | 7 PM or later, no workout left to do, nothing short | "Asleep by 10:50 gets you 7:45." | "Training and food are done for today." | none |
| 3 | Today's workout is done | "Push day is done." and "Load is on aim.", "Load is under aim." or "Load is over aim." | "You have 40 g of protein to go.", else "You have 300 kcal to go.", else "Food is done for today." | Open Foods, while protein or kcal are short |
| 4 | A workout is planned | Go: "ATP is 72. Push day fits." Ease off: "ATP is 48. Go easier on Push day." Rest: "ATP is 30. Rest today." | "That is 9 above your usual.", "That is 6 below your usual." or "That is your usual." | Start workout, or Continue workout once a set is ticked |
| 5 | Any other time, which is a rest day | Go: "Go. Aim for Load 11.5 to 14.5." Ease off: "Ease off. Aim for Load 8 to 11.5." Rest: "Rest. Keep Load under 7." | as in rule 4 | none |

Where a number is missing, "When a score is missing" below says what shows. "Push day" is the workout's own name in the program. "7:45" is all the sleep tonight needs, with what today's Load adds.

### When a score is missing

The Show Body switch goes away with the Body tab. Once Apple Health is connected, Today shows the scores and the watch gets them. Sergio chose this on Dec 24, 2026.

A circle with no score is empty, with two dashes and no band colour. A cell with no reading shows two dashes and no chip. A reading with no usual yet has a white chip, "No usual yet".

Use the first row that fits.

| State | Message | Line under it | Button | Circles and cells |
| --- | --- | --- | --- | --- |
| Apple Health is not connected | "Connect Apple Health." | "Today reads your sleep and heart readings from it." | Connect Apple Health | two empty circles and the dashed Tor, no health cells. A planned workout still opens from My day |
| The day could not be worked out | "Today could not be worked out." | "Unlock the phone, then try again." | Try again | all empty |
| The readings are read again after an update of the app | above the cell: "Updating your readings after the update. Keep mTOR open." The cell speaks of the last scores | above the cell: "These are your last scores, from today at 7:10 AM." | none for the update | the last scores. With none to show there is only the first line. With no ATP among them the message is "No ATP yet." |
| No readings yet today | "No readings yet today." | "Wear your watch to bed and through the day." | Start workout, if one is planned | all empty |
| Fewer than 7 nights of readings | "Learning your usual." | "ATP needs 7 nights. 3 are in." | Start workout, if one is planned | ATP is empty, with "Learning" under it. The rest show what was read |
| Last night is missing, or cannot give a ATP | "No ATP today." | why: no sleep recorded, or too few heart rate variability readings, or none | Start workout, if one is planned | ATP is empty, and Sleep too with no sleep recorded. The rest show what was read |

Tor is the dashed one in all of them. In the last three states, once the workout is done or the evening comes, the message table above applies again. It leaves out what has no number. With no aim it says only "Push day is done." With no bedtime to give, the evening message is "Training and food are done for today.", with no line under it.

### The cells

A chip is lime when the reading is on the good side of the usual, sun when it is on the bad side, and white when it is the same or when neither side is good (Burn). An arrow up or down sits in the chip, and the words say "4 above usual", "3 below usual" or "Same as usual".

## Foods

![Foods and the plus sheet](today-health/foods.png)

Foods has a switch at the top: Today and Saved foods. Saved foods is the list as it is now.

On Today, from top to bottom:

1. kcal left, with the striped bar (the mitochondrion) and "1,428 of 2,600 kcal eaten".
2. Protein left, with the chain of beads (one bead is 10 g) and its line.
3. "Carbs and fat", one row. It opens carbs, fat and the training day or rest day choice.
4. Today's meals, one row each. A meal not eaten yet shows what it usually is and an Add button. The next one to eat has the lime button.
5. Fits what is left.
6. One card with four rows: Paste a meal, Copy last day, Usual days and Mark day complete. The picture shows only the first two.

"Usual days" saves a whole day and adds it again in one tap. "Mark day complete" shows once the day has food. On a complete day it reads "Day is complete. Tap to reopen", and "complete" shows under the title. The arrows beside the title step through the days, so an earlier day can be marked too. Calibration, the week figures and the habit lines count only complete days.

Skipping a meal is removed. Sergio chose this on Dec 24, 2026. Its only button is in the old Today's reminder, and goes with that screen. A meal not eaten keeps its Add button, and marking the day complete says nothing more was eaten. A backup that holds a skipped meal must still load.

The plus sheet: search, then four rows. Food, Paste a meal, Copy last day, Weight.

## Train

![Train and the three-dot sheet](today-health/train.png)

- One exercise is open. The others are one line each under "Next".
- The muscle fibre strip at the top has one block per set: striped when done, dashed when not.
- The open exercise shows its note under its name, then last time, then its sets. A done set is one line with a tick. The set to do now has two large fields and the one lime button, "Done, start rest". A set still to come has a dashed line above it.
- The three dots on the exercise open a sheet: the note, then Swap, Skip, Add a set, Remove a set, Rest time, Move up or down, How to do it.
- **The note** is typed by Sergio, stays with the exercise from workout to workout, and shows on the watch. The phone keeps it and sends it to the watch, and the iPhone app says "Shows on your watch." under its field.

### The rest of Train

Sergio approved these on Dec 24, 2026 ("Yes, build from these"). The pictures are in `today-health/train/`, their source is `today-health/source/train_gaps.py`, and `today-health/train-notes.md` has the choices and every new word.

- **The dots beside the day** ([picture](today-health/train/01-day-dots.png), [two blocks](today-health/train/02-day-dots-other-block.png)): Focus, Go to next set, Program guide. Then "Cycle and day": two arrows with the cycle's name, phase and "Loads stay", its note, and one row a day ("Open now" on the day on screen, a tick on a finished one). With 2 or more blocks a "Training block" row unfolds. "Reset order" shows only when the order was changed. "Not current" sits beside the block's name, and beside the set count on the page.
- **Warm-ups** ([picture](today-health/train/03-warm-ups.png), [folded](today-health/train/04-warm-ups-folded.png)): the day's card above the open exercise folds to one line once every step that is not optional is ticked. An exercise's own warm-up sits between "Last time" and set 1, one line a set, with minus and plus when the program allows a range.
- **Extra lines on the open card** ([picture](today-health/train/05-extra-lines.png)), each only when it exists, in this order: the safety flag, the note, "Swapped in for" with "Use original", "Superset with", the technique, then "Last time".
- **How to do it** ([picture](today-health/train/06-how-to-do-it.png)) unfolds in the sheet: The plan, Last time, Target with "Use target", Cue, For this day, How to progress, Load step. **Rest time** and **Move up or down** unfold the same way ([picture](today-health/train/07-rest-and-move.png)).
- **Below Next** ([picture](today-health/train/08-done-and-skipped.png), [skipped, opened](today-health/train/09-skipped-open.png)): "Done" lists finished and skipped exercises, and a tap opens one again. "Logged before the plan changed" is last.
- **Day done** ([picture](today-health/train/10-day-done.png)): a card with proud Tor, the sets and minutes, "Open the next day", the cycle's note, then everything under "Done".
- **Correcting a set** ([picture](today-health/train/11-correct-a-set.png)): a tap on a done set opens it with "Save" and "Mark not done". While it is open the next set is a plain line, so no lime button shows. With no note the card shows nothing under the name ([picture](today-health/train/12-no-note.png), [sheet](today-health/train/13-no-note-sheet.png)).

## Progress

![Progress and sets per muscle](today-health/progress.png)

Progress is one page. There is no Week and Charts switch.

1. This week: seven dishes, each filling as that day's food nears its target.
2. Sets per muscle: how many muscles are short, the first three, and a row that opens all of them.
3. Last 28 days: one row per line (weight, food, ATP, a lift), each with its small line. A tap opens the full chart that exists today.

**Sets per muscle.** For each muscle: its sets this week, the aim, a chip (Short, On target, High), a bar with the aim as a dashed box, and under it how far off it is and when it was last trained. A set counts once it is ticked. The card shows the first three muscles and "All 7 muscles"; its title says how many of all of them are short.

#### The counting rule

- **This week** is Monday to Sunday of the phone's date, as the line under the title says.
- A workout is one day of a program. All its ticked sets count on the earliest date among them, as on the week screen. A set without a date is in no week.
- `volume.cycleDays` is not used here. It turns a cycle's planned sets into sets a week, and this counts sets really ticked in one real week. The aims are already sets a week.
- A ticked set counts for each muscle in the exercise's `volume`, by its share. An exercise with no `volume` counts 1 for each of its `muscles`. A swapped exercise with no `volume` counts as the programmed one. Warm-up sets do not count.
- Every block's sets of the week count, by muscle name. The muscles and the aim come from the current block's program.
- The muscles are `volume.muscles`, in that order. Without that list, every muscle the program's exercises count for.
- **The bottom of the aim** is `volume.low`. Below it a muscle is **Short**, and the line says by how much.
- **The top of the aim** is `volume.high`, a new optional field. Above it a muscle is **High**. Sergio chose this on Dec 24, 2026 ("Add volume.high"). Anything else is **On target**.
- With no `high` (or one below `low`) the aim reads "aim 6 or more", the dashed box runs to the end of the bar, and no muscle is High.
- `volume.target` is not drawn: it is a goal inside the aim, not its top.
- **Last trained** is the day of the latest workout with a ticked set for that muscle: the weekday when it is this week, else the date. With none it reads "Not trained yet".
- A program with no `volume.low`, or with no muscle on any exercise, shows no card.

One `low` and one `high` hold for every muscle. The picture's different aims for each muscle need a new field, which is not built.

#### This week and Last 28 days

- A dish fills to that day's food as a part of its target. A day is **full** from 90% of the target, the same line Today uses for "kcal are short". The count is over the days before today, and today once it is full. A tap on the card opens the week screen, day by day, with the pace and the week summary.
- **Weight** is the 7-day average at the last weigh-in, and its change since the first weigh-in of the 28 days.
- **Food** is the mean of the complete days of the 28, against the mean of their targets. On target is within 10%, as on the food chart. The line has one point for each 7 days.
- **ATP** is the mean of the last four 7-day means of the 6-month view, against the four before. It needs Apple Health, so the website has no ATP row.
- **A lift** is the exercise the training chart is on, or else the first one with a ticked set in the 28 days. It shows the heaviest load of the latest workout, and its change since the first workout of the 28 days.

Each row opens the full chart that was on Progress before: weight with body fat, weigh-ins and the goal; food with the energy burned; ATP with Load; training.

## Watch

![Watch: set with note, the note, Body](today-health/watch.png)

![Body with Tor](tor-everywhere/7-watch.png)

Body as built, with each Load look, an old score and none:

![Body with the mitochondrion and the Load looks](tor-everywhere/built/watch.png)

Light look. These go with the simpler workout flows Sergio liked on Dec 24.

- The set screen shows the note under the exercise name. A tap opens it.
- The note screen shows the whole note and "Change it on the iPhone."
- Body shows Sleep, Tor and Load in one row ([picture](cell-looks/5-watch-and-widget.png)), and "Load 3.4. Aim 11.5 to 14.5." Sleep is the mitochondrion, and Load is the heart, which that picture does not show yet ([the heart there](cell-looks/7-heart-small.png)). Tor shows the live ATP, as on the watch face (`docs/body.md`, "Watch"). This replaces the large Load circle with Sleep and ATP as text beside it.

Before Apple Health is connected on the iPhone, the watch gets no scores. The pack's `off` mark now means just that: Apple Health is not connected. The watch then says "No scores yet" and "Connect Apple Health on your iPhone." These replace "Scores are off" and "Turn on Show Body on your iPhone." in `BodyFace.swift`, and change when the Show Body switch goes.

The note and the aim are built ([picture](today-health/built/watch.png); [sets with no note](today-health/built/watch-no-note.png), which keep the target in view), and `docs/watch-sync.md` has their rules. The Show Body switch is gone, and `docs/watch-sync.md` must go on giving `off` its new meaning.

## iPad and the website

![iPad mini, upright and sideways](today-health/ipad.png)

![Website on a small laptop](today-health/website-laptop.png)

![Website on a 32 inch monitor](today-health/website-monitor.png)

- iPad upright: the cell lies flat (circles left, message right), then My day beside the health cells.
- iPad sideways: three columns.
- The website has no sleep or heart readings, so it has no Today. It opens on Foods and has Foods, Train and Progress across the top.
- On a large monitor the page is no wider than 1,240 points and is centred.

These are built in the page. Two columns start at 700 wide and three at 1040. The website's tabs go across the top from 1040. Sets per muscle, Train and Progress take two columns, which the pictures do not draw.

The iPhone app is still for iPhone only and upright, so an iPad shows it as a small iPhone window. On Dec 25, 2026 Sergio chose "Layouts now, iPad app later". The iPad app needs a plan for its data first: it would start with an empty log, and it would write to the same daily copy in iCloud Drive as the iPhone.

## The cells and icons

![Every piece](today-health/cells-and-icons.png)

- Tor with a number is the ATP score ("Tor is the ATP score" above). Without one, Tor is proud or asleep, on screens with no score, such as Day done and the empty ones. Crossed eyes and a plaster are not a mood: they say something is wrong, on "mTOR did not open". Tor is on a screen once at most. Icons and the days of the week chart do not count.
- The 16 icons of `docs/body.md` stand. Four are new, in the same hand: weight, paste a meal, copy last day, this week.
- Tab icons: a cell, a flask, two atoms on a bond, a slim DNA twist. The plus has a dotted ring.

## Choices Claude made that Sergio has not been asked about one by one

He approved the pictures as a whole. Ask before building anything here that turns out to matter:

- how the heart looks with an old score, which follows the Sleep bean;
- which six readings show first on Today;
- what Today and the watch say and show when a score is missing;
- that the "things to check" line is now a count on the gear;
- that the website opens on Foods;
- that carbs, fat and the training day or rest day choice sit behind one row on Foods.

## Not in this design

From the earlier study, Sergio did not pick these: tap a number to see its line, "Best yet", barcode scan.
