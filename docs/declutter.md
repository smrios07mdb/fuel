# Taking the clutter off mTOR's screens

A design pass, Dec 26, 2026. Nothing here is built. It proposes what to take off each screen, with a picture of every screen before and after. All numbers are made up.

It was asked for on Dec 25, about Today: "This is unnecessary and cluttery. Let's do a UI UX pass for things like these once we have built all the screens for vitals." Three things were circled: the sentences on the purple card ("ATP is 84. Push #2 fits. That is 20 above your usual."), the "GO" chip under Tor on the medium widget, and the row of numbers under the three drawings.

The screens are the ones on the branch of pull request 160, which holds the pages behind Today's cards and their iPad layout.

## The rules used

A part of a screen goes, gets shorter or moves when one of these holds:

1. **It repeats.** The same fact is already on the screen, as a number, a drawing or a button.
2. **Nothing can be done about it.** It explains how a number is made, and reads the same every day.
3. **It can wait.** It matters once, or rarely, so it sits behind one tap.

These always stay: warnings, undo, empty states, and any sentence that changes what you would do today.

No new boxes and no coloured accent boxes are added. Text stays at 16 or more, units and chips at 14. The look is unchanged: cells, Tor, the fonts, the icons.

## What Sergio chose, Dec 26

After seeing the first drawings: "Build them all, but: put sleep, atp, load at the top and one version without them. No need for the kitchen days text and similar, make it clean. [...] I like bars for sleep and load. I don't want any text below the 3 icons related to go workout rest day, etc. Not needed."

So the card is drawn in two versions, and one of them is still to be picked:

- **Names on top.** "Sleep", "ATP" and "Load" stand above their drawings, each with its arrow.
- **No names.** The drawings alone. One thing is lost with the names: the small arrow that shows each drawing opens a page. The drawings still open them.

In both: a bar under Sleep and a bar under Load, nothing under ATP, no sentence about the day, and a button that reads "Start workout".

## The three things that were circled

### 1. The sentences on the purple card

![Today before and after](declutter/01-today.png)

| Part | Why it goes | What happens |
| --- | --- | --- |
| "ATP is 72." | Repeats the number on Tor, right above it | Removed |
| "Kitchen day fits." | Repeats the button under it | Removed. The workout's name is in My day, right under the card |
| "That is 9 above your usual." | Nothing to do about it | Removed. The ATP page already says it |
| "Go easier on Kitchen day.", "Rest today.", "Go. Aim for Load 11.5 to 14.5.", "Kitchen day is done. Load is on aim." | Tor's colour and eyes say the band, and the Load bar shows the aim | Removed |

The card on every kind of day:

![The card on other days](declutter/03-today-states.png)

| Day | The card says | Button |
| --- | --- | --- |
| Go, workout planned | nothing | lime "Start workout" |
| Workout started | nothing | lime "Continue workout" |
| Ease off, workout planned | nothing. Tor is yellow, eyes half shut | lime "Start workout" |
| Rest, workout planned | nothing. Tor is coral, eyes shut | plain "Start workout" |
| A rest day in the program | nothing | none |
| After the workout | nothing | "Open Foods" while food is left to eat, as now |
| No reading | "No readings yet." and "Wear your watch to bed and through the day." | lime "Start workout" |
| Learning, not connected, could not be worked out | as now: each is an empty state or a fault, not a word about the day | as now |

Two things here are Claude's reading and worth a look:

- **"No readings yet" stays.** It is not about Go, the workout or a rest day. Without it the card would be three empty drawings and no reason.
- **On a day that says Rest the button is plain, not lime.** Today it is lime, so the card would show a sleeping coral Tor over a lime "Start workout".

### 2. "Go"

Tor already says the band twice without a word: by colour (lime, yellow, coral) and by its eyes (open, half shut, shut).

| Where | Now | Proposed |
| --- | --- | --- |
| Today, under ATP | "Go", "Ease off" or "Rest" | Nothing |
| Medium widget | Sticker in every band | No sticker on Go. "EASE OFF" and "REST" stay |
| Small widget | Sticker in every band | The same |
| Large widget | The word under ATP, a sentence and a sticker | No word, no sentence. Sticker only for Ease off and Rest |
| Watch, Body | A lime block that starts with "Go" | No block on Go (see the watch below) |
| Lock screen | "ATP 72, Go" | Unchanged. It has one colour, so the word is the only sign |

