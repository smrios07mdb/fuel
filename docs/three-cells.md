# Three cells for Sleep, ATP and Load

Sergio picked on Dec 29 and 30, 2026. The shapes, the fixed lines, Sleep's steps, Tor's arms, the plain finish and the colours are settled. Load's colour and the card are two choices he makes in Settings. The shapes and the colours are in the shared code (build task 2), and the iPhone widgets (build task 5), Today (build task 6), the watch (build task 4) and the pages Today opens (build task 8) draw them. Nothing in the app draws the mitochondrion or the heart any more.

Every number in the pictures is made up.

## What he picked

![The three cells, as settled](three-cells/settled/0-the-three.png)

| | Drawing | Colour |
| --- | --- | --- |
| Sleep | a bean asleep, in its nightcap | blue on a good night, half full of blue on a medium one, red on a bad one |
| ATP | Tor, with his arms | lime on Go, half full of lime on Ease off, red and melted on Rest |
| Load | a cell like Tor, with barbell C across its chest | its chosen colour inside its aim, red over it. Under it, a pale tint that fills with the colour from the foot. Lilac with no aim |

All three have the same height, line, eyes and number size, but for Load's longer number (below). The finish is plain: one flat colour inside the line. Every value is in "The finish and the colours". Colour follows the number, and the face says it too, so nothing is said by colour alone.

**Medium is half full and bad is red, on every cell.** So Sleep on a medium night and Tor on Ease off are pale above and have their good colour from the middle down, and Tor on Rest is a red puddle. That holds on every screen: Today, ATP opened, the charts, the widgets and the watch. Sergio chose half full on Jan 1, 2027 ("i like the half full look"), in place of orange, with the faces in "A medium cell" and "A bad Tor" below (`docs/design/jan01-half-full-faces`).

**A medium cell and a good one share their colour.** So the app tells medium by Sleep's range or Tor's band, never by the colour.

## A medium cell

| Value | Sleep | Tor |
| --- | --- | --- |
| Above the middle | `#C9D9FF` | `#ECFBB9` |
| From the middle down | Sleep blue | lime |
| Where the colour starts, in the box of 56 | 23 from the top, between the eyes and the number | the same |
| Eyes | the lower half of a white circle 6.2 wide with a 1.2 ink line, a pupil 2.7 wide that the lid cuts, and a lid line 8 long and 1.7 thick | an ink half circle 6.2 wide, a white glint 1.6 wide, and a lid line 8 long and 2 thick |

Tor's fists keep his colour. The line round the cell, the number and Sleep's cap are as on a good day.

## A bad Tor

He has melted. Only a score of today on Rest, or the live number's Empty, does this: an old score and no score keep the round body and shut eyes.

| Value, in the box of 56 | Round | Melted |
| --- | --- | --- |
| His body | 52 high and 52 wide | 78% as high and 108% as wide, on the same foot: about 40.6 high and 56.6 wide |
| His eyes | at 14.5 from the top | white rings 6.4 wide with a 1.3 ink line, a pupil 3 wide set 1.2 low, and a line under each 5.4 wide. Their middle is 21.1 from the top |
| His number | 22 high, on a line 40 from the top | 20 high, on a line 47 from the top. Three figures are 0.8 of that |
| His arms | hang or flex beside him | leave his sides at 46 and lie out to fists at 50.9, 2.6 outside the box on each side |

On the round watch face part, which is a circle, he is drawn at 0.9 of his size, body, eyes and number. A melted body at full size is wider than that circle, and its sides would be cut.

**Two choices in Settings.** Load's colour is one of five, and a new install has Grape. The card is one of four, and a new install has Night blue. Settings offers all 20 pairs. A task of its own builds that.

## Sleep

[Every range, on every ground](three-cells/settled/2-sleep.png).

| Sleep score | Colour | Sleep says it too |
| --- | --- | --- |
| Good, 75 and up | blue | asleep, with two sparks |
| Good, 67 to 74 | blue | asleep |
| Medium, 34 to 66 | half full of blue | eyes half covered by a heavy lid |
| Bad, 33 and under | red | wide awake, with bags |

- **Good is 67 and up, medium 34 to 66, bad 33 and under.** Sergio chose these on Dec 29, 2026, in place of the first choice of 45 and 15: "why from 45? And 15 to 44? Whoops treats red below 33, orange to 66, and green up from 67". He confirmed it on Dec 30, 2026, asked "Which steps should Sleep's colours use?": "67 and 34", over 45 and 15. This replaces point 3 of the task, which had 75, 45 and 15. 75 is only a step in the drawing, inside good: from there the sleeper has two sparks. Tor's live ATP keeps its own ranges (`docs/body.md`, "The four ranges of the live number"). Sleep's steps are in `scores.json`, under `sleep.steps`.
- This sets the colours only. How the Sleep score is worked out does not change here. Sergio finds it runs high, and a task of its own looks at that.
- **The sleeper is never Tor Empty, old or dim.** The cap and the bean say Sleep at every score. A sleeper with shut eyes is never red. A bad Sleep and a bad Tor both have open eyes with a line under each: the cap, the bean and the melted body tell them apart. Only Tor has the z.
- An old score: Tor's dim body, and the number stays. No score: a dashed line and two dashes. The cap stays in both.
- **The number, the eyes and the sparks are ink on every colour.** The nightcap is white with an ink line. On Night blue the bean's line is light and the cap keeps its ink line.
- **The bar under Sleep takes the cell's colour**: blue, also on a medium night, or red, in place of pink. It is on Today and on the large and medium widgets. The small widget has no Sleep.
- The cap's ink line stays inside the box of 56 at every size, by 0.4 at 57 wide. The drawing script stops under 0.1.

