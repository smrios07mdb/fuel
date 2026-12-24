# Today is health, food is behind Foods

Sergio approved these screens on Dec 24, 2026 at 8:44 AM Eastern ("Use these"). Today, Foods and the plus sheet are built. The other screens are not yet.

His words, the same morning: "Let's leave today for today and just health metrics, similar to whoop, move food for behind food. Make the cells and icons." Before that: "the app right now feels a bit too cluttered", and "do a readability and design best practices pass. Some things are hard to read."

Every meal, exercise and number in the pictures is made up.

`docs/today-health/source/gen.py` draws every picture and holds the exact shapes, sizes and SVG paths. Read it before you build a piece.

**The second score is shown as "ATP" on every screen.** "Ready" in older briefs and pictures means ATP. The data and the code keep the name `ready`. Sergio chose the name on Dec 24, 2026. The words Go, Ease off and Rest stay. "How ATP is worked out" opens with one line: "ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on."

## What this changes in the other design files

Where this file and an older one disagree, this file is right.

| Older file | What changes |
| --- | --- |
| `docs/look-culture.md` | Its Today picture (protein chain, energy bar, three signal lamps, the mTOR switch) is not Today any more. The chain and the bar move to Foods. The lamps and the switch are not on any screen: do not build them. Tor stays, with three moods. |
| `docs/look-culture-screens.md` | Its Today, Foods, Train day and Progress pictures are replaced by the ones here. Its other screens stand. |
| `docs/body.md` | The Body tab goes away. Today takes its place and shows the same scores and readings. The scores, how they are worked out, the week view and "how ATP is worked out" stand, one tap from Today. |
| `docs/look.md` | Gains the reading rules below. |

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

1. **The cell.** The violet card has a slightly uneven wall and a dotted membrane just inside it. In it: the Sleep, ATP and Load circles, one message, one line under it, at most one lime button, and Tor.
2. **My day.** One row for each thing the body did: sleep, walks, workouts. Today's planned workout, while not done, is a row with a dashed line above it and the chip "Not done yet".
3. **Health today.** Six readings as small cells, two across: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn. Each has its icon, its number with the unit, and a chip that says how far it is from the usual. "Edit" chooses which readings show.
4. Two rows: "This week" and "How ATP is worked out".

No kcal, protein or meals are on Today.

The gear carries a count when something needs a look (a day left open, Apple Health not connected, no backup yet). The list is in Settings. Today has no line for it.

### The circles

- Sleep and ATP fill to their score out of 100. Load fills to its score out of 21. The pictures here are from before that and draw it out of 10.
- Today's aim for Load is a lime bracket outside the Load ring, and the words "aim 11.5 to 14.5" under it. The aim is the "Load to aim for" range in `docs/body.md`. With under 7 days of Load there is no bracket and no aim line.
- The second line under each circle: hours slept, the ATP word (Go, Ease off, Rest), the aim.

### The message

One rule picks it. It never comes from a language model.

| When | Message | Line under it | Button | Tor |
| --- | --- | --- | --- | --- |
| A workout is planned and not done | "ATP is 72. Push day fits." (Go), or what the ATP word asks for | how far ATP is from the usual | Start workout | awake |
| Today's workout is done | "Push day is done. Load is on aim." (or under, or over it) | protein still to go, if any | Open Foods, only while protein or kcal are short | proud |
| Evening, nothing left to do | "Asleep by 10:50 gets you 7:45." | "Training and food are done for today." | none | asleep |
| Rest day, before the evening | the ATP word and the aim | how far ATP is from the usual | none | awake |

#### The exact rules

**Evening starts at 7:00 PM**, by the phone's clock. Sergio chose the hour on Dec 24, 2026, and saw the lines below.

What the words below mean:

- **Today's workout** is the one with a set ticked today. Without one, it is the next unfinished day of the current block.
- It is **done** when every set of every exercise that is not skipped is ticked. It is **planned** while it is not done and the day is not marked Rest day on Foods.
- A **rest day** is a day with no workout planned or done: marked Rest day, no program, or the program finished.
- Protein is **short** while some of the day's target is left. kcal are short while under 90% of the day's target. On a day marked complete, neither is.

The first rule that fits is used:

