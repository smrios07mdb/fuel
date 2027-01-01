# The look: Riptide

mTOR has one look, Riptide. Light only. No other themes and no setting to choose one. Every change to a screen follows this file.

`test/browser/look.spec.mjs` reads the colour table, the text pairs and the colours in the tokens below, so keep their shape when you edit them.

## Reading rules

From `docs/today-health.md`. They apply to every screen, old and new.

1. Everything you read is 16 px or more. 14 only for units and chips. 12 only for tab names. On the watch: 14 or more, and reading text 16.
2. Normal case. No small capitals, no DM Mono. Row names are bold.
3. A light solid line (`#E4DAFF`, the violet tint) sits between rows. A dashed ink line means "not done yet" or a target, nothing else.
4. Every number has its unit beside it.
5. Contrast is 4.5 to 1 or more. Anything you tap is 44 points or more.
6. One lime button on a screen. The plus is the exception.
7. One question per screen, with the answer first and few words.
8. Colour never carries a meaning alone: a word or an arrow says it too.

Every screen follows them. The biology look comes from `docs/look-culture.md`, `docs/look-culture-screens.md` and `docs/today-health.md`; where those and this file disagree, this file is what the app does.

## Colours

| Name | Hex | What it is for |
| --- | --- | --- |
| page | #FBF7FF | the screen and the sheet behind cards |
| card | #FFFFFF | cards, fields, tabs, plain buttons |
| white | #FFFFFF | text on violet and on ink |
| ink | #14102B | text, borders, shadows |
| ink on colour | #2B2547 | second lines on a colour or a tint |
| muted | #4A4563 | second lines on page, card or a tint |
| violet | #5B2EFF | the hero block, the wordmark's nucleus and the app icon's ground |
| violet deep | #4520D6 | not used since Dec 30, 2026. It was what is not lit of Sleep's mitochondrion and Load's heart, which the three cells replaced |
| lime | #C6F432 | go or done; the cell of the wordmark; a molecule's protein |
| sun | #FFC736 | look again; the lab sticker; a molecule's fat |
| coral | #FF6B5E | over or failed |
| aqua | #3DDBCB | eaten: food counted against a target; a molecule's carbs |
| pink | #FF9BDD | body: weight, Apple Health, burn |
| lilac | #B5A1FF | the ground of a strength workout's drawing |
| violet tint | #E4DAFF | the track of a meter inside the hero block |
| coral tint | #FFE3DF | the ground of an over or failed notice |
| aqua tint | #D8F8F4 | the ground of an eaten figure |
| sun tint | #FFF3CF | the ground of a look-again notice |
| pink tint | #FFE4F5 | the ground of a body figure |
| locked | #F1ECFF | cannot be used now: a disabled button, a day ahead |
| graph dot | #E1D6F8 | the dots of the graph paper ground, nothing else |
| sleep blue | #8FB1FF | the Sleep cell on a good night, the lower half of it on a medium one, and the bar under both; the bars on the Sleep page at every score |
| sleep blue pale | #C9D9FF | the upper half of the Sleep cell on a medium night |
| lime pale | #ECFBB9 | the upper half of Tor on Ease off |
| red | #FF3B52 | bad on a cell of the scores card: Sleep on a bad night, Tor on Rest, Load over its aim, also in its charts |
| load grape | #BC5CFF | Load's colour, when chosen: the cell inside its aim, its fill under it, the aim on its bar, Load's charts. A new install has it |
| load jade | #00B894 | Load's colour, when chosen |
| load spring green | #3EE06A | Load's colour, when chosen |
| load sunny | #FFD93D | Load's colour, when chosen |
| load turquoise | #22D3EE | Load's colour, when chosen |
| load grape pale | #E8C8FF | the Load cell under its aim, where it is not filled yet: 34 parts of the colour and 66 of white |
| load jade pale | #A8E7DB | the same, for Jade |
| load spring green pale | #BDF4CC | the same, for Spring green |
| load sunny pale | #FFF2BD | the same, for Sunny |
| load turquoise pale | #B4F0F9 | the same, for Turquoise |
| card night blue | #141B4D | the ground of Today's scores card, when chosen, with white text. A new install has it |
| card night edge | #4B4180 | the edge of the scores card on Night blue |
| card soft light | #F3EEFF | the ground of the scores card, when chosen, with ink text |
| card sunshine | #FFE680 | the ground of the scores card, when chosen, with ink text |
| light line | #F1ECFF | the line of a cell, of Tor's arms and of a bar on Night blue; the thin edge of a cell near violet on the Violet card |
| cell dim | #1B1638 | a cell with no score on Night blue |
| cell dim line | #8C84B8 | the dashed line of that cell |
| cell dim ink | #C3BCE0 | the eyes and the two dashes of that cell |