## Load

[Every state, at every aim, and each of the five colours](three-cells/settled/1-load.png).

Load is a cell like Tor: his height, his width, his line, his eyes, his number, and one colour. Its outline is Tor's with another start, so it is his sibling and not his copy. The bar rests across the chest, between the eyes and the number, with the plates on the body at its widest part. So it fits the round watch part whole.

| Load | Colour | Eyes | Barbell |
| --- | --- | --- | --- |
| Under the aim | a pale tint of its colour, filled with the colour from the foot | open | small plates |
| Inside | its colour: Grape, Jade, Spring green, Sunny or Turquoise | happy | large plates |
| Over | red | shut tight, with a sweat drop | one more plate a side, and the bar bends |
| No aim, as with under 7 days of Load | lilac | open | collars only |

- **The fill.** Under the aim the cell is a pale tint, and has its colour from the foot up to the Load so far. It reaches the lower lines as Load reaches the aim's low end. From there the whole cell has its colour.
- **Red is over the aim, whatever the choice.** The face and the bar say it too: the eyes shut tight, a sweat drop falls, a plate is added a side and the bar bends. Lilac is no aim, whatever the choice.
- **Two ink lines on each side** of the cell, across its wall. They are fixed marks, in the same place at every aim: the fill runs up to the lower pair, and the upper pair stands for no value. They do not show where today's aim is. The bar under Load does. With no aim there are no lines and no fill. An old score and no score have neither.
- **Load's number is 19, where Sleep and ATP have 22.** It has four characters, with the point.
- The bar is ink on Light and on the cards. On Black and in one colour it is white, with a dark line where it crosses the body.
- In one colour the lines are white, and the fill is the brighter part. Inside and over are one tone there: the plates, the bar and the eyes tell them apart.
- Under 44 wide the sweat drop is left out.
- **Load's aim on its bar has Load's colour**, in place of lime, so that the bar matches the cell: on Today and on the large, medium and small widgets.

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

An aim that starts at 0, as on a Rest day, has no under: the cell has its colour from the first minute. Both pairs of lines still show.

The drawing script stops if a line comes within 1 of a plate or of the widest number (20.0), if the two lines are under 3 apart, or if a line leaves the box or the circle of the round watch part. 1 in the box of 56 is about a point on the watch.

## Every place

- [The watch](three-cells/settled/3-on-the-watch.png): the Body screen in Light and Black, at real size and enlarged, under and over the aim, at a low and a high aim, an old score and none. Load's five colours. Then the watch face, and the round part in Black, Light and one colour.
- [The iPhone](three-cells/settled/4-on-the-iphone.png): Today on the three cards, with no aim, the large, medium and small widgets on the three cards, and the Lock Screen in one colour.
- [Every pair](three-cells/settled/6-all-15-pairs.png) of Load's colour and the card: 15 on Today, on a good day and a hard day, and the 5 on Violet in its last row.

The widgets are drawn as they are built: the large one has the names on top and a bar under Sleep and under Load. The small widget draws no Sleep or Load cell. The medium Body widget gets all three cells: `docs/widget-cells.md` has that layout. Here it is drawn as built today, with a name, a number and a bar for Sleep and Load.

## The pages behind the cells

A tap on a cell of Today opens its page: Sleep, ATP or Load. Sergio, Dec 30, 2026: "Today page on mtor should have all the new cells as well".

Each page on a good, a medium and a bad day, before and after: [Sleep](three-cells/built/8-sleep-page.png), [Load](three-cells/built/9-load-page.png), [ATP](three-cells/built/10-atp-page.png). [The charts](three-cells/built/11-charts.png). [Each page on the four cards](three-cells/built/12-pages-on-each-card.png), and [at 320 wide with the largest text](three-cells/built/13-pages-320-largest-text.png).

- **The card at the top of each page is the chosen card**, as on Today: its ground, its text, its edge and the line of the cell.
- **The drawing on it is the cell of Today**, shape for shape and colour for colour: Sleep in its nightcap, Tor with his arms in the pose of his level, Load with its barbell in Load's chosen colour. Nothing was drawn anew.
- **It is larger there:** 112 wide, where Today has 96, and 96 on a phone under 374 wide. Its line is 2.5 px, where Today has 2.
- **Tor in a chart** is 26 wide: on the last 7 days of ATP opened, and on a week of the week view. He is lime, half full or melted there, with the eyes of his level and no arms. On a month and on 6 months each day is a dot: full lime, half a dot with white above and lime below, or red, in an ink ring. The key under the chart has the same three. A dot cannot be pale above, as pale lime on a white card looks empty.
- The number, the words beside it, the chip on the Load page, the rest of each page and what VoiceOver says did not change.

