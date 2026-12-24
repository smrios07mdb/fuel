# Body

The Body part of mTOR: three daily numbers from Apple Health, every reading against Sergio's own usual, a week view, and what helps or hurts. Sergio approved the design and the light look on Dec 23, 2026 at 2:15 PM Eastern. The readings are read and kept on the phone (see "Where the readings are kept"), and the scores are shown in a plain table to tune them. The Body tab, Ready opened and the week view (pictures 1 to 3) are built in the iPhone app, behind the Show Body switch in Settings, Apple Health, which is off until Sergio turns it on. The watch Body screen, and the Ready and Load face parts named under Watch, are built. The rest of the design is not built yet. Building tasks copy this file and the pictures in `docs/body/`. They do not invent a look.

Every number, meal and workout in the pictures is made up. Keep it that way in tests, samples and pull requests: this repository is public, and real health readings never go in it.

The look is Riptide: `docs/look.md` on the phone and `docs/watch-look.md` on the watch. The approved design leaves them in the ways below. For these, this file wins. For everything else, follow those two files.

- On the phone, coral also means Rest, and lime also marks a good change.
- On the watch, lime, sun and coral show the Ready band. Coral is new there, and sun does not only mean not synced. On a dark face, the band word is text in the band colour.
- The icons use the fill colours to draw, with no meaning. The Eaten icon tells protein, carbs and fat apart by colour.
- The hero block on Body holds three numbers. The Body age number is 64 px, and the widgets have number sizes of their own.
- The widgets follow the phone's light or dark setting. The rest of the phone is light only.
- On a dark face, the Ready and Load dial tracks in the face parts are #221A47. The kcal left gauge keeps #2A2A2E from `docs/watch-look.md`.
- The round ATP face part is Tor in the band colour, with no ring and no track (see "Watch"). It is the one face part drawn in the cell look of `docs/look-culture.md`.

## Pictures

| Picture | Shows |
| --- | --- |
| ![Body](body/body.png) | 1. Body: the three dials, today's sentence, My day, Numbers |
| ![Ready, opened](body/ready.png) | 2. Ready, opened: what made it, today's Load range, tonight's bedtime |
| ![The week](body/week.png) | 3. The week, then What helps and What hurts |
| ![Body age](body/body-age.png) | 4. Body age. Built last, see the end of this file |
| ![Watch, black](body/watch-black.png) ![Watch, light](body/watch-light.png) | 5. The watch Body screen in both looks, 211 by 257 points |
| ![Watch face parts](body/watch-face-parts.png) | 6. Watch face parts |
| ![ATP as Tor, every state](body/ready-face/2-every-state.png) | 6b. The round ATP face part, column "B. Tor". It replaces the ATP circle in picture 6 |
| ![iPhone widgets](body/iphone-widgets.png) | 7. iPhone widgets, light and dark |
| ![Icons](body/icons.png) | 8. The 16 icons |

`docs/body/source/gen.py` drew every screen. It holds the exact sizes, the chart and dial code and the SVG path of each icon (`ICONS`). Read it before you build a piece.

## The three scores

These are mTOR's own rules. They are starting points, to be tuned on Sergio's own history before any score is shown (see "Tune before showing").

| Score | Scale | Rule |
| --- | --- | --- |
| Sleep | 0 to 100% | 60% hours asleep out of hours needed, capped at 1. 20% on time: how close bedtime and wake time are to the mean of the last 14 nights, falling to 0 at 2 hours off. 20% time asleep out of time in bed. |
| Ready | 0 to 100% | Last night alone against his usual, about the last 21 nights with recent ones counting more: heart rate variability 70%, resting heart rate asleep 15% (lower is better), Sleep 10%, breathing rate 5% (any move away from usual counts against). No number without enough heart rate variability readings. |
| Load | 0 to 21, one decimal | Each minute of heart rate is placed between resting and top heart rate. Minutes under a quarter of the way count nothing; harder minutes count far more than easy ones. Minutes of lifting add to it, because heart rate undercounts lifting. The day's total goes through a logarithm onto 0 to 21, the curve and scale of Whoop's strain: Load climbs fast on an easy day and slowly on a hard one. |

