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

Screens move to these rules as they are rebuilt. Today, Foods on Today and the plus sheet follow them now. Where these rules and a part below disagree, such as DM Mono labels or dashed lines between rows, the rules are right and the part below describes only screens not yet rebuilt.

## Colours

| Name | Hex | What it is for |
| --- | --- | --- |
| page | #FBF7FF | the screen and the sheet behind cards |
| card | #FFFFFF | cards, fields, tabs, plain buttons |
| white | #FFFFFF | text on violet and on ink |
| ink | #14102B | text, borders, shadows |
| ink on colour | #2B2547 | second lines on a colour or a tint |
| muted | #4A4563 | second lines on page, card or a tint |
| violet | #5B2EFF | the hero block, nothing else |
| lime | #C6F432 | go or done |
| sun | #FFC736 | look again |
| coral | #FF6B5E | over or failed |
| aqua | #3DDBCB | eaten: food counted against a target |
| pink | #FF9BDD | body: weight, Apple Health, burn |
| violet tint | #E4DAFF | the track of a meter inside the hero block |
| coral tint | #FFE3DF | the ground of an over or failed notice |
| aqua tint | #D8F8F4 | the ground of an eaten figure |
| sun tint | #FFF3CF | the ground of a look-again notice |
| pink tint | #FFE4F5 | the ground of a body figure |
| locked | #F1ECFF | cannot be used now: a disabled button, a day ahead |

One colour, one meaning. A tint means what its colour means. Never use a colour for decoration, or to tell protein, carbs and fat apart: their labels do that. There is no lime tint: go and done are always full lime.

## Text pairs

Text is ink. White only on violet and on ink. These are the only pairs; each is at least 4.5 to 1.

| Text | May sit on |
| --- | --- |
| ink | page, card, lime, sun, coral, aqua, pink, violet tint, coral tint, aqua tint, sun tint, pink tint, locked |
| ink on colour | lime, sun, coral, aqua, pink, violet tint, coral tint, aqua tint, sun tint, pink tint, locked |
| muted | page, card, violet tint, coral tint, aqua tint, sun tint, pink tint, locked |
| white | violet, ink |

Muted fails on coral, at about 3.2 to 1. Lime, sun, aqua and pink would pass, but they use ink on colour by choice, so second lines look the same on every colour. Coral, sun, lime, aqua and pink are fills, never text colours.

## Type

| Face | Weights | For |
| --- | --- | --- |
| Bricolage Grotesque | 800, letter spacing -0.02em | titles and big numbers |
| DM Sans | 400, 500, 700 | text, buttons, fields |
| DM Mono | 400, 500 | labels, chips and chart axes on screens not yet rebuilt |

Six sizes, in px: 12, 14, 16, 20, 28, 40.

| Size | Used for |
| --- | --- |
| 12 | labels, chips, chart axes, tab names (DM Sans) |
| 14 | second lines, notes, small buttons |
| 16 | running text, row names, fields, buttons |
| 20 | card titles, the number at the end of a row |
| 28 | sheet titles |
| 40 | screen title, the hero number |

Fields stay at 16 so the phone does not zoom. Numbers that line up use tabular figures.

## Shape

- Borders: 2px solid ink.
- Between rows: 2px dashed ink. The same dashed line marks anything unknown or not yet: an empty slot, a repeat on offer, a target, a set not done.
- Corners: cards 20, fields 14. Buttons and chips are pills.
- Shadows are hard, with no blur: cards 5px 5px 0 ink, buttons 3px 3px 0 ink. Chips and fields have none.
- Press: a control with the button shadow moves 3px right and 3px down and drops the shadow. Nothing else moves.
- Tap size: at least 44 by 44.
- Page edge: 16 on the phone. 16 between cards.
- Nothing else animates. Sheets, the save bar, messages and the pinned summary appear at once.

## Tokens

```css
:root{
  color-scheme:light;
  --page:#FBF7FF;--card:#FFFFFF;--white:#FFFFFF;--ink:#14102B;--ink-on:#2B2547;--muted:#4A4563;
  --violet:#5B2EFF;--coral:#FF6B5E;--lime:#C6F432;--aqua:#3DDBCB;--sun:#FFC736;--pink:#FF9BDD;
  --violet-tint:#E4DAFF;--coral-tint:#FFE3DF;--aqua-tint:#D8F8F4;--sun-tint:#FFF3CF;--pink-tint:#FFE4F5;--locked:#F1ECFF;
  --line:2px solid var(--ink);--dash:2px dashed var(--ink);
  --r-card:20px;--r-field:14px;--r-pill:999px;
  --shadow-card:5px 5px 0 var(--ink);--shadow-btn:3px 3px 0 var(--ink);
  --tap:44px;--edge:16px;
  --display:"Bricolage Grotesque",system-ui,sans-serif;
  --sans:"DM Sans",system-ui,sans-serif;
  --mono:"DM Mono",ui-monospace,monospace;
}
.btn:not(:disabled){box-shadow:var(--shadow-btn)}
.btn:active:not(:disabled){transform:translate(3px,3px);box-shadow:none}
```