| # | When | Message | Line under it | Button | Tor |
| --- | --- | --- | --- | --- | --- |
| 1 | A day before today | "Push day is done." if it was, else "ATP was 72." | how that day's ATP compared, and what it asked for, in the past tense | none | proud if done, else awake |
| 2 | 7 PM or later, no workout left to do, nothing short | "Asleep by 10:50 gets you 7:45." | "Training and food are done for today." | none | asleep |
| 3 | Today's workout is done | "Push day is done." and "Load is on aim.", "Load is under aim." or "Load is over aim." | "You have 40 g of protein to go.", else "You have 300 kcal to go.", else "Food is done for today." | Open Foods, while protein or kcal are short | proud |
| 4 | A workout is planned | Go: "ATP is 72. Push day fits." Ease off: "ATP is 48. Go easier on Push day." Rest: "ATP is 30. Rest today." | "That is 9 above your usual.", "That is 6 below your usual." or "That is your usual." | Start workout, or Continue workout once a set is ticked | awake |
| 5 | Any other time, which is a rest day | Go: "Go. Aim for Load 11.5 to 14.5." Ease off: "Ease off. Aim for Load 8 to 11.5." Rest: "Rest. Keep Load under 7." | as in rule 4 | none | awake |

Where a number is missing:

- With no ATP, rules 4 and 5 say "Push day is next." and "No ATP today." (or "Learning your usual."). The line under says why.
- With under 7 days of Load there is no aim: rule 3 says only "Push day is done.", and rule 5 says "ATP says Go."
- With no bedtime to give, rule 2 says "Training and food are done for today." with no line under it.
- "Push day" is the workout's own name in the program. "7:45" is all the sleep tonight needs, with what today's Load adds.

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
6. Paste a meal, and Copy last day.

The plus sheet: search, then four rows. Food, Paste a meal, Copy last day, Weight.

## Train

![Train and the three-dot sheet](today-health/train.png)

- One exercise is open. The others are one line each under "Next".
- The muscle fibre strip at the top has one block per set: striped when done, dashed when not.
- The open exercise shows its note under its name, then last time, then its sets. A done set is one line with a tick. The set to do now has two large fields and the one lime button, "Done, start rest". A set still to come has a dashed line above it.
- The three dots on the exercise open a sheet: the note, then Swap, Skip, Add a set, Remove a set, Rest time, Move up or down, How to do it.
- **The note** is typed by Sergio, stays with the exercise from workout to workout, and shows on the watch.

## Progress

![Progress and sets per muscle](today-health/progress.png)

Progress is one page. There is no Week and Charts switch.

1. This week: seven dishes, each filling as that day's food nears its target.
2. Sets per muscle: how many muscles are short, the first three, and a row that opens all of them.
3. Last 28 days: one row per line (weight, food, ATP, a lift), each with its small line. A tap opens the full chart that exists today.

**Sets per muscle.** For each muscle: its sets this week, the aim, a chip (Short, On target, High), a bar with the aim as a dashed box, and under it how far off it is and when it was last trained. The program file already accepts `muscles`, `volume.target` and `volume.low`. A set counts once it is ticked. A program without them shows no card.

## Watch

![Watch: set with note, the note, Body](today-health/watch.png)

Light look. These go with the simpler workout flows Sergio liked on Dec 24.

- The set screen shows the note under the exercise name. A tap opens it.
- The note screen shows the whole note and "Change it on the iPhone."
- Body shows the Load circle with the aim bracket, Sleep and ATP beside it, and "Load 3.4. Aim 11.5 to 14.5."

`docs/watch-sync.md` must gain the note and the aim before either is built.

## iPad and the website

![iPad mini, upright and sideways](today-health/ipad.png)

![Website on a small laptop](today-health/website-laptop.png)

![Website on a 32 inch monitor](today-health/website-monitor.png)

- iPad upright: the cell lies flat (circles left, message right), then My day beside the health cells.
- iPad sideways: three columns.
- The website has no sleep or heart readings, so it has no Today. It opens on Foods and has Foods, Train and Progress across the top.
- On a large monitor the page is no wider than 1,240 points and is centred.

## The cells and icons

![Every piece](today-health/cells-and-icons.png)

- Tor has three moods: awake, proud and asleep. Tor is on a screen once at most.
- The 16 icons of `docs/body.md` stand. Four are new, in the same hand: weight, paste a meal, copy last day, this week.
- Tab icons: a cell, a flask, two atoms on a bond, a slim DNA twist. The plus has a dotted ring.

## Choices Claude made that Sergio has not been asked about one by one

He approved the pictures as a whole. Ask before building anything here that turns out to matter:

- which six readings show first on Today;
- the words of each message, and the hour "evening" starts;
- that the "things to check" line is now a count on the gear;
- that the website opens on Foods;
- that carbs, fat and the training day or rest day choice sit behind one row on Foods.

## Not in this design

From the earlier study, Sergio did not pick these: tap a number to see its line, "Best yet", barcode scan.
