# Screens against their approved pictures

Checked on Dec 25 and 26, 2026, with made-up data. `docs/today-health.md` wins where files disagree, then `docs/look-culture.md`, `docs/look-culture-screens.md` and `docs/body.md`. "Matches" allows for other made-up numbers and names, and for the words the app has today (rule 1 of `look-culture-screens.md`).

How each was looked at:

- **iPhone and website:** the real page in WebKit, at 390 wide, and at the iPad and computer sizes.
- **iPhone widgets:** `bash docs/widgets/source/render.sh`, which draws the widgets' own code.
- **Watch and watch face:** the watch app's own views, drawn on the Mac at 211 × 257. Not a watch or a simulator.

## iPhone

| Screen | Picture | Result |
| --- | --- | --- |
| Today, morning | `today-health/today.png`, `tor-everywhere/2-iphone-today.png` | Matches. The arrows come from `today-pages.md`, task 1 |
| Today, after training and evening | `today-health/built/today-*.png` | Matches |
| Today, Ease off, Rest, over the aim | `tor-everywhere/3-iphone-states.png` | Matches |
| Today, not connected, no readings, learning, no ATP | `today-health.md`, "When a score is missing" | Matches. With no readings at all, the "How ATP is worked out" row is hidden |
| Today, warning | `body.md` | Matches |
| Sleep, Tor and Load drawings | `cell-looks/1-sleep.png` to `4-setting.png`, `6-heart.png` | Matches. There is no Load look setting, as decided |
| Today page behind each card | `today-pages/01`, `02` | Task 1 is built: arrows, back button, a page with name and number |
| ATP opened | `tor-everywhere/4-iphone-more.png`, `body/ready.png` | Matches. No live number yet (`today-pages.md`, task 8) |
| Week, month, 6 months | `body/week.png`, `tor-everywhere/4-iphone-more.png` | Matches |
| Foods, Today | `today-health/foods.png` | Matches |
| Foods, carbs and fat opened | `today-health/built/foods-carbs-and-fat.png` | Matches |
| Foods, over target | `look-culture-screens.md`, "Coral" | Matches |
| Foods, Saved foods | `look-culture/screens/foods.png` | Matches |
| Plus sheet | `today-health/foods.png` | Differs: the picture draws a grey drag handle on the sheet. The app has none, and no drag to close |
| Log a meal | `look-culture/log-a-meal.png` | Differs: no "Try: bowl" hint in the search box. Tor's line and "Flips the switch" are gone, as decided |
| New ingredient | `look-culture/screens/new-ingredient.png` | Matches. "Its molecule" is not built |
| New meal | `look-culture/screens/new-meal.png` | Matches |
| Log weight | `look-culture/screens/log-weight.png` | Matches |
| Train, one exercise open | `today-health/train.png`, `train/05-extra-lines.png` | Matches |
| Train, the dots sheet, How to do it, Rest time, Move | `train/06`, `07`, `13` | Differs: no drag handle (as the plus sheet). Else matches |
| Train, the dots beside the day, two blocks | `train/00`, `01`, `02` | Differs: no drag handle. Else matches |
| Train, warm-ups | `train/03`, `04`, `14` | Matches |
| Train, done and skipped, day done | `train/08`, `09`, `10` | Matches |
| Train, correct a set, no note | `train/11`, `12` | Matches |
| Focus and the rest bar | `look-culture/workout-rest.png` | **Differs: the rest bar has no seven dots and no "Recharging."** Never built |
| Workout done | `look-culture/screens/workout-done.png` | Matches. "Lifted in all", "Burned" and "Saved to Apple Health" are not built |
| Swap exercise | `look-culture/screens/swap-exercise.png` | Matches |
| No program yet | `look-culture/screens/no-program.png` | Matches |
| Progress | `today-health/progress.png` | Matches. ATP has the Tor icon, as `today-health.md` says |
| Sets per muscle | `today-health/built/sets-per-muscle.png` | Matches |
| Weight, food and training charts | `look-culture/screens/progress-charts.png` | Matches what stands. FIG. 3, FIG. 4 and the new ranges are not built |
| Settings | `look-culture/screens/settings.png` | Matches. "Things to check" sits on top, as decided |
| Daily targets | `look-culture/screens/daily-targets.png` | Matches. "What flips the switch" is gone, as decided |
| Apple Health | `look-culture/screens/apple-health.png`, `body/apple/phone.png` | Matches the top. The Apple score rows were not drawn here: `native.spec.mjs` covers their words |
| Backup | `look-culture/screens/backup.png` | Matches. "Snapshot dishes" is not built |
| mTOR did not open | `look-culture/screens/did-not-open.png` | Matches, with the app's own words and buttons |
| iPad, upright and sideways | `today-health/ipad.png` | Matches |
| Website, laptop and monitor | `today-health/website-laptop.png`, `website-monitor.png` | Matches. The day arrow also shows, as `today-health.md` says |
| App icon, tab icons, wordmark, the 16 icons | `look-culture/logo`, `body/icons.png`, `today-health/cells-and-icons.png` | Matches where they show on the screens above |

