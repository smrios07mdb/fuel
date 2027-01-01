# Today is health, food is behind Foods

Sergio approved these screens on Dec 24, 2026 at 8:44 AM Eastern ("Use these"). Today, Foods, the plus sheet and Train are built, and so are the other phone screens, with their pictures in `docs/look-culture/built`.

His words, the same morning: "Let's leave today for today and just health metrics, similar to whoop, move food for behind food. Make the cells and icons." Before that: "the app right now feels a bit too cluttered", and "do a readability and design best practices pass. Some things are hard to read."

Every meal, exercise and number in the pictures is made up.

`docs/today-health/source/gen.py` draws every picture and holds the exact shapes, sizes and SVG paths. Read it before you build a piece.

**The second score is shown as "ATP" on every screen.** "Ready" in older briefs and pictures means ATP. The data and the code keep the name `ready`. Sergio chose the name on Dec 24, 2026. The words Go, Ease off and Rest stay. "How ATP is worked out" opens with one line: "ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on."

**Tor shows ATP, in place of the ATP circle, on every screen.** Sergio chose this on Dec 25, 2026 at 9:16 AM Eastern ("Use Tor everywhere"), after seeing the pictures in `tor-everywhere/`. "Tor is the ATP score" below has the rules. The older design pictures here still show the circle and the small Tor beside the message.

**Sleep, ATP and Load are three cells.** Sergio picked on Dec 29 and 30, 2026 (`docs/three-cells.md`): Sleep is a bean asleep in a nightcap, blue on a good night; ATP stays Tor, in lime, with arms; Load is a cell like Tor that lifts a barbell, in a colour he chooses in Settings. Medium is half full, pale above and the good colour below, and bad is red on every cell, Tor too, who melts. The finish is plain: one flat colour inside the line. The scores card takes the card he chooses in Settings: Night blue, Soft light, Sunshine or Violet. "Sleep is a cell asleep" and "Load is a cell with a barbell" below have the rules. They win over the mitochondrion and the heart. Today, the pages that open from Sleep, ATP and Load, the iPhone widgets and the watch draw the three cells (`docs/three-cells.md`, "The pages behind the cells"). Nothing draws the mitochondrion or the heart any more.

**Sleep is a mitochondrion, in place of its circle.** Sergio chose the mitochondrion on Dec 25, 2026 at 9:58 AM Eastern ("F. The textbook bean"). "Sleep is a mitochondrion" below has the rules it had. The cell asleep took its place on Dec 30, 2026, on Today, on the page that opens from Sleep, on the large iPhone widget and on the watch's Body screen (`docs/three-cells.md`). Every picture made before, the ones with Tor too, shows the two circles.

**Load is a heart, with its number inside.** Sergio chose this on Dec 25, 2026 at 1:19 PM Eastern ("Do the heart and the over limit should be red"), and at 1:41 PM that it replaces three looks that took turns by the day, and the setting that picked one. "Load is a heart" below has the rules it had. The cell with a barbell took its place on Dec 30, 2026, on Today, on the page that opens from Load, on the iPhone widgets, on the watch's Body screen and on the round face part (`docs/three-cells.md`). The "Load look" setting is gone from the iPhone and the watch. Pictures made before still show circles, or those three looks. For Load, the heart wins over them.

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

