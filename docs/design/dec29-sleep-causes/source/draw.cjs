// The pictures of docs/design/dec29-sleep-causes/README.md. Made-up numbers only.
//
//   node docs/design/dec29-sleep-causes/source/draw.cjs          every picture, into docs/design/dec29-sleep-causes/
//   node docs/design/dec29-sleep-causes/source/draw.cjs 03       only the pictures whose name starts with 03
//   RAW=/tmp/raw node docs/design/dec29-sleep-causes/source/draw.cjs   also each screen by itself, at its real size
//
// Needs Playwright 1.66.1 with its Chromium (the version of test/browser), and nothing else.
//
// "Before" is the app itself, opened from this repo on the made-up phone of test/browser. "After" is the same screen
// with the proposed changes made on the open page by `edits.js`. Nothing here changes the app.
// It also checks each "after" screen: nothing wider than the screen, no text under 16 that is not a unit or a chip,
// and nothing to tap under 44. A miss stops the run.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const RAW = process.env.RAW;
const TODAY = '2030-01-15';
const only = process.argv[2] || '';
const want = name => name.startsWith(only);
const at = (days, hour, minute) => new Date(2030, 0, 15 + days, hour, minute).getTime();
const misses = [];

// ---------- the made-up morning: 6:15 asleep of the 8:10 needed, asleep 1:20 late, 40 minutes awake. Sleep 45 ----------
const NIGHT = {
  score: 45, usual: 70, diff: -25, low: 62, high: 78, asleep: 375 * 60, inBed: 415 * 60, awake: 40 * 60, fell: at(0, 0, 30), bed: at(0, 0, 30), wake: at(0, 7, 25),
  usualBed: 23 * 60 + 10, bedOff: 80,
  parts: [{ id: 'hours', points: 57, of: 100 }, { id: 'late', points: -8, of: 0 }, { id: 'broken', points: -4, of: 0 }],
  stages: { deep: 50 * 60, core: 215 * 60, rem: 110 * 60, awake: 40 * 60 },
  need: { total: 490, start: 430, load: 40, short: 20, naps: 0, yesterday: 14.5, usualLoad: 11.6 },
};
const HEART = { icon: 'heart', name: 'Your heart took long to settle', detail: '2:10 to reach its low. Your usual is 50 minutes.' };
// The Sleep rule of BodyScores.swift with the numbers of scores.json, so that no card shows a morning that cannot
// happen. night: [minutes asleep, minutes needed, minutes asleep after his usual (under 0: before), minutes awake].
// It gives the score and what each part cost: hours as the spec says, the other two as the parts card rounds them.
function rule([asleep, needed, off, awake], counted = true) {
  const hours = Math.min(Math.max((asleep / needed - 0.45) / 0.55, 0), 1);
  const late = !counted ? 0 : 0.3 * Math.min(off > 0 ? 0.0075 * Math.max(off - 17, 0) : 0.4 * Math.sqrt(Math.max(-off - 40, 0)) / 30, 1);
  const broken = 0.2 * Math.min(Math.max((awake - 12) / 80, 0), 1);
  const score = Math.round(hours * (1 - late - broken) * 100), exact = [hours * late * 100, hours * broken * 100], took = exact.map(Math.floor);
  took[exact[0] - took[0] >= exact[1] - took[1] ? 0 : 1] += Math.round(hours * 100) - score - took[0] - took[1];
  return { score, hours: Math.round((1 - late - broken) * 100) - score, late: took[0], broken: took[1] };
}
// What yesterday's Load adds to the hours needed, in minutes
const loadAdds = load => Math.round(117 / (1 + Math.exp((17.3 - load) / 4.3)));
const SHORT = { part: 'hours', icon: 'sleep', name: 'Short of what you needed' };
const LATE = { part: 'late', icon: 'ontime', name: 'Late' };
const COST = {
  two: {
    night: [375, 490, 80, 40], score: 45, title: 'Too little sleep, then a late bedtime.', titleB: 'Too little sleep cost 34 points, a late bedtime 8.',
    rows: [
      { ...SHORT, detail: 'By 1:55. Yesterday was hard, so you needed 8:10.', points: 34 },
      { ...LATE, detail: 'Asleep at 12:30 AM, 1:20 after your usual.', points: 8 },
    ],
    also: [HEART],
  },
  // a usual day before: the need is 25 minutes over where it starts, and no reason is named
  one: { night: [410, 455, 10, 20], score: 80, title: 'Too little sleep.', rows: [{ ...SHORT, detail: 'By 45 minutes. You needed 7:35.', points: 18 }] },
  none: { night: [445, 455, 5, 12], score: 96, title: 'Nothing cost you much.', titleB: 'Nothing cost you much.', line: '7:25 asleep of 7:35, on time, 12 minutes awake.', rows: [] },
  noneHeart: { night: [445, 455, 5, 12], score: 96, title: 'Nothing cost you much.', line: '7:25 asleep of 7:35, on time, 12 minutes awake.', rows: [], also: [HEART] },
  awake: {
    night: [445, 455, 55, 65], score: 75, title: 'Time awake, then a late bedtime.',
    rows: [
      { part: 'broken', icon: 'sleep', name: 'Awake in the night', detail: '1:05 awake after you fell asleep.', points: 13 },
      { ...LATE, detail: 'Asleep at 12:05 AM, 55 minutes after your usual.', points: 8 },
    ],
  },
  // an early night takes little: it needs about 3 hours to reach the 5 points of a row
  early: { night: [455, 455, -190, 12], score: 95, title: 'An early bedtime.', rows: [{ part: 'late', icon: 'ontime', name: 'Early', detail: 'Asleep at 8:00 PM, 3:10 before your usual.', points: 5 }] },
  // parts the score does not have today, so the rule above cannot give them. They stand for whatever the second Sleep
  // study (fuel-80637241) adds
  other: {
    score: 68, title: 'Many wake-ups, then an uneven week.',
    rows: [
      { icon: 'sleep', name: 'Woke often', detail: '9 times. Your longest stretch asleep was 2:10.', points: 15 },
      { icon: 'ontime', name: 'Uneven week', detail: 'Bedtimes 2:40 apart over the last 7 nights.', points: 9 },
    ],
  },
  note: {
    night: [375, 490, 80, 40], score: 45, title: 'Too little sleep, then a late bedtime.',
    rows: [
      { ...SHORT, detail: 'By 1:55. Yesterday was hard, so you needed 8:10.', points: 34 },
      { ...LATE, detail: 'Asleep at 12:30 AM, 1:20 after your usual.', points: 8 },
    ],
    also: [HEART, { icon: 'glass', bg: 'sunt', name: 'Drinks last night', detail: 'From your morning note.' }],
  },
  missing: { night: [410, 455, 0, 15], counted: false, score: 81, title: 'Too little sleep.', line: 'Bedtime is not counted yet. It needs 3 nights before this one.', rows: [{ ...SHORT, detail: 'By 45 minutes. You needed 7:35.', points: 18 }] },
};
// Each made-up morning is held to the rule: its score, and a row for each cost of 5 points or more, two at most
const wrong = [];
for (const [key, c] of Object.entries(COST)) {
  if (!c.night) continue;
  const r = rule(c.night, c.counted !== false);
  const rows = ['hours', 'late', 'broken'].filter(part => r[part] >= 5).sort((a, b) => r[b] - r[a]).slice(0, 2).map(part => `${part} ${r[part]}`);
  const drawn = c.rows.map(row => `${row.part} ${row.points}`);
  if (r.score !== c.score || rows.join() !== drawn.join()) wrong.push(`${key}: the rule gives ${r.score} with ${rows.join(', ') || 'no row'}, drawn is ${c.score} with ${drawn.join(', ') || 'no row'}`);
}
// The main morning's need: where it starts, a hard day of 14.5 and a night before that was 44 minutes short
if (430 + loadAdds(14.5) + Math.round(44 * 0.45) !== 490 || loadAdds(11.6) !== 25) wrong.push('the hours needed do not follow the rule');
if (wrong.length) { console.log('Made-up mornings the Sleep rule cannot give:\n' + wrong.join('\n')); process.exit(1); }
// what moved a reading: the bedtime row beside the rows of today
const PROOF = 'Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.';
const BED = (unit, by) => ({ icon: 'ontime', name: 'Asleep at 12:30 AM', detail: '1:20 after your usual of 11:10 PM.', tone: 'look', chip: by + unit });
const MOVED = {
  hrv: {
    title: 'A late bedtime is the likely reason.', note: PROOF,
    rows: [{ ...BED(' ms', 7), up: false }, { icon: 'load', name: 'Hard day yesterday', detail: 'Load 14.5, usual 11.6.', tone: 'look', chip: '5 ms', up: false }],
  },
  resting: {
    title: 'A late bedtime or a short night is the likely reason.', note: PROOF,
    rows: [{ ...BED(' bpm', 4), up: true },
      { icon: 'sleep', name: 'A short night', detail: '6:15 asleep. Mostly the same nights as “Asleep at 12:30 AM”, so either could be the reason.', tone: 'look', chip: '3 bpm', up: true }],
  },
  before: {
    ok: true, id: 'hrv', k: TODAY, title: 'A hard day yesterday is the likely reason.', note: 'A pattern from the 30 days before, not proof.',
    rows: [{ id: 'load', name: 'Hard day yesterday', detail: 'Load 14.5, usual 11.6. After days like it: 5 ms lower, 9 days against 21.', change: -5, tone: 'look', with: 9, without: 21 }],
  },
};

