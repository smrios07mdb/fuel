// The pictures of docs/design/jan01-half-full-faces/README.md. Made-up numbers only.
//
//   node docs/design/jan01-half-full-faces/source/draw.mjs        every picture
//   node docs/design/jan01-half-full-faces/source/draw.mjs 4      only the pictures that start with 4
//
// Today's card and the charts are the app itself, opened from this repo in WebKit on the made-up phone of test/browser.
// medium.js of docs/design/jan01-medium-color makes the half full cell on the open page, and faces.js beside this file
// the faces. The single cells, the widgets and the watch are drawn with the page's own cell shapes. Nothing here
// changes the app. Needs the Playwright of test/browser (1.66.1) with its WebKit, and pngquant 3.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../../../', import.meta.url);
const HERE = fileURLToPath(new URL('./', import.meta.url));
const OUT = fileURLToPath(new URL('../', import.meta.url));
const MEDIUM_JS = fileURLToPath(new URL('docs/design/jan01-medium-color/source/medium.js', ROOT));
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
const DAYS = { good: day(), medium: day({ ...sleepMid, ...torMid }), bad: day({ ...sleepBad, ...torBad }) };
const LEVELS = [['good', 'Good: Sleep 84, ATP 72'], ['medium', 'Medium: Sleep 52, ATP 48'], ['bad', 'Bad: Sleep 28, ATP 31']];

// 1A and 2A are settled (Sergio, Jan 1, 2027), and a bad Sleep stays as it is. The pick left is a bad Tor
const SETTLED = { sleepMid: 'A', torMid: 'A' };
const BAD_REC = 'F';
const REC = { ...SETTLED, torBad: BAD_REC };
const BADS = [
  ['C', 'Dazed', 'Large round eyes, one larger than the other, that look two ways. A line under each, as a bad Sleep has.'],
  ['D', 'Droopy, with a yawn', 'Large white eyes under thick lids, two heavy lines under each, and a small open mouth.'],
  ['E', 'Squeezed shut', 'Eyes shut tight with effort, and a wobbly mouth.'],
  ['F', 'Melted', 'He sags low and wide like a puddle and looks down, with a line under each eye. His arms lie on the ground.'],
];
const bad = id => ({ ...SETTLED, torBad: id });
const badName = ([id, name]) => `3${id}. ${name}${id === BAD_REC ? ' ' + TAG : ''}`;

const browser = await webkit.launch();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
const phone = await bodyPhone(context, { at: `${TODAY}T14:10:00` });
const { page } = phone;
const problems = [];
page.on('pageerror', e => problems.push(`error in the page: ${e.message}`));
await page.addScriptTag({ path: MEDIUM_JS });
await page.addScriptTag({ path: HERE + 'faces.js' });
await page.addStyleTag({ content: 'nav,#rest,#toast{display:none!important}' });
await page.addStyleTag({ content: await page.evaluate(() => FACES_CSS) });
await phone.answer(DAYS.good);
await page.evaluate(() => document.fonts.ready);

// Today's scores card, as the app draws it for `day` with `faces`: its own markup, carried into a sheet
const todayCard = (faces, day, { card = 'night', load = 'grape', cls = '' } = {}) => page.evaluate(([faces, text, card, load, cls]) => {
  unstage(); setFaces(faces);
  S.settings.cardColour = card; S.settings.loadColour = load;
  window.fuelBody(text);
  const el = document.querySelector('#app .cell');
  if (!el) throw new Error('no scores card on Today');
  return inFaces(`<div class="real ${cls}">${el.outerHTML}</div>`);
}, [faces, JSON.stringify(day), card, load, cls]);
// HTML made on the open page with `faces`. `make` is an expression of the names of medium.js and faces.js
const made = (faces, make) => page.evaluate(([faces, make]) => { setFaces(faces); return inFaces((0, eval)(make)); }, [faces, make]);

async function shoot(name, html, viewport = 2900) {
  await page.setViewportSize({ width: viewport, height: 1200 });
  await page.evaluate(html => { stage('', '', ''); document.querySelector('#stage').innerHTML = DOT_DEFS + html; }, html);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const file = OUT + name + '.png';
  await page.locator('#stage').screenshot({ path: file });
  await page.evaluate(() => unstage());
  await page.setViewportSize({ width: 390, height: 844 });
  execFileSync('pngquant', ['--force', '--skip-if-larger', '--quality=70-95', '--output', file, file], { stdio: 'inherit' });
  console.log('drew', name);
}
const TAG = '<span class="tag">Recommended</span>';
const fig = (says, html, note = '') => `<figure><figcaption>${says}</figcaption>${html}${note ? `<p class="mnote">${note}</p>` : ''}</figure>`;
const row = figs => `<div class="mrow">${figs.join('')}</div>`;
const head = (title, line) => `<h1>${title}</h1><p>${line}</p>`;