- Hours needed start at 7:45, rise after a day with Load above usual, and rise by part of the shortfall of the last three nights.
- A night belongs to the day Sergio woke up. Sleep under 2 hours in the daytime is a nap and is left out.
- Heart rate variability is Apple's RMSSD, read during sleep. It needs iOS 27 and watchOS 27. A night with under 20 readings has none. SDNN, Apple's older measure, never stands in for it.
- Ready shows "Learning your usual" in place of a number until 7 nights are in.
- Apple's own Sleep Score cannot be read by apps. Do not try.
- The published method behind Load is Banister's training impulse. The MIT-licensed project Pulsr (github.com/0xCodez/pulsr, `docs/ALGORITHMS.md`) has worked rules for baselines and Load; its code may be reused with its notice. Copy nothing from projects without a licence.

Ready has three bands. The word always sits beside the colour.

| Ready | Colour | Word | Load to aim for |
| --- | --- | --- | --- |
| 57 or more | lime | Go | his usual Load to one spread above it |
| 37 to 56 | sun | Ease off | one spread under his usual Load up to it |
| under 37 | coral | Rest | more than one spread under his usual Load |

Sergio chose on Dec 23, 2026 that a usual night says Go and that Rest shows on about 1 day in 10. The bands and the ranges in the pictures are from before that. So is Load: the pictures in `docs/body/` and `docs/today-health/` still draw it on 0 to 10.

- A night where every reading is usual scores 68, so it says Go.
- Go from 57 and Rest under 37 are a starting point. They are not Whoop's cut-offs: on made-up years Go shows on about 7 days in 10. Set both again from his own spread of Ready once 90 watch nights are in. Both are in `scores.json`.
- Usual Load and its spread come from the 30 days before. The spread counts as at least 2, and no range is narrower than 2. Rest always leaves room for a Load of 5: an easy half hour walk is 3.4 by itself, and the rest is for moving about the house. The ends are rounded to halves. With under 7 days of Load there is a band and no range.

### How they are worked out

`BodyScores.swift` in FuelCore has the rules. Every weight and cut-off is in `scores.json` beside it, which the app and `fuel-compare` both read, so tuning is an edit there. The shape of the Ready curve follows Pulsr; none of its code is copied.

**Sleep**

- Hours needed rise by 6 minutes for each point the day before was above the usual Load, and by a quarter of what each of the last three nights fell short of 7:45. The rise stops at 1:30.
- On time is the mean of bedtime and wake time. It needs 3 nights before; until then its weight goes to the other two parts.

**Ready**

The aim is a number close to the recovery score of the band Sergio used before (Whoop). He approved this on Dec 24, 2026. It copies that score, one night at a time, so it moves a lot from day to day. Nothing shows that either score predicts how a session will go.

- Each reading counts in spreads (standard deviations) from its usual, up to 3. The weighted mean goes through an S curve: `100 / (1 + e^-(1.1 × S + 0.75))`. So a usual night lands near 68 and the ends are hard to reach.
- The usual is a weighted mean and spread of the nights before, not last night. Each night counts for 10/11 of the one after it, as over about 21 nights. It looks back 60 days at most. It needs 7 nights.
- So after two or three weeks of low readings, low becomes usual and Ready climbs back. The 7 night trend below is there for that.
- A spread is never taken as less than a set floor, or a very even month would make a small change look large. For heart rate variability the floor is 6% of the usual.
- Heart rate variability is the mean of the night's RMSSD readings. Under 20 counts as missing, never as zero.
- Without it there is no number, and the screen says why: no sleep, no readings, or too few.
- Resting heart rate is the lowest steady one asleep: the lowest middle value of any 30 minutes asleep with 3 readings or more. It is known when he wakes, so Ready does not move during the day. Two things can still move it: sleeping 2 hours or more in the daytime, which adds to the night, and Apple correcting yesterday's readings, by a point at most.
- Without a steady heart rate asleep, Apple's value for the day stands in, and the screen says so. Apple's runs higher, so it is set against Apple's own values of the 30 days before.
- A reading needs 7 nights before it to have a usual. A missing reading leaves its weight to the others.