Other places Today opens were looked at, and draw no old cell: the page of a health reading, the page of a workout, and the week view but for its Tors and dots above. The small Sleep and Load icons beside a reading's name stay as they are ("Left as it is").

## The charts of Sleep and Load

Sergio, Dec 31, 2026, asked about the charts still in pink under a cell of another colour: "Match each score's color". So the charts of Load and Sleep take the colour of their score. The pictures are in `docs/design/dec31-after-the-week`, fix 2.

**Load.** A part that shows one day's Load has the colour the Load cell has for it. A part that shows other days has Load's chosen colour, and red for a day over its aim.

| Part | Inside or under the aim | Over the aim | No aim |
| --- | --- | --- | --- |
| The Load cell, for comparison | Load's colour | red | lilac |
| Load page, "Today so far": the dot at the end of the line | Load's colour | red | lilac |
| Load page, "Today so far": the area under the line | Load's pale colour | Load's pale colour: the day got there inside its aim | Load's pale colour |
| ATP opened, "Aim for Load": the part done so far | Load's colour | red | lilac. The heading is then "Load 12.6" and the bar has no aim marks |
| Load page, "How it has moved": the bar of a day | Load's colour | red, and so is "over that day's aim" in the key | Load's colour: the chart does not know which days had no aim |
| The week view: the Load bars and "Load" in the key, in a week, a month and 6 months | Load's colour | Load's colour: this chart marks no day as over its aim | Load's colour |

**Sleep.** Sleep's charts are blue at every score.

| Part | Colour |
| --- | --- |
| Sleep page, "How it has moved": the bars of the nights | Sleep blue, on a good, a medium and a bad night |
| Sleep page, "How 62 adds up": the bar of the points for hours | Sleep blue, at every score |
| The Sleep cell, and the bar under it on Today | as before: blue, half full on a medium night, red on a bad one. The bar is blue or red |

So on a bad night a red cell stands over blue charts. That is meant. The cell tells last night's score. The bars are hours asleep of seven nights, and the page does not get the score of each of those nights.

**Unchanged.** "Today's aim" stays lime, as it is the aim and not the Load. The stages of last night keep violet, pink and aqua: they are parts of one night, not the score. The pages of the health readings stay pink, the colour of a body reading. "What made 12.6" on the Load page stays lime and pink, which tells the workouts apart. Every bar keeps its ink border and its number, so no value is told by colour alone.

## Tor's arms

[The three poses](three-cells/settled/0-the-three.png), on sheet 0. Sergio, Dec 30, 2026: "I like #3 and the arms on tor".

Tor has arms wherever there is room, and their pose follows his level:

| Tor | Pose |
| --- | --- |
| Good: Go, lime | both arms up, flexing, a fist beside each shoulder |
| Medium: Ease off, half full | hands on his hips, elbows out |
| Bad: Rest, red and melted | both arms lying on the ground beside him |

- The arms are an ink line as thick as his outline, behind the body, with a round fist in his colour. `POSES` in `barbell.py` has each curve.
- His eyes keep their rule: happy once Load is inside its aim and he is not on Rest. With a live number only Charged and Steady get happy eyes. The arms no longer wait for that. **This replaces "Tor flexes once Load is inside its aim"**: on Go he flexes all day.
- An old score and no score have no arms.
- Sergio said yes to this rule on Dec 30, 2026, on the picture of the three poses: "Pose follows colour", over arms only when Load is on aim. And in the project chat that day: "Yea to all".

Where they are drawn, and where not:

| Place | Arms | Why |
| --- | --- | --- |
| Today | yes | 23 free between Tor and Sleep or Load at 96 wide, and the arms need up to 13 a side |
| Large widget | yes | 32 free at 76 wide, and the arms need up to 10 |
| Medium widget, Body | yes | Tor is 116 wide between the Sleep and Load cells (`docs/widget-cells.md`). The arms need up to 15, and the two columns end where they end. He has them in one colour too, as a white line with open fists: there is room |
| Medium widget, Body and food | yes | Tor stands alone in the middle, 124 wide. The arms need up to 16, and stay clear of the kcal and the protein beside him |
| Small widget | yes | Tor is 100 wide in a widget of 170, with nothing beside him. The arms need up to 13. Until now it had no arms |
| ATP opened | yes | Tor is 112 wide beside the words, 96 on a narrow phone. The arms need up to 15. He has 8 more than the card's padding on his left, and 24 to the words |
| The charts: the last 7 days on ATP opened, and the week view | **no** | Tor is 26 wide there, on a line that runs through him. A fist would be 4 wide: too small to read as an arm |
| Watch, Body screen | **no** | the three stand 6 apart at 57 wide, and the arms need 4 to 8 a side: they touch Sleep and Load. Sheet 3 shows it |
| Watch face, round part and rectangle | **no** | the circle cuts the arms off, and Tor cannot be made smaller beside the clock |
| Lock Screen and one colour | **no** | the circle is 60 wide, as on the watch. The Body widget alone keeps them in one colour (above) |