/* ---------- 1. the pick, for an iPhone ---------- */
if (want('1')) {
  let html = `<div class="phone">${head('Pick a bad ATP', 'Medium Sleep 1A and medium ATP 2A are settled, and a bad Sleep stays as it is. Four ideas for a bad ATP. Each is shown beside a good and a medium ATP, large beside a bad Sleep, on Today’s card and on the watch.')}`;
  for (const f of BADS) {
    const faces = bad(f[0]);
    html += `<h2>${badName(f)}</h2><p class="mnote">${f[2]}</p>`
      + `<div class="lvl">Good, medium 2A, bad</div><div class="close">${await made(faces, "strip('night', three('tor', 84))")}</div>`
      + `<div class="lvl">Large, beside a bad Sleep</div><div class="close">${await made(faces, "strip('night', `<span style=\"padding:0 22px\">${mTor('bad', 128)}</span>${mSleep('bad', 128)}`)")}</div>`
      + `<div class="lvl">Today, a bad day</div>${await todayCard(faces, DAYS.bad)}`
      + `<div class="lvl">Watch, 57 wide: Black and Light</div><div class="watches">${await made(faces, "watchBody('black', 'bad', 'bad') + watchBody('light', 'bad', 'bad')")}</div>`;
  }
  await shoot('1-pick-a-bad-atp', html + '</div>', 800);
}

/* ---------- 2. the three levels side by side, large ---------- */
if (want('2')) {
  let html = head('The three levels, side by side', 'Good, medium and bad must read in that order. The rows are Night blue and Soft light.');
  const both = async (faces, cell) => await made(faces, `strip('night', three('${cell}', 132))`) + '<div style="height:10px"></div>' + await made(faces, `strip('soft', three('${cell}', 132, { card: 'soft' }))`);
  html += '<h2>Settled: Sleep with 1A, and ATP with 2A beside today’s bad ATP</h2>' + row([fig('Sleep: good, medium 1A, bad as today', await both(SETTLED, 'sleep')), fig('ATP: good, medium 2A, bad as today', await both(SETTLED, 'tor'))]);
  const figs = [];
  for (const f of BADS) figs.push(fig(badName(f), await both(bad(f[0]), 'tor')));
  html += '<h2>The pick: a bad ATP</h2>' + row(figs.slice(0, 2)) + '<div style="height:18px"></div>' + row(figs.slice(2));
  await shoot('2-side-by-side', html);
}

/* ---------- 3. the four cards ---------- */
if (want('3')) {
  const CARDS = [['night', 'Night blue'], ['soft', 'Soft light'], ['sunshine', 'Sunshine'], ['violet', 'Violet']];
  let html = head('Today’s card on the four cards', 'A medium day with 1A and 2A, then a bad day with each idea for a bad ATP.');
  let cells = '<b></b><b>Medium: 1A and 2A</b>' + BADS.map(f => `<b>Bad: ${badName(f)}</b>`).join('');
  for (const [card, name] of CARDS) {
    cells += `<b>${name}</b>` + await todayCard(REC, DAYS.medium, { card });
    for (const f of BADS) cells += await todayCard(bad(f[0]), DAYS.bad, { card });
  }
  await shoot('3-four-cards', html + `<div class="mgrid" style="grid-template-columns:100px repeat(5,auto)">${cells}</div>`, 3400);
}

/* ---------- 4. widgets, the watch and one colour ---------- */
if (want('4')) {
  let html = head('The widgets, the watch and one color', 'Drawn with the app’s own cell shapes at the sizes of the built widgets and of the watch Ultra. Tor has no arms on the watch or in one color.');
  html += '<h2>A medium day, with 1A and 2A</h2>' + row([
    fig('Large widget, its top part', await made(REC, "wLarge('medium', 'medium')")), fig('Body widget', await made(REC, "wBody('medium', 'medium')")),
    fig('Watch, Black and Light', await made(REC, "`<div class=\"mrow\">${watchBody('black', 'medium', 'medium')}${watchBody('light', 'medium', 'medium')}</div>`")),
  ]);
  for (const f of BADS) html += `<h2>A bad day: ${badName(f)}</h2>` + row([
    fig('Large widget, its top part', await made(bad(f[0]), "wLarge('bad', 'bad')")), fig('Body widget', await made(bad(f[0]), "wBody('bad', 'bad')")),
    fig('Watch, Black: a bad day, then good, medium, bad', await made(bad(f[0]), "`<div class=\"mrow\">${watchBody('black', 'bad', 'bad')}${strip('black', levels(57, { card: 'black', arms: false }), 'tight')}</div>`")),
    fig('Watch, Light', await made(bad(f[0]), "strip('paper', levels(57, { card: 'light', arms: false }), 'tight')")),
    fig('One color', await made(bad(f[0]), "strip('lock', levels(57, { one: true }), 'tight')")),
  ]);
  await shoot('4-widgets-and-watch', html, 3600);
}

