// The three sheets of docs/design/dec30-one-app: every screen of the iPhone app, the widgets and the watch app, as
// built. Made-up numbers only. README.md beside this folder has the commands that make the pictures it lays out.
//
//   node docs/design/dec30-one-app/source/sheets.cjs <usual> <largest> <widgets> <watch>
//
// <usual>, <largest>: the folders test/browser/text-size.spec.mjs saves with PICTURES set, with BASE=1 and without.
// <widgets>: what docs/widgets/source/render.sh draws. <watch>: what watch.sh beside this file draws.
// Needs Playwright 1.66.1 with its Chromium, and pngquant 3 to make the files small.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const [USUAL, LARGEST, WIDGETS, WATCH] = process.argv.slice(2).map(f => path.resolve(f) + '/');

const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("file://${ROOT}fonts/${file}.woff2")}`;
const CSS = `
${face('DM Sans', 400, 'dm-sans-latin-400')}${face('DM Sans', 500, 'dm-sans-latin-500')}${face('DM Sans', 700, 'dm-sans-latin-700')}
${face('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800')}
*{box-sizing:border-box;margin:0}
body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB}
#b{display:inline-block;padding:28px 28px 36px;background:#EDE6FB}
h1{font:800 40px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}
h1+p{font-size:20px;margin:6px 0 4px;max-width:1500px}
h2{font:800 28px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;margin:30px 0 4px}
h2+p{margin-bottom:12px;color:#4A4563;max-width:1500px}
.row{display:flex;flex-wrap:wrap;gap:18px 16px;align-items:flex-start}
figure{display:block}
figcaption{font-weight:700;font-size:14px;margin-bottom:5px;max-width:var(--w)}
.pair{display:flex;gap:4px;align-items:flex-start}
img{display:block;border:1.5px solid #14102B;border-radius:8px;background:#FBF7FF}
.watch img{border:0;border-radius:0;background:none}
.sheet img{border:0;border-radius:0}
`;

// A file of the text-size walk as words: "390-012-reading-hrv-month.png" is "reading hrv month".
const words = file => file.replace(/^\d+-\d+-/, '').replace(/\.png$/, '').replace(/-+/g, ' ').trim();
// The seven other readings look as heart rate variability does over a month and over 6 months (README.md, "Not pictured").
const same = /reading-(resting|breathing|onTime|steps|burn|wrist|vo2max)-(month|half)/;

// The walk numbers its pictures in the order it takes them, and starts again from 1 when a check fails. So the order
// is the largest size's, where no check fails, and the usual size's picture is found by its name.
const bare = file => file.replace(/^\d+-\d+-/, '');
function phoneGroups() {
  const files = fs.readdirSync(LARGEST).filter(f => f.endsWith('.png') && !same.test(f)).sort();
  const usual = new Map(fs.readdirSync(USUAL).map(f => [bare(f), f]));
  // The walk goes through the app in this order. Each group starts at the screen named.
  const starts = [
    ['Today and the pages opened from it', 'Today-reading', 'A day still being read, a day with no readings, the first week, a full day. Then every page a tap on Today opens.'],
    ['Foods and its sheets', 'Foods', 'The day, a past day, saved foods, then every sheet.'],
    ['Settings', 'Settings', 'Settings and each page under it.'],
    ['Progress', 'Progress', 'Progress and each page under it.'],
    ['Train', 'Train', 'A workout from its first set to the day done, its sheets, the rest timer and focus mode.'],
    ['A first day, and when mTOR cannot open', 'Today-empty', 'A new install with no data, and the one error screen.'],
  ];
  const groups = [];
  for (const file of files) {
    const start = starts.find(s => bare(file) === s[1] + '.png');
    if (start && !groups.some(g => g.title === start[0])) groups.push({ title: start[0], note: start[2], files: [] });
    groups[groups.length - 1].files.push({ name: words(file), usual: USUAL + usual.get(bare(file)), largest: LARGEST + file });
  }
  return groups;
}

// A picture by its place on the disk: the sheet is a file too, so that 200 pictures need not be read into one page.
const data = file => 'file://' + file;

function phoneSheet() {
  const W = 132;
  const groups = phoneGroups();
  const count = groups.reduce((n, g) => n + g.files.length, 0);
  const body = groups.map(g => `<h2>${g.title}</h2><p>${g.note}</p><div class="row" style="--w:${2 * W + 4}px">` + g.files.map(f =>
    `<figure><figcaption>${f.name}</figcaption><div class="pair"><img width="${W}" src="${data(f.usual)}"><img width="${W}" src="${data(f.largest)}"></div></figure>`).join('') + '</div>').join('');
  return { name: 'sheet-iphone', width: 10 * (2 * W + 4 + 16) + 56, html: `<h1>iPhone: every screen, as built</h1>
    <p>${count} screens, the real page on made-up data at 390 points wide. In each pair the left is the usual text size and the right is the largest, 1.2 times. A page is shown to its end. An open sheet is shown as the screen shows it.</p>${body}` };
}

function widgetSheet() {
  const parts = [
    ['Body, the wide widget with three cells', 'medium.png'], ['Large', 'large.png'], ['ATP, Food left and the Lock Screen', 'small-and-lock.png'],
    ['Body and food', 'medium-food.png'], ['In one colour', 'one-colour.png'], ['Load as a cell, large and on the Lock Screen', 'lock-load.png'],
  ];
  const body = parts.map(([title, file]) => `<figure class="sheet"><h2>${title}</h2><img width="900" src="${data(WIDGETS + file)}"></figure>`).join('');
  return { name: 'sheet-widgets', width: 2 * 900 + 16 + 56, html: `<h1>iPhone widgets: every widget and state, as built</h1>
    <p>Drawn by the widgets' own code. A widget keeps its text size whatever the iPhone's text size is, so each is shown once.</p><div class="row">${body}</div>` };
}

function watchSheet() {
  const groups = [
    ['Body', /^0/, 'A good day, the whole page, a hard day, a rest day, the first week, a score from yesterday, no score, what Apple says, a warning.'],
    ['Train and a workout', /^[12]/, 'The day, a warm-up set, a set, the rests, the workout, a set changed, swap, notes, the end and what follows it.'],
    ['Food, Weight and Settings', /^3/, ''],
    ['A watch that has had nothing from the iPhone', /^5/, 'Body, Train and Food.'],
    ['The Black look', /^4/, 'Five screens, to show the pair. The rest follow the same rule.'],
  ];
  const files = fs.readdirSync(WATCH).filter(f => f.endsWith('.png')).sort();
  const body = groups.map(([title, match, note]) => `<h2>${title}</h2><p>${note}</p><div class="row watch" style="--w:211px">` + files.filter(f => match.test(f)).map(f =>
    `<figure><figcaption>${f.replace(/^\d+-/, '').replace(/\.png$/, '').replace(/-/g, ' ')}</figcaption><img width="211" src="${data(WATCH + f)}"></figure>`).join('') + '</div>').join('');
  return { name: 'sheet-watch', width: 8 * (211 + 16) + 56, html: `<h1>Watch: every screen, as built</h1>
    <p>${files.length} screens, drawn by the watch app's own views at 211 by 257 points, the largest watch. The watch keeps its text size whatever the iPhone's text size is, so each is shown once. "Whole" is a page drawn to its end.</p>${body}` };
}

(async () => {
  const TEMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mtor-sheets-'));
  const browser = await chromium.launch();
  for (const sheet of [phoneSheet(), widgetSheet(), watchSheet()]) {
    const page = await browser.newPage({ viewport: { width: sheet.width, height: 900 }, deviceScaleFactor: 2 });
    const html = path.join(TEMP, sheet.name + '.html');
    fs.writeFileSync(html, `<meta charset="utf-8"><style>${CSS}</style><div id="b" style="width:${sheet.width}px">${sheet.html}</div>`);
    await page.goto('file://' + html);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
    const file = OUT + sheet.name + '.png';
    await page.locator('#b').screenshot({ path: file });
    // 256 colours: the look is flat, and the file is a quarter of the size.
    execFileSync('pngquant', ['--force', '--skip-if-larger', '--output', file, '256', file], { stdio: 'inherit' });
    console.log(sheet.name, Math.round(fs.statSync(file).size / 1024) + ' KB');
    await page.close();
  }
  await browser.close();
  fs.rmSync(TEMP, { recursive: true });
})();
