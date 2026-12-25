// The biology look on the screens beside Today, Foods, Train and Progress (docs/look.md): molecules, petri dishes,
// muscle fibres, graph paper, and the reading rules. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, fill, savedFoods, progressScreen, bodyPhone } from './phone.mjs';
import { bodyDay, learningDay } from './made-up-body.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const TODAY = '2030-01-15';
const sheet = page => page.locator('#sheet');

async function phone(context, { data = true, program = false } = {}) {
  const page = await setUpPhone(context, { viewport: { width: 390, height: 844 } });
  if (data) await fill(page, TODAY);
  if (program) await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  return page;
}
const paper = page => page.evaluate(() => getComputedStyle(document.body).backgroundImage.includes('radial-gradient'));
const sheetPaper = page => sheet(page).evaluate(el => getComputedStyle(el).backgroundImage.includes('radial-gradient'));

// What breaks a reading rule inside `root`: words under 14 px, a mono face, or words set in small capitals.
const unread = (page, root) => page.evaluate(root => {
  const out = [];
  for (const el of document.querySelector(root).querySelectorAll('*')) {
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (!text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.fontSize) < 14) out.push(`"${text.slice(0, 40)}" is ${s.fontSize}`);
    if (/mono/i.test(s.fontFamily)) out.push(`"${text.slice(0, 40)}" is in a mono face`);
    if (s.textTransform === 'uppercase' || /\b(?!API\b|ATP\b|USDA\b|BMI\b|TOR\b)[A-Z]{3,}\b/.test(text.replace(/mTOR/g, ''))) out.push(`"${text.slice(0, 40)}" is in capitals`);
  }
  return out;
}, root);

test('labels are normal case in DM Sans, at 14 or more, on the screens the look was carried to', async ({ context }) => {
  const page = await phone(context, { program: true });
  const check = async (name, root = '#app') => expect.soft(await unread(page, root), name).toEqual([]);
  await savedFoods(page);
  await check('Saved foods');
  for (const [name, open] of Object.entries({
    ingredient: () => openFood(S.foods[0]), meal: () => openMeal(S.meals[0]), recipe: () => openRecipe(null),
    'weigh-in': () => openWeigh('2030-01-16'), 'log a meal': () => openPicker('log', 'Dinner', 'recent'), 'usual days': () => openDays(),
  })) {
    await page.evaluate(open);
    await check(name, '#sheet');
    await page.evaluate(() => closeSheet());
  }
  for (const name of ['week', 'weight', 'food', 'lift']) {
    await progressScreen(page, name);
    await check('Progress, ' + name);
  }
  await tab(page, 'Settings');
  await check('Settings');
  for (const id of ['targets', 'profile', 'health', 'chat', 'usda', 'backup', 'training', 'bring']) {
    await page.evaluate(id => A.sp({ p: id }), id);
    await check('Settings, ' + id);
  }
  await tab(page, 'Train');
  await page.evaluate(() => A.focusOn());
  await check('focus mode');
});

test('while ATP is learning, its screen keeps the reading rules and the words sit inside the ring', async ({ context }) => {
  const { page, answer } = await bodyPhone(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await fill(page, TODAY);
  await page.evaluate(() => A.tab({ t: 'today' }));
  await answer(learningDay(TODAY));
  await page.evaluate(() => A.readyOpen());
  const words = page.locator('.readyhero .dnum.words');
  await expect(words).toHaveText('Learning your usual');
  await expect(words).toHaveCSS('font-size', '16px');
  await page.evaluate(() => document.fonts.ready);
  expect(await unread(page, '#app')).toEqual([]);
  // the farthest corner of any line of words, from the middle of the ring, against the ring's inner edge
  const [reach, inside] = await words.evaluate(el => {
    const ring = el.parentElement.querySelector('.track'), box = el.parentElement.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const far = [...range.getClientRects()].flatMap(r => [r.left, r.right].flatMap(x => [r.top + 3, r.bottom - 3]
      .map(y => Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2))));
    return [Math.max(...far), ring.r.baseVal.value - parseFloat(ring.getAttribute('stroke-width')) / 2];
  });
  expect(reach).toBeLessThanOrEqual(inside);
});

test('every saved food and meal has a molecule, and a bigger atom means more grams', async ({ context }) => {
  const page = await phone(context);
  await savedFoods(page);
  const rows = page.locator('#flist .row');
  await expect(page.locator('#flist svg.mol')).toHaveCount(await rows.count());
  const atoms = name => rows.filter({ hasText: name }).locator('circle').evaluateAll(cs => cs.map(c => +c.getAttribute('r')));
  const [p, c, f] = await atoms('Chicken breast');
  expect(p).toBeGreaterThan(c);
  expect(p).toBeGreaterThan(f);
  // protein top left, carbs right, fat below
  const places = await rows.first().locator('circle').evaluateAll(cs => cs.map(x => [+x.getAttribute('cx'), +x.getAttribute('cy')]));
  expect(places).toEqual([[15, 15], [33, 22], [17, 34]]);
  await page.getByRole('button', { name: /^Meals ·/ }).click();
  await expect(page.locator('#flist svg.mol')).toHaveCount(await rows.count());
});

