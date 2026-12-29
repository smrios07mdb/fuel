# Three cells for Sleep, ATP and Load

Drawings only. Nothing here is built. Sergio picks a family, then the build tasks at the end start.

Sergio asked on Dec 29, 2026: "changing the heart icon into something cell related. Could it be like a cell working out? and sleep a cell sleeping? That way we have 3 cells doing the things?"

Today Sleep is a pink mitochondrion, ATP is Tor, and Load is a heart (`docs/today-health.md`). Every number in the pictures is made up.

## All families on one sheet

![Today's icons, then families A, B and C](three-cells/0-all-families.png)

| Family | Sleep | ATP | Load |
| --- | --- | --- | --- |
| A. One Tor, three poses | Tor in a nightcap | Tor, who no longer flexes | Tor curling two dumbbells |
| B. Three siblings | a bean lying down, in a nightcap | Tor, as he is | a broad cell pressing a barbell |
| C. Real cells | a nerve cell, in a nightcap | Tor, as he is | a striped muscle cell with a face |

In B and C Tor does not change. In A he changes in one way: he no longer flexes with happy eyes when Load is inside the aim, on Today and in the widgets. The Tor with the dumbbells says it, with the same arms and the same eyes. Two Tors flexing side by side would say one thing twice.

A piece of one family can go with a piece of another, such as B's Sleep with C's Load.

Each family on the watch and on the iPhone:

- A: [watch](three-cells/1-family-a-watch.png), [iPhone](three-cells/1-family-a-iphone.png)
- B: [watch](three-cells/2-family-b-watch.png), [iPhone](three-cells/2-family-b-iphone.png)
- C: [watch](three-cells/3-family-c-watch.png), [iPhone](three-cells/3-family-c-iphone.png)
- [All of them at the smallest sizes](three-cells/4-smallest.png)

The watch sheets show Light first, then Black. The iPhone has one look.

## What every family keeps

These are Sergio's choices of Dec 25, 2026, and the rules of today's bean and heart.

- One solid shape with a thick ink line, and the number inside it, white with an ink outline.
- Pink is the score. Sleep fills from the left, to its score out of 100. Load fills from the foot, to its score out of 21.
- Today's aim for Load is two lime marks on the wall. Load over the aim is red, from the top of the aim up.
- An old score is dim and keeps its number. It has no aim marks and no red.
- No number: nothing is lit, and two dashes.
- In one colour, lit is bright white and the rest faint. The part over the aim is solid white above a thin gap.
- On Black there is no line round the shape. Arms, weights and the nightcap are white there.
- The colours are today's. Pink still means body, lime the aim, coral over.

## What is new

**The face says what the colour says.** Load's eyes are open under the aim, happy inside it and shut tight over it. Over the aim there is also a sweat drop. So red is never the only sign, also in one colour.

**Sleep's eyes are always shut.** It is asleep at every score. Only the pink part and the number change.

## Sleep is never a sleeping Tor

Tor shuts his eyes too: with an old score, with none, and when the live ATP is Empty. Three rules keep the two apart.

1. **Only Sleep wears the nightcap.** It wears it in every state. The cap stands out of the shape, so it shows in one colour too.
2. **Only Tor has the z, the dashed line and coral.** Sleep never has a z. Sleep with no number is the unlit shape. Its line is solid where there is one, in Light and on violet. On Black and in one colour there is no line, and the nightcap tells the two apart.
3. **Their numbers differ.** Sleep's is white with an ink outline. Tor's is plain ink, or dim.

In B and C the outline differs as well. In A it does not: Sleep is Tor's own shape, so there the cap does the work alone.

Each watch sheet has the six side by side, under "Sleep is never a sleeping Tor".

## What was found at real size

Measured on the sheets. The round watch face part is 52 wide, the smallest place Load is drawn today.

| | A | B | C |
| --- | --- | --- | --- |
| Load's number at 52 wide | 13.5 px | 16 px | 14.5 px |
| Sleep's number at 52 wide | 17.5 px | 18.5 px | 16 px |
| Told apart in one colour | Sleep and Load have Tor's outline | three outlines | three outlines |
| What is hard to read | the aim marks sit behind the dumbbells | nothing found | the nerve cell reads as a star, the muscle cell as a lemon; in one colour it has no stripes |

Today's heart has 16.5 px and the bean 17.5 px at that size.

Dropped, because it could not be read:

- **The sweat drop under 44 wide.** The tight eyes and the red still say "over".
- **The muscle cell's stripes in one colour.** The gap at the top of the aim read as one more stripe among them.
- **A number inside at 30 wide.** None can be read, today's included. A place that small keeps the number beside the drawing, as the week view does for Tor.

Left out from the start, so that each thing has one sign: a z for Sleep, which is Tor's, and a headband for Load, which would cross the aim marks and the red.

## Recommendation: B, three siblings

B gives each of the three its own outline, which A lacks, so they are told apart on the Lock Screen and at 52 wide. It has the largest Load number of the three, and its bean and barbell read at once, where C's nerve cell reads as a star and its muscle cell as a lemon.

A is the most "one character". But its Load number is 13.5 px on the face part, under the 14 the watch asks of words. It also takes Tor's flex away from the middle Tor. C is the most true to biology and the least clear at a glance.

## Build tasks, for the family picked

Written for B. For C only the shapes differ. A has one task more, the last. Each is one pull request.

1. **Rules first.** Change "Sleep is a mitochondrion" and "Load is a heart" in `docs/today-health.md`, the hero block in `docs/look.md`, and the lines that name the bean and the heart in `docs/body.md` and `docs/widgets.md`. Add the three rules above.
2. **Shapes in FuelCore.** Sleep in `Face/Mito.swift`, Load in `Face/LoadFace.swift`: the outline, the eyes for each state, the cap, the barbell, and the size under which the sweat drop goes. Tests for every state.
3. **Watch.** The Body screen, and the round Load face part in Black, Light and one colour (`apple/Watch/Body/BodyPage.swift`, `apple/Widget/LoadPart.swift`, `MitoPart.swift`). Type-check for the 32-bit watch.
4. **iPhone widgets.** The large widget and the Lock Screen circle for Load (`apple/PhoneWidget/Views.swift`).
5. **The page.** Sleep and Load on Today in `page/today.js`. The test in `test/today.test.mjs` that holds the page to the drawing script then reads `three-cells/source/gen.py`.
6. **Pictures of the built screens**, drawn from the app's own code, beside these sheets. Then one look on the watch itself.
7. **Only for A: Tor stops flexing.** Take the arms and the happy eyes out of Tor on Today and in the iPhone widgets (`flexed` in `Face/Tor.swift`, and Tor on Today in `page/today.js`), and out of "Tor is the ATP score" in `docs/today-health.md`.

Not changed by any task: Tor in B and C, the scores, the aim rule, what VoiceOver says, and the small Sleep and Load icons beside a reading's name.

## Drawing the sheets again

From the repo root, with Playwright 1.66.1 where Node finds it:

```
python3 -B docs/three-cells/source/gen.py . OUT_FOLDER
node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells
```

`gen.py` holds each shape in a box of 56, as the earlier scripts do. It takes today's bean, heart and Tor from `docs/cell-looks/source` and `docs/tor-everywhere/source`, so the "Today" row is the approved drawing.
