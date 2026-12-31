# One app

A design pass, Dec 30, 2026. Drawings and a short spec. Nothing here is built. All numbers are made up.

The iPhone app, its widgets and the watch app were pictured together, as they are on main, in the Light look. Then they were compared with each other and with the approved drawings in `docs/`.

What Sergio chose stays: lime Tor with arms, blue Sleep, the Load and card colours chosen in Settings, orange for medium and red for bad, the plain finish, the wide widget with three cells in a row, and Tor's workout drawings.

## The sheets

| Sheet | Holds |
| --- | --- |
| [sheet-iphone.png](sheet-iphone.png) | 98 screens and states of the iPhone app. Each is shown twice: usual text on the left, the largest text on the right |
| [sheet-widgets.png](sheet-widgets.png) | The iPhone widgets and the watch face parts |
| [sheet-watch.png](sheet-watch.png) | 39 screens and states of the watch app, on the light face and the black one |

The widgets and the watch are pictured once. Their text has a fixed size, so the largest text changes nothing there. For the watch this was decided (`docs/watch-look.md`). For the widgets it is in the list below.

## What does not match

Ranked by how much the fix helps. The first eight are drawn.

| # | Where | What does not match | The fix |
| --- | --- | --- | --- |
| 1 | Sleep, ATP and Load pages | Today shows the three scores as cells on the card Sergio chose. The pages behind them still open on the old violet card with the old drawings | The pages open on the same card and cell |
| 2 | Every page you open | The title is 40 on ATP, This week and Settings pages, and 28 on Sleep, Load, readings, workouts and Progress pages. Settings has its own Back, a pill with words | A tab's title is 40. A page you open has a title at 28 and the round Back |
| 3 | Today, Foods | The arrow to the day before is the same button as Back, in the same corner | Two arrows hold the date between them |
| 4 | Today, Settings, readings | "Wait" has six looks. A failure is grey words that ask you to close the app | One dashed row for wait. One coral notice with a button for a failure |
| 5 | Watch, Today | The watch's workout page is named "Today". A new watch says "No program yet". "This week" means two different spans | "Train", "No data yet", and "Last 7 days" on the row and the page it opens |
| 6 | Sheets | The lime button is last on some sheets and above a plain button on others | On a sheet that confirms a change, the lime button is last |
| 7 | Train, focus mode, watch | A finished workout has three looks | The day's name and the workout's own drawing, in all three |
| 8 | Watch, Weight | The dish is lime on the watch and pink on the iPhone | Pink on both |

Smaller ones, not drawn:

| Where | What does not match |
| --- | --- |
| Resting heart rate | Three names: "Resting heart rate" in the app, "Resting" on the large widget, "Rest HR" on the watch |
| Sleep page | "7:42 of 8:00" has no unit. A first reader cannot tell hours from a score |
| No data yet | Each device says it its own way: "Still reading Apple Health.", "No scores yet", "Open mTOR" |
| Widgets | They do not grow with the largest text. Nothing decides this yet |
| Medium widget | The ATP cell has Tor and a number but no name. Sleep and Load have theirs |
| Approved drawings in `docs/` | Some show things the app no longer has: a drag handle on sheets, "Recharging." on the watch |

Left out, because a waiting task covers it: the morning note on Today, Sleep and Settings; the Load and card colours on the watch and widgets; choosing those colours in Settings; the kind of workout in My day.

Left out, because it is fixed: all of the earlier report on VoiceOver, text size and the height of watch rows, and the first four tasks of the earlier report on names and buttons. What that report left unbuilt is in fixes 3 and 5 here.

## 1. Sleep, ATP and Load open on the card and cells of Today

![The pages behind the cells](01-pages-behind-the-cells.png)

| Part | Why | What happens |
| --- | --- | --- |
| The violet card at the top of each page | Today no longer looks like this. A tap on a cell lands on a different colour and a different drawing | The card takes the card colour chosen in Settings |
| The drawing on it | Sleep has an old drawing, ATP an old Tor, Load a heart | The same cell as on Today, larger: Sleep's steps, Tor, Load's bars |
| The number and its words | They stay | Unchanged |
| The rest of each page | Not part of this | Unchanged |

`docs/three-cells.md` lists every place the cells go. These three cards are in none of its tasks.

## 2. One title size and one Back on every page you open

![One title, one Back](02-one-title-one-back.png)

