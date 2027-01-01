# Every health number on the watch

A design, Dec 31, 2026. Drawings and a spec. All numbers are made up.

**Built:** the list of part 1 with every state of part 2 (build tasks 1 and 2), and the watch face parts of part 3 (build tasks 3 and 4). Task 5 is not.

Sergio asked on Dec 31, 2026, about the iPhone's "Health today, against usual" list: "Let's add all these stats to the watch in the main face." This reads it as the first screen of the watch app, Body. The watch face itself is drawn too, in part 3.

One size: Apple Watch Ultra, 211 by 257 points. Light first, then Black. No text is under 14 points, and no edge has a coloured bar.

| Picture | Shows |
| --- | --- |
| [built/1-main-screen.png](built/1-main-screen.png) | The first screen as built, numbers first |
| [built/2-states.png](built/2-states.png) | The states of part 2 as built |
| [built/3-watch-face.png](built/3-watch-face.png) | The face parts of part 3 as built, on a face |
| [built/4-round-parts.png](built/4-round-parts.png) | Each round part as built, large and small, and its states |
| [1-main-screen.png](1-main-screen.png) | Drawn before it was built, with "This morning 72" still above the list |
| [2-states.png](2-states.png) | A number that is missing, old, not fresh, or not here yet |
| [3-watch-face.png](3-watch-face.png) | The numbers as watch face parts, on his face |

## The ten numbers

The iPhone can show ten. Six are ticked on a new install, in this order. The rest are added in Edit.

| Number | Unit on screen | More than usual is | Less than usual is |
| --- | --- | --- | --- |
| Heart rate variability | ms | good | worth a look |
| Resting heart rate | bpm | worth a look | good |
| Breathing rate | a minute | worth a look | worth a look |
| Sleep on time | % | good | worth a look |
| Steps | so far | good | worth a look |
| Burn from your watch | kcal so far | neither | neither |
| Wrist temperature | °C | neither, and worth a look when far above | neither |
| VO2 max | ml/kg/min | good | worth a look |
| Weight | lb or kg | neither | neither |
| Hours of sleep | h | good | worth a look |

Good is lime. Worth a look is sun. Neither is the card colour. These are the iPhone's rules and colours, unchanged. The watch works out none of them: the iPhone sends each number with its colour.

## 1. The first screen

![The first screen, built](built/1-main-screen.png)

**Numbers first.** Sergio picked this on Dec 31, 2026. From the top: the top row, the three cells with their names, the aim, any warning, then the list. "This morning 72" and its line of why are under the list. "What does Apple say?" is the last row. The block that says what is missing stays above the list. There are five dots, as before.

**What changes.** The two tiles, "HRV" and "Rest HR", become the list. It shows the numbers ticked in Edit on the iPhone, in his order. A change in Edit shows on the watch at the next sync.

**The crown.** The screen scrolls as it does now, and the top row stays in place. With ten numbers it is about 900 points long by day, three and a half screens of 257.

**What shows as it opens.** It depends on what stands above the list.

| State | Before the crown is turned |
| --- | --- |
| A morning before the live ATP | The cells, the aim and the first number |
| By day, with a live ATP | The same |
| By day, with a warning too | The warning, the heading and the first number, at the foot of the screen |
| A day with no ATP: the block stands above the list | The heading and no number |

The pictures of the drawing, [1-main-screen.png](1-main-screen.png), show the older order by day: the two lines above the list.

**A row.** Two lines, and a light line between rows.

| Part | Size and colour |
| --- | --- |
| Heading, "Against usual" | DM Sans 700, 14, muted. 9 above it and 3 under |
| Name | DM Sans 700, 16, on one line. The iPhone's names, whole |
| Number | Bricolage Grotesque 800, 20 |
| Unit | DM Sans 500, 14, muted, 5 after the number |
| Chip | At the right end of the number's line. DM Sans 700, 14, a pill 20 high. An arrow of 10 by 8, then how far from usual |
| Chip, Light | Lime, sun or white, with ink words and an ink line of 1.5 |
| Chip, Black | Lime or sun with ink words and no line. Card colour with white words and the line colour when it means neither |
| Line between rows | 1 point: violet tint in Light, the line colour in Black |
| Row | About 58 high, side edge 13. It is not tapped: the watch has no page behind a number |

