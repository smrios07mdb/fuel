// Round 3 pictures: the sheet of twenty, then the real page's list and its Edit list with each ten put in.
//   PLAYWRIGHT=<folder with node_modules/playwright-core> node final-pictures.mjs <folder for the pictures>
import { createRequire } from 'node:module';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { FINAL, COLOURS, SQUARE_CSS, TOR_SAMPLE, square } from './final.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const repo = new URL('../../../..', import.meta.url).pathname;
const out = process.argv[2] + '/';
const work = mkdtempSync(tmpdir() + '/mtor-health-icons-') + '/';
const APP = 'http://localhost/';
const font = f => `url(data:font/woff2;base64,${readFileSync(`${repo}/fonts/${f}`).toString('base64')}) format("woff2")`;
const FONTS = `@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}`;

// Every number is made up. Weight is in kg and sleep in seconds, as the page keeps them.
const N = (id, value, usual, tone, more = {}) => ({ id, value, usual, diff: Math.round((value - usual) * 10) / 10, tone, ...more });
const ALL = [N('hrv', 58, 46, 'good'), N('resting', 52, 55, 'good'), N('breathing', 14.8, 14.2, 'look'), N('onTime', 82, 88, 'look'),
  N('steps', 12480, 10170, ''), N('burn', 3240, 2560, ''), N('asleep', 27900, 25200, 'good'), N('weight', 80.2, 79.8, ''),
  N('wrist', 36.4, 36.1, 'look'), N('vo2max', 47.2, 46.8, 'good', { measured: '2026-12-28' })];
const ART = Object.fromEntries(FINAL.map(ic => [ic[0], { a: square(ic[2][2], 36), b: square(ic[3][2], 36), a24: square(ic[2][2], 24), b24: square(ic[3][2], 24) }]));
ART.sleep = ART.asleep; // the row of hours of sleep opens the Sleep page

const browser = await chromium.launch();
const notes = [];

/* ---------- the sheet of twenty ---------- */
const option = (ic, i, ab) => {
  const [what, why, art, from] = ic[ab === 'a' ? 2 : 3];
  return `<div class="opt"><div class="sizes"><span>${square(art, 96)}</span>${square(art, 36)}${square(art, 24)}</div>
<p class="id"><b>${i + 1}${ab}</b>${ab === 'a' ? '<i>Recommended</i>' : ''}</p><p class="what"><b>${what}</b></p><p class="why">${why}</p><p class="from">${from}</p></div>`;
};
const chip = (tone, text, way = '▲') => `<span class="chip ${tone}">${way} ${text}</span>`;
const SHEET = `<!doctype html><meta charset="utf-8"><style>${FONTS}
:root{${COLOURS}}
*{box-sizing:border-box;margin:0}
body{font:16px/1.35 "DM Sans",sans-serif;color:var(--ink);background:#FBF7FF;width:1280px}
h1{font:800 40px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;padding:28px 32px 6px}
.lead{padding:0 32px 20px;max-width:75ch}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:0 32px 8px}
.num{background:#fff;border:2px solid var(--ink);border-radius:18px;padding:16px 18px 18px}
.num h2{font:800 22px/1.1 "Bricolage Grotesque";letter-spacing:-.01em;margin-bottom:14px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.sizes{display:flex;align-items:flex-end;gap:12px}
.id{margin-top:10px;display:flex;align-items:center;gap:8px}.id b{font:800 20px/1 "Bricolage Grotesque"}
.id i{font-style:normal;font-weight:700;font-size:12px;color:#fff;background:var(--violet);border-radius:99px;padding:3px 9px}
.what{margin-top:4px}.why{font-size:14px;color:var(--muted)}.from{font-size:12px;color:var(--muted);margin-top:4px}
.tor{margin:16px 32px 32px;padding:16px 18px;background:#fff;border:2px solid var(--ink);border-radius:18px}
.tor h2{font:800 22px/1.1 "Bricolage Grotesque";margin-bottom:6px}.tor>p{max-width:75ch}
.rows{display:flex;gap:40px;margin-top:14px}.rows figure{flex:1}.rows figcaption{font-size:14px;color:var(--muted);margin-top:8px}
.mock{display:flex;align-items:center;gap:12px;font-weight:700;border:2px solid #E4DAFF;border-radius:14px;padding:10px 14px}
.mock .v{margin-left:auto;font:800 22px/1 "Bricolage Grotesque"}
.chip{font-weight:700;font-size:14px;border:2px solid var(--ink);border-radius:99px;padding:2px 9px}.chip.good{background:var(--lime)}.chip.look{background:var(--sun)}
${SQUARE_CSS}
</style>
<h1>Two drawings for each health number</h1>
<p class="lead">All twenty sit in the same pale square. Each is shown large, at 36 points as on Today’s list, and at 24 as in the Edit list. The line is bolder and the shapes rounder than in the first square set. Answer with one for each number, such as “1a, 2b”.</p>
<div class="grid">${FINAL.map((ic, i) => `<section class="num"><h2>${i + 1} ${ic[1]}</h2><div class="pair">${option(ic, i, 'a')}${option(ic, i, 'b')}</div></section>`).join('')}</div>
<section class="tor"><h2>Tor is lilac here, not lime</h2>
<p>Tor is in four drawings: walking, asleep, on the scale and warm. On this list lime is the chip that says good, and lime is also Tor’s colour when ATP says go. A lime Tor beside a yellow chip would say two things at once. Lilac, or pale violet asleep, says nothing about the number. He never holds a number and is never lime, orange or red, so he is not the ATP cell.</p>
<div class="rows"><figure><div class="mock">${square(TOR_SAMPLE('lime'), 36)}<span>Hours of sleep</span><span class="v">6:40</span>${chip('look', '35 min', '▼')}</div><figcaption>Not this: a lime Tor reads as good, and the chip says look again.</figcaption></figure>
<figure><div class="mock">${square(TOR_SAMPLE('violet-tint'), 36)}<span>Hours of sleep</span><span class="v">6:40</span>${chip('look', '35 min', '▼')}</div><figcaption>This: a pale Tor, and only the chip speaks.</figcaption></figure></div></section>`;