/* ---------- 5. Tor at 26 wide, and the dots of a month ---------- */
const MARKS = [[58, 8.6], [50, 14.8, true], [44, 16.2, true], [31, 4.6], [64, 6.8], [55, 11.1, true], [72, 12.6, true]]
  .map(([ready, load, lift], i) => ({ k: `2030-01-${String(9 + i).padStart(2, '0')}`, ready, load, band: ready >= 57 ? 'Go' : ready >= 37 ? 'Ease off' : 'Rest', ...(lift && { lift }) }));
const grab = sel => page.evaluate(sel => { const el = document.querySelector(sel); if (!el) throw new Error('nothing at ' + sel); return inFaces(`<div class="real">${el.outerHTML}</div>`); }, sel);
// The chart of the last 7 days on ATP opened, and the month of the week view, as the app draws them
async function charts(faces) {
  await todayCard(faces, DAYS.good);
  await page.locator('#app [data-a=readyOpen]').click();
  await page.waitForTimeout(250);
  const week = await grab('#app .weekcard');
  await page.locator('#app [data-a=bodyWeekOpen]').first().click();
  await page.waitForTimeout(250);
  await phone.answerWeek(B.bodyWeek(TODAY, { marks: MARKS }));
  await page.locator('#app [data-a=bodySpan]').nth(1).click();
  await page.waitForTimeout(250);
  await phone.answerWeek(B.bodyMonth(TODAY));
  await page.waitForTimeout(250);
  const month = await page.evaluate(() => inFaces(`<div class="real">${document.querySelector('#app .wkchart').closest('.card').outerHTML}</div>`));
  await page.locator('#app [data-a=bodyWeekClose]').click();
  await page.locator('#app [data-a=readyClose]').click();
  await page.waitForTimeout(150);
  return { week, month };
}
if (want('5')) {
  const small = "strip('paper', torRow(26, { card: 'light', n: '', line: 1.8 }) + SPLIT + torRow(78, { card: 'light', n: '', line: 1.8 }))";
  let html = head('Where Tor is small', 'In a chart Tor is 26 wide, with no arms and no number. A day of a month is a dot 8 wide, and a dot cannot be pale above.');
  const figs26 = [fig('Today’s faces', await made({}, small))];
  for (const f of BADS) figs26.push(fig(badName(f), await made(bad(f[0]), small)));
  html += '<h2>Tor at 26 wide, and 3 times as large: good, medium, bad</h2>' + row(figs26.slice(0, 3)) + '<div style="height:14px"></div>' + row(figs26.slice(3))
    + '<div style="height:14px"></div>' + row([fig(`The last 7 days on ATP opened, with 2A and 3${BAD_REC}`, (await charts(REC)).week)]);
  const DOTS = [['half', 'D1. Half a dot', 'White above, lime below. The same idea as the cell.'], ['middle', 'D2. A lime middle', 'A white dot with a lime middle.'], ['small', 'D3. A smaller dot', 'Lime, 5 wide in place of 8.']];
  const figs = [];
  for (const [kind, says, note] of DOTS) figs.push(fig(says + (kind === 'half' ? ' ' + TAG : ''), await made({ ...REC, dot: kind }, `dotRow('${kind}')`) + '<div style="height:10px"></div>' + (await charts({ ...REC, dot: kind })).month, note));
  html += '<h2>A medium day as a dot of a month: good, medium, bad at 8 wide, then 5 times as large</h2>' + row(figs);
  await shoot('5-small-sizes', html);
}

/* ---------- 6. the pale part of Sleep on Soft light ---------- */
if (want('6')) {
  const PALES = [['#D9E4FF', false, 'P1. As in the first drawings: #D9E4FF', '9 from the card and 34 from blue.'], ['#C9D9FF', false, 'P2. A deeper pale: #C9D9FF', '15 from the card and 27 from blue.'],
    ['#C9D9FF', true, 'P3. The deeper pale, and a thin line where the blue starts', 'The line is 1 px of ink, on every card.']];
  let html = head('The pale part of Sleep on Soft light', 'Soft light is nearly white, and so is a pale blue. Each row is a medium Sleep on Soft light, beside good and bad, then Today’s card on Soft light and on Night blue.');
  for (const [pale, line, says, note] of PALES) {
    const faces = { ...REC, pale, line };
    html += `<h2>${says}${pale === '#C9D9FF' && !line ? ' ' + TAG : ''}</h2>` + row([
      fig('Good, medium, bad, 96 wide', await made(faces, "strip('soft', three('sleep', 96, { card: 'soft' }))"), note),
      fig('Beside no score and Load under its aim', await made(faces, "strip('soft', named(mSleep('medium', 96, { card: 'soft' }), 'medium') + named(mSleepNone(96, 'soft'), 'none') + named(mLoad(4.2, [8.5, 11.5], 96, { card: 'soft' }), 'Load'))")),
      fig('Today on Soft light', await todayCard(faces, DAYS.medium, { card: 'soft' })),
      fig('Today on Night blue', await todayCard(faces, DAYS.medium)),
    ]);
  }
  await shoot('6-sleep-on-soft-light', html);
}

await browser.close();
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1); }