The widgets keep the Ease off and Rest stickers, which Today no longer writes. That is on purpose: a widget is read from the Home Screen at a glance and small, where Tor's eyes are a few points wide. Say so if the stickers should go too.

![Medium widget](declutter/17-widget-medium.png)
![Small widget](declutter/19-widget-small.png)

### 3. The row under the three drawings

Three shapes were drawn. **Bars were chosen.**

![Three shapes for the row](declutter/02-the-row.png)

- **Sleep:** the bar is the hours asleep against the hours needed, with "7:42 of 8:00" under it.
- **Load:** the track runs 0 to 21. The lime part is today's aim, the mark is the Load so far, with "aim 11.5–14.5" under it.
- **ATP:** nothing.

## Every screen

Words are the words a person can see on the whole screen, counted by the script.

### iPhone

| Screen | Before | After | Picture |
| --- | --- | --- | --- |
| Today | 118 | 86 with names, 83 without | [01](declutter/01-today.png) |
| ATP | 167 | 103 | [04](declutter/04-atp.png) |
| Sleep | 227 | 158 | [05](declutter/05-sleep.png) |
| Load | 258 | 149 | [06](declutter/06-load.png) |
| A health reading | 215 | 140 | [07](declutter/07-reading.png) |
| A workout | 120 | 99 | [07b](declutter/07b-workout.png) |
| Foods | 110 | 99 | [08](declutter/08-foods.png) |
| Saved foods | 364 | 344 | [09](declutter/09-saved-foods.png) |
| Train | 84 | 76 | [10](declutter/10-train.png) |
| Progress | 87 | 69 | [11](declutter/11-progress.png) |
| Day by day | 165 | 122 | [12](declutter/12-day-by-day.png) |
| Weight | 233 | 173 | [13](declutter/13-weight.png) |
| Settings | 95 | 92 | [14](declutter/14-settings.png) |
| Settings, Apple Health | 135 | 61 | [15](declutter/15-apple-health.png) |
| Settings, Backup | 110 | 38 | [16](declutter/16-backup.png) |

**Today.** Besides the card:

| Part | Rule | What happens |
| --- | --- | --- |
| My day, Sleep row: "7:42 h" on the right | Repeats the card's Sleep bar | Removed. The row keeps the bed and wake times |
| Health today: "4 above usual", six times | Repeats "usual" six times | Chips read "▲ 4", "▼ 3", "Same", as on the large widget. The heading reads "Health today, against usual" |
| "How ATP is worked out" row | Repeats: it opens the same page as Tor | Removed from Today. It becomes the last row of the ATP page |
| "Day by day" under "This week" | Nothing to do | Removed |
| The count on the gear | A warning | Stays |

**ATP, Sleep, Load, a reading, a workout.** One pattern on all of them: what a score means and how it is made moves to one closed row at the foot of the page.

| Page | Part | Rule | What happens |
| --- | --- | --- | --- |
| All four score pages | The sentence under the title ("ATP is how recovered your body is today, 0 to 100...") | Nothing to do, same every day | Moves into the closed row at the foot: "How ATP is worked out", "How Sleep is worked out", "How Load is worked out", "What heart rate variability is" |
| ATP | "It comes from your watch." | Repeats the line under it | Removed. "Open mTOR on the watch." stays |
| ATP | "The chips are points against a usual night..." | Nothing to do | Moves into "How ATP is worked out" |
| ATP | "Strength training brought 11.2. You are inside the range, so anything more is a choice." | Repeats My day | "You are inside the range." |
| ATP | "For 7:45 of sleep before your usual 6:45 AM. Today's Load adds 10 minutes." | Can wait: the Sleep page has the sum | "For 7:45 of sleep." |
| Sleep | "Normal for you is 76 to 88." | Nothing to do | Removed from the top card |
| Sleep | "Hours asleep against the hours you needed." | Explains a bar that its heading already names | Removed |
| Sleep | "Stages show when your watch recorded them. They are not in the score." | Shorter | "Stages are not in the score." |
| Sleep | The card "Why you needed 8:00" | Can wait | Closed to one row with the same name |
| Sleep | "That gives you the 8:00 you need before your usual 6:45 AM wake." | Repeats the top card | Removed |
| Load | "Shares of the day's effort. Loads do not add up..." | Nothing to do | Moves into "How Load is worked out" |
| Load | The card "Why the aim is 11.5 to 14.5" | Can wait | Closed to one row with the same name |
| Load | "Each point above your usual, 11.6, adds 6 minutes to tonight's sleep need." | Can wait: the Sleep page has it | Removed |
| A reading | "Your usual is 58 ms. Half of your last 30 nights were between 53 and 64 ms." | Shorter | "Usual 58 ms. Normal 53 to 64." |
| A reading | What moved it: "After days like it: 9 ms higher, 9 days against 21." | Repeats the chip beside it | Each row keeps its fact ("Load 6.8, usual 11.6.") and its chip. "A pattern from the 30 days before, not proof." stays |
| A reading | "Aim for Load 11.5 to 14.5." and "Be asleep by 10:50 PM to keep it up." | Repeat Today and ATP | Removed. The heading of "What you can do" and "How ATP uses this reading" stay |
| A workout | "Load came from heart rate, which covered all 35 minutes." | Nothing to do | Shown only when minutes are missing, which is a warning |
| A workout | "Today's Load is 12.6, inside your aim of 11.5 to 14.5." | Repeats Today | Removed |