- The chip says the number alone, "4", or "Same" with no arrow, as the iPhone's rows do. The heading says what it is against.
- When the number, its unit and the chip do not fit on one line, the chip goes under them, at the right.
- A day, a time or a note goes on a third line, in the unit's size and colour: "on Dec 12", "by 2:10 PM", "today".
- Resting heart rate has the third line "Apple’s value for the day" when there was none from sleep, as the iPhone's row does. The pack already says so for the tile.
- VoiceOver reads a row as one, with its third line last: "Resting heart rate, 54 beats a minute, 1 above usual, Apple’s value for the day".

## 2. When a number is missing, old or not here yet

![The states](2-states.png)

| State | What shows |
| --- | --- |
| No number today, such as weight not logged | Two dashes. No unit and no chip. Never a zero |
| Weight logged on the watch | The number at once, before the iPhone has it. The chip comes with the next sync |
| Not taken daily, VO2 max | The last one, with its day under it: "on Dec 12" |
| Steps and burn, counted in the last hour | "so far" |
| Steps and burn, counted over an hour ago | The time in place of "so far": "by 2:10 PM" |
| Resting heart rate with none from sleep | The number and its chip, with "Apple’s value for the day" under them |
| Nothing new from the iPhone today | Yesterday's numbers in the old colour, chips with no colour, and the heading "Yesterday, against usual". Steps and burn say the time they were counted to. Older still: the day's name, "Monday, against usual" |
| Weight logged on the watch today, nothing else new | In that list, the weight row alone is at full strength, with "today" under it and no chip. Yesterday's weight and its chip are not shown |
| Too few days for a usual | The number, and a plain chip "No usual yet" |
| None ticked in Edit | "No readings are chosen. Choose some on your iPhone: Today, then Edit." |
| An iPhone app from before this | It sends no list. The two tiles show, as now |
| No sync yet | "No data yet" with "Try again", as built. No list |
| Apple Health not connected on the iPhone | The block says to connect it, as built. No list |

## 3. The watch face

![The watch face](3-watch-face.png)

**As built:** [on a face](built/3-watch-face.png), [each round part](built/4-round-parts.png). The drawings in them are the ones Sergio picked for Today's list since this was drawn (`docs/design/jan01-health-icons`). `docs/body.md`, "Watch", has what the build settled. Draw them again with `bash docs/design/dec31-watch-readings/source/face.sh`.

His face is drawn as in `docs/body/ready-face/1-on-your-face.png`: six round places and one wide place. ATP sits in one round place now.

**What can go on it.** All ten numbers.

- **A round place holds one number.** It is about 40 points wide. It shows the number's icon, the arrow against usual, and the number at 17, or at 14 when it has four characters. Steps and burn are shortened: "6.2k".
- **The wide place holds two numbers.** They are the first two of his order in Edit. Each line has a short name, the number, and the arrow with how far from usual. Units are left off: there is no room at 14 points. VoiceOver says them.
- **How many at once.** Five numbers and ATP is a sensible face: two in the wide place and three round. Eight is the most, with every place given to mTOR.
- **The Smart Stack.** The wide part is also a card there, one turn of the crown from the face.
- **Colours.** On a dark face the arrow is lime, sun or white. On a light face it is ink, because lime and sun cannot be read there.
- **Missing and old.** No number is two dashes. No usual yet is the number with no arrow.
- **Nothing new today.** A number taken daily that is from an earlier day is dim with no arrow. That is eight of the ten: all but VO2 max and weight. Steps and burn from an earlier day show no time in the wide part either. This wins over the hour-old rule below.
- **VO2 max.** It is not taken daily, so its last one counts as current. It shows at full strength with its arrow, whatever day it was measured on. The face has no room for the day: the screen's row and VoiceOver say it.
- **Weight.** Two dashes until it is logged today, as on the screen.
- **Steps and burn, counted today but over an hour ago.** The round part is dim with no arrow. In the wide part the number is dim and the time stands where the arrow was: "2:10 PM". So an old count never looks current. A part can change to this by itself when the hour is up, with no word from the iPhone.
- **Apple’s value for the day.** The face parts show resting heart rate the same either way. VoiceOver adds the words.

