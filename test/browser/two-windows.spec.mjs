// The website open in two windows: nothing logged in one is lost to the other. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, entry, entries, openMeal, pasteLine } from './phone.mjs';
import { weight, reps, tickSet, ticked } from './train-page.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const names = async page => (await stored(page)).log['2030-01-15'].entries.map(e => e.name).sort();
const rows = page => page.locator('#app .mealin button.row');
const shown = page => page.evaluate(() => entries(today()).map(e => e.name).sort());
// Logs one made-up food by pasting it.
async function paste(page, name) {
  await page.evaluate(name => { window.testClipboard = `Lunch | ${name} | 300 g | kcal=400 p=30 c=40 f=12`; }, name);
  await page.locator('nav .fab').click();
  await page.locator('#sheet').getByRole('button', { name: 'Paste a meal' }).click();
  await page.getByRole('button', { name: 'Add 1 item · 400 kcal' }).click();
}
// Two windows of one browser. `before` runs in the first, before the second opens.
async function twoWindows(context, before) {
  const a = await setUpPhone(context);
  if (before) await before(a);
  const b = await context.newPage();
  b.on('pageerror', e => { throw e; });
  await b.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await b.goto('http://localhost/');
  return [a, b];
}
const withProgram = page => page.evaluate(text => addProgram(readProgram(text)), PROGRAM);

test('a food in each of two windows: both are kept, and each window shows both', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  await tab(a, 'Foods');
  await tab(b, 'Foods');
  await paste(a, 'Test stew');
  await expect(b.locator('#fmeals')).toContainText('Test stew'); // drawn again with no tap
  await paste(b, 'Test soup');
  await expect.poll(() => names(a)).toEqual(['Test soup', 'Test stew']);
  await expect.poll(() => shown(a)).toEqual(['Test soup', 'Test stew']);
  await expect(a.locator('#fmeals')).toContainText('800');
  await a.reload();
  expect(await shown(a)).toEqual(['Test soup', 'Test stew']);
});

test('a window that was not told of a save takes it in before its own', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  await b.evaluate(() => window.addEventListener('storage', ev => ev.stopImmediatePropagation(), true));
  await b.evaluate(() => { otherSaved = () => {}; });
  await paste(a, 'Test stew');
  await paste(b, 'Test soup');
  await expect.poll(() => names(b)).toEqual(['Test soup', 'Test stew']);
  await b.locator('#toast').getByRole('button', { name: 'Undo' }).click(); // takes back only its own
  await expect.poll(() => names(b)).toEqual(['Test stew']);
});

test('a set in one window and a food in the other', async ({ context }) => {
  const [a, b] = await twoWindows(context, withProgram);
  await tab(a, 'Train');
  await (await weight(a, 'Wobble press', 1)).fill('50');
  await (await reps(a, 'Wobble press', 1)).fill('9');
  await tickSet(a, 'Wobble press', 1);
  await paste(b, 'Test stew');
  await expect(ticked(a, 'Wobble press', 1)).toBeVisible();
  await expect.poll(() => names(a)).toEqual(['Test stew']);
  const { training } = await stored(a);
  expect(training.blocks['made-up-a'].sets.map(x => [x.set, x.reps, x.done])).toEqual([[0, 9, true]]);
  await tab(b, 'Train');
  await expect(ticked(b, 'Wobble press', 1)).toBeVisible();
});

test('a save in both windows at the same moment, again and again', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  const log = (page, name) => page.evaluate(name => undoable('Made up', () => day(today()).entries.push(mkEntry({ ...S.foods[0], name }, 100, 'Lunch'))), name);
  const all = [];
  for (let i = 0; i < 8; i++) {
    all.push(`a${i}`, `b${i}`);
    await Promise.all([log(a, `a${i}`), log(b, `b${i}`)]);
  }
  await expect.poll(() => names(a)).toEqual(all.sort());
  await expect.poll(() => shown(a)).toEqual(all);
  await expect.poll(() => shown(b)).toEqual(all);
});

