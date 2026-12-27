// The pictures of docs/text-size/README.md. Made-up numbers only.
//
//   node docs/text-size/source/draw.cjs        every picture, into docs/text-size/
//   node docs/text-size/source/draw.cjs 03     only the pictures whose name starts with 03
//   python3 docs/text-size/source/small.py     then, to bring the files to fewer colours and a smaller size
//
// Needs Playwright with Chromium (1.66.1 drew these), and for the watch pictures a Mac with Xcode's Swift.
//
// The iPhone pictures are the app itself: this opens the repo's index.html on the made-up phone of phone.cjs, once
// as it is and once with the six size tokens times 1.2, and takes both pictures. It then compares every text of the
// two and draws a mark on the second where a text takes more lines, breaks, or keeps its size.
// The watch pictures are the app's own view too: watch.sh compiles apple/Watch/Body/AppleScreen.swift for the Mac and
// draws it with no simulator, at each row height and on both sizes. This lays those pictures out side by side.
// It prints what it found for each picture.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const { ROOT, SCREENS, phone, measure, mark } = require('./phone.cjs');

const OUT = path.resolve(__dirname, '..') + '/';
const only = process.argv[2] || '';
const TIMES = 1.2, FIRST = 844;
const INK = '#14102B', SUN = '#FFC736', CORAL = '#FF6B5E', CARD = '#FFFFFF', MUTED = '#4A4563';

const font = (name, file, weight) =>
  `@font-face{font-family:'${name}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
const FONTS = [400, 500, 700].map(w => font('DM Sans', `dm-sans-latin-${w}.woff2`, w)).join('')
  + font('Bricolage', 'bricolage-grotesque-latin-800.woff2', 800);
// The sheet a picture is laid out on: a title that says the finding, the pictures side by side, then the notes.
const SHEET = `<style>${FONTS}
  body{margin:0;background:${CARD};color:${INK};font:400 16px/1.4 'DM Sans'}
  #b{width:max-content;padding:24px}
  h1{font:800 28px/1.15 'Bricolage';letter-spacing:-0.02em;margin:0 0 6px;max-width:820px}
  p{margin:0 0 16px;color:${MUTED};max-width:820px}
  .cols{display:flex;gap:24px;align-items:flex-start}
  figure{margin:0} figcaption{font-weight:700;margin-bottom:8px}
  .shot{position:relative;border:2px solid ${INK};border-radius:20px;overflow:hidden;line-height:0}
  .fold{position:absolute;left:0;right:0;border-top:2px dashed ${INK}}
  ul{list-style:none;margin:16px 0 0;padding:0;max-width:820px} li{display:flex;gap:10px;margin-top:8px}
  .n{flex:none;width:24px;height:24px;box-sizing:border-box;border:2px solid ${INK};border-radius:12px;font:700 14px/20px 'DM Sans';text-align:center}
</style>`;

const quote = list => list.map(t => `“${t}”`).join(', ').replace(/, ([^,]*)$/, ' and $1');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

async function sheet(browser, name, html) {
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setContent(SHEET + `<div id="b">${html}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#b').screenshot({ path: OUT + name });
  await page.close();
}

// ---------- the iPhone: the app as it is, and with its text 1.2 times as large ----------

const PHONE = [
  ['01-today.png', 'today', 'Today'],
  ['02-foods.png', 'foods', 'Foods'],
  ['03-train.png', 'train', 'Train, with a set being logged'],
  ['04-settings.png', 'settings', 'Settings'],
];

async function open(browser, screen, times) {
  const p = await phone(browser, { times });
  await SCREENS[screen](p);
  await p.page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
  await p.page.waitForTimeout(200);
  // as long as the page, so that the picture shows all of it
  const long = await p.page.evaluate(() => document.documentElement.scrollHeight);
  await p.page.setViewportSize({ width: 390, height: Math.max(FIRST, long) });
  await p.page.waitForTimeout(200);
  return { ...p, found: await p.page.evaluate(measure) };
}