Short names on the face: HRV, Resting HR, Breathing, On time, Steps, Burn, Sleep, Weight, Wrist temp, VO2 max.

**What a tap does.** Apple lets each part open mTOR at a place of its own. mTOR's parts do this now: they open Food or Body. So a round part could open its own number's page. The watch has no page for a single number today. One could be built, and opened from that number's round part. Until then a tap opens Body, where the list is.

**What Apple does not allow.**

1. mTOR cannot put a part on the face. He adds each one by hand, in the face's own editing.
2. The face decides how many places there are, and their shapes. mTOR cannot add a place or make one larger.
3. A part cannot scroll, and the crown does nothing to it. So a list of ten on the face itself is not possible.
4. A part is one thing to tap. The wide part cannot open one page for its first number and another for its second.
5. A part is not live. The system decides when it is drawn again. mTOR asks every 20 minutes, and the app's own note is that a part gets some 40 to 70 redraws a day.
6. On a face set to one colour, the system takes the colours. Lime against sun is lost there. The arrow still says up or down.
7. A part reads nothing while the watch is locked off the wrist. It shows the last number it had.

## 4. What the watch gets, and what is missing

The iPhone works the numbers out and sends them in the pack. Today the pack has only a few of them, and none as the list shows them.

| Number | In the pack today | Missing for the list |
| --- | --- | --- |
| Heart rate variability | His usual. Last night's number, set against a longer usual, for the live ATP only | The number as the iPhone shows it, how far from usual, the colour |
| Resting heart rate | The newest number with its day | How far from usual, the colour |
| Breathing rate | Last night's, for the live ATP only | The same three |
| Wrist temperature | Last night's, for the live ATP only | The same three |
| Weight | The newest, with its day | His usual, and whether it is today's |
| Sleep on time | Nothing | All of it |
| Steps | Nothing | All of it |
| Burn from your watch | Nothing | All of it |
| VO2 max | Nothing | All of it |
| Hours of sleep | Nothing | All of it |
| His order and ticks from Edit | Nothing. They are kept in the page's own storage | The list of ticked numbers, in order |

The numbers for the live ATP use a usual over 49 days. The list uses 30 days, as the iPhone does. So they are not shown in the list: the iPhone sends the list's own.

**What to add to the pack.** `docs/watch-sync.md` changes first.

- The ten numbers of the day, each as Today gets it: the number, his usual, how far from it, the colour, the day it was measured on, and whether resting heart rate is Apple's value for the day.
- The time that steps and burn were counted up to.
- The ticked numbers, in his order. A change in Edit makes a new pack. Today it only writes the page's own storage.
- An older watch app passes over all three. The pack's version stays 1.

**How fresh each number can be.**

| Number | Changes | On the watch |
| --- | --- | --- |
| Heart rate variability, resting heart rate, breathing rate, wrist temperature, hours of sleep, sleep on time | Once a day, when the night is in | After the first sync of the morning. Then it does not change all day |
| Steps, burn | All day | As old as the last sync. The iPhone reads Apple Health when mTOR is opened, and at most once an hour while it is closed. iOS decides when, and does nothing while the iPhone is locked. A number read in the background reaches the watch at once only if iOS kept mTOR in memory. So these two can be hours old, and the row says the time |
| Weight | When he logs it | At once when logged on the watch. Logged elsewhere: at the next time mTOR is opened on the iPhone |
| VO2 max | When Apple measures it, days apart | At the next sync after that |

**Steps could be fresher, later.** The watch already reads steps and active calories from its own Apple Health for the live ATP. It could count today's steps itself, if the iPhone sent his usual steps by each hour. Two things are not known until it is tried on his watch: whether the watch's Apple Health has the steps his iPhone counted, and how burn at rest reads there. Burn would also need a new permission. This is build task 5, and only on his word.