test('a row deleted in one window while the other edits it stays, with the edit', async ({ context }) => {
  const [a, b] = await twoWindows(context, page => pasteLine(page));
  for (const page of [a, b]) {
    await tab(page, 'Foods');
    await openMeal(page, 'Lunch');
    await rows(page).filter({ hasText: 'Test stew' }).click();
  }
  await b.locator('#eg').fill('150');
  await a.locator('#sheet').getByRole('button', { name: /^Delete/ }).click();
  await expect.poll(async () => (await stored(a)).log['2030-01-15'].entries.length).toBe(0);
  await expect(b.locator('#eg')).toHaveValue('150');
  await b.locator('#sheet').getByRole('button', { name: /^Save/ }).click();
  await expect.poll(async () => (await stored(a)).log['2030-01-15'].entries.map(e => [e.name, e.g, e.kcal])).toEqual([['Test stew', 150, 200]]);
  await expect.poll(() => shown(a)).toEqual(['Test stew']);
});

test('a food deleted in one window goes from the other', async ({ context }) => {
  const [a, b] = await twoWindows(context, page => pasteLine(page));
  await tab(b, 'Foods');
  await expect(entries(b)).toHaveCount(1);
  await openMeal(a, 'Lunch');
  await rows(a).filter({ hasText: 'Test stew' }).click();
  await a.locator('#sheet').getByRole('button', { name: /^Delete/ }).click();
  await expect(entry(b)).toHaveCount(0);
  await paste(b, 'Test soup');
  await expect.poll(() => names(a)).toEqual(['Test soup']);
});

test('text being typed stays in its field while the other window saves', async ({ context }) => {
  const [a, b] = await twoWindows(context, withProgram);
  // A set: the screen is drawn around the field, which keeps its text, its focus and the place in the text.
  await tab(a, 'Train');
  const load = await weight(a, 'Wobble press', 1);
  await load.fill('');
  await load.pressSequentially('52.');
  await paste(b, 'Test stew');
  await expect.poll(() => shown(a)).toEqual(['Test stew']);
  await expect(load).toHaveValue('52.');
  await expect(load).toBeFocused();
  await load.pressSequentially('5');
  await (await reps(a, 'Wobble press', 1)).fill('8');
  await tickSet(a, 'Wobble press', 1);
  await expect(ticked(a, 'Wobble press', 1)).toBeVisible();
  const set = (await stored(a)).training.blocks['made-up-a'].sets[0];
  expect([Math.round(set.weight / 0.45359237 * 10) / 10, set.reps, set.done]).toEqual([52.5, 8, true]);

  // A number saved only when its field is left.
  await tab(a, 'Settings');
  await a.evaluate(() => { ui.sp = 'targets'; render(); });
  const kcal = a.locator('[data-set="targets.kcal"]');
  await kcal.fill('');
  await kcal.pressSequentially('23');
  await paste(b, 'Test soup');
  await expect.poll(() => shown(a)).toEqual(['Test soup', 'Test stew']);
  await expect(kcal).toHaveValue('23');
  await kcal.pressSequentially('50');
  await kcal.blur();
  await expect.poll(async () => (await stored(b)).targets.kcal).toBe(2350);
  expect(await names(b)).toEqual(['Test soup', 'Test stew']);

  // A sheet.
  await tab(a, 'Foods');
  await a.locator('nav .fab').click();
  await a.locator('#sheet').getByRole('button', { name: /^Weigh/ }).click();
  await a.locator('#wv').fill('18');
  await paste(b, 'Test pie');
  await expect(a.locator('#wv')).toHaveValue('18');
  await a.locator('#wv').pressSequentially('0');
  await a.locator('#sheet').getByRole('button', { name: /^Save/ }).click();
  await expect.poll(async () => Object.keys((await stored(b)).weights)).toEqual(['2030-01-15']);
  expect(await names(b)).toEqual(['Test pie', 'Test soup', 'Test stew']);
});

