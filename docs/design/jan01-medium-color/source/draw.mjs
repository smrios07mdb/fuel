// The pictures of docs/design/jan01-medium-color/README.md. Made-up numbers only.
//
//   node docs/design/jan01-medium-color/source/draw.mjs        every picture
//   node docs/design/jan01-medium-color/source/draw.mjs 4      only the pictures that start with 4
//
// Today's card and the charts are the app itself, opened from this repo in WebKit on the made-up phone of test/browser,
// with each choice made on the open page by medium.js. The single cells, the widgets and the watch are drawn with the
// page's own cell shapes. Nothing here changes the app.
// Needs the Playwright of test/browser (1.66.1) with its WebKit, and pngquant 3.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../../../', import.meta.url);
const HERE = fileURLToPath(new URL('./', import.meta.url));
const OUT = fileURLToPath(new URL('../', import.meta.url));
const { webkit } = createRequire(new URL('test/browser/', ROOT))('playwright');
const { bodyPhone } = await import(new URL('test/browser/phone.mjs', ROOT));
const B = await import(new URL('test/browser/made-up-body.mjs', ROOT));
const only = process.argv[2] || '';
const want = name => name.startsWith(only);
const TODAY = '2030-01-15';

// The made-up days. Sleep 84, 52 and 28 and ATP 72, 48 and 31 are good, medium and bad.
const WEEK = B.atpDays(TODAY, [58, 50, 44, 31, 64, 55, 72], 'ATP dipped after two hard days and was back by Tuesday.');
const day = (more = {}) => B.bodyDay(TODAY, { week: WEEK, ...more });
const sleepMid = { sleep: 52, asleep: 370 * 60 }, sleepBad = { sleep: 28, asleep: 290 * 60 };
const torMid = { ready: 48, band: 'Ease off', loadFrom: 8.5, loadTo: 11.5, load: 4.2, readyDiff: -15, trend: 'falling', workouts: B.bodyDay(TODAY).workouts.slice(0, 1) };
const torBad = { ready: 31, band: 'Rest', loadFrom: 0, loadTo: 10.5, load: 3.4, readyDiff: -32, trend: 'falling', workouts: B.bodyDay(TODAY).workouts.slice(0, 1) };
const DAYS = {
  good: day(), medium: day({ ...sleepMid, ...torMid }), bad: day({ ...sleepBad, ...torBad }),
  sleepMid: day(sleepMid), torMid: day(torMid),
};
const FIVE = [['good', 'All good: Sleep 84, ATP 72'], ['medium', 'Both medium: Sleep 52, ATP 48'], ['bad', 'Both bad: Sleep 28, ATP 31'],
  ['sleepMid', 'Medium Sleep beside a good ATP'], ['torMid', 'Good Sleep beside a medium ATP']];
const NAMES = { now: 'Today: orange', 1: '1. Each fades its own color: pale lime and pale blue', 2: '2. Both in one faded green', 3: '3. Half full: each keeps its color, from the middle down' };

const browser = await webkit.launch();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
const phone = await bodyPhone(context, { at: `${TODAY}T14:10:00` });
const { page } = phone;
const problems = [];
page.on('pageerror', e => problems.push(`error in the page: ${e.message}`));
await page.addScriptTag({ path: HERE + 'medium.js' });
await page.addStyleTag({ content: 'nav,#rest,#toast{display:none!important}' });
await phone.answer(DAYS.good);
await page.evaluate(() => document.fonts.ready);

// Today's scores card, as the app draws it for `day` in `choice`: its own markup, carried into a sheet
const todayCard = (choice, day, { card = 'night', load = 'grape', clear = false } = {}) => page.evaluate(([choice, text, card, load, clear]) => {
  unstage(); setMedium(choice, clear);
  S.settings.cardColour = card; S.settings.loadColour = load;
  window.fuelBody(text);
  const el = document.querySelector('#app .cell');
  if (!el) throw new Error('no scores card on Today');
  return inChoice(choice, `<div class="real">${el.outerHTML}</div>`);
}, [choice, JSON.stringify(day), card, load, clear]);