Kept on these pages: every heading that sums up its card, the charts and their keys, "What you can do", and every "Wear your watch" line.

**Foods.**

| Part | Rule | What happens |
| --- | --- | --- |
| "One bead is 10 g." | Same every day | Removed |
| "Paste a meal" and "Copy last day" at the foot | Repeat the plus button's sheet | Removed. "Usual days" and "Mark day complete" stay |
| Carbs and fat (behind its row) | | No change |

**Saved foods.**

| Part | Rule | What happens |
| --- | --- | --- |
| A "generic" chip on every row | Repeats the line "15 of 15 ingredients use generic or estimated macros" | No chips while all are generic. When only some are, the chips stay |
| "Add ingredient", "+ Recipe", "Search USDA" | Can wait | One "Add" button that opens the three |

**The add sheet** (the plus button). No change: four rows, each one thing to do.

**Train.**

| Part | Rule | What happens |
| --- | --- | --- |
| "35% of 25 lb" under each warm-up set | Explains the number in the box beside it | Removed |
| The note chip, "Last time", the set boxes, "Done, start rest", "Next" | | No change |

**Progress.**

| Part | Rule | What happens |
| --- | --- | --- |
| "A dish fills as you eat toward the day's target." | Same every day | Removed |
| "The dashed box is your aim." | Each row already says "aim 6 or more" | Removed |
| "Short" chip on each muscle | Repeats the heading "2 muscles are short" | Removed, here and on Sets per muscle |
| Day by day: "no complete days" | Repeats the line at the top | Removed |
| Day by day: "— of 2,600" on days to come | Nothing to read yet | The empty bar alone |
| Day by day, Pace: rows that hold only a dash | Nothing to read | Hidden until they have a value |
| Day by day: "Scale pace swings with water. Judge it across 2 to 3 weeks, not one. Implied pace needs..." | Shorter | "Judge pace across 2 to 3 weeks, not one." |
| Weight: "Your weight is down 0.9 lb a week over the 28 days to Jan 15." | Repeats the pink card under it and the chart's title | Removed |
| Weight, Goal: "7-day average" and "Trend, 28 days" | Repeat the pink card | Removed. "To go" and "Goal date at trend" stay |
| Weight, Goal: "Goal date at plan pace —" | Nothing to read | Hidden until it has a value |
| Weight: "7-day averages and 28-day trends to Jan 15", "To chart body fat, pick it above the weight chart." | Same every day | Removed |
| Weight: "Scale body fat moves with water. Weigh at the same time each morning..." | Changes what you do | Stays |
| Food, Lifts, the ATP chart, Sets per muscle | | No change beyond the "Short" chip |

**Settings.**

| Part | Rule | What happens |
| --- | --- | --- |
| "Never backed up" chip on the Backup row | Repeats "No backup yet." at the top | Removed while the top card shows |
| Apple Health: three paragraphs on what is read and written | Same every day | One closed row, "What mTOR reads and writes" |
| Backup: "Bring in old data" button | Repeats its own row in Settings, and the two were mixed up before | Removed |
| Backup: four paragraphs | Same every day | "Keep this file private." stays. The rest in one closed row, "How backups work" |
| Daily targets, Profile, Log by chat, USDA food search, Training program, Bring in old data | | No change: each is a form, read when it is being filled |

### Widgets

Drawn here from `apple/PhoneWidget/Views.swift` and the pictures in `docs/widgets/built`, with the page's own Tor, mitochondrion and heart. They are not taken from an iPhone.