test('a new meal’s row and whole-meal total follow the grams as they are typed', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(() => {
    S.foods.push({ id: 'rice', name: 'Test rice', kcal: 130, p: 3, c: 28, f: 0, src: 'manual' });
    ctx.meal = { name: 'Test bowl', items: [{ foodId: 'rice', g: 100 }] };
    drawMeal();
  });
  const total = sheet(page).locator('#mout');
  await expect(total).toContainText('The whole meal');
  await expect(total.locator('b')).toHaveText('130 kcal');
  await sheet(page).getByLabel('Test rice (g)').fill('250');
  await expect(sheet(page).locator('.ing .ik')).toHaveText('325');
  await expect(total.locator('b')).toHaveText('325 kcal');
  await expect(total).toContainText('P 8 g, C 70 g, F 0 g');
  await expect(sheet(page).getByRole('button', { name: 'Save meal' })).toBeVisible();
});

test('the weight typed shows in a petri dish, which is empty and dashed before that', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(() => openWeigh('2030-01-16'));
  const dish = sheet(page).locator('.petri');
  await expect(dish).toHaveClass(/empty/);
  await expect(dish).toHaveCSS('border-top-style', 'dashed');
  await expect(dish.locator('b')).toHaveText('?');
  await expect(sheet(page).locator('.last')).toHaveText(/^Last[\d.]+ lb on Tuesday$/);
  const middle = async el => { const b = await el.boundingBox(); return b.x + b.width / 2; };
  expect(await middle(sheet(page).locator('.last'))).toBeCloseTo(await middle(dish), 0);
  await sheet(page).getByLabel('Weight (lb)').fill('182.4');
  await expect(dish.locator('b')).toHaveText('182.4');
  await expect(dish).not.toHaveClass(/empty/);
  await sheet(page).getByLabel('Date').fill('2029-12-01'); // nothing was weighed before it
  await expect(sheet(page).locator('.last')).toHaveCount(0);
});

test('a new ingredient says what its protein, carbs and fat add up to', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(() => openFood(null));
  const check = sheet(page).locator('#fcheck');
  await expect(check).toBeHidden();
  for (const [label, value] of [['Kcal', '165'], ['Protein g', '31'], ['Fat g', '4']]) await sheet(page).getByLabel(label).fill(value);
  await expect(check).toHaveText('Protein, carbs and fat add up to 160 kcal. The label says 165. That is close enough.');
  await sheet(page).getByLabel('Kcal').fill('400');
  await expect(check).toHaveText('Protein, carbs and fat add up to 160 kcal. The label says 400.');
});

// Centred lines that the page-colour rule has shrunk and left off the middle of their column.
const offCentre = (page, root) => page.evaluate(root => {
  const out = [];
  for (const el of document.querySelector(root).querySelectorAll('h1,h2,h3,p')) {
    const s = getComputedStyle(el), up = el.parentElement, us = getComputedStyle(up);
    const centred = s.display === 'flex' ? s.justifyContent === 'center' : s.textAlign === 'center';
    if (!centred || !el.checkVisibility() || /flex|grid/.test(us.display) && us.flexDirection !== 'column') continue;
    const box = el.getBoundingClientRect(), col = up.getBoundingClientRect();
    const left = col.left + parseFloat(us.borderLeftWidth) + parseFloat(us.paddingLeft);
    const right = col.right - parseFloat(us.borderRightWidth) - parseFloat(us.paddingRight);
    if (Math.abs(box.left + box.width / 2 - (left + right) / 2) > 1) out.push(el.textContent.trim().slice(0, 40));
  }
  return out;
}, root);

