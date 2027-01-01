// The iPhone's text size (page/app.js, "text size"): the six sizes grow with it, up to 1.2 times. This walks every
// screen at 1.2, on phones 390, 375 and 320 wide, and looks for what larger text breaks. All data here is made up.
// PICTURES=<folder> also saves a picture of every screen it looks at.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, bodyPhone, tab, fill, progressScreen, savedFoods, setText } from './phone.mjs';
import { openEx, openSet, dots, more, dayDots, shut, tickSet, fromDay, warmBox } from './train-page.mjs';
import { bodyDay, bodyHalf, bodyLoad, bodyMonth, bodyMoved, bodyReading, bodySleep, bodyWeek, bodyWorkout,
  emptyDay, learningDay, liveNow, loadDay, sleepDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
// Common gym names, for the drawings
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
const READINGS = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'wrist', 'vo2max', 'weight'];
// The phone's body style is 17 px at its usual size. These are sizes iOS draws it at.
const USUAL = 17, XL = 19, XXXL = 23, LARGEST = 53, SMALLEST = 14;

// What is wrong with the text and the controls inside `root`.
const clashes = (page, root) => page.evaluate(root => {
  const out = [], box = document.querySelector(root), range = document.createRange();
  const grow = +getComputedStyle(document.documentElement).getPropertyValue('--grow');
  const seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length;
  const name = el => `"${(el.textContent.trim() || el.value || el.ariaLabel || el.tagName).toString().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const texts = [];
  // how wide a field's words are, set as the field sets them: digits of one width are wider than a canvas draws them
  const ruler = document.body.appendChild(document.createElement('span'));
  ruler.style.cssText = 'position:absolute;top:0;left:0;white-space:pre;visibility:hidden';
  const wide = (s, said) => {
    for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'fontVariantNumeric']) ruler.style[name] = s[name];
    ruler.textContent = said;
    return ruler.getBoundingClientRect().width;
  };
  // A font's own box is taller than the letters and than a tight title's line. One em in its middle is what shows
  const em = (r, size) => { const cut = Math.max(0, r.height - size) / 2; return { left: r.left, right: r.right, width: r.width, top: r.top + cut, bottom: r.bottom - cut }; };
  const all = [box, ...box.querySelectorAll('*')];
  // no text and no field is smaller than at the usual setting, also one that keeps its size. The page as it is there
  // is made for one reading of the sizes, and put back before anything else runs
  const sized = all.filter(el => seen(el) && (el.matches('input,textarea,select') || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())));
  const sizes = () => sized.map(el => parseFloat(getComputedStyle(el).fontSize));
  const now = sizes(), html = document.documentElement, was = [html.className, html.style.cssText];
  html.classList.remove('grown');
  html.style.setProperty('--grow', 1);
  sizes().forEach((usual, i) => { if (now[i] < usual - 0.05) out.push(`${name(sized[i])} is ${now[i]}px, under its usual ${usual}px`); });
  [html.className, html.style.cssText] = was;
  for (const el of all) {
    if (!seen(el) || el.closest('.sr,option,.tip')) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), svg = el instanceof SVGElement;
    const words = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (r.width && !el.closest('svg') && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`${name(el)} is wider than the screen`);
    if (!el.matches('input,textarea,select') && !svg && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut at the side`);
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) out.push(`${name(el)} ends in dots`);
    // a field shows all of what is typed in it, or of what it suggests
    if (el.matches('input:not([type=file]):not([type=date]):not([type=time])')) {
      const inner = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      const said = el.value || el.placeholder;
      if (said && wide(s, said) > inner + 1) out.push(`the field with "${said}" does not show all of it`);
    }
    if (!words.length) continue;
    // every text grows. What does not: the rest timer's buttons, a number inside a drawing, and the wordmark's letters
    if (!el.closest('svg.tor,svg.bit,.rbtns,.mark') && !(innerWidth < 360 && el.closest('.chart svg,.set,.dishes'))) {
      const size = parseFloat(s.fontSize);
      if (![12, 14, 16, 20, 28, 40].some(six => Math.abs(size - six * grow) < 0.05)) out.push(`${name(el)} did not grow: ${size}px`);
    }
    const frame = el.closest('.card,.cell,.btn,.chip,.seg,.alert'), f = frame && frame.getBoundingClientRect();
    const tops = new Set(), mine = [];
    for (const word of words) {
      range.selectNodeContents(word);
      for (const t of range.getClientRects()) {
        if (!t.width) continue;
        tops.add(Math.round(t.top));
        mine.push(t);
        if (t.left < -0.5 || t.right > innerWidth + 0.5) out.push(`${name(el)} runs off the screen`);
        if (f && (t.left < f.left - 0.5 || t.right > f.right + 0.5)) out.push(`${name(el)} runs out of its box at the side`);
      }
      // two letters of one word on two lines
      const text = word.textContent, top = i => { range.setStart(word, i); range.setEnd(word, i + 1); return range.getBoundingClientRect().top; };
      for (let i = 1; !svg && i < text.length; i++) {
        if (/[^\s\-–—/]/.test(text[i - 1]) && /\S/.test(text[i]) && Math.abs(top(i) - top(i - 1)) > 6) {
          out.push(`${name(el)} breaks inside a word, at "${text.slice(Math.max(0, i - 6), i)}|${text.slice(i, i + 4)}"`);
          break;
        }
      }
    }
    const button = el.closest('button'), b = button && button.getBoundingClientRect();
    const pill = !!b && b.height < 90 && parseFloat(getComputedStyle(button).borderTopLeftRadius) >= b.height / 2 - 1;
    // a button across the whole screen may say its words on two lines
    if (pill && tops.size > 1 && !button.matches('.full')) out.push(`${name(button)} takes two lines inside its button`);
    // a chart's words stay inside the chart
    const chart = svg && el.closest('.chart svg');
    if (chart) {
      const c = chart.getBoundingClientRect(), t = em(el.getBoundingClientRect(), parseFloat(s.fontSize));
      if (t.left < c.left - 1 || t.right > c.right + 1 || t.top < c.top - 1 || t.bottom > c.bottom + 1) out.push(`${name(el)} runs out of its chart`);
    }
    for (const t of svg ? [el.getBoundingClientRect()] : mine) texts.push({ el, t: em(t, parseFloat(s.fontSize)) });
  }
  // no text lies on another, or on a field or a button that is not its own
  const controls = all.filter(el => el.matches('input:not([type=file]),select,textarea,button,.chip') && seen(el)).map(el => ({ el, t: el.getBoundingClientRect() }));
  // what is pinned over the page, such as focus mode's Previous and Next, is meant to lie on what scrolls under it
  const layer = el => { for (; el && el !== box; el = el.parentElement) if (/fixed|sticky/.test(getComputedStyle(el).position)) return el; return box; };
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  const apart = (a, b) => !a.contains(b) && !b.contains(a) && layer(a) === layer(b);
  texts.forEach((a, i) => {
    for (const b of texts.slice(i + 1)) if (a.el !== b.el && layer(a.el) === layer(b.el) && over(a.t, b.t)) out.push(`${name(a.el)} lies on ${name(b.el)}`);
    for (const c of controls) if (apart(a.el, c.el) && over(a.t, c.t)) out.push(`${name(a.el)} lies on the control ${name(c.el)}`);
  });
  controls.forEach((a, i) => controls.slice(i + 1).forEach(b => {
    if (apart(a.el, b.el) && over(a.t, b.t)) out.push(`the control ${name(a.el)} lies on ${name(b.el)}`);
  }));
  for (const el of [document.documentElement, ...document.querySelectorAll('.shb')]) {
    if (el.scrollWidth > el.clientWidth) out.push(`scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);
  }
  ruler.remove();
  return [...new Set(out)];
}, root);

// Looks at what is on the screen: the page, the tabs and the rest timer, or the open sheet.
let taken = 0;
async function look(page, name) {
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
  const roots = await page.evaluate(() => document.body.classList.contains('sheet') ? ['#sheet']
    : ['#app', 'nav', '#rest'].filter(s => document.querySelector(s).checkVisibility()));
  const found = [];
  for (const root of roots) found.push(...await clashes(page, root));
  expect.soft(found, name).toEqual([]);
  if (process.env.PICTURES) {
    const file = `${process.env.PICTURES}/${page.viewportSize().width}-${String(++taken).padStart(3, '0')}-${name.replace(/[^\w]+/g, '-')}.png`;
    await page.screenshot({ path: file, fullPage: !await page.evaluate(() => document.body.classList.contains('sheet')) });
  }
}

test('the text follows the phone’s size, up to 1.2 times and never under today’s', async ({ context }) => {
  const page = await setUpPhone(context);
  const sizes = () => page.evaluate(() => [document.body, document.querySelector('h1')].map(el => Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10));
  expect(await sizes()).toEqual([16, 40]);
  await setText(page, USUAL, 1);
  await setText(page, XL, 1.12);
  await setText(page, XXXL, 1.2);
  expect(await sizes()).toEqual([19.2, 48]);
  await setText(page, LARGEST, 1.2);
  await setText(page, SMALLEST, 1);
  expect(await sizes()).toEqual([16, 40]);
});

test('a phone that is not an iPhone keeps its sizes', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15', serviceWorkers: 'block', baseURL: 'http://localhost/' });
  const page = await setUpPhone(context);
  await page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '23px'; });
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator('body')).toHaveCSS('font-size', '16px');
  await context.close();
});

test('a chart on screen is drawn again when the size changes', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, TODAY);
  await progressScreen(page, 'weight');
  await page.evaluate(() => { document.querySelector('#chart svg').dataset.old = '1'; });
  await setText(page, XXXL, 1.2);
  await expect(page.locator('#chart svg[data-old]')).toHaveCount(0);
});

// 390 and 375 as iPhones are, and 320 as a small one shows with Display Zoom
for (const [width, height] of [[390, 844], [375, 812], [320, 693]]) {
  test.describe(`at 1.2, ${width} wide`, () => {
    test.use({ viewport: { width, height } });
    test.setTimeout(120_000);

    // The iPhone app, with the made-up program and two weeks of food, at 1.2 times.
    async function app(context, { data = true } = {}) {
      await context.addInitScript(ids => localStorage.setItem('fuel.body.rows', JSON.stringify(ids)), READINGS);
      const phone = await bodyPhone(context);
      if (data) {
        await phone.page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
        await fill(phone.page, TODAY);
      }
      // BASE=1 looks at today's size instead, to tell what larger text breaks from what is so already
      if (!process.env.BASE) await setText(phone.page, XXXL, 1.2);
      return phone;
    }

    test('Today and the pages opened from it', async ({ context }) => {
      const phone = await app(context);
      const { page, answer } = phone;
      const toToday = () => page.evaluate(() => A.tab({ t: 'today' }));
      await toToday();
      await look(page, 'Today, reading');
      for (const [name, day] of [['no readings', emptyDay], ['learning', learningDay], ['a full day', bodyDay]]) {
        await answer(day(TODAY));
        await look(page, `Today, ${name}`);
      }
      // the numbers inside the drawings are part of them: they keep their size
      expect(await page.locator('.cell .cdials text').evaluateAll(all => all.map(t => t.getAttribute('font-size')))).not.toContain(null);

      await page.evaluate(() => A.bodyEdit());
      await look(page, 'Health today sheet');
      await page.evaluate(() => closeSheet());

      for (const [name, day] of [['a full day', bodyDay], ['learning', learningDay]]) {
        await answer(day(TODAY));
        await page.evaluate(() => A.readyOpen());
        await look(page, `ATP, ${name}`);
        await page.evaluate(() => A.readyClose());
      }
      // the live number beside the morning's: just worked out, in another colour than the morning's, and hours old
      for (const [what, shown, time, more] of [['a live number', 64, '11:40', {}], ['another colour now', 39, '11:40', {}],
        ['another colour after a Rest morning', 78, '11:40', { ready: 31, band: 'Rest', loadFrom: 0, loadTo: 10.5 }], ['an old number', 64, '08:40', {}]]) {
        await answer(bodyDay(TODAY, { ...more, liveNow: liveNow(TODAY, new Date(`${TODAY}T${time}:00`).getTime(), shown) }));
        await look(page, `Today, with ${what}`);
        await page.evaluate(() => A.readyOpen());
        await look(page, `ATP, with ${what}`);
        await page.evaluate(() => A.readyClose());
      }
      await page.evaluate(() => A.bodyWeekOpen());
      for (const [span, reply] of [['week', bodyWeek], ['month', bodyMonth], ['half', bodyHalf]]) {
        await page.evaluate(s => A.bodySpan({ s }), span);
        await phone.answerWeek(reply(TODAY));
        await look(page, `Last 7 days, ${span}`);
      }
      // and at the usual size: the chart's words keep their places as the text grows, so they can stand out at 1 alone
      await setText(page, USUAL, 1);
      for (const [span, reply] of [['week', bodyWeek], ['month', bodyMonth], ['half', bodyHalf]]) {
        await page.evaluate(s => A.bodySpan({ s }), span);
        await phone.answerWeek(reply(TODAY));
        await look(page, `Last 7 days at the usual size, ${span}`);
      }
      if (!process.env.BASE) await setText(page, XXXL, 1.2);
      await page.evaluate(() => A.bodyWeekClose());

      for (const id of READINGS) {
        await toToday();
        await answer(bodyDay(TODAY));
        await page.locator(`.hread[data-id="${id}"]`).click();
        await expect.poll(() => phone.readings.at(-1)).toBe(`${id} ${TODAY}`);
        await phone.answerReading(bodyReading(TODAY, id, bodyDay(TODAY)));
        if (phone.moves.at(-1) === `${id} ${TODAY}`) await phone.answerMoved(bodyMoved(TODAY, id));
        await look(page, `reading ${id}`);
        for (const span of ['month', 'half']) {
          const button = page.locator(`[data-a="readingSpan"][data-s="${span}"]`);
          if (!await button.count()) continue;
          await button.click();
          await look(page, `reading ${id}, ${span}`);
        }
        await page.locator('#app .pagetop [data-back]').click();
      }

      await toToday();
      await answer(loadDay(TODAY));
      await page.locator('.cell .ccol').nth(2).click();
      await expect.poll(() => phone.loads.at(-1)).toBe(TODAY);
      await phone.answerLoad(bodyLoad(TODAY, loadDay(TODAY)));
      await look(page, 'Load');
      await page.locator('#app .pagetop [data-back]').click();

      await toToday();
      await answer(sleepDay(TODAY));
      await page.locator('.cell .ccol').nth(0).click();
      await expect.poll(() => phone.sleeps.at(-1)).toBe(TODAY);
      await phone.answerSleep(bodySleep(TODAY, sleepDay(TODAY)));
      await phone.answerMoved(bodyMoved(TODAY, 'sleep'));
      await look(page, 'Sleep');
      for (const span of ['month', 'half']) {
        await page.locator(`[data-a="readingSpan"][data-s="${span}"]`).click();
        await look(page, `Sleep, ${span}`);
      }
      await page.locator('#app .pagetop [data-back]').click();

      // a walk and a strength workout, from My day
      await toToday();
      await answer(bodyDay(TODAY));
      const workouts = await page.locator('.tday button.row').evaluateAll(rows => rows.map(r => r.querySelector('.nm').firstChild.textContent.trim()));
      for (const [i, row] of workouts.entries()) {
        const before = phone.workouts.length;
        await toToday();
        await answer(bodyDay(TODAY));
        await page.locator('.tday button.row').nth(i).click();
        await page.waitForTimeout(100);
        if (phone.workouts.length > before) {
          const health = phone.workouts.at(-1).replace(` ${TODAY}`, '');
          await phone.answerWorkout(bodyWorkout(bodyDay(TODAY), health));
          await look(page, `workout ${row}`);
          await page.locator('#app .pagetop [data-back]').click();
        }
      }
    });

    test('Foods, its sheets and Settings', async ({ context }) => {
      const { page } = await app(context);
      await tab(page, 'Foods');
      await look(page, 'Foods');
      await page.getByRole('button', { name: 'Carbs and fat' }).click();
      await page.locator('#fmeals button.meal').first().click();
      await page.locator('.mealin button.row.grp').first().click();
      await look(page, 'Foods, a meal and its group opened');
      await page.getByRole('button', { name: 'Previous day' }).click();
      await look(page, 'Foods, a past day');
      await page.getByRole('button', { name: 'Next day' }).click();
      await savedFoods(page);
      await look(page, 'Foods, saved');
      await page.getByRole('button', { name: /^Meals ·/ }).click();
      await look(page, 'Foods, meals');
      await tab(page, 'Foods');

      await page.locator('nav .fab').click();
      await look(page, 'the plus sheet');
      await page.getByLabel('Search your foods').fill('a');
      await look(page, 'the plus sheet, searching');
      await page.evaluate(() => closeSheet());
      const sheets = {
        'log recent': () => openPicker('log', 'Lunch', 'recent'),
        'log foods': () => openPicker('log', 'Lunch', 'foods'),
        'log meals': () => openPicker('log', 'Lunch', 'meals'),
        'log USDA': () => openPicker('log', 'Lunch', 'usda'),
        'amount': () => { openPicker('log', 'Lunch'); openAmount(S.foods[6]); },
        'a saved meal': () => { openPicker('log', 'Lunch'); openMealLog(S.meals[0]); },
        'a logged food': () => openEntry(S.log[ui.date].entries[0].id),
        'an ingredient': () => openFood(S.foods[0]),
        'a new ingredient': () => openFood(null),
        'a meal': () => openMeal(S.meals[0]),
        'a recipe': () => openRecipe(null),
        'burn': () => openHealthManual(),
        'weigh-in': () => openWeigh(today()),
        'paste': () => openPaste('lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12\nlunch | Mystery\n2030-01-14 active=600 resting=1800'),
        'usual days': () => openDays(),
        'snapshots': () => openSnaps(),
        'erase': () => A.reset(),
        'replace': () => askReplace({ next: seed(), why: 'test', title: 'Import backup', micro: 'Backup' }),
      };
      for (const [name, open] of Object.entries(sheets)) {
        await page.evaluate(open);
        await expect(page.locator('#sheet')).toBeVisible();
        if (name === 'erase' || name === 'replace') await expect(page.locator('#sheet').getByText('Safety copy saved.')).toBeVisible();
        await look(page, `sheet, ${name}`);
        await page.evaluate(() => closeSheet());
      }

      await page.evaluate(() => A.tab({ t: 'settings' }));
      await look(page, 'Settings');
      for (const id of ['targets', 'profile', 'health', 'chat', 'usda', 'backup', 'training']) {
        await page.evaluate(id => { A.sp({ p: id }); document.querySelectorAll('details').forEach(d => { d.open = true; }); }, id);
        await look(page, `Settings, ${id}`);
      }
      await page.evaluate(() => A.sp({ p: 'targets' }));
      await page.getByRole('switch', { name: 'Different targets on training days' }).click();
      await look(page, 'Settings, training day targets');
      await tab(page, 'Foods');
      await page.evaluate(() => { save.ok = false; showBar(); toast('Entry saved', () => {}); });
      expect.soft(await clashes(page, '#bar'), 'the save bar').toEqual([]);
      expect.soft(await clashes(page, '#toast'), 'a message').toEqual([]);
    });

    // Tor's tile takes width from the words beside it (docs/design/dec30-tor-on-train): a flag, a note, a superset, a
    // technique and the longest muscle names
    test('Train with Tor beside the words', async ({ context }) => {
      const { page } = await app(context);
      await page.evaluate(text => {
        addProgram(readProgram(text));
        S.training.current = 'made-up-tor';
        S.training.notes = { curl: 'Pad just above the ankles. Pointed toes.' };
        save();
        render();
      }, TOR);
      await tab(page, 'Train');
      await expect(page.locator('#app .tortile')).toContainText('Hamstrings');
      await look(page, 'Train, Tor in a superset');
      await page.evaluate(() => A.focusOn());
      await look(page, 'Focus, Tor in a superset');
      await page.evaluate(() => { ui.focus = { s: 2 }; render(); });
      await expect(page.locator('#app .tortile')).toContainText('Upper back');
      await look(page, 'Focus, Tor');
    });

    test('Progress and Train', async ({ context }) => {
      const { page } = await app(context);
      await page.evaluate(() => {
        const b = S.training.blocks['made-up-a'];
        [['2030-01-02', 38], ['2030-01-09', 45]].forEach(([date, min], cycle) => {
          b.sets.push({ block: 'made-up-a', cycle, day: 0, slot: 0, set: 0, exercise: 'wobble-press', name: 'Wobble press', weight: 45 + cycle, reps: 6, done: true, date });
          const start = new Date(date + 'T17:00:00').getTime();
          b.times[cycle + '|0'] = { start, end: start + min * 60000 };
        });
        save();
        render();
      });
      await tab(page, 'Progress');
      await look(page, 'Progress');
      for (const name of await page.locator('#app [data-a="pgOpen"]').evaluateAll(els => els.map(e => e.dataset.p))) {
        await progressScreen(page, name);
        await page.locator('details summary').evaluateAll(all => all.forEach(s => s.click()));
        await look(page, `Progress, ${name}`);
      }

      await tab(page, 'Train');
      await look(page, 'Train');
      // the longest numbers a field is likely to hold, in a warm-up's fields too
      await (await warmBox(page, 'Wobble press', 2)).fill('101.25');
      await page.evaluate(() => document.activeElement.blur());
      await look(page, 'Train, a long warm-up weight');
      const sheet = await dots(page, 'Wobble press');
      await look(page, 'Train, an exercise’s sheet');
      for (const row of [/^Warm-up sets/, /^Rest time/, 'Move up or down', 'How to do it']) {
        await sheet.getByRole('button', { name: row }).click();
        await look(page, `Train, the sheet with ${row}`);
      }
      await shut(page);
      await more(page, 'Wobble press', /^Swap/);
      await look(page, 'Train, swap');
      await shut(page);
      await dayDots(page);
      await look(page, 'Train, the day’s sheet');
      await page.locator('#sheet [data-a="trGuide"]').click();
      await look(page, 'Train, the program guide');
      await shut(page);
      await openSet(page, 'Wobble press', 2);
      await page.getByLabel('Weight in lb, Wobble press set 2', { exact: true }).fill('101.25');
      await page.getByLabel('Reps, Wobble press set 2', { exact: true }).fill('12');
      await tickSet(page, 'Wobble press', 2);
      await expect(page.locator('#rest')).toBeVisible();
      await look(page, 'Train, resting');
      await page.evaluate(() => { rest.end = Date.now(); restPaint(); });
      await look(page, 'Train, rest over');
      // after lifting, with sets left: the row, and the longest answer in its sheet
      await page.locator('#app .felt-row button').click();
      await look(page, 'Train, after lifting, the sheet from the row');
      await page.locator('#sheet [data-f="effort"][data-v="10"]').click();
      await page.locator('#sheet [data-f="caffeine"][data-v="1"]').click();
      // the message, on two lines where the screen is narrow, stays under the questions
      const [asked, message] = [await page.locator('#sheet .shb').boundingBox(), await page.locator('#toast').boundingBox()];
      expect(message.y).toBeGreaterThanOrEqual(asked.y + asked.height);
      expect(message.y + message.height).toBeLessThanOrEqual(height);
      await look(page, 'Train, after lifting, the sheet answered');
      await shut(page);
      await look(page, 'Train, the row answered');
      await openSet(page, 'Wobble press', 1);
      await look(page, 'Train, a done set being corrected');

      await fromDay(page, /^Focus/);
      await look(page, 'focus mode, resting');
      await page.evaluate(() => A.restSkip());
      await look(page, 'focus mode');
      // every set of the day, then the finished workout
      await page.evaluate(() => {
        const v = ui.tr, b = blocks()[v.b];
        for (const q of trSlots(b, v.c, v.d)) for (let i = 0; i < q.need; i++)
          if (!b.sets.some(x => x.cycle === v.c && x.day === v.d && x.slot === q.s && x.set === i))
            b.sets.push({ block: v.b, cycle: v.c, day: v.d, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: today() });
        render();
      });
      await look(page, 'focus mode, all done');
      await page.locator('.focus').getByRole('button', { name: 'Close', exact: true }).click();
      await look(page, 'Train, all done');
      await openEx(page, 'Wobble press');
      await look(page, 'Train, a done exercise opened');
      // the half answered last time is dashed, and a day later the answer is "How it felt"
      await page.locator('#app .felt [data-f="caffeine"][data-v="1"]').click();
      await page.evaluate(() => { feltPut(blocks()[ui.tr.b], ui.tr.c, 1, 'caffeine', true, 1); render(); });
      await look(page, 'Train, after lifting, last time dashed');
      await page.clock.setFixedTime(new Date('2030-01-16T09:00:00'));
      await page.evaluate(() => { rollDay(); render(); });
      await look(page, 'Train, how it felt');
    });

    test('an empty phone', async ({ context }) => {
      const { page, answer } = await app(context, { data: false });
      await page.evaluate(() => A.tab({ t: 'today' }));
      await answer(emptyDay(TODAY));
      await look(page, 'Today, empty');
      for (const name of ['Foods', 'Train', 'Progress', 'Settings']) {
        await tab(page, name);
        await look(page, `${name}, empty`);
      }
      await page.evaluate(() => { unopened = true; render(); });
      await look(page, 'mTOR did not open');
    });
  });
}