One colour, one meaning. The colours from sleep blue down are for the Sleep, ATP and Load cells, Today's scores card, the iPhone widgets and the charts of Sleep, ATP and Load only (`docs/three-cells.md`, picked Dec 30, 2026): "The cells and the scores card" below. A tint means what its colour means. Never use a colour for decoration. A molecule colours protein, carbs and fat, but its places tell them apart (protein top left, carbs right, fat below), and the grams are in text beside it. There is no lime tint: go and done are always full lime.

## The cells and the scores card

The Sleep, ATP and Load cells, Today's scores card and the iPhone widgets have their own colours, the rows from sleep blue down in the table above (picked Dec 30, 2026). `docs/three-cells.md`, "Every colour, in one place", is the one list: when the two differ, that file wins. A test holds the tokens to the script that drew its sheets.

- The cells are plain: one flat colour inside the line, with no gradient. The number, the eyes and the barbell are ink on every cell colour.
- Tor on Go is the look's lime. Load with no aim is the look's lilac. The cells do not use sun, coral, aqua or the look's pink.
- The card is one of four: Night blue, Soft light, Sunshine, or the look's own violet with white text. On Violet a cell near violet gets a thin light edge, 1 px wide: `docs/three-cells.md` has which.
- The card at the top of the Sleep, ATP and Load pages takes the chosen card and the same cell, and Tor in the charts is lime, half full or melted, as are the dots of a month and their key (`docs/three-cells.md`, "The pages behind the cells"). The charts of Load take Load's colour, and those of Sleep take sleep blue (`docs/three-cells.md`, "The charts of Sleep and Load"). Heart rate zones are mixed from Load's colour ("Chart" below). Nothing else uses these colours.

## Text pairs

Text is ink. White only on violet, violet deep, ink and the dark grounds of the scores card. These are the only pairs; each is at least 4.5 to 1.

| Text | May sit on |
| --- | --- |
| ink | page, card, lime, sun, coral, aqua, pink, lilac, violet tint, coral tint, aqua tint, sun tint, pink tint, locked, graph dot, sleep blue, sleep blue pale, lime pale, red, load grape, load jade, load spring green, load sunny, load turquoise, load grape pale, load jade pale, load spring green pale, load sunny pale, load turquoise pale, card soft light, card sunshine, light line, cell dim line, cell dim ink |
| ink on colour | lime, sun, coral, aqua, pink, lilac, violet tint, coral tint, aqua tint, sun tint, pink tint, locked |
| muted | page, card, violet tint, coral tint, aqua tint, sun tint, pink tint, locked, graph dot |
| white | violet, violet deep, ink, card night blue, card night edge, cell dim |

Muted fails on coral, at about 3.2 to 1. Lime, sun, aqua and pink would pass, but they use ink on colour by choice, so second lines look the same on every colour. Coral, sun, lime, aqua and pink are fills, never text colours.

## Type

| Face | Weights | For |
| --- | --- | --- |
| Bricolage Grotesque | 800, letter spacing -0.02em | titles and big numbers |
| DM Sans | 400, 500, 700 | everything else: text, buttons, fields, labels, chips and chart axes |

Normal case everywhere: no small capitals. The `fonts` folder also holds DM Mono, for the watch app and the widgets; the page does not load it.

Six sizes, in px: 12, 14, 16, 20, 28, 40.

| Size | Used for |
| --- | --- |
| 12 | tab names, nothing else |
| 14 | units, chips, chart axes |
| 16 | running text, second lines, notes, labels, row names, fields, buttons |
| 20 | card titles, the first line of a screen, the number at the end of a row |
| 28 | sheet titles, the title of a page you open |
| 40 | a tab's title, the hero number |

A tab's title is 40: Today, Foods, Train and Progress. A page you open has the round Back at the left and its title at 28 beside it. Settings and its pages are pages you open. The round Back is the 44 button with a chevron, named "Back to" and the page it returns to.

Fields stay at 16 so the phone does not zoom. Numbers that line up use tabular figures.