**Beside Ready, and not in it**

- **The 7 night trend**, in words: up, level or down. It is the mean heart rate variability of the last 7 nights against the plain mean of the nights before them, back to 60 days. Within half a spread is level. It needs 4 of the 7 nights and 7 before them.
- **A warning** when last night's wrist temperature or breathing rate is far from the mean of the 30 days before, either way. Far means more than 2.5 spreads, and more than 0.5 degrees C or 1 breath a minute. It names the reading and how far off it was. It gives no diagnosis.

**Load**

The aim is a number close to Whoop's strain, on the same 0 to 21. Sergio chose this on Dec 24, 2026. It copies that score, and a day without lifting is where the two differ most.

- A minute at `x` of the way from resting to top heart rate earns `x × 0.64 × e^(1.92x)` points, Banister's rule. Top heart rate is 208 less 0.7 for each year of age in the profile, or the highest minute of the last 30 days if that is more.
- Heart rate always sets a workout's Load when at least half of its minutes have one, short gaps joined. With less, such as when the watch came off after a minute, its effort score does, for all of its minutes. Without an effort score, what heart rate there is counts. His own score wins over Apple's estimate, and two records of one workout count once.
- For effort, 1 is a quarter of the way up and 10 is the top. That runs higher than heart rate, most of all in lifting. So the points are multiplied by how the two compared in his own workouts of that name in the 30 days before: the middle one, from 3 workouts with an effort score and heart rate in at least half of their minutes. Until there are 3, by 0.5, which is a guess.
- Each minute of lifting adds 1.5 points on top of its heart rate. Lifting is a workout done in mTOR, from its first tick to its last, or a strength workout by any app in Apple Health. A session with two records counts each minute once.
- A set ticked hours late stretches mTOR's own session. So a pause of more than 30 minutes between two ticks is left out, and what remains is joined with any other app's record. Two waits are kept however long, in a workout of 3 hours or less. One is from Start to the first tick, when the watch saved the workout after its last tick. The other is after the first tick, when two or more sets were ticked after it. Sergio chose the second on Dec 24, 2026.
- Sessions from an older tracker have no tick times. There, another app's record counts in place of mTOR's when it covers a quarter of it or more.
- A strength workout over 3 hours, by any app, was never ended, so its minutes do not count. Only the parts that mTOR's ticks show do. A lift with no length to trust, no heart rate and no effort score has no Load, which is not zero.
- The number of sets does not change Load. Sets with no time, such as ones brought from an older tracker, show in the day and add nothing.
- Heart rate is one mean a minute from Apple Health, whichever devices wrote it. So a minute that the watch and Whoop both measured counts once, at the mean of the two.
- The day's points become `4.9 × ln(1 + points / 13)`, held to 21. By themselves, an easy half hour walk is about 3.4, an hour of lifting with no heart rate about 10, and a hard hour about 12. It takes about 930 points to reach 21.
- Every day is worked out from its readings each time, none is kept. So a change of the rule changes past days too, and usual Load is always on the same scale as today's.
- Readings up to 10 minutes apart are joined by a straight line, because outside a workout the watch looks every few minutes.
- A day with no heart rate, effort or lifting time has no Load. It is not zero.

## Where the readings are kept

`HealthReader.swift` reads them, after each Apple Health read of the page and by itself in the background (see "When it reads"). `BodyDays.swift` in FuelCore makes one record a day, and `BodyStore.swift` keeps them on the phone in `Body/`, beside `fuel.json`, one file a month.