So the arms never touch Sleep, Load, the clock or the words beside him.

## The two choices

Settings on the iPhone has two choices for the scores, under "Colors". **The builds read each choice from one place and take its values from the tables below. No build fixes one colour in its code.**

- **Load's colour**: Grape, Jade, Spring green, Sunny or Turquoise. A new install has Grape.
- **The card**: Night blue, Soft light, Sunshine or Violet. A new install has Night blue.

The rules:

- **Settings offers all 20 pairs.** No pair is hidden or greyed out. Each choice is a row of swatches under an example of the three cells on the chosen card, and a tap is saved at once.
- **Every pair stays readable.** A cell always has its line: ink on Soft light, Sunshine and Violet, light `#F1ECFF` on Night blue. On Violet a cell near the card gets a thin light edge as well ("The card" table below). Sunny on Sunshine is the one pair where Load's colour is near its card (24 apart in CIE Lab, where 30 is the floor for two colours with two meanings). There the ink line alone holds Load apart from the card, so it is never left off. The same holds for the pale part of Load under its aim, on every light card.
- **Red still reads as over the aim.** Red is at least 30 from each of Load's five colours and from each card, and so are the blue and the lime. Over the aim the bent bar, the added plate and the shut eyes say it too.
- **Load's choice changes** the Load cell inside and under its aim, and the aim on Load's bar. It changes nothing else: not red, not lilac, not Sleep, not Tor.
- **The card's choice changes** the ground of Today's scores card, of the card at the top of the Sleep, ATP and Load pages, and of the large, medium, small and wide iPhone widgets, with their text, their lines and their bars. Sergio, Dec 30, 2026, asked "Should the iPhone widgets take the chosen card background too?": "Follow the card". So the widgets are violet only when he chooses Violet. The four health cells in the lower half of the large widget keep their look.
- **The watch draws the chosen Load colour** and has no card: it keeps Light and Black. The iPhone sends the choice in the pack (`docs/watch-sync.md`, "The two colours in the pack").
- **One colour.** The Lock Screen, a tinted or clear Home Screen and a tinted watch face show neither choice.
- A new choice later is one more row in a table here, and nothing else.

The drawing script stops when a colour, a card or a pair breaks one of these.

How he chose. On Dec 30, 2026, on [eight colours for Load](three-cells/original/0-eight-for-load.png): "I like 2 and 4 best, but don't love how they look on violet ... I want something fun and pretty". Then, on [eight bright ones on four cards](three-cells/original/1-eight-bright.png), he kept five colours and three cards as choices, over picking one: "Load's choices: 2 Jade, 3 Spring green, 5 Grape, 7 Sunny, 8 Turquoise. Start on 5 Grape" and "Card choices: Night blue, Soft light, Sunshine. Start on Night blue". Mint, Lavender, Violet blue and the Pale mint card were dropped.

## The finish and the colours

**The finish is plain.** One flat colour inside the line: no gradient, no gloss, no shade and no rim. Sergio, Dec 30, 2026, 14:09 UTC, a minute after pull request 286 had settled the Candy finish and its colours: "I don't know that i love the candy finish and the colors for the cells. I liked the original lime green for tor atp and color for blue sleep cell. Original orange and red for medium and bad I liked. I don't love the pink load". So Candy and set 3's colours are out, everywhere.

### Every colour, in one place

The build takes every colour of the cells and the cards from these three tables and from nowhere else. `docs/three-cells/source/barbell.py` holds them as named values and prints the tables when it draws.

**The cells.** These do not change with a choice.

| Name | Colour | Number on it | Used for | From |
| --- | --- | --- | --- | --- |
| Sleep blue | `#8FB1FF` | ink, 8.7 to 1 | Sleep from 67, and the lower half from 34 | commit edf6d55, on main in 1d1b707 |
| Lime | `#C6F432` | ink, 14.4 to 1 | Tor on Go, and the lower half on Ease off | the app's lime, commit 50bf050 |
| Sleep blue pale | `#C9D9FF` | ink, 13.0 to 1 | the upper half of a medium Sleep | `docs/design/jan01-half-full-faces`, "P2" |
| Lime pale | `#ECFBB9` | ink, 16.7 to 1 | the upper half of Tor on Ease off | `docs/design/jan01-medium-color` |
| Red | `#FF3B52` | ink, 5.3 to 1 | bad: Sleep at 33 and under, Tor on Rest, Load over its aim | commit bf52521, flat here |
| Lilac | `#B5A1FF` | ink, 8.3 to 1 | Load with no aim | commit edf6d55 |

**Load's colour**, by its choice.

| Choice | Name | Colour: inside the aim, the fill, and the aim on its bar | Pale: not filled yet, under the aim | Number on it | Cards where only the line holds it apart |
| --- | --- | --- | --- | --- | --- |
| `grape` | Grape | `#BC5CFF` | `#E8C8FF` | ink, 5.4 to 1 | none |
| `jade` | Jade | `#00B894` | `#A8E7DB` | ink, 7.3 to 1 | none |
| `spring` | Spring green | `#3EE06A` | `#BDF4CC` | ink, 10.6 to 1 | none |
| `sunny` | Sunny | `#FFD93D` | `#FFF2BD` | ink, 13.4 to 1 | Sunshine |
| `turquoise` | Turquoise | `#22D3EE` | `#B4F0F9` | ink, 10.2 to 1 | none |