| Part | Why | What happens |
| --- | --- | --- |
| The title of ATP, This week and "Last 30 days" | 40 is the size of a tab's title. These are pages you open | 28, as on Sleep and Load |
| "‹ Settings" above each Settings page | A second kind of Back, and the title under it is 40 | The round Back beside a title at 28 |
| The Settings page itself | It opens from Today, so it is a page you open | The same. Sergio's choice, see below |
| Today, Foods, Train, Progress | They are the tabs | 40, unchanged |

The rule goes in `docs/look.md`: a tab's title is 40; a page you open has the round Back and a title at 28.

## 3. The day arrows sit around the date

![Day arrows](03-day-arrows.png)

| Part | Why | What happens |
| --- | --- | --- |
| The arrow at the top right of Today and Foods | It is the same round button as Back, so it reads as "go back" | It moves beside the date |
| A past day | Two arrows side by side at the top right | One on each side of the date |
| Today | There is no day after | Only the left arrow shows, before the date |
| The size of the arrows | They sit beside small text | Round, 36 across. The area that takes a tap stays 44 |
| The Settings button | It stays | Unchanged |

## 4. One look for "wait", one for "this failed"

![Wait and failed](04-wait-and-failed.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Reading this day…", "Reading Apple Health…", "Checking iCloud Drive…", "Working out the scores…", "Working out these days…", "Reading…" | A pill, bold words, grey words, a dashed card and a row. Six looks for one thing | One dashed row with the words. Dashed already means "not yet" on buttons |
| "Your saved scores could not be read. Close mTOR and open it again." | Grey words. Nothing to tap | A coral notice with "Try again" |
| Other failures | Coral notices already exist for some | Every failure uses it, with one button for the next step |

## 5. One name for one thing, on the watch too

![The same names](05-same-names.png)

| Part | Why | What happens |
| --- | --- | --- |
| The watch's workout page, titled "Today" | On the iPhone, Today is the scores and the workout tab is Train | "Train" |
| "No program yet" on a new watch | The watch has no data of any kind. A program would not fix it | "No data yet" |
| "This week" on Today | It opens the last 7 days. On Progress, "This week" is Monday to Sunday | "Last 7 days". Sergio's choice, see below |
| The title of the page that row opens, also "This week" | The row and its page must have one name | "Last 7 days" too. "Week" in the switch under it stays |

## 6. A sheet that confirms a change ends with its lime button

![Sheets end the same](06-sheets-end-the-same.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Back" under "Add to Lunch", "Cancel" under "Replace my data" | On other sheets the lime button is last, under "Delete" | The plain button moves above the lime one |
| "Erase all data" | Its button is amber, not lime, and what it does cannot be undone | Unchanged: "Cancel" stays last, so the last button is the safe one |
| Sheets that already end with lime | They are right | Unchanged |

The rule goes in `docs/look.md`, and covers only sheets that ask to confirm a change. On those, the lime button is last. A sheet that erases keeps "Cancel" last.

Menu and list sheets stay as they are. Among them are the plus sheet, "Add to your foods", "Swap exercise", and the menus of a workout day and an exercise.

When no safety copy could be made, an erase or replace sheet has a lime "Back up now" above its other buttons. It stays there. Once a backup file is saved, it turns plain and the sheet follows the rule.

## 7. One "workout done", with the workout's own drawing

![Workout done](07-workout-done.png)

| Part | Why | What happens |
| --- | --- | --- |
| Train: "Kitchen day is done." with a face | A third look for the same moment | The lime cell: the day's name, "done", the sets, and the drawing of that kind of workout |
| Focus mode: "Workout done" with a tick | It does not name the day, and a tick is not Tor | The same cell |
| "Open the next day" on Train | It is the next step | It stays, under the cell |
| The watch's Done page | It already names the day with its drawing | Unchanged |

## 8. Weight on the watch takes the colour it has on the iPhone

![Watch weight](08-watch-weight.png)

| Part | Why | What happens |
| --- | --- | --- |
| The dish, lime | Weight is pink everywhere on the iPhone. And the page has two lime things, the dish and Save | Pink tint, as on the iPhone |
| The same page on the black face | The ring is lime | Pink |
| Save | The one lime button | Unchanged |

This changes a look approved on Dec 23 (`docs/watch-look.md`, "lime fill in Light"). It is built only on Sergio's yes.

## Choices for Sergio

| Choice | Recommended | The other way |
| --- | --- | --- |
| Fix 5: the row on Today and its page | "Last 7 days" on both, and the page keeps its 7 days | Keep "This week" and make the page Monday to Sunday |
| Fix 2: the Settings page | Title at 28 with the round Back, as every page you open | Keep 40, as a page of its own kind |
| Fix 8: the watch's dish | Pink, to match the iPhone | Keep the lime approved on Dec 23 |

## Build tasks

One pull request each. S is under half a day, M about a day.

| # | Task | Size | Touches | Note |
| --- | --- | --- | --- | --- |
| 1 | The Sleep, ATP and Load pages open on the chosen card with their cell | M | `page/readings.js`, `page/today.js`, `page/today.css` | After the colour choice in Settings is merged. Add the three places to `docs/three-cells.md` |
| 2 | Titles at 28 and the round Back on every opened page | M | `page/settings.js`, `page/today.js`, `page/progress.js`, the styles | The rule goes in `docs/look.md` first |
| 3 | Day arrows around the date | S | `page/today.js`, `page/foods.js`, the styles | Not with task 2: both change the top of Today. Each arrow keeps a tap area of 44 |
| 4 | One wait row and one failure notice | M | `page/app.js` for the two parts, then `data.js`, `settings.js`, `today.js`, `readings.js` | "Try again" needs a way to read again for each failure |
| 5 | Names: "Train" and "No data yet" on the watch, "Last 7 days" on Today's row and on the title of the page it opens | S | `apple/Watch/Training/TrainScreen.swift`, `apple/Watch/Food/FoodScreen.swift`, `page/today.js` (the row and the week's title in `SPANS`) | `docs/watch-look.md` first. The third name waits for Sergio's word |
| 6 | The lime button last on sheets that confirm a change | S | `page/foods.js`, `page/settings.js`, `page/train.js` | The rule goes in `docs/look.md` first. The Erase sheet keeps "Cancel" last |
| 7 | "Workout done" as one cell on Train and in focus mode | S | `page/train.js`, `page/train.css` | |
| 8 | The watch's weight dish in pink | S | `apple/Watch/Food/WeightScreen.swift` | Only on Sergio's yes. `docs/watch-look.md` first |

Tasks 2, 3 and 4 share `page/today.js`, and 1 does too: build them one after the other.

## Not pictured

- The live ATP number on the watch with its line of why, Train on the watch after a saved workout, the "Other day" list, and Apple's score once saved.
- The month and 6 month views of seven readings: resting heart rate, breathing, bedtime, steps, burn, wrist temperature and VO2 max. They look as heart rate variability does over those spans, which is on the sheet. So is each reading's week.
- The Dark look.
- A real iPhone or watch. The iPhone screens are the real page in WebKit at 390 wide. The watch screens are the app's own views drawn on a Mac.

## Drawing them again

The pictures need the Playwright of `test/browser` (1.66.1) with its WebKit and Chromium, pngquant 3.0.3 and the Swift of Xcode.

```
cd test/browser && npm ci && npx playwright install webkit chromium
BASE=1 PICTURES=<usual> npx playwright test text-size.spec.mjs -g "390 wide"
PICTURES=<largest> npx playwright test text-size.spec.mjs -g "390 wide"
cd ../..
export NODE_PATH=$PWD/test/browser/node_modules
bash docs/widgets/source/render.sh <widgets>
node docs/design/dec30-one-app/source/pack.cjs 2026-12-30 <pack.json>
bash docs/design/dec30-one-app/source/watch.sh <watch> <pack.json> 2026-12-30
AFTER=1 bash docs/design/dec30-one-app/source/watch.sh <watch after> <pack.json> 2026-12-30
node docs/design/dec30-one-app/source/sheets.cjs <usual> <largest> <widgets> <watch>
node docs/design/dec30-one-app/source/fixes.cjs <watch> <watch after>
```

At usual size the text-size test reports one failure, about the chart of This week. Its pictures are still saved.

| File in `source/` | Does |
| --- | --- |
| `phone.cjs` | Opens the real page as the iPhone app does, on made-up data |
| `pack.cjs` | Makes the pack the watch is sent, with the real page |
| `watch.sh`, `watch.swift` | Draw the watch app's own views on a Mac, with no simulator. `AFTER=1` draws fixes 5 and 8 |
| `sheets.cjs` | Builds the three sheets |
| `fixes.cjs` | Draws the eight fixes. The "after" of an iPhone screen is the live page, changed in the browser |