- They stay out of `fuel.json`. They are a copy of what Apple Health holds, and a heart rate for each minute would make every save and backup of the log far larger. The folder is also left out of the phone's backup. A lost file is read again from Health.
- The first read takes the last three to four months first, which is what today's scores need, and shows them. Then it goes back to the oldest reading, a month at a time, newest first. A month that cannot be read stops only the older ones. Later reads start 7 days before the last read.
- For some stretches Apple Health fails on totals by the hour or minute. Such a month is read in halves, down to single days. A day that still fails has none of that reading, and the rest goes on. Heart rate is the exception (next line).
- A day Apple Health gives no minute means of heart rate for is worked out from the day's own readings, with a sample query an hour at a time (`RawHeart.swift`). A workout's series counts heart rate by heart rate. Each device or app counts once in a minute: the mean of its readings there, then the mean of those. Apple weighs its own means by time and does not say how, so such a day can differ a little from what Apple would have said. If any hour of the raw read fails, the day has no heart rate at all, never a part of it. A locked phone saves nothing and reads again later.
- Days that were left without a heart rate before this way of reading are tried once more, newest first, a day at a time. A read that is cut off goes on from the last day tried. Nothing else is read again.
- When iPhone, watch and other apps recorded the same sleep, one of them counts: one with stages first, then Apple's own.
- A nap is under 2 hours asleep, all of it between 9 AM and 10 PM. Stretches of sleep up to 3 hours apart are one broken night. Two hours or more in the daytime add to that day's sleep.
- Each night keeps when he was asleep and how many readings its heart rate variability is from. After a change of what is kept, everything is read again once.
- A workout keeps the effort Sergio gave it, else Apple's estimate, marked as one, else none. Whether apps can read the estimate is not confirmed on his phone.

## When it reads

Once Apple Health is connected, Sergio never has to tap a button for it. "Read now" stays as a spare.

| Read | When | What comes in |
| --- | --- | --- |
| The page's | mTOR is opened, or comes back to the front | Weight, body fat, lean mass, burn and workouts. Then the body readings |
| In the background | Apple Health has new steps or sleep, once an hour at most | The body readings only |

- Apple Health wakes the app, also when iOS has closed it (`HKObserverQuery` with background delivery, in `BodyReads.swift`). It needs an entitlement and no new permission. It starts after the first read that worked, and again at each launch. An empty file `health-connected` beside `fuel.json` says so.
- iOS decides when, and does not promise a time or a read each day. It gives about half a minute. It does not wake an app that was swiped away until it is opened again. Developers report that Low Power Mode, or Background App Refresh switched off, can stop the wakes too.
- Health and the files are closed while the phone is locked. Then nothing is read, nothing kept is changed, and no error shows. It tries again at the next unlock if the app is still running, else at the next wake, else at the next open. The app tells Health it is done every time: after three wakes with no answer, Health stops waking it.
- One read at a time (`ReadTurns.swift`). Updates of the body readings asked for together are one. The page's read stops one under way and goes first, because someone is looking at it, and the update then goes on from the last month that was saved.
- The page alone decides how weight, burn and workouts are merged, and it does not run in the background. So they come in at the next open, with no tap. That rule is not copied into Swift.
- Scores worked out in the background reach the watch at once only if iOS kept the app in memory. If not, they go with the next open.
- Settings, Apple Health says when it last read, the page's or the background's, whichever is later. While older days are still being read, it says which month it has gone back to.

## What the Body tab is given

`BodyScreen.swift` in FuelCore works out one day at a time and the page only draws it.