/* ---------- the real page ---------- */
const STYLE = `${SQUARE_CSS}nav{display:none}.numrow>.hi{margin-right:2px}.numrow.off>.hi{opacity:.55}`;
async function phone(width) {
  const context = await browser.newContext({ viewport: { width, height: 1400 }, deviceScaleFactor: 2 });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== APP) return route.abort();
    const file = repo + (url.pathname === '/' ? '/index.html' : url.pathname);
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const page = await context.newPage();
  await page.goto(APP);
  await page.addStyleTag({ content: STYLE });
  await page.evaluate(() => Promise.all(['400', '500', '700'].map(w => document.fonts.load(w + ' 16px "DM Sans"'))).then(() => document.fonts.load('800 20px "Bricolage Grotesque"')).then(() => document.fonts.ready));
  return page;
}
const put = ([art, set]) => { for (const row of document.querySelectorAll('.hread,.numrow')) if (art[row.dataset.id]) row.querySelector('.nm').insertAdjacentHTML('beforebegin', art[row.dataset.id][set]); };

/** Today's list as the page draws it, with one of the two tens. Says in `notes` if anything is cut off or runs past the card. */
async function list(name, set, width = 390) {
  const page = await phone(width);
  await page.evaluate(numbers => {
    localStorage.setItem(BODY_ROWS, JSON.stringify(numbers.map(n => n.id)));
    document.querySelector('#app').innerHTML = `<div class="reads tgrid broad">${healthRows({ numbers }, true)}</div>`;
  }, ALL);
  await page.evaluate(put, [ART, set]);
  // With an icon a date under the name may wrap: it stays in one piece (a build task).
  await page.evaluate(() => { for (const small of document.querySelectorAll('.hread small')) small.textContent = small.textContent.replace(/ on (\w+) (\d+)$/, ' on\u00a0$1\u00a0$2'); });
  const found = await page.evaluate(() => {
    const card = document.querySelector('.hrows').getBoundingClientRect(), bad = [];
    for (const row of document.querySelectorAll('.hread')) {
      const nm = row.querySelector('.nm'), name = nm.firstChild.textContent;
      for (const el of row.querySelectorAll('.nm,.hend,.chip,.val,.hi')) { const r = el.getBoundingClientRect(); if (r.right > card.right - 1 || r.left < card.left) bad.push(name + ': past the card'); if (el.scrollWidth > el.clientWidth + 1) bad.push(name + ': cut off'); }
      const range = document.createRange(); range.selectNodeContents(nm.firstChild);
      const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top))).size;
      if (lines > 2) bad.push(name + ': its name takes ' + lines + ' lines');
    }
    return { bad, wide: document.documentElement.scrollWidth, high: Math.round(card.height) };
  });
  notes.push(`${name} (${width} wide): card ${found.high} high, page ${found.wide} wide${found.bad.length ? ', FAULTS: ' + found.bad.join('; ') : ', nothing cut off'}`);
  const box = await page.locator('.tcells').boundingBox();
  await page.screenshot({ path: work + name + '.png', clip: { x: 0, y: Math.max(0, box.y - 12), width, height: box.height + 30 } });
  await page.context().close();
  return { name, width };
}
/** The list behind Edit, with two of the ten hidden. */
async function edit(name, set) {
  const page = await phone(390);
  await page.evaluate(ids => { localStorage.setItem(BODY_ROWS, JSON.stringify(ids)); editNumbers(); }, ALL.slice(0, 8).map(n => n.id));
  await page.evaluate(put, [ART, set]);
  await page.waitForTimeout(400);
  const box = await page.locator('#numlist').boundingBox();
  await page.screenshot({ path: work + name + '.png', clip: { x: box.x - 10, y: box.y - 12, width: box.width + 22, height: box.height + 24 } });
  await page.context().close();
  return { name, width: Math.round(box.width + 22) };
}
/** Puts shots side by side under a title, each with its caption. */
async function sheet(file, title, lead, shots) {
  const img = s => `<figure><figcaption><b>${s.cap}</b>${s.sub ? `<small>${s.sub}</small>` : ''}</figcaption><img width="${s.width}" src="data:image/png;base64,${readFileSync(work + s.name + '.png').toString('base64')}"></figure>`;
  const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB;width:max-content}
