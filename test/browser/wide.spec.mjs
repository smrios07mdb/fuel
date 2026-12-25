// The wide screens (docs/today-health.md, "iPad and the website"): a phone upright and sideways, an iPad mini both
// ways, a small laptop and a 32 inch monitor. On each, nothing runs off the screen, out of its card or over another card, no text is too
// small, and the columns stand where the approved pictures put them. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, bodyPhone, tab, progressScreen, savedFoods, fill, GEAR } from './phone.mjs';
import { tickSet } from './train-page.mjs';
import { bodyDay, emptyDay, learningDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
// a phone, the same phone sideways, an iPad mini upright and sideways, a small laptop, a 32 inch monitor
const SIZES = [[390, 844], [844, 390], [744, 1133], [1133, 744], [1280, 800], [2560, 1440]];
// The strip at each side of a sideways phone that its camera cutout takes. A test browser has none, so it is set here.
const CUTOUT = 59;
const cutout = page => page.evaluate(px => ['--safe-l', '--safe-r'].forEach(v => document.documentElement.style.setProperty(v, px + 'px')), CUTOUT);
const columnsAt = width => (width < 700 ? 1 : width < 1040 ? 2 : 3);

// What is wrong with the screen as it is now, inside `root`. `sizes`: also hold its text to the reading rules of the
// new screens (Today, Foods, Train, Progress, Sets per muscle). The older screens behind them are only held to fit.
const audit = (page, root, sizes) => page.evaluate(([root, sizes]) => {
  const out = [], seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length;
  const name = el => `"${(el.textContent.trim() || el.ariaLabel || el.className).toString().slice(0, 40)}"`;
  const box = document.querySelector(root), range = document.createRange();
  const side = parseFloat(document.documentElement.style.getPropertyValue('--safe-l')) || 0; // set by cutout()
  for (const el of box.querySelectorAll('*')) {
    if (!seen(el) || el.matches('.sr')) continue; // .sr: the words only VoiceOver reads, which are never drawn
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const words = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (words.length && !el.closest('option')) {
      // 16 and up, but 14 for units and chips, and 12 for tab names
      const least = el.closest('nav button[data-t]') ? 12 : el.matches('.u,.u *,.k small,.chip,.badge') ? 14 : 16;
      if (sizes && parseFloat(s.fontSize) < least) out.push(`${name(el)} is ${s.fontSize}`);
      // every line of the text is on the screen, and inside the card, cell or button that holds it
      const frame = el.closest('.card,.mc,.cell,.btn,.chip,.seg,.alert');
      const f = frame && frame.getBoundingClientRect();
      for (const word of words) {
        range.selectNodeContents(word);
        for (const t of range.getClientRects()) {
          if (t.left < -0.5 || t.right > innerWidth + 0.5) out.push(`${name(el)} runs off the screen`);
          if (f && (t.left < f.left - 0.5 || t.right > f.right + 0.5)) out.push(`${name(el)} runs out of its box`);
        }
      }
    }
    if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`${name(el)} is wider than the screen`);
    // Settings and the other one-column screens are centred, far from the sides
    if (r.width && el.matches('#app *') && (r.left < side - 0.5 || r.right > innerWidth - side + 0.5)) out.push(`${name(el)} is under the camera cutout`);
    // cut: more inside than shows. An input's own text scrolls, which is how an input works
    if (!el.matches('input,textarea,select,svg *') && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut at the side`);
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) out.push(`${name(el)} ends in dots`);
  }
  // no card lies over another
  const cards = [...box.querySelectorAll('.card,.mc,.cell')].filter(seen);
  cards.forEach((a, i) => cards.slice(i + 1).forEach(b => {
    if (a.contains(b) || b.contains(a)) return;
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(`${name(a)} lies over ${name(b)}`);
  }));
  for (const el of [document.documentElement, ...document.querySelectorAll('.shb')]) {
    if (el.scrollWidth > el.clientWidth) out.push(`scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);
  }
  return out;
}, [root, sizes]);
const check = async (page, name, root = 'body') => expect.soft(await audit(page, root, true), name).toEqual([]);
const fits = async (page, name, root = 'body') => expect.soft(await audit(page, root, false), name).toEqual([]);
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png') });
const rect = locator => locator.boundingBox();
// how many columns the boxes stand in
const columns = async (...locators) => new Set(await Promise.all(locators.map(async l => Math.round((await rect(l)).x)))).size;

