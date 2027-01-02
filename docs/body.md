# Body

The Body part of mTOR: three daily numbers from Apple Health, every reading against Sergio's own usual, a week view, and what helps or hurts. Sergio approved the design and the light look on Dec 23, 2026 at 2:15 PM Eastern. The readings are read and kept on the phone (see "Where the readings are kept"), and the scores are shown in a plain table to tune them. In the iPhone app, Today shows the scores and readings (`docs/today-health.md`, which wins where the two differ). It took the place of the Body tab and its Show Body switch on Dec 24, 2026. ATP opened and the week view (pictures 2 and 3) are built, one tap from Today. The watch Body screen, and the ATP and Load face parts named under Watch, are built. So are the drawings for Sleep and Load on the watch: Load is a heart, also on the round face part. The rest of the design is not built yet. Building tasks copy this file and the pictures in `docs/body/`. They do not invent a look.

Every number, meal and workout in the pictures is made up. Keep it that way in tests, samples and pull requests: this repository is public, and real health readings never go in it.

The look is Riptide: `docs/look.md` on the phone and `docs/watch-look.md` on the watch. The approved design leaves them in the ways below. For these, this file wins. For everything else, follow those two files.

- On the phone, coral also means Rest, and lime also marks a good change.
- On the watch, Tor shows the ATP band as the cells do: lime, half full of lime, or a melted red puddle (`docs/three-cells.md`). The band word beside him in the face's rectangle is lime, sun or coral text on a dark face. Coral is new there, and sun does not only mean not synced.
- The icons use the fill colours to draw, with no meaning. The Eaten icon tells protein, carbs and fat apart by colour.
- The cell on Today holds three numbers. The Body age number is 64 px, and the widgets have number sizes of their own.
- The widgets follow the phone's light or dark setting. The rest of the phone is light only.
- On a dark face, the ATP and Load dial tracks in the face parts are #221A47. The kcal left gauge keeps #2A2A2E from `docs/watch-look.md`.
- ATP is Tor in the band colour on every screen, with no ring and no track. Sergio chose this for the round face part on Dec 24, 2026, and for every screen on Dec 25 ("Use Tor everywhere"). `docs/today-health.md`, "Tor is the ATP score", has the rules. Outside the round part it is not built yet. Where a picture here has an ATP circle, Tor replaces it.

**The second score is shown as "ATP" on every screen.** "Ready" in older briefs and pictures means ATP. The data, `scores.json` and the code keep the name `ready`. Sergio chose the name on Dec 24, 2026. The watch, its face parts and the iPhone widgets use it too, and VoiceOver there says "ATP, 72 of 100, Go".

## Pictures