async function drawPhone(browser, [file, screen, title]) {
  const now = await open(browser, screen, 1), after = await open(browser, screen, TIMES);
  const was = new Map(now.found.texts.map(t => [t.at, t]));
  // One mark for each row, button, notice or heading: coral where the layout breaks, sun where a text takes more lines.
  const groups = new Map(), same = [];
  for (const t of after.found.texts) {
    const o = was.get(t.at);
    if (!o) continue;
    const broke = t.wrong.filter(w => !o.wrong.includes(w)), more = t.lines > o.lines;
    if (t.drawn && t.size === o.size) same.push(t);
    if (!broke.length && !more) continue;
    const g = groups.get(t.group) || groups.set(t.group, { box: t.box, broke: [], more: [] }).get(t.group);
    if (broke.length) g.broke.push(`“${t.text}” ${broke.join(' and ')}`);
    else g.more.push(`“${t.text}” takes ${t.lines} lines, was ${o.lines}`);
  }
  const marks = [...groups.values()].sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0])
    .map((g, i) => ({ box: g.box, sign: String(i + 1), fill: g.broke.length ? CORAL : SUN, says: [...g.broke, ...g.more].join('; ') }));
  const kept = same.map(t => ({ box: [t.x, t.y, t.w, t.h], sign: '=', fill: CARD, bare: true }));
  const shot = async p => (await p.page.screenshot()).toString('base64');
  const before = await shot(now);
  await after.page.evaluate(mark, [...kept, ...marks]);
  const then = await shot(after);

  const breaks = marks.filter(m => m.fill === CORAL).length, wraps = marks.length - breaks;
  const a = now.found.long, b = after.found.long, grows = Math.round((b / a - 1) * 100);
  const finding = `${title} at ${TIMES} times: ${breaks ? `${breaks} ${breaks > 1 ? 'places break' : 'place breaks'}` : 'nothing breaks'}, ${wraps ? wraps : 'no'} ${wraps > 1 ? 'rows take' : 'row takes'} more lines, and the screen is ${grows}% longer`;
  const fig = (label, png, long) => `<figure><figcaption>${label}</figcaption><div class="shot"><img width="390" src="data:image/png;base64,${png}">`
    + (long > FIRST + 8 ? `<div class="fold" style="top:${FIRST}px"></div>` : '') + '</div></figure>';
  const note = (sign, fill, words) => `<li><span class="n" style="background:${fill}">${sign}</span><span>${esc(words)}</span></li>`;
  await sheet(browser, file, `<h1>${esc(finding)}</h1><p>The real page on made-up data, 390 points wide. Coral marks a break, sun a text that takes more lines, and = what keeps its size. The dashed line is the foot of the first screen, before you scroll.</p>
    <div class="cols">${fig(`Now: ${a} points long`, before, a)}${fig(`After, text ${TIMES} times as large: ${b} points long`, then, b)}</div>
    <ul>${marks.map(m => note(m.sign, m.fill, m.says + '.')).join('')}${kept.length ? note('=', CARD, `Keeps its size, by the drawing it is in: ${quote(same.map(t => t.text))}.`) : ''}</ul>`);
  console.log(`${file}: ${finding}.`);
  for (const m of marks) console.log(`  ${m.sign} ${m.fill === CORAL ? 'breaks' : 'wraps'}: ${m.says}`);
  if (same.length) console.log(`  = keeps its size: ${same.map(t => `${t.text} at ${t.size}`).join(', ')}`);
  if (after.found.wide > 390) console.log(`  scrolls sideways: ${after.found.wide}`);
  await now.context.close();
  await after.context.close();
}

// ---------- the watch: "What does Apple say?", drawn by the app's own view ----------

// The sizes in points. The app is laid out for the largest only (docs/watch-look.md, "Screen size").
const WATCHES = [
  ['05-watch-largest.png', 'largest', 'the largest watch', 'Apple Watch Ultra, 49 mm: 211 by 257 points. The only size mTOR is laid out for', 211, 257, 52],
  ['06-watch-smallest.png', 'smallest', 'the smallest watch', 'Apple Watch, 40 mm: 162 by 197 points. mTOR is not laid out for it', 162, 197, 34],
];
const ROWS = [[36, 'Now: 36 high'], [44, 'After: 44 high'], [40, 'Between: 40 high']];
const PARTS = ['Fitness', 'Vitals', 'Sleep'];

