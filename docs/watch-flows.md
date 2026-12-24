# Watch workout flows

How Sergio moves through a workout on the watch. He asked for this after his first real sessions with it, on Dec 23 and 24, 2026. He approved flows 1 to 4 on Dec 23 at 8:13 PM Eastern ("Looks good") and asked for Swap in the same message, which is flow 5. Mid workout on Dec 24 he asked to see the other exercises and their weights without leaving the one he was on, and at 9:45 AM Eastern he picked "weights on every row". Building tasks copy this file and the pictures in `docs/watch-flows/`. They do not invent a flow. Every exercise and number in the pictures is made up.

One size, as in `docs/watch-look.md`: 211 by 257 points, drawn at 2x. Sergio uses the Light look, so the pictures are Light. Black is built from the same layouts with the Black colours in `docs/watch-look.md`.

## What this replaces

| Before | Now |
| --- | --- |
| Exercise list behind a swipe down. Names cut, no weights, a tap jumped at once | The Workout screen, opened by a button on every set |
| More, behind a swipe left: Skip exercise, Change a set, End workout | Gone. Skip and Swap sit in the opened exercise, End workout at the foot of the Workout screen |
| "Change a set": a list of the current exercise's sets | Gone. Tap a done set in any opened exercise, or "Change" on the rest screen |
| End workout asked "Tap again to end", then offered only Save | One screen with Save workout, Don't save and Go back |
| No Swap on the watch | Swap in every opened exercise |
| Today hid exercises after three, and "Other day" was a small label | Today scrolls, shows page dots, and "Other day" is a button |

Where this file and `docs/watch-design.md` or `docs/watch-look.md` differ on these screens, this file wins. Colours, fonts, the set boxes, the rest ring and every screen not named here stay as those files say. The fibre blocks of `docs/look-culture-screens.md` stand wherever a picture here shows plain set bars.

## The rules that hold on every screen

1. Everything Sergio can do has a button he can see. A swipe is only ever a second way.
2. Looking never moves him. Opening an exercise on the Workout screen does not change the exercise he is on. Only the lime "Go to this exercise" button does.
3. A weight always carries its unit, "lb" or "kg", the one the set screen uses.
4. A name takes up to two lines. A name too long for two lines ends in "...", and VoiceOver reads all of it.
5. Text sizes follow the reading rules in `docs/today-health.md`: nothing new under 14, and names and reps at 16. The top row keeps its size from `docs/watch-look.md`.
6. Nothing he taps is under 44 high. The two exceptions are the set rows in an opened exercise, 38 high, and the "Change" line on the rest screen, 40 high.

## 1. See every exercise and its weights

![See every exercise and its weights](watch-flows/1-see-the-workout.png)

The set screen's foot has two buttons: "Workout", 82 wide, and the lime "Done". Double Tap and the Action button still do Done.

"Workout" opens the Workout screen. A swipe down on the set screen opens it too.

| Workout screen | An exercise opened | The crown shows the rest |
| --- | --- | --- |
| ![Workout](watch-flows/workout-light.png) | ![Opened](watch-flows/workout-open-light.png) | ![Scrolled](watch-flows/workout-open-scrolled-light.png) |

**The list.** One row per exercise, in workout order, scrolled so the current exercise shows. The top label is the workout's name. Each row has:

- the circle from `docs/watch-look.md` (done, current, to do), with the sets done under it, "2/3";
- the full name;
- the weight line. A set that is done shows what was logged. A set still to do shows its aim.

The current exercise's row has the white card and ink border. A skipped exercise shows "SKIPPED" in place of the count and its name in the muted colour.

How the weight line is written:

| Sets | Line |
| --- | --- |
| Same weight, same reps | "185 lb × 8" |
| Same weight, reps differ | "95 lb × 8, 8, 7" |
| Weights differ, same reps | "50, 50, 45 lb × 10" |
| Both differ | every set in full, "50 × 10, 50 × 10, 45 × 12 lb", on two lines if it needs them |
| No weight | the reps alone, "8, 8, 7 reps" |

**An opened exercise.** A tap on a row opens it in place as a card and closes any other. A tap on its name closes it. The card has the circle, count and name, then one row per set: the set's number, the weight with its unit, and the reps. A done set has the lime tick and a small arrow. The set he is on has the "NOW" chip.

Under the sets:

| Exercise | Buttons |
| --- | --- |
| The one he is on | "Swap" and "Skip" |
| Another, not finished | lime "Go to this exercise", then "Swap" and "Skip" |
| Finished | none |
| Skipped | "Undo skip" |

"Go to this exercise" makes that exercise the current one, at its first set still to do, and shows its set screen. The exercise he left keeps its done sets and stays in the list with the rest still to do.

