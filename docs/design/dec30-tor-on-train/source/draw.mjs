// Draws the pictures of docs/design/dec30-tor-on-train. Made-up numbers and notes only.
//
//   PLAYWRIGHT=<a folder with node_modules/playwright> node draw.mjs          every picture, into the folder above
//   PLAYWRIGHT=<the same> node draw.mjs 02                                    only the pictures whose name starts with 02
//   PLAYWRIGHT=<the same> node draw.mjs gifs                                  only the loops, one for each drawing
//   PLAYWRIGHT=<the same> node draw.mjs gifs/squat                            only the loops whose word starts with squat
//
// The cards are the app itself, opened from this repo on a made-up program, with Tor's tile put on the open card.
// Nothing here changes the app. The GIFs need ffmpeg.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { EXERCISES, GROUPS, doneArt, DONE_BOX, rep, onWayBack, svg, LILAC } from './poses.mjs';
const { chromium } = createRequire(process.env.PLAYWRIGHT + '/node_modules/')('playwright');

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url)), OUT = fileURLToPath(new URL('../', import.meta.url));
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const only = process.argv[2] || '', want = name => name.startsWith(only);
const NOTES = { 'bench-press': 'Feet flat. Pause on the chest.', 'back-squat': 'Pins at 12. Knees out.', 'lat-pulldown': 'Seat at 3. Elbows to the pockets.' };
const IDS = { bench: 'bench-press', squat: 'back-squat', pulldown: 'lat-pulldown' };
const FIRST = ['bench', 'squat', 'pulldown'].map(key => EXERCISES[key]); // the three of the first cards
const STILL = 45; // the height of each of the two poses with Reduce Motion
const TILE = 116, ART = 102; // the tile's width on the card and the height of the drawing in it, in points
const fit = ([, , w, h]) => Math.min(TILE - 4, ART * w / h); // how wide a drawing is on the card

/* Tor's tile, as the card would hold it. moving: one drawing. still: both poses side by side, for Reduce Motion. */
const TILE_CSS = `
.torrow{display:flex;gap:12px;align-items:flex-start;margin-top:8px}
.torrow>.tortext{flex:1;min-width:0}.torrow>.tortext>:first-child{margin-top:0}
.tortile{flex:none;width:${TILE}px;margin:0;border:2px solid #14102B;border-radius:14px;background:${LILAC};overflow:hidden;text-align:center;line-height:0}
.tortile svg{display:block;margin:auto}.tortile .art{height:${ART}px;display:flex;align-items:flex-end}
.tortile .poses{display:flex;align-items:center;justify-content:center;gap:2px}
.tortile figcaption{line-height:1;padding:0 0 7px}
.tortile .stack{height:${ART}px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:1px}`;
const chip = word => `<figcaption><span class="chip pink">${word}</span></figcaption>`;
const ARROW = '<svg viewBox="0 0 20 20" width="9" height="9"><path d="M10 3v13M5 11l5 5 5-5" fill="none" stroke="#14102B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function tileHTML(key, how, t = 0) {
  const e = EXERCISES[key];
  if (how === 'done') return `<figure class="tortile" role="img" aria-label="Tor flexes: ${e.name} is done"><div class="art">${svg(doneArt(), fit(DONE_BOX), DONE_BOX)}</div><figcaption><span class="chip lime">Done</span></figcaption></figure>`;
  // Reduce Motion: the tile keeps its place and its size, so the card is as high as with the loop. The start stands over the end.
  if (how === 'still') { const w = STILL * e.box[2] / e.box[3]; return `<figure class="tortile" role="img" aria-label="Tor shows ${e.name}: ${e.start}, then ${e.end}. It works the ${e.muscle.toLowerCase()}."><div class="stack">${svg(e.draw(0), w, e.box)}${ARROW}${svg(e.draw(1), w, e.box)}</div>${chip(e.muscle)}</figure>`; }
  return `<figure class="tortile" role="img" aria-label="Tor shows ${e.name}: ${e.start}, then ${e.end}. It works the ${e.muscle.toLowerCase()}."><div class="art">${svg(e.draw(t), fit(e.box), e.box)}</div>${chip(e.muscle)}</figure>`;
}