#b{padding:28px 28px 32px}h1{font:800 36px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}h1+p{margin:6px 0 20px;max-width:75ch}
.row{display:flex;gap:24px;align-items:flex-start}figcaption{margin-bottom:8px;min-height:44px}figcaption small{display:block;font-size:14px;color:#4A4563}
img{display:block;border-radius:14px}</style><div id="b"><h1>${title}</h1><p>${lead}</p><div class="row">${shots.map(img).join('')}</div></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#b').screenshot({ path: out + file });
  await page.close();
}
const cap = (shot, cap, sub) => ({ ...shot, cap, sub });
const only = process.argv[3]; // "sheet" draws the first picture alone
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await page.setContent(SHEET);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out + '07-twenty-in-the-square.png', fullPage: true });
  await page.close();
  if (only !== 'sheet') {
    await sheet('08-each-ten-on-the-list.png', 'Each ten on Today’s list', 'The real page at 390 points wide, on made-up numbers. Every icon is in the same 36 point square.', [
      cap(await list('a', 'a'), 'The recommended ten', '1a to 10a'), cap(await list('b', 'b'), 'The other ten', '1b to 10b')]);
    await sheet('09-each-ten-in-the-edit-list.png', 'Each ten in the Edit list', 'The rows he drags, with the icon in a 24 point square. A hidden row keeps its icon, paler, like its name.', [
      cap(await edit('edit-a', 'a24'), 'The recommended ten', '1a to 10a, at 24 points'), cap(await edit('edit-b', 'b24'), 'The other ten', '1b to 10b, at 24 points')]);
    await list('a-744', 'a', 744); await list('b-744', 'b', 744); // an iPad mini upright: checked, not drawn
  }
} finally { await browser.close(); }
console.log(notes.join('\n'));