The rest of those screens stays, with the protein beads, the muscle fibre blocks, "Recharging." (gone from the watch's rest screen since Dec 29, 2026) and the dozing Tor on empty screens. The Tor with crossed eyes and a plaster stays on "mTOR did not open". Sergio chose this on Dec 24, 2026: "Let's add the crossed eyes so we know when something is wrong". `docs/look-culture/screens/source/screens.py` draws it.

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

1. **The cell.** The card, on the ground chosen in Settings (Night blue on a new install), has a slightly uneven wall and a dotted membrane just inside it. In it: Sleep as a cell asleep, Tor with the ATP score, Load as a cell with a barbell, each with its name above it, a bar under Sleep and under Load, and at most one button. It has no sentence about the day.
2. **My day.** What happened: one row for each walk and workout. Sleep has no row, since it is on the cell. Today's planned workout, while not done, has a row only while the cell's button does not open it: before Apple Health is connected, over "Try again", and while the day is read with no card. The row has a dashed line above it and the chip "Not done yet", and then stands for the watch's record of that workout. Without the row, the watch's record shows, with its Load.
3. **Health today.** One card of rows: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn. Each row has the name with its unit under it ("so far" for today's steps and burn), the number, and a chip that says how far it is from the usual: the heading reads "Health today, against usual". "Edit" opens one list to drag: which readings show, and in what order. With no reading or no usual, "nothing yet" is said once ("The readings", below).
4. One row: "Last 7 days". ATP opens from Tor.

The button's name, My day and the rows are Sergio's approval of Dec 29, 2026 (`design/dec29-calmer`, screen 1, choice A). Pictures made before show tiles, a Sleep row and "Start workout".

The names on top, the bars and the card with no sentence are Sergio's choice of Dec 26, 2026 (`declutter.md`): "Names at the top", "I like bars for sleep and load" and "I don't want any text below the 3 icons related to go workout rest day, etc." Pictures made before show the names under the drawings and a message.

![Today as built, on a Go day, on a day that says Rest, on a rest day in the program and with no readings](declutter/built/today.png)

No food eaten is on Today: no kcal eaten, no protein meters and no meal rows. Burn is in kcal, but it is what the body used. After a workout the card's button opens Foods while protein or kcal are short.

The gear carries a count when something needs a look (a day left open, Apple Health not connected, no backup yet). The list is in Settings. Today has no line for it.

### The circles

![Today with the three drawings](cell-looks/3-today.png)

There are no circles any more: each score is a piece of a cell, and the next three parts have their rules. Where a rule here or in another file still says "circle" for Sleep or Load, it means the drawing.

- Sleep fills to its score out of 100, and Load to its score out of 21. The older pictures draw Load out of 10.
- The aim is the "Load to aim for" range in `docs/body.md`. On Today the bar under Load marks it in Load's colour, and the words "aim 11.5–14.5" stand under that bar, with a short dash as in the widgets, because "aim 11.5 to 14.5" nearly reaches the edge of the card. An aim from nothing reads "aim 0–10.5", not "aim under 10.5". With under 7 days of Load there is no bar and no aim line. Nothing draws the heart since Dec 30, 2026: the page that opens from Load draws the Load cell, as Today and the watch do.
- All three drawings are 96 wide on Today, on one line, in a row 104 high.
- The name stands above each drawing, with the small arrow that says it opens.
- Under Sleep: a bar, the hours asleep against the hours needed, with "7:42 of 8:00" under it. While the app has not sent the hours needed there is no bar, only "7:42 h".
- Under Load: a track from 0 to 21 with today's aim in Load's chosen colour and a mark at the Load so far, then the aim. With no aim there is nothing. The bar under Sleep has the colour of the Sleep cell: blue, also on a medium night, or red.
- Under ATP: nothing. Tor's colour and eyes say Go, Ease off or Rest, and VoiceOver says the word.
- VoiceOver says the same words as before, "to" in the aim included. Each drawing now opens a page, and VoiceOver adds "Open" with its name (`today-pages.md`).

As built, on made-up data:

![The cell early in the day, inside the aim, over it, over on a Rest day, with no score and with no aim](today-health/built/sleep-and-load.png)

![The heart through the day with an aim, on a Rest day and with none, and Sleep through the scores](today-health/built/heart.png)

- With no score, Today's Load cell is the dim body on Night blue, with a dashed line, two dashes, collars only and no lines. On a light card it is white with a dashed ink line. The bar under it still gives the aim, when there is one. The page that opens from Load draws the same cell.
- On a phone under about 390 wide the three drawings are a little narrower than 96, so that they stay apart.
- On a phone about 320 wide, a long aim can take a second line.

### Tor is the ATP score

![Today with Tor](tor-everywhere/2-iphone-today.png)

![How Tor changes](tor-everywhere/3-iphone-states.png)

![ATP opened, the week and the icon](tor-everywhere/4-iphone-more.png)

[Every place, now and with Tor](tor-everywhere/1-the-idea.png). `tor` in `tor-everywhere/source/gen.py` holds the shapes, in a box of 56. They are the ones of the round watch face part (`docs/body.md`, "Watch").

- Tor's body says the ATP word: lime for Go, half full of lime for Ease off, red and melted for Rest (`docs/three-cells.md`, "A bad Tor"), on every screen: Today's scores card, ATP opened, the charts, the iPhone widgets and the watch. Until Dec 30, 2026 he was sun and coral on ATP opened and in the charts. The number is ink, inside, with no % sign. No ring, and no mouth where there is a number.
- The eyes say the same as the body: open for Go, half covered by a heavy lid for Ease off, round and tired with a line under each for Rest.
- **While there is a live number, Today's Tor and the one on ATP opened show it**, in the four ranges it has on the watch (`docs/body.md`, "The four ranges of the live number"). Sergio chose this on Jan 1, 2027, with the morning number in a line of its own (`docs/design/jan01-live-atp-iphone`, "B"). The rules of colour, eyes and arms below then go by the live number's range, never by the morning band. See "The live number on Today" below.
- The widgets show the live number by the same rules: `docs/widgets.md`.
- With no live number, Tor shows the morning ATP in its three bands, as the rules below say. That is so on a day with none yet, on a day before today, in the charts and in the Week view.
- On Today's scores card, on ATP opened and on the iPhone widgets Tor has arms all day, in the pose of his level: flexing on Go, hands on his hips on Ease off, lying on the ground on Rest. Once the day's Load is inside its aim he has happy eyes, never on Rest (`docs/three-cells.md`, "Tor's arms"). In the charts he is 26 wide and has no arms. The watch draws none either.
- With no score: a dashed line, eyes shut with a small z, two dashes and no arms. On Today's scores card and on ATP opened he is the dim body on Night blue, and white with an ink line on the other three cards.
- On violet and on paper there is a 2 px ink line round Tor. On black there is none.
- Tor is 96 wide on Today, as Sleep and Load are, and 112 on ATP opened, as Sleep and Load are on their pages. A tap opens ATP, as on the circle. VoiceOver says the same words as before.
- The small Tor that stood beside the message is gone, so Tor is on the screen once. The evening has no sleeping Tor any more: the eyes follow the score all day.
- **The week.** Each day of the Week view is a small Tor, 26 wide, in its colour, with the number above it. Month and 6 months keep their dots: a mark there is 10 to 12 px wide.
- **The icon.** Tor with a small mouth and no number is the ATP icon, on Progress. It replaces the mTOR switch.

As built, on made-up data:

- Today: [in the morning](today-health/built/today-morning.png), [after training](today-health/built/today-after-training.png) and [in the evening](today-health/built/today-evening.png).
- [Every state of Tor](today-health/built/tor-states.png): Go, Ease off, Rest, flexed, 100, no score and a past day.
- [ATP opened](today-health/built/atp.png), [the week](today-health/built/week.png) and [Progress](today-health/built/progress.png).
- iPad: [upright](today-health/built/wide-ipad-upright.png) and [sideways](today-health/built/wide-ipad-sideways.png).

### The live number on Today

Picked on Jan 1, 2027 (`docs/design/jan01-live-atp-iphone`). The number is the one the app hands the page as `liveNow` (`docs/watch-sync.md`, "Live ATP on the iPhone"), before it is rounded (`shown`), with the word of its range (`band`). It is mTOR's own estimate, and no screen calls it anything else.

| Range | Shown | Tor | Arms |
| --- | --- | --- | --- |
| Charged | 75 to 100 | lime, eyes open, a spark on each side of them | flexing |
| Steady | 45 to 74 | lime, eyes open | flexing |
| Low | 15 to 44 | half full of lime, eyes half covered | hands on his hips |
| Empty | 0 to 14 | red and melted, tired eyes | on the ground |

- Once the day's Load is inside its aim Tor has happy eyes in Charged and Steady. In Low and Empty his eyes go on saying the range.
- **The morning number has a line of its own** under the three cells: "This morning 72". Before it is a dot, 10 points wide with a line round it in the colour of the text, in the colour Tor had in the morning, and white above lime after an Ease off morning, in an ink ring. No word is written beside it.
- When Tor has another level than the morning had (Go, Ease off or Rest), the line says so: "This morning 48, which sets the aim".
- **The aim, its bar, the Load cell and the button stay the morning's.** So after a Rest morning the button is plain under a lime Tor.
- **A number an hour old or more** stays in Tor, who loses his colour: the dim body on Night blue, white on the other three cards, eyes shut, no arms. The line gives its time: "From 9:40 AM. This morning 72". One cut-off, `LIVE_FRESH` in `page/today.js`. The page is drawn again when a number turns old while it is open.
- **With none yet today** the card is as on any morning: Tor shows the morning number in its band, with no sparks and no line.
- **With no morning ATP** there is no live number either: the dashed Tor and the card's message.
- Past midnight the day goes on, with its live number and its morning line (`docs/body.md`, "Past midnight").
- While the last scores are those of a day before ("When a score is missing"), Tor shows that day's morning number: a live number is never set beside another day's.
- VoiceOver says both numbers with their words: "ATP 64 now, Steady, this morning 72, Go", and of an old one "ATP was 64 at 9:40 AM, this morning 72, Go".

### Sleep is a cell asleep

Picked on Dec 29, 2026. Built on the iPhone widgets and the watch's Body screen, and not yet on Today. `docs/three-cells.md` has the pictures, and `sleep_cell` in `three-cells/source/barbell.py` the shapes, in a box of 56.

![Sleep in every range](three-cells/settled/2-sleep.png)

**The finish is plain and the colours are named values**: `docs/three-cells.md`, "Every colour, in one place". Take every colour from there. Load's colour and the card are two choices in Settings, five and four, and all 20 pairs must stay readable ("The two choices" there).

A bean lying down, as tall as Tor, in a white nightcap, in one flat colour, with Tor's eyes and his number inside, with no % sign. The number, the eyes and the sparks are ink on every colour.

| Sleep score | Colour | Sleep says it too |
| --- | --- | --- |
| Good, 75 and up | blue | asleep, with two sparks |
| Good, 67 to 74 | blue | asleep |
| Medium, 34 to 66 | half full of blue | eyes half covered by a heavy lid |
| Bad, 33 and under | red | wide awake, with bags |

- Good is 67 and up, medium 34 to 66, bad 33 and under: Whoop's steps, chosen by Sergio on Dec 29, 2026. 75 is only a step in the drawing, inside good. Tor's live ATP keeps its own ranges (`docs/body.md`). How the Sleep score is worked out does not change.
- The sleeper is never Tor Empty, old or dim: a sleeper with shut eyes is never red, and only Tor has the z. The cap stays in every state.
- An old score, which only the watch shows: Tor's dim body (#1B1638, line and number #8C84B8). The number stays.
- With no score: a white body with a dashed line, and two dashes.
- On Soft light, on Sunshine and on a light ground there is an ink line round the bean and the cap. On Night blue the bean's line is light, `#F1ECFF`, and the cap keeps its ink line. On black there is none.
- In one colour, on the Lock Screen, a tinted or clear Home Screen and a tinted watch face: the body is that colour at 36%, flat, with white eyes and number. The eyes and the sparks say the range.
- The bar under Sleep takes the cell's colour, in place of pink.
- The Sleep icon (the cells that carry a reading's name) does not change.

### Load is a cell with a barbell

Picked on Dec 29, 2026. Built on the iPhone widgets, the watch's Body screen and the round watch face part, and not yet on Today. `docs/three-cells.md` has the pictures and what changed from the drawing Sergio picked from. `load_cell` in `three-cells/source/barbell.py` holds the shapes, in a box of 56. It is the same cell on the iPhone, its widgets, the watch's Body screen and the round watch face part.

![Load in every state](three-cells/settled/1-load.png)

A cell like Tor: his height, his line, his eyes and his number, in one flat colour. Its colour is the one chosen in Settings: Grape, Jade, Spring green, Sunny or Turquoise, from `docs/three-cells.md`. A barbell rests across its chest, between the eyes and the number.

| Load | Colour | Eyes | Barbell |
| --- | --- | --- | --- |
| Under the aim | a pale tint of its colour, filled with the colour from the foot | open | small plates |
| Inside | its chosen colour | happy | large plates |
| Over | red | shut tight, with a sweat drop | one more plate a side, and the bar bends |
| No aim | lilac | open | collars only |

- **Under the aim the cell fills from the foot.** The foot is 0, and the fill reaches the lower lines as Load reaches the aim's low end. From there the whole cell has its colour. The edge of the fill is level.
- **Two ink lines on each side of the cell**, across its wall, are fixed marks. They stand in the same place at every aim, under the plates and beside the number. The fill runs up to the lower pair, and the upper pair stands for no value. They do not show where today's aim is: the bar under Load does. Sergio said yes to this on Dec 29, 2026 (`docs/three-cells.md`).
- Load and the aim are compared as they show, with one decimal. A Load equal to the top is inside the aim, also one from nothing: no red, and the message and ATP opened do not say over. An aim from nothing has no under.
- The number is the exact Load with one decimal, in ink, at 19 where Sleep and ATP have 22.
- With no score: a white body with a dashed line, two dashes, shut eyes, collars only, no lines.
- An old score, which only the watch shows: Tor's dim body, with no fill and no lines. The number stays.
- In one colour the body is that colour at 36%, flat, and what is not filled at 16%. The lines, the bar and the plates are white. Red cannot show there, so over the aim is said by the bent bar, the added plate and the eyes.
- The bar under Load keeps its scale of 0 to 21. Today's aim on it has Load's chosen colour, in place of lime.
- The Load icon, the striped muscle fibre beside Load's name, does not change.

### Sleep is a mitochondrion

**The app no longer draws this.** "Sleep is a cell asleep" above took its place on every screen on Dec 30, 2026. The rules below are kept for the pictures made with it.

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

**The app no longer draws this.** "Load is a cell with a barbell" above took its place on every screen on Dec 30, 2026. The rules below are kept for the pictures made with it.

![The heart through a day, in the aim, over it and on a Rest day](cell-looks/6-heart.png)

![The heart on the watch, on the large widget and in one colour](cell-looks/7-heart-small.png)

Load is counted from heart rate, so it is the organ that does the work. Like the Sleep bean and Tor, it is one solid shape with its number inside. `heart` in `cell-looks/source/heart.py` holds the shapes, in a box of 56, with the colours for each ground (`GROUND` and `OLD`). It is the same heart on the iPhone, its widgets, the watch's Body screen and the round watch face part.

- **Pink rises from the foot as Load grows.** The foot of the heart is 0 and the top of its body is 21. The two vessels stand above that and never fill. The heart is tilted 8 degrees, but the edge of the pink is level.
- **What is over the aim is red**: the coral of Tor on Rest (#FF6B5E), from the top of the aim up to Load. Pink stays below it.
- **Today's aim is two lime marks on the wall**, from its low end to its high end, with an ink line round them. An aim from nothing is one mark round the foot. Load and the aim are compared as they show, with one decimal. A Load equal to the top is inside the aim, also one from nothing: no red, and the message and ATP opened do not say over. With no aim there are no marks and no red.
- The number is the exact Load with one decimal, white with an ink outline. On every ground what is not done, the crease and the line round the heart have the bean's colours. On black there is no line round it.
- With no score: the unlit heart, two dashes, no marks.
- An old score, which only the watch shows: the pink part is dim (#8C84B8), the number has the bean's old colours, and there are no marks and no red.
- In one colour, on a tinted or clear Home Screen and on a face set to one colour: lit is white at 85%, unlit at 22%, the marks are white, and the outline of the number is a gap. Red cannot show there, so the part over the aim is solid white above a thin gap at the top of the aim.
- The Load icon, the striped muscle fibre beside Load's name, does not change.

**There is no setting "Load look"**, on the iPhone or on the watch, and no look of the day. A pick saved by an older version must never be an error: `docs/watch-sync.md`, "The Load look", has the rules.

**The Lock Screen gets a Load circle** beside Tor's: `docs/widgets.md`.

### The message

**On a day with an ATP score the card says nothing about the day**, only what the drawings, the bars and the morning line ("The live number on Today") show. Sergio chose this on Dec 26, 2026, in place of the messages he approved on Dec 24 ("ATP is 72. Push day fits.", "Push day is done. Load is on aim.", "Asleep by 10:50 gets you 7:45."). Words come only where a score is missing: "When a score is missing" below. The bedtime is on ATP opened and on Sleep, and what Load is against its aim is on the Load page.

There is at most one button, the first that fits:

| When | Button |
| --- | --- |
| A day before today | none |
| A workout is planned and not done | It names the workout: "Start Kitchen day", or once a set is ticked "Continue Kitchen day, 2 of 5 sets". Lime, but plain on a day that says Rest |
| Today's workout is done, and protein or kcal are short | Open Foods |
| Any other time | none |

What the words below mean:

- **Today's workout** is the one with a set ticked today. Without one, it is the next unfinished day of the current block.
- It is **done** when it was saved on the watch, or every set of every exercise that is not skipped is ticked. Sergio chose this on Dec 25, 2026. A saved workout stays done when its other sets are ticked later (`docs/watch-sync.md`, "When a workout is done"). It is **planned** while it is not done and the day is not marked Rest day on Foods.
- A **rest day** is a day with no workout planned or done: marked Rest day, no program, or the program finished.
- Protein is **short** while some of the day's target is left. kcal are short while under 90% of the day's target. On a day marked complete, neither is.

### When a score is missing

The Show Body switch goes away with the Body tab. Once Apple Health is connected, Today shows the scores and the watch gets them. Sergio chose this on Dec 24, 2026.

A circle with no score is empty, with two dashes and no band colour. A row with no reading shows two dashes and no chip. A reading with no usual yet has a white chip, "No usual yet". When the whole list has none of one or the other, it is said once ("The readings").

Use the first row that fits.

| State | Message | Line under it | Button | Circles and readings |
| --- | --- | --- | --- | --- |
| Apple Health is not connected | "Connect Apple Health." | "Today reads your sleep and heart readings from it." | Connect Apple Health | two empty circles and the dashed Tor, no health rows. A planned workout still opens from My day |
| The day could not be worked out | above the cell, in the coral notice: "Today could not be worked out. Unlock the phone, then try again." | none | Try again, in the notice | all empty, and no health rows. "Last 7 days" stays |
| The readings are read again after an update of the app | above the cell: "Updating your readings after the update. Keep mTOR open." The cell shows the last scores | above the cell: "These are your last scores, from today at 7:10 AM." | none for the update | the last scores. With none to show there is only the first line. With no ATP among them the message is "No ATP yet." |
| Last night is not in yet, and Apple Health is being read | above the cell: "Reading Apple Health…" The cell shows the last scores | above the cell: "These are your last scores, from yesterday at 10:10 PM." | none for the read | the last scores. With none to show there is only the first line |
| The same, and that read failed | above the cell, in the coral notice: "Apple Health could not be read. Try again." | the same, under the notice | Try again, in the notice | the last scores |
| Today has no readings, and the app has not read it from Apple Health yet | "Still reading Apple Health." | "It is quicker while mTOR is open." | The workout, if one is planned | all empty |
| After midnight, until the night is in, after a day with an ATP (`docs/body.md`, "Past midnight") | as that day had it | as that day had it. Under the title: "Tue, Jan 15, until you sleep" | The workout, if it is not done, also with no set ticked yet. One done after midnight shows as done | those of that day |
| The same, after a day with no ATP | "No ATP yet." | "It comes once your night's sleep is in." | The workout, if one is planned | ATP is empty, and Sleep too. The rest show what was read |
| No readings yet today | "No readings yet." | "Wear your watch to bed and through the day." | The workout, if one is planned | all empty |
| No readings yet today, and the last read of Apple Health gave nothing at all | "No readings yet." | "No Health data found. Check Settings, Health, Data Access." | The workout, if one is planned | all empty |
| Fewer than 7 nights of readings | "Learning your usual." | "ATP needs 7 nights. 3 are in." | The workout, if one is planned | ATP is empty. The rest show what was read |
| Last night is missing, or cannot give a ATP | "No ATP today." | why: no sleep recorded, or too few heart rate variability readings, or none | The workout, if one is planned | ATP is empty, and Sleep too with no sleep recorded. The rest show what was read |

What is being read above the cell is a dashed wait row (`docs/look.md`, "Waiting and failure"), and so is a past day that is still being read. Tor is the dashed one in all of them. The last three keep their words all day, also once the workout is done, when the button can be Open Foods. A past day with no score says "No ATP that day." and why. A past day with no readings that the app has not read yet says "No readings for this day yet. mTOR is still reading Apple Health."

### The readings

Each row starts with the number's drawing, and so does each row of the Edit list (`docs/look.md`, "Health drawings"). The row still opens the number's page.

**Body age** is one more row, last and shown until it is hidden in Edit (`docs/body.md`, "Body age"). It is of the week, so it shows on today only. Its name has "estimate, against real age" under it, and its chip says how far it is from his real age, not from a usual. With no age it shows two dashes and why. With no reading at all that day it shows only once it has an age.

A chip is lime when the reading is on the good side of the usual, sun when it is on the bad side, and white when it is the same or when neither side is good (Burn). An arrow up or down sits in the chip, beside the difference alone: "4", "3" or "Same". The heading says it is against the usual, and VoiceOver says "4 above usual". A reading's own page writes the words out.

Today says "nothing yet" once, for any number of rows (Sergio's approval of Dec 31, 2026, [how it looks](design/dec31-after-the-week/README.md#4-today-says-nothing-yet-once)):

| The day | Under the cell and My day |
| --- | --- |
| Worked out, with no reading: the card says "Still reading Apple Health.", "No readings yet." or why there is no ATP yet | The heading "Health today" with no "Edit", and one line in a card: "No readings from Apple Health yet today." A chosen row with a number, such as a weigh-in, brings the rows back |
| Could not be worked out, today or an earlier day | No heading, "Edit" or rows. No line says Apple Health is empty |
| No row with a number has a usual | No chips. The heading is "Health today" ("Health that day" on an earlier day), with "No usual yet." under it. No count of nights |
| Some rows with a number have a usual and others do not | The others have the chip "No usual yet", and the heading keeps "against usual" |
| Readings, but no chosen row has a number | The rows, each with two dashes, and "Edit" |

## Foods

![Foods and the plus sheet](today-health/foods.png)

Foods has a switch at the top: Today and Saved foods. Saved foods is the list as it is now.

On Today, from top to bottom:

1. kcal left, with the striped bar (the mitochondrion) and "1,428 of 2,600 kcal eaten".
2. Protein left, with the chain of beads (one bead is 10 g) and its line.
3. "Carbs and fat", one row. It opens carbs, fat and the training day or rest day choice.
4. Today's meals, one row each. A meal not eaten yet shows what it usually is, or what it was last time, and an Add button. The next one to eat has the lime button.
5. One card of rows: Fits what is left, Usual days and Mark day complete. On a day before today it has Paste a meal and Copy last day, and no Fits what is left.

Add on a meal with a usual logs it in one tap, with Undo. The row says what will be logged: the grams of a food, or the size of a saved meal, as the last time it was logged in that meal. A meal that is usually several things logged one by one logs all of them, as the last time, and the row names each ([the rule](design/dec29-calmer/README.md#2-foods)). With no usual, or with the food or meal gone from Saved foods, Add opens the picker. A tap on the row always opens it. "Fits what is left" opens its list in a sheet. [How it looks](design/dec29-calmer/built/foods.png).

Paste a meal and Copy last day left this card for today on Dec 26, 2026, because the plus sheet has both. The plus sheet always adds to today, so an earlier day keeps them. "One bead is 10 g" is not written any more. [How it looks now](declutter/built/tabs.png).

Saved foods has one "Add" button. It opens a sheet with Ingredient, Recipe and Search USDA. The "generic" and "estimate" chips are hidden while every food would have one; the line at the top says it once.

"Usual days" saves a whole day and adds it again in one tap. "Mark day complete" shows once the day has food. On a complete day it reads "Day is complete. Tap to reopen", and "complete" shows under the title. The arrows around the date, under the title, step through the days, so an earlier day can be marked too. The daily burn, the week figures and the habit lines count only complete days.

Skipping a meal is removed. Sergio chose this on Dec 24, 2026. Its only button is in the old Today's reminder, and goes with that screen. A meal not eaten keeps its Add button, and marking the day complete says nothing more was eaten. A backup that holds a skipped meal must still load.

The plus sheet: search, then four rows. Food, Paste a meal, Copy last day, Weight.

## Train

![Train and the three-dot sheet](today-health/train.png)

- One exercise is open. The others are one line each under "Next".
- The muscle fibre strip at the top has one block per set: striped when done, dashed when not.
- The open exercise shows its note under its name, then last time, then its sets, the warm-up sets first. Only the set to do now has two large fields and the one lime button: "Done, start rest" on a set, "Done" on a warm-up set. Every other set is one line with its weight, reps and tick. A set still to come has a dashed line above it. A tap on a line moves the fields there.
- The set to do now is the first warm-up set left, until a set of the exercise is ticked. Then it is the first set not ticked.
- "Done" or a tick on an empty set saves the weight and reps it shows.
- The three dots on the exercise open a sheet: the note, then Swap, Skip, Add a set, Remove a set, Warm-up sets, Rest time, Move up or down, How to do it.
- Focus mode (the dots beside the day, "Focus") is this same open exercise, one at a time, with the screen to itself ([how it looks](design/dec29-calmer/built/04-focus.png)). Under "Last time" it adds the target, without the part that applies only once every set reaches the top. "Weight" and "Reps" stand once above the two fields. "Previous" and "Next" are at the foot; "Next" is lime once no set of the exercise is left.
- The rest bar has three buttons: −15 s, +15 s and Skip rest. A tap on its words goes to the next set.

Since Dec 29, 2026 ([picture](design/dec29-calmer/03-train.png)). The pictures below were made before: they show warm-up sets with two fields each, minus and plus on the card, and "Go to next" on the rest bar.
- **The note** is typed by Sergio, stays with the exercise from workout to workout, and shows on the watch. The phone keeps it and sends it to the watch, and the iPhone app says "Shows on your watch." under its field.

### The rest of Train

Sergio approved these on Dec 24, 2026 ("Yes, build from these"). The pictures are in `today-health/train/`, their source is `today-health/source/train_gaps.py`, and `today-health/train-notes.md` has the choices and every new word.

- **The dots beside the day** ([picture](today-health/train/01-day-dots.png), [two blocks](today-health/train/02-day-dots-other-block.png)): Focus, Go to next set, Program guide. Then "Cycle and day": two arrows with the cycle's name, phase and "Loads stay", its note, and one row a day ("Open now" on the day on screen, a tick on a finished one, and "Done, 3 of 8 sets" on one saved with sets left). With 2 or more blocks a "Training block" row unfolds. "Reset order" shows only when the order was changed. "Not current" sits beside the block's name, and beside the set count on the page.
- **Warm-ups** ([picture](today-health/train/03-warm-ups.png), [folded](today-health/train/04-warm-ups-folded.png)): the day's card above the open exercise folds to one line once every step that is not optional is ticked. An exercise's own warm-up sits between "Last time" and set 1, one line a set. Minus and plus are under "Warm-up sets" behind the exercise's dots, when the program allows a range. Since Dec 25, 2026 each set's weight and reps can be typed: the boxes start at the suggestion, and after a change "Use 30 lb × 9 reps" sets it back ([picture](today-health/train/14-warm-up-boxes.png)). A ticked set keeps the numbers it was ticked with, and unticking it lets them follow the suggestion again.
- **Extra lines on the open card** ([picture](today-health/train/05-extra-lines.png)), each only when it exists, in this order: the safety flag, the note, "Swapped in for" with "Use original", "Superset with", the technique, then "Last time".
- **How to do it** ([picture](today-health/train/06-how-to-do-it.png)) unfolds in the sheet: The plan, Last time, Target with "Use target", Cue, For this day, How to progress, Load step. **Warm-up sets**, **Rest time** and **Move up or down** unfold the same way ([picture](today-health/train/07-rest-and-move.png)).
- **Below Next** ([picture](today-health/train/08-done-and-skipped.png), [skipped, opened](today-health/train/09-skipped-open.png)): "Done" lists finished and skipped exercises, and a tap opens one again. "Logged before the plan changed" is last.
- **Saved on the watch with sets left**: the day opens as any other, with its sets to do. The line under its name ends "Saved on your watch." When the save arrives, Train moves on from that day.
- **Day done** ([picture](today-health/train/10-day-done.png)): a card with the lime Workout done cell (`docs/look.md`), "Open the next day", the cycle's note, then everything under "Done". On the last day of the current block, with another block still to do, a filled button names the next one in load order ("Start Made-up block B") and starts it on a tap; nothing changes without the tap. A last day that was all skipped, or saved on the watch with sets left, has the same button with no card.
- **Correcting a set** ([picture](today-health/train/11-correct-a-set.png)): a tap on a done set opens it with "Save" and "Mark not done". While it is open the next set is a plain line, so no lime button shows. With no note the card shows nothing under the name ([picture](today-health/train/12-no-note.png), [sheet](today-health/train/13-no-note-sheet.png)).

## Progress

![Progress and sets per muscle](today-health/progress.png)

Progress is one page. There is no Week and Charts switch.

1. This week: seven dishes, each filling as that day's food nears its target.
2. Sets per muscle: how many muscles are short, the first three, and a row that opens all of them.
3. Last 28 days: one row per line (weight, food, ATP, a lift), each with its small line. A tap opens the full chart that exists today.

**Sets per muscle.** For each muscle: its sets this week, the aim, a chip (Short, On target, High), a bar with the aim as a dashed box, and under it how far off it is and when it was last trained. A set counts once it is ticked. The card shows the first three muscles and "All 7 muscles"; its title says how many of all of them are short. Since Dec 26, 2026 there is no Short chip: the card's title counts the short muscles and the bar shows it, and the full page says "Short by 3". VoiceOver still hears it on the card.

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

- A dish fills to that day's food as a part of its target. A day has **enough food** from 90% of the target, the same line Today uses for "kcal are short". The card says "Enough food on 1 of 1 day", counted from the first day with food, over the days before today, and today once it has enough. Before any food is logged it says "No food logged yet". A tap on the card opens the week screen, day by day, with the pace and the week summary.
- On that screen, a day to come says Training or Rest only once it was marked as one. With no complete day it says "No day marked complete from Jan 14 to Jan 20."
- **Weight** is the 7-day average at the last weigh-in, and its change since the first weigh-in of the 28 days.
- **Food** is the mean of the complete days of the 28, against the mean of their targets. On target is within 10%, as on the food chart. The line has one point for each 7 days.
- **ATP** is the mean of the last four 7-day means of the 6-month view, against the four before. It needs Apple Health, so the website has no ATP row.
- **A lift** is the exercise the training chart is on, or else the first one with a ticked set in the 28 days. It shows the heaviest load of the latest workout, and its change since the first workout of the same program day (same block and day number) in the 28 days. A workout that holds the loads, such as one of a planned lighter week, is left out of both when that program day has another in the 28 days, so a lighter week is never a loss. The lift chart's title leaves out a cycle when every workout of the lift in it holds; its dots and rows show every cycle. Whether a workout holds is what Train says (`trHolds`): the finished day's own mark, else its cycle's.

Each row opens the full chart that was on Progress before: weight with body fat, weigh-ins and the goal; food with the daily burn; ATP with Load; training.

## Watch

![Watch: set with note, the note, Body](today-health/watch.png)

![Body with Tor](tor-everywhere/7-watch.png)

Body as built: in the aim, over it, an old score and none. Settings, which has no "Load look" any more, is in [Black](look-culture/built/watch/settings-black.png) and in [Light](look-culture/built/watch/settings-light.png).

![Body with the mitochondrion, Tor and the heart](tor-everywhere/built/watch.png)

The round Load face part as built, in Black, in Light and in one colour. Drawn on the Mac with the app's own code and made-up data. Not yet seen on a watch.

![The round Load face part, every state](today-health/built/watch-load-part.png)

Light look. These go with the simpler workout flows Sergio liked on Dec 24.

- The set screen shows the note under the exercise name. A tap opens it.
- The note screen shows the whole note and "Change it on the iPhone."
- Body shows Sleep, Tor and Load in one row ([picture](cell-looks/5-watch-and-widget.png)), and "Load aim 11.5 to 14.5" under them. Since Dec 30, 2026 Sleep is the cell asleep and Load the cell with a barbell (`docs/three-cells.md`, build task 4), where that picture has the mitochondrion ([the heart it had](cell-looks/7-heart-small.png)). Tor shows the live ATP, as on the watch face (`docs/body.md`, "Watch"). This replaces the large Load circle with Sleep and ATP as text beside it.

Before Apple Health is connected on the iPhone, the watch gets no scores. The pack's `off` mark now means just that: Apple Health is not connected. The watch then says "No scores yet" and "Connect Apple Health on your iPhone." These replace "Scores are off" and "Turn on Show Body on your iPhone." in `BodyFace.swift`, and change when the Show Body switch goes.

The note and the aim are built ([picture](today-health/built/watch.png); [sets with no note](today-health/built/watch-no-note.png), which keep the target in view), and `docs/watch-sync.md` has their rules. The Show Body switch is gone, and `docs/watch-sync.md` must go on giving `off` its new meaning.

## iPad and the website

![iPad mini, upright and sideways](today-health/ipad.png)

![Website on a small laptop](today-health/website-laptop.png)

![Website on a 32 inch monitor](today-health/website-monitor.png)

- iPad upright: the cell lies flat (drawings left, button right, or the drawings alone in the middle), then My day beside the health rows.
- iPad sideways: three columns.
- The website has no sleep or heart readings, so it has no Today. It opens on Foods and has Foods, Train and Progress across the top.
- On a large monitor the page is no wider than 1,240 points and is centred.

These are built in the page. Two columns start at 700 wide and three at 1040. The website's tabs go across the top from 1040. Sets per muscle, Train and Progress take two columns, which the pictures do not draw.

The iPhone app is still for iPhone only and upright, so an iPad shows it as a small iPhone window. On Dec 25, 2026 Sergio chose "Layouts now, iPad app later". The iPad app needs a plan for its data first: it would start with an empty log, and it would write to the same daily copy in iCloud Drive as the iPhone.

## The cells and icons

![Every piece](today-health/cells-and-icons.png)

- Tor with a number is the ATP score ("Tor is the ATP score" above). Without one, Tor is asleep, on screens with no score, such as the empty ones. Crossed eyes and a plaster are not a mood: they say something is wrong, on "mTOR did not open". Tor is on a screen once at most. Icons and the days of the week chart do not count.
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