const browser = await chromium.launch();
/* The made-up phone of test/browser/phone.mjs, without the test runner. */
async function phone(scale = 2) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const page = await context.newPage();
  page.on('pageerror', e => console.log('error in the page:', e.message));
  await page.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await page.goto('http://localhost/');
  await page.evaluate(({ text, notes }) => {
    addProgram(readProgram(text));
    S.training.notes = notes;
    save();
    document.querySelector('#toast').classList.remove('on');
  }, { text: PROGRAM, notes: NOTES });
  await page.getByRole('button', { name: 'Train', exact: true }).click();
  await page.addStyleTag({ content: TILE_CSS });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
/* The open card of an exercise, with `sets` of its sets ticked, and Tor's tile on it. Returns the page. */
async function card(key, { sets = 1, how = 'moving', t = 0, scale = 2 } = {}) {
  const page = await phone(scale), name = EXERCISES[key].name;
  const open = page.locator('#app .ex', { has: page.getByRole('heading', { name, exact: true }) });
  if (!await open.count()) await page.locator('#app button[data-a="trOpenEx"]', { hasText: name }).click();
  await open.waitFor();
  const warm = page.getByRole('button', { name: new RegExp(`^Done, ${name} warm-up set \\d$`) });
  while (sets && await warm.count()) await warm.first().click();
  for (let i = 1; i <= sets; i++) {
    await page.getByRole('button', { name: new RegExp(`^(Done(, start rest)?, ${name} set ${i}|${name} set ${i} done)$`) }).first().click();
    const skip = page.getByRole('button', { name: 'Skip rest' });
    if (await skip.count()) await skip.click();
  }
  if (!await open.count()) await page.locator('#app button[data-a="trOpenEx"]', { hasText: name }).click(); // done: open it again
  const before = await page.evaluate(() => Math.round(document.querySelector('#app .ex').getBoundingClientRect().height));
  await page.evaluate(({ html }) => {
    document.querySelector('#toast').classList.remove('on');
    const ex = document.querySelector('#app .ex'), head = ex.querySelector('.exhead'), sets = ex.querySelector('.trsets');
    const own = ex.querySelector('.torrow'); // the app draws Tor itself since it was built: its tile comes off first
    if (own) own.replaceWith(...own.querySelector('.tortext').children);
    const row = document.createElement('div'), text = document.createElement('div');
    row.className = 'torrow'; text.className = 'tortext';
    for (let el = head.nextElementSibling; el && el !== sets; el = head.nextElementSibling) text.append(el);
    row.append(text); row.insertAdjacentHTML('beforeend', html); head.after(row);
  }, { html: tileHTML(key, how, t) });
  await page.evaluate(() => scrollTo(0, 0));
  // the lime button must stay on screen, above the tab bar
  const at = await page.evaluate(() => {
    const bottom = el => el && Math.round(el.getBoundingClientRect().bottom), top = el => Math.round(el.getBoundingClientRect().top);
    const tile = document.querySelector('.tortile').getBoundingClientRect();
    return { button: bottom(document.querySelector('#app .ex .trgo')), tabs: top(document.querySelector('nav')), card: Math.round(document.querySelector('#app .ex').getBoundingClientRect().height), tile: [tile.width, tile.height].map(Math.round).join(' by ') };
  });
  console.log(`${name}, ${how}: the button ends at ${at.button}, the tab bar starts at ${at.tabs}; the card is ${at.card} high, ${at.card - before} more than today, the tile ${at.tile}`);
  if (at.button > at.tabs) throw new Error('the lime button is under the tab bar');
  return page;
}
const close = page => page.context().close();


