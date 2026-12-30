# Three cells for Sleep, ATP and Load

Sergio picked on Dec 29, 2026. **The colours are open again:** he is choosing among ten Sleep and ten Load versions (pull request 290), so the colours in these sheets may change, and no build task starts before that pick. The shapes, the fixed lines and Sleep's steps are settled. Nothing here is built yet: until the build tasks at the end are done, the app draws Sleep as a mitochondrion and Load as a heart (`docs/today-health.md`).

Every number in the pictures is made up.

## What he picked

![The three cells, as picked](three-cells/settled/0-the-three.png)

| | Drawing | Colour |
| --- | --- | --- |
| Sleep | a bean asleep, in its nightcap | blue on a good night, sun on a medium one, coral on a bad one |
| ATP | Tor, unchanged | as before |
| Load | a cell like Tor, with barbell C across its chest | aqua inside its aim, red over it. Under it, pale aqua that fills with aqua from the foot. Lilac with no aim |

All three have the same height, line, eyes and number size, but for Load's longer number (below). Colour follows the number, and the face says it too, so nothing is said by colour alone.

## Sleep

[Every range, on every ground](three-cells/settled/2-sleep.png).

| Sleep score | Colour | Sleep says it too |
| --- | --- | --- |
| Good, 75 and up | blue | asleep, with two sparks |
| Good, 67 to 74 | blue | asleep |
| Medium, 34 to 66 | sun | eyes half open |
| Bad, 33 and under | coral | wide awake, with bags |

- **Good is 67 and up, medium 34 to 66, bad 33 and under.** Sergio chose these on Dec 29, 2026, in place of the first choice of 45 and 15: "why from 45? And 15 to 44? Whoops treats red below 33, orange to 66, and green up from 67". 75 is only a step in the drawing, inside good: from there the sleeper has two sparks. Tor's live ATP keeps its own ranges (`docs/body.md`, "The four ranges of the live number"). They are not in `scores.json` yet: build task 2 puts them there.
- This sets the colours only. How the Sleep score is worked out does not change here. Sergio finds it runs high, and a task of its own looks at that.
- **The sleeper is never Tor Empty, old or dim.** The cap and the bean say Sleep at every score. A sleeper with shut eyes is never coral: a coral sleeper is wide awake, where a coral Tor has his eyes shut. Only Tor has the z.
- An old score: Tor's dim body, and the number stays. No score: a dashed line and two dashes. The cap stays in both.
- **The bar under Sleep takes the cell's colour**: blue, sun or coral, in place of pink. It is on Today and on the large and medium widgets. The small widget has no Sleep.
- The cap's ink line stays inside the box of 56 at every size, by 0.4 at 57 wide. The drawing script stops under 0.1.

## Load

[Every state, at every aim](three-cells/settled/1-load.png).

Load is a cell like Tor: his height, his width, his line, his eyes, his number, and one solid colour. Its outline is Tor's with another start, so it is his sibling and not his copy. The bar rests across the chest, between the eyes and the number, with the plates on the body at its widest part. So it fits the round watch part whole.

| Load | Colour | Eyes | Barbell |
| --- | --- | --- | --- |
| Under the aim | pale aqua, filled with aqua from the foot | open | small plates |
| Inside | aqua | happy | large plates |
| Over | red (coral) | shut tight, with a sweat drop | one more plate a side, and the bar bends |
| No aim, as with under 7 days of Load | lilac | open | collars only |

- **The fill.** Under the aim the cell is pale aqua, and aqua from the foot up to the Load so far. It reaches the lower lines as Load reaches the aim's low end. From there the whole cell is aqua.
- **Two ink lines on each side** of the cell, across its wall. They are fixed marks, in the same place at every aim: the fill runs up to the lower pair, and the upper pair stands for no value. They do not show where today's aim is. The bar under Load does. With no aim there are no lines and no fill. An old score and no score have neither.
- **Load's number is 19, where Sleep and ATP have 22.** It has four characters, with the point.
- The bar is ink on Light and on the iPhone's violet. On Black and in one colour it is white, with a dark line where it crosses the body.
- In one colour the lines are white, and the fill is the brighter part. Inside and over are one tone there: the plates, the bar and the eyes tell them apart.
- Under 44 wide the sweat drop is left out.
- **Load's aim on its bar is aqua**, in place of lime, so that the bar matches the cell: on Today and on the large, medium and small widgets.

### What changed from the drawing Sergio picked from

He picked from a drawing with the aim of 11.5 to 14.5. There a Load of v was at 54 less 1.9 times v in the box of 56, the lines stood at the two ends of the aim on that scale, and each was 1.9 thick and 5 long.

That scale does not hold at other aims. An aim end over 15 falls behind the plates, which reach from 15 to 26.6. An aim end from 7 to 10 falls where the wall has turned in and the number is in the way. So:

| | As drawn for him | Now | Why |
| --- | --- | --- | --- |
| Where the lines are | at the aim's ends on the scale of 0 to 21: 26.5 and 32.2 at his aim | always at 29.0 and 34.6 | the one place free at every aim: under the plates, beside the number, where the cell is widest |
| What the fill measures | Load out of 21 | Load out of the aim's low end | the lines no longer move, so the fill runs to them |
| How thick a line is | 1.9 | 2.2 | easier to see at 57 wide on the watch |
| How long | 5, inside the wall | from 1.2 outside the wall to 6.9 from the edge of the box: 4.2 to 6.6 | it crosses the wall, so it reads as a mark on it, and it ends 1 before the widest number |

At his aim the picture is nearly the one he saw: the lines are 2.5 lower and the fill at a Load of 4.2 is 0.9 lower.