test('a window never writes over data from a newer mTOR that another window saved', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  const newer = await b.evaluate(() => {
    const text = JSON.stringify({ ...S, v: DATA_VERSION + 1, madeUp: true });
    localStorage.setItem('fuel.v1', text);
    return text;
  });
  await expect(a.locator('#app')).toContainText('This data is from a newer mTOR.');
  await b.evaluate(() => undoable('Made up', () => day(today()).entries.push(mkEntry(S.foods[0], 100, 'Lunch')))); // it was not told: it finds out as it saves
  await expect(b.locator('#app')).toContainText('This data is from a newer mTOR.');
  for (const page of [a, b]) await page.evaluate(() => save());
  expect(await a.evaluate(() => localStorage.getItem('fuel.v1'))).toBe(newer);
});

test('a goal weight typed but not saved yet stays when the other window saves', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  await tab(a, 'Settings');
  await a.evaluate(() => { ui.sp = 'targets'; render(); });
  const goal = a.locator('#gw'), save = a.locator('[data-a="saveGoalW"]');
  await goal.fill('171');
  await paste(b, 'Test stew'); // while it is typed in
  await expect.poll(() => shown(a)).toEqual(['Test stew']);
  await a.locator('[data-set="targets.kcal"]').focus();
  await a.waitForTimeout(500);
  await expect(goal).toHaveValue('171');
  await paste(b, 'Test soup'); // after it was left
  await expect.poll(() => shown(a)).toEqual(['Test soup', 'Test stew']);
  await expect(goal).toHaveValue('171');

  // A long press on Save, with one more save in the other window meanwhile.
  await goal.focus();
  await paste(b, 'Test pie');
  await save.scrollIntoViewIfNeeded();
  await save.hover();
  await a.mouse.down();
  await paste(b, 'Test bread');
  await a.waitForTimeout(500);
  await a.mouse.up();
  await expect.poll(async () => Math.round((await stored(b)).targets.goalKg / 0.45359237)).toBe(171);
  await expect.poll(() => shown(a)).toEqual(['Test bread', 'Test pie', 'Test soup', 'Test stew']);
  expect(await names(b)).toEqual(['Test bread', 'Test pie', 'Test soup', 'Test stew']);
});

test('a meal and a food deleted in the other window while the meal is edited here, with a USDA ingredient added', async ({ context }) => {
  const [a, b] = await twoWindows(context);
  await a.evaluate(() => { ui.tab = 'foods'; render(); openMeal(S.meals.find(m => m.name === 'Oats bowl')); });
  await b.evaluate(() => undoable('Made up', () => {
    S.meals = S.meals.filter(m => m.name !== 'Oats bowl');
    S.foods = S.foods.filter(f => f.name !== 'Raspberries');
    day(today()).entries.push(mkEntry(S.foods[0], 100, 'Lunch'));
  }));
  // the pick of a USDA food, which saves it while the editor is open
  const id = await a.evaluate(() => saveUsda({ name: 'Made-up kelp', kcal: 40, p: 2, c: 8, f: 0, serving: null, src: 'usda' }).id);
  await a.evaluate(id => { ctx.meal.items.push({ foodId: id, g: 50 }); drawMeal(); }, id);
  let now = await stored(b);
  expect(now.foods.some(f => f.name === 'Made-up kelp')).toBe(true);
  expect(now.meals.some(m => m.name === 'Oats bowl')).toBe(false);
  expect(now.log['2030-01-15'].entries.length).toBe(1); // both windows' changes are stored, also while the sheet is open
  await a.locator('#sheet').getByRole('button', { name: 'Save meal' }).click();
  await expect(a.locator('#sheet')).toBeHidden();
  now = await stored(b);
  expect(now.meals.find(m => m.name === 'Oats bowl').items.at(-1)).toEqual({ foodId: id, g: 50 });
  expect(now.foods.some(f => f.name === 'Raspberries')).toBe(false);
  await expect.poll(() => a.evaluate(() => [entries(today()).length, S.foods.some(f => f.name === 'Raspberries')])).toEqual([1, false]);
  await expect.poll(() => b.evaluate(() => S.meals.some(m => m.name === 'Oats bowl'))).toBe(true);
  // the Undo takes back the edit, and leaves the other window's changes
  await a.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  now = await stored(b);
  expect(now.log['2030-01-15'].entries.length).toBe(1);
  expect(now.foods.some(f => f.name === 'Raspberries')).toBe(false);
});
