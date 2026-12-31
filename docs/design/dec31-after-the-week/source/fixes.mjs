// The five fixes of docs/design/dec31-after-the-week/README.md, each beside today's screen. Made-up numbers only.
//
//   node docs/design/dec31-after-the-week/source/fixes.mjs <watch now> <watch after>      every picture
//   node docs/design/dec31-after-the-week/source/fixes.mjs <watch now> <watch after> 02   only the pictures that start with 02
//
// iPhone: "Today" is the app itself, opened from this repo in WebKit on the made-up phone of test/browser. "The fix" is
// the same screen with the change made on the open page, by the functions below. Nothing here changes the app.
// Watch: "Today" is drawn by watch.sh from the app's own views, and "The fix" by watch.sh with AFTER=1.
// Needs the Playwright of test/browser (1.66.1) with its WebKit and Chromium, and pngquant 3.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../../../', import.meta.url);
const { webkit, chromium } = createRequire(new URL('test/browser/', ROOT))('playwright');
const { bodyPhone } = await import(new URL('test/browser/phone.mjs', ROOT));
const B = await import(new URL('test/browser/made-up-body.mjs', ROOT));
const OUT = fileURLToPath(new URL('../', import.meta.url));
const [WATCH_NOW, WATCH_AFTER] = process.argv.slice(2, 4).map(f => resolve(f) + '/');
const only = process.argv[4] || '';
const TEMP = mkdtempSync(join(tmpdir(), 'mtor-fixes-'));
const TODAY = '2030-01-15';