### The iPhone's text size

On an iPhone the six sizes follow the phone's own text size, up to 1.2 times and never smaller than above (`page/app.js`, "text size"; the factor is `--grow`). At the phone's usual setting nothing differs. Larger text also changes this:

- A Health card's name breaks between words only. A word too long to sit beside the icon goes under it.
- A choice, a long value or a full button may take a second line.
- The rest timer's four buttons stay at 16. So do the numbers inside the drawings and the wordmark.
- Under 390 wide, the words under the two bars on Today take a second line.
- Under 360 wide (320): a number or button goes under its name, the rest timer's buttons make two rows, small grids take fewer columns, the units of a weight and of reps go under their fields, and chart words and the days of the week keep their size.

A line height given in px is multiplied by `--grow`. A chart places its words by `chartGrow()`. `test/browser/text-size.spec.mjs` walks every screen at 1.2, at 390, 375 and 320 wide.

## Shape

- Borders: 2px solid ink.
- Between rows: a 2px solid violet tint line. A dashed ink line marks what is unknown or not yet, and nothing else: an empty slot, a repeat on offer, a target, a set not done.
- Corners: cards 20, fields 14. Buttons and chips are pills.
- Shadows are hard, with no blur: cards 5px 5px 0 ink, buttons 3px 3px 0 ink. Chips and fields have none.
- Press: a control with the button shadow moves 3px right and 3px down and drops the shadow. Nothing else moves.
- Tap size: at least 44 by 44.
- Page edge: 16 on the phone. 16 between cards.
- Nothing else animates. Sheets, the save bar, messages and the pinned summary appear at once. One exception: Tor does the exercise in the tile on the open Train card and in focus mode (`docs/design/dec30-tor-on-train`). He plays three reps of 3 seconds when the card opens and after each set, and three more at a tap, then holds the start. Nothing waits for him, and he stops when the card closes or the app goes to the background. With Reduce Motion he does not move: the start and the end stand side by side.

## Tokens

```css
:root{
  color-scheme:light;
  --page:#FBF7FF;--card:#FFFFFF;--white:#FFFFFF;--ink:#14102B;--ink-on:#2B2547;--muted:#4A4563;
  --violet:#5B2EFF;--coral:#FF6B5E;--lime:#C6F432;--aqua:#3DDBCB;--sun:#FFC736;--pink:#FF9BDD;--lilac:#B5A1FF;
  --violet-tint:#E4DAFF;--violet-deep:#4520D6;--coral-tint:#FFE3DF;--aqua-tint:#D8F8F4;--sun-tint:#FFF3CF;--pink-tint:#FFE4F5;--locked:#F1ECFF;--graph-dot:#E1D6F8;
  --sleep-blue:#8FB1FF;--sleep-blue-pale:#C9D9FF;--lime-pale:#ECFBB9;--red:#FF3B52;
  --load-grape:#BC5CFF;--load-jade:#00B894;--load-spring-green:#3EE06A;--load-sunny:#FFD93D;--load-turquoise:#22D3EE;
  --load-grape-pale:#E8C8FF;--load-jade-pale:#A8E7DB;--load-spring-green-pale:#BDF4CC;--load-sunny-pale:#FFF2BD;--load-turquoise-pale:#B4F0F9;
  --card-night-blue:#141B4D;--card-night-edge:#4B4180;--card-soft-light:#F3EEFF;--card-sunshine:#FFE680;--light-line:#F1ECFF;
  --cell-dim:#1B1638;--cell-dim-line:#8C84B8;--cell-dim-ink:#C3BCE0;
  --line:2px solid var(--ink);--dash:2px dashed var(--ink);
  --r-card:20px;--r-field:14px;--r-pill:999px;
  --shadow-card:5px 5px 0 var(--ink);--shadow-btn:3px 3px 0 var(--ink);
  --tap:44px;--edge:16px;
  --display:"Bricolage Grotesque",system-ui,sans-serif;
  --sans:"DM Sans",system-ui,sans-serif;
}
.btn:not(:disabled){box-shadow:var(--shadow-btn)}
.btn:active:not(:disabled){transform:translate(3px,3px);box-shadow:none}
```

Give `btn` to every control that has the button shadow: the pill buttons, the round ones (add, close, set check) and the plus in the tab bar. The day arrows are smaller and have their own shadow ("Day arrows"). List rows, tabs, segment choices and the week summary are buttons too, but they have no shadow and do not move.