// What shows of each row, from the sizes in apple/Watch/Body/AppleScreen.swift: the list starts 32 down, the score
// box is 46 high, the rows are 3 apart, Save is 44 high and 10 from the foot, and the last 6 points above it fade.
// A row's words are 13 points high, from 5 above its middle. The pictures agree: measured in them, Save's top is at
// 203 and 143, and the words of the last row that shows are whole, cut or hidden as this says.
function shown(H, high) {
  const save = H - 10 - 44, clear = save - 6;
  return PARTS.map((part, i) => {
    const y = 32 + 46 + 3 + i * (high + 3), words = [y + high / 2 - 5, y + high / 2 + 8];
    return { part, whole: y + high <= clear, seen: Math.max(0, Math.min(high, clear - y)), words: words[1] <= clear ? 'whole' : words[0] >= clear ? 'hidden' : 'cut' };
  });
}

// What a row count means, in the words under each screen.
function said(shows, high) {
  const whole = shows.filter(s => s.whole).map(s => s.part), rest = shows.filter(s => !s.whole);
  const lines = [whole.length === 3 ? 'All three rows show whole.' : whole.length ? `${whole.join(' and ')} ${whole.length > 1 ? 'show' : 'shows'} whole.` : 'No row shows whole.'];
  for (const s of rest) {
    lines.push(s.seen ? `${s.part}: ${s.seen} of ${high} points show, its words ${s.words === 'whole' ? 'can be read' : s.words === 'cut' ? 'are cut' : 'are hidden'}.` : `${s.part} is under Save: swipe to it.`);
  }
  return lines.join(' ');
}

// `from`: the folder watch.sh drew the screens into.
async function drawWatch(browser, from, [file, size, which, about, W, H, corner]) {
  const screen = (look, high) => `<img width="${W}" height="${H}" style="display:block;margin:6px;border-radius:${corner}px;outline:6px solid #3a3a3e" src="data:image/png;base64,${fs.readFileSync(`${from}/${size}-${look}-${high}.png`).toString('base64')}">`;
  const cols = ROWS.map(([high, label]) => ({ label, high, shows: shown(H, high), html: `<div style="margin-bottom:14px">${screen('light', high)}</div>${screen('black', high)}` }));
  const [now, after, between] = cols.map(c => c.shows.filter(s => s.whole).length);
  const finding = `On ${which}, rows 44 high show ${after} of the 3 rows whole. Today's 36 show ${now}, and 40 would show ${between}`;
  await sheet(browser, file, `<h1 style="max-width:${W * 3 + 100}px">${esc(finding)}</h1><p style="max-width:${W * 3 + 100}px">${esc(about)}. Drawn on a Mac by the app's own view, not on a watch. Light above, Black below. Made-up words.</p>
    <div class="cols" style="gap:28px">${cols.map(c => `<figure style="width:${W + 12}px"><figcaption>${c.label}</figcaption>${c.html}<p style="margin:12px 0 0;color:${INK}">${esc(said(c.shows, c.high))}</p></figure>`).join('')}</div>`);
  console.log(`${file}: ${finding}.`);
  for (const c of cols) console.log(`  ${c.high}: ${said(c.shows, c.high)}`);
}

(async () => {
  const browser = await chromium.launch();
  for (const picture of PHONE) if (picture[0].startsWith(only)) await drawPhone(browser, picture);
  const watches = WATCHES.filter(picture => picture[0].startsWith(only));
  if (watches.length) {
    // The app's own view draws the screens first, on this Mac.
    const from = fs.mkdtempSync(path.join(os.tmpdir(), 'mtor-text-size-'));
    execFileSync('bash', [__dirname + '/watch.sh', from], { stdio: ['ignore', 'ignore', 'inherit'] });
    for (const picture of watches) await drawWatch(browser, from, picture);
    fs.rmSync(from, { recursive: true });
  }
  await browser.close();
})();