const fonts = fileURLToPath(new URL('fonts/', ROOT));
const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("file://${fonts}${file}.woff2")}`;
const CSS = `
${face('DM Sans', 400, 'dm-sans-latin-400')}${face('DM Sans', 500, 'dm-sans-latin-500')}${face('DM Sans', 700, 'dm-sans-latin-700')}
${face('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800')}
*{box-sizing:border-box;margin:0}
body{font:16px/1.4 "DM Sans";color:#14102B;background:#EDE6FB}
#b{display:inline-block;padding:28px 28px 32px;background:#EDE6FB}
h1{font:800 34px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;max-width:1100px}
h1+p{font-size:20px;margin:8px 0 22px;max-width:1000px}
h2{font:700 18px/1.3 "DM Sans";margin-bottom:8px}
.row{display:flex;flex-wrap:wrap;gap:30px 34px;align-items:flex-start}
.pair{display:flex;gap:10px;align-items:flex-start}
figcaption{font-weight:700;margin-bottom:8px;display:flex;gap:8px;align-items:center;max-width:var(--w)}
.tag{flex:none;font-size:14px;font-weight:700;border:2px solid #14102B;border-radius:999px;padding:1px 10px;background:#fff}
.tag.after{background:#C6F432}
img{display:block;border:2px solid #14102B;border-radius:18px;background:#FBF7FF}
.watch img{border:0;border-radius:0;background:none}
.note{max-width:var(--w);margin-top:8px;color:#4A4563}
`;

const browser = await webkit.launch();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
// The made-up iPhone at noon, or at `time`. `grow`: the largest text, 1.2 times.
async function open({ time = '12:00', grow } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
  const phone = await bodyPhone(context, { at: `${TODAY}T${time}:00` });
  if (grow) await phone.page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '23px'; });
  // The pictures are parts of a page, so the tab bar, which floats over it, is left out.
  await phone.page.addStyleTag({ content: 'nav,#rest{display:none!important}' });
  await phone.page.waitForTimeout(150);
  return { ...phone, context };
}
const colours = (page, card, load) => page.evaluate(([card, load]) => { S.settings.cardColour = card; S.settings.loadColour = load; save(); render(); }, [card, load]);

let taken = 0;
// The page from the top of `from` to the end of `to`, or from its top to `to` points.
async function shot(page, from, to) {
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); window.scrollTo(0, 0); return document.fonts.ready; });
  await page.waitForTimeout(120);
  const edge = (sel, end) => typeof sel === 'number' ? sel : page.evaluate(([sel, end]) => {
    const box = [...document.querySelectorAll(sel.replace(/@\d+$/, ''))][+(sel.match(/@(\d+)$/) || [0, 0])[1]].getBoundingClientRect();
    return Math.round((end ? box.bottom + 14 : box.top - 12) + scrollY);
  }, [sel, end]);
  const [y0, y1] = [Math.max(0, await edge(from, false)), await edge(to, true)];
  const file = join(TEMP, `shot-${++taken}.png`);
  await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: y0, width: 390, height: y1 - y0 } });
  return file;
}

// One picture: the pairs of a fix in a row, each "Today" beside "The fix".
async function board(name, title, line, pairs, { wide = 300 } = {}) {
  const fig = (tag, file, words, w) => `<figure${w ? ' class="watch"' : ''} style="--w:${w || wide}px"><figcaption><span class="tag ${tag === 'The fix' ? 'after' : ''}">${tag}</span>${words}</figcaption><img width="${w || wide}" src="file://${file}"></figure>`;
  const html = `<meta charset="utf-8"><style>${CSS}</style><div id="b"><h1>${title}</h1><p>${line}</p><div class="row">`
    + pairs.map(p => `<div><h2>${p.name}</h2><div class="pair">${fig('Today', p.now, '', p.watch) + fig('The fix', p.after, '', p.watch)}</div>${p.note ? `<p class="note" style="--w:${2 * (p.watch || wide) + 10}px">${p.note}</p>` : ''}</div>`).join('') + '</div></div>';
  const file = join(TEMP, name + '.html');
  writeFileSync(file, html);
  const chrome = await chromium.launch();
  const page = await chrome.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('file://' + file);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  await page.locator('#b').screenshot({ path: OUT + name + '.png' });
  await chrome.close();
  execFileSync('pngquant', ['--force', '--skip-if-larger', '--output', OUT + name + '.png', '256', OUT + name + '.png'], { stdio: 'inherit' });
  console.log(name, Math.round(statSync(OUT + name + '.png').size / 1024) + ' KB');
}
const want = name => name.startsWith(only);

// ---------- 1. a workout's page says its zones once ----------
// The chart's bands carry their numbers, so the key under it goes. A zone with no minutes has no row: one line names them.
const zonesOnce = () => {
  document.querySelector('#app .legend.zkey').remove();
  const rows = [...document.querySelectorAll('#app .zoned .rsum')], none = rows.filter(r => r.querySelector('b').textContent.trim() === '0 min');
  const names = none.map(r => r.querySelector('span').textContent.match(/Zone (\d)/)[1]);
  none.forEach(r => r.remove());
  if (!names.length) return;
  const said = names.length === 1 ? `Zone ${names[0]}` : `Zones ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  const line = document.createElement('div');
  line.className = 'rsum';
  line.innerHTML = `<span style="color:var(--muted)">No minutes in ${said}</span>`;
  [...document.querySelectorAll('#app .zoned .rsum')].at(-1).after(line);
};
async function workout(index, opts) {
  const p = await open(opts);
  await p.answer(B.bodyDay(TODAY));
  await p.page.locator('.tday button.row').nth(index).click();
  await p.page.waitForTimeout(150);
  await p.answerWorkout(B.bodyWorkout(B.bodyDay(TODAY), p.workouts.at(-1).replace(' ' + TODAY, '')));
  const now = await shot(p.page, '#app .card@1', '#app .card@2');
  await p.page.evaluate(zonesOnce);
  const after = await shot(p.page, '#app .card@1', '#app .card@2');
  await p.context.close();
  return { now, after };
}
if (want('01')) {
  await board('01-zones-once', 'A workout’s page says its zones once',
    'Today the zones are numbered on the chart, again in a key under it, again on the bar, and then listed in five rows, also the ones with no minutes.', [
      { name: 'A walk', ...await workout(0), note: 'The key under the chart goes: the bands carry their numbers. Zones 4 and 5 had no minutes, so they share one line. About 100 points shorter.' },
      { name: 'Weights, at the largest text', ...await workout(1, { grow: true }), note: 'One zone had no minutes. The bar and the rows that are left are unchanged.' },
    ]);
}

// ---------- 2. Load's and Sleep's charts take the colour of their cell ----------
// Load: the colour chosen in Settings, its pale one under the line, and the cell's red over the aim. Sleep: its blue.
const cellColours = score => {
  const own = score === 'sleep' ? ['sleep-blue', 'sleep-blue'] : [CELL_LOADS[cellPick.load], CELL_LOADS[cellPick.load] + '-pale'];
  const style = document.createElement('style');
  style.textContent = `#app .rchart rect.bar,#app .rchart circle.dot,#app .loadbar .sofar{fill:var(--${own[0]});background:var(--${own[0]})}
    #app .rchart path.area{fill:${score === 'sleep' ? 'var(--sleep-blue)' : `var(--${own[1]})`}}
    #app .rchart rect.over,#app .legend i.over{fill:var(--red);background:var(--red)}`;
  document.head.append(style);
};
// Only the cards with a chart, so that both charts fit one picture.
const chartsOnly = keep => [...document.querySelectorAll('#app .card, #app button.row.card, #app .rmore')].forEach(c => {
  if (!keep.some(word => c.textContent.includes(word))) c.style.display = 'none';
});
async function loadPage(card, load) {
  const p = await open();
  await colours(p.page, card, load);
  await p.answer(B.loadDay(TODAY));
  await p.page.locator('.cell .ccol').nth(2).click();
  await p.page.waitForTimeout(150);
  await p.answerLoad(B.bodyLoad(TODAY, B.loadDay(TODAY)));
  await p.page.evaluate(chartsOnly, ['Today so far', 'How it has moved']);
  const end = () => p.page.evaluate(() => Math.round([...document.querySelectorAll('#app .card')].filter(c => c.checkVisibility()).at(-1).getBoundingClientRect().bottom + scrollY + 14));
  const now = await shot(p.page, 0, await end());
  await p.page.evaluate(cellColours, 'load');
  const after = await shot(p.page, 0, await end());
  await p.context.close();
  return { now, after };
}
async function sleepPage(card) {
  const p = await open();
  await colours(p.page, card, 'grape');
  await p.answer(B.sleepDay(TODAY));
  await p.page.locator('.cell .ccol').nth(0).click();
  await p.page.waitForTimeout(150);
  await p.answerSleep(B.bodySleep(TODAY, B.sleepDay(TODAY)));
  await p.answerMoved(B.bodyMoved(TODAY, 'sleep'));
  await p.page.evaluate(chartsOnly, ['How it has moved']);
  const end = () => p.page.evaluate(() => Math.round([...document.querySelectorAll('#app .card')].filter(c => c.checkVisibility()).at(-1).getBoundingClientRect().bottom + scrollY + 14));
  const now = await shot(p.page, 0, await end());
  await p.page.evaluate(cellColours, 'sleep');
  const after = await shot(p.page, 0, await end());
  await p.context.close();
  return { now, after };
}
if (want('02')) {
  await board('02-charts-in-the-cell-colour', 'Load’s and Sleep’s charts take the colour of their cell',
    'The cell at the top has the colour chosen in Settings. Every chart under it is still pink, and a day over the aim is coral where the cell is red.', [
      { name: 'Load, Grape on Night blue', ...await loadPage('night', 'grape'), note: 'The line and the bars take Load’s colour. Over the aim is the cell’s red, in the bars and in the key. Only the cards with a chart are shown.' },
      { name: 'Load, Jade on Soft light', ...await loadPage('soft', 'jade'), note: 'A change of colour in Settings now reaches the charts too.' },
      { name: 'Sleep, on Night blue', ...await sleepPage('night'), note: 'Sleep’s bars take Sleep’s blue.' },
    ], { wide: 250 });
}

// ---------- 3. focus mode fills the hole beside Tor ----------
// When only "Last time" stands beside the tile, the target moves up beside it. "none yet" is said once.
const besideTor = () => {
  const row = document.querySelector('#app .torrow'), words = row.querySelector('.tortext'), target = row.nextElementSibling;
  if (target?.tagName !== 'P') return;
  const last = [...words.children].at(-1);
  if (/^No history yet/.test(target.textContent.trim()) && /Last time: none yet/.test(last.textContent)) last.remove();
  if (words.children.length <= 1) words.append(target); // a flag, a note or a technique line already fills the place
};
// The made-up program of the text-size walk: three exercises that have a drawing, the first with a long note.
const TOR = JSON.stringify({
  format: 'fuel-program', version: 1, block: 'made-up-tor', name: 'Made-up block', unit: 'lb',
  exercises: { curl: { name: 'Seated leg curl' }, press: { name: 'Seated dumbbell shoulder press' }, row: { name: 'Chest-supported dumbbell row' } },
  rules: { steady: { kind: 'reps', text: 'Add reps only.' } },
  cycles: [{ plan: 'usual' }],
  plans: { usual: [{ name: 'Made-up day', slots: [
    { exercise: 'curl', sets: 3, reps: '10-12', rule: 'steady', flag: 'Easy on the left knee', superset: 'A', technique: 'Slow lowering: three seconds on the way back.' },
    { exercise: 'press', sets: 3, reps: '8-10', rule: 'steady', superset: 'A' },
    { exercise: 'row', sets: 3, reps: '8-10', rule: 'steady' }] }] },
});
async function tor(slot, opts) {
  const p = await open(opts);
  await p.page.evaluate(text => {
    addProgram(readProgram(text));
    S.training.current = 'made-up-tor';
    S.training.notes = { curl: 'Pad just above the ankles. Pointed toes.' };
    save();
    A.tab({ t: 'train' });
    document.querySelector('#toast').classList.remove('on');
  }, TOR);
  await p.page.evaluate(s => { A.focusOn(); ui.focus = { s }; render(); }, slot);
  const now = await shot(p.page, 0, '#app .btn.pri');
  await p.page.evaluate(besideTor);
  const after = await shot(p.page, 0, '#app .btn.pri');
  await p.context.close();
  return { now, after };
}
if (want('03')) {
  await board('03-beside-tor', 'Focus mode fills the hole beside Tor',
    'With no note, only “Last time” stands beside Tor. The target waits under him, so half the row is empty and the lime button sits lower.', [
      { name: 'No history yet', ...await tor(2), note: 'The target stands beside Tor. “Last time: none yet” goes: the target already says “No history yet.” About 40 points shorter.' },
      { name: 'The same, at the largest text', ...await tor(2, { grow: true }), note: 'About 50 points shorter at 1.2 times.' },
      { name: 'A flag, a note and a technique line', ...await tor(0), note: 'The words beside Tor are already as tall as he is, so the target stays under him. Only “Last time: none yet” goes.' },
    ], { wide: 250 });
}

// ---------- 4. Today says "nothing yet" once ----------
// With no reading in, one line stands for the nine rows of dashes. In the first week the heading says "no usual yet" once.
const sayOnce = () => {
  const box = document.querySelector('#app .tcells'), rows = [...box.querySelectorAll('.row.hread')];
  const nights = (document.querySelector('#app .csub')?.textContent.match(/(\d+) (?:are|is) in/) || [])[1];
  if (rows.every(r => r.querySelector('.val b').textContent.trim() === '––')) {
    box.querySelector('h2').textContent = 'Health today';
    box.querySelector('.textbtn').remove();
    box.querySelector('.card').innerHTML = '<p class="note" style="margin:0;padding:4px 0">No readings from Apple Health yet today.</p>';
    return;
  }
  box.querySelectorAll('.chip').forEach(c => { if (c.textContent.trim() === 'No usual yet') c.remove(); });
  box.querySelector('h2').textContent = 'Health today';
  const line = document.createElement('p');
  line.className = 'note';
  line.style.margin = '-4px 0 10px';
  line.textContent = `No usual yet: ${nights} of 7 nights are in.`;
  box.querySelector('.hhead').after(line);
};
async function today(day, card, opts) {
  const p = await open(opts);
  await colours(p.page, card, 'grape');
  await p.answer(day);
  const now = await shot(p.page, 0, '#app .tcells');
  await p.page.evaluate(sayOnce);
  const after = await shot(p.page, 0, '#app .tcells');
  await p.context.close();
  return { now, after };
}
if (want('04')) {
  await board('04-nothing-yet-once', 'Today says “nothing yet” once',
    'Before the readings are in, Health today is nine rows of dashes. In the first week it is nine chips that all say “No usual yet”.', [
      { name: 'No readings yet, Night blue', ...await today(B.emptyDay(TODAY), 'night'), note: 'One line stands for the nine rows. The rows come back with the first reading.' },
      { name: 'The first week, Soft light', ...await today(B.learningDay(TODAY), 'soft'), note: 'The heading says it once. Each row keeps its number and opens its page.' },
    ], { wide: 250 });
}

// ---------- 5. the watch says whose aim it is ----------
if (want('05')) {
  const pair = (file, name, note) => ({ name, now: WATCH_NOW + file, after: WATCH_AFTER + file, watch: 211, note });
  await board('05-watch-load-aim', 'The watch says whose aim it is',
    '“Aim 11.5 to 14.5” stands under Sleep, at the left, and names no score. On the iPhone and the widgets the aim is under Load.', [
      pair('01-body.png', 'Body, Light', '“Load aim 11.5 to 14.5”. The line keeps its place and its size.'),
      pair('04-body-rest.png', 'A rest day', '“Load aim under 10.5”.'),
      pair('40-body-black.png', 'Body, Black', 'The same in the Black look.'),
    ]);
}
await browser.close();
