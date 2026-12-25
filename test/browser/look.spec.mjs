// The look in docs/look.md: every text and background pair it allows can be read, and the app keeps to it on
// every screen. All data here is made up.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test, expect, setUpPhone, tab, progressScreen, fill, bodyPhone, savedFoods } from './phone.mjs';
import { openEx, openSet, dots, more, dayDots, shut, tickSet } from './train-page.mjs';
import { bodyDay, bodyHalf, bodyMonth, bodyWeek, emptyDay, habits, learningDay } from './made-up-body.mjs';

const look = readFileSync(new URL('../../docs/look.md', import.meta.url), 'utf8');

// The rows of the table under a "## " heading, without its header and divider rows.
const table = heading => (look.split(`\n## ${heading}\n`)[1] || '').split('\n## ')[0]
  .split('\n').filter(l => l.startsWith('|')).slice(2)
  .map(l => l.split('|').slice(1, -1).map(cell => cell.trim()));

const colours = Object.fromEntries(table('Colours').map(([name, hex]) => [name, hex]));
const pairs = table('Text pairs').flatMap(([text, grounds]) => grounds.split(', ').map(ground => ({ text, ground })));

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const light = c => c.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('the tokens carry the same colours as the table', () => {
  const tokens = Object.fromEntries([...look.matchAll(/--([a-z-]+):(#[0-9A-Fa-f]{6})/g)]
    .map(([, name, hex]) => [name === 'ink-on' ? 'ink on colour' : name.replaceAll('-', ' '), hex]));
  expect(tokens).toEqual(colours);
});

test('every text and background pair in the look reads at 4.5 to 1 or better', async ({ page }) => {
  for (const { text, ground } of pairs) {
    expect(colours[text], `"${text}" is in the colour table`).toMatch(/^#[0-9A-F]{6}$/);
    expect(colours[ground], `"${ground}" is in the colour table`).toMatch(/^#[0-9A-F]{6}$/);
  }
  // Text is ink or white, so these four must be listed: a broken table cannot pass by drawing nothing.
  expect([...new Set(pairs.map(p => p.text))]).toEqual(['ink', 'ink on colour', 'muted', 'white']);
  // Every colour that can hold text is drawn at least once.
  const textOnly = ['white', 'ink on colour', 'muted'];
  expect(Object.keys(colours).filter(n => !textOnly.includes(n) && !pairs.some(p => p.ground === n))).toEqual([]);

  await page.setContent(pairs.map(({ text, ground }) =>
    `<p style="color:${colours[text]};background:${colours[ground]};font:14px sans-serif;margin:0;padding:4px">${text} on ${ground}</p>`).join(''));
  const drawn = await page.locator('p').evaluateAll(ps => ps.map(p => {
    const s = getComputedStyle(p);
    return [s.color, s.backgroundColor];
  }));
  expect(drawn).toHaveLength(pairs.length);

  drawn.forEach(([color, background], i) => {
    const { text, ground } = pairs[i];
    const [fg, bg] = [color, background].map(c => c.match(/\d+/g).map(Number));
    expect([fg, bg], `${text} on ${ground} is drawn in its own colours`).toEqual([rgb(colours[text]), rgb(colours[ground])]);
    expect.soft(contrast(fg, bg), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });
});

// What is wrong with the text and controls now on screen, inside `root`: contrast under 4.5 to 1, a type size
// that is not one of the six, a control smaller than 44 by 44, or something wider than the screen.
const audit = (page, root) => page.evaluate(root => {
  const out = [], seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length;
  const rgb = c => c.match(/[\d.]+/g).map(Number);
  const solid = c => c !== 'transparent' && (rgb(c)[3] ?? 1) > 0;
  const light = c => c.slice(0, 3).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  // what is painted behind the middle of the text: a meter's fill can sit under it without being its parent
  const ground = el => {
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = el.getBoundingClientRect(), stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    let from = stack.indexOf(el), chain = from < 0 ? [] : stack.slice(from);
    if (!chain.length) for (let e = el; e; e = e.parentElement) chain.push(e);
    const hit = chain.map(e => getComputedStyle(e).backgroundColor).find(solid);
    return hit || getComputedStyle(document.body).backgroundColor;
  };
  const box = document.querySelector(root);
  for (const el of box.querySelectorAll('*')) {
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()
      || (el.matches('input:not([type=file]),textarea') ? el.value || el.placeholder : '')
      || (el.matches('select') ? el.selectedOptions[0].textContent : '');
    if (!text || el.closest('option') || !seen(el)) continue;
    const s = getComputedStyle(el), svg = el instanceof SVGElement;
    const fg = svg ? s.fill : el.matches('input,textarea') && !el.value ? getComputedStyle(el, '::placeholder').color : s.color;
    // The number in a drawing grows with it, so it is not one of the six sizes. Tor's lies on Tor's own body, and one
    // with an outline on that
    const tor = el.closest('svg.tor'), drawing = tor || el.closest('svg.bit');
    const bg = tor ? getComputedStyle(tor.querySelector('.blob')).fill : svg && s.stroke !== 'none' ? s.stroke : ground(el);
    const a = light(rgb(fg)), b = light(rgb(bg));
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) out.push(`"${text.slice(0, 40)}" reads at ${ratio.toFixed(2)} to 1 (${fg} on ${bg})`);
    const size = parseFloat(s.fontSize) * (drawing ? drawing.getBoundingClientRect().width / drawing.viewBox.baseVal.width : 1);
    // the three small ones beside "Change every day" are a picture of the looks, which its words name
    if (el.closest('.lthumb.all')) continue;
    if (drawing ? size < (el.closest('.lthumb') ? 12 : 16) : ![12, 14, 16, 20, 28, 40].includes(size)) out.push(`"${text.slice(0, 40)}" is ${size}px`);
    if (el.getBoundingClientRect().right > innerWidth + 0.5) out.push(`"${text.slice(0, 40)}" runs off the screen`);
  }
  for (const el of box.querySelectorAll('button,input:not([type=file]),select,textarea,summary')) {
    if (!seen(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) out.push(`control "${(el.ariaLabel || el.textContent).trim().slice(0, 30)}" is ${Math.round(r.width)} by ${Math.round(r.height)}`);
  }
  for (const el of [document.documentElement, ...document.querySelectorAll('.shb')]) {
    if (el.scrollWidth > el.clientWidth) out.push(`scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);
  }
  window.scrollTo(0, 0);
  return out;
}, root);
const check = async (page, name, root = 'body') => expect.soft(await audit(page, root), name).toEqual([]);

async function phone(context, { data = true } = {}) {
  const page = await setUpPhone(context);
  await page.setViewportSize({ width: 375, height: 812 });
  if (data) await fill(page, '2030-01-15');
  return page;
}
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');

// The website: Foods, Train and Progress, with Settings behind the gear on Foods. Today is the iPhone app's, below.
async function everyTab(page) {
  await check(page, 'Foods, as it opens');
  await tab(page, 'Foods');
  await check(page, 'Foods, today');
  await page.getByRole('button', { name: 'Carbs and fat' }).click();
  await check(page, 'Foods, carbs and fat opened');
  if (await page.locator('button.meal').count()) {
    await page.locator('button.meal').first().click();
    if (await page.locator('.mealin button.row.grp').count()) await page.locator('.mealin button.row.grp').click();
    await check(page, 'Foods, a meal opened');
  }
  await savedFoods(page);
  await check(page, 'Foods, saved');
  await page.locator('nav .fab').click();
  await check(page, 'the plus sheet', '#sheet');
  await page.getByLabel('Search your foods').fill('a');
  await check(page, 'the plus sheet, searching', '#sheet');
  await page.evaluate(() => closeSheet());
  await tab(page, 'Progress');
  await check(page, 'Progress');
  for (const name of await page.locator('#app [data-a="pgOpen"]').evaluateAll(els => els.map(e => e.dataset.p))) {
    await progressScreen(page, name);
    await check(page, 'Progress, ' + name);
  }
  await tab(page, 'Train');
  await check(page, 'Train');
  if (await page.locator('#app [data-a="trSheet"]').count()) {
    const sheet = await dots(page, 'Wobble press');
    await check(page, 'Train, an exercise’s sheet', '#sheet');
    for (const row of [/^Rest time/, 'Move up or down', 'How to do it']) {
      await sheet.getByRole('button', { name: row }).click();
      await check(page, 'Train, the sheet with ' + row, '#sheet');
    }
    await shut(page);
    await dayDots(page);
    await check(page, 'Train, the day’s sheet', '#sheet');
    await shut(page);
    await tickSet(page, 'Wobble press', 1);
    await check(page, 'Train, a set ticked');
    await openSet(page, 'Wobble press', 1);
    await check(page, 'Train, a done set being corrected');
    await more(page, 'Wobble press', 'Skip it today');
    await openEx(page, 'Wobble press');
    await check(page, 'Train, an exercise skipped');
  }
  await tab(page, 'Settings');
  await check(page, 'Settings');
  for (const id of ['targets', 'profile', 'health', 'chat', 'usda', 'backup', 'training']) {
    await page.evaluate(id => { A.sp({ p: id }); document.querySelectorAll('details').forEach(d => { d.open = true; }); }, id);
    await check(page, 'Settings, ' + id);
  }
  await tab(page, 'Foods');
}

test('every tab can be read and fits a 375 wide phone', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); });
  await everyTab(page);
  await savedFoods(page);
  await page.getByRole('button', { name: /^Meals ·/ }).click();
  await check(page, 'Foods, meals');
  await tab(page, 'Foods');
  await page.locator('#fmeals button.meal').first().click();
  await page.locator('.mealin button.row.grp').first().click();
  await check(page, 'Foods, a group opened');
  await page.getByRole('button', { name: 'Previous day' }).click();
  await check(page, 'a past day');
});

test('Progress’s full charts can be read and fit with sets logged', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(text => {
    addProgram(readProgram(text));
    const b = S.training.blocks['made-up-a'];
    // two cycles, the later workout over the program's time limit
    [['2030-01-02', 38], ['2030-01-09', 45]].forEach(([date, min], cycle) => {
      b.sets.push({ block: 'made-up-a', cycle, day: 0, slot: 0, set: 0, exercise: 'wobble-press', name: 'Wobble press', weight: 45 + cycle, reps: 6, done: true, date });
      const start = new Date(date + 'T17:00:00').getTime();
      b.times[cycle + '|0'] = { start, end: start + min * 60000 };
    });
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, PROGRAM);
  await progressScreen(page, 'weight');
  await expect(page.locator('#chart svg')).toBeVisible();
  await check(page, 'Progress, the weight chart');
  await progressScreen(page, 'food');
  await expect(page.locator('#foodchart svg')).toBeVisible();
  await check(page, 'Progress, the food chart');
  await progressScreen(page, 'lift');
  await expect(page.locator('#liftchart svg')).toBeVisible();
  await expect(page.locator('.lifts .row')).toHaveCount(2);
  await expect(page.locator('.chip.coral')).toHaveText('over limit');
  await page.locator('details summary').click();
  await check(page, 'Progress, training with sets');
});

test('an empty phone reads and fits too', async ({ context }) => {
  await everyTab(await phone(context, { data: false }));
});

test('over target, the save bar and a message can be read', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(() => {
    S.log['2030-01-15'].entries.push(mkEntry(S.foods[0], 900, 'Dinner'));
    S.log['2030-01-14'].entries.push(mkEntry(S.foods[0], 4000, 'Dinner')); // the week goes over as well
    render();
  });
  await expect(page.locator('#ffigs')).toContainText('kcal over');
  await check(page, 'Foods, over target');
  await page.evaluate(() => A.go({ t: 'progress', v: 'week' }));
  await check(page, 'the week with a day over target');
  await tab(page, 'Foods');
  await page.evaluate(() => { save.ok = false; showBar(); toast('Entry saved', () => {}); });
  await check(page, 'the save bar and a message');
});

test('every sheet can be read and fits', async ({ context }) => {
  const page = await phone(context);
  const sheets = {
    'log: recent': () => openPicker('log', 'Lunch', 'recent'),
    'log: foods': () => openPicker('log', 'Lunch', 'foods'),
    'log: meals': () => openPicker('log', 'Lunch', 'meals'),
    'log: USDA': () => openPicker('log', 'Lunch', 'usda'),
    'amount': () => { openPicker('log', 'Lunch'); openAmount(S.foods[6]); },
    'a saved meal': () => { openPicker('log', 'Lunch'); openMealLog(S.meals[0]); },
    'a logged food': () => openEntry(entries(ui.date)[0].id),
    'an ingredient': () => openFood(S.foods[0]),
    'a meal': () => openMeal(S.meals[0]),
    'a recipe': () => openRecipe(null),
    'burn': () => openHealthManual(),
    'weigh-in': () => openWeigh('2030-01-15'),
    'paste': () => openPaste('lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12\nlunch | Mystery\n2030-01-14 active=600 resting=1800'),
    'usual days': () => openDays(),
    'snapshots': () => openSnaps(),
    'erase': () => A.reset(),
  };
  for (const [name, open] of Object.entries(sheets)) {
    await page.evaluate(open);
    await expect(page.locator('#sheet')).toBeVisible();
    if (name === 'erase') await expect(page.locator('#sheet').getByText('Safety copy saved.')).toBeVisible();
    await check(page, name + ' sheet', '#sheet');
    await page.evaluate(() => closeSheet());
  }
});

// Today is only in the iPhone app, so the test stands in for the app. A phone 390 wide, and a smaller one.
test('Today, Ready opened and their states can be read and fit', async ({ context }) => {
  const { page, answer, answerWeek } = await bodyPhone(context);
  for (const width of [390, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await page.evaluate(() => {
      S.log['2030-01-15'] = { entries: [mkEntry(S.foods[0], 400, 'Lunch')] };
      save();
      A.tab({ t: 'today' });
      document.querySelector('#toast').classList.remove('on');
    });
    await check(page, 'Today, reading');
    for (const [name, day] of [['a full day', bodyDay], ['learning', learningDay], ['no readings', emptyDay]]) {
      await answer(day('2030-01-15'));
      await check(page, `Today, ${name}, ${width} wide`);
      if (name === 'no readings') continue;
      await page.evaluate(() => A.readyOpen());
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('ATP');
      await check(page, `ATP, ${name}, ${width} wide`);
      await page.evaluate(() => A.readyClose());
    }
    await answer(bodyDay('2030-01-15'));
    await page.evaluate(() => A.bodyWeekOpen());
    const none = { ...habits, helps: [], hurts: [], compared: 0, next: { id: 'steps', name: '8,000 steps or more', with: 3, without: 1 } };
    for (const [span, reply] of [['week', bodyWeek], ['month', bodyMonth], ['half', bodyHalf], ['week', k => bodyWeek(k, { habits: none })]]) {
      await page.evaluate(s => A.bodySpan({ s }), span);
      await answerWeek(reply('2030-01-15'));
      await check(page, `This week, ${span}, ${width} wide`);
    }
    await page.evaluate(() => A.bodyWeekClose());
    await page.evaluate(() => A.bodyEdit());
    await check(page, 'Health today sheet', '#sheet');
    await page.evaluate(() => closeSheet());
    await page.evaluate(() => A.tab({ t: 'settings' }));
    await expect(page.getByRole('heading', { name: 'Things to check' })).toBeVisible();
    await check(page, 'Settings with things to check');
    for (const choice of ['muscle', 'pulse', 'bundle']) {
      await page.evaluate(choice => { S.settings.loadLook = { choice, at: 1 }; A.tab({ t: 'today' }); }, choice);
      for (const [name, day] of [['a full day', bodyDay], ['no readings', emptyDay]]) {
        await answer(day('2030-01-15'));
        await check(page, `Today, the ${choice} look, ${name}, ${width} wide`);
      }
    }
    await page.evaluate(() => { A.tab({ t: 'settings' }); A.sp({ p: 'look' }); });
    await check(page, `Settings, Load look, ${width} wide`);
  }
});

// The faces the styles ask for, each loaded from the app's own files.
const faces = page => page.evaluate(async () => {
  const all = [...document.fonts];
  await Promise.all(all.map(f => f.load().catch(() => {})));
  return all.map(f => `${f.family.replaceAll('"', '')} ${f.weight} ${f.status}`).sort();
});
const FACES = ['Bricolage Grotesque 800 loaded',
  'DM Sans 400 loaded', 'DM Sans 500 loaded', 'DM Sans 700 loaded'];

test('with the phone set to dark, the app looks the same', async ({ context }) => {
  const page = await phone(context);
  // A face is fetched when text first needs it, and a stand-in is drawn until it arrives, so the two pictures of a
  // screen could differ by chance. Every face is loaded before the first picture.
  expect(await faces(page)).toEqual(FACES);
  for (const open of [() => {}, () => openWeigh('2030-01-15')]) {
    await page.evaluate(open);
    await page.emulateMedia({ colorScheme: 'light' });
    const lightShot = await page.screenshot();
    await page.emulateMedia({ colorScheme: 'dark' });
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
    expect((await page.screenshot()).equals(lightShot)).toBe(true);
  }
});

test('the fonts come from the app itself', async ({ context }) => {
  const page = await phone(context); // any request that leaves the app fails the test
  expect(await faces(page)).toEqual(FACES);
  await expect(page.locator('h1')).toHaveCSS('font-family', /^"?Bricolage Grotesque/);
  await expect(page.locator('body')).toHaveCSS('font-family', /^"?DM Sans/);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the first open with no connection has the right fonts', async ({ page }) => {
    const root = new URL('../../', import.meta.url);
    const types = { html: 'text/html', js: 'text/javascript', woff2: 'font/woff2', png: 'image/png' };
    const server = createServer((req, res) => {
      const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
      if (path === 'blank') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>');
      try {
        const body = readFileSync(new URL(path, root));
        // no-store: once the server is gone, only the service worker can answer
        res.writeHead(200, { 'content-type': types[path.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
      } catch (e) { res.writeHead(404).end(); }
    });
    await new Promise(done => server.listen(0, 'localhost', done));
    const app = `http://localhost:${server.address().port}/`;
    // Install the service worker from a blank page, so no font has been loaded before the connection goes: a font
    // kept in the page's memory would hide one that is missing from sw.js. The app itself registers on https only.
    await page.goto(app + 'blank');
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
    server.closeAllConnections();
    await new Promise(done => server.close(done));

    await page.goto(app);
    await expect(page.locator('h1')).toBeVisible();
    expect(await faces(page)).toEqual(FACES);
  });
});