![The current exercise, opened](watch-flows/workout-current-light.png)

A tap on the "NOW" set, or a swipe right, goes back to the set screen with nothing changed.

Sizes, Light look:

| Part | Size |
| --- | --- |
| Row | side edge 9; name DM Sans 500, 16; count DM Mono 14, muted |
| Weight line | number Bricolage Grotesque 800, 18; unit DM Sans 500, 14, muted; reps DM Sans 500, 16 |
| Opened card | white, 2 pt ink border, hard ink shadow, corners 14; name DM Sans 700, 16 |
| Set row | 38 high, dashed ink line above; number Bricolage 22; unit 14, muted; reps DM Sans 700, 16 |
| "Go to this exercise" | 44 high, lime, as the Done button; text DM Sans 700, 15 |
| "Swap", "Skip" | 44 high, side by side, 6 apart, 1.5 pt ink border, no shadow; text DM Sans 700, 15 |
| "NOW" chip | ink, white DM Mono 500, 14 |

## 2. Fix or undo a set

![Fix or undo a set](watch-flows/2-fix-a-set.png)

Two ways in.

**On the rest screen.** A dashed line above the two buttons shows the set just logged, "Set 2: 185 × 8", with "Change" at its right. The ring is 84 across here so the line fits.

**On the Workout screen.** Open any exercise and tap a done set.

Both open the change screen: the set screen with the top label "CHANGE SET 2" and two buttons, "Undo set" and lime "Save". Save keeps the new numbers. Undo set makes the set to do again. Either one returns him to the screen he came from: the rest screen with its timer still running, or the Workout screen with that exercise still open.

| Rest | Change a set |
| --- | --- |
| ![Rest](watch-flows/rest-light.png) | ![Change a set](watch-flows/change-set-light.png) |

## 3. End a workout

![End a workout](watch-flows/3-end-workout.png)

"End workout" is the last thing on the Workout screen, under the last exercise. It opens the end screen at once and asks nothing first.

| Foot of the Workout screen | End workout? | Don't save |
| --- | --- | --- |
| ![Foot](watch-flows/workout-end-light.png) | ![End](watch-flows/end-light.png) | ![Don't save](watch-flows/dont-save-light.png) |

The end screen is the question. Top label "END WORKOUT?", the workout's name, the time and sets tiles, and "92 avg bpm, 18 kcal". Three buttons:

- "Save workout", lime. Double Tap presses this one, and never the other two.
- "Go back" returns to the Workout screen. Nothing is lost.
- "Don't save" asks once more: "Delete these 6 sets?", "They will not count anywhere. This cannot be undone.", with "Keep" and "Delete". Keep returns to the end screen. Delete takes back every set and every skip made in this session and ends the workout with nothing written to Apple Health.

After Save workout the Done screen of `docs/watch-look.md` shows, with "Close".

When the last set of the workout is done, the end screen opens by itself, as the Done screen did before.

## 4. Today and the pages

![Today and the pages](watch-flows/4-today.png)

- Four dots at the foot of each page show Food, Weight, Train and Settings, and which one he is on.
- The crown scrolls every exercise of the day. There is no "+ 2 more" line.
- "Other day" is a button beside the lime "Start". Both are 44 high.

![Today](watch-flows/today-light.png)

During a workout, a swipe right no longer leaves to the pages. It goes back one screen, and on the set screen it does nothing.

## 5. Swap an exercise

![Swap an exercise](watch-flows/5-swap-exercise.png)

"Swap" sits in every opened exercise that is not finished. It opens the swap list: top label "SWAP", then the same choices the iPhone offers for that exercise, in the same order, each with "Last 120 lb × 12" or "Not done yet". The crown shows more.

A tap on a choice puts it in the slot for this workout only and shows its set screen, with its own last numbers, a sun "SWAPPED" chip, and "Swapped in for today only". Swapping an exercise he is not on also moves him to it. Swap again and the original exercise is first in the list.

| Swap list | The set after a swap |
| --- | --- |
| ![Swap list](watch-flows/swap-light.png) | ![Swapped](watch-flows/set-swapped-light.png) |

The pack from the iPhone needs a new optional list of swap choices for each exercise. `docs/watch-sync.md` says today that the watch has no Swap. Change that file first, as the repository rules ask. With no list from the iPhone, the watch shows no Swap button.

## Not drawn

- The Black look of these screens.
- A skipped exercise, opened, with "Undo skip".
- A weight line where weights and reps both differ.
- The Workout screen during a superset and a warm-up. Warm-up sets are listed first in the opened exercise, marked "W" where a working set has its number.