What the lines no longer say: whether today's aim is high or low. A day with an aim of 0 to 5.5 and one of 16.5 to 19.5 have the lines in the same place. The bar under Load says where the aim is, on its scale of 0 to 21, and the aim is written under it.

**Sergio said yes to the fixed lines on Dec 29, 2026, at 8:38 PM Eastern.** Asked in the project chat "should the two aim lines stay in one place every day?", he wrote "Yes to all". His coordinator had picked them first, and the question tool was answered "Yes, fixed lines", over lines that move with the aim and over one pair only. His words on the lines before that: "Remember that we need to show lines for the load aim as well".

An aim that starts at 0, as on a Rest day, has no under: the cell is aqua from the first minute. Both pairs of lines still show.

The drawing script stops if a line comes within 1 of a plate or of the widest number (20.0), if the two lines are under 3 apart, or if a line leaves the box or the circle of the round watch part. 1 in the box of 56 is about a point on the watch.

## Every place

- [The watch](three-cells/settled/3-on-the-watch.png): the Body screen in Light and Black, at real size and enlarged, under and over the aim, at a low and a high aim, an old score and none. Then the watch face, and the round part in Black, Light and one colour.
- [The iPhone](three-cells/settled/4-on-the-iphone.png): Today, with no aim, the large, medium and small widgets, and the Lock Screen in one colour.

The widgets are drawn as they are built: the large one has the names on top and a bar under Sleep and under Load. The medium and small widgets draw no Sleep or Load cell, only their numbers and bars.

## The colours

[The colours, each with the ink number on it](three-cells/settled/5-the-colours.png).

| Colour | New to the look? | Used for |
| --- | --- | --- |
| Blue `#8FB1FF` | yes | Sleep on a good night, and its bar |
| Pale aqua `#BDF3EC` | yes | Load under its aim: the part not filled yet |
| Lilac `#B5A1FF` | yes | Load with no aim. Violet, made lighter |
| Aqua `#3DDBCB` | no | Load inside its aim, its fill, and its aim on the bar |
| Lime, sun, coral | no | Tor, a medium night, a bad night and Load over its aim |

`docs/look.md` has the three new ones in a table of their own, "Colours picked, not built yet". They have no token yet: a browser test holds its main colour table to the page's tokens. Build task 5 moves them into that table, with their tokens and text pairs.

## Left as it is

- Tor, the scores, the aim rule and what VoiceOver says.
- The small Sleep and Load icons beside a reading's name.
- Tor still flexes on the iPhone when Load is inside its aim.

## Build tasks

Each is one pull request.

1. **Rules first.** Done with this file: `docs/today-health.md`, `docs/look.md`, `docs/body.md`, `docs/widgets.md` and `docs/watch-sync.md` name the three cells, their colours and Sleep's cut-offs.
2. **Shapes in FuelCore.** Sleep in `Face/Mito.swift`, Load in `Face/LoadFace.swift`: the outline, the eyes and the colour for each range, the cap, the barbell with its four plate states, the fill, the four lines, and the size under which the sweat drop goes. All of it inside the box of 56, the cap's line too. Sleep's cut-offs go in `scores.json`. Tests for every state, with Load without an aim and an aim that starts at 0 among them.
3. **Watch.** The Body screen, and the round Load face part in Black, Light and one colour (`apple/Watch/Body/BodyPage.swift`, `apple/Widget/LoadPart.swift`, `MitoPart.swift`). Type-check for the 32-bit watch.
4. **iPhone widgets.** The large widget and the Lock Screen circle for Load (`apple/PhoneWidget/Views.swift`). The bar under Sleep takes the cell's colour in place of pink, on the large and medium widgets; the small widget has no Sleep bar. Load's aim on its bar turns aqua on all three (`ScoreBar` and `ReadingBar` in `apple/PhoneWidget/Parts.swift`). `bash docs/widgets/source/render.sh` then draws them again.
5. **The page.** Sleep and Load on Today in `page/today.js`, the bar under Sleep in the cell's colour, and Load's aim on its bar in aqua. A test in `test/today.test.mjs` holds the page to `three-cells/source/barbell.py`.
6. **Pictures of the built screens**, drawn from the app's own code, beside these sheets. Then one look on the watch itself.

## Earlier rounds

**Round one**, three families. Sergio asked on Dec 29, 2026: "changing the heart icon into something cell related. Could it be like a cell working out? and sleep a cell sleeping? That way we have 3 cells doing the things?" He took Sleep from B and Load from C. [All three families](three-cells/0-all-families.png). Their sheets are in `three-cells/`, numbered 1 to 4.

**Round two**, one matching set in three colour versions. Sergio: "I like sleep cell for B, load for C. I think they should all look alike more so the size is more symmetric. I like the night cap. I'm not sure how much I like them being pink. Maybe the should change color related to the number?" He picked a, colour follows the number. [The three versions](three-cells/set/0-set-in-three-colours.png).

**Round three**, four colour sets and three barbells. Sergio: "i like a, but can we get a load tor with barbell? I don't like this tor for load, and you didn't show me other colors for sleep. Show me only a variations. I liked the blue tor too btw". [The four sets](three-cells/barbell/0-the-sets.png) and [the three barbells](three-cells/barbell/1-load-with-a-barbell.png). He took blue for Sleep from set 2 and barbell C, and asked for an aqua Load with the fill and the aim lines back. In that round Load was sun under its aim and lime inside, with no fill and no lines.

## Drawing the sheets again

From the repo root, with Playwright 1.66.1 where Node finds it:

```
python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/settled
```

`barbell.py` draws the picked set. It takes the bean, the eyes and the number from `set.py` beside it (round two), which takes the pages, the watch and the widgets from `gen.py` (round one). Tor comes from `docs/tor-everywhere/source`. Round three's two sheets were drawn by `barbell.py` as it was in commit 1d1b707.