// One sheet: its heading, a line, and rows. A row is {head, html} or {head, figs: [[says, html, note]]}.
async function sheet(name, title, line, rows, viewport = 2900) {
  await page.setViewportSize({ width: viewport, height: 1200 });
  await page.evaluate(([title, line, rows]) => stage(title, line, rows.map(r => `${r.head ? `<h2>${r.head}</h2>` : ''}${r.html || `<div class="mrow">${r.figs.map(f => mFig(...f)).join('')}</div>`}${r.note ? `<p class="mnote">${r.note}</p>` : ''}`).join('')), [title, line, rows]);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const file = OUT + name + '.png';
  await page.locator('#stage').screenshot({ path: file });
  await page.evaluate(() => unstage());
  await page.setViewportSize({ width: 390, height: 844 });
  execFileSync('pngquant', ['--force', '--skip-if-larger', '--quality=70-95', '--output', file, file], { stdio: 'inherit' });
  console.log('drew', name);
}
const REC = '<span class="tag">Recommended</span>';
const fiveCards = async (choice, options) => { const figs = []; for (const [d, says] of FIVE) figs.push([says, await todayCard(choice, DAYS[d], options)]); return figs; };

/* ---------- Today's card ---------- */
if (want('0')) await sheet('0-orange-today', 'Today: medium is orange', 'Today’s card on Night blue, as the app draws it now. A medium Sleep or ATP is orange, and the bar under Sleep is orange too.', [
  { figs: await fiveCards('now') },
]);
if (want('1')) await sheet('1-three-choices', 'Three choices for a medium Sleep and ATP', 'Today’s card on Night blue. Good and bad stay as they are: blue, lime and red. Only the medium level changes. Load is as it is.', [
  { head: NAMES[1], figs: await fiveCards(1) },
  { head: NAMES[2], figs: await fiveCards(2) },
  { head: NAMES[3], figs: await fiveCards(3) },
  { head: NAMES.now, figs: await fiveCards('now') },
]);

const ALL = ['now', 1, 2, 3];
// HTML made on the open page by medium.js, inside the colours of `choice`. `make` is an expression of that file's names
const made = (choice, make, { clear = false, more = '' } = {}) => page.evaluate(([choice, make, clear, more]) => { setMedium(choice, clear); return inChoice(choice, (0, eval)(make), more); }, [choice, make, clear, more]);
const rowOf = async (choice, parts) => { const figs = []; for (const [says, make, note] of parts) figs.push([says, typeof make === 'string' ? await made(choice, make) : await make(choice), note]); return figs; };
const perChoice = async (parts, mark) => { const rows = []; for (const c of ALL) rows.push({ head: NAMES[c] + (String(c) === mark ? ' ' + REC : ''), figs: await rowOf(c, parts) }); return rows; };

/* ---------- the charts, where Tor is 26 wide ---------- */
const MARKS = [[58, 8.6], [50, 14.8, true], [44, 16.2, true], [31, 4.6], [64, 6.8], [55, 11.1, true], [72, 12.6, true]]
  .map(([ready, load, lift], i) => ({ k: `2030-01-${String(9 + i).padStart(2, '0')}`, ready, load, band: ready >= 57 ? 'Go' : ready >= 37 ? 'Ease off' : 'Rest', ...(lift && { lift }) }));
