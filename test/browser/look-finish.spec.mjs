// The rest of the approved look: the sheet the plus opens, the rest bar, and Progress as Week and Charts with
// titles that state the finding. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const TODAY = '2030-01-15';
const CARD = 'rgb(255, 255, 255)', LIME = 'rgb(198, 244, 50)', INK = 'rgb(20, 16, 43)', MUTED = 'rgb(74, 69, 99)';

const sheet = page => page.locator('#sheet');
const toast = page => page.locator('#toast');
const rows = page => page.locator('#plist .row');
const left = page => page.locator('.heroblock .left').first(); // kcal left on Today
const plus = page => page.getByRole('button', { name: 'Log food' }).and(page.locator('nav button'));
const view = (page, name) => page.locator('.seg.views').getByRole('button', { name, exact: true });
const noSideways = async page => expect(await page.evaluate(() =>
  [document.documentElement, ...document.querySelectorAll('.shb')].filter(e => e.scrollWidth > e.clientWidth).length)).toBe(0);

// A phone with a target of 2,600 kcal and 160 g protein, and two made-up foods and a meal logged on earlier days.
async function phone(context, options) {
  const page = await setUpPhone(context, options);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const bowl = { id: 'bowl', name: 'Test rice bowl', kcal: 150, p: 10, c: 18, f: 4, src: 'manual' };
    const stew = { id: 'stew', name: 'Test stew', kcal: 100, p: 8, c: 6, f: 5, src: 'manual' };
    const plum = { id: 'plum', name: 'Test plum', kcal: 50, p: 1, c: 12, f: 0, src: 'manual' };
    S.foods.push(bowl, stew, plum);
    S.meals.push({ id: 'supper', name: 'Test supper', items: [{ foodId: 'stew', g: 200 }, { foodId: 'plum', g: 100 }] });
    S.log['2030-01-14'] = { entries: [mkEntry(bowl, 300, 'Lunch'), mkEntry(stew, 200, 'Lunch', 'Test supper'), mkEntry(plum, 100, 'Lunch', 'Test supper')], complete: true };
    Object.assign(S.targets, { kcal: 2600, p: 160 });
    save();
    render();
  });
  return page;
}

test('the sheet the plus opens says what is left, then searches, then lists what fits', async ({ context }) => {
  const page = await phone(context);
  await plus(page).click();
  await expect(sheet(page).locator('#shmicro')).toHaveText('ADD TO TODAY');
  await expect(sheet(page).locator('#shttl')).toHaveText('Log a meal');
  await expect(sheet(page).getByRole('button', { name: 'Close' })).toBeVisible();
  const line = sheet(page).locator('.leftline');
  await expect(line).toHaveText('You have 2,600 kcal and 160 g protein left today.');
  await expect(line).toHaveCSS('background-color', 'rgb(216, 248, 244)');
  await expect(sheet(page).getByLabel('Search foods and meals')).toBeVisible();
  await expect(sheet(page).locator('.listlab')).toHaveText('WHAT FITS');
  const order = await Promise.all(['.leftline', '#pq', '.listlab', '#plist'].map(async s => (await sheet(page).locator(s).boundingBox()).y));
  expect(order).toEqual([...order].sort((a, b) => a - b));

  // meal rows: name, then grams or item count with P, C and F, the kcal, and an Add button 44 high
  const bowl = rows(page).filter({ hasText: 'Test rice bowl' });
  await expect(bowl.locator('.nm small')).toHaveText('300 g · P 30 g · C 54 g · F 12 g');
  await expect(bowl.locator('.k')).toHaveText('450kcal');
  await expect(rows(page).filter({ hasText: 'Test supper' }).locator('.nm small')).toHaveText(/^2 items · P\s17\sg/);
  const adds = sheet(page).locator('#plist').getByRole('button', { name: /^Add / });
  await expect(adds).toHaveText(Array(await rows(page).count()).fill('Add'));
  for (const box of await adds.evaluateAll(all => all.map(b => b.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  await expect(sheet(page).locator('.btn.pri')).toHaveCount(1);
  await noSideways(page);
});

test('Add on a row lowers kcal left on Today by that food’s kcal, and Undo brings it back', async ({ context }) => {
  const page = await phone(context);
  await expect(left(page)).toHaveText('2,600');
  await plus(page).click();
  await sheet(page).getByRole('button', { name: 'Add 300 g of Test rice bowl' }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(toast(page).locator('span')).toHaveText('Test rice bowl added');
  await expect(left(page)).toHaveText('2,150'); // 450 kcal less
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  await expect(left(page)).toHaveText('2,600');

  // a saved meal, from the same list
  await plus(page).click();
  await sheet(page).getByRole('button', { name: 'Add Test supper' }).click();
  await expect(toast(page).locator('span')).toHaveText('Test supper added');
  await expect(left(page)).toHaveText('2,350'); // 200 g of stew and 100 g of plum: 250 kcal
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  await expect(left(page)).toHaveText('2,600');
});

test('the search finds any saved food or meal, and says what to do when nothing matches', async ({ context }) => {
  const page = await phone(context);
  await plus(page).click();
  const search = sheet(page).getByLabel('Search foods and meals');
  await search.fill('arugula'); // saved, but never logged
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator('.nm small')).toHaveText(/^100\sg · /);
  await search.fill('zzz');
  await expect(sheet(page).locator('#plist')).toHaveText('Nothing matches. Clear the search to see what fits.');
  await search.fill('');
  await expect(rows(page)).toHaveCount(4);

  // every other way to add is still there
  for (const name of ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Recent', 'Foods', 'Meals', 'USDA', 'New ingredient']) {
    await expect(sheet(page).getByRole('button', { name, exact: true })).toBeVisible();
  }
  await rows(page).filter({ hasText: 'Test stew' }).locator('.main').click();
  await expect(sheet(page).getByLabel('Amount (g)')).toHaveValue('200');
});

test('with nothing logged yet, the sheet still searches saved meals as well as foods', async ({ context }) => {
  const page = await setUpPhone(context);
  await plus(page).click();
  const search = sheet(page).getByLabel('Search foods and meals');
  await expect(search).toBeVisible();
  await search.fill('chicken and rice'); // a saved meal, and no food has all those words
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator('.nm small')).toHaveText(/^2 items · /);
  await search.fill('oat'); // a meal and a food, the meal first
  await expect(rows(page).locator('.nm')).toHaveText([/^Oats bowl/, /^Oats, rolled, dry/]);
  await expect(sheet(page).locator('.btn.pri')).toHaveCount(1);
  await sheet(page).getByRole('button', { name: 'Add Oats bowl' }).click();
  await expect(toast(page).locator('span')).toHaveText('Oats bowl added');
});

test('“See your burn” in Settings opens Charts at the burn estimate', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(() => { S.weights[today()] = 82; save(); render(); });
  await tab(page, 'Progress');
  await view(page, 'Week').click(); // a remembered Week must not send the button there
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Profile/ }).click();
  await page.getByRole('button', { name: 'See your burn' }).click();
  await expect(view(page, 'Charts')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#energy').getByText('Daily burn, estimate')).toBeInViewport();
  await expect(page.locator('#energy .hero')).toBeInViewport();
});