// The made-up program, with muscles and an aim for them, and two weeks of food with today's lunch and dinner to come.
async function fillAll(page) {
  await page.evaluate(() => { document.fonts.forEach(f => f.load()); });
  await page.evaluate(() => document.fonts.ready);
  await fill(page, TODAY);
  const program = structuredClone(PROGRAM);
  program.volume = { low: 6, high: 12, muscles: ['Attic', 'Cellar', 'Porch', 'Shed'] };
  ['Attic', 'Cellar', 'Porch', 'Shed'].forEach(m => { program.exercises['made-' + m] = { name: 'Made-up ' + m, muscles: [m] }; });
  await page.evaluate(text => {
    addProgram(readProgram(text));
    const b = S.training.blocks['made-up-a'];
    [['Attic', 4], ['Cellar', 8], ['Porch', 14]].forEach(([m, n], day) => {
      for (let i = 0; i < n; i++) b.sets.push({ block: 'made-up-a', cycle: 1, day, slot: 9, set: i, exercise: 'made-' + m, name: m, weight: 10, reps: 9, done: true, date: '2030-01-14' });
    });
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, JSON.stringify(program));
}
const quiet = page => page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); window.scrollTo(0, 0); });
// The page of a wide screen is no wider than 1,240, and centred.
async function centred(page, width) {
  const app = await rect(page.locator('#app'));
  expect(app.width).toBeLessThanOrEqual(1240);
  expect(Math.abs(app.x - (width - app.x - app.width))).toBeLessThanOrEqual(1);
}