- Resting heart rate is marked when it is Apple's value for the day, in Numbers, on Ready opened and in the 30 day table.
- The chips on Ready opened are points against a night where every reading is usual, which scores 68. Each reading gets its share of the way from there, so they add up to Ready less 68. They do not add up to the difference from Sergio's usual Ready, and the card says which it is.
- On Ready opened, "your usual" is the weighted one Ready is judged by. So it can differ a little from the usual in Numbers, which is the plain mean of 30 days. The normal range is from the lower to the upper quarter of the 30 days before.
- The trend and any warning show on Body and on Ready opened.
- A usual needs 7 nights. VO2 max and weight are not taken daily, so 2 readings make their usual.
- A difference of nothing as shown is "same". So is breathing within 0.15 a minute.
- Steps and burn are kept by the hour. The same time of day is the time of the last read of Apple Health. Burn is what Health holds, active and resting, not the calibrated figure on Today.
- Tonight's bedtime is the mean wake time of the last 14 nights less the hours needed.
- Weight has no icon of its own, so its box says the unit.

## What the week view is given

`BodyWeek.swift` in FuelCore works out the marks and the title, and `BodyHabits.swift` what helps and hurts. The page only draws them. "See the week" at the end of Body opens it. Every cut-off is in `scores.json`, under `week` and `habits`.

**The chart**

- It ends today. Week is 7 days and Month is 30 days, one mark a day. 6 months is 26 marks, each the mean of 7 days. A mark is then 10 to 12 px wide on a phone, which is as narrow as a band colour can be read. A mark a day over 6 months would be under 2 px.
- In a week every value is written. In the longer two only the lowest and the last Ready and the highest Load are, and a finger on the chart shows any other.
- LIFT is written out in a week. In a month a small ink square stands for it. In 6 months it is left out.
- A day with no Ready breaks the line. A mean of 7 days needs 3 of them.

**The title** is the first of these that fits:

| Finding | Rule | Order in Week, Month, 6 months |
| --- | --- | --- |
| Ready dipped after hard days | A hard day has a Load of 13 or more: a hard hour on top of an ordinary day. An ordinary hour of lifting stays just under it. Ready fell 10 points or more from the morning of the first one, within 2 days of the last one. It is back when it is where it was that morning | 1, 2, not used |
| Ready rose or fell | The means of the first and the last third, each 3 marks or more, are 8 points or more apart | 2, 1, 1 |
| Ready said Go every morning | All 7 days | 3, not used, not used |
| One low day or week | 15 points or more under the mean of the others | 4, 3, 2 |
| Nothing stands out | The mean Ready and Load, or that there is too little yet | last |

**What helps, what hurts**

- The 30 days end yesterday: the last night and this morning's Ready are what yesterday led to.
- Each habit gets one line, for the outcome with the larger gap. Bedtime is held against Ready only, because Sleep is worked out from it.
- Protein, kcal and the last meal count only on days marked complete. The protein target is today's: mTOR keeps no older ones. The kcal line is 2,200.
- The last meal needs the time food was logged, which mTOR keeps as `at` on each entry from this version on. Older days are on neither side. So is a day filled in later, or with breakfast or lunch logged after 9 PM.
- A set counts once, for the main muscle of its exercise. Muscles are put together as legs, chest, back, shoulders, arms and core. When it was the same group each time, the line names it.
- Two habits that fell on the same days, or on opposite ones, both show, and the lower one says which of the two it was and that either could be the reason.
- With no line to show, it names the habit that needs the fewest more days, and how many on each side.

## Colours and chips

- Pink is a body reading, as in `docs/look.md`: the Sleep and Load dials, Load bars, the normal range on a bar.
- A dial is a ring with an ink edge: track violet tint, fill pink or the Ready band colour, the number inside in Bricolage.
- The three dials sit in the violet hero block on Body. Under them, one sentence says what to do today.
- Every reading shows today's value, "usual" under its name, and a chip in words: "4 above", "3 below" or "same". The chip is lime when the change is good, sun when it is worth a look, card colour when it means nothing either way (burn, weight).
- "Usual" is the mean of the 30 days before today. Steps and burn grow through the day. Until the day is over, their usual is the mean of what each of those days had reached by the same time of day. The chip and the "usual" under the name both use that figure. A day that is over uses full days.

## The screens

**Body** is a new tab between Train and Progress, with a pulse line icon. Settings leaves the tab bar and becomes a gear at the top of Today.