The browser chrome is light too: `theme-color` and both manifest colours are the page colour, and the status bar style is `default` so its text is dark.

## Parts

### Day arrows

On Today and Foods the arrows hold the date between them, under the title: one to the day before at its left, one to the day after at its right. Today has only the left one, as there is no day after. They are round, 36 across with a 2px shadow, and the area that takes a tap is 44. The date is ink, bold. At the top right stays only the gear: an arrow there reads as Back.

### Hero block

One per screen at most: what the screen is about. That is one number, except on Today, where it is the cell: an uneven violet wall with a dotted white membrane just inside it, holding Sleep as a cell asleep, Tor with the ATP score, Load as a cell with a barbell (picked Dec 29 and 30, 2026, `docs/three-cells.md`), their names above them, a bar under Sleep and Load, and at most one button (`docs/today-health.md`, "The circles"). The numbers in the three drawings grow with them, so they are not among the six sizes. Today's aim for Load is lime on the day's chart of the Load page, and what is over an aim is red. With the three cells the card is the one chosen in Settings: Night blue `#141B4D` with white text, Soft light `#F3EEFF` or Sunshine `#FFE680` with ink text, or Violet with white text. A new install has Night blue. Sleep is blue on a good night, half full of blue on a medium one and red on a bad one, and the bar under it takes that colour. Load has the colour chosen in Settings inside its aim, red over it, a pale tint filling with the colour under it and lilac with no aim, and its aim on the bar has Load's colour. Tor is lime, half full of lime, or a melted red puddle, with his arms. The cells are plain: one flat colour inside the line, with no gradient (`docs/three-cells.md`). The Sleep, ATP and Load pages start with the same card, holding that page's cell at 112 wide beside its words. Any other hero: violet, ink border, corners 20, card shadow. Text sitting directly on violet is white. A meter inside it has a violet tint track, an ink border and a fill in the colour of what it counts: aqua for food eaten, lime for work done. Over target, the block stays violet and gains a coral chip that says "over", in ink text.

### Buttons and chips

- The next step: lime, ink text. One per screen. The plus in the tab bar is the one exception: it is lime on every screen, beside that screen's next step. A done set check is lime to show its state and does not count either.
- Any other: card colour, ink text.
- Delete or erase: card colour, ink text. After the first of its two taps it turns sun and asks.
- Disabled: locked fill, dashed border, muted text, no shadow.
- A segmented choice: a pill with an ink border, the chosen part ink with white text.
- Chips: DM Sans 14 bold, ink text, ink border, filled with the colour that matches their meaning, or card colour when they have none.
- A switch: a 60 by 32 pill with a white knob. Off: violet tint, knob left. On: lime, knob right.

### Meal row

A saved meal, a food or a logged entry. At least 56 high, a violet tint line above every row but the first.

- First: the meal molecule, 44 by 44.
- Left: name in DM Sans 700 16. Under it, DM Sans 16 muted: grams or item count, then P, C and F.
- Right: kcal in Bricolage 20, "kcal" under it in 14.
- A meal logged as a group shows a chevron and opens to its ingredients, indented 16.
- A repeat on offer, not yet logged: dashed pill around "Add", text muted.
- An estimated or generic food: a sun chip, "estimate" or "generic".

The rows of Foods on Today keep their own shape (`docs/today-health.md`).

### Meal molecule

Three joined circles: protein top left (lime), carbs right (aqua), fat below (sun). A bigger circle means more grams. No letters inside. Every food and meal row has one. The whole-meal total has a large one.

The sheets that build a meal or a recipe list each item as a molecule, its name and kcal, a grams field and a remove button, on one card with "Add ingredient" at the foot. A meal's total is an uneven aqua tint box: "The whole meal", the kcal in 28, then P, C and F.

### Set row

Train and focus mode show the same sets (`docs/today-health.md`). Focus mode differs in the set to do now: "Weight (lb)" or "Weight (kg)" and "Reps" stand once above its two fields, which have no units beside them. The target in an empty field of a working set is muted there. An empty field shows only a number that "Done" saves. A rep range or words from the plan stand under the set's name as "Planned: 7-11 reps". Focus mode also shows the target, above the sets. It stands beside Tor where only "Last time" would be there, else under him. Where the target says "No history yet.", "Last time: none yet" is left out.

### Workout done

