// The iPhone pictures: the real page draws its list on made-up numbers, and the icons are put into its rows.
//   PLAYWRIGHT=<folder with node_modules/playwright-core> node lists.mjs <folder for the pictures>
import { createRequire } from 'node:module';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { ICONS, ICON_CSS, tile, loose } from './icons.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const repo = new URL('../../../..', import.meta.url).pathname;
const out = process.argv[2] + '/';
const work = mkdtempSync(tmpdir() + '/mtor-health-icons-') + '/';
const APP = 'http://localhost/';

// Every number is made up. Weight is in kg and sleep in seconds, as the page keeps them.
const N = (id, value, usual, tone, more = {}) => ({ id, value, usual, diff: Math.round((value - usual) * 10) / 10, tone, ...more });
const ALL = [N('hrv', 58, 46, 'good'), N('resting', 52, 55, 'good'), N('breathing', 14.8, 14.2, 'look'), N('onTime', 82, 88, 'look'),
  N('steps', 12480, 10170, ''), N('burn', 3240, 2560, ''), N('asleep', 27900, 25200, 'good'), N('weight', 80.2, 79.8, ''),
  N('wrist', 36.4, 36.1, 'look'), N('vo2max', 47.2, 46.8, 'good', { measured: '2026-12-28' })];
// The rows that are hardest to fit: the longest name, the widest number with the widest chip, and the longest unit.
const TIGHT = [ALL[0], N('steps', 12480, 10170, ''), N('burn', 3240, 2060, ''), N('asleep', 27900, 23700, 'good'), ALL[9], ALL[8]];

const ART = Object.fromEntries(ICONS.map(ic => [ic[0], { a: tile(ic[2][2], 36), b: loose(ic[3][2], 30), a20: tile(ic[2][2], 24), b20: loose(ic[3][2], 22) }]));
ART.sleep = ART.asleep; // the row of hours of sleep opens the Sleep page
const STYLE = `${ICON_CSS}
nav{display:none}.grown .hread>.hi.tile{zoom:.8333}.hread>.hi.loose{margin-right:2px}.numrow>.hi{margin-right:2px}.numrow.off>.hi{opacity:.55}
.dark,.dark body,.dark #app{background:#000!important}
.dark .card{background:#221A47;border-color:#4B4180;box-shadow:none}
.dark .row{color:#fff;border-color:#4B4180}.dark .row small{color:#C3BCE0}.dark h2{color:#fff;background:#000!important}
.dark .textbtn{color:#fff;background:#000}.dark svg.chev{stroke:#C3BCE0}
.dark .chip{background:#221A47;color:#fff;border-color:#4B4180}.dark .hread .chip svg{fill:#fff;stroke:#fff}
.dark .chip.lime{background:var(--lime);color:var(--ink);border-color:transparent}.dark .chip.sun{background:var(--sun);color:var(--ink);border-color:transparent}
.dark .chip.lime svg,.dark .chip.sun svg{fill:var(--ink)!important;stroke:var(--ink)!important}
.dark .hi.tile{border-color:transparent}.dark .hi.loose{--ln:#fff}`;

const browser = await chromium.launch();
const notes = [];
async function phone(width, grow) {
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
  await page.evaluate(g => { document.documentElement.style.setProperty('--grow', g); document.documentElement.classList.toggle('grown', g > 1); }, grow);
  await page.evaluate(() => Promise.all(['400', '500', '700'].map(w => document.fonts.load(w + ' 16px "DM Sans"'))).then(() => document.fonts.load('800 20px "Bricolage Grotesque"')).then(() => document.fonts.ready));
  return page;
}
const put = ([art, set]) => { for (const row of document.querySelectorAll('.hread,.numrow')) if (set && art[row.dataset.id]) row.querySelector('.nm').insertAdjacentHTML('beforebegin', art[row.dataset.id][set]); };