const grab = (choice, sel) => page.evaluate(([choice, sel]) => { const el = document.querySelector(sel); if (!el) throw new Error('nothing at ' + sel); return inChoice(choice, `<div class="real">${el.outerHTML}</div>`); }, [choice, sel]);
// The chart of the last 7 days on ATP opened, and the month of the week view, as the app draws them
async function charts(choice) {
  await todayCard(choice, DAYS.good);
  await page.locator('#app [data-a=readyOpen]').click();
  await page.waitForTimeout(250);
  const week = await grab(choice, '#app .weekcard');
  await page.locator('#app [data-a=bodyWeekOpen]').first().click();
  await page.waitForTimeout(250);
  await phone.answerWeek(B.bodyWeek(TODAY, { marks: MARKS }));
  await page.locator('#app [data-a=bodySpan]').nth(1).click();
  await page.waitForTimeout(250);
  await phone.answerWeek(B.bodyMonth(TODAY));
  await page.waitForTimeout(250);
  const month = await page.evaluate(choice => { const el = document.querySelector('#app .wkchart').closest('.card'); return inChoice(choice, `<div class="real">${el.outerHTML}</div>`); }, choice);
  await page.locator('#app [data-a=bodyWeekClose]').click();
  await page.locator('#app [data-a=readyClose]').click();
  await page.waitForTimeout(150);
  return { week, month };
}
if (want('2')) {
  const rows = [];
  for (const c of ALL) {
    const { week, month } = await charts(c);
    rows.push({ head: NAMES[c], figs: [
      ['Last 7 days, on ATP opened', week, 'Good, medium, medium, bad, good, medium, good.'],
      ['A month in the week view', month, 'Dots 8 wide, and the key under the chart.'],
      ['Tor at 26, as in the charts, and 3 times as large', await made(c, "strip('paper', torRow(26, { card: 'light', n: '', line: 1.8 }) + SPLIT + torRow(78, { card: 'light', n: '', line: 1.8 }))")],
    ] });
  }
  await sheet('2-small-sizes', 'Where Tor is small: the charts', 'Tor is 26 wide on a white card, with no arms and no number. A dot in a month is 8 wide. This is where a faded color has the least room.', rows);
}

/* ---------- widgets and the watch ---------- */
if (want('3')) await sheet('3-widgets-and-watch', 'The widgets and the watch', 'Drawn with the app’s own cell shapes at the sizes of the built widgets and of the watch Ultra. The Lock Screen and a tinted watch face have one color, so no choice of color shows there.', await perChoice([
  ['Body widget, a medium day', "wBody('medium', 'medium')"],
  ['ATP widget', "wSmall('medium')"],
  ['Watch, Black: a medium day, then good, medium, bad', "`<div class=\"mrow\">${watchBody('black', 'medium', 'medium')}${strip('black', levels(57, { card: 'black', arms: false }), 'tight')}</div>`"],
  ['Watch, Light', "`<div class=\"mrow\">${watchBody('light', 'medium', 'medium')}${strip('paper', levels(57, { card: 'light', arms: false }), 'tight')}</div>`"],
  ['One color: Lock Screen and tinted face', "strip('lock', levels(57, { one: true }), 'tight')"],
]));

/* ---------- red-green eyes ---------- */
if (want('4')) {
  const rows = [];
  for (const c of ALL) {
    const figs = [];
    for (const [says, cls] of [['As it is', ''], ['No green cones (deuteranopia)', 'sim-deutan'], ['No red cones (protanopia)', 'sim-protan']])
      figs.push([says, await made(c, `\`<div class="${cls}">\${strip('night', levels(64, { arms: false }) + SPLIT + torRow(26, { n: '', line: 1.8 }))}</div>\``)]);
    rows.push({ head: NAMES[c], figs });
  }
  await sheet('4-red-green-eyes', 'For eyes that mix up red and green', 'Sleep and Tor at good, medium and bad, then Tor at 26. The second and third columns show what the two common kinds of red-green color blindness see, at full strength.', rows);
}