test('a food never logged is added as the amount its row shows', async ({ context }) => {
  const page = await phone(context);
  await plus(page).click();
  await sheet(page).getByRole('button', { name: 'Foods', exact: true }).click();
  await sheet(page).getByLabel('Search foods').fill('egg');
  await expect(rows(page).locator('.nm small')).toHaveText(/^50\sg · /); // one large egg, as the amount sheet starts
  await sheet(page).getByRole('button', { name: 'Add 50 g of Egg, whole' }).click();
  const added = await page.evaluate(day => entries(day).map(e => [e.name, e.g, e.amt]), TODAY);
  expect(added).toEqual([['Egg, whole', 50, '1 large egg']]);
});

test('the rest bar is lime only when the rest is over', async ({ context }) => {
  const page = await setUpPhone(context, { at: TODAY + 'T12:00:00' });
  await page.evaluate(text => {
    addProgram(readProgram(text));
    document.querySelector('#toast').classList.remove('on');
  }, PROGRAM);
  await tab(page, 'Train');
  await page.getByRole('button', { name: 'Wobble press set 1 done', exact: true }).click();
  const bar = page.locator('#rest');
  const button = name => bar.getByRole('button', { name, exact: true });
  await expect(page.locator('#rlabel')).toHaveText('Rest');
  await expect(bar).toHaveCSS('background-color', CARD);

  await page.clock.runFor('10:00');
  await expect(page.locator('#rlabel')).toHaveText('Rest over');
  await expect(bar).toHaveCSS('background-color', LIME);
  await expect(bar).toHaveCSS('color', INK);
  for (const name of ['+15 s', 'Skip rest', 'Go to next']) await expect(button(name)).toHaveCSS('background-color', CARD);
  await expect(button('−15 s')).toBeDisabled(); // as before: nothing to take off a rest that is over

  await button('+15 s').click(); // resting again
  await expect(page.locator('#rlabel')).toHaveText('Rest');
  await expect(bar).toHaveCSS('background-color', CARD);
});