- My day: sleep, each workout and what was eaten, in time order. A workout done in mTOR shows its name and set count, on lime. Others are pink tint. Eaten is aqua tint.
- Numbers: heart rate variability, resting heart rate, breathing rate, steps, sleep on time, burn. Edit lets Sergio choose and order the rows. The others on offer: wrist temperature, VO2 max, weight, hours of sleep.
- The day arrows move one day at a time.

**Ready, opened** comes from a tap on the Ready dial. Beside the dial it says the 7 night trend. Each of the four readings in Ready has a bar: a pink band for the normal range (the middle half of the last 30 days), a filled triangle above for last night, an open triangle below for usual, and a chip with the points it added or took. Then Today, with the Load range and what the day's mTOR workout brought, and Tonight, with the bedtime for the hours needed.

**The week** has Week, Month and 6 months. Ready is a row of dots in band colours joined by an ink line; Load is pink bars under it; days with an mTOR workout say LIFT. The card's title states the finding in one sentence.

**What helps, what hurts** compares days with a habit against days without it, over the last 30 days. The habits come from mTOR's own log: protein target hit, kcal under or over a line, time of the last meal, sets by muscle group, steps, bedtime. The outcome is Ready the next morning or Sleep that night. A line shows only with 5 days or more on each side and a gap of 4 points or more, and it always shows both day counts. It is a pattern, not proof; the note under the list says where it comes from.

## Icons

Sixteen icons, each a piece of cell biology, as a nod to mTOR. They sit in a rounded square: 44 in My day, 40 in Numbers, ink border, pink tint ground (lime for a done mTOR workout and for Ready, aqua tint for Eaten). Each is drawn in a 32 box with a 2px ink line.

| Icon | Is |
| --- | --- |
| Sleep | Tor, the cell, dozing |
| Walk | kinesin, the protein that walks cargo along a track |
| Lifting | two atoms on a bond, as a dumbbell |
| Eaten | a meal as a molecule: protein, carbs, fat |
| Cardio | a mitochondrion |
| Heart rate variability | a heart with its beat running through |
| Resting heart rate | the same heart, asleep |
| Breathing rate | O2, two atoms on a double bond |
| Steps | kinesin footprints |
| Sleep on time | a petri dish with clock hands |
| Burn | an ATP spark |
| Ready | the mTOR switch, on |
| Load | a muscle fibre, striped |
| Body age | a slim DNA twist with lime end caps |
| Wrist temperature | a test tube as a thermometer |
| VO2 max | air sacs on a branch |

The Eaten icon colours protein lime, carbs aqua and fat sun, as the Riptide Culture look does (`docs/look-culture.md`).

## Watch

One size, the Ultra, as in `docs/watch-look.md`, in Black and Light.

