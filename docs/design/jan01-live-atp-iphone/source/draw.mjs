// The pictures of docs/design/jan01-live-atp-iphone/README.md. Made-up numbers only.
//
//   node docs/design/jan01-live-atp-iphone/source/draw.mjs        every picture
//   node docs/design/jan01-live-atp-iphone/source/draw.mjs 04     only the pictures that start with 04
//
// The iPhone screens are the app itself, opened from this repo in WebKit on the made-up phone of test/browser, with the
// proposal made on the open page by live.js. The widgets are drawn by widgets.js with the page's own cells. Nothing here
// changes the app. It stops with a list when text is under 14, when words meet or leave their place, or when a screen
// has more than one Tor with a score, but for the drawings that are named as not fitting.
// Needs the Playwright of test/browser (1.66.1) with its WebKit, and pngquant 3.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../../../', import.meta.url);
const HERE = fileURLToPath(new URL('./', import.meta.url));
const { webkit } = createRequire(new URL('test/browser/', ROOT))('playwright');
const { bodyPhone } = await import(new URL('test/browser/phone.mjs', ROOT));
const B = await import(new URL('test/browser/made-up-body.mjs', ROOT));
const OUT = fileURLToPath(new URL('../', import.meta.url));
const only = process.argv[2] || '';
const TEMP = mkdtempSync(join(tmpdir(), 'mtor-live-'));
const TODAY = '2030-01-15', YESTERDAY = '2030-01-14', TOMORROW = '2030-01-16';
const PROGRAM = readFileSync(new URL('test/browser/made-up-program.json', ROOT), 'utf8');
const ms = (hour, minute, day = 15) => new Date(2030, 0, day, hour, minute).getTime();

// The live number as the iPhone app hands it to the page (`liveNow`), worked out at `hour`:`minute`.
const live = (shown, hour, minute, more = {}) => ({ from: 'iphone', day: TODAY, value: Math.round(shown / 10) * 10, shown, at: ms(hour, minute), read: ms(hour, minute) - 3e5,
  activity: 'Lowering', vitals: 'Neutral', sleep: 'Raising', ...more });
const day = (more = {}) => B.bodyDay(TODAY, { load: 4.2, workouts: B.bodyDay(TODAY).workouts.slice(0, 1), week: B.atpDays(TODAY), ...more });
const easeOff = { ready: 48, band: 'Ease off', loadFrom: 8.5, loadTo: 11.5, readyDiff: -15, trend: 'falling' };
const rest = { ready: 31, band: 'Rest', loadFrom: 0, loadTo: 10.5, readyDiff: -32, trend: 'falling' };
const noMorning = { ready: undefined, band: undefined, why: 'noSleep', sleep: undefined, asleep: undefined, loadFrom: undefined, loadTo: undefined, readyDiff: undefined, trend: undefined, parts: [] };
// Each scene: what the app answers, and the clock. `program`: a workout is planned. `past`: the day before is open.
const SCENES = {
  same: { day: day({ liveNow: live(64, 14, 5) }) },
  up: { day: day({ ...easeOff, liveNow: live(78, 14, 5, { activity: 'Raising', sleep: 'Neutral' }) }), program: true },
  down: { day: day({ liveNow: live(38, 14, 5, { activity: 'Neutral', vitals: 'Lowering', sleep: 'Neutral' }) }), program: true },
  rest: { day: day({ ...rest, liveNow: live(52, 14, 5, { activity: 'Raising', sleep: 'Neutral' }) }), program: true },
  old: { day: day({ liveNow: live(64, 9, 40) }) },
  none: { day: day() },
  noMorning: { day: day(noMorning) },
  midnight: { at: `${TOMORROW}T00:20:00`, day: { ...day({ load: 12.6, liveNow: live(39, 0, 15, { at: ms(0, 15, 16), read: ms(0, 10, 16), activity: 'Lowering', sleep: 'Neutral' }) }), still: TOMORROW } },
  past: { day: day({ liveNow: live(64, 14, 5) }), past: B.bodyDay(YESTERDAY, { ready: 77, load: 11.1, week: B.atpDays(YESTERDAY, [52, 58, 66, 44, 31, 64, 77], 'ATP dipped after two hard days and was back by Monday.') }) },
};