**The card**, by its choice.

| Choice | Name | Ground | Text | Card's edge | Line of a cell, of Tor's arms and of a bar | Empty part of a bar | Line at the ends of the aim on Load's bar, and where Sleep's fill ends |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `night` | Night blue | `#141B4D` | `#FFFFFF` | `#4B4180` | `#F1ECFF` | none | none |
| `soft` | Soft light | `#F3EEFF` | `#14102B` | `#14102B` | `#14102B` | `#FFFFFF` | `#14102B`, 1 px |
| `sunshine` | Sunshine | `#FFE680` | `#14102B` | `#14102B` | `#14102B` | `#FFFFFF` | `#14102B`, 1 px |
| `violet` | Violet | `#5B2EFF` | `#FFFFFF` | `#14102B` | `#14102B` | `#FFFFFF` | `#14102B`, 1 px |

**The bars are the same on Today and on the widgets.** Each takes the card's line and its empty part. On Night blue a bar has a light line and no fill of its own: the card shows through. On the other three it is white inside an ink line.

**The line on a white bar.** Load's colours are faint on white: Sunny is 1.4 to 1, Spring green 1.7, Turquoise 1.8. The small widget does not write the aim in words, so the band is its only sign there. So on a white bar the aim has an ink line, 1 px wide, at its two ends, and Sleep's fill has the same line where it ends. On Night blue neither has one: each colour stands on the card itself, at 3 to 1 or more. The script stops when an aim would be lost on a bar.

**Violet** is the card's first colour: the app's violet, `--violet` in `page/style.css` since commit 50bf050, with white text, an ink edge and an ink line round each cell, as Today's scores card has it in the app today. Sergio, Dec 30, 2026, 16:45 UTC: "i also want violet option".

**The light edge on Violet.** A cell whose colour is under 90 from the card, in CIE Lab, keeps its colour and gets a thin light edge outside its ink line:

| Value | |
| --- | --- |
| Colour | `#F1ECFF` |
| Width | 1 px, at every size. It is not scaled with the cell |
| Where | outside the cell's ink line, all the way round the body. Not round the nightcap, the arms or the barbell |
| Which cells | the blue Sleep (88 from the card), Grape (34) and lilac, Load with no aim (73) |
| Which not | lime, red, Jade, Spring green, Sunny and Turquoise: each is 130 or more from the card |
| Other cards | none has it |

The ink line is 2.9 to 1 on Violet, as it is in the app today, so the light edge is what holds a near cell apart: it is 5.5 to 1 on the card. The pale part of Grape under its aim is inside the same edge.

- **Ink** is the look's ink, `#14102B`. The eyes, the number, the barbell and the four lines are ink on every cell colour, on every card.
- **Outline.** The line of a cell and of Tor's arms is the card's line: ink on Soft light, Sunshine and Violet, `#F1ECFF` on Night blue. The nightcap is white, so its own line stays ink on Night blue too. On the watch the line is ink on Light, and on Black there is none.
- **Aim.** The aim on Load's bar is Load's colour, flat. On Soft light, Sunshine and Violet it has a 1 px ink line at its two ends. On Night blue it has none. The mark at the Load so far has a white middle and an ink line.
- **Pale** is 34 parts of the colour and 66 parts of white.
- **Number:** ink on every colour of these tables. The script stops under 4.5 to 1.
- **An old score** is the same on every card and for every choice: Tor's dim body `#1B1638` with the line and the number in `#8C84B8`. It has no fill, no lines and no arms.
- **No score** on Soft light, Sunshine and Violet: a white body with a dashed ink line and two dashes. On Night blue: the dim body `#1B1638` with a dashed line in `#8C84B8` and two dashes in `#C3BCE0`, as on Black.
- **On a widget** the dotted line and the faint cell insides are drawn in the card's faint colour: light on Night blue, violet on Soft light, ink on Sunshine, white on Violet, each see-through. `CARDS` in `barbell.py` has the values.

### Where each colour comes from

Sergio asked for the originals. Each was taken from the code and the docs as they were before pull request 286.

| Colour | Where it was first | Notes |
| --- | --- | --- |
| Lime `#C6F432` | commit 50bf050 (pull request 9): the app's lime, `--lime` in `page/style.css` | Tor has it in the app today. Candy had turned it into `#D2FA3C` running to `#B2EC1C` |
| Sleep blue `#8FB1FF` | commit edf6d55, round two. On main since 1d1b707 (pull request 281) | the only blue that was ever on main, and the one he took in round three. Two more flat blues were on one sheet of pull request 290 only, commit d7c1a64: `#7FA6FF` and `#57A2FF`. Neither was picked |
| Red `#FF3B52` | commit bf52521 (pull request 290), there with Candy | before pull request 286, medium and bad were the app's sun `#FFC736` and coral `#FF6B5E` (commit 50bf050). Shown both pairs on Dec 30, 2026, he chose: "Orange and red, flat". Orange `#FF8A1F` was medium until Jan 1, 2027, when half full took its place |
| Lilac `#B5A1FF` | commit edf6d55 | as it was |