/* ---------- not switched off, old or missing ---------- */
if (want('5')) {
  const rows = [];
  for (const c of ALL) {
    const figs = [];
    for (const [card, name] of [['night', 'Night blue'], ['soft', 'Soft light'], ['sunshine', 'Sunshine'], ['violet', 'Violet']])
      figs.push([name, await made(c, `strip('${card}', notOff(64, '${card}'))`)]);
    rows.push({ head: NAMES[c], figs });
  }
  await sheet('5-not-off-old-or-missing', 'A medium cell beside an old score and no score', 'An old score is dim with a dim number. No score has a dashed line and two dashes. A medium cell must look like neither, on each of the four cards.', rows);
}

/* ---------- Load's five colours and the four cards ---------- */
if (want('6')) {
  const LOADS = [['grape', 'Grape'], ['jade', 'Jade'], ['spring', 'Spring green'], ['sunny', 'Sunny'], ['turquoise', 'Turquoise']];
  const CARDS = [['night', 'Night blue'], ['soft', 'Soft light'], ['sunshine', 'Sunshine'], ['violet', 'Violet']];
  const noAim = { ...DAYS.medium, loadFrom: undefined, loadTo: undefined };
  const rows = [];
  for (const c of [1, 2, 3]) {
    let cells = '<b></b>' + LOADS.map(l => `<b>${l[1]}, under the aim</b>`).join('') + '<b>No aim: lilac</b>';
    for (const [card, name] of CARDS) {
      cells += `<b>${name}</b>`;
      for (const [load] of LOADS) cells += (await todayCard(c, DAYS.medium, { card, load })).replace('class="real"', 'class="real small"');
      cells += (await todayCard(c, noAim, { card })).replace('class="real"', 'class="real small"');
    }
    rows.push({ head: NAMES[c], html: `<div class="mgrid" style="grid-template-columns:100px repeat(6,auto)">${cells}</div>` });
  }
  await sheet('6-load-and-cards', 'Beside Load’s five colors, on the four cards', 'Today’s card on a medium day, with Load under its aim, where Load is pale with its color rising from the foot. That is the Load a faded cell is most like.', rows);
}

/* ---------- clearer eyes ---------- */
if (want('7')) {
  const eyes = async clear => { const figs = []; for (const c of [1, 2, 3]) figs.push([NAMES[c], await made(c, "strip('night', mSleep('medium', 96) + mTor('medium', 96, { arms: false }) + SPLIT + mSleep('medium', 57) + mTor('medium', 57, { arms: false }) + SPLIT + mTor('good', 26, { arms: false, n: '', line: 1.8 }) + mTor('medium', 26, { arms: false, n: '', line: 1.8 }) + mTor('bad', 26, { arms: false, n: '', line: 1.8 }))", { clear })]); figs.push(['One color, choices 1 and 2', await made(2, "strip('lock', levels(57, { one: true }), 'tight')", { clear })]); figs.push(['One color, choice 3', await made(3, "strip('lock', levels(57, { one: true }), 'tight')", { clear })]); return figs; };
  await sheet('7-clearer-eyes', 'Clearer eyes for medium', 'The half-open eye gets a lid line, wider than the eye. At 96 and 57 wide, then Tor at 26 as good, medium and bad. The two panels on the right are the three levels in one color.', [
    { head: 'The eyes as they are', figs: await eyes(false) },
    { head: 'With a lid line', figs: await eyes(true) },
  ]);
}

/* ---------- the live number ---------- */
if (want('8')) await sheet('8-live-number', 'The live number’s four ranges', 'Charged and Steady keep lime, and Empty keeps red. Low has the medium look. The words are the ranges’ names.', await perChoice([
  ['Today and the widgets, with arms', "strip('night', liveRow(84), 'live')"],
  ['Watch, Black', "strip('black', liveRow(57, { card: 'black', arms: false }), 'tight')"],
  ['Watch, Light', "strip('paper', liveRow(57, { card: 'light', arms: false }), 'tight')"],
  ['One color', "strip('lock', liveRow(57, { one: true }), 'tight')"],
]));

await browser.close();
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1); }
