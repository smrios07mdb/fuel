# Watch workout design

The set screen's buttons, the rest screen, the exercise list, More, changing a set, ending a workout, Today's list and Swap now follow `docs/watch-flows.md`. Where the two differ on those screens, that file wins.

Sergio's design for workouts on the Apple Watch, drawn on Dec 22. Building tasks copy it. They do not invent a look for these screens. Every exercise and number here is made up.

The pictures are drawn at 2x for a 211 by 257 point screen (49 mm). Sizes below are in points. On 42 mm and 46 mm keep the tap sizes and let the boxes and gaps shrink.

Sergio has not picked between Black and Light. Build both, with a switch, until he does.

Pages, side by side, a swipe apart, left to right: Body, Train, Food, Weight and Settings, with a dot for each at the foot. Sergio chose this order on Dec 24, 2026. The app opens on Body, or on the workout while one is running. A tap on a watch face part opens Food or Body, whatever place that page has.

Screens: Today (day name, count, minutes, Start). Log a set (label "SET 2 OF 3", exercise name, "Last 180 × 8. Aim 185 × 8", one bar per set, two boxes LB and REPS, Done). Rest (ring, time left, "Next: set 3, 185 × 8", "+15 s", "Skip rest"). Rest over (full lime screen, "Go", set and load, "Start set"). Done (time, sets, avg bpm, kcal, "Saved to Apple Health", Close). List (scroll up; done, current, to do; tap to jump). More (swipe left; Skip set, Swap, Add set, Pause, End workout; End asks twice). Superset and warm-up reuse the set screen. Wrist down: time left and next set only, always black.

Controls: the crown changes the focused box, weight by the slot's step, reps by 1. Tap the other box to focus it. On Rest the crown adds or takes 15 s. Action button and Double Tap do the main button: Done, Skip rest, Start set. Rest starts by itself after Done; wrist tap at zero, in the pattern chosen on Settings (`docs/watch-look.md`). Keep the watch app's `audio` background mode: watchOS needs it for that tap during a workout session.

The end screen ("END WORKOUT?"), on the watch:

- Its TIME stops when it opens, and Save uses that end. "Go back", or leaving it any other way, lets the time run on. A workout ended more than 4 hours after its last set still ends at that set.
- When the iPhone unticks every set that was done while it shows, the workout ends with nothing kept, and the watch goes back to Today. This also happens with the wrist down. With no set done when it opened, it stays.
- After a workout is over ("Close", "Don't save", or the case above), "Start" ignores taps and Double Tap for 1 second. A second tap meant for the screen before cannot start a new workout.

Alone: a whole workout runs with the iPhone off. Sets save on the watch and to Apple Health. A sun chip "NOT SYNCED YET" on Today and "NOT SYNCED" on Done shows until the iPhone has them; no double entries. First run with no program: "No program yet. Open mTOR on your iPhone once, near the watch. After that the watch works alone."

Two looks with a switch in the watch's settings, until Sergio picks one. Black: ground #000000, card #221A47, line #4B4180, text #FFFFFF, muted #C3BCE0, focused box 4 pt lime border. Light: ground #FBF7FF, card #FFFFFF, ink #14102B borders 2 pt, muted #4A4563, focused box lime fill, buttons with a hard ink shadow. Both: lime #C6F432 next step and done, violet #5B2EFF rest ring, pink #FF9BDD heart rate and burn, sun #FFC736 not synced. Ink text on every colour.

Sizes in points (canvas is 2x, 211 × 257 screen): buttons 44 high, pills. Boxes 75 high, corners 14. Numbers in boxes 40, titles 20 to 24, text 12, labels 10 mono. Fonts: Bricolage Grotesque 800 numbers and titles, DM Sans text, DM Mono labels.

## Pictures

| Screen | Black | Light |
| --- | --- | --- |
| Today | ![Today, black](watch-design/today.png) | ![Today, light](watch-design/today-light.png) |
| Log a set | ![Log a set, black](watch-design/set.png) | ![Log a set, light](watch-design/set-light.png) |
| Rest | ![Rest, black](watch-design/rest.png) | ![Rest, light](watch-design/rest-light.png) |
| Rest over | ![Rest over, black](watch-design/go.png) | ![Rest over, light](watch-design/go-light.png) |
| Done | ![Done, black](watch-design/summary.png) | ![Done, light](watch-design/summary-light.png) |
| List, scroll up | ![List, scroll up, black](watch-design/list.png) | ![List, scroll up, light](watch-design/list-light.png) |
| More, swipe left | ![More, swipe left, black](watch-design/more.png) | ![More, swipe left, light](watch-design/more-light.png) |
| Superset | ![Superset, black](watch-design/superset.png) | ![Superset, light](watch-design/superset-light.png) |
| Warm-up | ![Warm-up, black](watch-design/warmup.png) | ![Warm-up, light](watch-design/warmup-light.png) |
| Phone away, today | ![Phone away, today, black](watch-design/away-today.png) | ![Phone away, today, light](watch-design/away-today-light.png) |
| Phone away, done | ![Phone away, done, black](watch-design/away-done.png) | ![Phone away, done, light](watch-design/away-done-light.png) |
| First time, no program | ![First time, no program, black](watch-design/no-program.png) | ![First time, no program, light](watch-design/no-program-light.png) |
| Wrist down | ![Wrist down](watch-design/wrist-down.png) | always black |

Not drawn yet: the food screens, log weight, the Look switch and the watch face number. Draw those to match these.