### Violet is a choice, not the start

Today's scores card and the widgets were violet `#5B2EFF`. The blue Sleep is not lost on it: it stands out at 3.0 to 1 and has its ink line. But Grape is near it, and Jade and Spring green fight with it. Sergio on round one: "I like 2 and 4 best, but don't love how they look on violet". So a new install has Night blue. He asked for violet back as a fourth card the same day, and the light edge above keeps the blue Sleep and Grape clear on it. Only the last row of the sheet of all the pairs shows Violet: the other sheets were not drawn again.

### Where colour cannot show

iOS and watchOS draw a tinted or clear Home Screen widget, the Lock Screen and a tinted watch face in one colour:

- The body is that one colour at 36%, flat. What is not filled of Load under its aim, and the upper half of a medium Sleep or Tor, is at 16%.
- The eyes, the number, the lines, the bar and the plates are white, as drawn in the one-colour rows of the sheets.
- Colour cannot say the range there, so the face, the half fill, the melted body, the sparks, the plates and the bent bar say it.
- Neither choice shows there.

### New to the look

[Every colour, each with its number on it](three-cells/settled/5-the-colours.png).

Lime and the Violet card are the look's own. Sleep blue, the two pales, red, lilac, Load's five colours and the other three cards are new to the look. The look's sun `#FFC736`, coral `#FF6B5E` and pink `#FF9BDD` are not used for the cells. The look's aqua `#3DDBCB` is not one of Load's colours.

`docs/look.md` has them in its main colour table, with their tokens and text pairs, since build task 6. A browser test holds that table to the page's tokens, and a test in `test/today.test.mjs` holds the tokens to `barbell.py`.

## Left as it is

- The shape of a good and a medium Tor, a good Sleep and a bad one, Tor's sparks, the scores, the aim rule and what VoiceOver says.
- The small Sleep and Load icons beside a reading's name.
- The watch keeps Tor without arms, and its Light and Black.

## Build tasks

Each is one pull request. All of it is picked, so they can start once this file is on main.

Tasks 1 to 8 are told as they were done, with orange for medium and Tor's arms hanging on Rest. **Task 9 replaced both.**

1. **Rules first.** Done with this file: `docs/today-health.md`, `docs/look.md`, `docs/body.md` and `docs/widgets.md` name the three cells, their colours, the two choices, Tor's arms and Sleep's cut-offs.
2. **Shapes in FuelCore.** The plain finish. Every colour of the three tables in one file, with Load's five colours and the four cards as named values, so that a choice or a new pick changes only those values. Sleep in `Face/Mito.swift`, Load in `Face/LoadFace.swift`: the outline, the eyes and the colour for each range, the cap, the barbell with its four plate states, the fill, the four lines, and the size under which the sweat drop goes. All of it inside the box of 56, the cap's line too. Tor orange on Ease off and red on Rest, and his three arm poses. Sleep's cut-offs go in `scores.json`. Tests for every state, with Load without an aim and an aim that starts at 0 among them, and one that every one of the 20 pairs has a line on its card, with the light edge on Violet.
   **Done.** `Face/CellLook.swift` has every colour, the two choices and what a cell is painted in on each ground. `SleepCell` is in `Face/Mito.swift`, `LoadCell` in `Face/LoadFace.swift`, and Tor's poses and places in `Face/Tor.swift`. The old `Mito` and `LoadDrawing` stay beside them until tasks 4 and 5 swap the views, so no screen changed. [Sleep](three-cells/built/1-sleep.png), [Load](three-cells/built/2-load.png) and [Tor's arms](three-cells/built/0-tor-arms.png) are drawn from that code, each beside the sheet's drawing. Three things differ from the sheets. The bean is 0.08 narrower, as the sheet's left the box of 56 by 0.04 a side. No score on Night blue is the dim body, as "The finish and the colours" says, where the sheets drew it white. And in one colour the cells are dimmer than on the sheets: the body is at 36% and an old score or none at 22%, as "Where colour cannot show" says, where the sheets laid two see-through layers over each other and came to about 46% and 39%.
