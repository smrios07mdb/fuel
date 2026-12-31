// The six fixes of docs/design/dec31-after-the-week/README.md, each beside today's screen. Made-up numbers only.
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
// Load: the colour chosen in Settings, and its pale one under the line. What shows today's Load, the dot of "Today so
// far" and the done part of "Aim for Load", has the colour the cell has today: red over the aim, lilac with no aim.
// A day over its aim is the cell's red. Sleep: its blue at every score, also in the bar of its points.
const cellColours = ([score, state]) => {
  const own = CELL_LOADS[cellPick.load], now = state === 'over' ? 'red' : state === 'none' ? 'lilac' : own;
  const style = document.createElement('style');
  style.textContent = score === 'sleep' ? `#app .rchart rect.bar,#app .rchart circle.dot,#app .pts i{fill:var(--sleep-blue);background:var(--sleep-blue)}`
    : `#app .rchart rect.bar{fill:var(--${own})}
    #app .daycurve path.area{fill:var(--${own}-pale)}
    #app .daycurve circle.dot,#app .loadbar .sofar{fill:var(--${now});background:var(--${now})}
    #app .rchart rect.over,#app .legend i.over{fill:var(--red);background:var(--red)}`;
  document.head.append(style);
};
// Only the cards with a chart, so that the charts fit one picture.
const chartsOnly = keep => [...document.querySelectorAll('#app .card, #app button.row.card, #app .rmore')].forEach(c => {
  if (!keep.some(word => c.textContent.includes(word))) c.style.display = 'none';
});
const lastCard = page => page.evaluate(() => Math.round([...document.querySelectorAll('#app .card')].filter(c => c.checkVisibility()).at(-1).getBoundingClientRect().bottom + scrollY + 14));
// Today beside the fix, from the top of the page to the end of the last card left on it.
async function pair(p, how) {
  const now = await shot(p.page, 0, await lastCard(p.page));
  await p.page.evaluate(cellColours, how);
  const after = await shot(p.page, 0, await lastCard(p.page));
  await p.context.close();
  return { now, after };
}
// `over`: a day that went over its aim, 15.8 against 11.5 to 14.5.
async function loadPage(card, load, over) {
  const p = await open();
  await colours(p.page, card, load);
  const day = B.loadDay(TODAY, over ? { load: 15.8 } : {}), reply = B.bodyLoad(TODAY, day);
  if (over) {
    reply.week.marks.at(-1).over = true;
    reply.week.title = 'Over your aim on 3 of the last 7 days.';
  }
  await p.answer(day);
  await p.page.locator('.cell .ccol').nth(2).click();
  await p.page.waitForTimeout(150);
  await p.answerLoad(reply);
  await p.page.evaluate(chartsOnly, ['Today so far', 'How it has moved']);
  return pair(p, ['load', over ? 'over' : '']);
}
// ATP opened: the cell and "Aim for Load", on a day over its aim.
async function atpOpened(card, load) {
  const p = await open();
  await colours(p.page, card, load);
  await p.answer(B.loadDay(TODAY, { load: 15.8 }));
  await p.page.evaluate(() => A.readyOpen());
  await p.page.waitForTimeout(150);
  await p.page.evaluate(() => [...document.querySelectorAll('#app .card')].forEach(c => { if (!c.querySelector('.loadbar')) c.style.display = 'none'; }));
  return pair(p, ['load', 'over']);
}
// `score`: last night's, 80 for a good night and 62 for a medium one.
async function sleepPage(card, score) {
  const p = await open();
  await colours(p.page, card, 'grape');
  const good = B.sleepMorning(TODAY, 'ordinary'), day = score >= 67 ? good.day : B.sleepDay(TODAY);
  await p.answer(day);
  await p.page.locator('.cell .ccol').nth(0).click();
  await p.page.waitForTimeout(150);
  await p.answerSleep(score >= 67 ? good.sleep : B.bodySleep(TODAY, day));
  await p.answerMoved(B.bodyMoved(TODAY, 'sleep'));
  await p.page.locator('#app .openrow summary', { hasText: 'adds up' }).click();
  await p.page.waitForTimeout(150);
  await p.page.evaluate(chartsOnly, ['adds up', 'How it has moved']);
  return pair(p, ['sleep', '']);
}
if (want('02')) {
  await board('02-charts-in-the-cell-colour', 'Load’s and Sleep’s charts take the colour of their score',
    'The cell at the top has its own colour: Load’s is chosen in Settings, Sleep’s is blue. Every chart under it is still pink, and a day over the aim is coral where the cell is red.', [
      { name: 'Load inside its aim, Grape on Night blue', ...await loadPage('night', 'grape'), note: 'The line, its dot and the bars take Load’s colour. A day over its aim is the cell’s red, in the bars and in the key. Only the cards with a chart are shown.' },
      { name: 'Load over its aim, Jade on Soft light', ...await loadPage('soft', 'jade', true), note: 'The cell is red, so the dot is red: it is today’s Load. The area under the line and the days inside their aim keep Jade.' },
      { name: 'ATP opened, over the aim', ...await atpOpened('soft', 'jade'), note: 'The done part of “Aim for Load” is today’s Load too: red over the aim, Load’s colour inside or under it.' },
      { name: 'Sleep, a good night', ...await sleepPage('night', 80), note: 'The bar of the points and the bars of the nights take Sleep’s blue.' },
      { name: 'Sleep, a medium night', ...await sleepPage('night', 62), note: 'The cell is orange for last night’s score. The charts stay blue: the bars are hours asleep, of seven nights, and say nothing of the score.' },
    ], { wide: 250 });
}