const browser = await webkit.launch();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const problems = [];
let taken = 0;

// The made-up iPhone with the proposal on it, showing `scene`. version: 'A' or 'B'. grow: the largest text, 1.2 times.
async function open(scene, { version = 'B', grow, width = 390, card } = {}) {
  const s = SCENES[scene];
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
  const phone = await bodyPhone(context, { at: s.at || `${TODAY}T14:10:00` });
  const { page } = phone;
  page.on('pageerror', e => problems.push(`${scene}: error in the page: ${e.message}`));
  await page.addScriptTag({ path: HERE + 'live.js' });
  await page.addScriptTag({ path: HERE + 'widgets.js' });
  await page.addStyleTag({ content: 'nav,#rest,#toast{display:none!important}' });
  await page.evaluate(([version, grow, card, program]) => {
    LIVE_VERSION = version;
    if (grow) document.querySelector('#textsize').style.fontSize = '23px';
    if (program) addProgram(readProgram(program));
    if (card) S.settings.cardColour = card;
    save(); render();
  }, [version, grow, card, s.program && PROGRAM]);
  await phone.answer(s.day);
  if (s.past) {
    await page.evaluate(k => { ui.bodyDay = k; render(); }, YESTERDAY);
    await phone.answer(s.past);
  }
  await page.waitForTimeout(200);
  return { ...phone, context };
}

// What is wrong with the screen as drawn, in words.
const check = page => page.evaluate(() => {
  const bad = [], seen = el => el.getClientRects().length > 0;
  const shown = [...document.querySelectorAll('#app .cell *, #app .livecard *, #app .whycard *')].filter(el => seen(el) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !el.closest('svg'));
  for (const el of shown) if (parseFloat(getComputedStyle(el).fontSize) < 14) bad.push(`text under 14: "${el.textContent.trim()}"`);
  const words = [...document.querySelectorAll('#app .cdials .ccol')].map(col => {
    const spans = [...col.querySelectorAll(':scope > span')];
    if (!spans.length) return null;
    const range = document.createRange(); range.selectNodeContents(spans.at(-1));
    return range.getBoundingClientRect();
  });
  const time = document.querySelector('#app .dtime'), morning = document.querySelector('#app .mline');
  const textBox = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }; // the words themselves: a box of a fixed height hides a second line
  if (time && morning && time.textContent && textBox(time).bottom > textBox(morning).top + 1) bad.push('the two lines under Tor meet');
  words.forEach((box, i) => { const next = words[i + 1]; if (box && next && box.right > next.left - 4) bad.push('the words under two cells meet'); });
  const card = document.querySelector('#app .cell');
  if (card) for (const el of card.querySelectorAll('.ccol > span, .mornrow span, .btn')) { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(), c = card.getBoundingClientRect(); if (b.width && (b.left < c.left + 8 || b.right > c.right - 8)) bad.push(`words leave the card: "${el.textContent.trim()}"`); }
  if (document.querySelectorAll('#app svg.tor.atp').length > 1) bad.push('more than one Tor with a score');
  if (document.documentElement.scrollWidth > innerWidth) bad.push('the page scrolls sideways');
  return bad;
});