## iPhone widgets

| Widget | Picture | Result |
| --- | --- | --- |
| Body (medium), Body and food | `tor-everywhere/5-widgets.png`, `6-widget-states.png` | Matches |
| Large | `cell-looks/7-heart-small.png`, `widgets/built/large-load.png` | Matches |
| ATP (small), Food left | `tor-everywhere/5-widgets.png` | Matches |
| Lock screen: line, box, ATP circle | `tor-everywhere/5-widgets.png`, `9-widgets-smallest.png` | Matches |
| Lock screen: Load circle | `cell-looks/8-heart-lock-screen.png` | Matches |
| Smallest iPhone, dark, one colour | `tor-everywhere/9-widgets-smallest.png`, `widgets/built/one-colour.png` | Matches the built pictures. Not seen tinted on an iPhone |

## Watch

Black and Light were both drawn.

| Screen | Picture | Result |
| --- | --- | --- |
| Body: in the aim, over, old score, not connected, warning | `tor-everywhere/built/watch.png` | Matches |
| Food, scrolled, Meal logged, Log weight | `look-culture/built/watch` | Matches |
| Today, Other day | `look-culture/built/watch` | Matches |
| One exercise, with a note, warm-up | `look-culture/built/watch`, `watch-flows/warm-ups.png` | Matches. With last sets of unlike weights, the "Last" line is cut short |
| Rest, rest with Change, Rest over, wrist down | `look-culture/built/watch` | Matches |
| Workout screen, an exercise opened, Swap, Notes | `watch-flows`, `look-culture/built/watch` | Matches |
| End workout? | `watch-flows/end-light.png` | **Fixed here:** the words were cut to "End workou…" beside the heart rate |
| Don't save, Done | `look-culture/built/watch` | Matches |
| No program yet | `look-culture/built/watch` | Matches |
| Settings | `look-culture/built/watch/settings-*.png` | Matches |
| What does Apple say?, and a part's list of words | `body/apple-words.png` | Matches. The fade at the foot shades the lower edge of the Sleep row a little |
| Apple's score: Saved | `body/apple/watch.png` | Matches |
| Superset, the second ask on a long rest name | `look-culture/built/watch`, `watch/superset-*.png` | Not drawn in this check. Step 8 of `on-your-wrist.md` asks for both |

## Watch face

| Part | Picture | Result |
| --- | --- | --- |
| ATP, round (Tor) | `body/ready-face/2-every-state.png` | Matches, by the same code as the widgets' Tor |
| Load, round (heart) | `today-health/built/watch-load-part.png` | Matches, by the same code as the Load circle |
| Rectangle with Tor | `tor-everywhere/built/watch-face.png` | Matches |
| HRV, round and wide | `look-culture/watch/face-hrv*.png` | Matches the pictures. It still compares daytime readings with usual, which is its own task |
| Kcal left, round | `watch/face-black.png`, `face-light.png` | Matches. The wide form also drew |
| Corner forms and the one line | `body/watch-face-parts.png` | Not checked: the system draws them. Step 6 of `on-your-wrist.md` asks for one corner form and the one line |

## Drawn and not built

No task builds these yet, so none was added here.

- The pages behind Today's cards beyond task 1 (`today-pages/03` to `12`): readings, Sleep, Load, workout, live ATP, days without a reading.
- Body age (`body/body-age.png`).
- The new ideas in `look-culture-screens.md`: FIG. 3 and 4, its molecule, snapshot dishes, lifted in all, kcal burned, saved to Apple Health, the two chart ranges.
- The rest dots and "Recharging." on the iPhone rest bar (`look-culture.md`).
- Dark for the iPhone app, and an iPad app.
- The HRV face part's "asleep only" comparison, and its light corner colours.

## Replaced

These pictures were drawn before a later approval, so they were not compared: `today-switch-*.png`, `look-sheet.png`'s lamps and switch, `look-culture/progress.png`, `look-culture/watch-today.png`, `body/body.png`, `body/iphone-widgets.png`, `body/watch-*.png`, the first screen in `body/apple/watch.png`, `watch-design/` and `watch/` where `watch-flows/` or the biology look differ.