| Picture | Shows |
| --- | --- |
| ![Body](body/body.png) | 1. The old Body tab. Today replaced it: `docs/today-health/today.png` |
| ![ATP, opened](body/ready.png) | 2. ATP, opened: what made it, today's Load range, tonight's bedtime |
| ![The week](body/week.png) | 3. The week, then What helps and What hurts |
| ![Body age](body/body-age.png) | 4. Body age. Built last, see the end of this file |
| ![Watch, black](body/watch-black.png) ![Watch, light](body/watch-light.png) | 5. The watch Body screen in both looks, 211 by 257 points |
| ![Watch face parts](body/watch-face-parts.png) | 6. Watch face parts |
| ![ATP as Tor, every state](body/ready-face/2-every-state.png) | 6b. The round ATP face part, column "B. Tor". It replaces the ATP circle in picture 6 |
| ![The live ATP on the Body screen](body/live/body.png) | 6c. The Body screen with the live ATP, in both looks. On the right with a warning too. Drawn from the app's own code |
| ![The live ATP on the watch face](body/live/face.png) | 6d. Tor and the rectangle with the live ATP |
| ![The live ATP in each of its four ranges](body/live/ranges-body-light.png) | 6e. The Body screen with the live ATP in each of its four ranges, before and after it had them, in Light. [Black](body/live/ranges-body-black.png). 6c and 6d are from before Tor and before the ranges |
| ![The face parts in each range](body/live/ranges-face.png) | 6f. The face parts in each range. [Sample numbers in each range](body/live/ranges-every-number.png) |
| ![Apple's score on the watch](body/apple/watch.png) | 6g. The row on the Body screen, the screen it opens, and what it says after Save, in both looks. Drawn from the app's own code |
| ![Apple's score on the iPhone](body/apple/phone.png) | 6h. The same in Settings, Apple Health on the iPhone |
| ![iPhone widgets](body/iphone-widgets.png) | 7. iPhone widgets, light and dark |
| ![Icons](body/icons.png) | 8. The 16 icons |

`docs/body/source/gen.py` drew every screen. It holds the exact sizes, the chart and dial code and the SVG path of each icon (`ICONS`). Read it before you build a piece.

## The three scores

These are mTOR's own rules. They are starting points, to be tuned on Sergio's own history before any score is shown (see "Tune before showing").

| Score | Scale | Rule |
| --- | --- | --- |
| Sleep | 0 to 100% | Hours asleep out of hours needed make the score: 100 for all of them, falling evenly to 0 at 45% of them. The other two only take away: falling asleep far from the usual time up to 30% of it, and time awake in the night up to 20%. |
| ATP | 0 to 100% | Last night alone against his usual, about the last 21 nights with recent ones counting more: heart rate variability 70%, resting heart rate asleep 15% (lower is better), Sleep 10%, breathing rate 5% (any move away from usual counts against). No number without enough heart rate variability readings. |
| Load | 0 to 21, one decimal | Each minute of heart rate is placed between resting and top heart rate. Minutes under a quarter of the way count nothing; harder minutes count far more than easy ones. Minutes of lifting add to it, because heart rate undercounts lifting. The day's total goes through a logarithm onto 0 to 21, the curve and scale of Whoop's strain: Load climbs fast on an easy day and slowly on a hard one. The day's Load also has a quick start, so the first brisk minutes count for more ("Load", below). |

- Hours needed start at 7:10. The Load of the day before and part of last night's shortfall add to them, and naps take off.
- A night belongs to the day Sergio woke up. Sleep under 2 hours in the daytime is a nap and is left out.
- After midnight, until the new night is in, Today stays on a day that had an ATP ("Past midnight" below). After a day with none, the day has moved on and its night is still to come. So the bedtime and the hours needed are for that night, and nothing says the watch was not worn. It counts as not recorded 2 hours after his usual wake time, the mean of the last 14 nights, or at 9 AM with under 3 of them. With no night in the 30 days before, it counts as not recorded at once. Sergio chose the new day with the right bedtime on Dec 27, 2026. The numbers are `lateWakeHours` and `usualWakeIfUnknownHour`.
- Heart rate variability is Apple's RMSSD, read during sleep. It needs iOS 27 and watchOS 27. A night with under 20 readings has none. SDNN, Apple's older measure, never stands in for it.
- ATP shows "Learning your usual" in place of a number until 7 nights are in.
- Apple's own Sleep Score cannot be read by apps. Do not try.
- The published method behind Load is Banister's training impulse. Load keeps its shape and counts hard minutes for more ("Load", below). The MIT-licensed project Pulsr (github.com/0xCodez/pulsr, `docs/ALGORITHMS.md`) has worked rules for baselines and Load; its code may be reused with its notice. Copy nothing from projects without a licence.

The morning ATP has three bands. The word always sits beside the colour. The live number on the watch has four ranges of its own ("The four ranges of the live number" below).

| ATP | Colour | Word | Load to aim for |
| --- | --- | --- | --- |
| 57 or more | lime | Go | his usual Load to one spread above it |
| 37 to 56 | sun | Ease off | one spread under his usual Load up to it |
| under 37 | coral | Rest | more than one spread under his usual Load |

Sergio chose on Dec 23, 2026 that a usual night says Go and that Rest shows on about 1 day in 10. The bands and the ranges in the pictures are from before that. So is Load: the pictures in `docs/body/` and `docs/today-health/` still draw it on 0 to 10.

- A night where every reading is usual scores 68, so it says Go.
- Go from 57 and Rest under 37 are a starting point. They are not Whoop's cut-offs: on made-up years Go shows on about 7 days in 10. Set both again from his own spread of ATP once 90 watch nights are in. Both are in `scores.json`.
- Usual Load and its spread come from the 30 days before. The spread counts as at least 2, and no range is narrower than 2. Rest always leaves room for a Load of 6: an easy half hour walk is about 5 by itself, and the rest is for moving about the house. It was 5 until Dec 29, 2026, when that walk was 3.4. The ends are rounded to halves. With under 7 days of Load there is a band and no range.

### How they are worked out

`BodyScores.swift` in FuelCore has the rules. Every weight and cut-off is in `scores.json` beside it, which the app and `fuel-compare` both read, so tuning is an edit there. The shape of the ATP curve follows Pulsr; none of its code is copied.

**Sleep**

`Sleep = Hours × (1 - 0.30 × Late - 0.20 × Broken)`, whole, 0 to 100. Sergio chose this rule on Dec 29, 2026, from a study of how other makers score sleep. Past nights are scored by it too: they are worked out again from the readings kept, and nothing is read again.

- **Hours** is `100 × (asleep / needed - 0.45) / 0.55`, held to 0 to 100. So 45% of the need scores 0 and all of it scores 100.
- **Late**, 0 to 1, is when he fell asleep against the mean of the 13 nights before, by the clock where he slept. Later: 17 minutes are free, then 0.0075 a minute, so it is 1 at 150 minutes. Earlier: 40 are free, then 0.4 × the root of the rest, over 30.
- **Broken**, 0 to 1, is the minutes awake between falling asleep and the last waking. 12 are free, then 1/80 a minute, so it is 1 at 92.
- **Why.** The rule before was 60% hours, 20% on time and 20% time asleep in bed. The last two gave up to 40 points on any night, so a short night scored high. Now they only take away. Bedtime and time awake are the other two parts of Apple's score, in Apple's 30 and 20.
- **The colours stay**: good from 67, medium 34 to 66, bad 33 and under.

Made-up nights with 7:40 needed, on time and not broken unless the row says so. Before is the rule before. The last two are rules that were turned down. Before and those two count 90% of the time in bed as asleep, unless the row gives the minutes awake:

| Night | Before | Now | Turned down: a fifth each | Turned down: 10 points each |
| --- | --- | --- | --- | --- |
| 8:00 | 98 | 100 | 98 | 99 |
| 7:00 | 93 | 84 | 86 | 86 |
| 6:00 | 85 | 60 | 68 | 67 |
| 5:00 | 77 | 37 | 49 | 48 |
| 4:00 | 69 | 13 | 31 | 29 |
| 7:40, 2 hours late to sleep and up | 78 | 77 | 78 | 89 |
| 7:40, awake for 60 minutes | 98 | 88 | 98 | 99 |
| 7:40, Late and Broken both at their worst | 77 | 50 | 77 | 88 |

- **A fifth each** was the first candidate: hours from 0 at 30% of the need, and being off the usual times and awake in bed each take up to a fifth. It was replaced by the rule above. By it 6 hours still reads good, and a full night with an hour awake still reads 98.
- **10 points each** gave hours 80 points, from 0 at 45%, and added 10 for on time and 10 for asleep in bed. It was turned down because a very late full night then costs only 10 points, and any night starts with up to 20.
- His own nights could not be read from the cloud session that added these columns, so whether the spread looks right on them is not checked.

**Hours needed**

`needed = 7:10 + 117 / (1 + e^((17.3 - Load) / 4.3)) minutes + 0.45 × last night's shortfall - minutes napped since`, held to 6:00 to 9:30.

- Load is that of the day before. A usual day adds about half an hour, and a very hard one over an hour.
- The shortfall is what the night before fell short of its own need. So part of a long debt is carried on from night to night.
- It starts at 7:10, which is set for hours as the watch reads them.
- **What is missing takes and adds nothing.** Late needs 3 nights before. Broken needs a record of the time awake. With no night before there is no shortfall. With no Load the day before, his usual Load of the 30 days before counts, and with under 7 days of that, 25 minutes.
- **Tonight's bedtime** counts today's Load as at least his usual until the day ends, or the bedtime would come earlier all day as Load grows. With no usual yet, it adds at least the 25 minutes.
- **Sleep on time**, the reading, is still the mean of bedtime and wake time against the last 14 nights, falling to 0 at 2 hours off. It needs 3 nights before. It is not in the score.
- Each night is read by the clock where he slept: the time zone Health gives, or else the one he was in when he woke, by the kept day zones (`DayZones.swift`). So the usual is a time on the clock, and it goes with him.
- After a move of 2 hours or more, Late and Sleep on time are left out for one night for each hour, and those nights are in no usual: the body takes about a day for each hour, and he can't be on time before that. A change of the clock at home is no move. The numbers are `moveLeastHours` and `moveNightsPerHour`.

**ATP**

The aim is a number close to the recovery score of the band Sergio used before (Whoop). He approved this on Dec 24, 2026. It copies that score, one night at a time, so it moves a lot from day to day. Nothing shows that either score predicts how a session will go.

- Each reading counts in spreads (standard deviations) from its usual, up to 3. The weighted mean goes through an S curve: `100 / (1 + e^-(1.1 × S + 0.75))`. So a usual night lands near 68 and the ends are hard to reach.
- The usual is a weighted mean and spread of the nights before, not last night. Each night counts for 10/11 of the one after it, as over about 21 nights. It looks back 60 days at most. It needs 7 nights.
- So after two or three weeks of low readings, low becomes usual and ATP climbs back. The 7 night trend below is there for that.
- A spread is never taken as less than a set floor, or a very even month would make a small change look large. For heart rate variability the floor is 6% of the usual.
- Heart rate variability is the mean of the night's RMSSD readings. Under 20 counts as missing, never as zero.
- Without it there is no number, and the screen says why: no sleep, no readings, or too few.
- Resting heart rate is the lowest steady one asleep: the lowest middle value of any 30 minutes asleep with 3 readings or more. It is known when he wakes, so the morning ATP does not move during the day. The live number on the watch does, and it is the one exception (see "ATP through the day"). Two things can still move the morning one: sleeping 2 hours or more in the daytime, which adds to the night, and Apple correcting yesterday's readings, by a point at most.
- Without a steady heart rate asleep, Apple's value for the day stands in, and the screen says so. Apple's runs higher, so it is set against Apple's own values of the 30 days before.
- For Sleep the floor is 11 points. It was 5 until Dec 29, 2026, when Sleep began to move about 2.2 times as far from night to night. With the floor moved too, a usual night still says Go and the bands stay as they are.
- A reading needs 7 nights before it to have a usual. A missing reading leaves its weight to the others.

**What Apple says its readiness score counts**

Read on Dec 24, 2026: [Understand your readiness score](https://support.apple.com/en-us/128112), published Oct 6, 2026, and [the watch guide](https://support.apple.com/guide/watch/flx4gnzby346/watchos). Apple gives the parts and which way they push. It gives no weights and no formula.

- The score is a whole number from 0 to 10. Recover is 0 to 1, Pace Yourself 2 to 4, Ready 5 to 7, Go for it 8 to 10.
- **Activity**, today's and recent: active calories, workout effort ratings and Training Load. More activity than usual lowers the score. Steady or less activity raises it. It can fall during the day after a workout.
- **Vitals**, overnight: heart rate, breathing rate, wrist temperature, heart rate variability and blood oxygen. By day, the guide names heart rate alone. The article says "daytime and overnight metrics" and does not list them. Each is set against a recent baseline, from at least 7 of the last 49 nights. One that is slightly or notably off lowers the score. All of them typical or favorable raises it. Heart rate variability above usual can give a high score.
- **Sleep**: the sleep score of last night and recent ones. A low one lowers the score. A high or improved one raises it.
- It updates through the day from calories burned, naps and the daytime heart rate.

Reported by others, not by Apple. A study for this app on Dec 24, 2026 gathered it from reviews and owners' posts:

- The usual covers 49 days, and a night in it needs 4 hours of sleep. Heart rate variability by day is judged too, against the same hour of the day, with movement left out.
- Most people see 7 or 8 on most days. The score fell from 7 to 5 when a 2 hour ride was saved, and to 3 after a hard hour. It did not climb back between the two.
- Each part has been seen to pull the score to 2 or 3 alone. No report shows two low parts at once.
- The screen lists parts as raising or lowering the score. Nobody shows a neutral one. What it says beside each part is under "Apple's words" below.

**ATP through the day**

The watch shows a second, live number beside the morning ATP. Its aim, set by Sergio on Dec 24, 2026, is to follow the readiness score Apple shows through the day as closely as it can. It is mTOR's own estimate: apps cannot read Apple's number, so never call this one Apple's.

**Every weight is a guess until it is fitted to Sergio's own logs of Apple's score.** They are all under `live` in `scores.json`, so fitting changes numbers there and no code. `LiveReady.swift` in FuelCore has the rule.

The iPhone works the same number out from its own Apple Health, since Dec 31, 2026. `docs/watch-sync.md` has how, and which of the two counts ("Live ATP on the iPhone").

The live number is worked out by itself and need not start at the morning ATP. The morning ATP, its rule, its windows and its bands stay as they are. Where the iPhone shows it beside a live number is in `docs/today-health.md`, "The live number on Today".

**The weakest part leads.** Activity, Vitals and Sleep are each a number from -1 to +1, and 0 is his usual.

1. Start at 7 (`base`).
2. Add up to 1 for each part above 0 (`raise`).
3. A part under 0 has a penalty, up to 5 at -1 (`penalties`, one for each part). Take off the largest in full, and 35% of the other two (`share`).
4. Take off what hours up past his usual cost, up to 2 ("Up past his usual" below).
5. Hold it to 0 to 10 and round to a whole number, which is in one of its own four ranges. The watch shows the number before rounding, times 10: 88, where the whole number is 9.

`share` slides the rule: at 0 only the worst part counts, at 1 it is a plain sum. The two differ only on days with two low parts, so those days decide it.

**The four ranges of the live number.** Sergio, Dec 29, 2026: "The readiness score has a range we're not calibrating to". Apple cuts its 0 to 10 into four ranges, and the live number is fitted to that score, so it has the same four cut-offs. Until then it took the morning ATP's three bands, and a 6 said Go here where Apple's 6 is only in its third range. They are `ranges` under `live` in `scores.json`. The morning ATP keeps `bands` under `ready`, and its rule.

| Live number | The watch shows | Word | Tor |
| --- | --- | --- | --- |
| 8 to 10 | 75 to 100 | Charged | lime, eyes open, a spark on each side of them |
| 5 to 7 | 45 to 74 | Steady | lime, eyes open |
| 2 to 4 | 15 to 44 | Low | half full of lime, eyes half covered |
| 0 to 1 | 0 to 14 | Empty | red and melted, tired eyes |

- **The watch shows where in its range the number sits.** Sergio, Dec 29, 2026: "even 9 has different levels". Apple's gauge has a dot inside the shaded range. So Tor, the rectangle and the one line show the number before it is rounded, times 10: 8.8 is 88, not 90. The range is still the whole number's, so that it is the range Apple's whole score would be in: 7.5 rounds to 8 and is Charged, at 75. What is shown never leaves that range: Charged is 75 to 100, Steady 45 to 74, Low 15 to 44, Empty 0 to 14. `showExact` under `live` turns it off, and then the watch shows the whole ten again. [Both ways, and a small gauge that was drawn and not built](body/live/ranges-body-light.png): the gauge takes 18 points of the Body screen, which pushes the two readings under the fold, and the face parts have no room for it.
- **The records and the fit keep the whole score**, times 10: `value` in the watch's record and in `ours` of a logged Apple score. The record also has the number before rounding (`shown`), which the iPhone's Tor shows, as the watch does. A record from an older watch app has only the whole score.
- **Every screen of the watch shows the same number.** After Save on "What does Apple say?", the line says "ATP now 88 of 100", as the Body screen, the face and Settings do. What is kept with Apple's score is still the whole score.
- **The face parts are drawn again for every point.** The watch app asks for it when the number shown changed, also inside one whole score, as 74 to 66. It asks only after it worked the number out, which is at most every 5 minutes for heart rate and calories (`docs/watch-sync.md`, "Live ATP on the watch"), so no step was needed to save the system's refresh allowance. What stays: while the app sleeps, the face waits for its own refresh, which it asks for every 20 minutes, as before.
- **The words are mTOR's own.** They say how full he is now. The morning's Go, Ease off and Rest are advice for the day, and set the Load to aim for. So no word has two cut-offs, and a morning Go beside a live Steady is not a clash. Never use Apple's words for these, and never call the number Apple's.
- **Four ranges, three colours.** A usual day is 7, so 5 to 7 looks as Go always did. The top range is the new look: the same lime with two sparks. Lime keeps its one meaning (`docs/look.md`), and no colour is added. [The four looks that were drawn](body/live/ranges-top-options.png): one spark, two, happy eyes, and an aqua body. Happy eyes already mean that Load is inside the aim on the iPhone, and aqua means eaten.
- **Both choices are the coordinator's, of Dec 29, 2026, until Sergio has seen the pictures.** The words are one enum, `BodyFace.Live`, and four lines in `scores.json`.
- **When the two scores are in different ranges**, Tor, the rectangle and the one line show the live number with its own word, and the Body screen has the morning one under the aim: "This morning 72". The Load to aim for stays the morning's. It says "Morning aim" once Tor has another colour than the morning band had, so the range is not read as the live number's. Charged and Steady are both lime, as Go is, so after a morning Go they keep "Aim". [Pictures](body/live/ranges-apart-light.png), and [the face parts](body/live/ranges-face-apart.png).
- **With no live number** Tor shows the morning ATP in its three bands, as before, with no sparks.
- **The iPhone's Tor has the same four ranges** on Today and on ATP opened, since Jan 1, 2027: the same colours and sparks, with the arms of their colour, and "This morning 72" in a line of its own (`docs/today-health.md`, "The live number on Today"). The widgets follow (`docs/widgets.md`).
- **The iPhone works the word out itself** from the number in the watch's record, and so does `apple/why-atp.mjs`. A watch app from before the four ranges sends the morning's word, and no screen shows it.
- **Every whole number from 0 to 10 can be reached** with the weights as they are, which this change leaves alone. A test has a made-up morning for each (`everyNumberCanBeReached` in `LiveReadyTests.swift`). 2 to 7 take one low part. 0 and 1 take two: one part alone takes off 5 at most, which ends at 2. So Empty shows only after, say, a very short night with heart rate variability far under usual. 8 and 9 take one or two parts above usual. 10 takes all three at their best, and Activity rises only after a week well under his usual Load, so 10 is rare. A usual day ends at 6 or 7.

| Part | What it is made of, added up and held to -1 to +1 |
| --- | --- |
| Activity | Today's Load, without its quick start, and active calories since he woke, as a share of his usual whole day: `-(share / 2.5)^2`. So a usual day ends at -0.16, and 2.5 usual days are the worst. The last 7 days against usual: within 20% is steady and counts 0, and 80% over is -1, under +1 |
| Vitals | The worst reading in the next table sets it. Only with none of them off does the best one raise it |
| Sleep | Last night's Sleep against his usual: 44 points under is -1, 33 over is +1 (see "Sleep in the pack" below). The last 7 nights the same way, at 0.3 of the weight. A nap adds 0.3 for each hour asleep |

| Vital | Good side | A spread counts as at least | Free, then full at | Can lower Vitals to | Can raise it to |
| --- | --- | --- | --- | --- | --- |
| Heart rate variability, night | above | 6% of usual | 0.5, 3 spreads | -1 | +1 |
| Heart rate asleep | below | 1 beat | 0.5, 3 | -1 | +0.5 |
| Breathing rate | near | 0.3 breaths | 1, 4 | -0.6 | 0 |
| Wrist temperature | near | 0.2 °C | 1, 4 | -0.8 | 0 |
| Blood oxygen, night | above | 1 point | 1, 4 | -0.6 | 0 |
| Heart rate variability, day | above | 10% of usual | 0.5, 3 | 0 | 0 |
| Heart rate at rest, by clock hour | below | 3 beats | 2, 3 | -0.6 | 0 |

**The day readings are calm.** Sergio chose this on Dec 30, 2026, with the late night below, after a study of his days. Before it the number went down and up through an afternoon, on readings that were near usual.

- Heart rate at rest is taken for each full hour of the clock since he woke: the heart rate that a fifth of the hour's minutes are under, from 4 minutes with a reading. An hour with any sleep or workout in it is left out, and so are the 2 hours after a workout (`heartByHour` under `live`).
- Each hour is set against his usual for that hour of the clock, in spreads. The number is the mean of the last 3 such hours among the 4 before, from 2.
- Within 2 spreads over usual is typical and takes nothing. At 3 it takes 0.6 off Vitals. It never raises.
- Once it has lowered Vitals it holds for the day. It is worked out from the day's hours each time, so an hour that turns out to have been a workout, saved later, takes its part out again.
- The mean is of spreads, so one hour far enough over can lower it: 6 spreads beside 2 usual hours is enough to start.
- Heart rate variability by day weighs nothing. The watch leaves it out while both its weights are 0.

- **Sleep in the pack.** The watch counts 20 points under usual as the worst and 15 over as the best, from when Sleep moved less. So that every version of the two apps agrees, those two stay, and the iPhone sends the usual and the last 7 nights nearer to last night: each difference divided by 2.2 (`sleepPointsAsOne`). An older watch app then gets the same number as a new one, and a new watch app is right with an older iPhone app too.
- **How far the Sleep rule of Dec 29, 2026 moved the live number.** On the 337 mornings of a made-up year that have an ATP, an hour after waking, what the watch shows, 0 to 100, moves 4 points on average and 27 at most. Its word changes on 36 of them. At the end of the day the figures are much the same. The morning ATP, where Sleep is a tenth, moved 0.7 on average and 3 at most.
- **Each part has a mark**: raising, neutral or lowering. It lowers from -0.2 down (`loweringFrom`) and raises from +0.1 up (`raisingFrom`). Between the two it is neutral, so a usual day, which ends with Activity at -0.16, is not called raising. With nothing known it has none. Apple shows only two marks and says a steady part raises the score. So when ours are compared with Apple's, count a neutral one as raising. The mark shown stays neutral. The watch app's Settings page lists the three with their numbers.
- **A missing reading, or one with no usual yet, changes nothing.** With nothing known in any part there is no live number.
- The number has no memory of its own: it is worked out from the whole day so far each time. The same readings always give the same number, however often it was refreshed.
- **The usuals of this number** cover the 49 days before today and need 7 of them. A night under 4 hours of sleep is in none of the night's usuals, and its day is in none of the usuals for vitals by day. The usual bedtime and hours awake have their own window ("Up past his usual"). The morning ATP keeps its own windows.
- **The last 7 days** count for less the older they are: each for 0.7 of the one after it. So a hard day lowers the next day most and eases over days. It needs 3 of the 7.
- Every Load here is the day's effort points on the curve, without the quick start ("Load", below). Today's Load counts 0.6 and active calories 0.4, each as a share of his usual whole day. When one is not known the other counts alone. The recent days are weighted the same way. His usual Load counts as at least 5 here, and his usual active calories as at least 200.
- **Activity falls when a workout is saved**, as Apple's does, and does not ease the same day. While a workout runs in mTOR, its minutes and calories wait. For a workout in another app the watch cannot tell, so those count as they come.
- Load is worked out by the rule under "Load", from the watch's own heart rate and workouts. Sets ticked late and effort scores are known on the phone only. So the phone sends today's effort points, and when they are higher, they count.
- Effort from before he woke, such as dancing past midnight, is left out of today: the night's readings show it already.
- A workout finished in mTOR counts from the watch's own files at once, also when Apple Health does not get it. When Health has it too, it counts once.
- **Heart rate variability by day** is RMSSD since he woke, without workouts, the hour after each, naps, and readings with more than 20 steps around them. Around means in the same 5 minutes or the 5 before. Each reading is set against his usual by day for that hour of the clock, in spreads. The number is the middle one of the last 5 of the last 6 hours, and it needs 3. It is never set against the night's usual: the two are not on one level. It weighs nothing since Dec 30, 2026, and the usuals are still sent, so a fit can bring it back.
- The usual of an hour of variability is from the readings of that hour and of the ones before and after it, on 7 days or more. A reading in an hour with no usual is passed over.
- The usual heart rate of an hour is from that hour alone, on 7 days or more. An hour with no usual is passed over.
- Older watch apps count the whole day's heart rate at rest instead: the middle value of each 10 minutes awake that has a reading, without naps, workouts and the hour after each, then the lower quarter of those. It needs 6 such stretches. The iPhone still sends its usual.
- Apple's value for the day never stands in for heart rate asleep here.
- Blood oxygen is the mean of the night's readings, read by the iPhone. Some watches sold in the United States have none, and then it changes nothing.
- A nap is what the phone calls a nap: under 2 hours, between 9 AM and 10 PM.
- Load and Sleep stand in for Apple's Training Load and sleep score, which apps cannot read. The new inputs below come nearer, and are off.
- With no morning ATP today there is no live number.
- The day goes on past midnight until the next night is in ("Past midnight" below).

**Up past his usual**

A late night takes points off while he is still up.

- It counts the larger of two: the hours awake over his usual hours awake, and the hours past his usual bedtime. They are not added.
- Half an hour is free. Each hour after takes 6 of the 100 the watch shows, 20 at most (`late` under `live`).
- Both usuals are the mean of the 28 days before, from 10 days. Bedtime is when he went to bed, by the clock where he slept. Hours awake run from waking to the next bedtime. A bedtime before 5:20 PM or after 6:40 AM, and a day awake of under 8 or over 26 hours, are in no usual.
- **Away from home only the hours awake count.** After a flight the clock says early evening or late night when his body does not. Home is the time zone that most of those 28 nights were slept in. Away means that the watch's clock differs from home's at that moment.
- It is not one of the three parts and has no mark. It is taken off after them.
- With no usual, as from an older iPhone app, nothing is taken off.

**Why the live number changed**

Sergio said yes to this on Dec 30, 2026. The watch's Body screen has one line for the last change, under "This morning 72". It names the cause and the points. It gives no advice and no praise. The face parts keep only the number and its word. `LiveWhy.swift` has the rule.

| The line | When it shows | Its points |
| --- | --- | --- |
| "Weights saved. 7 spent" | A workout was saved since the last look, and the number is a point or more under what it was before the workout began | The number the watch showed at the last look before the workout began, less the number now. What the hours up and the heart rate took since that look is left out |
| "Up 1.5 hours past your usual. 6 off" | The hours up take a point or more off | What they take off now. It grows as he stays up |
| "Nap, 1 hour. 15 back" | A nap is in, and gives a point or more back | The number now, less what it would be with no nap |
| "Heart rate far over your usual for 2 hours" | The day's heart rate first counts as far over | None: the fall is in the number, and it holds for the day |
| "Sleep under your usual. Sleep leads" | The day's first look, and Sleep is the part that takes most | None |
| "Night readings off. Vitals lead" | The same, with Vitals | None |
| "Hard days behind you. Activity leads" | The same, with Activity | None |
| "Sleep over your usual" | The day's first look, no part lowers the number, and Sleep raises it | None |
| "Sleep near your usual" | The same, and Sleep is near his usual | None |

- **A look** is each time the number is worked out after a read, by the watch app or by the ATP face part. The watch keeps the number of each look of the day, with what the hours up took and the day's heart rate reading. It keeps one for each look at which any of the three had changed, 300 at most. It also keeps what the last look saw: the newest saved workout, the naps, whether the heart rate was far over, and the words about the hours up.
- **The line stays until another change has a name.** Calories burned through the day lower the number a little and have no line. So the points of a line can be less than all the number has moved.
- **A workout** is named as on the iPhone, such as "Weights", "Run", "Bike" or "Jump rope" (`WorkoutKind.shown`). One done in mTOR is "Weights", not its program day. "Workout" is for Other and a type Apple adds later. One under way has no line until it is saved. One that takes under a point has none. Load that the iPhone adds later for the same workout changes no line.
- **A workout's points run from before it began.** The minutes and calories of a workout in mTOR wait until it is saved. Those of a workout in another app count as they come, so the number falls at each look while it is under way. So the points are counted from the last look before the workout began, and a run that took 8 says "8 spent" also when 7 of them were gone before it was saved. With no look before it began, as on the day's first look, what it took is not known and it has no line.
- **What has its own line is not in a workout's points.** The hours up and the heart rate can lower the number while a workout is under way. So the number now is worked out with what both were at that look before it began, and the points are the fall to that.
- **With two changes between two looks** the line names one: the hours up before the heart rate, the heart rate before a nap, and a nap before a workout.
- **A part leads** when it is marked as lowering and takes more than the other two. Of two that take as much, Sleep is named before Vitals, and Vitals before Activity.
- **The first look of a day** names the hours up, the heart rate or a nap when one of them already counts. A workout that began before it has no line, since the number before it was not seen. With no part known to lower it and no Sleep, there is no line.
- **Hours** are said to the nearest 5 minutes under an hour ("40 min"), and after that in the half hours that are over ("1 hour", "1.5 hours"). They are all the hours up, with the free half hour: at 1 hour up, 3 points are off.
- **The heart rate line says 2 hours** because that is the fewest full hours the rule counts (`leastHours`).
- **VoiceOver** reads the line with the word points: "Weights saved. 7 points spent", "Up 40 minutes past your usual. 1 point off".
- **No live number, no line**: with no morning ATP today, and while the app must be updated. A line of another day never shows.
- **Not known:** the watch cannot tell a short night from a broken one, so it says "Sleep under your usual" and not "Short night".

What the five made-up days below say, with the time each line first shows. The watch looks every half hour here.

| Day | The lines |
| --- | --- |
| 1. A lifting day | 6:30 AM "Sleep near your usual". 6 PM "Weights saved. 6 spent" |
| 2. A day off after a short night | 6 AM "Sleep under your usual. Sleep leads". 3 PM "Nap, 1 hour. 15 back" |
| 3. Two workouts and a late night | 6 AM "Sleep over your usual". 8 AM "Run saved. 8 spent". 7 PM "Weights saved. 9 spent". 10:30 PM "Up 1 hour past your usual. 3 off". 11 PM "Up 1.5 hours past your usual. 6 off". 11:30 PM "Up 2 hours past your usual. 9 off" |
| 4. Coming down with something | 7 AM "Night readings off. Vitals lead". 2 PM "Heart rate far over your usual for 2 hours" |
| 5. A flight | 4:30 AM "Sleep under your usual. Sleep leads". 9 PM "Up 1 hour past your usual. 3 off". 9:30 PM "Up 1.5 hours past your usual. 6 off". 10 PM "Up 2 hours past your usual. 9 off". The easy walk takes under a point and has no line |

**Five made-up days.** He is usually awake 15.5 hours and in bed at 10 PM. His usual Sleep is 82, his usual day Load 11 with 600 active kcal. The numbers are what the watch shows. The word is Steady until a row names another, which then holds for the rest of that row. `LiveLateTests.swift` has them.

| Day | What happens | The watch shows |
| --- | --- | --- |
| 1. A lifting day | Sleep 84. Up at 6:30, lifts 5 to 6 PM, asleep at 10 PM | 6:30 AM 71, noon 70, 4 PM 69, 6 PM 63, 7 PM 62, 10 PM 61 |
| 2. A day off after a short night | Sleep 48, heart rate variability a little low in the night, an hour's nap at 2 PM | 6 AM 28 Low, noon 28, 3 PM 43, 6 PM 43, 8 PM 42 |
| 3. Two workouts and a late night | Sleep 86. A run at 7 AM, lifts at 6 PM, up until 12:30 AM | 6 AM 74, 8 AM 66, 11 AM 65, 2 PM 64, 5 PM 63, 7 PM 54, 8 PM 53, 10 PM 52, 11 PM 45, midnight 39 Low, 12:30 AM 36 |
| 4. Coming down with something | Sleep 78, wrist temperature and breathing up in the night, heart rate far over usual from 11 AM | 7 AM 46, noon 46, 2 PM 45, 3 PM 39 Low, 4 PM 38, 6 PM 38, 9 PM 38, though the heart rate has eased |
| 5. A flight | Sleep 60, up at 4:30 AM, watch off 10 AM to 3 PM, an easy walk at 5 PM, same time zone as usual | 4:30 AM 45, noon 44 Low, 6 PM 44, 9 PM 41, 10 PM 34, 11 PM 29 |

**Past midnight**

Sergio, Dec 30, 2026: the number stays until he sleeps. Before that it was gone at midnight, on his latest nights. `LongDay.swift` in FuelCore has the rule, for the iPhone and the watch.

- **A day of ATP ends with the next night's sleep, not at midnight.** Until then the live number, its late cost, its word and the Load aim go on. When the new morning ATP comes, it takes over. How a morning ATP is worked out does not change.
- **One day on every screen.** The watch app, the ATP and Load parts of its face, Today with the pages behind it, and the iPhone widgets all stay on the day he woke up on. Today says it: "Tue, Jan 15, until you sleep". Food, weight and training go by the date, so they start again at midnight. Today keeps the planned workout until the day ends. So does the heart rate variability part, which shows the time of its reading.
- The iPhone works that day out as it stood at the end of its date, and goes on sending it. So its Load has no minutes after midnight: those are in the next day, as before. The live number counts them, from the watch's own heart rate, workouts and calories since he woke.
- After midnight there is mostly no usual heart rate for the hour, so that reading stays as it was.
- [The watch](body/live/past-midnight-watch.png) on made-up data at 23:30, at 00:30, once the new night is read, and with the new morning. The app ran at those times in a simulator, and the clock in its corner is the Mac's own. [Today at 00:20](body/live/past-midnight-today.png).

| What happens | What the number does |
| --- | --- |
| He sleeps, and the watch has read 2 hours or more of it | The day is over. Until the iPhone has sent the new morning, Tor shows the old morning ATP, dimmed, and says to open mTOR on the iPhone |
| A nap after midnight, under 2 hours | The day goes on. The nap gives nothing back, and the hours awake still count from the morning. Sleep with gaps of up to 3 hours counts as one |
| A night with no watch on | The day ends 24 hours after he woke. The iPhone ends it sooner when it is 2 hours past his usual wake time, once it works the scores out again. Until it ends, the number can show for a while after he is up, with its full late cost |
| The watch restarts | Nothing is lost. The day's scores and what was read are in files, also that the night was read |
| A flight | The day goes on, whatever the date is there. It ends with the next night, or 24 real hours after he woke. Away from home only the hours awake cost points. The watch reads the day again from its midnight on the new clock. Where it is still the date before, as after Auckland to Honolulu, it reads from the last midnight there, and keeps that start when the date there moves on. A day that was not read before then starts at the new midnight, as it does where the date there is the day's own, as after London to Los Angeles |
| The clock changes in the night | Nothing. Hours awake, hours past his bedtime and the 24 hours are all real hours |

- **Why 24 hours.** It needs no usual and no clock, so it holds on a flight and in any season, and yesterday's number never lasts through a second day.
- The day ends at midnight, as before, when it had no morning ATP, and with an iPhone app that does not send when he woke.
- If the iPhone can already work out an ATP from a short sleep, that one takes over: there must be 20 readings of heart rate variability in it.

Settings, Apple Health on the iPhone says for each day how many readings of heart rate variability reached Apple Health while he was awake. They are the ones since waking, workouts included. How many the watch takes on a usual day is not known yet, and with under 3 in 6 hours that vital says nothing.

**New inputs for the live number, behind a switch that is off**

Sergio, Dec 29, 2026: the live number should match Apple's Readiness almost entirely. Its screens in the Health app (iOS 27.3) name what each part looks at, and ours stood in with other sums. The new inputs are nearer to those. They only feed the live number: Sleep, Load and the morning ATP stay as they are on every screen. The result is still mTOR's own estimate, never Apple's number.

- **The switch** is `new` in `inputs`, under `live` in `scores.json`. It is `false`, and then nothing changes. The numbers of the new inputs are beside it. The weights stay until a fit on the new inputs asks for others ("Fitting to it" below), so turn it on together with that fit.
- **The iPhone sends the new inputs either way** (`inputs` in `docs/watch-sync.md`), and the watch app's own switch says whether they count. One that is missing, as from an older iPhone app, leaves the old one in its place.
- `LiveInputs.swift` in FuelCore works them out, and `LiveReady.swift` uses them.

**Sleep: a separate score of 100.** It takes the place of mTOR's Sleep for last night, his usual and the last 7 nights. How far it is from his usual counts as before.

| Part | Points | Apple says | The sum here, a guess |
| --- | --- | --- | --- |
| Duration | 50 | From how long he slept [a] [b] | 50 from 8.3 hours. Under that, 3.1 is taken off times the square of the hours short [c] |
| Bedtime | 30 | From when he fell asleep, over the last 13 nights [a] [b] | Against the mean of the 13 nights before, by the clock where he slept. Later: 17 minutes are free, then 0.225 a minute. Earlier: 40 are free, then 0.4 times the root of the rest [c] |
| Interruptions | 20 | From how often he woke and how long he was awake [b] | 12 minutes awake are free, then 0.25 a minute |

- **Apple's own** are the three parts, their points, the 13 nights and what each part looks at. Apple does not publish how a part gets its points, so every curve is a guess.
- The curves for duration and bedtime were fitted by someone else to their own nights [c], and are taken over unchanged. The one for interruptions is ours. That source counts wake-ups. On iOS 27.3 the points followed the minutes awake and not the number of wake-ups, so the number is left out.
- All three were checked against Apple's own points on Sergio's Mac. Neither those points nor the readings are here.
- Not known: whether the sleep goal set in Health moves the duration points, what a night with very little deep or REM sleep loses, and what Apple does with fewer than 13 nights. Here it takes 3 nights. Under that, and for a night with no stages, the points of the part go to the others.
- His usual rests on the 49 nights the live number looks at. The first few of those have fewer nights before them, so their bedtime part is less exact.
- Minutes awake are the ones between falling asleep and the last waking. Lying awake before the first sleep is not in them.
- Hours needed, wake time and time in bed are not in this score.

**Activity: Training Load as a percent.** For the recent days it takes the place of our Load.

- Apple says Training Load is effort times length, the last 7 days against the last 28 [d]. The Mac check gave the same unit: effort (1 to 10) times time, added up by day.
- Here: effort times minutes of the 7 days before today, a day on average, against the average of the 28 days before today. A day with no workout is 0. The 28 hold the 7. That, and giving each day the same weight, is a guess.
- A workout with no effort score is left out. The effort he gave counts before Apple's estimate. Apple left some workouts out of its own sum for a reason that is not known; here all with an effort count, but for the ones in the next line.
- As in Load, each minute counts once: with two records of one workout his own score wins over the estimate, and of two of the same kind the higher. A strength workout over 3 hours was never ended and is left out.
- With readings from fewer than 28 days, or no effort in any of them, there is no percent and our Load counts for the recent days as before.
- Within 20% of usual is steady and counts 0 (`spare`). From 50% it counts in full (`full`). Apple shows five words from well below to well above, and a [2024 report](https://triathlonmagazine.ca/gear/apple-gets-even-more-serious-about-endurance-training-features-and-fitness-with-new-watch-operating-system/) puts their limits there. Apple's own pages do not.
- **A week well below usual raises Activity**, and one well above lowers it. The usual counts as at least 20 a day (`leastUsual`), so that one walk after idle weeks does not cost a lot. That is a guess.
- **Active calories** are yesterday's alone, against his usual day, as Apple shows today and yesterday. The old rule takes the last 7 days.
- Today's own part is unchanged: today's Load and active calories.

**Vitals: a typical night raises.** The check of the old rule found two faults. A night with every reading near usual counted as nothing. And its free zone ends at half a spread for heart rate variability and heart rate asleep, so a reading only somewhat off usual already lowered the part.

- A reading within 2 spreads of usual is typical and takes nothing off (`typicalSpreads`). Past that it does, in full at 3 (`offWidth`). Apple publishes no width, so both are guesses.
- **With no reading of the night off, the night gives at least +0.3** (`typicalRaises`). Heart rate variability above usual, or a low heart rate asleep, can still raise it further, as before.
- **The day's readings are judged apart from the night's**, as Apple shows them, and then added. So a day reading that is off takes off its own part and no longer wipes out a good night. A typical day adds nothing by itself.
- How far each reading can take the part down or up is unchanged.

a. Apple, [Track your sleep](https://support.apple.com/en-us/108906), read on Dec 29, 2026.
b. Apple, [the watch guide on the sleep score](https://support.apple.com/guide/watch/view-your-sleep-score-apded441a669/watchos), read on Dec 29, 2026.
c. MulletBoy, [Approximating Apple's sleep score, v5](https://gist.github.com/MulletBoy/5025c85c276bb70854879ea5e57153dd). Not by Apple.
d. Apple, [the watch guide on training load](https://support.apple.com/guide/watch/track-your-training-load-apde4c07a6cf/watchos). Only the search excerpt was read.

**Beside ATP, and not in it**

- **The 7 night trend**, in words: up, level or down. It is the mean heart rate variability of the last 7 nights against the plain mean of the nights before them, back to 60 days. Within half a spread is level. It needs 4 of the 7 nights and 7 before them.
- **A warning** when last night's wrist temperature or breathing rate is far above the mean of the 30 days before. Far means more than 2.5 spreads above it, and more than 0.5 degrees C or 1 breath a minute above it. A night below that mean never warns, however far. It is one night and one reading at a time: readings are not mixed, and a hard day or a short night before changes nothing. It is not an early warning: a rise shows as an illness starts, not days before. Before and after this rule, on a made-up night with the wrist below usual and breathing above it: [Today](body/warning-up/today.png), [Wrist temperature](body/warning-up/wrist.png), [Breathing rate](body/warning-up/breathing.png). It names the reading and how far off it was, with the tile's own difference: both numbers as they are shown, one taken from the other. It gives no diagnosis.

**Load**

The aim is a number close to Whoop's strain, on the same 0 to 21. Sergio chose this on Dec 24, 2026. It copies that score, and a day without lifting is where the two differ most.

Sergio chose the numbers below on Dec 29, 2026, after a study of his days with both devices. Before that a minute earned `x × 0.64 × e^(1.92x)`, a lifting minute added 1.5, the curve was `4.9 × ln(1 + points / 13)`, and resting heart rate was the day's own value. Days without lifting read low then, and hard cardio most of all. Whoop does not publish its rule, so the match is a fit and not a copy.

- A minute at `x` of the way from resting to top heart rate earns `x × 0.64 × e^(4x)` points. That is the shape of Banister's rule with a growth of 4, where his is 1.92: a hard minute counts for far more than an easy one. A minute under a quarter of the way earns nothing.
- Top heart rate is 208 less 0.7 for each year of age in the profile, or the highest minute of the last 30 days if that is more.
- Resting heart rate is the mean of Apple's values of the 30 days before, never the day's own first. The day's own value moves by several beats from one day to the next, and through the day itself. That moves the quarter of the way with it, and drops or adds many easy minutes.
  - The mean needs 5 of the 30 days to have a value, as in the study.
  - With fewer, as in the first days with the watch, the day's own value counts. With none of its own, the mean of the few counts. With no value at all it is 60.
  - The phone works it out and sends it to the watch with the top heart rate, so both measure today between the same two.
- Heart rate always sets a workout's Load when at least half of its minutes have one, short gaps joined. With less, such as when the watch came off after a minute, its effort score does, for all of its minutes. Without an effort score, what heart rate there is counts. His own score wins over Apple's estimate, and two records of one workout count once.
- For effort, 1 is a quarter of the way up and 10 is the top. That runs higher than heart rate, most of all in lifting. So the points are multiplied by how the two compared in his own workouts of that name in the 30 days before: the middle one, from 3 workouts with an effort score and heart rate in at least half of their minutes. Until there are 3, by 0.5, which is a guess.
- Each minute of lifting adds 2.4 points on top of its heart rate. This is mTOR's own choice, so that an hour of lifting with no heart rate stays about 10. Whoop does not publish how it scores lifting and can change it, and a later change there is no reason to fit this again. Lifting is a workout done in mTOR, from its first tick to its last, or a strength workout by any app in Apple Health. A session with two records counts each minute once.
- A set ticked hours late stretches mTOR's own session. So a pause of more than 30 minutes between two ticks is left out, and what remains is joined with any other app's record. Two waits are kept however long, in a workout of 3 hours or less. One is from Start to the first tick, when the watch saved the workout after its last tick. The other is after the first tick, when two or more sets were ticked after it. Sergio chose the second on Dec 24, 2026.
- Sessions from an older tracker have no tick times. There, another app's record counts in place of mTOR's when it covers a quarter of it or more.
- A strength workout over 3 hours, by any app, was never ended, so its minutes do not count. Only the parts that mTOR's ticks show do. A lift with no length to trust, no heart rate and no effort score has no Load, which is not zero.
- The number of sets does not change Load. Sets with no time, such as ones brought from an older tracker, show in the day and add nothing.
- Heart rate is one mean a minute from Apple Health, whichever devices wrote it. So a minute that the watch and Whoop both measured counts once, at the mean of the two.
- A day's or a workout's points become `4.0 × ln(1 + points / 13)`, held to 21. A day's Load adds a quick start to it, below. By themselves, an easy half hour walk is about 4.5, a moderate hour about 10, an hour of lifting with no heart rate about 10, and a hard hour about 16. Easy is 35% of the way from resting to top heart rate, moderate 50% and hard 80%. It takes about 2,460 points to reach 21.
- Every day is worked out from its readings each time, none is kept. So a change of the rule changes past days too, and usual Load is always on the same scale as today's. The change of Dec 29, 2026 did that with no setting: every past day, the usual and each aim moved with it. So did the quick start of Jan 1, 2027. Nothing logged changes.
- Other numbers read the Load and were not fitted again then: the hours needed ("Sleep"), a hard day of 13 or more and an easy one of 2 under usual (the week view and "What moved"), the least usual Load of 5 in the live number, and the 0.5 for an effort score with nothing to compare it with.
- Readings up to 10 minutes apart are joined by a straight line, because outside a workout the watch looks every few minutes.
- A day's Load has the minutes from its midnight to the next. A workout that runs past midnight is measured to its end, with the next day's heart rate, so its day has one Load on every page. Its own Load has all of its minutes.
- A day with no heart rate, effort or lifting time has no Load. It is not zero.
- Nor has a workout with no heart rate, no effort score and no lifting time of its own.

**The quick start of a day's Load.** Sergio, Jan 1, 2027: Load "is going too slow at first when compared to whoop". Whoop's strain climbs fast through the first brisk minutes of a day and slowly after. The curve above takes far longer to get there. So the day's Load, and only it, is made of two curves:

- `M = 4.0 × ln(1 + points / 13)`, the curve above.
- `Q = 4.0 × (1 - e^(-soft / 2))`. Soft points are what a minute earns by the rule above, but it starts to count 20% of the way from resting to top heart rate, rises evenly, and counts in full from 30%.
  - Only time awake counts: not the night's sleep, nor a nap.
  - A lifting minute adds its 2.4. A minute that counts by an effort score counts in full.
- The day's Load is `(M^6 + Q^6)^(1/6)`, held to 21. That is about the larger of the two: `Q` early in a day, `M` from then on.
  - `Q` is never over 4. From a Load of 6 it adds 0.1 at most.
  - Minutes under 20% count nothing, so a quiet day stays near 0.
- The numbers are fitted to one band's day strain and workout strain, not to its strain by the hour. So how the line climbs through a day is not checked against Whoop. They are `load.quickStart` in `scores.json`.
- A workout's own Load has no quick start, also on its page and in lists. So a short walk can be lower by itself than what the day shows.
- The Load by the hour, the usual, the aim, the week view and the widgets all go by the day's Load. The watch shows the iPhone's.
- **ATP works from the day's effort points, without the quick start.** Today's Load and the usual Load inside the live number are `M` alone. So the live number reads as it did before, and falls no faster. Sergio chose this on Jan 1, 2027.

## Where the readings are kept

They are read after each Apple Health read of the page and by itself (see "When it reads"). `HealthRead.swift` in FuelCore chooses what to read and what to do when Health fails, and `HealthReader.swift` on the phone holds only the calls of HealthKit. `BodyDays.swift` makes one record a day, and `BodyStore.swift` keeps them on the phone in `Body/`, beside `fuel.json`, one file a month.

- They stay out of `fuel.json`. They are a copy of what Apple Health holds, and a heart rate for each minute would make every save and backup of the log far larger. The folder is also left out of the phone's backup. When `read.json`, which says how far the reading got, is lost, everything is read again from Health. A lost month alone is not noticed: only the days read again come back.
- The first read takes the last three to four months first, which is what today's scores need, and shows them. Then it goes back to the oldest reading, a month at a time, newest first. An older month that cannot be read stops only the ones before it. One of the first three to four stops the read, and the next read goes on there. Later reads go back from the last read: the first one of a day 7 days, the others of that day 2 days. So a reading that reaches Health more than 2 days late comes in at the next day's first read.
- A day keeps the midnights it was filed by (`DayZones.swift`), and its minutes count from its own `start`. The day of a move runs from midnight in the old zone to midnight in the new one, so it has 21 or 27 hours after a move of 3, and no minute is in two days or in none. After a move west that lands when the old zone is already a date ahead, the new zone starts with the next date where he is, so his evening keeps its date. That holds too when the last read had begun that date: it begins again where he is, what was read of it counts for the date before, and its own record is dropped.
- **A past day is written and read by the clock where he was that day**, not by the phone's clock now. The app sends the time zone beside a time (`zone`), and the page writes the time in it: a night in the zone it was slept in, a workout and the moment Load got to its aim in the zone of that moment. The hours of steps and burn are by the clock the day was filed by, so the answer also says when they began and ended (`begins`, `ends`). `DayZones` keeps when a move was first seen (`at`). So on the day of a flight, what came before is by the old clock and what came after by the new one. A move found before `at` was kept counts from its first whole day. A night for which Health gives no time zone takes the kept one when it is read (`BodyStore.swift`); its saved record stays as it is.
- The page's read of weight, burn and workouts files its days by the same midnights (`HealthRead.swift`), so after a flight a weigh-in or a workout stays on its day. Days that start at other midnights than the phone's are asked of Health apart, with intervals of their own length.
- For some stretches Apple Health fails on totals by the hour or minute. Such a month is read in halves, down to single days. A day that still fails has none of that reading, and the rest goes on. Active and resting energy go together: when one fails, the day has no burn. When the steps by 5 minutes fail, the day has no heart rate variability by day, since nobody can say he was still. The page's burn is read the same way, and a day where active energy, resting energy or the watch's hours fail has no burn there. Heart rate is the exception (next line).
- A day Apple Health gives no minute means of heart rate for is worked out from the day's own readings, with a sample query an hour at a time (`RawHeart.swift`). A workout's series counts heart rate by heart rate. Each device or app counts once in a minute: the mean of its readings there, then the mean of those. Apple weighs its own means by time and does not say how, so such a day can differ a little from what Apple would have said. If any hour of the raw read fails, the day has no heart rate at all, never a part of it. A locked phone saves nothing and reads again later.
- Days that were left without a heart rate before this way of reading are tried once more, newest first, a day at a time. A read that is cut off goes on from the last day tried. Nothing else is read again.
- When iPhone, watch and other apps recorded the same sleep, one of them counts: one with stages first, then Apple's own. But in a night the watch has under half of the sleep another app recorded, such as when it died, the longer record counts, often with no stages. The half is of the whole night. With half or more, or none, the watch changes nothing about that rule. Sergio chose this on Dec 27, 2026.
- A nap is under 2 hours asleep, all of it between 9 AM and 10 PM. Stretches of sleep up to 3 hours apart are one broken night. Two hours or more in the daytime add to that day's sleep.
- Each night keeps when he was asleep and how many readings its heart rate variability is from. After a change of what is kept, everything is read again once (next lines).
- **After an update that changes the records**, the old ones stay and the scores go on coming from them. The months today's scores need are read into `Body/Next` first. Once all of them are in, they take the place of the old ones. Each older month then stays until its own turn. A read that is cut off, by a locked phone or a closed app, goes on where it stopped, and the old records stay as they were.
- In `BodyStore.swift`, `version` goes up with every change of the records or their rules. `scoredFrom` is the oldest version whose records still give the right scores. When a change would make those scores wrong, raise it too.
- When the old records do not decode, or are from before `scoredFrom`, no score is worked out from them. Today then shows the last scores worked out, which it keeps in `Body/today.json`. It shows the same when the old records end before last night, or else the scores of the day before.
- Until the swap, Today says "Updating your readings after the update. Keep mTOR open." and from when its scores are. There is nothing to tap. Scores of an earlier day are worded as that day's, with no advice for today. The watch and the widgets keep their last scores, with their day.
- When Health gives nothing to read again but mTOR's own workouts, such as with access taken away, no read is under way. The old scores stay with their time, and the line is "No Health data found. Check Settings, Health, Data Access."
- **With access taken away**, Health gives no error, and nothing but the workouts mTOR wrote itself. Those do not count as readings here. When it gives nothing else, the records stay as they are, and the next read that finds something goes back from the last one that did, as any read does. When one kind gives nothing any more, the days read again lose it (the last week at the next day's first read), and once it is back everything is read again from its first reading.
- After a flight, older days still to be read keep the midnights of the zone they were filed by, not the new one, so none is read in part or twice. Records read again after an update, or after a month that does not open, keep those midnights too.
- A new kind of reading alone needs no new version. It is read from its first reading on, month by month, and the records in use stay in place. Those months are read whole: a night's blood oxygen, say, needs that night's sleep, so one kind cannot be added to a record by itself.
- A workout keeps the effort Sergio gave it, else Apple's estimate, marked as one, else none. Whether apps can read the estimate is not confirmed on his phone.

## When it reads

Once Apple Health is connected, Sergio never has to tap a button for it. "Read Apple Health" stays as a spare.

| Read | When | What comes in |
| --- | --- | --- |
| The page's | mTOR is opened, or comes back to the front | Weight, body fat, lean mass, burn and workouts. Then the body readings |
| The live ATP's | mTOR is opened or comes to the front, and Apple Health has a new heart rate or workout: every 5 minutes at most while mTOR is open, and once an hour at most for each while it is closed | Today's heart rate, calories, sleep, heart rate variability and workouts, for that number only (`docs/watch-sync.md`, "Live ATP on the iPhone") |
| By itself | Apple Health has new steps or sleep: as they come while mTOR is open, and once an hour at most while it is closed | The body readings only |

- Apple Health wakes the app, also when iOS has closed it (`HKObserverQuery` with background delivery, in `HealthReader.swift`; when a read runs, waits or is owed is in `BodyRuns.swift` in FuelCore). It needs an entitlement and no new permission. It starts after the first read that worked, and again at each launch. An empty file `health-connected` beside `fuel.json` says so.
- iOS decides when, and does not promise a time or a read each day. It gives about half a minute. It does not wake an app that was swiped away until it is opened again. Developers report that Low Power Mode, or Background App Refresh switched off, can stop the wakes too.
- Health and the files are closed while the phone is locked. Then nothing is read, nothing kept is changed, and no error shows. It tries again at the next unlock if the app is still running, else at the next wake, else at the next open. The app tells Health it is done every time: after three wakes with no answer, Health stops waking it.
- One read at a time (`ReadTurns.swift`). Updates of the body readings asked for together are one. New steps or sleep that come while one is under way make it go round once more, so none are read past. The page's read stops one under way and goes first, because someone is looking at it, and the update then goes on from the last month that was saved.
- **Until last night is in**, today has no scores and mostly no readings. While a read is under way or after one that failed, Today does not draw that as an empty day: it shows the last scores worked out (`Body/today.json`) with their day, as after an update, under one line that says why (`waits`, from `BodyRuns.waits` and `Reply.shown`). It ends when today's months are in. A day with a night in it, or with its ATP, is shown as it is. The watch and the widgets are not part of this.
- Today asks for its day again on each return to mTOR, and when the page's read failed. A day that cannot be worked out while mTOR is in the background, as on a locked phone, does not replace the one on screen.
- That Health is connected is kept in browser storage. If that is lost, the page takes it from the app having read the body readings before.
- The page alone decides how weight, burn and workouts are merged, and it does not run in the background. So they come in at the next open, with no tap. That rule is not copied into Swift.
- Scores worked out in the background reach the watch at once only if iOS kept the app in memory. If not, they go with the next open.
- A read refreshes the scores and the open screen once, at its end. While older days are still to be read, it also does so as soon as today's months are in. New readings can start another round of the same read. If that round is cut off, what the rounds before it saved is shown then.
- The open screen asks for its scores again after each read, and after entries from the watch are added and saved, because Load counts their sets. That is Today, the ATP line or chart on Progress, and the 30 days on Settings, Apple Health.
- Settings, Apple Health says when it last read, the page's or the background's, whichever is later. While older days are still being read, it says which month it has gone back to.

## What Today is given

`BodyScreen.swift` in FuelCore works out one day at a time and the page only draws it.

- Resting heart rate is marked when it is Apple's value for the day, in Health today, on ATP opened and in the 30 day table.
- The chips on ATP opened are points against a night where every reading is usual, which scores 68. Each reading gets its share of the way from there, so they add up to ATP less 68. They do not add up to the difference from Sergio's usual ATP, and "How ATP is worked out" says so.
- On ATP opened, "your usual" is the weighted one ATP is judged by. So it can differ a little from the usual on Today, which is the plain mean of 30 days. The normal range is from the lower to the upper quarter of the 30 days before.
- A warning shows on Today and on ATP opened. The trend shows on ATP opened, and Tor on Today says it to VoiceOver.
- A usual needs 7 nights. VO2 max and weight are not taken daily, so 2 readings make their usual.
- A difference of nothing as shown is "same". So is breathing within 0.15 a minute.
- Steps, burn and active calories are kept by the hour. The same time of day is the time of the last read of Apple Health. Burn is what Health holds, active and resting, not the daily burn on Progress. Active calories by the hour are for the shared file of Apple's scores: they say how many there were when a score was saved.
- Tonight's bedtime is the mean wake time of the last 14 nights less the hours needed. The first nights after a move are left out, as for Late. After midnight, until the night is in, Today stays on the day before ("Past midnight"), and with no ATP that day it is the bedtime of the night that ends that day, with what the Load of the day before adds.
- Weight uses the petri dish on a scale line from `docs/today-health.md`.

## What the week view is given

`BodyWeek.swift` in FuelCore works out the marks and the title, and `BodyHabits.swift` what helps and hurts. The page only draws them. The "Last 7 days" row on Today opens it. Every cut-off is in `scores.json`, under `week` and `habits`.

**The chart**

- It ends today. Week is 7 days and Month is 30 days, one mark a day. 6 months is 26 marks, each the mean of 7 days. A mark is then 10 to 12 px wide on a phone, which is as narrow as a band colour can be read. A mark a day over 6 months would be under 2 px.
- In a week every value is written. In the longer two only the lowest and the last ATP and the highest Load are, and a finger on the chart shows any other.
- LIFT is written out in a week. In a month a small ink square stands for it. In 6 months it is left out.
- A day with no ATP breaks the line. A mean of 7 days needs 3 of them.
- Today's Load is not all there, so it is in no mean of Load, here or in the title, as on the Load page. Today keeps its own mark in a week and a month.

**The title** is the first of these that fits:

| Finding | Rule | Order in Week, Month, 6 months |
| --- | --- | --- |
| ATP dipped after hard days | A hard day has a Load of 13 or more: an hour two thirds of the way from resting to top heart rate reaches it by itself. An ordinary hour of lifting stays under it. ATP fell 10 points or more from the morning of the first one, within 2 days of the last one. It is back when it is where it was that morning | 1, 2, not used |
| ATP rose or fell | The means of the first and the last third, each 3 marks or more, are 8 points or more apart | 2, 1, 1 |
| ATP said Go every morning | All 7 days | 3, not used, not used |
| One low day or week | 15 points or more under the mean of the others | 4, 3, 2 |
| Nothing stands out | The mean ATP and Load, or that there is too little yet | last |

**What helps, what hurts**

- The 30 days end yesterday: the last night and this morning's ATP are what yesterday led to.
- Each habit gets one line, for the outcome with the larger gap. Bedtime is held against ATP only, because Sleep is worked out from it.
- Protein, kcal and the last meal count only on days marked complete. The protein target is today's: mTOR keeps no older ones. The kcal line is 2,200.
- The last meal needs the time food was logged, which mTOR keeps as `at` on each entry from this version on. Older days are on neither side. So is a day filled in later, or with breakfast or lunch logged after 9 PM.
- The time of a meal is by the clock where he was then (`DayZones`), so a flight does not make past dinners late or early.
- For the last meal only, a day runs to 4 AM. Food logged before then counts with the evening before, also when it is filed under the new day. Calories stay on the day it is filed under.
- A food copied from another day between midnight and 4 AM was not eaten then, so it is left out. A day whose only dinner was copied in then has no known last meal.
- A dinner logged before noon, or a last food before noon, was not eaten then, such as after Copy last day at 8 AM. That day's last meal is not known.
- A dinner copied from another day before 5 PM was not eaten then either, such as after Copy last day at 1 PM. A day whose only dinner was copied in so early has no known last meal.
- A set counts once, for the main muscle of its exercise. Muscles are put together as legs, chest, back, shoulders, arms and core. When it was the same group each time, the line names it.
- Two habits that fell on the same days, or on opposite ones, both show, and the lower one says which of the two it was and that either could be the reason.
- With no line to show, it names the habit that needs the fewest more days, and how many on each side.

## What moved a reading

`BodyMoved.swift` in FuelCore works out the card "What moved it" of a reading's page and of the Sleep page (`docs/today-pages.md`): its title, at most three rows and the note. The page asks with `bodyMoved(id, day)`, where the Sleep page is `sleep`, and is answered at `window.fuelBodyMoved`. It draws the card and works out none of it, but for two rows that are facts and not patterns: the bedtime on Sleep, and the kcal of another app's workout on Burn (`docs/today-pages.md`, "Task 9, as built"). The numbers are in `scores.json`, under `moved`.

| Reading | What is looked at |
| --- | --- |
| Heart rate variability, resting heart rate | An easy or a hard day before, the last meal before 8 PM or later, a night under 7 hours or not, a bedtime over an hour late |
| Breathing rate | A hard day in the two days before |
| Sleep | The last meal only |
| Sleep on time | No pattern: of the last 7 nights, the two furthest under the normal range, then last night |
| Steps, burn | No pattern: the hours that were far from their own usual |
| Wrist temperature, VO2 max, weight, hours of sleep | Nothing. There is no card |

- **A row is about the day shown.** It takes what yesterday or last night was, and holds the days like it against the others of the 30 days before. After an ordinary day there is no row for Load.
- **The day shown is in no pattern.** One far night would otherwise be a reason for itself.
- A hard day has a Load of 13 or more, as in the week view. An easy one is 2 or more under the usual Load.
- **Sleep has no row for a part of itself.** The hours asleep and the bedtime are in the score, and the Load of the day before is in the hours needed.
- A day is on neither side when it is not known: no Load, food not marked complete, or a meal with no time. For the last meal, so is a day filled in later, with breakfast or lunch logged at 8 PM or later, with dinner logged before noon, or with dinner only copied in before 5 PM: it was not written down as it was eaten. The 4 AM rule above holds here too.

**The two limits.** With three things to look at and only 30 days, chance alone makes gaps that look like reasons. So a pattern shows only when both hold:

1. **8 days or more on each side** (`leastDays`). A mean of a few days moves with each of them. "What helps, what hurts" takes 5, for scores that he looks up himself. Here the card names a reason, so it takes more. More than 8 would leave out most weekly habits: two hard days a week are 8 or 9 in 30.
2. **A gap over the reading's usual change from day to day** (`leastChanges`, 1 time). That is the mean change between one night and the next. A smaller gap is no more than any night does by itself. When good and bad nights come in rows, neighbours are alike and that change looks too small. So it is never taken as less than the mean difference between any two of the nights. For Sleep the gap is also at least 4 points.

How often a page showed a pattern on 600 made-up months where nothing is related, over the four readings:

| The made-up months | Pages with a false pattern |
| --- | --- |
| Each night on its own | under 0.1 in 100 |
| Good and bad nights in rows (each keeps half of the one before) | 0.3 in 100 |
| His habits in rows too | 0.9 in 100 |
| Both in long rows (0.7 of the one before) | 3.3 in 100 |

With no limits, more than half of the pages would claim something. `BodyMovedTests.swift` keeps the first three rare. The limits cannot see one thing: a reading and a habit that both drift over the same weeks look related. And a real but small effect, under one usual change, does not show.

**A late bedtime** (`docs/design/dec29-sleep-causes`, section 2). Heart rate variability and resting heart rate have one more row, the morning after he fell asleep over an hour after his usual (`lateBedtimeMinutes`, 60). His usual is the one of the Sleep page: the mean of the 13 nights before.

- **Never for an early night**, and none after an ordinary one. Sleep has no such row: bedtime is part of that score.
- **90 days, not 30** (`bedtimeDays`). If one night in seven is late, 30 days hold about 4, and the row would never pass 8. So this row alone holds the late nights of the 90 days before against the others of those days. With under 8 late nights there is no row, and nothing says so.
- **Its usual change** is from those same 90 days, by the rule of the second limit. The other rows keep their 30, and so does "Too few days to compare yet."
- **It is one more row of the card.** Rows stay at three at most, the largest gap first.
- **Late and short nights are often the same nights.** The two rows can never have exactly the same days (`sameAs`), since one counts 90 days and the other 30. So both are looked at over the 90 days before. Of the nights that were late, short or both, when 6 in 10 or more were both (`sameNightsShare`), the lower of the two rows says "Mostly the same nights as …, so either could be the reason." (`mostlyAs`). This holds only when last night was short and both rows are among the three. The share is a starting point.
- **The title names both**, "A late bedtime or a short night is the likely reason.", when the two are mostly the same nights, both pushed the way the reading went, and one of them is the first row.
- **The note** says "Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30." With the bedtime row alone it says "A pattern from the 90 days before, not proof."
- The 600 made-up months above have no bedtimes, so the table does not count this row. How often it shows by chance is not measured.

**The title** names the largest gap that pushed the way the reading went. With rows and none that did, it says "Nothing here explains it.", and at the usual "It is at your usual." With no row it says "Nothing stands out." With under 16 nights it says there are too few days. The note always says it is a pattern, not proof. Two rows that part the days the same way say so (`sameAs`), as nothing here can tell them apart.

**Steps and burn** are not held against habits: the hours happened. Hours in a row on one side of their usual are one stretch. It gets a row when it alone is further from its usual than the day so far usually changes from one day to the next. An hour that is not over is left out. It names the workouts in those hours. The kcal of another app's workout is known to the page only.

## What a reading's page is given

`BodyReading.swift` in FuelCore works out the page behind one health tile (`docs/today-pages.md`): the tile itself, the normal range, the marks of a week, a month and 6 months, and a title for each. The page asks with `bodyReading(id, day)` and is answered at `window.fuelBodyReading`. The page draws it (`docs/today-pages.md`, "Task 3, as built").

- **The number, usual and chip are the tile's**, from the same code, so the two cannot differ. A usual needs 7 nights, or 2 readings for VO2 max and weight. Until then the page is told how many earlier ones are in.
- **After an update**, while the readings are read again, the page follows the tiles: it shows the tile Today shows, with the day it is from, and says an update is under way. The normal range, the marks and the lines under them come only when the old records give that very tile.
- **Burn** also gets the day's kcal at rest and from moving, which add up to the tile's number. With no active calories kept it gets neither.
- **The normal range** is the middle half of the values the usual is the mean of. For wrist temperature it is within 0.5 °C of the usual, where Today never shows a notice. VO2 max and weight have none.
- **Marks.** A week and a month have one a day, and 6 months 26 means of 7 days, each of 3 days or more. VO2 max has no week, and its 6 months are 6 calendar months. Weight has no marks. A day with no reading is a gap, never zero. With nothing in 6 months there are no marks at all.
- **Resting heart rate** shows either the values from sleep or Apple's for the day, whichever today's tile is set against, never both.
- **Steps and burn by the clock.** The page also gets the day's running total from midnight: one point at the end of each full hour, and last the tile's number at the time of the last read of Apple Health. A past day runs to midnight. A usual day is the mean of what the days before had by each hour, and ends at the usual full day, so at the time of the last read it gives the tile's usual. A day counts only with its total and all 24 hours, and with fewer than 7 there is no usual line. Only hourly totals are kept, so nothing finer is shown. The hours are those of the clock where he was that day. On the day of a move they are those of the old zone, and the hours past the 24th are in the last one.
- **Steps and burn.** The chart, the normal range and the lines under it are of full days. Today is marked "so far" and is in no mean and no title. The tile's usual stays the one by the same time of day.
- **The last 7 days** are set against the usual. For sleep on time, whose number is already those 7, it is last night. **The last 30 days** are set against the 30 before.

**The title** of each span is the first of these that fits:

| Finding | Rule | Spans |
| --- | --- | --- |
| Nothing to say | No reading in the span. VO2 max then says how far it went from the first mark to the last | All |
| Too few for a mean | There are readings, and no 7 days with 3 of them | 6 months |
| No usual yet | How many nights are in. With more than 7 marks, that too few of the last 30 days have a reading | All |
| No reading today | The day shown has none, and how many of the six before do | Week |
| Under your usual | Steps only: on how many days it was. With a gap, of the days with a reading | All |
| Up or down | The means of the first and the last third, each 3 marks or more, are half the normal range or more apart | Month, 6 months |
| The highest | Burn only, which has no good side | All |
| Level | No mark is outside the normal range | All |
| Back to your usual | A mark was outside the range and on the bad side of the usual, and the last one is on its good side. Not for breathing or wrist temperature, which are good near it | Week |
| Furthest off | The highest or the lowest mark outside the range, whichever is further from the usual. The usual is a mean, so it can lie outside the range | All |

## What the Load page is given

`BodyLoad.swift` in FuelCore works out the page behind the Load cell (`docs/today-pages.md`). The page asks with `bodyLoad(day)` and is answered at `window.fuelBodyLoad`. The page draws it (`docs/today-pages.md`, "Task 6, as built"). The number, the ATP word and the aim on the page are Today's own.

- **The day's line** is the Load up to each hour, from the same minutes and the same rule as the Load itself, quick start too. It never falls. Its last point is the day's Load. For a day that is not over it ends at the last read of Health, or at the last minute that counts if that is later.
- **A usual day** is the mean, hour by hour, of the full days with a Load among the 30 before. It ends at the usual itself. Like the usual, it needs 7 of them.
- **Shares** are of what made the day's Load, never one Load divided by another. Two records are one session when both are lifting or have one name, and they share half or more of the shorter one. It is named after mTOR's own and then the longest. Any other two that overlap stay apart, and a minute they share goes to the shorter one. Of lifting only the minutes Load trusts count, so not the wait before a late tick. A lift over 3 hours with no set times has no length, and what it did is in the rest of the day. A workout that runs past midnight gives the next day its minutes. The rest of the day is what is left, and the whole percents add up to 100. A day with no points and no soft points has none. The parts add up to 100: each gets its part of the effort points, weighted by `M^6`, and of the soft points, weighted by `Q^6` ("Load"). On any but a light day that is its part of the effort points.
- **Reached and passed** are the first minute by whose end the Load got to the low end of the aim, and the first that took it over the top. Each says which session was under way.
- **Why the aim.** One spread is the standard deviation of the days the usual is the mean of, and at least 2. The page is told when that floor holds it, and when the aim is not what the plain rule of the band gives: Rest leaves room up to 5 and an aim is at least 2 wide.
- **The walk.** An easy 30 minute walk is 30 minutes at the middle points and soft points a minute of the walks of the last 30 days and today. It adds what the rule says those add to the day's. Only for a day that is not over.
- **Week, month and 6 months.** A day over that day's aim is marked. 6 months are 26 means of the full days of 7, each of 3 or more. The last 7 full days are set against the usual, and the last 30 against the 30 before.
- **After an update** the page follows Today's numbers. The history comes only when it gives that same Load and aim.

The title of a week or a month is the first that fits: no Load in it; no usual yet, so how many days are in; no Load on the day shown (week only); no aim on any of its days; then how many days were over their aim. 6 months say up or down when the first and last third of the weeks, each 3 or more, are 1 point or more apart, and else that it is level.

## What a workout's page is given

`BodyWorkout.swift` in FuelCore works out the page behind a walk or a workout in My day (`docs/today-pages.md`): its minutes by heart rate zone, its heart rate, the usual Load of its name and the earlier ones. The page asks with `bodyWorkout(day, start, name)` and is answered at `window.fuelBodyWorkout`. The page draws it and picks the words (`docs/today-pages.md`, "Task 7, as built").

- **The Load is Today's,** from the same code, so the two cannot differ.
- **Five heart rate zones**, asked for by Sergio on Dec 30, 2026. They only sort the minutes: Load never reads them. Each zone has its minutes, how many of them count for Load, and the points those earned. A minute with no heart rate is in none, so the zones add up to the minutes with one.
  - **They are Apple's.** From iOS 27 a workout in Apple Health keeps the zones it was measured by (`zoneGroup(for:)`), and Health gives the ones he has now (`preferredWorkoutZoneConfiguration(for:)`). [Apple's page](https://developer.apple.com/documentation/healthkit/accessing-workout-zone-data) asks for access to workouts and heart rate, which mTOR has, so there is no new permission. The workout's own come first, so its page has the limits the Fitness app has for it, then the ones he has now. Limits another app gave one workout are not his and are left out.
  - The minutes can differ a little from Fitness. mTOR sorts one mean a minute, the one Load goes by. Apple adds up seconds.
  - A workout over midnight whose first day has no heart rate goes by the resting and top heart rate of the next day, whose minutes it has.
  - A minute is sorted by its whole beats, and Apple's limits are rounded to whole beats, as the page shows both.
  - **mTOR's own five** stand in when Health gives none, such as before iOS 27, or gives limits that do not make five zones, or cannot be read. The card then says that mTOR could not get five from Apple Health, which is true each time. They go by the resting and top heart rate of Load and start at 0.25, 0.4, 0.6 and 0.8 of the way (`zoneFractions`). So Load starts to count exactly where Zone 2 starts, and hard minutes start with Zone 4. 0.4 and 0.6 are where exercise science (ACSM) starts "moderate" and "vigorous".
  - **Apple's limits do not meet Load's.** Load counts from a quarter of the way, which is usually inside Apple's Zone 1. So the page is sent that heart rate (`countsFrom`), and the card says from where in the zone minutes count and how many did.
- **Hard minutes** are 0.6 of the way or more, whatever their zone. They decide only whether the page says that a walk fits every day, and it names that heart rate (`hardFrom`).
- **Heart rate or effort score.** The page is told the effort score only when the Load came from it, and whether it is Apple's guess. What heart rate alone would give is sent too, so a lift can say what lifting added.
- **A workout's name** is what the page calls it. One done in mTOR is called by the program day ticked inside it, or else the last one ticked that day.
- **The usual** is the mean Load of earlier workouts of that name in the 30 days before, once there are 3. Until then the page is told how many are in.
- **The last three** are the newest earlier ones of that name from the last 90 days. Two records of one workout count once, and one under way at the same time not at all.
- **Kcal** is not worked out here. The page shows Apple Health's figure, and only for another app's workout.
- The numbers are in `scores.json` under `workoutPage`.

## What the Sleep page is given

`BodySleep.swift` in FuelCore works out the Sleep page (`docs/today-pages.md`, "Task 5, as built"). The page asks with `bodySleep(day)` and is answered at `window.fuelBodySleep`. The parts and the hours needed come from the code that works out the score (`BodyScores`), so the rule is written once.

- **Points.** Hours gives whole points out of 100. Bedtime and Time awake have points of 0 or below, out of 0: what they took away. Those two are rounded down, and the points left go to the one that lost most by that. So the three add up to the score shown. A part with no value is left out and takes nothing.
- **The page shows parts only when they are of the score Today shows.** Otherwise they would not add up to it.
- **The need** is in whole minutes that add up: where it starts, what the Load of the day before and the night before added, what naps took off, and what the limits of 6:00 and 9:30 changed.
- **Why more was needed.** `need.reason` is `hard` when the Load of the day before was 13 or more (`hardLoad` under `week`), and `short` when the night before added 20 minutes or more (`reasonShortMinutes`), in the whole minutes shown. When both hold, it is the one that added more minutes, and `hard` on a tie. It is left out on an ordinary day, with no Load the day before, and when no more was needed than where the need starts.
- **What cost the most** (`costs`, `docs/design/dec29-sleep-causes`). A cost is what the score would gain if that part alone were perfect. For the hours it is the score with all the hours needed, less the score. For bedtime and time awake it is the points they took, as above. The costs need not add up to what is missing from 100.
  - The list has the largest first, only costs of 5 points or more, and two at most (`cost` under `sleep`). On a tie: hours, then bedtime, then time awake. It is empty when nothing cost much.
  - Each has an id and whole points. The ids are `hours`, `late`, `early` and `broken`. `early` is the bedtime part on a night he fell asleep before his usual. The page has the words for each id, and an id it does not know has no row.
  - A part that is not counted yet has no cost.
- **The usual of the stages** (`usualStages`) is each stage's usual percent of the whole bar of a night: Deep, Core, REM, Awake and time asleep with no stage.
  - A night's share of a stage is its seconds over the seconds of all five. The usual is the mean of those shares over the nights with stages in the 30 days before, never the night shown. So it is a mean of percents, not the percent of the minutes added up.
  - It needs 7 such nights (`leastNights` under `usual`). Under that it is left out, and `stageNights` and `stageNightsNeeded` say how many are in and how many it takes.
  - The usual percents are whole and add up to 100, rounded as the page rounds the night's own: down, and what is left goes to the ones that lost most.
  - `above` and `below` name the stages well away from the usual: the night's share is 2 of the stage's own spread or more from its mean, and 4 percent of the night or more (`stages` under `sleep`). The page says so in words. It is in no score, and it is no advice: a watch only estimates stages.
- **Also last night** (`also`) is what is in no score. Today it has one id, `heart`: the heart took long to settle. It has the minutes it took and the minutes it usually takes.
  - Settling is the time from falling asleep to the middle of the first half hour whose steady heart rate is within 3 beats of the night's lowest. Steady is the middle value of a half hour asleep, as for the resting heart rate.
  - The usual is the mean of the 30 nights before, from 7 nights with a heart rate.
  - The line is given only when settling took an hour or more over that usual, and 1.5 of his own spread over it (`heartSettle` under `sleep`). It can be given on a morning when nothing cost much.
  - It changes no score. ATP already counts the heart, so points here would count it twice.
- **Stages** are given only when what recorded the night tells them apart. Time asleep that was not told apart is shown as its own stage from one minute up.
- **Hours asleep** have a week, a month and 6 months of marks, as a reading does. Their titles count the nights under where the need starts.
- **The last 7 and 30 days** are of the score, set as on a reading's page.
- **After an update**, the page follows Today, as a reading's page does, and gives no advice.

## Apple's score beside ours

Apple's Readiness runs from 0 to 10, and apps cannot read it. So Sergio copies it from Apple's app now and then, in a few seconds on the watch, and the numbers of the live ATP are later fitted to it. He asked for this on Dec 24, 2026. On Jan 1, 2027 he also chose a double tap on the iPhone's back, which reads Apple's page from a screenshot ("A double tap on the iPhone" below). mTOR never reminds him.

- **On the watch.** The last row of the Body screen, under the readings and "This morning 72", says "What does Apple say?". It opens one screen. The crown sets 0 to 10, in whole numbers as Apple shows them, and Save keeps it. Nothing is filled in until the crown turns, so our own number cannot lead his and a stray tap saves nothing.
- **The three parts** are under the number and above Save: Fitness, Vitals and Sleep, all optional. Fitness is Apple's name for the part its support article calls Activity, and the data keeps `activity`. Sergio asked for Apple's own words on Dec 25, 2026. Save stays at the foot of the screen, so a quick log is still the crown and Save, and the three are on the screen with it. What comes after them, the sleep score and Undo, a finger scrolls to. The sleep score or Undo is always there, so the foot of the list always fades. The three rows are 40 high, as Sergio chose on Dec 27, 2026, and all three show whole above Save. For that the number's box is 42 high and the gaps are 2. ([Picture](body/apple-words.png) of the screen and two lists, drawn on a Mac from the app's own view by `body/source/apple-words.sh`. It is not yet seen on a watch or a simulator.)
  - Each row starts at Add, which means he has not answered. A tap opens that part's list: Raising and Lowering side by side, then Apple's words from best to worst, then Other and Not shown.
  - **Raising and Lowering** are the heading Apple lists the part under, one tap each. The same word can sit under either, so neither is ever worked out from the other. A second tap takes one away, and the list stays open.
  - **A word** closes the list. A tap on the word already picked takes it away. Other is for a word or line that is not in the list.
  - **Not shown** is his answer that Apple does not list the part. It takes away the word and the heading, as there is nothing to have either.
  - The row then shows the word, with an arrow up on lime for Raising or down on sun for Lowering. With a heading and no word it says Raising or Lowering. A word too long to stand beside the part's name, as "Higher than usual" is, goes under it. On a watch narrower than the Ultra such a word is still cut in the row, and takes two lines in the list.
  - A quick log that skips the parts is therefore kept apart from one where he looked and Apple showed none, and a fit must not read a skipped part as neutral.
- **Apple's sleep score**, 0 to 100, is under the three parts on the first log of a day only, because Apple Health does not give it to apps. A tap gives it the crown, and one more tap takes the number away. Save works without it.
- **Undo.** After Save the screen says what was saved, with Undo, and closes by itself. With VoiceOver on it stays, and a double tap on "Saved" closes it. The last one saved can also be taken back later, at the end of the same screen, for as long as the watch keeps it: until 2 days after the iPhone has it. After an undo of a day's only log, the next one is the first again.
- Every word on these screens is 14 points or more, in Black and in Light.
- **What is kept:** Apple's score, the marks, its words, its sleep score, the exact time, and our live number at that moment with the morning ATP and its three parts, each from -1 to +1. A part with nothing known is left out. Scores saved before the three parts keep the points of the four there were then. With no live number, only the morning ATP is kept, and with none, nothing of ours.
- **Same range.** The fit (task fuel-02c67287), which started on Dec 29, 2026, counts on how many scores ours and Apple's are in the same range, beside the average gap. It counts with the live number's four ranges, 0 to 1, 2 to 4, 5 to 7 and 8 to 10, on both whole numbers, and never with the morning ATP's three bands. They are `ranges` under `live` in `scores.json`, and `liveWord` in `ScoreSettings.swift` names the range of a number. `fuel-compare` with one file prints the count for the numbers the watch showed ("Tune before showing" below), and `fuel-compare apple` prints it for each rule it fits. Both go by the same four ranges. A gap of one point can be the same range (6 and 7) or not (7 and 8), so read both numbers.
- **On the iPhone**, Settings, Apple Health says how many are saved and how far ours is from Apple's on average. Ours counts as a tenth of itself there, so 72 is 7.2. It is the mean of the differences without their sign, over the scores that have a live number of ours, as it was when he saved each one. It also says on how many days there is a score, against the goal of 28, and how many scores have two or more parts on Lowering. Those are the ones that tell whether Apple adds its three parts up or lets the weakest lead.
- **The file.** One button there shares a file with the scores, and with what is needed to fit to them for those days and the 49 days before each: the readings (`BodyDays`), the daily scores, the times of lifting, the age in the profile and the rule in use (`scores.json`). It is made at the tap and deleted from the phone when the share sheet closes.
- **Where they are.** On the phone they are in `Apple/scores.json`, beside `fuel.json` and not in it: `fuel.json` is copied to iCloud Drive each day, and these hold numbers made from health readings. The folder is left out of the phone's backup too. So they leave the phone by that button only, and a new iPhone starts without them. "Erase all data" and a restore leave them alone, as they do the readings.
- Scores saved before the words keep their marks and read as no word. Sleep can be Very High, High, OK, Low or Very Low (`veryHigh`, `high`, `ok`, `low`, `veryLow`): read from a picture, or typed before Jan 1, 2027. Those say a level, not how the recent nights compare with usual, so never turn one into a comparison. Fitness's `reduced` and `increased` mean what they meant, under new names.
- `AppleScores.swift` in FuelCore holds the word lists, keeps the scores and works out the average, and `AppleShare.swift` makes the file, which carries each part's word and mark. How they travel is in `docs/watch-sync.md`, "Apple's score".

**A double tap on the iPhone**

Sergio, Jan 1, 2027: "Can't you look at the info and log it automatically a couple of times through the day?" Apps cannot read Apple's Readiness, so he does one thing: with Readiness open in the Health app, he double taps the back of the iPhone. That runs a shortcut of two actions, Take Screenshot and mTOR's "Log Apple's Readiness". The log on the watch stays as it is.

- **The handover.** The second action takes the picture of the one before it by itself. iOS starts mTOR for it, also when it is closed. It needs iOS 26 or later, the first with a button in such a notice. Settings shows the steps only there.
- **What is read.** The score, the sleep score, and for each part its heading and its line, turned into the words of "Apple's words" below. `PictureText.swift` finds the words on the picture with Vision, on the phone, and `AppleReading.swift` in FuelCore says what they mean.
- **Two pictures make one log.** Sergio, Jan 1, 2027: "What if i just take 2 screenshots? One from the numbers and one for the rest". For 5 minutes after a read log, another picture only fills in its missing parts and sleep score. It needs no score, only a heading with a part under it. With another score it changes nothing. Else it adds what is missing, names what differs and replaces nothing. With no such log a picture without a score saves nothing. A log typed on the watch is filled in the same way by a picture with the same score, within two minutes of it. After that, a picture without a score fills it too, up to 5 minutes after it.
- **A number is never guessed.** It must be on the card named Readiness, whole, from 0 to 10, at least 1.3 times as high as every other line there, and in the range of Apple's own word beside it. With none of Apple's four words on the card, or with two, it does not count. Vision often passes over a digit that stands alone, so the card is then looked at again in a few framings. All that find a score must find the same. The sleep score goes by the same height, so a date is never taken for it. One that cannot be read is left out. With no card of last night's sleep, the sleep score is the number in the ring beside Sleep Score. It must be whole, from 0 to 100, stand apart on the right with no word close beside it, and be the only one there. When it is missed, that place is looked at again in the same few ways.
- **A part that is not on the picture is unanswered**, never Not shown. So is one under both headings. A line cut off before its word is whole gives its heading and no word. A line that is not known is Other. A number or a chart with no letter in it is never part of a line. Under Sleep Score, a level that is the whole line, such as "High", is that level.
- **The round check mark** before each part's name is read as a sign or a letter, and does not count as part of the name.
- **Health's tab bar** floats over the foot of the page. It is found by two of its words side by side, Insights, Longevity and Browse, or by one of them alone low on the picture. The top of the bar is an estimate, and words beside the bar or just over it can still be in view. So from there down to the bar's names, a line counts only when it makes one of Apple's words whole, and the ring's number counts. Nothing else from the top of the bar down is read. A line that ends close over it gets no word unless one of Apple's is whole in it.
- **One screen of the page** held Fitness and Vitals on Sergio's iPhone on Jan 1, 2027. The tab bar was over the Sleep part, so Sleep is unread on the first picture, and the second one is for it.
- **What is kept** is what the watch keeps, with the time of the double tap. Our live number is worked out again for it, for up to 8 seconds. It is the one that counts on the iPhone (`docs/watch-sync.md`, "Which live number counts"). One over an hour old is left out, and the morning ATP stays.
- **One typed on the watch counts over one read** within two minutes of it. Two typed on the watch both count, as before. A picture never changes what was typed: with the same score it adds what was left out, and with another score nothing.
- **The sleep score** is on one log of a day: the first that gets one. A first log without it, as when the ring was under the tab bar, leaves it to a later one.
- **The notice** says what was read, mTOR's own number, and Undo. After the first picture, while a part is missing, it says to scroll down and double tap again. After a second picture it shows the whole log, names what that picture says differently, and Undo takes back only what it added. After Undo it says so. A part with no answer says "Not read" when it was seen on the picture, and "Not on the screen" when it was not. A part named under the score counts as seen, also with no heading read over it. Such a part gets no answer. With nothing saved it says so, and what to do. ([Picture](body/double-tap.png), drawn on a Mac from the app's own view by `body/source/double-tap.sh`, without the frame iOS puts round it.)
- **The picture** is in memory only. mTOR never writes or sends it.
- **Checked by** `PictureWordsTests`, on drawn pictures in two arrangements. Vision cannot start on GitHub's virtual Macs, so GitHub tests with the words it found on them here (`words.json`), and Vision itself is tested on a Mac of your own. By hand, it is checked with `node test/apple/double-tap.mjs`, which hands such a picture to the app in a simulator. The simulator does not draw the notices of Shortcuts. The pictures say what Apple's page says. Some are in the layout Sergio saw on Jan 1, 2027, drawn with made-up values; none is Apple's page. Only a real iPhone has Back Tap and Apple's page.

**Fitting to it**

`fuel-compare apple` runs on the Mac only. It fits the live ATP to those scores, prints how close it comes and changes nothing. Run it again whenever there are new scores:

1. On the iPhone: mTOR, Settings, Apple Health, "Share scores and readings", AirDrop, the Mac.
2. `swift run -c release --package-path apple/FuelCore fuel-compare apple`

- **What it reads.** Share the file from an iPhone app with the Sleep rule and the Load rule of Dec 29, 2026 or later. One from before the Sleep rule has the old hours needed and no Late or Broken. The file holds each day's Load, which his usual and recent Loads come from, and the tool works out the Load of the day itself. So the tool refuses a file whose Load rule is not its own, and says to share it again: two rules would be two scales in one number. The newest file named "mTOR and Apple scores" in Downloads, or the one whose path is put at the end. Past scores, copied from Apple's Health app, can go in a plain list named "Apple scores.txt" beside it, one on each line: `2030-01-31 7:30 AM 6.5`. The file has readings from 49 days before the first saved score, so an older one cannot be used. One inside those days counts, but its usuals rest on fewer than 49 days, so our side can differ from what the watch showed: the tool says how many do. All of it stays outside every repository, and the tool refuses a file inside one. **What it prints comes from real health readings.** It never goes in the repository, a pull request or a task.
- **Only what was there at that minute counts**: heart rate, naps, workouts that were over, and sets ticked. The file has active calories by the hour, so the hour under way is worked out from its heart rate so far. A score from before he woke, or on a day with no morning ATP, is left out, and the tool says how many and why.
- **A whole number counts as anything that rounds to it**: 7 is 6.5 to 7.5. One with a decimal counts as it is. It is not proven that the dot on Apple's gauge sits between whole numbers.
- **The late night is taken off, not fitted.** Apple publishes nothing about one. The tool takes off what the watch would have taken at that minute, and fits the rest around it. For the heart rate at rest, the fit scales only the way from 2 spreads to full, and the 2 free spreads stay. So the report gives its full value on a line of its own.
- **The order.** What Late and Broken take from Sleep is fitted to Apple's sleep score, and kept only when they come nearer on nights left out. Then, together: `base`, `raise`, the three penalties, and one number for how sensitive each part is, with his marks. Each is held near today's number, so a few days move little. The share comes last.
- **The share stays at 0.35** until 21 days have a score. After that it moves only when 0.35 is outside its most likely range and the average gap on days left out is no larger for it.
- **Whole days are left out**, one at a time, and judged by a fit that did not see them. Weights are offered only when on those days they come nearer than today's, on more days nearer than further, are no worse on "within 1 point" and on Apple's four ranges, and beat always guessing the middle of his other scores.
- **How sure.** With nothing to offer it says it is not sure, however many days there are. On made-up people with a hidden rule, 12 for each case, the average gap on days left out fell from about 1.0 to 0.6 with 5 days, 0.5 with 10 and 0.4 with 28. Those had little noise. With much noise in Apple's score it stayed near 0.8 with 28 days. The hidden number was in the "most likely" range about 3 times in 4. With 5 or 10 days the tool cannot tell how low parts add up. With 28 it moved the share the right way in 7 of 10 made-up months, both for a plain sum and for "only the worst counts", and in none of 10 where 0.35 was right. Those counts are from before the Sleep rule of Dec 29, 2026. With that Sleep rule and the Load rule before Dec 29, 2026, it moved in 12 of 12 made-up months of a plain sum, and in 3 of 12 where only the worst counts. In the other 9 it stayed at 0.35. With the Load rule of Dec 29, 2026 too, in the first 12 made-up months of the tests, it moved in 12 of 12 of a plain sum and in 8 of 12 where only the worst counts, each time the right way. In the other 4 it stayed at 0.35. With the calm heart reading of Dec 30, 2026, it moved in 11 of 12 of a plain sum and in 9 of 12 where only the worst counts, each time the right way. Real scores will fit less well: the made-up ones come from the same readings the tool reads.

- **Old and new inputs.** Each run fits both on the same scores and first prints them side by side: the average gap, "within 1" and "same range", with today's weights and with fitted ones, and how far each sleep score is from Apple's. The full report then follows the switch in `scores.json`. Add `--new` or `--old` before the file for the full report of that one, with its weights. The new sleep score has no weights to fit.

`AppleFile.swift` reads the file and the list, `AppleMoment.swift` works out the parts at a minute, `AppleFit.swift` fits and `AppleTuning.swift` prints, all in `apple/FuelCore/Sources/fuel-compare`.

**Apple's words**

Apple publishes no list of what its Readiness screen says. The words below are the ones in the lines Sergio saw on his iPhone on Jan 1, 2027, all three under "Raising Your Score", and on his watch before that (watchOS 27.3), with what Apple's pages and others say, found by web search on Dec 26, 2026. Only the search excerpts were read, not the pages, so check a quote there before building on it. **Assumed** means nobody has been seen to read the word on the Readiness screen. Other takes whatever is missing. A change to a list goes in `ApplePart` for the watch and in `AppleReading` for the double tap.

| Part | Seen on the screen | Assumed |
| --- | --- | --- |
| Fitness | Lower than usual, from "Your activity has been lower than usual over the past few days" (Sergio, Jan 1, 2027). Steady, short for "Your activity has been steady over the past week" [1] [2] | Higher than usual, the opposite of the first. Apple's pages say "reduced" and "increased" activity [3] |
| Vitals | Typical, for Overnight (Sergio, Jan 1, 2027). Favorable, for Overnight [1] | Slightly Off and Notably Off. Apple uses all four of its vitals there [3] |
| Sleep | Higher than usual, from "Recent sleep score average has been higher than usual" (Sergio, Jan 1, 2027). High, alone under Sleep Score (Sergio, Jan 2, 2027) | About usual and Lower than usual. Very High, OK, Low and Very Low alone, Apple's other levels of a sleep score |

- **Fitness and Sleep compare recent days with usual.** Sleep's word is about the recent average of Apple's sleep score, not last night. Last night's score has its own field, 0 to 100. Apple can also say only a level under Sleep Score, as High was on Jan 2, 2027 and OK elsewhere [1] [4]. The double tap saves the level, and the watch's list has none, so Other takes it there. Other typed for Sleep and a level read from a picture do not differ. The number in the ring beside it is kept as the sleep score. That it is last night's is assumed.
- The heading **Raising Your Score** was seen [1] [2] [4]. **Lowering Your Score** is assumed: Apple says parts lower the score, and no source shows the heading.
- The order in a list is Apple's, best to worst, for Vitals. Fitness and Sleep go from what is assumed to raise the score most: less activity first, more sleep first. Less activity and steady activity both raise it, so their order is a choice.

1. Sergio, Dec 25, 2026, on his watch.
2. [The Apple Watch Readiness Score Is Wrong so I Built My Own](https://tej.as/blog/apple-watch-readiness-score-wrong), Oct 8, 2026.
3. Apple, [Understand your readiness score](https://support.apple.com/en-us/128112).
4. ActiveHood, [Apple Watch Readiness Score](https://activehood.com/apple-watch-readiness/), with a screenshot dated Dec 21, 2026.

## Why ATP is what it is

Sergio, Dec 25, 2026: the watch face showed an ATP nobody could explain from the Mac. So each time the live ATP changes, the watch sends the iPhone what its three parts were, what each reading in them gave and what a late night took off. `docs/watch-sync.md`, "Why ATP is what it is", has the rules.

- **To read it**: `node apple/why-atp.mjs` on a Mac that is paired with the iPhone. The iPhone may be locked, once it has been unlocked since it was started. It prints the newest record in plain words, how old it is and the last changes. `--all` shows all of the 7 days.
- A Mac can probably only read the files of an app that was installed from a Mac (`apple/install.sh`), not from TestFlight. The script says so when it is refused.
- **What it prints comes from real health readings.** It never goes into a log, a pull request or this public repository. Tests and docs use made-up numbers.
- It changes no weight and no score.
- "Erase all data" clears these records, unlike the readings and Apple's scores. So does Apple Health not being connected.

## Colours and chips

- Pink is a body reading, as in `docs/look.md`: the charts of the health readings and the normal range on a bar. The charts of Sleep and Load take the colour of their score (`docs/three-cells.md`, "The charts of Sleep and Load").
- **Three cells, picked Dec 29 and 30, 2026** (`docs/three-cells.md`), built on Today and the pages it opens, on the iPhone widgets and on the watch: Sleep is a bean asleep in a nightcap, ATP stays Tor, and Load is a cell like Tor with a barbell. Sleep is blue from 67, half full of blue from 34 to 66 and red at 33 and under: Whoop's steps, which Sergio chose. From 75 it has two sparks. These are Sleep's own, and the live ATP keeps its ranges. Load has the colour chosen in Settings inside its aim (Grape, Jade, Spring green, Sunny or Turquoise), red over it, a pale tint filling with the colour under it, and lilac with no aim. The cells are plain, one flat colour each, and Tor is half full of lime on Ease off and a melted red puddle on Rest: `docs/three-cells.md` has every colour as a named value. The scores card and the iPhone widgets take the card chosen in Settings: Night blue, Soft light, Sunshine or Violet. Tor gets arms on the iPhone and its widgets, in the pose of his colour, and none on the watch. `docs/today-health.md`, "Sleep is a cell asleep" and "Load is a cell with a barbell", has the rules.
- No score is a dial any more. Sleep is a mitochondrion, ATP is Tor, and Load is a heart. `docs/today-health.md` has the rules, and `docs/cell-looks/` the pictures. Nothing draws the two any more: Today, the pages it opens, the iPhone widgets and the watch draw the cells of the line above. Where a picture here has a Sleep or Load circle, the drawing replaces it.
- The three sit in the violet cell on Today, with Tor in the middle. Each has its name above it, and under Sleep and Load is a bar. The card has words only where a score is missing (`docs/today-health.md`, "The message").
- Today's aim for Load is marked in lime on the drawing, with "aim 11.5–14.5" under it. With under 7 days of Load there is neither.
- Every reading shows today's value with its unit, and a chip with an arrow and words: "4 above usual", "3 below usual" or "Same as usual". In Today's rows the chip has the number alone, or "Same", and the heading says "against usual". The chip is lime when the change is good, sun when it is worth a look, card colour when it means nothing either way (burn, weight).
- "Usual" is the mean of the 30 days before today. Steps and burn grow through the day. Until the day is over, their usual is the mean of what each of those days had reached by the same time of day. The chip uses that figure. A day that is over uses full days.

## The screens

**Today** (`docs/today-health.md`) holds what the Body tab showed. There is no Body tab. Settings is a gear at the top of Today, on the website at the top of Foods.

- A workout's kind: the reader puts Apple Health's activity number in words (`HealthReader.name`). Load goes by those words: two records of one session join by them, the effort scale learns by them, and lifting and walks are known by them. So they never change. A kind they have no word for is "Workout" there, and carries its own in `kind` (`WorkoutKind`), which is only said and drawn (`kindOf` in `page/today.js`). Records and saved workouts from before `kind` were named once, by a read of the workouts alone (`BodyStore`, `askKinds` in `page/data.js`). The usual Load on a workout's page still compares by the old words. When the ones compared are not all of its kind, it says "your usual workout".
- My day: each workout, in time order, then today's planned workout while it is not done and the card's button does not open it (`docs/today-health.md`). One workout recorded by two apps is one row, by the rule the Load page joins them by ("Shares", above). The row is mTOR's own, or else the longest. A workout done in mTOR shows its name, set count and minutes, on lime. Others are pink tint. Food is on Foods.
- Health today: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn, as rows of one card. Edit lets Sergio choose and order them by dragging: a row under "Hidden" is not on Today. The phone keeps the ids shown, in order. The others on offer: wrist temperature, VO2 max, weight, hours of sleep.
- The day arrows move one day at a time.

**ATP, opened** comes from a tap on Tor. Tor is at the top. Beside Tor it says the 7 night trend. Each of the four readings in ATP has a bar: a pink band for the normal range (the middle half of the last 30 days), a filled triangle above for last night, an open triangle below for usual, and a chip with the points it added or took. Then Today, with the Load range and what the day's mTOR workout brought, and Tonight, with the bedtime for the hours needed.

**The week** has Week, Month and 6 months. ATP is a row of marks in band colours joined by an ink line: a small Tor a day in Week, dots in Month and 6 months; Load is bars in its chosen colour under it; days with an mTOR workout say LIFT. The card's title states the finding in one sentence.

**What helps, what hurts** compares days with a habit against days without it, over the last 30 days. The habits come from mTOR's own log: protein target hit, kcal under or over a line, time of the last meal, sets by muscle group, steps, bedtime. The outcome is ATP the next morning or Sleep that night. A line shows only with 5 days or more on each side and a gap of 4 points or more, and it always shows both day counts. It is a pattern, not proof; the note under the list says where it comes from.

## Icons

Twenty-eight icons, each a piece of biology, as a nod to mTOR. They sit in a rounded square: 44 in My day, 40 where small, ink border, pink tint ground (lime for a done mTOR workout and for ATP, aqua tint for Eaten). Each is drawn in a 32 box with a 2px ink line. The ten health numbers have their own, with a thicker line in a smaller square on Today (`docs/look.md`, "Health drawings").

| Icon | Is |
| --- | --- |
| Sleep | Tor, the cell, dozing |
| Walk | kinesin, the protein that walks cargo along a track |
| Lifting | two atoms on a bond, as a dumbbell |
| Eaten | a meal as a molecule: protein, carbs, fat |
| Cardio | a mitochondrion |
| Heart rate variability | a nerve cell, as a star |
| Resting heart rate | the heart, with its two great vessels |
| Breathing rate | the lungs |
| Steps | Tor, walking |
| Bedtime | a petri dish with clock hands |
| Sleep on time | Tor asleep, with a clock behind him |
| Hours of sleep | Tor asleep on a pillow |
| Weight | Tor on the scale |
| Burn | a mitochondrion at work, cut open |
| ATP | Tor, awake |
| Load | a muscle fibre, striped |
| Body age | a slim DNA twist, a white strand and a lilac one |
| Lifting, on Body age | a sarcomere |
| Easy cardio | small blood vessels |
| Hard cardio | lactate |
| Lean mass | a muscle cut across |
| Wrist temperature | Tor, warm |
| VO2 max | a red blood cell with oxygen |
| Run | kinesin in a hurry |
| Bike | two rotors, as on ATP synthase |
| Swim | a cell with a flagellum, swimming |
| Jump rope | kinesin, skipping |
| Yoga | kinesin at rest |

A workout's icon goes by its kind (`workoutIcon` in `page/today.js`). Walk is for hikes too, Lifting for weights, core and anything done in mTOR, Run and Bike for their wheelchair and hand forms. Every kind without a drawing has Cardio.

The Eaten icon colours protein lime, carbs aqua and fat sun, as the Riptide Culture look does (`docs/look-culture.md`).

## Watch

One size, the Ultra, as in `docs/watch-look.md`, in Black and Light.

- The phone works out the scores and sends them in the pack. The watch does not read Apple Health for them. The live ATP is the one exception ("ATP through the day" above): the watch works it out from its own Apple Health, because the iPhone may be away. The iPhone works it out too. Change `docs/watch-sync.md` first.
- The Body screen ([picture](declutter/20-watch-body.png), "After", but with the names over the drawings): Sleep, Tor and Load in one row, each about 60 wide with its name over it. Sergio asked for the names on top and for the words to come off on Dec 26, 2026 (`docs/declutter.md`). Older watch pictures here have the names underneath and a block in the band colour. Sleep is the cell asleep and Load is the cell with the barbell (`docs/three-cells.md`, [built](three-cells/built/3-watch.png)). The three are 57 wide on the Ultra, with an ink line of 1.7 round each in Light and none in Black, and Tor has no arms. Load is the same drawing as the round face part, in the colour chosen on the iPhone. Until the iPhone sends that choice it is Grape. Under them "Load aim 6 to 8", with the range in bold. The Load itself is only in the cell. With no aim the cell is lilac with no lines, and there are no aim words. Then the readings against usual, numbers first (the bullet below). No band has a block: Tor says Go, Ease off or Rest by its colour and eyes, with no word. With a live number Tor says its range the same way, and the top one has two sparks ("The four ranges of the live number" above). A plain card over the readings only says what is missing. A day with an ATP and no range says "No Load range yet" where the aim would be. The 7 night trend is not on the watch: the phone's ATP page has it, and VoiceOver still says it with Tor.
  - **The list is the iPhone's "Health today, against usual"** ([design](design/dec31-watch-readings/README.md), [built](design/dec31-watch-readings/built/1-main-screen.png)): a heading, then a row for each reading ticked in Edit on Today, in his order, with its name, number, unit and how far from usual. It stands right under the cells, the aim and any warning. Sergio picked this on Dec 31, 2026: numbers first. The iPhone works out every number and colour (`docs/watch-sync.md`, "Today's readings in the pack"), and a row is not tapped. Missing, old and not yet synced are in part 2 of the design. With a pack from an iPhone app that sends no list, two tiles stand there instead, "HRV" and "Rest HR", under "This morning 72", as before. Drawn on the Mac with the app's own code and made-up data. Not yet seen on a watch.
  - **Tor shows the live ATP and its range, as on the watch face.** While there is a live number, one more line has the morning one: "This morning 72", plain under the list. Without one, Tor shows the morning ATP and that line is not there.
  - **Under "This morning 72" one more line says why the live number last changed**, such as "Weights saved. 7 spent". It is plain, 16 points, and wraps to two or three lines on a small watch. "Why the live number changed" above has every line and its rule. The app's text keeps its size at every text size setting.
  - **On a watch narrower than the Ultra the three drawings shrink to fit the width**, to 45 wide on the 40 mm watch. At 60 the row was wider than that screen, and every line under it was cut at both sides. There "What does Apple say?" also takes two lines. The aim line takes two lines on the 40 and 41 mm watches. The Ultra keeps 60 and one line. Still cut on the 40 mm watch with an older iPhone app: the name "Rest HR" over its reading. The other screens are laid out for the Ultra only.
  - The Load aim stays the morning's. Once Tor has another colour than the morning band had, the line says so: "Morning aim 11.5 to 14.5".
  - An old Sleep or Load is the dim body with a dim line and its number. None has two dashes and a dashed line: the dim body in Black, white with an ink line in Light ([built](three-cells/built/3-watch.png), "An old score" and "No score").
  - In Light, Tor has the same ink line of 1.7 as Sleep and Load. In Black there is none. An old Tor is the dim body with a dim line, in Light too. With no score he is white with a dashed ink line in Light, and the dim body with a dashed line in Black. Tor has no arms on the watch.
  - A warning, ink on sun, sits right under the aim, above the list, so it shows as the screen opens: "Wrist temp up". It only ever says up. Text is 14 points or more.
  - Built on Dec 25, 2026 ([picture](tor-everywhere/built/watch.png)): all of this. Drawn on the Mac with the app's own code and made-up data. Not yet seen on a watch.
- Face parts: ATP in a circle, Load in a circle, Load in a corner, one line ("ATP 72, Go · LOAD 12.6", then "ATP 72, Go" where that does not fit, and "ATP 72 · LOAD 12.6" last), and a rectangle with Tor, the band word and the Load range. The one line is plain text in every band, white on a dark face and ink on a light face: the system draws it in one colour. On a dark face, the rectangle's band word is in the band colour: lime for Go, sun for Ease off, coral for Rest. On a light face it is ink, because those colours cannot be read as text there. The circle, the rectangle and the one line show the live ATP and the word of its range: "ATP 62, Steady". Charged and Steady are lime on a dark face, Low is sun and Empty is coral. The Load range in the rectangle stays the morning's, as it is the aim for the whole day. Once Tor has another colour than the morning band had, it says so: "Morning aim 11.5 to 14.5". The rectangle also serves the Smart Stack. They sit beside the kcal left part in `docs/watch-look.md`.
- **Face parts of Today's readings** ([design](design/dec31-watch-readings/README.md), part 3): a wide one with the first two readings of his order in Edit, also a card in the Smart Stack, and a round one offered once for each of the ten readings. Built: [on a face](design/dec31-watch-readings/built/3-watch-face.png), [each round part](design/dec31-watch-readings/built/4-round-parts.png). Drawn on the Mac with the parts' own views and made-up data. Not yet seen on a watch.
  - **The round part** has the reading's drawing, the arrow against usual and the number: 17 in a part of 40, and 14 from four characters. Steps and burn are shortened from 1,000 up, "6.2k", and "12k" from 10,000. Weight from 100 up is whole, as its tenth does not fit.
  - **The wide part** has a line for each reading: its short name, the number, and the arrow with how far from usual, or "Same". The names are HRV, Resting HR, Breathing, On time, Steps, Burn, Sleep, Weight, Wrist temp and VO2 max. Units are left off.
  - **The drawings are the iPhone's** (`docs/look.md`, "Health drawings"), with no square round them. `apple/reading-icons.mjs` writes them into FuelCore from `BODY_ICONS` in `page/today.js`, and a test fails while the two differ. None was simplified. On a dark face the arms, stems and heat lines are white. In one colour the shapes are solid and their ink lines are cut out.
  - **Colours.** On a dark face the arrow is lime, sun or white, as the screen's chip. On a light face it is ink.
  - **No number is two dashes. No usual yet is the number with no arrow.** Weight is two dashes until it is logged today.
  - **A number that is not of now is dim with no arrow:** one taken daily that is from an earlier day, and steps or burn counted over an hour ago. The wide part shows the time of that count where the arrow was, "2:10 PM". A count from an earlier day has no time. A part changes by itself when the hour is up. VO2 max is not taken daily, so its last one shows at full strength with its arrow.
  - **Where the wide part has no number it says why:** "Open mTOR on your iPhone.", "Update mTOR on your iPhone." for an iPhone app that sends no list, "Connect Apple Health on your iPhone." or "Choose numbers on your iPhone: Today, then Edit." A round part shows two dashes in each case.
  - **VoiceOver says the unit**, what is left off and why a number is dim, and "Apple’s value for the day" for a resting heart rate that is.
  - A tap opens Body. The parts work out no number: they read the pack and the weight logged on the watch (`docs/watch-sync.md`, "Today's readings in the pack"). The words and states are `ReadingFace` in FuelCore, built on the screen's `ReadingList`.
  - watchOS has no screen to set a face part up. So the round part is one widget whose `recommendations()` offers the ten ready made, each named "Steps, against usual" and so on ([Apple](https://developer.apple.com/documentation/widgetkit/making-a-configurable-widget)).
- The round ATP part is Tor. ATP is the new name of the Ready score, from Dec 24, 2026. Sergio chose Tor that day, after seeing the ring on his wrist: its dark violet track showed as a bright band wider than the score, and nothing said whose number it was. Column "B. Tor" in `docs/body/ready-face/2-every-state.png` is the design, `1-on-your-face.png` shows it among busy neighbours, and `tor` in `docs/body/ready-face/source/gen.py` holds the shapes, drawn in a box of 56. The other columns are the versions he did not choose.
  - The part is about 40 points wide on his face, so the number, the colour and the shape carry it. Small words there cannot be read, so it has none.
  - Tor's body is a soft blob that fills the circle (`blob`), in the band colour: lime for Go, half full of lime for Ease off, red for Rest, where it has melted to a puddle, as `docs/three-cells.md` says. Until Dec 30, 2026 he was sun and coral. There is no ring, no track and no edge.
  - The number is ink, Bricolage, 22 in the box of 56, and smaller for 100. There is no word on Tor: its shape and eyes set it apart. Sergio chose this on Dec 24, 2026, as the word there was under 5 points tall.
  - Two eyes sit above the number, in ink: open with a white glint for Go, half covered by a heavy lid for Ease off, and white rings that look down, with a line under each, for Rest.
  - An old score: the body is #1B1638 with a dim line around it (#8C84B8), the eyes are shut with a small z, and the number is dim. No band colour.
  - No score: the same body with a dashed line, two dashes for the number, eyes shut.
  - On a face set to one colour: the body takes the face's colour at 36% (22% for an old score or none) and the eyes and number are white. The band colour is lost there, as it is for every part.
  - VoiceOver says "ATP, 72 of 100, Go" here, as the other sizes of the part do. Tapping it opens the same place as before.
  - The rectangle, which is also the Smart Stack card, has the same Tor, 44 wide, in place of its dial ([picture](tor-everywhere/8-watch-face.png)). On a light card Tor has a 2 point ink line. An old score, none, and one colour look as on the round part. The one line and the Load corner keep their look.
- **The round Load part is the cell with the barbell** ([picture](three-cells/settled/3-on-the-watch.png), [built](three-cells/built/4-watch-load-part.png)), the same one as on the Body screen, in Black, in Light and in one colour. Sergio picked it on Dec 29, 2026. It fits the circle whole, with its plates and its four fixed lines. `docs/today-health.md`, "Load is a cell with a barbell", has the rules, also for an old score and none. On a light face it has an ink line of 1.7. An old score and none have a line of 1.7 on a black face too. Wherever it has a line, the cell is drawn 1.7 smaller on each side, so that the circle does not cut the line. In one colour the fill is the brighter part, and the plates, the bar and the eyes say under, inside and over. VoiceOver says the same words and a tap opens the same place. The Load corner and the one line keep their look. Until Dec 30, 2026 it was the heart ([picture](cell-looks/7-heart-small.png)).
- The last row of the Body screen, "What does Apple say?", is under the list and "This morning 72", and the screen scrolls to it ("Apple's score beside ours" above).
- Today is the day he woke up on, also past midnight until the next night is in ("Past midnight" above).
- A score older than today shows dim with no band colour. Then the block says there is no ATP today, not yesterday's Load range. When the phone was opened today and Apple Health has no readings, it says to wear the watch to bed. Opened after midnight, before the night is in and with no ATP the day before, it says "It needs your night's sleep." The watch face draws the one line itself and cannot dim it, so there an old number is two dashes. Sergio chose this on Dec 24, 2026.
- In the list, heart rate variability is last night's, as on the iPhone. The newest RMSSD reading of the day is on the face part, and on the "HRV" tile with an older iPhone app. Resting heart rate comes from the phone.
- With no ATP today, the block says why in a few words.
- The watch's Body screen is the first page, before Train, and the app opens on it. The phone shows the same scores on Today.
- While Apple Health is not connected on the phone, the watch gets no scores and the block says to connect it.
- Built so far: every face part named above, with the round ATP part and the rectangle as Tor (`apple/Widget/TorPart.swift`, [picture of the rectangle](tor-everywhere/built/watch-face.png)) and the round Load part as the cell with the barbell (`apple/Widget/CellParts.swift`). They have not been seen on a watch yet. ATP is first in the watch face's list. The wide place offers ATP, heart rate variability (`docs/look-culture-screens.md`), kcal left and two of Today's readings. The large iPhone widget draws Load with the same code as the round part.

## iPhone widgets

`docs/widgets.md` replaces this section and picture 7. They are built to it, in `apple/PhoneWidget`.

## Tune before showing

Before a score appears on any screen, the app works out 30 days of Sleep, ATP and Load from Sergio's Apple Health history and shows them in a plain table in Settings. He says which days look wrong, the rules are tuned, and only then do the dials go live.

The table is on Settings, Apple Health. It is worked out when that page opens and kept nowhere.

`fuel-compare` runs on the Mac only. It prints our scores beside the daily scores in the history export of his old band, with the average gap, and on how many days the two ATP numbers land in the same band. Strain and Load are both 0 to 21. It uses the same rules and the same `scores.json`, and refuses a copy whose readings an older mTOR kept. The export and the copy of mTOR's data stay outside every repository, and the tool refuses files inside one. No number from them goes in the repository, a pull request or a task. With one file, the one that Settings, Apple Health shares, it prints each of Apple's scores beside the live ATP of that moment, both on 0 to 10, with the average gap and on how many scores the two are in the same of the live number's four ranges. The morning count above is as it was. Run it without arguments for the steps:

`swift run --package-path apple/FuelCore fuel-compare`

## Body age

One age in years, and a pace: how old his habits and readings make him, beside how old he is. It is there to take the place of Whoop Age, so it copies Whoop's rule as closely as public facts allow. It is an estimate of another app's number. It is not Whoop's own, and it is no medical test.

**Built:** the calculation, the page and its row on Today (`page/age.js`, "The page" below). The watch and the widgets show none of it. The rule is in `BodyAge.swift`, what goes into it in `BodyAgeInputs.swift`, and what the screen gets in `BodyAgeReply.swift`. Every number is in `scores.json`, under `age`. Sergio's readings, age, level and results are never in the repository.

### The rule

Each of nine inputs adds years to his real age or takes some off. Body age is his real age and all of them together. An input on its target adds nothing.

| Input | Target for a man (a woman) | Worse than the target | Better than the target |
| --- | --- | --- | --- |
| Hours asleep | 7 | 1.12 years for each hour short | 0.24 off for the first hour more. Nothing over 9 hours |
| Sleep on time | 70 of 100 | 0.14 a point | 0.15 off a point |
| Steps a day | 8,000, from age 60 falling to 5,600 at 75 | 0.43 for each 1,000 | 0.18 off for each 1,000, up to 4,000 more |
| Easy cardio, minutes a week | 100 at 25, falling to 70 at 75 | 0.08 for each 10 minutes | the same off, up to 600 minutes |
| Hard cardio, minutes a week | 10 at 25, falling to 7 at 75 | 0.13 with none | 0.09 off for each 10 minutes from 20 to 75 |
| Lifting, minutes a week | 40 | 1.50 with none | 1.46 × the natural log of how many times the target, up to 120 minutes: 1.60 off |
| VO2 max | Whoop's table: 40 at 40 (34) | 0.28 a point (0.26) | the same off |
| Resting heart rate | 60 (64) | 0.12 a beat | the same off |
| Lean mass, percent of weight | 80 at 30, falling to 75 at 80 (67 to 62) | 0.10 a point | nothing |

- **The age** is from the means of the 6 months: the 180 days that end on the Sunday the week starts, with that Sunday in them, as at Whoop. It changes on Sundays. Until Health is read on a new Sunday, the week before stands.
- **The Sunday itself** gives its night at once. Its steps, cardio and lifting join with the first read after the day is over, as a part of a day would pull the mean down. So on Monday the numbers can still move a little. Then they hold through the week.
- **The pace** is 0.5 + 0.35 × (the years of the last 30 days − the years of the 6 months), from -1 to 3. The 30 days end on the same Sunday. At 1 he ages a year in a year. A month just like the 6 months gives 0.5, and the pace is 1 when the 30 days are 1.4 years worse.
- **Enough days.** An input needs 15 days in a window, and lean mass one. A day with no reading is in no mean. It is never a zero.
- **What is missing is named, never guessed** (`missing`, `monthMissing`). Without sleep, steps, workouts or resting heart rate there is no age. Lean mass is the exception: without a scale it counts as on target, and is still named. With an input missing in the 30 days there is no pace.

### Where each input comes from

- **Hours asleep** are the watch's, plus 10 minutes. **Resting heart rate** is the mean heart rate asleep plus 1 beat. In nights with both, that is what the band reads. A night with under 3 hours is a part of one and does not count.
- **Sleep on time** compares a night with each of the 4 nights before it, by the clock where he slept. It is 91.5 less 7.9 for each hour that he was asleep in one and awake in the other, as a mean. It needs 3 of the 4.
- **Cardio** is in every workout, walks and lifting too. A minute is easy from 40% of the way from resting to top heart rate, and hard from 80%. Resting is the mean of the lowest steady heart rate asleep over 30 days. The top one is the Load's: 208 − 0.7 × age, or the highest of the last 30 days. A workout under 4 minutes or over 6 hours is left out.
- **Lifting** is from mTOR's own log and from strength training, core, interval training, yoga, Pilates and barre in Health. It is counted by the minute, so a session that both have counts once. The long wait before a set ticked late is left out, as for Load.
- **Steps, cardio and lifting** count on days the watch was worn: those with a resting heart rate from Apple. A worn day with no workout is a real zero.
- **Lean mass** is 100 less the body fat percentage of a weigh-in, or lean mass over weight when there is no body fat.
- **The birth date** is read from Apple Health with every read, with a permission of its own. While Health gives none, the one typed in Settings counts (`profile.birth` in `fuel.json`). It is kept in `Body/birth.json`, with the other readings, so it is in no backup. Health does not say whether he refused it or never typed one. Then there is no age, and the reason is kept for the screen (`noBirthDate`). Before he was asked it is `birthDateNotRead`.

### The level

Whoop does not say which VO2 max it uses, and it is not the watch's. So body age has one fixed VO2 max, his level, in place of a reading. It is worked out from a real Whoop Age and its date: it is the VO2 max at which the rule gives that age, from the watch's own readings of the 6 months up to that Sunday.

- It is the setting `settings.ageLevel`, `{ vo2max, day, whoopAge }`, in the page's own data. So the backup file, the daily copy in iCloud Drive and every snapshot hold it. A backup from before it leaves the phone's level in place.
- Without one there is no age (`noLevel`). The watch's VO2 max does not stand in for it: each point that it differs from Whoop's would move the age by 0.3 year.
- **The Whoop Age and its day are what count.** At every answer the app works the VO2 max out again from them, by the rule it has now. So the age of that week is always the one he typed, also after an update that changes a number of the rule or the days of a window. He types nothing again. The saved `vo2max` is not rewritten.
- The saved `vo2max` stands in only when that week cannot be worked out: its readings are not on the phone, or not read yet, or give a VO2 max outside the limits below. If a rule changed since it was saved, the age can then be off until he types a new Whoop Age.
- A new Whoop Age sets it again at any time. `fuelHealth.bodyAgeLevel(age, day)` asks for it, and the page saves the answer. An age that gives a VO2 max under 15 or over 90 is taken as a typing mistake, and the level stays.
- The watch is sent neither the level nor the age, so iPhone and watch apps of different versions work together as before.

### An example

Made up: a man of 40, all over 6 months.

| Input | His | Years |
| --- | --- | --- |
| Hours asleep | 6:30 | +0.6 |
| Sleep on time | 65 | +0.7 |
| Steps | 9,000 | −0.2 |
| Easy cardio | 180 minutes a week | −0.7 |
| Hard cardio | 20 minutes a week | 0 |
| Lifting | 90 minutes a week | −1.2 |
| VO2 max, his level | 44 | −1.1 |
| Resting heart rate | 54 | −0.7 |
| Lean mass | 82% | 0 |

Body age 37.4, which is 2.6 years younger. With the last 30 days half a year better than the 6 months, his pace is 0.3.

### Sources

- Whoop's own white paper on Whoop Age and its help pages: the nine inputs, the targets, the VO2 max table, 6 months for the age, 30 days for the pace and its scale, and that a year is 10 times the natural log of the risk ratio.
- The studies Whoop names, for the first shape of each curve.
- 43 public examples of a value and its years, from 7 sources. The first fit of the curves was to them.
- The weekly averages and years of one band, for the second fit: most curves, the days of the two windows, no bonus for lean mass, and the pace. It was checked on a year left out of it. The data is not in the repository. These stay from the first fit: sleep under 7 hours, hard cardio over 20 minutes, no lifting, lean mass under its target, VO2 max for a woman, and every target and limit.

### What is not proven

- **The age is an estimate.** With the level set, and while his habits are steady, it is meant to be within about half a year of Whoop's. If Whoop changes what it uses, it can be off by a year or two until the level is set again.
- **The pace is unproven.** Its 0.5 and 0.35 are fitted to one band. Whoop's own words would make it 1 + 2 × the difference, which does not fit that band. Nobody knows whether the start of 0.5 holds for others. The screen has to say so (`paceUnproven`).
- The curves rest on public examples and one band, a man's, and no one outside Whoop knows the real ones.

### What the body age screen is given

The page asks with `fuelHealth.bodyAge()` and the app answers `window.fuelBodyAge` (`BodyAge.Reply`):

| Field | Meaning |
| --- | --- |
| `week` | the Sunday the numbers are of |
| `age`, `real`, `diff` | body age, real age, and the one less the other. Below zero is younger |
| `estimate` | always `true`: the screen says the age is an estimate of Whoop Age |
| `pace`, `paceUnproven` | the pace, and always `true`: the screen says it is unproven |
| `monthAge` | the age the last 30 days alone give, with a pace |
| `inputs` | the nine, each with `half` and `month` (the two means), `target`, `years`, `monthYears` and `days`, the days of the 6 months with a reading. For VO2 max the means and years are the watch's own |
| `levelYears` | what his level adds beside the watch's VO2 max. The `years` of the inputs and this add up to `diff`: each is rounded down, and those nearest the next tenth go up |
| `hrv` | heart rate variability of the 6 months and of the 30 days, which the age does not count |
| `missing`, `monthMissing` | the inputs with too few days in the 6 months, and in the 30 days |
| `why` | why there is no age: `noBirthDate`, `birthDateNotRead`, `noLevel`, `missingInputs`, or `reading` while the 6 months are still being read from Health |
| `leastDays`, `firstDay` | with `missingInputs`: the days an input needs, and the first Sunday an age can come on |
| `levelDay` | the Sunday of the Whoop Age his level is from |

`fuelHealth.bodyAgeLevel(age, day)` is answered at `window.fuelBodyAgeLevel` with a `level`, or a `why`: one of those above, `badDay` or `outOfRange`. The level has `read`, the age of that week with the watch's own VO2 max, when the watch has one. `fuelHealth.bodyBirth()` asks Apple Health for the birth date and answers at `window.fuelBodyAge`.

### The page

It is twist 1 of `docs/design/jan01-body-age`: the age as an estimate, the pace, a row for each input, what would help most, and two folds. Where the drawings and the calculation differ, the calculation wins:

- **The level counts his VO2 max.** So the VO2 max row is what the watch read, and "Level from your band" is the difference. A new VO2 max from the watch moves those two rows and not the age. The page says so, and never asks him to raise it.
- **With no level there is no age.** The page then asks for the band's age with its one filled button.
- **The pace's words are from the two ages.** "Better", "worse" or "matched" is `monthAge` against `age`, never a reading of the pace. So the page holds none of the pace's numbers.
- **No input comes in slowly.** An input either has its 15 days or it has not. With too little data the page lists each one's days.
- **The level is kept with more than the calculation needs:** the day it was typed, `read`, and the levels before it, which Undo brings back one at a time. The same age of the same week again adds none.

## Not in the first build

- A stress line through the day. The watch does not record heart rhythm often enough outside sleep.
- A journal. The food and training log already holds what a journal would ask.
