// Before and after pictures for docs/design/dec29-calmer/README.md. Made-up numbers only.
//
//   node docs/design/dec29-calmer/source/draw.cjs          every picture, into docs/design/dec29-calmer/
//   node docs/design/dec29-calmer/source/draw.cjs 03       only the pictures whose name starts with 03
//
// Needs Playwright 1.66.1 with its Chromium (the version of test/browser), and nothing else.
//
// iPhone: "before" is the app itself, opened from this repo on the made-up phone of test/browser. "After" is the same
// screen with the proposed changes made on the open page by `edits.js`. Nothing here changes the app.
// Watch: "before" is the picture in docs/look-culture/built/watch, drawn from the watch's own views. "After" is drawn
// by `art.js`, and so are the widgets, before and after.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const WATCH = ROOT + 'docs/look-culture/built/watch/';
const TODAY = '2030-01-15';
const only = process.argv[2] || '';
const want = name => name.startsWith(only);

(async () => {
  const B = await import(ROOT + 'test/browser/made-up-body.mjs');
  const PROGRAM = fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8');
  const browser = await chromium.launch();

  // The made-up phone of test/browser/phone.mjs, without the test runner.
  async function phone() {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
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
    await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
    await context.addInitScript({ path: __dirname + '/edits.js' });
    await context.addInitScript({ path: __dirname + '/art.js' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('error in the page:', e.message));
    await page.clock.setFixedTime(new Date(TODAY + 'T12:00:00'));
    await page.goto('http://localhost/');
    await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
    await page.evaluate(day => {
      const food = name => S.foods.find(f => f.name.startsWith(name));
      const make = (slot, list, group) => list.map(([name, g]) => mkEntry(food(name), g, slot, group));
      const breakfast = () => make('Breakfast', [['Oats', 60], ['Raspberries', 100], ['Protein powder', 30]], 'Oats bowl');
      const lunch = () => make('Lunch', [['Chicken', 227], ['Brown rice', 225]], 'Chicken and rice');
      const dinner = () => make('Dinner', [['Ground beef', 300], ['Pasta', 300]], 'Beef and pasta');
      for (let i = 14; i >= 1; i--) {
        const k = addDays(day, -i), more = i % 4 === 3 ? 1500 : 500 + (i % 3) * 120;
        S.log[k] = { entries: [...breakfast(), ...lunch(), ...dinner(), ...make('Snacks', [['Yogurt', more]])], complete: i !== 1 };
        S.health[k] = { active: 620 + (i % 5) * 40, resting: 1850 };
      }
      S.log[day] = { entries: [...breakfast(), ...lunch()], complete: false };
      save();
      render();
    }, TODAY);
    const answer = reply => page.evaluate(text => window.fuelBody(text), JSON.stringify(reply));
    return { page, answer };
  }

  // One picture of the screen. `whole`: as long as the screen is. Else what an iPhone shows when the screen opens.
  async function snap(page, { whole = true, clip } = {}) {
    await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
    const count = sel => page.evaluate(sel => D.words(document.querySelector(sel)), sel);
    if (clip) return { png: await page.locator(clip).first().screenshot(), words: await count(clip) };
    const height = whole ? await page.evaluate(() => Math.max(844, document.documentElement.scrollHeight)) : 844;
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(120);
    const shot = { png: await page.screenshot(), words: await count('#app'), height };
    await page.setViewportSize({ width: 390, height: 844 });
    return shot;
  }

  // Lays pictures side by side under their captions, and saves the board. items: [{ caption, png, words, width }]
  async function board(name, title, note, items, columns = 2, width = 300) {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
    const face = (file, family, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
    const css = face('bricolage-grotesque-latin-800.woff2', 'B', 800) + face('dm-sans-latin-400.woff2', 'D', 400) + face('dm-sans-latin-700.woff2', 'D', 700) + `
      body{margin:0;background:#F1EAFF;font-family:D,system-ui,sans-serif;color:#14102B}
      #b{width:max-content;padding:24px}
      h1{font-family:B;font-size:26px;margin:0 0 4px}
      .n{font-size:16px;max-width:${Math.max(560, columns * (width + 20) - 20)}px;margin:0 0 18px;line-height:1.35}
      .g{display:grid;grid-template-columns:repeat(${columns},max-content);gap:22px 20px;align-items:start}
      .c{font-weight:700;font-size:16px;margin:0 0 6px}.c span{font-weight:400;margin-left:8px}
      img{display:block;border-radius:12px;outline:2px solid #14102B}`;
    const cell = i => `<div><p class="c">${i.caption}${i.words != null ? `<span>${i.words} words</span>` : ''}</p><img src="data:image/png;base64,${i.png.toString('base64')}" style="width:${i.width || width}px"></div>`;
    await page.setContent(`<style>${css}</style><div id="b"><h1>${title}</h1><p class="n">${note}</p><div class="g">${items.map(cell).join('')}</div></div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#b').screenshot({ path: OUT + name + '.png' });
    await page.close();
    console.log(name, JSON.stringify(items.map(i => [i.caption, i.words, i.height])));
  }
  const nav = (page, name) => page.locator('nav').getByRole('button', { name, exact: true }).click();

  // ---------- iPhone ----------
  if (want('01-today')) {
    const p = await phone();
    const open = () => p.answer(B.bodyDay(TODAY));
    await open();
    const items = [{ caption: 'Before', ...await snap(p.page) }];
    await p.page.evaluate(() => D.today('rows'));
    items.push({ caption: 'After, A: Health as rows', ...await snap(p.page) });
    await p.page.evaluate(() => D.dark());
    const dark = { caption: 'A in dark, not built', ...await snap(p.page) };
    await p.page.context().close();
    const q = await phone();
    await q.answer(B.bodyDay(TODAY));
    await q.page.evaluate(() => D.today('tiles'));
    items.push({ caption: 'After, B: Health as tiles', ...await snap(q.page) }, dark);
    await q.page.context().close();
    await board('01-today', 'Today', 'The button names the workout. My day lists only what happened. A is recommended: the six readings as one card of thin rows.', items, 4, 270);
  }

  if (want('02-foods')) {
    const p = await phone();
    await nav(p.page, 'Foods');
    const items = [{ caption: 'Before', ...await snap(p.page) }];
    await p.page.evaluate(() => D.foods());
    items.push({ caption: 'After', ...await snap(p.page) });
    await p.page.evaluate(() => D.dark());
    items.push({ caption: 'After, in dark, not built', ...await snap(p.page) });
    await p.page.context().close();
    await board('02-foods', 'Foods', 'One lime Add, for the next meal. It logs the amount on its row in one tap. What fits is one row, opened when wanted.', items, 3, 270);
  }

  if (want('03-train')) {
    const p = await phone();
    await nav(p.page, 'Train');
    const items = [{ caption: 'Before, as Train opens', ...await snap(p.page, { whole: false }) }];
    await p.page.evaluate(() => D.train());
    items.push({ caption: 'After, as Train opens', ...await snap(p.page, { whole: false }) });
    await p.page.context().close();
    const q = await phone();
    await nav(q.page, 'Train');
    await q.page.getByRole('button', { name: /^Done, start rest, / }).first().click();
    await q.page.waitForTimeout(300);
    items.push({ caption: 'The rest bar, before', ...await snap(q.page, { clip: '#rest' }) });
    await q.page.evaluate(() => D.rest());
    items.push({ caption: 'The rest bar, after', ...await snap(q.page, { clip: '#rest' }) });
    await q.page.context().close();
    await board('03-train', 'Train, a workout in progress', 'What an iPhone shows when Train opens. Before, the lime button is under the tab bar. After, only the set to do now has fields.', items, 2, 300);
  }

  if (want('04-focus')) {
    const p = await phone();
    await nav(p.page, 'Train');
    await p.page.getByRole('button', { name: 'Day, focus and program guide' }).click();
    await p.page.locator('#sheet').getByRole('button', { name: /^Focus/ }).click();
    await p.page.waitForTimeout(300);
    const items = [{ caption: 'Before', ...await snap(p.page) }];
    await p.page.evaluate(() => D.focus());
    items.push({ caption: 'After', ...await snap(p.page) });
    await p.page.context().close();
    await board('04-focus', 'Focus mode', 'As on Train’s card: one set to do now with its fields and the lime button, a line for each other set. The rest is behind the three dots.', items, 2, 300);
  }

  // ---------- the watch and the widgets, drawn (see art.js) ----------
  const stage = await phone();
  await stage.answer(B.bodyDay(TODAY));
  async function art(what, look) {
    await stage.page.evaluate(([what, look]) => Art.show(what, look), [what, look]);
    await stage.page.evaluate(() => document.fonts.load('500 12px "DM Mono"').then(() => document.fonts.ready));
    await stage.page.waitForTimeout(80);
    return { png: await stage.page.locator('#art').screenshot(), words: await stage.page.evaluate(() => D.words(document.querySelector('#art'))) };
  }
  const built = file => ({ png: fs.readFileSync(WATCH + file) });
  const DRAWN = 'Before is drawn from the watch’s own views. After is a drawing. 211 by 257 points, the Apple Watch Ultra.';
  async function watch(name, title, note, before, afters) {
    if (!want(name)) return;
    const items = [];
    for (const [look, word] of [['L', 'Light'], ['K', 'Black']]) {
      items.push({ caption: `Before, ${word}`, ...built(`${before}-${word.toLowerCase()}.png`) });
      for (const [what, caption] of afters) items.push({ caption: `${caption}, ${word}`, ...await art(what, look) });
    }
    await board(name, title, note + ' ' + DRAWN, items, afters.length + 1, 211);
  }
  await watch('05-watch-set', 'Watch, one exercise', 'The target line was cut off at “Add 5 lb on…”. It goes: the boxes hold the target.', 'set', [['set', 'After']]);
  await watch('06-watch-rest', 'Watch, rest', 'A true circle of dots, in the 105 points the screen leaves once the words are one line.', 'rest-change', [['rest', 'After']]);
  await watch('07-watch-food', 'Watch, Food', 'A is recommended: both meals show above the page dots, so a usual meal is one tap. B is taller and cuts the second meal.', 'food', [['foodRing', 'After, A: small ring'], ['foodBars', 'After, B: bars']]);

  // A part of a picture in the repo, cut out: the widget as its own code draws it.
  async function cut(file, x, y, w, h) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(`<body style="margin:0"><img src="data:image/png;base64,${fs.readFileSync(ROOT + file).toString('base64')}" style="display:block;margin:${-y}px 0 0 ${-x}px">`);
    const png = await page.screenshot();
    await page.close();
    return { png };
  }
  if (want('08-widgets')) {
    const items = [];
    for (const [what, caption, width] of [['mediumNow', 'Body, before', 364], ['mediumA', 'Body after, A: two readings', 364], ['mediumB', 'Body after, B: four, no icons', 364], ['built', 'Body and food, before, as built', 364], ['foodA', 'Body and food after, A', 364], ['smallNow', 'Small, before', 170], ['smallAfter', 'Small, after', 170]])
      items.push({ caption, ...(what === 'built' ? await cut('docs/widgets/built/medium.png', 52, 896, 650, 302) : await art(what)), width });
    await board('08-widgets', 'Home Screen widgets', 'A is recommended: Tor larger and two readings, each with its bar. With A, “Body and food” holds food only: Sleep and Load leave it. The violet cell is the same in light and dark. Drawn, not taken from an iPhone.', items, 3, 364);
  }
  await browser.close();
})();
