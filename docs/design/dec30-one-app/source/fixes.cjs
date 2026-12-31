// The fixes of docs/design/dec30-one-app/README.md, each beside today's screen. Made-up numbers only.
//
//   node docs/design/dec30-one-app/source/fixes.cjs <watch now> <watch after>     every picture
//   node docs/design/dec30-one-app/source/fixes.cjs <watch now> <watch after> 02  only the pictures whose name starts with 02
//
// iPhone: "Now" is the app itself, opened from this repo on the made-up phone of phone.cjs. "After" is the same screen
// with the change made on the open page, by the functions below. Nothing here changes the app.
// Watch: "Now" is drawn by watch.sh from the app's own views, and "After" by watch.sh with AFTER=1, which changes the
// copies of the views. <watch now> and <watch after> are the two folders it filled.
// Needs Playwright 1.66.1 with its Chromium, and pngquant 3.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, phone, nav } = require('./phone.cjs');

const OUT = path.resolve(__dirname, '..') + '/';
const [WATCH_NOW, WATCH_AFTER] = process.argv.slice(2, 4).map(f => path.resolve(f) + '/');
const only = process.argv[4] || '';
const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mtor-fixes-'));

const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("file://${ROOT}fonts/${file}.woff2")}`;
const CSS = `
${face('DM Sans', 400, 'dm-sans-latin-400')}${face('DM Sans', 500, 'dm-sans-latin-500')}${face('DM Sans', 700, 'dm-sans-latin-700')}
${face('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800')}
*{box-sizing:border-box;margin:0}
body{font:16px/1.4 "DM Sans";color:#14102B;background:#EDE6FB}
#b{display:inline-block;padding:28px 28px 32px;background:#EDE6FB}
h1{font:800 34px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;max-width:1100px}
h1+p{font-size:20px;margin:8px 0 22px;max-width:1000px}
.row{display:flex;gap:26px;align-items:flex-start}
.pair{display:flex;gap:10px;align-items:flex-start}
figcaption{font-weight:700;margin-bottom:8px;display:flex;gap:8px;align-items:center}
.tag{font-size:14px;font-weight:700;border:2px solid #14102B;border-radius:999px;padding:1px 10px;background:#fff}
.tag.after{background:#C6F432}
img{display:block;border:2px solid #14102B;border-radius:22px;background:#FBF7FF}
.watch img{border:0;border-radius:0;background:none}
.row{flex-wrap:wrap}
.note{max-width:var(--w);margin-top:8px;color:#4A4563}
`;

let taken = 0;
// What the iPhone shows of the open screen: its top `height` points, or the open sheet.
async function shot(page, height = 620) {
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); window.scrollTo(0, 0); return document.fonts.ready; });
  await page.setViewportSize({ width: 390, height });
  await page.waitForTimeout(120);
  const file = path.join(TEMP, `shot-${++taken}.png`);
  await page.screenshot({ path: file });
  return file;
}

// One picture: the pairs of a fix in a row, each "Now" beside its "After".
async function board(browser, name, title, line, pairs, { wide = 300 } = {}) {
  const fig = (tag, file, words, w) => `<figure${w ? ' class="watch"' : ''}><figcaption><span class="tag ${tag === 'After' ? 'after' : ''}">${tag}</span>${words}</figcaption><img width="${w || wide}" src="file://${file}"></figure>`;
  const html = `<meta charset="utf-8"><style>${CSS}</style><div id="b"><h1>${title}</h1><p>${line}</p><div class="row">`
    + pairs.map(p => `<div><div class="pair">${p.stays ? fig(p.stays, p.now, p.name, p.watch) : fig('Now', p.now, p.name, p.watch) + fig('After', p.after, p.name, p.watch)}</div>${p.note ? `<p class="note" style="--w:${(p.stays ? 1 : 2) * (p.watch || wide) + 10}px">${p.note}</p>` : ''}</div>`).join('') + '</div></div>';
  const file = path.join(TEMP, name + '.html');
  fs.writeFileSync(file, html);
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('file://' + file);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  await page.locator('#b').screenshot({ path: OUT + name + '.png' });
  execFileSync('pngquant', ['--force', '--skip-if-larger', '--output', OUT + name + '.png', '256', OUT + name + '.png'], { stdio: 'inherit' });
  console.log(name, Math.round(fs.statSync(OUT + name + '.png').size / 1024) + ' KB');
  await page.close();
}

// A watch screen of watch.sh, as it is and with the change in the copies of the views.
const wrist = (file, name, note) => ({ name, now: WATCH_NOW + file + '.png', after: WATCH_AFTER + file + '.png', watch: 211, note });

// "Now", then the change, then "After".
async function pair(page, name, change, { height, note } = {}) {
  const now = await shot(page, height);
  await page.evaluate(change);
  return { name, now, after: await shot(page, height), note };
}

const FIXES = {
  // 1. The pages behind the three cells take the card and the cells of Today.
  '01-pages-behind-the-cells': async browser => {
    const p = await phone(browser), { page, B, day } = p;
    const open = async (n, reply) => { await nav(page, 'Today'); await p.answer(reply); await page.locator('.cell .ccol').nth(n).click(); await page.waitForTimeout(150); };
    await open(0, B.sleepDay(day));
    await p.say('Sleep', B.bodySleep(day, B.sleepDay(day)));
    await p.say('Moved', B.bodyMoved(day, 'sleep'));
    const sleep = await pair(page, 'Sleep', () => {
      const hero = document.querySelector('.sleephero'), old = hero.querySelector('svg'), score = +old.getAttribute('aria-label').match(/\d+/)[0];
      hero.dataset.card = cellPick.card;
      old.outerHTML = bit('sleep', sleepShapes(score), old.getAttribute('aria-label'));
    }, { height: 520 });
    await page.locator('#app .pagetop [data-back]').click();
    await p.answer(B.bodyDay(day));
    await page.evaluate(() => A.readyOpen());
    const atp = await pair(page, 'ATP', () => {
      const hero = document.querySelector('.readyhero'), old = hero.querySelector('svg');
      hero.className = 'cell readyhero';
      hero.dataset.card = cellPick.card;
      hero.style.marginBottom = '16px';
      hero.style.padding = '16px';
      hero.querySelectorAll('.micro').forEach(m => { m.style.color = 'inherit'; });
      // the made-up day: ATP 72 on Go, with Load 12.6 inside its aim of 11.5 to 14.5
      old.outerHTML = scoreTor({ ready: 72, band: 'Go', load: 12.6, loadFrom: 11.5, loadTo: 14.5 }, old.getAttribute('aria-label'), 2.5, cellPick.card);
    }, { height: 520 });
    await page.evaluate(() => A.readyClose());
    await open(2, B.loadDay(day));
    await p.say('Load', B.bodyLoad(day, B.loadDay(day)));
    const load = await pair(page, 'Load', () => {
      const hero = document.querySelector('.loadhero'), old = hero.querySelector('svg');
      hero.dataset.card = cellPick.card;
      old.outerHTML = bit('load', loadShapes(12.6, [11.5, 14.5]), old.getAttribute('aria-label'));
      // the chip that says "On aim" keeps its lime
    }, { height: 520 });
    await board(browser, '01-pages-behind-the-cells', '1. Sleep, ATP and Load open on the card and cells of Today',
      'A tap on a cell opens a page with an older drawing on violet. After, the page opens with the same cell, on the card colour chosen in Settings.', [sleep, atp, load], { wide: 250 });
    await p.context.close();
  },

  // 2. One title size and one Back.
  '02-one-title-one-back': async browser => {
    const p = await phone(browser), { page, B, day } = p;
    // The round Back of the pages behind Today, with the title beside it at the size of an opened page.
    const top = () => {
      const old = document.querySelector('#app .top'), back = old.querySelector('.back'), h1 = old.querySelector('h1');
      const to = back.textContent.replace('‹', '').trim();
      old.outerHTML = `<div class="readytop pagetop"><button class="btn round" aria-label="Back to ${to}">${chevron(-1)}</button><div><h1>${h1.textContent}</h1></div></div>`;
    };
    await nav(page, 'Today');
    await p.answer();
    await page.evaluate(() => A.readyOpen());
    const atp = await pair(page, 'ATP', () => { document.querySelector('.readytop h1').style.fontSize = 'var(--f-sheet)'; }, { height: 330, note: 'ATP and This week have the title at 40. Sleep, Load and every reading have it at 28.' });
    await page.evaluate(() => A.readyClose());
    await page.evaluate(() => A.tab({ t: 'settings' }));
    const settings = await pair(page, 'Settings', top, { height: 330, note: 'Settings and its pages have a Back with words above a title at 40.' });
    await page.evaluate(() => A.sp({ p: 'targets' }));
    const targets = await pair(page, 'Daily targets', top, { height: 330 });
    await board(browser, '02-one-title-one-back', '2. One title size and one Back on every page you open',
      'A tab’s own screen keeps its title at 40. Every page opened from one gets the round Back at the left and its title at 28 beside it.', [atp, settings, targets], { wide: 250 });
    await p.context.close();
  },

  // 3. The day arrows sit around the date.
  '03-day-arrows': async browser => {
    const p = await phone(browser), { page } = p;
    const around = () => {
      const top = document.querySelector('#app .top.foodtop'), date = top.querySelector('h1 + p'), nav = top.querySelector('.datenav');
      const arrows = [...nav.querySelectorAll('[aria-label="Previous day"],[aria-label="Next day"]')];
      const prev = arrows.find(b => b.getAttribute('aria-label') === 'Previous day'), next = arrows.find(b => b.getAttribute('aria-label') === 'Next day');
      const small = 'flex:none;width:36px;height:36px;min-width:36px;min-height:36px;padding:0;box-shadow:2px 2px 0 var(--ink)';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;margin-top:6px';
      // 36 to look at, 44 to tap (README.md). On today there is no day after, so no right arrow.
      prev.style.cssText = small;
      if (next) next.style.cssText = small;
      date.style.cssText = 'margin:0;font-weight:700;color:var(--ink)';
      row.append(...[prev, date, next].filter(Boolean));
      top.firstElementChild.append(row);
      if (!nav.children.length) nav.remove();
    };
    await nav(page, 'Today');
    await p.answer();
    const today = await pair(page, 'Today', around, { height: 300, note: 'The arrow at the top right goes to the day before. It is the same button as Back on every page behind it. After, today has one arrow: there is no day after.' });
    await nav(page, 'Foods');
    await page.locator('[aria-label="Previous day"]').click();
    const foods = await pair(page, 'Foods, a past day', around, { height: 300, note: 'On a past day both arrows show. After, they hold the date between them, so they read as “this day”.' });
    await board(browser, '03-day-arrows', '3. The day arrows sit around the date',
      'The arrow for the day before looks like Back. After, the two arrows hold the date between them, and only the gear stays at the top right.', [today, foods], { wide: 300 });
    await p.context.close();
  },

  // 4. One look for waiting and one for what failed.
  '04-wait-and-failed': async browser => {
    const p = await phone(browser), { page } = p;
    // Waiting: a dashed row with its words. Failed: a coral tint notice that says the fix, with its button.
    const WAIT = 'box-shadow:none;display:flex;align-items:center;gap:10px;margin:0;padding:11px 16px;border:2px dashed var(--ink);border-radius:14px;background:var(--locked);font-size:var(--f-text);font-weight:500;color:var(--ink)';
    const wait = `el => { el.style.cssText = ${JSON.stringify(WAIT)}; }`;
    await nav(page, 'Today');
    const reading = await pair(page, 'Today, while a day is read', `(${wait})(document.querySelector('#app .top').nextElementSibling.querySelector('p,span,div') || document.querySelector('#app .top').nextElementSibling)`, { height: 250 });
    await p.answer();
    await page.evaluate(() => A.tab({ t: 'settings' }));
    await page.evaluate(() => A.sp({ p: 'health' }));
    const health = await pair(page, 'Settings, Apple Health', `(() => {
      const wait = ${wait};
      wait(document.querySelector('#leadp'));
      document.querySelector('#leadp').style.marginBottom = '12px';
      const notes = [...document.querySelectorAll('#apple .note, #scores .note')];
      wait(notes[1]);
      notes[0].outerHTML = '<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:var(--line);border-radius:14px;background:var(--coral-tint)"><span style="flex:1;font-weight:500">Your saved scores could not be read.</span><button class="btn sm">Try again</button></div>';
    })()`, { height: 730, note: 'Three looks on one page: bold words, a dashed button, grey words. And what failed is grey words that ask you to close the app.' });
    await page.evaluate(() => A.sp({ p: 'backup' }));
    const backup = await pair(page, 'Settings, Backup', `(() => { const lead = document.querySelector('#leadp') || document.querySelector('.lead p'); (${wait})(lead); lead.style.marginBottom = '12px'; })()`, { height: 330 });
    await board(browser, '04-wait-and-failed', '4. One look for “wait”, one for “this failed”',
      'Waiting is shown six ways today. After: a dashed row with its words wherever mTOR is still reading, and a coral notice with a button wherever something failed.', [reading, health, backup], { wide: 250 });
    await p.context.close();
  },

  // 5. The same names on the watch as on the iPhone.
  '05-same-names': async browser => {
    const p = await phone(browser), { page } = p;
    await nav(page, 'Today');
    await p.answer();
    await page.evaluate(() => document.querySelector('.tlinks').scrollIntoView({ block: 'center' }));
    const row = async () => { const f = path.join(TEMP, `row-${++taken}.png`); await page.locator('.tlinks').screenshot({ path: f }); return f; };
    const now = await row();
    await page.evaluate(() => { const t = [...document.querySelectorAll('.tlinks *')].find(e => e.childNodes.length === 1 && e.textContent.trim() === 'This week'); t.textContent = 'Last 7 days'; });
    const week = { name: 'Today, the last row', now, after: await row(), note: 'On Today the row opens the last 7 days. On Progress “This week” is Monday to Sunday.' };
    await page.locator('.tlinks [data-a="bodyWeekOpen"]').click();
    await page.waitForTimeout(200);
    const opened = await pair(page, 'The page that row opens', () => { document.querySelector('.readytop h1').textContent = 'Last 7 days'; }, { height: 330, note: 'The page takes the same name as its row.' });
    await board(browser, '05-same-names', '5. One name for one thing, on the watch too',
      'The watch calls its workout page “Today”, which on the iPhone is the scores. A new watch says “No program yet” when it has no data at all.', [
        wrist('10-train', 'Watch, the workout page', 'The iPhone’s tab is Train.'),
        wrist('50-first-body', 'Watch, nothing from the iPhone yet', 'It has no data of any kind, with or without a program.'),
        week,
        opened,
      ], { wide: 250 });
    await p.context.close();
  },

  // 6. Sheets end the same way.
  '06-sheets-end-the-same': async browser => {
    const p = await phone(browser), { page } = p;
    const last = () => {
      const lime = [...document.querySelectorAll('#sheet .btn.pri.full')].pop(), other = lime.nextElementSibling;
      if (other && other.matches('.btn')) lime.before(other);
    };
    const sheet = async (name, open, note) => {
      await nav(page, 'Foods');
      await page.evaluate(open);
      await page.waitForTimeout(200);
      const one = await pair(page, name, last, { height: 700, note });
      await page.evaluate(() => closeSheet());
      return one;
    };
    const amount = await sheet('Amount of a food', () => { openPicker('log', 'Lunch'); openAmount(S.foods[6]); }, 'Here the lime button is above “Back”. On “Edit weigh-in” and a logged food it is under “Delete”.');
    const replace = await sheet('Import backup', () => askReplace({ next: seed(), why: 'test', title: 'Import backup', micro: 'Backup' }), '“Cancel” moves above the lime button.');
    await nav(page, 'Foods');
    await page.evaluate(() => askReplace({ next: seed(), why: 'test', erase: true, title: 'Erase all data', micro: 'Settings' }));
    await page.waitForTimeout(200);
    const erase = { name: 'Erase all data', now: await shot(page, 800), stays: 'Stays', note: 'Its button is amber, not lime, and cannot be undone. “Cancel” stays last here.' };
    await page.evaluate(() => closeSheet());
    await board(browser, '06-sheets-end-the-same', '6. Every sheet ends with its lime button',
      'On some sheets the main button is last, on others a plain button sits under it. After, the lime button is always the last thing on a sheet. A sheet that erases has no lime button and keeps “Cancel” last.', [amount, replace, erase], { wide: 280 });
    await p.context.close();
  },

  // 7. One "workout done".
  '07-workout-done': async browser => {
    const p = await phone(browser), { page } = p;
    await nav(page, 'Train');
    const finish = () => {
      const v = ui.tr, b = blocks()[v.b];
      for (const q of trSlots(b, v.c, v.d)) for (let i = 0; i < q.need; i++)
        if (!b.sets.some(x => x.cycle === v.c && x.day === v.d && x.slot === q.s && x.set === i))
          b.sets.push({ block: v.b, cycle: v.c, day: v.d, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: today() });
      render();
    };
    // The workout's own drawing, as My day has it, in place of the tick and of the face.
    const drawing = () => workoutBadge(KIND_ICONS.Weights || KIND_ICONS.weights || Object.values(KIND_ICONS)[0], 'lilac');
    await page.evaluate(finish);
    const train = await pair(page, 'Train, the day done', `(() => {
      const card = document.querySelector('.trdone'), head = card.querySelector('.trdhead'), h2 = head.querySelector('h2'), said = head.querySelector('p');
      const sets = said.textContent.match(/\\d+ sets?/)[0], min = (said.textContent.match(/in (\\d+) min/) || [])[1];
      head.outerHTML = '<div class="fdone" role="status" style="margin:0 0 14px"><div><div><h2>' + h2.textContent.replace(' is done.', ' done') + '</h2><p class="ans">' + sets + (min ? ' · ' + min + ' minutes' : '') + '</p></div><span style="flex:none;width:56px;height:56px;display:block">' + (${drawing})() + '</span></div></div>';
    })()`, { height: 900, note: 'Train says it with a face. Focus mode says it in a lime cell with a tick. The watch has the workout’s own drawing.' });
    await page.evaluate(() => A.focusOn());
    await page.waitForTimeout(150);
    const focus = await pair(page, 'Focus mode, the day done', `(() => {
      const cell = document.querySelector('.fdone'), h2 = cell.querySelector('h2'), tick = cell.querySelector('h2').closest('div').nextElementSibling;
      h2.textContent = 'Kitchen day done';
      if (tick) tick.outerHTML = '<span style="flex:none;width:56px;height:56px;display:block">' + (${drawing})() + '</span>';
    })()`, { height: 420 });
    await board(browser, '07-workout-done', '7. One “workout done”, with the workout’s own drawing',
      'A finished workout looks different on Train, in focus mode and on the watch. After, all three name the day and show the drawing Sergio chose for that kind of workout.', [train, focus, { ...wrist('27-done', 'Watch, Done', 'The watch already names the day with its drawing.'), stays: 'Stays' }], { wide: 260 });
    await p.context.close();
  },

  // 8. Weight on the watch is body pink.
  '08-watch-weight': async browser => {
    const p = await phone(browser), { page } = p;
    await nav(page, 'Foods');
    await page.evaluate(() => A.weigh({ k: today() }));
    await page.waitForTimeout(200);
    const phoneNow = await shot(page, 620);
    await board(browser, '08-watch-weight', '8. Weight on the watch takes the colour it has on the iPhone',
      'Weight is pink on the iPhone, the colour of the body. On the watch its dish is lime, beside the lime Save. After, the dish is pink and Save is the one lime thing.', [
        wrist('34-weight', 'Watch, Weight'),
        { name: 'iPhone, Log weight', now: phoneNow, stays: 'Stays', note: 'The iPhone’s dish is already pink.' },
      ], { wide: 240 });
    await p.context.close();
  },
};

(async () => {
  const browser = await chromium.launch();
  for (const [name, draw] of Object.entries(FIXES)) if (name.startsWith(only)) await draw(browser);
  await browser.close();
  fs.rmSync(TEMP, { recursive: true });
})();
