# Tor does the exercise on Train

Drawings, Dec 30, 2026. All numbers and notes are made up. Since built: the drawings and the name rules are in `page/tor-moves.js`, and the tile is in `page/train.js`. [As built](#as-built) says where the app differs from the pictures.

Sergio asked on Dec 30, 2026: "What if we added mtor doing the exercises on train? Try 3 cards with mtor doing the exercise." These are the three: bench press, back squat and lat pulldown.

[Every exercise](#every-exercise) below goes on from the three: 101 drawings that cover common gym exercises.

## The three cards

![The three cards side by side](01-three-cards.png)

The cards are the app's own Train screen at iPhone width, with one thing added: Tor's tile.

- **Where:** on the open exercise only, to the right of the note and "Last time", under the dots. The name, the note, "Last time", the sets, the fields and "Done, start rest" are as they are today.
- **How big:** 116 points wide and 135 high. Tor is about 40 points across in it, close to the 44 point workout drawings of My day.
- **What it costs:** the note and "Last time" wrap in a narrower column. A card with a short note grows by 70 points, a full one by 28.
- **The button stays on screen.** On the first two cards it ends 138 points above the tab bar. The third is the fullest card: a safety flag, a long note, two warm-up sets and the last set next, with the page not scrolled. There it ends 10 points above the tab bar. `source/draw.mjs` stops if it ever goes under.
- **The tile:** lilac, the ground of a strength workout's drawing, with the same ink border and corners as that drawing. No box has a coloured edge.
- **Tor:** set B of `docs/design/dec30-workout-icons`. Flat lime, ink arms and legs, round fists and feet, plates that are mitochondria.
- **The exercises not open** stay one line each under "Next", with no drawing. So Train draws one Tor at a time.

## One rep of each

| Bench press | Back squat | Lat pulldown |
| --- | --- | --- |
| ![One rep of bench press](gifs/bench.gif) | ![One rep of back squat](gifs/squat.gif) | ![One rep of lat pulldown](gifs/pulldown.gif) |

The loop is slow: 3 seconds a rep, with a short hold at each end. Here it is at the size of the card:

![The three loops at real size](05-at-real-size.gif)

When it plays, as proposed:

- Three reps when the card opens and after each set is ticked. Then Tor holds the start pose.
- A tap on Tor plays three more.
- Nothing else on the card waits for him. The fields and the button work from the first moment.

## Both poses

![Both poses of each exercise](02-both-poses.png)

Each drawing says four things, the same way in every exercise:

| What | How it is shown |
| --- | --- |
| The start and the end | two poses of the same Tor, and the loop between them |
| The way of the bar | a white arrow from start to end |
| The joint that bends | a white dot on the elbow or the knee |
| The muscle that works | pink muscle fibre on Tor, and a pink chip with its name |

How each one is solved for a round Tor:

- **Bench press, from the side.** A ball that lies down still looks like a ball. So Tor flattens on the bench, as a cell would, with his head to the left and his face turned up. His feet are on the floor. The bar is seen from its end, with his fist on it. It starts on the chest and ends over the shoulder, as a real bar does. The pink muscle is on his chest, next to his face. The near plate is drawn behind him, so it does not hide the chest.
- **Back squat, from the side.** The bar lies on top of his upper back, seen from its end, and stays over the middle of his feet from the start to the bottom: the hips go back and the body tips forward under it. A test checks it. The near plate is drawn behind him, and his face moves up as he goes down, so neither the plate, the arm nor the thigh crosses it. He goes down until the pink thigh is level with the floor. His legs are longer here than in the workout drawings, so the knee can be seen to bend.
- **Lat pulldown, from the front.** He sits and grips wide. The bar comes from overhead to under his chin, which is his upper chest, and the elbows go down outside his body and end under his hands, with the forearms upright. The cable lifts two mitochondria off the stack, as far as the bar comes down. The cable and the bar run behind him, so his face stays clear all the way down.
- **The face** matches the effort. Calm is his usual two eyes and smile. In the hard half of the rep his eyes are pressed shut, he shows his teeth, and a drop of sweat stands beside him.

## Reduce Motion, sets done, before the first set

![Three other states of the card](03-other-states.png)

- **With Reduce Motion** nothing moves. The tile keeps its place and its size, and the start stands over the end with a small arrow between. So the card is as high as with the loop. On the fullest card the lime button ends 10 points above the tab bar, as it does with the loop, and `source/draw.mjs` stops if it ever goes under. The second picture shows that card.
- **When the sets are done** the card closes as it does today, and the next exercise opens with its own Tor. A done exercise opened again from "Done" shows Tor flexing, still, with a lime "Done" chip. This one drawing serves every exercise.
- **Before the first set** Tor shows the start pose and plays his three reps.

## Every exercise

![Every drawing, start and end, at its size on the card](06-every-exercise.png)

101 drawings of common gym exercises. Each is shown at its size on the card, start on the left and end on the right, with the name a gym uses and the muscle. [All of them moving](gifs/README.md): one loop for each, in `gifs/`.

| Part of the body | Drawings |
| --- | --- |
| Chest, shoulders and lying triceps | 32 |
| Back | 18 |
| Arms | 18 |
| Legs | 25 |
| Abs | 8 |

A drawing is made for each **way of moving**, and then again wherever the exercise looks different:

- **The gear.** A dumbbell held palm-up is seen from its end, one round mitochondrion. In a hammer grip it is seen from its side. An EZ bar is a small plate. A band is a yellow cord. Bodyweight has no gear.
- **The angle of the bench.** Flat, low incline, incline, high incline and decline are five drawings of the press.
- **One arm or two, one leg or two.** The one-arm row, the single-leg hip thrust and the single-leg calf raise have their own.
- **The grip.** Pull-up, wide, neutral with two handles, and chin-up differ in how far apart the hands are.
- **Where he is.** A reverse fly is drawn standing, seated and with the chest on a bench. A curl is drawn standing, on a preacher pad at two slopes, lying back on an incline, chest on an incline, seated with the elbow on the knee, and flat on a bench.

Each drawing still says the same four things: the start and the end, the white arrow, the white dot on the joint, and the pink muscle with its name.

The views:

- **From the side**, facing right, for all that moves forward, back, up or down: presses, squats, rows, curls.
- **From the front** where the arms or legs go out to the sides, which a side view cannot show: flys, lateral raises, reverse flys, pull-ups, dips, the curtsy lunge. The frog pump is seen from his feet, to show the knees out and the soles together.
- **A reverse fly from the front** looks like a lateral raise. So he is bent over: his face sits low, the arms hang together under him, and the pink is on the back of the shoulders.

### The muscle names

Chest, Front delts, Side delts, Rear delts, Triceps, Biceps, Forearms, Lats, Upper back, Traps, Lower back, Abs, Glutes, Quads, Hamstrings, Adductors, Calves. The squat of the first cards said "Thighs"; it says "Quads" now.

A row with the elbow by the side says Lats, and with the elbow out or the chest on a bench it says Upper back. The reverse-grip curl says Forearms.

### What does not read clearly

- **Half-kneeling Pallof press.** The band comes from his side and he presses toward us. A flat drawing cannot show "toward us", so the fists grow and the elbows tuck in. It reads as "holding a band", not as a press.
- **Incline lateral raise.** It is seen from the side, to show the sloped bench and the arm that hangs beside it. The arm then goes out to the side, which is toward us: it gets short and the dumbbell grows.
- **Arnold press.** At the start the dumbbells are in front of his chest and hide part of him. The turn of the wrists is not shown.
- **Grip width from the side.** The close-grip bench press, the close-grip push-up and the diamond push-up are seen from the side, where the width of the hands cannot be seen. They differ from the wide ones by the muscle: pink on the upper arm, and "Triceps".
- **The Zottman curl.** Its point is the turn of the wrist, which is too small to draw. It uses the dumbbell curl.
- **Two moves in one name.** "Row + shrug" shows the row. "Sit-up or crunch" shows the first one named.
- **Small moves.** The shrug, the wrist curl, the calf raises and the stomach vacuum move only a few points. The arrow and the face carry them.

Two guesses about how an exercise is done, where the name leaves it open:

- "Incline lateral raise" is drawn lying back on an incline bench, with the arms hanging beside it.
- "Preacher curl" with no angle is drawn on a steeper pad than the "45 degree" one.

## How a name finds its drawing

1. **The words in the name.** `page/tor-moves.js` holds the rules: "push-up" with "deficit" and "close" finds the close-grip deficit push-up. Many spellings are read as one: "DB" and "dumbbell", "1-arm" and "single-arm", "flye" and "fly", "push up" and "push-up".
2. **One optional word in the program file**, tried when the name finds nothing: `"drawing": "curl-spider"` on the exercise. The words are the keys of its drawings.
3. If neither finds one, the card shows no tile.

Only the main name picks the drawing. What follows " - ", " w/ ", " + " or " or ", and what is in brackets, names gear, a second move or a remark: "Hanging leg raise (on the pull-up bar)" is not a pull-up. Words there can still pick the kind: "(behind the head)" picks the skull crusher behind the head.

The name always wins, so a rule must not fit an exercise done another way. A name that fits no rule finds nothing, rather than something near: "Leg press", "Triceps pulldown", "Incline cable fly" and "Barbell shrug" show no tile.

`test/tor-moves.test.mjs` checks the rules on common gym names: `node --test test/tor-moves.test.mjs`.

## An exercise with no drawing

It shows no tile. The card is then exactly today's card, with the note and "Last time" across its full width.

A general Tor would be the other choice. It is left out on purpose: the tile is there to show how the exercise goes, and a Tor who flexes beside a calf raise shows nothing.

## Choices made here that Sergio has not been asked about

- The tile sits beside the note, not above the sets. Above the sets it would cost its full height, about 150 points, on every card.
- Tor plays three reps and then holds still. An endless loop beside the fields would pull the eye during a set.
- Tor flattens when he lies down. He stays round in every other pose.
- The muscle is pink. In the look pink means "body", and the mitochondria of set B are pink too. So the muscle is told apart by its stripes and its chip, never by colour alone.
- The muscle chip says the name a gym uses: "Quads", "Lats", "Side delts".
- Bench press shows one fist, as the bar is seen from its end. The width of the grip is not shown there.
- In lat pulldown the cable and the bar run behind him. On the machine they are in front, but there they crossed his face.
- A name picks the drawing before the word in the program file does. So a wrong pick is fixed in the rules, not in the file.
- An exercise close to one that is drawn, but not the same, gets no tile: a plain standing calf raise has none, since the one drawn is on the belt squat machine.
- The dips are seen from the front. From the side the two bars looked like a table.
- `docs/look.md` says "Nothing else animates". When this is built, that rule gets one exception: Tor on the open exercise, and not with Reduce Motion.

## Not in these drawings

- The watch, the iPad and the computer. The tile is one size, so the card holds it at any width, but no picture shows it.
- Focus mode. It shows the same open exercise, so it would hold the same tile.
- Dark theme.

## As built

![Built cards beside the drawings](built/cards.png)

- **Reduce Motion:** the two poses stand side by side in the tile, start then end. The task asked for that. The pictures above stack them.
- **Focus mode:** the target stands under the tile, across the card. Beside it, the fullest card lost its lime button under Previous and Next. Since Dec 31 it stands beside the tile on a card with nothing there but "Last time" (fix 3 of `docs/design/dec31-after-the-week`).
- **The fullest card:** where the lime button would still be under the bar below, the tile is 96 wide. That happens in focus mode.

## Source

The drawings were made here first. Since they were built they are in `page/tor-moves.js`, the one copy of them.

| File in `source/` | Holds |
| --- | --- |
| `poses.mjs` | reads the drawings from `page/tor-moves.js` for `draw.mjs` |
| `draw.mjs` | draws every picture here with Playwright's Chromium, and the GIFs with ffmpeg |
| `made-up-program.json` | the program on the three cards |

```
PLAYWRIGHT=<a folder with node_modules/playwright> node source/draw.mjs
PLAYWRIGHT=<the same> node source/draw.mjs 06
PLAYWRIGHT=<the same> node source/draw.mjs gifs
```

The cards are the app itself, opened from this repo, with the script's own tile put on the open card.

Drawn with Playwright 1.66.1, the version `test/browser/package.json` pins, and ffmpeg 9.0.2.