Give `btn` to every control that has the button shadow: the pill buttons, the round ones (add, close, day arrows, set check) and the plus in the tab bar. List rows, tabs, segment choices and the week summary are buttons too, but they have no shadow and do not move.

The browser chrome is light too: `theme-color` and both manifest colours are the page colour, and the status bar style is `default` so its text is dark.

## Parts

### Hero block

One per screen at most: what the screen is about. That is one number, except on Today, where it is the cell: an uneven violet wall with a dotted white membrane just inside it, holding the Sleep, ATP and Load circles, one message, one line, at most one lime button and Tor (`docs/today-health.md`). Today's aim for Load is a lime bracket with an ink edge outside the Load ring. Violet, ink border, corners 20, card shadow. Text sitting directly on violet is white. A meter inside it has a violet tint track, an ink border and a fill in the colour of what it counts: aqua for food eaten, lime for work done. Over target, the block stays violet and gains a coral chip that says "over", in ink text.

### Buttons and chips

- The next step: lime, ink text. One per screen. The plus in the tab bar is the one exception: it is lime on every screen, beside that screen's next step. A done set check is lime to show its state and does not count either.
- Any other: card colour, ink text.
- Delete or erase: card colour, ink text. After the first of its two taps it turns sun and asks.
- Disabled: locked fill, dashed border, muted text, no shadow.
- A segmented choice: a pill with an ink border, the chosen part ink with white text.
- Chips: DM Mono 12, ink text, ink border, filled with the colour that matches their meaning, or card colour when they have none.

### Meal row

A saved meal, a food or a logged entry. At least 56 high, dashed line above every row but the first.

- Left: name in DM Sans 500 16. Under it, DM Sans 14 muted: grams or item count, then P, C and F.
- Right: kcal in Bricolage 20, "kcal" under it in DM Mono 12.
- A meal logged as a group shows a chevron and opens to its ingredients, indented 16.
- A repeat on offer, not yet logged: dashed pill around "Add", text muted.
- An estimated or generic food: a sun chip, "estimate" or "generic".

### Set row

A set is a row in the exercise's card, with the same dashed lines as a meal row. "Weight (lb)" or "Weight (kg)" and "Reps" label the columns above the first row.

- Left: "SET 1" in DM Mono 12.
- Middle: a weight field and a reps field. Typed values are ink. The planned reps sit in an empty field, muted.
- Right: a round 44 check button.
- Not done: dashed check button.
- Done: lime check button with an ink tick.

### Chart

On a card. No gridlines, only a 2px ink baseline and axis labels in DM Mono 12 muted. A target is a dashed ink line.

- Trend: a 2px ink line. Daily body readings: pink dots with an ink edge.
- Bars have an ink border. Eaten so far is aqua, a complete day lime, a past day still open sun, the part over target coral. A day ahead is empty, parted from the next by a dashed line.
- Meters for protein, carbs and fat: card track, ink border, aqua fill, coral when over.
- The value under a finger shows in a small card: ink border, corners 14, no shadow.

Colour is never the only sign: put the word or the number beside it.

### Sheet

Rises from the bottom as a page-colour panel: ink border on the top and sides, top corners 20, no shadow. Behind it, ink at 60% opacity. A DM Mono 12 label, a Bricolage 28 title, and a round 44 close button at the top right. Padding 16. Fields are card colour with an ink border, corners 14, 48 high. The sheet's main button is full width at the end of its content.

### Save bar

The bar that says a change was not saved, or saved data could not be read. It sits at the top, above every screen and open sheet, until the problem is gone. Coral, ink border along the bottom, ink text in DM Sans 14, its two buttons in card colour. It is not a message: it has no close button and does not fade.

A passing message ("Backup saved") is an ink pill with white text above the tabs, its Undo underlined.

### Tabs

A card-colour bar at the bottom with an ink border on top. Each tab is an icon (2px ink stroke) over its name in DM Sans 12, ink: a cell for Today, a flask for Foods, two atoms on a bond for Train, a slim DNA twist for Progress. The current tab's icon sits in an ink pill and turns white; its name turns to weight 700. In the middle, a round 56 lime button with a plus, ink border and button shadow, and a dotted ink ring inside it. The website has no Today tab.

### Gear count

The gear carries a sun badge with the number of things to check, in 14 bold. Settings lists them under "Things to check".