/* A sheet: a page of pictures and words in the look's type, saved as one picture. */
const font = f => `url(data:font/woff2;base64,${readFileSync(`${ROOT}fonts/${f}`).toString('base64')}) format("woff2")`;
const SHEET_CSS = `
:root{--ink:#14102B;--white:#FFFFFF;--pink:#FF9BDD;--lime:#C6F432;--lilac:#B5A1FF;--sun:#FFC736} /* the drawings' colours */
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}
@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
*{box-sizing:border-box;margin:0}
body{font:16px/1.4 "DM Sans",sans-serif;color:#14102B;background:#FBF7FF;padding:28px 32px 32px}
h1{font:800 36px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}
h2{font:800 22px/1.15 "Bricolage Grotesque";letter-spacing:-.01em}
.lead{margin:6px 0 22px;max-width:75ch;color:#4A4563}
.row{display:flex;gap:28px;align-items:flex-start}
.phone{width:394px;border:2px solid #14102B;border-radius:34px;overflow:hidden;line-height:0;background:#fff}
.phone img{width:390px}
.cap{margin:0 0 10px;min-height:68px}.cap b{display:block}.cap span{color:#4A4563}
.tile{display:inline-block;border:2px solid #14102B;border-radius:14px;background:${LILAC};overflow:hidden;line-height:0;flex:none}
.tile.big{border-radius:22px}
.chip{display:inline-block;font-size:14px;font-weight:700;line-height:16px;padding:1px 8px;border:2px solid #14102B;border-radius:999px;background:#FF9BDD}
.ex{margin-top:26px}.ex h2{margin-bottom:10px;display:flex;gap:10px;align-items:center}
.pose p{margin-top:6px}.pose b{display:block}
.real{align-self:flex-end}`;
async function sheet(name, width, html) {
  const page = await browser.newPage({ viewport: { width, height: 600 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${SHEET_CSS}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: OUT + name, fullPage: true });
  await page.close();
  console.log(name);
}
const shot = async page => { const png = await page.screenshot(); await close(page); return `data:image/png;base64,${png.toString('base64')}`; };
const framed = (src, title, sub) => `<div><p class="cap"><b>${title}</b><span>${sub}</span></p><div class="phone"><img src="${src}"></div></div>`;
const tile = (art, width, box, big) => `<span class="tile${big ? ' big' : ''}">${svg(art, width, box)}</span>`;

if (want('01')) {
  const shots = [];
  for (const [key, opts] of [['bench', { t: 0 }], ['squat', { t: 1 }], ['pulldown', { t: 1, sets: 2 }]]) shots.push([key, await shot(await card(key, opts))]);
  await sheet('01-three-cards.png', 1330, `<h1>Tor does the exercise on the open card</h1>
<p class="lead">Train on an iPhone, 390 points wide. Tor moves through one rep, slowly; these are stills. The numbers and notes are made up.</p>
<div class="row">${shots.map(([key, src], i) => framed(src, EXERCISES[key].name, ['Set 2 is next. Tor is at the start: the bar at the chest.', 'Set 2 is next. Tor is at the end: thighs level.', 'The fullest card: a flag, two warm-up sets, the last set next.'][i])).join('')}</div>`);
}

if (want('02')) {
  const pose = (e, t) => `<div class="pose">${tile(e.draw(t), 330, e.box, true)}<p><b>${t ? 'End' : 'Start'}</b>${t ? e.end : e.start}</p></div>`;
  const one = e => `<div class="ex"><h2>${e.name} <span class="chip">${e.muscle}</span></h2><div class="row">${pose(e, 0)}${pose(e, 1)}
<div class="pose real"><div class="row" style="gap:10px">${tile(e.draw(0), fit(e.box), e.box)}${tile(e.draw(1), fit(e.box), e.box)}</div><p><b>At real size</b>As on the card, ${ART} points high.</p>
<p style="max-width:26ch;color:#4A4563">${e.how}</p></div></div></div>`;
  await sheet('02-both-poses.png', 1060, `<h1>Both poses of each exercise</h1>
<p class="lead">The start and the end of one rep. The white arrow is the way of the bar. The white dot is the joint that bends. The pink muscle fibre is the muscle that works, and the chip says its name.</p>
${FIRST.map(one).join('')}`);
}

if (want('03')) {
  const still = await shot(await card('bench', { how: 'still' })), full = await shot(await card('pulldown', { how: 'still', sets: 2 })), over = await shot(await card('squat', { sets: 3, how: 'done' }));
  const moving = await shot(await card('pulldown', { t: 0, sets: 0 }));
  await sheet('03-other-states.png', 1760, `<h1>Reduce Motion, sets done, and before the first set</h1>
<p class="lead">The same card in other states. Where a set is left, the lime button stays on screen.</p>
<div class="row">${framed(still, 'With Reduce Motion', 'Nothing moves. The start stands over the end, in the same tile.')}${framed(full, 'With Reduce Motion, the fullest card', 'A flag, two warm-up sets, the last set next. The button is still on screen.')}${framed(over, 'The sets are done', 'A done exercise, opened again from Done. Tor flexes and stands still.')}${framed(moving, 'Before the first set', 'The first warm-up set is next. Tor is at the start: the bar overhead.')}</div>`);
}

/* One rep as a GIF: 3 seconds, `rate` pictures a second. html(t, back) is the page at t; back is true on the way back. */
async function gif(name, html, width, height, rate = 20) {
  const dir = mkdtempSync(tmpdir() + '/tor-'), page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }), count = 3 * rate;
  for (let i = 0; i < count; i++) {
    await page.setContent(`<!doctype html><style>${SHEET_CSS}body{padding:0;background:#fff}.row{gap:16px;padding:12px}</style>${html(rep(i / count), onWayBack(i / count))}`);
    await page.screenshot({ path: `${dir}/${String(i).padStart(2, '0')}.png` });
  }
  await page.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(rate), '-i', `${dir}/%02d.png`, '-filter_complex', 'split[a][b];[a]palettegen=max_colors=32[p];[b][p]paletteuse=dither=none', '-loop', '0', OUT + name]);
  rmSync(dir, { recursive: true });
  console.log(name);
}
/* A loop for each drawing, in gifs/, at twice its size on the card. */
mkdirSync(OUT + 'gifs', { recursive: true });
for (const [key, e] of Object.entries(EXERCISES)) {
  if (want('gifs') || `gifs/${key}`.startsWith(only)) await gif(`gifs/${key}.gif`, (t, back) => `<div class="row">${tile(e.draw(t, { back }), 2 * fit(e.box), e.box, true)}</div>`, Math.round(2 * fit(e.box)) + 28, Math.round(2 * fit(e.box) * e.box[3] / e.box[2]) + 28, 15);
}
if (want('05')) await gif('05-at-real-size.gif', t => `<div class="row">${FIRST.map(e => tile(e.draw(t), fit(e.box), e.box)).join('')}</div>`, 3 * TILE + 56, ART + 28);