test('Week and Charts switch without a reload, and the choice survives one', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Progress');
  await expect(page.locator('.seg.views button')).toHaveText(['Week', 'Charts']);
  await expect(view(page, 'Week')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.totals')).toBeVisible();
  await expect(page.locator('button.dayline')).toHaveCount(7);
  await expect(page.locator('.pacecard')).toBeVisible();
  await expect(page.locator('.chartcard')).toHaveCount(0);

  const saved = await page.evaluate(() => localStorage.getItem('fuel.v1'));
  await page.evaluate(() => { window.sameOpen = true; });
  await view(page, 'Charts').click();
  await expect(page.locator('.chartcard')).not.toHaveCount(0);
  await expect(page.locator('.totals')).toHaveCount(0);
  await view(page, 'Week').click();
  await view(page, 'Charts').click();
  expect(await page.evaluate(() => window.sameOpen)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('fuel.v1'))).toBe(saved); // nothing new in the saved log

  await page.reload();
  await tab(page, 'Progress');
  await expect(view(page, 'Charts')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.totals')).toHaveCount(0);
  await view(page, 'Week').click();
  await page.reload();
  await tab(page, 'Progress');
  await expect(view(page, 'Week')).toHaveAttribute('aria-pressed', 'true');
});

// Six weeks of daily weigh-ins up to today, moving evenly from one weight to another, in lb.
const weigh = (page, from, to) => page.evaluate(({ from, to }) => {
  S.weights = {};
  for (let i = 0; i < 42; i++) S.weights[addDays(today(), i - 41)] = fromDisp(from + (to - from) * i / 41);
  save();
  render();
}, { from, to });
const weightTitle = page => page.locator('.chartcard', { has: page.locator('#chart') }).locator('.ctitle');

test('six weeks of weigh-ins give the weight chart a “down” or “up” title', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Progress');
  await view(page, 'Charts').click();
  await expect(page.locator('.ctitle').first()).toHaveText('Weight'); // too little data: the plain name
  await weigh(page, 190, 187.75);
  await expect(weightTitle(page)).toHaveText('Weight is down 2.1 lb in 6 weeks');
  await weigh(page, 180, 182.25);
  await expect(weightTitle(page)).toHaveText('Weight is up 2.1 lb in 6 weeks');
});

test('every chart states its finding, with one muted line under it that says what the marks are', async ({ context }) => {
  const page = await phone(context);
  await page.evaluate(({ program, today }) => {
    addProgram(readProgram(program));
    const b = S.training.blocks['made-up-a'];
    // six cycles, the press up 3 lb each time
    for (let cycle = 0; cycle < 6; cycle++) b.sets.push({ block: 'made-up-a', cycle, day: 0, slot: 0, set: 0, exercise: 'wobble-press',
      name: 'Wobble press', weight: (50 + cycle * 2.5) * 0.45359237, reps: 6, done: true, date: addDays(today, cycle * 7 - 40) });
    // the last 7 days: five on target, one far under and one far over
    const kcal = [2600, 2500, 2700, 1200, 2600, 3400, 2550];
    kcal.forEach((k, i) => {
      S.log[addDays(today, i - 7)] = { entries: [mkEntry(S.foods.find(f => f.id === 'stew'), k, 'Lunch')], complete: true };
    });
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, { program: PROGRAM, today: TODAY });
  await weigh(page, 190, 187.75);
  await tab(page, 'Progress');
  await view(page, 'Charts').click();

  await expect(page.locator('.chartcard .ctitle')).toHaveText(['Weight is down 2.1 lb in 6 weeks',
    'Food was on target 5 of the last 7 days', 'Wobble press is up 15 lb in 6 cycles']);
  const notes = page.locator('.chartcard .note');
  await expect(notes).toHaveText([/^Dots: daily readings in lb\. Line: 7-day average\./,
    /^Bars: kcal a day.*Dashed line: target/, /^Dots: each cycle’s best set/]);
  for (let i = 0; i < 3; i++) {
    await expect(notes.nth(i)).toHaveCSS('font-size', '14px');
    await expect(notes.nth(i)).toHaveCSS('color', MUTED);
  }
  await expect(page.locator('#foodchart rect.done')).toHaveCount(7);
  await expect(page.locator('#foodchart rect.past')).toHaveCount(2); // the 2,700 and the 3,400, each over 2,600
  await expect(page.locator('#foodchart line.target')).toHaveCount(7);
  await expect(page.locator('#foodchart line.target').first()).toHaveCSS('stroke-dasharray', '5px, 4px');

  // a touch reads the chart under the finger, not another one
  const food = page.locator('#foodchart');
  await food.scrollIntoViewIfNeeded();
  const box = await food.boundingBox();
  await food.dispatchEvent('pointerdown', { clientX: box.x + box.width - 2, clientY: box.y + 40 });
  await expect(food.locator('.tip')).toContainText('Mon, Jan 14 · 2,550 kcal');
  await expect(page.locator('#chart .tip')).toBeHidden();
  await noSideways(page);
});
