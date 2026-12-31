# Tor does the exercise on Train

Drawings, Dec 30, 2026. Nothing is built. All numbers and notes are made up.

Sergio asked on Dec 30, 2026: "What if we added mtor doing the exercises on train? Try 3 cards with mtor doing the exercise." These are the three: bench press, back squat and lat pulldown.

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
| ![One rep of bench press](04-bench.gif) | ![One rep of back squat](04-squat.gif) | ![One rep of lat pulldown](04-pulldown.gif) |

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

- **Bench press, from the side.** A ball that lies down still looks like a ball. So Tor flattens on the bench, as a cell would, with his head to the left and his face turned up. His feet are on the floor. The bar is seen from its end, with his fist on it. It starts on the chest and ends over the shoulder, as a real bar does.
- **Back squat, from the side.** The bar lies on his upper back and stays over his feet. He goes down until the pink thigh is level with the floor. His legs are longer here than in the workout drawings, so the knee can be seen to bend.
- **Lat pulldown, from the front.** He sits and grips wide. The bar comes from overhead to under his chin, which is his upper chest, and the elbows go down to his sides. The cable lifts two mitochondria off the stack, as far as the bar comes down.
- **The face** matches the effort. Calm is his usual two eyes and smile. In the hard half of the rep his eyes are pressed shut, he shows his teeth, and a drop of sweat stands beside him.

## Reduce Motion, sets done, before the first set

![Three other states of the card](03-other-states.png)

- **With Reduce Motion** nothing moves. Both poses stand side by side in a tile as wide as the card, start then end, with an arrow between. The card is 166 points higher than today's, and the lime button ends 42 points above the tab bar. On the fullest card of the first picture it would go under, so there the two poses must be smaller: a point for the build.
- **When the sets are done** the card closes as it does today, and the next exercise opens with its own Tor. A done exercise opened again from "Done" shows Tor flexing, still, with a lime "Done" chip. This one drawing serves every exercise.
- **Before the first set** Tor shows the start pose and plays his three reps.

## What it takes to cover every exercise

A drawing is not made for each exercise. It is made for each **way of moving**, and an exercise picks one and names its muscle.

`source/poses.mjs` works that way already. Tor has a body, a shoulder, a hip, fists and feet. A drawing gives the place of each at the start and at the end. The elbow and the knee are worked out from those, so an arm or a leg keeps its length through the rep. A new way of moving is about ten lines.

About 14 ways of moving cover a usual gym program:

| Way of moving | Drawn here | Exercises that share it |
| --- | --- | --- |
| Press, lying | yes, as bench press | bench press, dumbbell press, floor press, skull crusher; incline with the bench tilted |
| Squat | yes, as back squat | back squat, front squat, goblet squat, split squat, lunge |
| Pull down | yes, as lat pulldown | lat pulldown, pull-up, chin-up, straight-arm pulldown |
| Press, overhead | no | shoulder press, seated or standing, bar or dumbbells |
| Hinge | no | deadlift, Romanian deadlift, good morning, hip thrust |
| Row | no | bent-over row, seated cable row, one-arm row, face pull |
| Curl | no | biceps curl, hammer curl, preacher curl |
| Push down | no | triceps pushdown, overhead extension |
| Raise | no | lateral raise, front raise, rear fly, chest fly |
| Leg machine, seated | no | leg press, leg extension, leg curl |
| Calf raise | no | standing and seated |
| Push-up and dip | no | push-up, dip |
| Core, on the floor | no, close to the Core workout drawing | plank, crunch, leg raise, rollout |
| Carry | no | farmer's walk, sled |

What can be shared across them:

- **Tor himself**, his calm and his effort face, the fists, the feet, the white dot and the white arrow.
- **The props:** one bar with mitochondria, two dumbbells, a cable with its stack, a bench, a seat. A dumbbell press is the lying press with another prop.
- **The muscle:** one pink patch for each of about ten muscles, placed on Tor once.
- **The "Done" pose**, one for all.

How an exercise finds its drawing is a question for the build. A program file names its exercises freely, so the sure way is one more optional word for each exercise in the file, such as "press, lying". Words in the name ("bench", "squat", "pulldown") can serve as a second try.

## An exercise with no drawing

It shows no tile. The card is then exactly today's card, with the note and "Last time" across its full width.

A general Tor would be the other choice. It is left out on purpose: the tile is there to show how the exercise goes, and a Tor who flexes beside a calf raise shows nothing.

## Choices made here that Sergio has not been asked about

- The tile sits beside the note, not above the sets. Above the sets it would cost its full height, about 150 points, on every card.
- Tor plays three reps and then holds still. An endless loop beside the fields would pull the eye during a set.
- Tor flattens when he lies down. He stays round in every other pose.
- The muscle is pink. In the look pink means "body", and the mitochondria of set B are pink too. So the muscle is told apart by its stripes and its chip, never by colour alone.
- The muscle chip says "Thighs" and "Lats", the words a gym uses, and "Chest".
- Bench press shows one fist, as the bar is seen from its end. The width of the grip is not shown there.
- In lat pulldown the cable runs in front of his face, as it does on the machine.
- `docs/look.md` says "Nothing else animates". When this is built, that rule gets one exception: Tor on the open exercise, and not with Reduce Motion.

## Not in these drawings

- The watch, the iPad and the computer. The tile is one size, so the card holds it at any width, but no picture shows it.
- Focus mode. It shows the same open exercise, so it would hold the same tile.
- Dark theme.

## Source

`source/poses.mjs` holds Tor's poses. It takes Tor, the mitochondria and the line helpers from `../dec30-workout-icons/source/tor.mjs`. `source/draw.mjs` draws every picture here with Playwright's Chromium, and the GIFs with ffmpeg. `source/made-up-program.json` is the program on the cards.

```
PLAYWRIGHT=<a folder with node_modules/playwright> node source/draw.mjs
PLAYWRIGHT=<the same> node source/draw.mjs 02
```

The cards are the app itself, opened from this repo, with the tile put on the open card by the script. Nothing in the app changes.