// A picture of the open screen down to the end of `to`, or to `to` points. fits: false for a drawing named as not fitting.
async function shot(phone, to, what, { fits = true } = {}) {
  const { page, context } = phone;
  await page.evaluate(() => { window.scrollTo(0, 0); return document.fonts.ready; });
  await page.waitForTimeout(120);
  const bad = await check(page);
  if (fits) problems.push(...bad.map(b => `${what}: ${b}`));
  const width = page.viewportSize().width;
  const end = typeof to === 'number' ? to : await page.evaluate(sel => Math.round(document.querySelector(sel).getBoundingClientRect().bottom + scrollY + 18), to);
  const file = join(TEMP, `shot-${++taken}.png`);
  await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width, height: end } });
  await context.close();
  return { file, width, bad };
}
const todayShot = async (scene, options = {}) => shot(await open(scene, options), '#app .cell', `Today, ${scene}, ${options.version || 'B'}${options.grow ? ', largest text' : ''}${options.width ? ', ' + options.width + ' wide' : ''}`, { fits: options.version !== 'A' });
async function atpShot(scene, to, options = {}) {
  const phone = await open(scene, options);
  await phone.page.locator('#app [data-a=readyOpen]').click();
  await phone.page.waitForTimeout(250);
  return shot(phone, to, `ATP opened, ${scene}`, options);
}

