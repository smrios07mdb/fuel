# A calmer, faster mTOR

A design pass, Dec 29, 2026. Drawings and a short spec. Nothing here is built. All numbers are made up.

Every screen of the iPhone app, the watch app and the widgets was looked at as it is on main. Eight are drawn here, before and after: the ones opened daily that were crowded, said a thing twice, hid the next step or took too many taps.

The look, the names, Tor and the live ATP of pull requests 266 and 267 are unchanged.

## What was found

| # | Screen | The problem | The change | Result |
| --- | --- | --- | --- | --- |
| 1 | Today | The button says "Start workout" and a row under it names the workout. Sleep is on the card and again in My day. Six tall tiles | The button names the workout. My day lists what happened. Health is one card of rows | 140 words to 101. 190 points shorter |
| 2 | Foods | Six "Add" buttons. A usual meal takes a picker | One row for what fits. "Add" logs the usual meal in one tap, with Undo | 106 words to 68. 275 points shorter |
| 3 | Train | As Train opens, the lime button is under the tab bar | Only the set to do now has fields, warm-ups too | The next step is on screen |
| 4 | Focus mode | Five lines of text, two steppers, five buttons and a field around the sets | The same parts as the card on Train. The rest behind three dots | 97 words to 39. Fits one screen |
| 5 | Watch, one exercise | The target line is cut off: "Add 5 lb on…" | The line goes. The boxes hold the target | Boxes at their full 75 points |
| 6 | Watch, rest | "Recharging." and "of 1:46" squeeze the dots into an oval | One line for what comes next | Bigger time, full ring of dots |
| 7 | Watch, Food | The ring fills the screen. Logging a meal starts with a scroll | A small ring beside the numbers | Two meals show. One tap logs |
| 8 | Widgets | The medium widget holds four readings, each with an icon, a name, a number and a unit | Tor larger, Sleep and Load with their bars | 14 words to 6 |

## 1. Today