3. **The two choices in Settings.** A task of its own, not part of this file's drawings: Load's colour and the card, each saved in the data and its backups, sent to the widgets and, for Load's colour, to the watch in the pack. It starts on Grape and Night blue, and offers all 20 pairs.
   **Done.** Settings on the iPhone has a part "Colors": [the three cells on the chosen card, as an example, over a row of swatches for each choice](three-cells/built/5-settings-colours.png). A tap is saved at once, and VoiceOver reads each swatch by its name. The choices are `settings.loadColour` and `settings.cardColour` in the data, go to the watch and the widgets as `colours` in the pack (`docs/watch-sync.md`, "The two colours in the pack"), and `WidgetFace` reads them from the widgets' copy. Today reads them in `cellPick`. [All 20 pairs on Today](three-cells/built/6-twenty-pairs.png), with Load inside its aim, and [with Load under it](three-cells/built/7-twenty-pairs-under-the-aim.png), where the pale part shows. `test/browser/colours.spec.mjs` draws the three pictures, and holds every pair from 320 to 430 wide and at the largest text. The page has one look, the light one, so its two dark grounds are the Night blue and Violet cards.
   The other places follow the same two choices. [The medium Body widget in all 20 pairs](widgets/built/twenty-pairs.png), with Load inside its aim, and [with Load under it](widgets/built/twenty-pairs-under-the-aim.png): `bash docs/widgets/source/render.sh` draws both from the widgets' own views. [The watch with each of Load's five colours](three-cells/built/8-watch-load-colours.png): the Body screen in Black and Light and the round Load part, under, in and over the aim, and a pack of an older iPhone app, which gives Grape. A new choice shows on the widgets at once, as a tap is a save and each save writes their copy. The watch has it with the next pack. The Lock Screen and a tinted face show neither choice.
4. **Watch.** The Body screen, and the round Load face part in Black, Light and one colour (`apple/Watch/Body/BodyPage.swift`, `apple/Widget/LoadPart.swift`, `MitoPart.swift`). Load in its chosen colour. Tor with no arms on the watch. Type-check for the 32-bit watch.
   **Done.** The Body screen draws `SleepCellPart`, Tor and `LoadCellPart`, each 57 wide on the Ultra with a line of 1.7 in Light. The round Load part draws the same Load cell in Black, Light and one colour. Tor is orange on Ease off and red on Rest on the Body screen and on his face parts, and has no arms on the watch. The watch reads Load's colour from `BodyFace.loadColour`, which `coloured(by:)` takes from the pack: Grape with no pack, no choice in it or a word it does not know. `LoadPart.swift`, `MitoPart.swift` and the old `Mito` and `LoadDrawing` are gone. [The Body screen](three-cells/built/3-watch.png) and [the round Load part](three-cells/built/4-watch-load-part.png) are pictures from a watch simulator, at real size, beside the sheet's drawings. Where they differ from the sheets: wherever the round Load part has a line, it is drawn 1.7 smaller on each side, or the circle would cut the line. That is on a light face, and for an old score and none on a black one. In one colour the bodies are at 36%, dimmer than on the sheets, as in task 2. An old score or none keeps Tor's own line on Black, 1.4 wide and inside his outline, where Sleep and Load have 1.7 on theirs. The band word in the face's rectangle stays sun on Ease off and coral on Rest, as `docs/body.md` says, beside a Tor who is now orange or red. The sheet drew a watch 187 wide, and the Ultra is 211 wide. Not yet seen on a watch itself.
5. **iPhone widgets.** The chosen card as the ground of the large, medium and small widgets, in place of violet. The large widget and the Lock Screen circle for Load (`apple/PhoneWidget/Views.swift`). The bar under Sleep takes the cell's colour in place of pink, on the large and medium widgets; the small widget has no Sleep bar. Load's aim on its bar takes Load's colour on all three (`ScoreBar` and `ReadingBar` in `apple/PhoneWidget/Parts.swift`). Tor has his arms on all three, in the pose of his colour. `bash docs/widgets/source/render.sh` then draws them again.
   **Done**, with the medium Body widget in layout A of `docs/widget-cells.md`. `apple/Widget/CellParts.swift` draws Sleep and Load from FuelCore, and `TorPart.swift` Tor on a card with his three poses. Every widget reads the card and Load's colour from `WidgetFace`, which has Night blue and Grape until task 3 saves the choices. [Each widget under its drawing](widgets/built/beside-the-sheets.png), on the five days. Where they differ from the sheets: the Lock Screen's Load cell is 60 wide in its circle of 76, as `docs/widgets.md` says, where the sheet drew it about 70. In one colour the bodies are at 36%, dimmer than on the sheets, as in task 2. The small widget and "Body and food" keep a faint blob behind Tor, which the sheet left out. On the large widget the faint mitochondrion is under ATP, where the sheet drew it under Load: the aim is written there, and faint shapes never sit under text. With no score it writes "Open mTOR" at its foot, as before. On the smallest iPhone the small widget has no faint mitochondrion: Tor's arms took its place. The sheet of layout A drew its morning with a Load of 1.8, not 4.2.