/* Every drawing on one sheet, at its size on the card: the start, the end, the muscle and the name a gym uses. */
if (want('06')) {
  const cell = e => `<div class="cell"><div class="pair">${tile(e.draw(0), fit(e.box), e.box)}${tile(e.draw(1), fit(e.box), e.box)}</div>
<p><b>${e.name}</b> <span class="chip">${e.muscle}</span></p><p class="how">${e.start} &rarr; ${e.end}</p></div>`;
  await sheet('06-every-exercise.png', 1340, `<style>.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:22px 18px;margin:12px 0 30px}.pair{display:flex;gap:4px}
.cell p{margin-top:5px;font-size:14px;line-height:1.3}.cell .how{color:#4A4563;margin-top:2px}.cell .chip{font-size:12px;padding:0 7px;vertical-align:1px}</style>
<h1>Tor does every exercise</h1>
<p class="lead">${Object.keys(EXERCISES).length} drawings, each at its size on the card: the start of a rep on the left, the end on the right. The pink muscle fibre is the muscle that works, and the chip says its name. The white arrow is the way of the weight. The white dot is the joint that bends.</p>
${GROUPS.map(([title, group]) => `<h2>${title}</h2><div class="grid">${Object.keys(group).map(key => cell(EXERCISES[key])).join('')}</div>`).join('')}`);
}
/* The page that shows every loop: gifs/README.md. */
if (want('gifs') || want('06')) {
  const rows = group => { const keys = Object.keys(group), out = []; for (let i = 0; i < keys.length; i += 4) { const four = keys.slice(i, i + 4); out.push(`| ${four.map(k => `![${EXERCISES[k].name}](${k}.gif)`).join(' | ')} |`, `| ${four.map(k => `**${EXERCISES[k].name}**<br>${EXERCISES[k].muscle}`).join(' | ')} |`); } return out; };
  writeFileSync(OUT + 'gifs/README.md', `# Tor does every exercise, moving\n\nOne rep of each drawing, 3 seconds, at twice its size on the card. Made by \`../source/draw.mjs gifs\`.\n\n`
    + GROUPS.map(([title, group]) => `## ${title}\n\n| | | | |\n| --- | --- | --- | --- |\n${rows(group).join('\n')}\n`).join('\n'));
}

await browser.close();