for (const [width, height] of SIZES) {
  test(`the website fits ${width} wide`, async ({ context }) => {
    test.setTimeout(90_000);
    const page = await setUpPhone(context, { viewport: { width, height } });
    await fillAll(page);
    if (height < 500) await cutout(page);
    const n = columnsAt(width), top = width >= 1040;
    const nav = page.locator('nav');

    await tab(page, 'Foods');
    await quiet(page);
    await check(page, 'Foods');
    await shot(page, 'website-foods');
    await centred(page, width);
    expect(await columns(page.locator('#ffigs'), page.locator('#fmeals'), page.locator('#ffits .card'))).toBe(n);
    expect(await columns(page.locator('#ffits .card'), page.locator('#fquick'))).toBe(1);
    // across the top with Add and the gear on the right, or along the bottom with the plus
    const bar = await rect(nav);
    if (top) {
      expect(bar.y).toBe(0);
      expect(bar.width).toBe(width);
      await expect(nav.getByRole('button')).toHaveText(['Foods', 'Train', 'Progress', 'Add', /^\d*$/]);
      const add = await rect(nav.getByRole('button', { name: 'Add', exact: true })), gear = await rect(nav.getByRole('button', { name: GEAR }));
      expect((await rect(nav.locator('.gear svg'))).width).toBeGreaterThanOrEqual(20); // not squeezed by the tabs' padding
      expect(add.x).toBeGreaterThan((await rect(nav.getByRole('button', { name: 'Progress' }))).x + 200);
      expect(gear.x).toBeGreaterThan(add.x);
      expect(width - gear.x - gear.width).toBeLessThanOrEqual(30);
    } else {
      expect(bar.y + bar.height).toBe(height);
      await expect(nav.getByRole('button')).toHaveText(['Foods', '', 'Train', 'Progress']);
    }
    await expect(page.getByRole('button', { name: GEAR })).toHaveCount(1);
    await expect(page.locator('#app h2').filter({ visible: true }).first()).toHaveText(n > 1 ? 'Left today' : 'Today’s meals');
    await page.getByRole('button', { name: 'Carbs and fat' }).click();
    await page.locator('#fmeals button.meal').first().click();
    await check(page, 'Foods, opened up');

    await savedFoods(page);
    await quiet(page);
    await (n > 1 ? check : fits)(page, 'Saved foods'); // on a phone it is as it was
    await page.locator('#app [data-a="seg"][data-s="meals"]').click();
    await (n > 1 ? check : fits)(page, 'Saved foods, meals');
    await page.locator('#app [data-a="seg"][data-s="foods"]').click();
    expect(await columns(page.locator('#app .seg:has([data-a="seg"])'), page.locator('#flist'))).toBe(n > 1 ? 2 : 1);
    await page.getByRole('button', { name: 'Today', exact: true }).click();

    // Add opens the sheet from here too
    await (top ? nav.getByRole('button', { name: 'Add', exact: true }) : nav.locator('.fab')).click();
    await check(page, 'the plus sheet', '#sheet');
    await page.evaluate(() => closeSheet());

    await tab(page, 'Train');
    await page.evaluate(() => { ui.tr = { b: 'made-up-a', c: 0, d: 0 }; render(); }); // the day with two exercises
    await quiet(page);
    await check(page, 'Train');
    await shot(page, 'website-train');
    const open = page.locator('#app .ex').first(), next = page.locator('#app .trlist').filter({ has: page.locator('[data-a="trOpenEx"]') }).first();
    expect(await columns(open, next)).toBe(n > 1 ? 2 : 1);
    await tickSet(page, 'Wobble press', 1);
    await quiet(page);
    await (n > 1 ? check : fits)(page, 'Train, resting'); // the phone's rest bar is as it was
    // every set ticked: the day is done
    await page.evaluate(() => {
      const b = S.training.blocks['made-up-a'];
      for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need; i++) if (!(q.logs[i] && q.logs[i].done)) b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: today() });
      A.restSkip();
      save();
      render();
    });
    await quiet(page);
    await check(page, 'Train, day done');

    await tab(page, 'Progress');
    await quiet(page);
    await check(page, 'Progress');
    await shot(page, 'website-progress');
    await centred(page, width);
    const week = page.locator('#app .weekcard'), muscles = page.locator('#muscles .card'), trends = page.locator('#trends .card');
    expect(await columns(week, muscles)).toBe(n > 1 ? 2 : 1);
    expect(await columns(week, trends)).toBe(1);
    for (const name of await page.locator('#app [data-a="pgOpen"]').evaluateAll(els => els.map(e => e.dataset.p))) {
      await progressScreen(page, name);
      await quiet(page);
      await (name === 'muscles' ? check : fits)(page, 'Progress, ' + name);
    }

    // focus mode has no tabs: nothing is kept free for them, and the rest bar stays above Previous and Next
    await tab(page, 'Train');
    await page.evaluate(() => { ui.tr = { b: 'made-up-a', c: 0, d: 1 }; A.focusOn(); });
    await tickSet(page, 'Sofa lift', 1);
    await quiet(page);
    await expect(nav).toBeHidden();
    expect((await rect(page.locator('#app .fhead'))).y).toBeLessThan(40);
    const rest = await rect(page.locator('#rest')), fnav = await rect(page.locator('#app .fnav'));
    expect(rest.y + rest.height).toBeLessThanOrEqual(fnav.y);
    await page.evaluate(() => { A.restSkip(); ui.focus = null; render(); });
    // the save bar stays above the tabs across the top, and above the page
    await page.evaluate(() => { save.ok = false; showBar(); });
    if (top) await expect.poll(async () => (await rect(nav)).y - (await rect(page.locator('#bar'))).height).toBeGreaterThanOrEqual(-0.5);
    await expect.poll(async () => (await rect(page.locator('#app h1'))).y - (await rect(top ? nav : page.locator('#bar'))).height - (top ? (await rect(page.locator('#bar'))).height : 0)).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => { save.ok = true; showBar(); });

    await page.evaluate(() => A.tab({ t: 'settings' }));
    await quiet(page);
    await fits(page, 'Settings');
    expect((await rect(page.locator('#app'))).width).toBeLessThanOrEqual(520);
  });

  test(`Today in the app fits ${width} wide`, async ({ context }) => {
    test.setTimeout(90_000);
    const { page, answer } = await bodyPhone(context);
    await page.setViewportSize({ width, height });
    await fillAll(page);
    if (height < 500) await cutout(page);
    // the day of the approved pictures: the workout done, protein still to go
    await page.evaluate(k => {
      const b = S.training.blocks['made-up-a'];
      for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need; i++) b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: k });
      save();
      A.tab({ t: 'today' });
    }, TODAY);
    const n = columnsAt(width);
    const cell = page.locator('#app .cell'), dials = cell.locator('.cdials'), say = cell.locator('.msg');
    const myday = page.locator('#myday'), links = page.locator('#app .tlinks'), health = page.locator('#app .cells');
    const done = bodyDay(TODAY, { load: 6.3, loadFrom: 6, loadTo: 8 });
    await answer(done);
    await quiet(page);
    await check(page, 'Today');
    await shot(page, 'today');
    await centred(page, width);

    const [c, d, s, m, l, h] = await Promise.all([cell, dials, say, myday, links, health].map(rect));
    // the plus and the tabs stay along the bottom in the app, at any size
    const bar = await rect(page.locator('nav'));
    expect(bar.y + bar.height).toBe(height);
    if (n === 1) { // one column, in the phone's order
      expect(await columns(myday, links)).toBe(1);
      expect(d.y + d.height).toBeLessThanOrEqual(s.y);
      expect(c.y + c.height).toBeLessThan(m.y);
      expect(m.y + m.height).toBeLessThan(h.y);
      expect(h.y + h.height).toBeLessThan(l.y);
    } else if (n === 2) { // the cell lies flat, then My day beside the health cells
      expect(c.width).toBeGreaterThan(width - 70 - (height < 500 ? 2 * CUTOUT : 0));
      expect(d.x + d.width).toBeLessThanOrEqual(s.x);
      expect(m.y).toBeGreaterThan(c.y + c.height);
      expect(m.x + m.width).toBeLessThan(h.x);
      expect(Math.abs(m.x - l.x)).toBeLessThanOrEqual(1);
      expect(l.y - (m.y + m.height)).toBeLessThanOrEqual(20); // right under My day, however tall the cells are
    } else { // three columns
      expect(d.y + d.height).toBeLessThanOrEqual(s.y);
      expect(c.x + c.width).toBeLessThan(m.x);
      expect(m.x + m.width).toBeLessThan(h.x);
      expect(Math.abs(m.x - l.x)).toBeLessThanOrEqual(1);
      expect(l.y - (m.y + m.height)).toBeLessThanOrEqual(20);
      const tops = await Promise.all([cell, page.locator('#app .tday'), page.locator('#app .tcells')].map(async x => (await rect(x)).y));
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
    }

    // the longest words the cell and the cells can be given, readings far from usual, and the states with less to show
    const long = bodyDay(TODAY, { load: 12.6, loadFrom: 11.5, loadTo: 14.5, warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: 2.1 }] });
    for (const [state, day] of [['warnings', long], ['learning', learningDay(TODAY)], ['no readings', emptyDay(TODAY)], ['failed', { ok: false, k: TODAY }]]) {
      await answer(day);
      await quiet(page);
      await check(page, 'Today, ' + state);
    }
    await answer(done);
    await page.evaluate(() => A.readyOpen());
    await fits(page, 'ATP opened');
    await page.evaluate(() => A.readyClose());

    await tab(page, 'Progress');
    await quiet(page);
    await check(page, 'Progress in the app');
    await tab(page, 'Foods');
    await quiet(page);
    await check(page, 'Foods in the app');
    await expect(page.getByRole('button', { name: GEAR })).toHaveCount(0); // the app's gear is on Today
  });
}