6. **The page.** The table's colours as tokens in one place. The scores card on the chosen card. Sleep and Load on Today in `page/today.js`, Tor with his arms, the bar under Sleep in the cell's colour, and Load's aim on its bar in Load's colour. A test in `test/today.test.mjs` holds the page to `three-cells/source/barbell.py`.
   **Done**, but for the choice itself. `page/style.css` has every colour of the three tables as a token. `page/today.js` draws the three cells (`sleepShapes`, `loadShapes` and Tor's arms in `torArms`), and reads the card and Load's colour from one place, `cellPick`, which has Night blue and Grape until task 3 saves the choices. [Today beside the sheets](three-cells/built/3-today.png), on a good day, a morning with Load 4.2, a hard day, with no aim and with no score. [The four cards at 320 wide with the largest text](three-cells/built/4-today-cards.png). Where it differs from the sheets. With no score on Night blue the cells are the dim body, as "The finish and the colours" says, where the sheets drew them white. With no aim Tor still has his arms, as his pose follows his colour, where that one tile of the sheet drew him without. The card is 358 wide on a phone of 390, where the sheet drew it 390, so the cells stand closer: Tor's fists stay 2 px or more from Sleep and Load down to 320 wide, and a browser test holds that. The arrow beside a name is the app's own. A hard day keeps its button when a workout is planned. Left as they were then, and done in task 8: the two pages that open from Sleep and from Load, and Tor on ATP opened and in the charts.
7. **Pictures of the built screens**, drawn from the app's own code, beside these sheets. Then one look on the watch itself.
8. **The pages Today opens.** The Sleep, ATP and Load pages start on the chosen card with the cell of Today, and Tor in the charts is lime, orange or red.
   **Done.** "The pages behind the cells" above has the rules and the pictures. `sleepHero` and `loadHero` in `page/readings.js` and the top of `vReady` in `page/today.js` draw `sleepShapes`, `loadShapes` and `scoreTor`, the ones Today draws. The old `beanShapes` and `heartShapes` are gone from the page. `test/browser/cell-pages.spec.mjs` holds each page's drawing to Today's on the four cards, from 320 to 430 wide and at the largest text, and draws the pictures with `PICTURES=<folder>`.

9. **Half full, the new faces and the melted Tor** (`docs/design/jan01-half-full-faces`, Jan 1, 2027).
   **Done.** "A medium cell" and "A bad Tor" above have the rules. `Face/CellLook.swift` has the two pales, `Face/Tor.swift` the melted body and the two new eyes, `apple/Widget` draws them, and `page/today.js` draws the same, held to `barbell.py` by the same test.

## Earlier rounds

**Round one**, three families. Sergio asked on Dec 29, 2026: "changing the heart icon into something cell related. Could it be like a cell working out? and sleep a cell sleeping? That way we have 3 cells doing the things?" He took Sleep from B and Load from C. [All three families](three-cells/0-all-families.png). Their sheets are in `three-cells/`, numbered 1 to 4.

**Round two**, one matching set in three colour versions. Sergio: "I like sleep cell for B, load for C. I think they should all look alike more so the size is more symmetric. I like the night cap. I'm not sure how much I like them being pink. Maybe the should change color related to the number?" He picked a, colour follows the number. [The three versions](three-cells/set/0-set-in-three-colours.png).

**Round three**, four colour sets and three barbells. Sergio: "i like a, but can we get a load tor with barbell? I don't like this tor for load, and you didn't show me other colors for sleep. Show me only a variations. I liked the blue tor too btw". [The four sets](three-cells/barbell/0-the-sets.png) and [the three barbells](three-cells/barbell/1-load-with-a-barbell.png). He took blue for Sleep from set 2 and barbell C, and asked for an aqua Load with the fill and the aim lines back. In that round Load was sun under its aim and lime inside, with no fill and no lines.

**Round four**, the finish and the colours, in pull request 290. First a blue `#8FB1FF` and an aqua `#3DDBCB`, flat. Then four finishes: "I like candy. I'm not sure I love the colors shown." Then ten trios over the colour wheel, each in Today's card: "I like #3 and the arms on tor". Pull request 286 settled set 3 with the Candy finish on Dec 30, 2026.

**Round five**, back to the first colours. A minute after pull request 286 merged, Sergio took Candy and the pink Load back (his words are in "The finish and the colours"). [Eight colours for Load](three-cells/original/0-eight-for-load.png) beside the blue Sleep and the lime Tor, flat: "I like 2 and 4 best, but don't love how they look on violet. Most of the black, brown, cocoa, etc are terrible colors for these. I want something fun and pretty". Then [eight bright ones, each on four cards](three-cells/original/1-eight-bright.png): he kept five colours and three cards as choices, and added Violet as a fourth card. The sheets Candy was drawn on are in the history of `three-cells/settled`, at commit c8764f9.

## Drawing the sheets again

From the repo root, with Playwright 1.66.1 where Node finds it:

```
python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/settled
```

`barbell.py` draws the settled set, with every colour as a named value. It takes the bean, the eyes and the number from `set.py` beside it (round two), which takes the pages, the watch and the widgets from `gen.py` (round one). Tor comes from `docs/tor-everywhere/source`. Round three's two sheets were drawn by `barbell.py` as it was in commit 1d1b707. `original.py` draws round five's two sheets into `three-cells/original`, the same way.

The first three pictures in `three-cells/built` are drawn from the app's own code, on a Mac with Swift: `bash docs/three-cells/source/built.sh`. The two of the watch are simulator pictures, made by hand for build task 4. The watch with Load's five colours is drawn on a Mac too, with no simulator: `bash docs/three-cells/source/watch.sh` compiles the watch's own Body screen and draws it at the size of the Ultra. `built.swift` draws each state from FuelCore, and `built.py` sets it beside the sheet's drawing.