(async () => {
  const B = await import(ROOT + 'test/browser/made-up-body.mjs');
  const browser = await chromium.launch();
  const numbers = B.bodyDay(TODAY).numbers.map(n => n.id === 'hrv' ? { ...n, value: 49, diff: -9, tone: 'look' } : n.id === 'resting' ? { ...n, value: 56, diff: 4, tone: 'look' }
    : n.id === 'asleep' ? { ...n, value: 375 * 60, diff: -75 * 60, tone: 'look' } : n.id === 'onTime' ? { ...n, value: 61, diff: -20 } : n);
  const DAY = B.bodyDay(TODAY, {
    sleep: 45, ready: 41, band: 'Ease off', readyDiff: -22, loadFrom: 8.5, loadTo: 11.5, load: 2.1, asleep: 375 * 60, needed: 490 * 60, bed: at(0, 0, 30), wake: at(0, 7, 25), numbers,
    workouts: [{ name: 'Walking', load: 2.1, start: at(0, 8, 0), end: at(0, 8, 25) }],
    tonight: { bed: 22 * 60 + 55, wake: 6 * 60 + 45, base: 450, fromLoad: 20 },
  });

  // The made-up phone of test/browser/phone.mjs, without the test runner. text: the iPhone's text size, 1 or 1.2
  async function phone({ width = 390, text = 1 } = {}) {
    const tall = width < 360 ? 568 : 844; // the phones 320 wide are 568 tall
    const context = await browser.newContext({ viewport: { width, height: tall }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost') return route.abort();
      const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
    });
    const files = new Map();
    context.on('dialog', dialog => {
      let m = {};
      try { m = JSON.parse(dialog.message()); } catch {}
      if (m.fuel === 'set') files.set(m.key, m.value);
      const reply = m.fuel === 'get' ? { ok: true, value: files.get(m.key) } : m.fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true };
      dialog.accept(JSON.stringify(reply)).catch(() => {});
    });
    await context.addInitScript({ path: ROOT + 'apple/Phone/bridge.js' });
    await context.addInitScript(() => { localStorage.setItem('fuel.health', '1'); localStorage.setItem('fuel.body.rows', '["hrv","resting","breathing","steps"]'); });
    await context.addInitScript({ path: __dirname + '/edits.js' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('error in the page:', e.message));
    await page.clock.setFixedTime(new Date(TODAY + 'T09:10:00'));
    await page.goto('http://localhost/');
    if (text > 1) {
      // the page reads the phone's size from #textsize when that changes size, which a browser with no window never tells it
      await page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '23px'; readTextSize(); render(); });
      await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim() === '1.2');
    }
    const send = name => reply => page.evaluate(([name, text]) => window[name](text), [name, JSON.stringify(reply)]);
    const p = { page, width, tall, answer: send('fuelBody'), answerSleep: send('fuelBodySleep'), answerReading: send('fuelBodyReading'), answerMoved: send('fuelBodyMoved') };
    await p.answer(DAY);
    await page.evaluate(() => document.fonts.ready);
    return p;
  }
  async function sleepPage(opts) {
    const p = await phone(opts);
    await p.page.locator('.cell .ccol').first().click();
    await p.answerSleep(B.bodySleep(TODAY, DAY, NIGHT));
    await p.answerMoved(B.nothingMoved(TODAY, 'sleep'));
    return p;
  }
  async function readingPage(id, opts) {
    const p = await phone(opts);
    await p.page.locator(`.hread[data-id="${id}"]`).click();
    const reply = B.bodyReading(TODAY, id, DAY);
    reply.week.title = id === 'hrv' ? 'Lowest of the week, at 49 ms.' : 'Highest of the week, at 56 bpm.';
    await p.answerReading(reply);
    await p.answerMoved({ ...MOVED.before, id });
    return p;
  }

  // What is wrong with the screen as drawn: wider than the phone, text under 16 that is no unit or chip, a tap under 44.
  const audit = (page, name) => page.evaluate(name => {
    const found = [], root = document.body.classList.contains('sheet') ? document.querySelector('#sheet') : document.querySelector('#app');
    if (document.documentElement.scrollWidth > innerWidth) found.push('wider than the screen');
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement;
      if (!node.textContent.trim() || el.closest('.u,.chip,.sr,.tip,.bit,.tor,svg,.gearn,[class*=badge],.count')) continue;
      const box = el.getBoundingClientRect();
      if (!box.width) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 15.9) found.push('small text: ' + node.textContent.trim());
      if (box.right > innerWidth + 0.5) found.push('runs off: ' + node.textContent.trim());
    }
    for (const b of root.querySelectorAll('button, summary')) {
      const r = b.getBoundingClientRect();
      if (r.width && Math.min(r.width, r.height) < 43.5) found.push(`tap ${Math.round(r.width)}x${Math.round(r.height)}: ${b.textContent.trim()}`);
    }
    for (const row of root.querySelectorAll('.mrow')) {
      const name = row.querySelector('.nm'), last = row.lastElementChild, words = name.getBoundingClientRect(), right = last.getBoundingClientRect();
      // at 320 wide the number goes under its name, so only two that share a line can lie on each other
      if (last !== name && right.top < words.bottom && right.bottom > words.top && words.right > right.left + 0.5) found.push('words under the number: ' + row.textContent.trim());
      if (words.width < 110) found.push('words squeezed: ' + row.textContent.trim());
    }
    return found.map(f => name + ': ' + f);
  }, name);

  // One picture of the screen, after `edit` has changed it. whole: as long as the screen is. clip: one part of it.
  async function snap(p, name, edit, { whole = true, clip, check = true } = {}) {
    const { page, width, tall } = p, apply = () => (edit ? page.evaluate(edit.fn, edit.arg) : null);
    await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); });
    await apply();
    const height = whole && !clip ? await page.evaluate(tall => Math.max(tall, document.documentElement.scrollHeight), tall) : tall;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await apply();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(80);
    if (check) misses.push(...await audit(page, name));
    const part = clip && page.locator(clip).first();
    const png = part ? await part.screenshot() : await page.screenshot();
    const wide = part ? Math.round((await part.boundingBox()).width) : width; // points, so a board can show it at its real size
    const words = await page.evaluate(sel => N.words(document.querySelector(sel)), clip || '#app');
    if (RAW) fs.writeFileSync(path.join(RAW, name + '.png'), png);
    await page.setViewportSize({ width, height: tall });
    return { png, words, wide };
  }
  const E = (fn, arg) => ({ fn, arg });

  // Lays pictures side by side under their captions, and saves the board. items: [{ caption, note, png, width }]
  // real: each picture at the size it has on the phone. Else all at `width`
  async function board(name, title, note, items, columns, width = 300, real = false) {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
    const face = (file, family, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
    const css = face('bricolage-grotesque-latin-800.woff2', 'B', 800) + face('dm-sans-latin-400.woff2', 'D', 400) + face('dm-sans-latin-700.woff2', 'D', 700) + `
      body{margin:0;background:#F1EAFF;font-family:D,system-ui,sans-serif;color:#14102B}
      #b{width:max-content;padding:24px}
      h1{font-family:B;font-size:26px;margin:0 0 4px}
      .n{font-size:16px;max-width:${Math.max(560, columns * (width + 20) - 20)}px;margin:0 0 18px;line-height:1.35}
      .g{display:grid;grid-template-columns:repeat(${columns},${real ? width + 'px' : 'max-content'});gap:22px 20px;align-items:start}
      .c{font-weight:700;font-size:16px;margin:0 0 6px;line-height:1.3;min-height:84px}.c span{display:block;font-weight:400}
      img{display:block;border-radius:12px;outline:2px solid #14102B}`;
    const cell = i => `<div style="width:${real ? i.wide : width}px"><p class="c">${i.caption}${i.note ? `<span>${i.note}</span>` : ''}</p><img src="data:image/png;base64,${i.png.toString('base64')}" style="width:${real ? i.wide : width}px"></div>`;
    await page.setContent(`<style>${css}</style><div id="b"><h1>${title}</h1><p class="n">${note}</p><div class="g">${items.map(cell).join('')}</div></div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#b').screenshot({ path: OUT + name + '.png' });
    await page.close();
    console.log(name, JSON.stringify(items.map(i => [i.caption, i.words])));
  }
  const done = p => p.page.context().close();

  // ---------- 1. What cost you most, on the Sleep page ----------
  if (want('01')) {
    const items = [];
    let p = await sleepPage();
    items.push({ caption: 'Before', note: 'As built today.', ...await snap(p, '01-before', null, { check: false }) });
    await done(p);
    p = await sleepPage();
    items.push({ caption: 'After, A', note: 'Recommended. It takes the place of “What made 45”. “What moved it” has no row left, so it goes.', ...await snap(p, '01-a', E(c => N.costA(c), COST.two)) });
    await p.page.evaluate(() => N.dark());
    const dark = { caption: 'A in dark', note: 'Not built: the app is Light only.', ...await snap(p, '01-a-dark', E(c => N.costA(c), COST.two), { check: false }) };
    await done(p);
    p = await sleepPage();
    items.push({ caption: 'After, B', note: 'Today’s card stays open, with a new title and the heart line. “What moved it” goes here too.', ...await snap(p, '01-b', E(c => N.costB(c), COST.two)) }, dark);
    await done(p);
    await board('01-what-cost-you', 'Sleep: what cost you most', 'A made-up morning: 6:15 asleep of the 8:10 needed, asleep 1:20 late, 40 minutes awake. Sleep is 45.', items, 4, 280);
  }

  // ---------- the mornings of the card, version A, at its real size ----------
  if (want('02')) {
    const items = [];
    const one = async (key, caption, note, { open, dark } = {}) => {
      const p = await sleepPage();
      if (dark) await p.page.evaluate(() => N.dark());
      items.push({ caption, note, ...await snap(p, '02-' + key + (dark ? '-dark' : ''), E(([c, open]) => N.costOnly(c, open), [COST[key], open]), { clip: '#only', check: !dark }) });
      await done(p);
    };
    await one('two', 'Two things cost points', 'The largest first. Never more than two.');
    await one('one', 'One thing', 'The second cost under 5 points, so it is left out.');
    await one('none', 'Nothing cost much', 'No row, one line.');
    await one('noneHeart', 'Nothing cost much, heart slow', 'The heart line can show by itself.');
    await one('awake', 'Time awake first', '1:05 awake takes 13 points on a nearly full night.');
    await one('early', 'An early night', 'Rare: it takes about 3 hours early to cost 5 points.');
    await one('other', 'Causes the score does not have yet', 'Made up, to show a new part needs only its words.');
    await one('missing', 'A part not counted yet', 'It has no line. The card says why once.');
    await one('note', 'With the morning note', 'A later task: drinks from the note, with no points.');
    await one('two', 'The row under it, opened', 'The three parts still add up to the score.', { open: true });
    await one('two', 'In dark', 'Not built.', { dark: true });
    await one('none', 'Nothing cost much, in dark', 'Not built.', { dark: true });
    await board('02-the-mornings', 'What the card says on different mornings', 'Version A, at its size on an iPhone 390 wide. All numbers are made up.', items, 3, 390, true);
  }

  // ---------- 2. the bedtime row in "What moved it" ----------
  if (want('03')) {
    const items = [];
    let p = await readingPage('hrv');
    items.push({ caption: 'Before', note: 'Heart rate variability, as built today.', ...await snap(p, '03-before', null, { check: false }) });
    await done(p);
    p = await readingPage('hrv');
    items.push({ caption: 'After', note: 'The bedtime row is first: its gap is the largest.', ...await snap(p, '03-hrv', E(m => N.moved(m), MOVED.hrv)) });
    await p.page.evaluate(() => N.dark());
    items.push({ caption: 'After, in dark', note: 'Not built.', ...await snap(p, '03-hrv-dark', E(m => N.moved(m), MOVED.hrv), { check: false }) });
    await done(p);
    await board('03-bedtime-row', 'What moved it: a late bedtime', 'Heart rate variability the morning after falling asleep 1:20 later than usual. A pattern from his own nights, not proof.', items, 3, 300);

    const cards = [];
    const card = async (id, key, caption, note, dark) => {
      const p = await readingPage(id);
      if (dark) await p.page.evaluate(() => N.dark());
      cards.push({ caption, note, ...await snap(p, `03-card-${key}${dark ? '-dark' : ''}`, E(m => N.movedOnly(m), key === 'before' ? null : MOVED[key]), { clip: '#only', check: !dark && key !== 'before' }) });
      await done(p);
    };
    await card('hrv', 'before', 'Today', 'Bedtime is not looked at.');
    await card('hrv', 'hrv', 'Heart rate variability', 'Largest gap first, as now.');
    await card('resting', 'resting', 'Resting heart rate', 'Late and short nights are mostly the same nights. The lower row says so.');
    await card('resting', 'resting', 'Resting heart rate, in dark', 'Not built.', true);
    await board('04-bedtime-row-cards', 'The card, at its real size', 'An iPhone 390 wide. The row shows only after a night over an hour later than usual.', cards, 2, 390, true);
  }

  // ---------- 3. the morning note ----------
  const SOME = { rested: 4, drinks: false, ill: false };
  if (want('05')) {
    const items = [];
    let p = await phone();
    items.push({ caption: 'Today, as built', note: 'The scores show as the app opens.', ...await snap(p, '05-before', null, { check: false }) });
    items.push({ caption: 'A: a card on Today', note: 'Recommended. Where the scores will be, with Skip at its top.', ...await snap(p, '05-a', E(a => N.noteA(a), {})) });
    await done(p);
    p = await phone();
    items.push({ caption: 'A, three taps later', note: '“Show my scores” saves and shows Today as built.', ...await snap(p, '05-a-answered', E(a => N.noteA(a), SOME)) });
    await p.page.evaluate(() => N.dark());
    const dark = { caption: 'A in dark', note: 'Not built.', ...await snap(p, '05-a-dark', E(a => N.noteA(a), SOME), { check: false }) };
    await done(p);
    p = await phone();
    items.push({ caption: 'B: a sheet over Today', note: 'A word on each number. The close button skips.', ...await snap(p, '05-b', E(a => N.noteB(a), {}), { whole: false }) });
    await done(p);
    p = await phone();
    await p.page.evaluate(() => N.dark());
    const darkB = { caption: 'B in dark', note: 'Not built.', ...await snap(p, '05-b-dark', E(a => N.noteB(a), SOME), { whole: false, check: false }) };
    await done(p);
    items.push(dark, darkB);
    await board('05-morning-note', 'The morning note', 'Asked on the iPhone, before the scores show. Skipping is one tap: “Skip” in A, the close button in B.', items, 3, 300);
  }

  // ---------- fixing the note later that day ----------
  if (want('06')) {
    const items = [];
    const row = async (key, a, caption, note, { past, dark } = {}) => {
      const p = await sleepPage();
      if (dark) await p.page.evaluate(() => N.dark());
      const shot = await snap(p, '06-' + key, E(([a, past]) => { N.noteRow(a, past); N.alone(N.cardOf('Your morning note')); }, [a, past]), { clip: '#only', check: !dark });
      items.push({ caption, note, ...shot });
      await done(p);
    };
    await row('answered', SOME, 'On the Sleep page, answered', 'Above “How Sleep is worked out”.');
    await row('part', { rested: 2, drinks: true }, 'One question left open', 'It is no answer, not a no.');
    await row('skipped', {}, 'Skipped', 'One row adds it.');
    await row('past', SOME, 'An earlier day', 'It can no longer be changed.', { past: true });
    await row('answered-dark', SOME, 'In dark', 'Not built.', { dark: true });
    let p = await sleepPage();
    items.push({ caption: '“Change it” opens the same three questions', note: 'A tap on a chosen answer clears it.', ...await snap(p, '06-sheet', E(([c, a]) => { N.costA(c); N.noteSheet(a); }, [COST.two, SOME]), { whole: false }) });
    await done(p);
    await board('06-fix-it-later', 'Changing the note later that day', 'A card on the Sleep page, at its real size. It can be changed until the day ends.', items, 3, 390, true);
  }

  // ---------- the largest text and the narrowest phone ----------
  if (want('07')) {
    const items = [];
    for (const [width, text, word] of [[320, 1.2, '320 wide, largest text'], [390, 1.2, '390 wide, largest text'], [320, 1, '320 wide']]) {
      const tag = `${width}-${text === 1 ? 'usual' : 'large'}`;
      let p = await sleepPage({ width, text });
      items.push({ caption: `What cost you most, ${word}`, ...await snap(p, `07-cost-${tag}`, E(c => N.costOnly(c), COST.note), { clip: '#only' }) });
      await done(p);
      p = await readingPage('resting', { width, text });
      items.push({ caption: `The bedtime row, ${word}`, ...await snap(p, `07-moved-${tag}`, E(m => N.movedOnly(m), MOVED.resting), { clip: '#only' }) });
      await done(p);
      p = await phone({ width, text });
      items.push({ caption: `The note, A, ${word}`, ...await snap(p, `07-note-a-${tag}`, E(a => N.noteA(a), SOME), { whole: false }) });
      await done(p);
      p = await phone({ width, text });
      items.push({ caption: `The note, B, ${word}`, ...await snap(p, `07-note-b-${tag}`, E(a => N.noteB(a), SOME), { whole: false }) });
      await done(p);
    }
    await board('07-large-text-and-320', 'The largest text, and a phone 320 wide', 'Each part at its real size. Text is 1.2 times, the most the app grows. The note is drawn as the first screen: a phone 320 wide is 568 tall, and there both versions need a scroll to reach “Show my scores”. Skip and the close button are on the first screen.', items, 4, 390, true);
  }

  await browser.close();
  if (misses.length) { console.log('Not right yet:\n' + misses.join('\n')); process.exit(1); }
})();