// ---------- 3. focus mode fills the hole beside Tor ----------
// When only "Last time" stands beside the tile, the target moves up beside it. "none yet" is said once, in focus mode
// only: the card on Train has no target line and keeps "Last time: none yet".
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
      { name: 'A flag, a note and a technique line', ...await tor(0), note: 'The words beside Tor are already as tall as he is, so the target stays under him. Only “Last time: none yet” goes, in focus mode only.' },
    ], { wide: 250 });
}

// ---------- 4. Today says "nothing yet" once ----------
// A day that was worked out and has no reading: one line stands for the rows of dashes. A day that could not be worked
// out: no rows, since nothing is known. When no row with a number has a usual, the heading says "no usual yet" once.
// The page shows the six rows a new install has; Edit can choose more.
const sayOnce = state => {
  const box = document.querySelector('#app .tcells'), rows = [...box.querySelectorAll('.row.hread')];
  if (state === 'failed') return box.remove();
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
  line.textContent = 'No usual yet.';
  box.querySelector('.hhead').after(line);
};
async function today(day, card, state = '') {
  const p = await open();
  await colours(p.page, card, 'grape');
  await p.answer(day);
  const end = state === 'failed' ? '#app .tlinks' : '#app .tcells';
  const now = await shot(p.page, 0, end);
  await p.page.evaluate(sayOnce, state);
  const after = await shot(p.page, 0, end);
  await p.context.close();
  return { now, after };
}
if (want('04')) {
  await board('04-nothing-yet-once', 'Today says “nothing yet” once',
    'Before the readings are in, every row of Health today is a dash: six rows here. In the first week every row has a chip that says “No usual yet”.', [
      { name: 'No readings yet, Night blue', ...await today(B.emptyDay(TODAY), 'night'), note: 'One line stands for the six rows. The rows come back with the first reading.' },
      { name: 'The first week, Soft light', ...await today(B.learningDay(TODAY), 'soft'), note: 'The heading says it once. Each row keeps its number and opens its page.' },
      { name: 'Today could not be worked out', ...await today({ ok: false, k: TODAY }, 'night', 'failed'), note: 'Nothing is known here, so no line claims that Apple Health is empty. The rows go, and the notice with “Try again” says why.' },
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
// ---------- 6. Last 7 days keeps "ATP" inside its chart ----------
// At the usual text size "ATP" is written 6 points above its chart, so it stands 6 points under the heading where
// "Load" has room. It takes the place it has at the largest text, 6 points lower. Nothing else in the chart moves.
const atpInside = () => document.querySelector('#app .wkchart svg text').setAttribute('y', 14);
async function week(span, reply) {
  const p = await open();
  await p.answer(B.bodyDay(TODAY));
  await p.page.evaluate(() => A.bodyWeekOpen());
  await p.page.evaluate(s => A.bodySpan({ s }), span);
  await p.answerWeek(reply(TODAY));
  const now = await shot(p.page, '#app .card@0', '#app .card@0');
  await p.page.evaluate(atpInside);
  const after = await shot(p.page, '#app .card@0', '#app .card@0');
  await p.context.close();
  return { now, after };
}
if (want('06')) {
  await board('06-atp-in-its-chart', 'Last 7 days keeps “ATP” inside its chart',
    'At the usual text size “ATP” is written 6 points above its chart. It stands close under the heading, where “Load” has room above it.', [
      { name: 'Week', ...await week('week', B.bodyWeek), note: '“ATP” moves 6 points down, to where it stands at the largest text. Nothing else moves, and the card keeps its height.' },
      { name: 'Month', ...await week('month', B.bodyMonth), note: 'The same in a month and in 6 months.' },
    ]);
}
await browser.close();