![Today](01-today.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Start workout" | It does not say which workout | "Start Kitchen day". After the first set: "Continue Kitchen day" |
| My day, the planned workout row | Repeats the button | Removed. My day lists what happened |
| My day, the Sleep row | Opens the same page as Sleep on the card | Removed. The Sleep page has the bed and wake times |
| Health today, six tiles | Names wrap to two lines, and the tiles take 450 points | A: one card of six rows. Name, unit under it, number, chip |
| "so far" on Steps and Burn | | Stays, as the unit line |

**The choice: rows or tiles.** A is recommended. It is shorter, each name fits one line, and the numbers line up to compare. It drops the six icons. B keeps the tiles and their icons and makes only the other changes.

A rest day and a day with the workout done are as now: no button, or "Open Foods".

## 2. Foods

![Foods](02-foods.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Fits what is left", four rows with "Add" | It competes with the next meal's lime "Add", and two of its four rows repeat today's meals | One row, "Fits what is left, 4 foods and meals". A tap opens the same list in a sheet |
| "Add" on a meal with a usual | Opens a picker, so a usual meal takes two taps or more | Logs the usual meal at once, and the message offers Undo. A tap on the row opens the picker |
| "When you have logged all you ate" | Reads the same every day | Removed |

## 3. Train, a workout in progress

![Train](03-train.png)

| Part | Why | What happens |
| --- | --- | --- |
| Warm-up sets, each with two fields | They push "Set 1, now" and the lime button off the screen | One set has fields and the lime button: the one to do now. Warm-ups come first. Every other set is one line with its tick |
| "Warm-up, 2 sets" with minus and plus | Rarely pressed | Behind the three dots of the exercise, with rest time |
| Rest bar, "Go to next" | A fourth button for what a tap on the bar can do | Removed. A tap on the bar's words goes to the next set |

## 4. Focus mode

![Focus mode](04-focus.png)

Focus mode and the card on Train do the same job, and showed different things. After, they hold the same parts.

| Part | Why | What happens |
| --- | --- | --- |
| "Cycle 1 ·" in the top line | The day's sheet has it | Removed |
| "3 sets · 7-11 reps · effort 7 · rest 1:45 min" | The rows show the sets and reps, the timer shows the rest | Removed. Effort moves behind the dots |
| "Last time, Attic block, cycle 4: 25 lb × 9, no weight × 8" | Longer than the card's line | "Last time: 25 lb × 9 and 8", as on the card |
| The target sentence and "Use target" | The second sentence applies only once every set reaches 13 | "Target: 25 lb, more reps than last time." The target sits in the empty fields, muted, and a tick saves it |
| Two "Weight, Reps" headings | Says it twice | One heading |
| Warm-up stepper, rest time, Add set, Remove set, Skip, Swap, the two notes, load step | Rarely pressed | Behind three dots, in the sheet the card already has |

To check in the build: a tick on an empty set must save the muted target, in focus mode and on the card.

## 5. Watch, one exercise

![Watch, one exercise](05-watch-set.png)

The target line goes. It could not be read to its end, and the two boxes already open on the target. The iPhone keeps the sentence. The boxes get the 75 points of the approved design.

## 6. Watch, rest

![Watch, rest](06-watch-rest.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Recharging." | Reads the same every rest | Removed |
| "of 1:46" | The dots show how far the rest is | Removed |
| The oval of dots | | The full ring, with the time at 37 in both cases |
| "Set 2: 45 lb × 7 Change" | It is the way to fix a mistake | Stays |

## 7. Watch, Food

![Watch, Food](07-watch-food.png)

**The choice: ring or bars.** A is recommended. It keeps the approved cell ring at 76 points, with the kcal left inside it. B swaps the ring for the two bars of the Food left widget and of Foods on the iPhone. Both show two meals as Food opens.

## 8. Widgets

![Widgets](08-widgets.png)

**The choice on the medium widget: two readings or four.** A is recommended. Tor grows from 106 to 124 points, and Sleep and Load get the bars they have on Today. Heart rate variability and Burn stay on the large widget and on Today. B keeps all four and only drops the icons.

A holds for both medium widgets. On "Body and food" the right side shows kcal left over its striped bar.

The small widget: Tor grows from 84 to 100 points. "ATP" goes, since Tor is ATP on every screen. The aim is the lime part of the bar. This changes one rule of the widgets: the small one no longer writes the aim as numbers.

The lock screen and the large widget stay as they are.

## The three drawings

Sleep, ATP and Load keep today's drawings here: the mitochondrion, Tor and the heart. New ones are being drawn in their own task. No layout in this pass depends on a drawing's shape, only on its box, so a new drawing of the same size drops in.

| Where | Box, in points |
| --- | --- |
| Today's card | As built. This pass does not change the card above its button |
| Medium widget, A | Tor in a box 124 wide. Sleep and Load are a name, a number and a bar, with no drawing |
| Medium widget, B | Tor in a box 106 wide, as now |
| Small widget | Tor in a box 100 wide |
| Large widget, lock screen, watch Body and face | Not changed |

## Light and dark, and each size

| Where | Light | Dark |
| --- | --- | --- |
| iPhone app | Drawn at 390 points wide | The app is light only today. Today and Foods are drawn in dark as a sketch, with the colours the widgets use. Dark for the whole app is its own build and is not in the tasks below |
| Watch | The Light look | The Black look. Both drawn, at 211 by 257 points, the Apple Watch Ultra |
| Widgets | The violet cell | The same: the cell does not change in dark |

iPad and wide screens keep their two columns. Each change is inside a card, so the columns hold the same cards as now. The website has no Today, so it gets the Foods, Train and focus changes only.

## The older request

The task "Take the clutter off mTOR's screens" of Dec 25 was drawn in `docs/declutter.md` and built in pull requests 162 to 167. One point of its brief was left open: with no sentence on the card, the button must say which workout is next. Screen 1 covers it.

## Looked at and left alone

Progress, Settings, the plus sheet, Saved foods, the pages opened from Today, the large widget, the lock screen, and on the watch: Body, Log weight, Meal logged, Today's workout, the workout list, Done, End workout and Settings. Each already answers one question, or was cleaned on Dec 26. The watch's Body screen is settled in pull request 266.

Two things seen and not drawn:

- The watch's Settings screen holds the live ATP's three parts. They belong with Body. Pull request 266 owns those screens, so this waits for it.
- Train has two ways to do one workout, the card and focus mode. After screens 3 and 4 they differ only in size. Whether to keep both is a later question.

## Build tasks, in order

Each waits for a yes on its screen and, where there is one, the choice. Tasks 1, 2 and 3 share no file. 4 follows 3. 5 to 7 are Swift and share no file with 1 to 4.

| # | Task | Changes | Size |
| --- | --- | --- | --- |
| 1 | Today: the button's name, My day, Health as rows | `page/today.js`, `page/today.css`, `docs/today-health.md`, tests | 90 minutes |
| 2 | Foods: one row for what fits, one-tap "Add" with Undo | `page/foods.js`, tests | 90 minutes |
| 3 | Train: one set with fields, warm-ups in line, the rest bar | `page/train.js`, `page/train.css`, tests | 120 minutes |
| 4 | Focus mode: the card's parts, the rest behind three dots | `page/train.js`, `page/train.css`, tests | 90 minutes |
| 5 | Watch: one exercise and rest | `apple/Watch/Training/SetScreen.swift`, `apple/Watch/Workout/RestScreen.swift`, `docs/watch-flows.md` and its pictures | 60 minutes |
| 6 | Watch: Food | `apple/Watch/Food/FoodScreen.swift`, `docs/watch-look.md` and its pictures | 60 minutes |
| 7 | Widgets: medium and small | `apple/PhoneWidget/Views.swift`, `docs/widgets.md`, `docs/widgets/built` | 90 minutes |

No task changes a rule of food or training, so nothing changes in FuelCore or in what the phone sends the watch.

## How the pictures were made

`source/draw.cjs` opens the app from this repo on the made-up phone of `test/browser` and takes each iPhone "before" from it. For "after" it makes the changes on the open page (`source/edits.js`) and takes the picture again. So "before" is the app as built, and "after" is the same screen changed.

The watch's "before" pictures are the ones in `docs/look-culture/built/watch`, drawn from the watch's own views. The watch's "after" pictures and all widget pictures are drawings (`source/art.js`), laid out from the Swift code. They are not from a watch or an iPhone.

Chromium took the pictures, not Safari, so a line may wrap a word earlier or later than on the iPhone. Word counts are the words a person can see on the screen.