- The phone works out the scores and sends them in the pack. The watch does not read Apple Health for them. Change `docs/watch-sync.md` first.
- The Body screen: three dials, a block in the Ready band colour with the band word, the 7 night trend ("7-day HRV down") and the Load range, then heart rate variability and resting heart rate. A warning is one more line under those, ink on sun: "Wrist temp up". The block is lime for Go, sun for Ease off and coral for Rest. In Black and in Light, its band word is ink and its Load range is ink on colour (#2B2547). Light adds a 2 point ink border.
- Face parts: Ready in a circle, Load in a circle, Load in a corner, one line ("READY 72 · LOAD 12.6"), and a rectangle with the Ready dial, the band word and the Load range. The one line is plain text in every band, white on a dark face and ink on a light face: it has no band word to go beside a colour. On a dark face, the rectangle's band word is in the band colour: lime for Go, sun for Ease off, coral for Rest. On a light face it is ink, because those colours cannot be read as text there. The rectangle also serves the Smart Stack. They sit beside the kcal left part in `docs/watch-look.md`.
- The round ATP part is Tor. ATP is the new name of the Ready score, from Dec 24, 2026. Sergio chose Tor that day, after seeing the ring on his wrist: its dark violet track showed as a bright band wider than the score, and nothing said whose number it was. Column "B. Tor" in `docs/body/ready-face/2-every-state.png` is the design, `1-on-your-face.png` shows it among busy neighbours, and `tor` in `docs/body/ready-face/source/gen.py` holds the shapes, drawn in a box of 56. The other columns are the versions he did not choose.
  - The part is about 40 points wide on his face, so the number, the colour and the shape carry it. Small words there cannot be read, so it has none.
  - Tor's body is a soft blob that fills the circle (`blob`), in the band colour: lime for Go, sun for Ease off, coral for Rest. There is no ring, no track and no edge.
  - The number is ink, Bricolage, 22 in the box of 56, and smaller for 100. There is no word on Tor: its shape and eyes set it apart. Sergio chose this on Dec 24, 2026, as the word there was under 5 points tall.
  - Two eyes sit above the number, in ink: open with a white glint for Go, half closed for Ease off, shut for Rest.
  - An old score: the body is #1B1638 with a dim line around it (#8C84B8), the eyes are shut with a small z, and the number is dim. No band colour.
  - No score: the same body with a dashed line, two dashes for the number, eyes shut.
  - On a face set to one colour: the body takes the face's colour at 36% (22% for an old score or none) and the eyes and number are white. The band colour is lost there, as it is for every part.
  - VoiceOver still says Ready here, as the rest of the watch does, until the watch is renamed. Sergio chose this on Dec 24, 2026. Tapping it opens the same place as before.
  - The Load circle, the rectangle and the other parts keep their look until Sergio asks.
- A score older than today shows dim with no band colour. Then the block says there is no Ready today, not yesterday's Load range. When the phone was opened today and Apple Health has no readings, it says to wear the watch to bed. The watch face draws the one line itself and cannot dim it, so there an old number is two dashes. Sergio chose this on Dec 24, 2026.
- On the Body screen, heart rate variability is the newest RMSSD reading of the day, the same number as the face part. It is not the night's, which Ready is worked out from. Resting heart rate comes from the phone.
- With no Ready today, the block says why in a few words.
- The Body screen is between Train and Settings, as the phone has Body after Train.
- While Show Body is off on the phone, the watch gets no scores and the block says where to turn it on.
- Built so far: every face part named above, with the round ATP part as Tor (`apple/Widget/TorPart.swift`). It has not been seen on a watch yet. Ready is first in the watch face's list. The wide place offers Ready and heart rate variability (`docs/look-culture-screens.md`).

## iPhone widgets

`docs/widgets.md` replaces this section and picture 7. They are built to it, in `apple/PhoneWidget`.

## Tune before showing

Before a score appears on any screen, the app works out 30 days of Sleep, Ready and Load from Sergio's Apple Health history and shows them in a plain table in Settings. He says which days look wrong, the rules are tuned, and only then do the dials go live.

The table is on Settings, Apple Health. It is worked out when that page opens and kept nowhere.

`fuel-compare` runs on the Mac only. It prints our scores beside the daily scores in the history export of his old band, with the average gap, and on how many days the two Ready numbers land in the same band. Strain and Load are both 0 to 21. It uses the same rules and the same `scores.json`, and refuses a copy whose readings an older mTOR kept. The export and the copy of mTOR's data stay outside every repository, and the tool refuses files inside one. No number from them goes in the repository, a pull request or a task. Run it without arguments for the steps:

`swift run --package-path apple/FuelCore fuel-compare`

## Body age

Drawn, and built last, after the rest is in daily use. One age and a pace, from published study results on sleep, steps, easy and hard cardio time, lifting time (from mTOR's own log), VO2 max, resting heart rate and lean mass. Each habit has a bar with a 6 month and a 30 day marker. It is an estimate, not a medical test, and the screen says so. Ask Sergio before starting it.

## Not in the first build

- A stress line through the day. The watch does not record heart rhythm often enough outside sleep.
- A journal. The food and training log already holds what a journal would ask.