A finished workout looks the same on Train and in focus mode: a lime cell. The cell has a 10px ink wall with white beads on it, uneven corners and a shadow 6 right and 7 down. In it: the day's name and "done", the sets and minutes, and the drawing for Weights (below), as on the watch's Done page. On Train it sits on a card, above the buttons for what is next. In focus mode "5 of 5 sets done." and the muscle fibres are above it.

### Health drawings

Each health number on Today has its own drawing: one part of the body, or Tor (`docs/design/jan01-health-icons`, picked by Sergio on Jan 1, 2027).

| Number | Drawing |
| --- | --- |
| Heart rate variability | a nerve cell, as a star |
| Resting heart rate | the heart, with its two great vessels |
| Breathing rate | the lungs |
| Sleep on time | Tor asleep, with a round clock behind him |
| Steps | Tor, walking |
| Burn from your watch | a mitochondrion at work, cut open |
| Hours of sleep | Tor asleep on a pillow, with a Z |
| Weight | Tor on the scale |
| Wrist temperature | Tor, warm, under two heat lines |
| VO2 max | a red blood cell with oxygen |

- It sits before the name on Today in a 36 square, pale pink with an ink border, the drawing 28 and its line 2.5 in a box of 32. At any text size above the usual one the square is 30 and the drawing 23. It does not grow with the text. Under 360 wide the number goes under its name.
- The Edit list has it in a 24 square with a line of 2.9, paler in a hidden row. The top of a number's page has the same drawing in its 44 square.
- The ground is the same for all, so it says nothing about the number. No sun, orange or red, and no lime but Tor's.
- Tor is his own lime in every one, also asleep. He never holds a number and never takes the score's colour.
- VoiceOver skips it. The watch has none.
- The late and early bedtime rows on the Sleep page keep the clock, and so does the bedtime row of "What moved it".

`BODY_ICONS` in `page/today.js` holds each drawing once, and `NUMS` says which a number has.

### Body age

The page and the row of Body age (`docs/design/jan01-body-age`, twist 1 of round 3 with pink, picked by Sergio on Jan 1, 2027).

- On this page lime means "takes years" and pink means "adds years". A chip always says "takes" or "adds". The chip beside the age has an arrow and "younger" or "older". Within half a year it is white.
- The large twist stands upright, white and pale violet, with six rungs. The lime ones, from the top, are the share of the years that is taken. A pink rung is in two halves, so colour is never the only sign. With no age the twist is dashed. VoiceOver skips it.
- The row on Today and "Level from your band" have the slim twist, a white strand and a lilac one, with no lime.
- Its other rows use the health drawings, and five of their own: a sarcomere for lifting, small blood vessels for easy cardio, lactate for hard cardio, a muscle cut across for lean mass and the slim twist.
- Sun is not used on this page. No bar on any edge.

### Workout drawings

Every kind of workout has its own drawing: Tor doing it, with a prop from biology (`docs/design/dec30-workout-icons`, set B, picked by Sergio on Dec 30, 2026). A rope of DNA for Jump rope, plates that are mitochondria for Weights, a flagellum for Swim, a virus to punch for Boxing. A kind with no drawing of its own has Tor flexing over a pulse.

- It sits in the 44 by 44 square at the start of a workout's row in My day, at the top of the workout's page, and in the Workout done cell.
- Tor is the look's lime, flat, with ink arms and legs and round fists and feet. His face is two eyes and a smile.
- Every drawing has its own shape, so no kind is told apart by colour alone. No letters, no Apple symbols, no emoji.
- The square's ground sorts the kinds into four families, and says nothing else: sun for fast cardio, lilac for strength, aqua for water and outdoors, pink for sport, yoga and the rest. Here sun does not say "look again", aqua does not say "eaten" and pink does not say "body".
- A workout planned and not done yet has a white square.
- On the watch the drawing is bolder and has fewer parts, and is the same drawing.

`KIND_ICONS` in `page/today.js` is the one place that says which drawing a kind has.

### Petri dish

A double ring round one number. On Log weight it holds the weight typed, on pink tint with pink dots, and "Last 182.8 lb on Thursday" sits under it. With no number it is dashed, white, with a "?".

### Empty screen

No training program: a card with Tor dozing in a dashed petri dish, what is missing, and the one lime button. An empty full chart has the dozing Tor over its words.

Tor with crossed eyes and a plaster is only on "mTOR did not open", under the wordmark. It says something is wrong.