| Widget | What happens | Picture |
| --- | --- | --- |
| Medium, both kinds | No sticker on Go | [17](declutter/17-widget-medium.png) |
| Small, ATP | No sticker on Go | [19](declutter/19-widget-small.png) |
| Large | The same card as Today: names on top (or none, once picked), a bar under Sleep and Load, no word under ATP, no sentence, no sticker on Go. The cell can then be lower, which the build settles on a real iPhone | [18](declutter/18-widget-large.png) |
| Small, food left | No change | |
| Lock screen | No change | |

![Large widget](declutter/18-widget-large.png)

### Watch

Drawn from `apple/Watch/Body/BodyPage.swift` and `docs/tor-everywhere/built/watch.png`, in the Light look.

![Watch, Body](declutter/20-watch-body.png)

| Part | Rule | What happens |
| --- | --- | --- |
| "Load 12.6." before the aim | Repeats the heart above it | "Aim 11.5 to 14.5" |
| The lime block: "Go" | Repeats Tor | Removed on Go. On Ease off and Rest the block stays, as a warning |
| The lime block: "7-day HRV up" | Nothing to do | Removed. The phone's ATP page has it |
| The lime block: "This morning 72" | Tor shows the live number, so this is the only place the morning's is | Stays, as one plain line |
| HRV and Rest HR tiles | | Now in view without scrolling |
| "No ATP today", "Learning your usual", "Update mTOR", the yellow warning | Empty states and warnings | Stay |

Food, Meal logged, Log weight, Today's workout, the set, rest, swap, finish and Settings screens: no change. Each is already one or two lines and a button, and the workout flows were redrawn on Dec 24.

Watch face parts: no change. They hold a drawing and a number.

## The same drawing for each score

| Score | Today | Large widget | Medium widget | Small widget | Lock screen | Watch, Body | Watch face |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sleep | Mitochondrion, score inside | Mitochondrion, score inside | Icon and hours, no score | not shown | not shown | Mitochondrion, score inside | Mitochondrion |
| ATP | Tor, number inside | Tor | Tor | Tor | Tor, one colour | Tor, live number | Tor |
| Load | Heart, number inside, aim marks | Heart | Icon, number and aim | Number and aim as text | Number and aim as text | Heart | Heart |

The drawings match wherever a score is drawn. Two things differ, and both are worth a decision rather than a quiet change:

- **The medium widget shows hours of sleep, not the Sleep score.** It is the only place where "Sleep" is not the score. It was approved that way on Dec 24, so it is left alone here.
- **The band was written four different ways** (plain word on Today, sticker on widgets, lime block on the watch, word in a sentence on the lock screen). After this pass it is one rule: no word on Go, a sticker or block for Ease off and Rest, and the plain word only on the one-colour lock screen.

## Build tasks, if this is approved

All of them wait until pull requests 158, 159 and 160 are merged, since they change the same pages. Tasks 1 to 4 change `index.html`, so they run one after the other.

| # | Task | Changes | Size |
| --- | --- | --- | --- |
| 1 | Today: the card with bars and no sentence, the chips | `todayMessage`, `cellCard`, `cellDials`, My day, Health today chips, the links card; the table in `docs/today-health.md`; page and browser tests | 120 minutes |
| 2 | The pages behind Today | The closed rows at the foot of ATP, Sleep, Load and the readings; the two cards that close; shorter lines; `docs/today-pages.md`; tests | 150 minutes |
| 3 | Foods, Train and Progress | The lines and chips listed above; the one "Add" button on Saved foods; tests | 120 minutes |
| 4 | Settings | The Backup chip, the two closed rows, the Backup button | 60 minutes |
| 5 | Widgets | Sticker only for Ease off and Rest; the large widget's names, bars and no sentence; `docs/widgets.md` and its pictures. Swift, so its pictures need a Mac | 90 minutes |
| 6 | Watch, Body | The aim line, the morning line, no block on Go; `BodyFace` in FuelCore and its tests. Swift | 90 minutes |

Tasks 5 and 6 share no file with 1 to 4.

## How the pictures were made

`docs/declutter/source/draw.cjs` opens the app from this repo on the made-up phone of `test/browser`, and takes each "before" picture from it. For "after" it makes the changes above on the open page (`edits.js`) and takes the picture again. So the "before" pictures are the app as built, and the "after" pictures are the same screen with words taken off, not a new drawing. The word counts are in `source/words.json`.

Two limits:

- The widgets and the watch are drawn (`apple.js`), since they only run on a Mac.
- Chromium took the pictures, not Safari, so a line may wrap a word earlier or later than on the iPhone.