## Choices Claude made

Sergio has not been asked these.

1. Changed by Sergio on Dec 31, 2026: numbers first. The list is right under the cells, the aim and any warning, and "This morning 72" with its line of why is under the list. Claude had drawn it the other way.
2. The list takes the place of the two tiles. The "HRV" tile shows the newest reading of the day. The list's row shows last night's number, as the iPhone does, so the two devices agree. The newest reading stays on the heart rate variability face part.
3. The screen has the iPhone's full names. The face has short ones.
4. The heading is "Against usual", shorter than the iPhone's.
5. Steps and burn say the time after an hour, in place of "so far".
6. A row is not tapped, and a tap on a face part opens Body. A page for one number on the watch is not in the build tasks.
7. The wide face part shows the first two numbers of his order, with no units.
8. A round face part has the number's icon in place of a name.
9. On the face, steps and burn over an hour old are dim with no arrow, and the wide part says their time. A count from an earlier day has no time.
10. On the face, VO2 max keeps its arrow whatever day it was measured on.

## Build tasks, in order

One pull request each. S is under half a day, M about a day.

| # | Task | Size | Touches | Note |
| --- | --- | --- | --- | --- |
| 1 | The pack carries the ten numbers, their time, and the ticked ones in order | M | `docs/watch-sync.md` first. `apple/FuelCore` (`PackBody.swift`, `Pack.swift`), `page/data.js` (`makePack`), `page/today.js` (a pack after Edit), the pack fixture and its tests | Weight's distance from usual is the page's rule, in his unit. If Swift works it out for the pack, the rule is in two places: say so in `docs/ARCHITECTURE.md` |
| 2 | The list on the watch's first screen, with every state of part 2 | M | `apple/Watch/Body/BodyPage.swift`, a new row view beside it, the words and formats in `apple/FuelCore` so they are tested with no simulator | After task 1. `docs/watch-look.md` and `docs/body.md` first. Draw the built screens on the Mac. Not tested until seen on his watch: the crown and VoiceOver |
| 3 | The wide face part with two numbers, also as a Smart Stack card | S | `apple/Widget/BodyWidgets.swift`, and the watch app writes the numbers where the parts read them | After task 2 |
| 4 | The round face part, one for each number | M | `apple/Widget`, the ten icons as drawings a face can tint | After task 3: both change the same file. Check Apple's WidgetKit pages for how one part is offered once for each number |
| 5 | Fresher steps, counted on the watch | M | `apple/Watch/Body/LiveReader.swift`, the pack, `docs/watch-sync.md` | Only on Sergio's word, after he has used tasks 1 to 4 |

## Not drawn

- The corner place and the one line of text. His face has neither.
- A real watch. The top of each screen is the app's own view drawn on a Mac. The list and the face are drawings.
- The clock in the Light pictures is the Mac's at the time of drawing.
- In the pictures by day, Tor says 60 and the line says "This morning 72": the live ATP has moved since the morning.

## Drawing them again

The pictures need the Playwright of `test/browser` (1.66.1) with its Chromium, pngquant 3.0.3 and the Swift of Xcode.

```
cd test/browser && npm ci && npx playwright install chromium && cd ../..
export NODE_PATH=$PWD/test/browser/node_modules
bash docs/design/dec31-watch-readings/source/watch.sh <watch>
node docs/design/dec31-watch-readings/source/sheets.cjs <watch>
```

| File in `source/` | Does |
| --- | --- |
| `watch.sh`, `watch.swift` | Draw the Body page with its two tiles, with the app's own views, on a Mac and with no simulator: it is what the sheets start from |
| `built.sh`, `built.swift` | Draw the two pictures in `built/`, of the list as built: `bash docs/design/dec31-watch-readings/source/built.sh` |
| `sheets.cjs` | Lays the list under those pictures and draws the three sheets. It stops if a row is wider than the screen or any text of a screen is under 14 |