### Graph paper

A very faint dot grid on the page ground, dots 18 apart. It is under every screen, and under the sheets except the plus sheet and the sheets of Today and Train. Sergio chose dots on every screen on Dec 25, 2026. The dots show only in the gaps: words and numbers sit on a card, or have the page colour behind them, never a dot.

### Chart

On a card, over a faint violet tint grid, with a 2px ink baseline and axis labels in 14 muted. A target is a dashed ink line. A lab sticker names the card ("Fig. 1"): sun, 2px ink border, 4px corners, tilted 3 degrees, at the top left.

- Trend: a 2px ink line. Daily body readings: pink dots with an ink edge. Load and Sleep are scores, and their charts take the colour of the score in place of pink (`docs/three-cells.md`, "The charts of Sleep and Load").
- Bars have an ink border and rounded corners. Eaten so far is aqua, a complete day lime, a past day still open sun, the part over target coral. A day ahead is empty, parted from the next by a dashed line.
- Heart rate zones: five tones from nearly white to the full Load color he chose, mixed from that color and its pale one, with ink numbers and a thin ink line between bands.
- Meters for protein, carbs and fat: card track, ink border, aqua fill, coral when over.
- The value under a finger shows in a small card: ink border, corners 14, no shadow.
- The ranges of the weight chart are a pill each. The chosen one is ink with white text.

Colour is never the only sign: put the word or the number beside it.

### Sheet

Rises from the bottom as a page-colour panel: ink border on the top and sides, top corners 20 (28 on graph paper), no shadow. Behind it, ink at 60% opacity. A DM Sans 16 label, a Bricolage 28 title, and a round 44 close button at the top right. Padding 16. Fields are card colour with an ink border, corners 14, 48 high.

The sheet's main button is lime, full width and the last thing on the sheet: a plain button or a note sits above it. A sheet that erases has no lime button of its own and ends with "Cancel", so the last button is the safe one. A lime button that belongs to one row or field, such as "Add" on a food or "Search" beside its box, stays there.

### Save bar

The bar that says a change was not saved, or saved data could not be read. It sits at the top, above every screen and open sheet, until the problem is gone. Coral, ink border along the bottom, ink text in DM Sans 16, its two buttons in card colour. It is not a message: it has no close button and does not fade.

A passing message ("Backup saved") is an ink pill with white text above the tabs, its Undo underlined.

### Waiting and failure

One look each, on every screen (`waitRow` and `failBox` in `page/app.js`).

- **Waiting**, wherever mTOR is still reading or working something out: a row with a dashed ink line, corners 14, on locked, its words in ink 16. No shadow, and nothing to tap. In the place of a card it spans the page. As the first line of a screen, or a line under a heading, it is as wide as its words.
- **Failed**, wherever something did not work: a plain coral tint box with an ink line all round, corners 14, no shadow and no bar at any edge. It says what failed, with one button for the next step, "Try again", in card colour. The button reads again. Only "This data is from a newer mTOR" has none, as trying again cannot help.

The save bar and the sheet that replaces data keep their own shapes. An empty state ("No readings for this day.") is neither, and stays a card.

### Tabs

A card-colour bar at the bottom with an ink border on top. Each tab is an icon (2px ink stroke) over its name in DM Sans 12, ink: a cell for Today, a flask for Foods, two atoms on a bond for Train, a slim DNA twist for Progress. The current tab's icon sits in an ink pill and turns white; its name turns to weight 700. In the middle, a round 56 lime button with a plus, ink border and button shadow, and a dotted ink ring inside it. The website has no Today tab.

### Gear count

The gear carries a sun badge with the number of things to check, in 14 bold. Settings lists them under "Things to check".

### Settings

The round Back beside the title at 28, then what needs doing. Each page opened from a row has the same head, and its Back returns to Settings. Three groups of rows: "You", "Data in" and "Keep it safe". Each row has a round 44 icon (pink for Apple Health), its name, a second line and a chevron. The wordmark closes the page.

### Wordmark and app icon

The wordmark is "mTOR" in Bricolage Grotesque 800. The O is a lime cell with a ring of light dots on its ink edge and a violet nucleus, up and right of centre. It is at the foot of Settings, on "mTOR did not open" and in the website's top bar.

The app icon is that cell alone on violet: `docs/look-culture/logo/mtor-app-icon-1024.png`. The iPhone app and the website use it. The watch app's icon is not changed.
