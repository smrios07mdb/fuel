// Before and after pictures for docs/declutter.md. Made-up numbers only.
//
//   node docs/declutter/source/draw.cjs            every picture, into docs/declutter/
//   node docs/declutter/source/draw.cjs 03         only the pictures whose name starts with 03
//   python3 docs/declutter/source/small.py         then, to bring the files to a quarter of their size
//
// Needs Playwright with Chromium, as the other folders' shot.cjs do. Nothing else to install.
//
// "Before" is the app itself: this opens the repo's index.html on the made-up phone of test/browser (the same made-up
// program, food and health day), and takes the picture. "After" is the same screen with the changes of
// docs/declutter.md made on the open page, by the functions in `edits.js` beside this file. Nothing here changes the
// app: it is a drawing of a proposal. The widgets and the watch are not the page, so `apple.js` draws them in the open
// page with the page's own Tor, mitochondrion and heart, from apple/PhoneWidget and apple/Watch/Body.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const TODAY = '2030-01-15';
const only = process.argv[2] || '';
const counts = {};

(async () => {
  const B = await import(ROOT + 'test/browser/made-up-body.mjs');
  const PROGRAM = fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8');
  const browser = await chromium.launch();

  // The made-up phone of test/browser/phone.mjs (setUpPhone, bodyPhone and fill), without the test runner.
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
    await context.addInitScript({ path: __dirname + '/apple.js' });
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
      for (let i = 27; i >= 0; i--) {
        const k = addDays(day, -i);
        S.weights[k] = 82 + i * 0.06 + (i % 3) * 0.25;
        S.body[k] = { fat: 18 + i * 0.05 + (i % 2) * 0.3 };
      }
      S.log[day] = { entries: [...breakfast(), ...lunch()], complete: false };
      S.targets.goalKg = 79;
      save();
      render();
    }, TODAY);
    const send = fn => reply => page.evaluate(([fn, text]) => window[fn](text), [fn, JSON.stringify(reply)]);
    return { page, answer: send('fuelBody'), answerReading: send('fuelBodyReading'), answerMoved: send('fuelBodyMoved'), answerLoad: send('fuelBodyLoad'), answerSleep: send('fuelBodySleep'), answerWorkout: send('fuelBodyWorkout') };
  }

  // One picture of the screen, as long as the screen is, with the tab bar at its foot. `clip`: only that part.
  async function snap(page, clip) {
    await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
    if (clip) return { png: await page.locator(clip).first().screenshot(), words: await page.evaluate(sel => D.words(document.querySelector(sel)), clip) };
    await page.setViewportSize({ width: 390, height: 844 });
    const height = await page.evaluate(() => Math.max(844, document.documentElement.scrollHeight));
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(120);
    const shot = { png: await page.screenshot(), words: await page.evaluate(() => D.words(document.querySelector('.sheet.on') || document.querySelector('#app'))) };
    await page.setViewportSize({ width: 390, height: 844 });
    return shot;
  }

  // Lays pictures side by side under their captions, and saves the board. items: [{ caption, png, words, width }]
  async function board(name, title, note, items, columns = 2) {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
    const face = (file, family, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
    const fonts = fs.readdirSync(ROOT + 'fonts');
    const pick = re => fonts.find(f => re.test(f));
    const css = face(pick(/bricolage.*800/), 'B', 800) + face(pick(/dm-sans.*(500|400)/), 'D', 400) + `
      body{margin:0;background:#F1EAFF;font-family:D,system-ui,sans-serif;color:#14102B}
      #b{width:max-content;padding:28px}
      h1{font-family:B;font-size:30px;margin:0 0 6px}
      .n{font-size:17px;max-width:${columns * 414 - 24}px;margin:0 0 22px;line-height:1.35}
      .g{display:grid;grid-template-columns:repeat(${columns},max-content);gap:26px 24px;align-items:start}
      .c{font-family:B;font-size:20px;margin:0 0 8px}.c span{font-family:D;font-size:17px;margin-left:8px}
      img{display:block;border-radius:14px;outline:2px solid #14102B}`;
    const cell = i => `<div><p class="c">${i.caption}${i.words != null ? `<span>${i.words} words</span>` : ''}</p><img src="data:image/png;base64,${i.png.toString('base64')}" style="width:${i.width || 390}px"></div>`;
    await page.setContent(`<style>${css}</style><div id="b"><h1>${title}</h1><p class="n">${note}</p><div class="g">${items.map(cell).join('')}</div></div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#b').screenshot({ path: OUT + name + '.png' });
    await page.close();
    counts[name] = items.filter(i => i.words != null).map(i => [i.caption, i.words]);
    console.log(name, JSON.stringify(counts[name]));
  }

  // A screen before and after: `go` opens it, `edit` is the name of its function in edits.js.
  async function pair(name, title, note, go, edit, clip) {
    if (!name.startsWith(only)) return;
    const p = await phone();
    await go(p);
    const before = await snap(p.page, clip);
    await p.page.evaluate(name => D[name](), edit);
    const after = await snap(p.page, clip);
    await board(name, title, note, [{ caption: 'Before', ...before }, { caption: 'After', ...after }]);
    await p.page.context().close();
  }
  const nav = (page, name) => page.locator('nav').getByRole('button', { name, exact: true }).click();
  const todayOn = day => async p => { await p.answer(day); };

  // ---------- Today ----------
  // The card in the two versions asked for on Dec 26: the names above the drawings, and no names.
  const VERSIONS = [['top', 'After, names on top'], ['none', 'After, no names']];
  if ('01-today'.startsWith(only)) {
    const p = await phone();
    await p.answer(B.bodyDay(TODAY));
    const items = [{ caption: 'Before', ...await snap(p.page) }];
    for (const [names, caption] of VERSIONS) {
      await p.answer(B.bodyDay(TODAY));
      await p.page.evaluate(names => D.today(names), names);
      items.push({ caption, ...await snap(p.page) });
    }
    await board('01-today', 'Today', 'A Go day with Kitchen day planned. The card has no sentence. Sleep and Load each get a bar.', items, 3);
    await p.page.context().close();
  }

  if ('02-the-row'.startsWith(only)) {
    const p = await phone();
    await p.answer(B.bodyDay(TODAY));
    const items = [{ caption: 'Now', ...await snap(p.page, '.cell') }];
    for (const [shape, caption] of [['A', 'A. Number first'], ['B', 'B. Tags'], ['C', 'C. Bars, the one chosen']]) {
      await p.answer(B.bodyDay(TODAY));
      await p.page.evaluate(shape => D.card({ shape, button: 'Start workout' }), shape);
      items.push({ caption, ...await snap(p.page, '.cell') });
    }
    await board('02-the-row', 'The row under the three drawings', 'The three shapes that were drawn for the hours of sleep and the Load aim. Bars were chosen.', items);
    await p.page.context().close();
  }

  if ('03-today-states'.startsWith(only)) {
    const p = await phone();
    const kitchen = { name: 'Kitchen day', done: false, started: false, open: '' }, done = { ...kitchen, done: true, started: true };
    const states = [
      ['Go, workout planned', B.bodyDay(TODAY), kitchen, { button: 'Start workout' }],
      ['A rest day', B.bodyDay(TODAY), null, {}],
      ['Low ATP: Ease off', B.bodyDay(TODAY, { ready: 48, band: 'Ease off', readyDiff: -15, loadFrom: 10.5, loadTo: 12.5, load: 4.2 }), kitchen, { button: 'Start workout' }],
      ['Low ATP: Rest', B.bodyDay(TODAY, { ready: 31, band: 'Rest', readyDiff: -32, loadFrom: 0, loadTo: 10.5, load: 2.4 }), kitchen, { button: 'Start workout', plain: true }],
      ['After the workout', B.bodyDay(TODAY), done, { button: 'Open Foods' }],
      ['No reading', B.emptyDay(TODAY), kitchen, { line: 'No readings yet.', sub: 'Wear your watch to bed and through the day.', button: 'Start workout' }],
    ];
    const items = [];
    for (const [caption, day, workout, after] of states) {
      const before = async () => {
        await p.answer(day);
        await p.page.evaluate(([day, k, workout]) => { document.querySelector('.cell').outerHTML = cellCard(day, k, workout); }, [day, TODAY, workout]);
      };
      await before();
      items.push({ caption: caption + ', before', ...await snap(p.page, '.cell') });
      for (const [names, text] of VERSIONS) {
        await before();
        await p.page.evaluate(after => D.card(after), { names, ...after });
        items.push({ caption: text, ...await snap(p.page, '.cell') });
      }
    }
    await board('03-today-states', 'The card on other days', 'No sentence about Go, the workout or a rest day. Tor’s colour and eyes say the band. Only “No readings yet” stays, because it is not about the day but about a watch that was not worn.', items, 3);
    await p.page.context().close();
  }

  // ---------- the pages behind Today's cards ----------
  await pair('04-atp', 'ATP', 'Opened from Tor on Today.', async p => {
    await p.answer(B.bodyDay(TODAY));
    await p.page.locator('.cell .ccol').nth(1).click();
  }, 'atp');
  await pair('05-sleep', 'Sleep', 'Opened from the mitochondrion on Today.', async p => {
    await p.answer(B.sleepDay(TODAY));
    await p.page.locator('.cell .ccol').first().click();
    await p.answerSleep(B.bodySleep(TODAY));
  }, 'sleep');
  await pair('06-load', 'Load', 'Opened from the heart on Today.', async p => {
    await p.answer(B.loadDay(TODAY));
    await p.page.locator('.cell .ccol').nth(2).click();
    await p.answerLoad(B.bodyLoad(TODAY));
  }, 'load');
  await pair('07-reading', 'A health reading', 'Heart rate variability, opened from its tile on Today. The other readings change the same way.', async p => {
    await p.answer(B.bodyDay(TODAY));
    await p.page.locator('.mc[data-id="hrv"]').click();
    await p.answerReading(B.bodyReading(TODAY, 'hrv'));
    await p.answerMoved(B.bodyMoved(TODAY, 'hrv'));
  }, 'reading');

  await pair('07b-workout', 'A workout', 'The walk, opened from its row in My day.', async p => {
    const day = B.bodyDay(TODAY);
    await p.answer(day);
    await p.page.locator('.row', { hasText: 'Walk' }).first().click();
    await p.answerWorkout(B.bodyWorkout(day, 'Walking'));
  }, 'workout');

  // ---------- the tabs ----------
  await pair('08-foods', 'Foods', 'Today’s food.', async p => { await nav(p.page, 'Foods'); }, 'foods');
  await pair('09-saved-foods', 'Saved foods', 'The other half of Foods.', async p => {
    await nav(p.page, 'Foods');
    await p.page.getByRole('button', { name: 'Saved foods', exact: true }).click();
  }, 'saved');
  await pair('10-train', 'Train', 'The day’s workout.', async p => { await nav(p.page, 'Train'); }, 'train');
  await pair('11-progress', 'Progress', 'The tab itself.', async p => { await nav(p.page, 'Progress'); }, 'progress');
  const progress = name => async p => {
    await nav(p.page, 'Progress');
    await p.page.locator(`#app [data-a="pgOpen"][data-p="${name}"]`).first().click();
  };
  await pair('12-day-by-day', 'Day by day', 'Opened from “This week” on Progress and on Today.', progress('week'), 'week');
  await pair('13-weight', 'Weight', 'Opened from Progress.', progress('weight'), 'weight');
  const settings = name => async p => {
    await p.answer(B.bodyDay(TODAY));
    await p.page.getByRole('button', { name: /^Settings(,|$)/ }).click();
    if (name) await p.page.evaluate(sp => { ui.sp = sp; render(); }, name);
    await p.page.waitForTimeout(300);
  };
  await pair('14-settings', 'Settings', 'Opened from the gear on Today.', settings(), 'settings');
  await pair('15-apple-health', 'Settings, Apple Health', 'On this made-up phone nothing answers for Apple Health, so two lines read as still waiting.', settings('health'), 'health');
  await pair('16-backup', 'Settings, Backup', 'The same holds for iCloud Drive here.', settings('backup'), 'backup');

  // ---------- the widgets and the watch, drawn (see apple.js) ----------
  async function drawn(name, title, note, list, columns = 2) {
    if (!name.startsWith(only)) return;
    const p = await phone();
    await p.answer(B.bodyDay(TODAY));
    const items = [];
    for (const [caption, what, after, scale = 1] of list) {
      await p.page.evaluate(([what, after]) => Apple.show(what, after), [what, after]);
      await p.page.evaluate(() => document.fonts.ready);
      const size = await p.page.locator('#art').boundingBox();
      items.push({ caption, png: await p.page.locator('#art').screenshot(), words: await p.page.evaluate(() => D.words(document.querySelector('#art'))), width: Math.round(size.width * scale) });
    }
    await board(name, title, note, items, columns);
    await p.page.context().close();
  }
  const DRAWN = 'Drawn from the Swift code and the pictures in the repo, not taken from an iPhone.';
  await drawn('17-widget-medium', 'Medium widget', DRAWN + ' No sticker in any band. Tor’s colour and eyes say it.', [
    ['Go, before', 'medium', false], ['Go, after', 'medium', true], ['Ease off, before', 'mediumEase', false], ['Ease off, after', 'mediumEase', true]]);
  await drawn('18-widget-large', 'Large widget', DRAWN + ' The same card as on Today: names on top, a bar under Sleep and Load, no sentence. No sticker in any band.', [
    ['Go, before', 'large', false], ['Go, after', 'large', true], ['Ease off, before', 'largeEase', false], ['Ease off, after', 'largeEase', true]]);
  await drawn('19-widget-small', 'Small widget', DRAWN + ' No sticker in any band.', [['Go, before', 'small', false, 1.6], ['Go, after', 'small', true, 1.6], ['Ease off, before', 'smallEase', false, 1.6], ['Ease off, after', 'smallEase', true, 1.6]]);
  await drawn('20-watch-body', 'Watch, Body', DRAWN + ' Light look, top of the page. Tor shows the live number, 58; the morning’s was 72.', [
    ['Before', 'watch', false, 1.7], ['After', 'watch', true, 1.7]]);

  fs.writeFileSync(OUT + 'source/words.json', JSON.stringify(counts, null, 1) + '\n');
  await browser.close();
})();