const fonts = fileURLToPath(new URL('fonts/', ROOT));
// Fonts and pictures go into the sheet as data, since a page made from text may not read files.
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("${data(fonts + file + '.woff2', 'font/woff2')}")}`;
const CSS = `
${face('DM Sans', 400, 'dm-sans-latin-400')}${face('DM Sans', 500, 'dm-sans-latin-500')}${face('DM Sans', 700, 'dm-sans-latin-700')}
${face('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800')}
*{box-sizing:border-box;margin:0}
body{font:16px/1.4 "DM Sans";color:#14102B;background:#EDE6FB}
#b{display:inline-block;padding:28px 28px 32px;background:#EDE6FB}
h1{font:800 34px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;max-width:1300px}
h1+p{font-size:20px;margin:8px 0 6px;max-width:1200px}
h2{font:700 20px/1.3 "DM Sans";margin:24px 0 10px}
h2 .tag{margin-left:8px;vertical-align:2px}
.row{display:flex;flex-wrap:nowrap;gap:22px;align-items:flex-start}
figure{flex:none;width:var(--w)}
figcaption{font-weight:700;margin-bottom:8px;min-height:44px;display:flex;align-items:flex-end}
.tag{flex:none;font-size:14px;font-weight:700;border:2px solid #14102B;border-radius:999px;padding:1px 10px;background:#C6F432}
img{display:block;border:2px solid #14102B;border-radius:18px;background:#FBF7FF}
.bare img{border:0;border-radius:0;background:none}
.lockbg{padding:14px;border-radius:18px;background:#14102B;display:inline-block}
.lockbg img{border:0;border-radius:0;background:none}
.note{margin-top:8px;color:#4A4563;font-size:16px}
.note.bad{color:#14102B;font-weight:700}
.steps{display:flex;gap:18px;align-items:stretch;margin-top:6px}
.step{width:300px;padding:14px;border:2px solid #14102B;border-radius:18px;background:#fff}
.step b{display:block;font-size:20px}.step p{margin:4px 0 12px;min-height:92px}
.step .pics{display:flex;gap:14px;align-items:center}
`;
// One picture: rows of drawings, each row under its heading. A drawing is {shot, says, note, wide}.
async function board(name, title, line, rows) {
  const fig = d => `<figure class="${d.cls || ''}" style="--w:${d.wide || 300}px"><figcaption>${d.says}</figcaption>${d.wrap ? `<div class="${d.wrap}">` : ''}<img width="${d.imgWide || d.wide || 300}" src="${data(d.shot.file, 'image/png')}">${d.wrap ? '</div>' : ''}${
    d.shot.bad && d.shot.bad.length ? `<p class="note bad">Does not fit: ${[...new Set(d.shot.bad)].join(', ')}.</p>` : ''}${d.note ? `<p class="note">${d.note}</p>` : ''}</figure>`;
  const html = `<meta charset="utf-8"><style>${CSS}</style><div id="b"><h1>${title}</h1><p>${line}</p>${rows.map(r => `${r.head ? `<h2>${r.head}</h2>` : ''}${r.html || `<div class="row">${r.shots.map(fig).join('')}</div>`}`).join('')}</div>`;
  const page = await browser.newPage({ viewport: { width: 2900, height: 1200 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const file = OUT + name + '.png';
  await page.locator('#b').screenshot({ path: file });
  await page.close();
  execFileSync('pngquant', ['--force', '--skip-if-larger', '--quality=70-95', '--output', file, file], { stdio: 'inherit' });
  console.log('drew', name);
}
const want = name => name.startsWith(only);
const REC = '<span class="tag">Recommended</span>';

/* ---------- Today's card ---------- */
if (want('01')) {
  const four = async version => [
    { shot: await todayShot('same', { version }), says: 'Morning 72, now 64. Both lime' },
    { shot: await todayShot('up', { version }), says: 'Morning 48, now 78. The aim stays the morning’s' },
    { shot: await todayShot('down', { version }), says: 'Morning 72, now 38. The button stays lime' },
    { shot: await todayShot('rest', { version }), says: 'Morning 31, now 52. The button stays plain' },
  ];
  await board('01-today-two-versions', 'Today: Tor shows the live number', 'The morning number stays on the card, with a dot in the color Tor had in the morning. The aim and the button go by the morning number, as they do today.', [
    { head: `B. The morning number in a line of its own ${REC}`, shots: await four('B') },
    { head: 'A. The morning number under Tor', shots: await four('A') },
  ]);
}
if (want('02')) {
  const states = async version => [
    { shot: await todayShot('same', { version }), says: 'Just worked out' },
    { shot: await todayShot('old', { version }), says: 'Old: its time, and no sure color' },
    { shot: await todayShot('none', { version }), says: 'None yet today: the morning number, as now' },
    { shot: await todayShot('noMorning', { version }), says: 'No morning ATP: no live number either' },
    { shot: await todayShot('midnight', { version }), says: 'Past midnight, still up: the day goes on' },
    { shot: await todayShot('past', { version }), says: 'A day before today: that morning’s number' },
  ];
  await board('02-today-every-state', 'Today’s card in every state', 'It is 2:10 PM on a made-up Tuesday, and 12:20 AM in the fifth drawing. The third, fourth and sixth are as the app is today.', [
    { head: `B. The morning number in a line of its own ${REC}`, shots: await states('B') },
    { head: 'A. The morning number under Tor', shots: await states('A') },
  ]);
}
if (want('03')) {
  const big = async version => [
    { shot: await todayShot('up', { version, grow: true }), says: 'Largest text, two ranges' },
    { shot: await todayShot('old', { version, grow: true }), says: 'Largest text, old' },
    { shot: await todayShot('up', { version, width: 320 }), says: '320 wide, two ranges', wide: 246 },
    { shot: await todayShot('old', { version, width: 320 }), says: '320 wide, old', wide: 246 },
  ];
  const cards = [];
  for (const [card, name] of [['soft', 'Soft light'], ['sunshine', 'Sunshine'], ['violet', 'Violet']]) {
    cards.push({ shot: await todayShot('up', { card }), says: `${name}, just worked out` });
    cards.push({ shot: await todayShot('old', { card }), says: `${name}, old` });
  }
  await board('03-today-text-size-and-cards', 'The largest text, a narrow phone and the other three cards', 'The largest text is 1.2 times the usual. Version B fits at every size. Version A does not: three lines of words stand side by side in a card with room for two.', [
    { head: `B. The morning number in a line of its own ${REC}`, shots: await big('B') },
    { head: 'A. The morning number under Tor', shots: await big('A') },
    { head: 'B on the cards chosen in Settings. Night blue is in the other pictures', shots: cards.map(c => ({ ...c, wide: 260 })) },
  ]);
}

/* ---------- ATP opened ---------- */
if (want('04')) {
  await board('04-atp-opened', 'ATP opened: Tor and the words beside him are one number', 'Today the page has Tor with the morning number and a card with the live one. Here Tor is the live number, and the morning number heads the card that says what made it.', [
    { shots: [
      { shot: await atpShot('same', '#app .whycard'), says: 'Just worked out: the whole first part of the page', note: 'Last 7 days, today’s Load, tonight’s bedtime and “How ATP is worked out” follow, as they are.' },
      { shot: await atpShot('up', 760), says: 'Morning 48, now 78' },
      { shot: await atpShot('old', 760), says: 'Old: its time, and no sure color' },
      { shot: await atpShot('none', 760), says: 'None yet today: Tor keeps the morning number' },
    ] },
    { shots: [
      { shot: await atpShot('noMorning', 620), says: 'No morning ATP', note: 'As today, but the card is headed “Right now” and no longer names the watch.' },
      { shot: await atpShot('midnight', 620), says: 'Past midnight, still up' },
      { shot: await atpShot('past', 620), says: 'A day before today: as the app is now' },
      { shot: await atpShot('up', 900, { grow: true }), says: 'Largest text' },
    ] },
  ]);
}

/* ---------- the widgets ---------- */
const COLUMNS = [['steady', 'Just worked out'], ['charged', 'Charged'], ['low', 'Low, after a Go morning'], ['empty', 'Empty'], ['old', 'Old'], ['morning', 'None yet today'], ['none', 'No morning ATP']];
if (want('05') || want('06') || want('07') || want('08')) {
  const phone = await open('same');
  const { page } = phone;
  await page.evaluate(() => { for (const el of document.body.children) el.style.display = 'none'; document.body.insertAdjacentHTML('beforeend', '<div id="w" style="display:inline-block"></div>'); document.body.style.background = 'transparent'; document.head.insertAdjacentHTML('beforeend', `<style>${W_CSS}html,body{background:transparent!important}</style>`); });
  // One widget, drawn by the function `make` of widgets.js in state `state`.
  const widget = async (make, state, { lock, args = [] } = {}) => {
    await page.evaluate(([make, state, lock, args]) => {
      const box = document.querySelector('#w');
      box.className = lock ? 'lock' : ''; box.style.padding = lock ? '0' : '2px';
      box.innerHTML = eval(make)(typeof state === 'string' ? W_STATES[state] : state, ...args);
    }, [make, state, lock, args]);
    await page.evaluate(() => document.fonts.ready);
    const bad = await page.evaluate(() => {
      const bad = [], box = document.querySelector('#w').firstElementChild, edge = box.getBoundingClientRect();
      for (const el of box.querySelectorAll('*')) {
        if (el.closest('svg') || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        if (parseFloat(getComputedStyle(el).fontSize) < 14) bad.push(`text under 14: "${el.textContent.trim()}"`);
        const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect();
        if (b.left < edge.left + 4 || b.right > edge.right - 4 || b.top < edge.top || b.bottom > edge.bottom) bad.push(`words leave the widget: "${el.textContent.trim()}"`);
      }
      return bad;
    });
    problems.push(...bad.map(b => `widget ${make}, ${typeof state === 'string' ? state : 'how old'}: ${b}`));
    const file = join(TEMP, `widget-${++taken}.png`);
    const size = await page.locator('#w').boundingBox();
    await page.locator('#w').screenshot({ path: file, omitBackground: true });
    return { shot: { file }, wide: Math.round(size.width), cls: 'bare' };
  };
  const row = async (make, options) => { const all = []; for (const [state, says] of COLUMNS) all.push({ ...await widget(make, state, options), says }); return all; };
  if (want('05')) await board('05-widgets-home-screen', 'Home Screen widgets: Tor shows the live number', 'At their size on the smallest iPhone. They take the card chosen in Settings, and look the same on a light and on a dark Home Screen.', [
    { head: 'Body, medium. The time of the number stands under Tor', shots: await row('wBody') },
    { head: 'Body and food, medium, at 364 by 170. No line is free under Tor, so only an old number has its time', shots: await row('wFood') },
    { head: 'ATP, small. An old number has its time in the place of Load', shots: await row('wSmall') },
    { head: 'Load inside the aim: happy eyes in Charged and Steady only, as on Today', shots: [{ ...await widget('wBody', 'inside'), says: 'Steady, Load 12.6 inside the aim' }, { ...await widget('wBody', 'lowInside'), says: 'Low, Load 12.6 inside the aim: his eyes still say Low' }, { ...await widget('wSmall', 'inside'), says: 'Steady, inside' }, { ...await widget('wCircle', 'inside', { lock: true }), says: 'Steady, inside', wrap: 'lockbg', wide: 150, imgWide: 76 }] },
  ]);
  if (want('06')) await board('06-widget-large', 'The large widget', 'The time of the number stands under Tor, where nothing stands today. The lower half is as it is, on paper in light and on ink in dark.', [
    { head: 'Light', shots: await row('wLarge') },
    { head: 'Dark', shots: [await widget('wLarge', 'steady', { args: [true] }), await widget('wLarge', 'old', { args: [true] }), await widget('wLarge', 'none', { args: [true] })].map((w, i) => ({ ...w, says: ['Just worked out', 'Old', 'No morning ATP'][i] })) },
  ]);
  if (want('07')) {
    const lock = async make => (await row(make, { lock: true })).map(w => ({ ...w, wrap: 'lockbg', imgWide: w.wide, wide: Math.max(w.wide + 28, 150) }));
    await board('07-lock-screen', 'Lock Screen widgets', 'iOS draws these in one color, so Tor’s eyes, his sparks and the word say the range. An old number is fainter, with shut eyes and its time.', [
      { head: 'The line over the clock', shots: await lock('wLine') },
      { head: 'The box, at its smallest: 153 by 68', shots: await lock('wBox') },
      { head: 'The circle. It has no room for a time, so VoiceOver says it', shots: await lock('wCircle') },
    ]);
  }
  if (want('08')) {
    const small = async state => `<img width="${148}" style="border:0;background:none;border-radius:0" src="${data((await widget('wSmall', state)).shot.file, 'image/png')}">`;
    const circle = async state => `<span class="lockbg" style="padding:8px"><img width="76" src="${data((await widget('wCircle', state, { lock: true })).shot.file, 'image/png')}"></span>`;
    const step = async (time, words, state) => `<div class="step"><b>${time}</b><p>${words}</p><div class="pics">${await small(state)}${await circle(state)}</div></div>`;
    await board('08-how-old-a-widget-can-be', 'How old the number on a widget can be', 'A widget is a still picture. It changes only when mTOR hands iOS a new one, and mTOR can only do that when it has worked the number out.', [
      { html: `<div class="steps">${[
        await step('2:05 PM', 'mTOR is open. The number is worked out, and every widget is drawn again at once.', 'steady'),
        await step('3:05 PM', 'mTOR is closed. Apple Health wakes it for a new heart rate, once an hour at most. The widgets follow.', 'steady'),
        await step('4:40 PM', 'The iPhone has been locked since 3:10. Apple Health is closed while it is locked, so the number is still the one from 3:05.', 'steady'),
        await step('5:05 PM', 'Two hours old. The widget changes by itself, with no new read: the number stays, with its time and no sure color.', { old: 64, band: 'Go', aim: [11.5, 14.5], time: '3:05 PM' }),
        await step('5:30 PM', 'He unlocks the iPhone. Apple Health opens, the number is worked out, and the widgets are drawn again.', 'low'),
      ].join('')}</div>` },
    ]);
  }
  await phone.context.close();
}

await browser.close();
if (problems.length) { console.error('Does not fit:\n' + [...new Set(problems)].join('\n')); process.exit(1); }