// Words whose first painted ground, going up from them, is the dotted page itself.
const onDots = (page, root) => page.evaluate(root => {
  const out = [];
  for (const el of document.querySelector(root).querySelectorAll('*')) {
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (!text || el instanceof SVGElement || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let e = el;
    while (e && e !== document.body && e.id !== 'sheet') {
      const s = getComputedStyle(e);
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none') break;
      e = e.parentElement;
    }
    if (!e || e === document.body || e.id === 'sheet') out.push(text.slice(0, 40));
  }
  return out;
}, root);

test('graph paper is under every screen, and no word or number sits on the dots', async ({ context }) => {
  const page = await phone(context, { program: true });
  const check = async (name, root = '#app') => {
    expect(root === '#app' ? await paper(page) : await sheetPaper(page), name).toBe(true);
    expect.soft(await onDots(page, root), name).toEqual([]);
    expect.soft(await offCentre(page, root), name + ', off centre').toEqual([]);
  };
  await tab(page, 'Foods');
  await check('Foods, today');
  await page.getByRole('button', { name: 'Carbs and fat' }).click();
  await check('Foods, carbs and fat');
  await page.locator('nav .fab').click();
  expect(await sheetPaper(page), 'the plus sheet stays plain').toBe(false);
  await page.evaluate(() => closeSheet());
  await savedFoods(page);
  await check('Saved foods');
  for (const [name, open] of Object.entries({
    ingredient: () => openFood(null), meal: () => openMeal(S.meals[0]), recipe: () => openRecipe(null),
    'weigh-in': () => openWeigh('2030-01-16'), 'log a meal': () => openPicker('log', 'Dinner', 'recent'), 'usual days': () => openDays(),
  })) {
    await page.evaluate(open);
    await check(name, '#sheet');
    await page.evaluate(() => closeSheet());
  }
  await tab(page, 'Train');
  await check('Train');
  await page.evaluate(() => A.focusOn());
  await check('focus mode');
  await page.evaluate(() => A.focusOff());
  await tab(page, 'Progress');
  await check('Progress');
  for (const name of ['week', 'muscles', 'weight', 'food', 'lift']) {
    if (name === 'muscles' && !await page.locator('[data-p="muscles"]').count()) continue;
    await progressScreen(page, name);
    await check('Progress, ' + name);
  }
  await progressScreen(page, 'weight');
  await expect(page.locator('.chartcard .sticker')).toHaveText('Fig. 1');
  await tab(page, 'Settings');
  await check('Settings');
  await expect(page.locator('.setfoot').getByRole('img', { name: 'mTOR' })).toBeVisible();
  for (const id of ['targets', 'profile', 'health', 'chat', 'usda', 'backup', 'training', 'bring']) {
    await page.evaluate(id => A.sp({ p: id }), id);
    await check('Settings, ' + id);
  }
});

test('no word on Today or ATP sits on the dots', async ({ context }) => {
  const { page, answer } = await bodyPhone(context);
  await fill(page, TODAY);
  await page.evaluate(() => A.tab({ t: 'today' }));
  await answer(bodyDay(TODAY));
  expect(await paper(page)).toBe(true);
  expect.soft(await onDots(page, '#app'), 'Today').toEqual([]);
  await page.evaluate(() => A.readyOpen());
  expect.soft(await onDots(page, '#app'), 'ATP').toEqual([]);
});

test('with no program, Train shows Tor dozing in an empty dish', async ({ context }) => {
  const page = await phone(context, { data: false });
  await tab(page, 'Train');
  await expect(page.locator('.petri.sleeps .tor')).toHaveAttribute('data-mood', 'asleep');
  await expect(page.getByRole('heading', { name: 'No training program yet.' })).toBeVisible();
  await expect(page.locator('.tor')).toHaveCount(1);
  await expect(page.locator('#app .btn.pri')).toHaveText('Load program file');
});

test('a finished workout in focus mode is a lime cell under its striped fibres', async ({ context }) => {
  const page = await phone(context, { program: true });
  await tab(page, 'Train');
  await page.evaluate(() => A.focusOn());
  await expect(page.locator('.fdots')).toBeVisible();
  await page.evaluate(() => {
    const b = S.training.blocks['made-up-a'], v = ui.tr;
    for (const q of trSlots(b, v.c, v.d)) for (let i = 0; i < q.rows; i++) Object.assign(trSet(q.s, i), { done: true, date: today(), reps: 7 });
    save();
    render();
  });
  const done = page.locator('.fdone');
  await expect(done).toHaveCSS('background-color', 'rgb(198, 244, 50)');
  await expect(done).toHaveCSS('border-top-width', '10px');
  await expect(done.getByRole('heading')).toHaveText('Workout done');
  await expect(page.locator('.fsets')).toHaveText('5 of 5 sets done.');
  await expect(page.locator('.focus .fib i')).toHaveCount(5);
  await expect(page.locator('.focus .fib i.no')).toHaveCount(0);
});

test('Apple Health lists the newest weight, burn and body fat, each with its day', async ({ context }) => {
  const { page } = await bodyPhone(context);
  await fill(page, TODAY);
  await page.evaluate(() => { A.tab({ t: 'settings' }); A.sp({ p: 'health' }); });
  const now = page.locator('.healthnow .kv');
  await expect(now.locator('.k')).toHaveText(['Weight', 'Burn', 'Body fat']);
  await expect(now.locator('.v')).toHaveText([/^[\d.]+ lb, today$/, /^[\d,]+ kcal, yesterday$/, /^[\d.]+%, today$/]);
});