test('text is the same size on a monitor as on a phone', async ({ context }) => {
  const page = await setUpPhone(context, { viewport: { width: 390, height: 844 } });
  await fillAll(page);
  const sizes = () => page.locator('#app').evaluate(app => [...app.querySelectorAll('h1,h2,p,.nm,.fig b,.btn')]
    .filter(e => e.checkVisibility() && !e.matches('.wideonly') && !e.closest('.gear')).map(e => e.textContent.trim().slice(0, 20) + ' ' + getComputedStyle(e).fontSize));
  const small = await sizes();
  await page.setViewportSize({ width: 2560, height: 1440 });
  expect(await sizes()).toEqual(small);
});

// The offer to restore an earlier copy, on Today in the app and on Foods of the website.
const offer = (page, t) => page.evaluate(t => { ui.recover = { k: 'made-up', t: Date.now() }; A.tab({ t }); }, t);
// how long the longest line of the notice is, in characters
const longestLine = page => page.locator('#app .alert .at').evaluate(at => {
  const node = at.firstChild, range = document.createRange(), lines = {};
  for (let i = 0; i < node.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const top = Math.round(range.getBoundingClientRect().top);
    lines[top] = (lines[top] || 0) + 1;
  }
  return Math.max(...Object.values(lines));
});
for (const [width, height] of SIZES.filter(([w]) => w >= 700)) {
  for (const [t, open] of [['today', async context => (await bodyPhone(context)).page], ['foods', context => setUpPhone(context)]]) {
    test(`the restore notice on ${t} reads well ${width} wide`, async ({ context }) => {
      const page = await open(context);
      await page.setViewportSize({ width, height });
      await fillAll(page);
      if (height < 500) await cutout(page);
      await offer(page, t);
      await quiet(page);
      await check(page, t);
      expect(await longestLine(page)).toBeLessThanOrEqual(75);
    });
  }
}

test('the top bar of the website stays clear of a cutout at the sides', async ({ context }) => {
  const page = await setUpPhone(context, { viewport: { width: 1280, height: 800 } });
  await cutout(page);
  const brand = await rect(page.locator('nav .brand')), gear = await rect(page.locator('nav').getByRole('button', { name: GEAR }));
  expect(brand.x).toBeGreaterThanOrEqual(CUTOUT);
  expect(gear.x + gear.width).toBeLessThanOrEqual(1280 - CUTOUT);
});

// A past day has no "Fits what is left", so the third column has no heading.
test('with nothing that fits, the third column of Foods starts level with the other cards', async ({ context }) => {
  const page = await setUpPhone(context, { viewport: { width: 1280, height: 800 } });
  await fillAll(page);
  await tab(page, 'Foods');
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.locator('#ffits')).toHaveCount(0);
  const [figs, meals, quick] = await Promise.all(['#ffigs', '#fmeals', '#fquick'].map(x => rect(page.locator(x))));
  expect(Math.abs(quick.y - meals.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(quick.y - figs.y)).toBeLessThanOrEqual(1);
});