/** One list as the page draws it. set: '', 'a' or 'b'. Says in `notes` if anything is cut off or runs past the card. */
async function list(name, numbers, set, { width = 390, grow = 1, dark = false } = {}) {
  const page = await phone(width, grow);
  await page.evaluate(({ numbers, dark }) => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(BODY_ROWS, JSON.stringify(numbers.map(n => n.id)));
    document.querySelector('#app').innerHTML = `<div class="reads tgrid broad">${healthRows({ numbers }, true)}</div>`;
  }, { numbers, dark });
  await page.evaluate(put, [ART, set]);
  // With an icon a date under the name may wrap: it stays in one piece (a build task).
  if (set) await page.evaluate(() => { for (const small of document.querySelectorAll('.hread small')) small.textContent = small.textContent.replace(/ on (\w+) (\d+)$/, ' on\u00a0$1\u00a0$2'); });
  const found = await page.evaluate(() => {
    const card = document.querySelector('.hrows').getBoundingClientRect(), bad = [];
    const rows = [...document.querySelectorAll('.hread')].map(row => {
      const nm = row.querySelector('.nm'), name = nm.firstChild.textContent, end = row.querySelector('.hend').getBoundingClientRect(), nr = nm.getBoundingClientRect();
      for (const el of row.querySelectorAll('.nm,.hend,.chip,.val,.hi')) { const r = el.getBoundingClientRect(); if (r.right > card.right - 1 || r.left < card.left) bad.push(name + ': past the card'); if (el.scrollWidth > el.clientWidth + 1) bad.push(name + ': cut off'); }
      const range = document.createRange(); range.selectNodeContents(nm.firstChild);
      const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top))).size;
      if (lines > 2) bad.push(name + ': its name takes ' + lines + ' lines');
      return `${name}: ${lines} line${lines > 1 ? 's' : ''}${end.top >= nr.bottom - 2 ? ', number under the name' : ''}, ${Math.round(row.getBoundingClientRect().height)} high`;
    });
    const smallest = Math.min(...[...document.querySelectorAll('.tcells *')].filter(e => e.childNodes.length && [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && !e.closest('.sr')).map(e => parseFloat(getComputedStyle(e).fontSize)));
    return { rows, bad, smallest, wide: document.documentElement.scrollWidth, high: Math.round(card.height) };
  });
  notes.push(`${name} (${width} wide, text times ${grow}): card ${found.high} high, smallest text ${found.smallest}, page ${found.wide} wide${found.bad.length ? ', FAULTS: ' + found.bad.join('; ') : ', nothing cut off'}\n  ${found.rows.join('\n  ')}`);
  const box = await page.locator('.tcells').boundingBox();
  await page.screenshot({ path: work + name + '.png', clip: { x: 0, y: Math.max(0, box.y - 12), width, height: box.height + 30 } });
  await page.context().close();
  return { name, width };
}
/** The list behind Edit, with two of the ten hidden. */
async function edit(name, set) {
  const page = await phone(390, 1);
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
  const font = f => `url(data:font/woff2;base64,${readFileSync(`${repo}/fonts/${f}`).toString('base64')}) format("woff2")`;
  const img = s => `<figure><figcaption><b>${s.cap}</b>${s.sub ? `<small>${s.sub}</small>` : ''}</figcaption><img width="${s.width}" src="data:image/png;base64,${readFileSync(work + s.name + '.png').toString('base64')}"></figure>`;
  const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
*{box-sizing:border-box;margin:0}body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB;width:max-content}
#b{padding:28px 28px 32px}h1{font:800 36px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}h1+p{margin:6px 0 20px;max-width:75ch}
.row{display:flex;gap:24px;align-items:flex-start}figcaption{margin-bottom:8px;min-height:44px}figcaption small{display:block;font-size:14px;color:#4A4563}
img{display:block;border-radius:14px}</style><div id="b"><h1>${title}</h1><p>${lead}</p><div class="row">${shots.map(img).join('')}</div></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#b').screenshot({ path: out + file });
  await page.close();
}
const cap = (shot, cap, sub) => ({ ...shot, cap, sub });
try {
  await sheet('02-on-the-list.png', 'The icons on Today’s list', 'The real page at 390 points wide, on made-up numbers. Left is the list as it is now.', [
    cap(await list('now', ALL, ''), 'Now', 'no icons'), cap(await list('a', ALL, 'a'), 'A: specimens in a square', 'recommended'), cap(await list('b', ALL, 'b'), 'B: loose drawings')]);
  await sheet('03-on-a-dark-ground.png', 'The icons on a dark ground', 'The iPhone has no dark look, so this borrows the colours of the watch’s Black look to show how each set holds up: A is unchanged, and some of B’s white parts merge with its white line.', [
    cap(await list('a-dark', ALL, 'a', { dark: true }), 'A: specimens in a square', 'the square keeps its pale ground'), cap(await list('b-dark', ALL, 'b', { dark: true }), 'B: loose drawings', 'the line turns white')]);
  for (const [set, word] of [['a', 'A'], ['b', 'B']]) await sheet(`04-${set}-tight-rows.png`, `${word}: the tightest rows`, 'The longest name, the widest number with the widest chip, and the longest unit. From left: an iPhone, the same at the largest text size the app follows (1.2 times), and the narrowest iPhone at that size.', [
    cap(await list(set + '-390', TIGHT, set), '390 wide', 'usual text size'), cap(await list(set + '-390-large', TIGHT, set, { grow: 1.2 }), '390 wide', 'largest text'),
    cap(await list(set + '-320-large', TIGHT, set, { width: 320, grow: 1.2 }), '320 wide', 'largest text')]);
  await list('now-390-large', TIGHT, '', { grow: 1.2 }); await list('now-320-large', TIGHT, '', { width: 320, grow: 1.2 });
  await sheet('05-edit-list.png', 'The icons in the Edit list', 'The rows he drags. A hidden row keeps its icon, paler, like its name.', [
    cap(await edit('edit-now', ''), 'Now'), cap(await edit('edit-a', 'a20'), 'A, at 24 points'), cap(await edit('edit-b', 'b20'), 'B, at 22 points')]);
  // An iPad mini upright and a small laptop: checked, not drawn.
  await list('a-744', ALL, 'a', { width: 744 }); await list('a-1280', ALL, 'a', { width: 1280 });
} finally { await browser.close(); }
console.log(notes.join('\n'));
