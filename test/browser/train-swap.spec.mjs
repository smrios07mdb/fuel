// Swap and reorder exercises in a workout. The program here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';

// The shared made-up program, with a superset in the middle of its first day and more to swap to.
function program(more = 0) {
  const p = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
  Object.assign(p.exercises, {
    'kettle-curl': { name: 'Kettle curl', muscles: ['Pretend'] },
    'broom-kickback': { name: 'Broom kickback', muscles: ['Imaginary'] },
    'alt:shelf-reach': { name: 'Shelf reach', muscles: ['Imaginary'], rank: 3, rankNote: 'Shelf pick' },
    'alt:pan-flip': { name: 'Pan flip', muscles: ['Imaginary'], rank: 9, inProgram: true },
    'alt:vase-hold': { name: 'Vase hold', muscles: ['Imaginary'], swap: false },
    'alt:sock-toss': { name: 'Sock toss', muscles: ['Pretend'] },
  });
  for (let i = 1; i <= more; i++) p.exercises['alt:spoon-' + i] = { name: 'Spoon lift ' + i, muscles: ['Imaginary'] };
  const [press, row] = p.plans.usual[0].slots;
  delete row.superset;
  const paired = exercise => ({ exercise, sets: 2, reps: '13', rule: 'steady', superset: 'duo' });
  p.plans.usual[0].slots = [press, paired('kettle-curl'), paired('broom-kickback'), row];
  return JSON.stringify(p);
}
const USUAL = ['Wobble press', 'Kettle curl', 'Broom kickback', 'Teapot row'];

async function onTrain(context, text = program()) {
  const page = await setUpPhone(context);
  await page.evaluate(file => {
    addProgram(readProgram(file));
    document.querySelector('#toast').classList.remove('on');
  }, text);
  await tab(page, 'Train');
  return page;
}
async function reload(page) {
  await page.reload();
  await tab(page, 'Train');
}
const names = page => page.locator('.ex h2 span:not(.chev)');
const card = (page, name) => page.locator('.ex', { has: page.getByRole('heading', { name }) });
const button = (page, name, label) => card(page, name).getByRole('button', { name: label, exact: true });
const tick = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true });
const weight = (page, name, n) => page.getByLabel(`Weight in lb, ${name} set ${n}`, { exact: true });
const reps = (page, name, n) => page.getByLabel(`Reps, ${name} set ${n}`, { exact: true });
const toast = page => page.locator('#toast');
const undo = page => toast(page).getByRole('button', { name: 'Undo' }).click();
const sheet = page => page.locator('#sheet');
const reset = page => page.getByRole('button', { name: 'Reset order', exact: true });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')).training.blocks['made-up-a']);
async function swap(page, from, to) {
  await button(page, from, 'Swap exercise').click();
  await sheet(page).getByRole('button', { name: to }).click();
}

test('the swap list offers what the program allows, ranked first, without what is in the workout', async ({ context }) => {
  const page = await onTrain(context);
  await expect(button(page, 'Teapot row', 'Swap exercise')).toHaveCount(0); // nothing shares a muscle with it
  await button(page, 'Wobble press', 'Swap exercise').click();
  await expect(sheet(page)).toContainText('Choose what to do instead of Wobble press, this workout only.');
  await expect(sheet(page)).not.toContainText('are removed');
  // not Broom kickback (in this workout), not Vase hold (never offered), not Sock toss (another muscle)
  await expect(sheet(page).locator('.row')).toHaveText([/^Pan flip\s*In the program$/, /^Shelf reach\s*Shelf pick$/, 'Mop twirl']);
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  expect((await saved(page)).swaps).toEqual({});
});

test('a long swap list shows 8 rows until Show all', async ({ context }) => {
  const page = await onTrain(context, program(9));
  await button(page, 'Wobble press', 'Swap exercise').click();
  await expect(sheet(page).locator('.row[data-id]')).toHaveCount(8);
  await sheet(page).getByRole('button', { name: 'Show all 12' }).click();
  await expect(sheet(page).locator('.row[data-id]')).toHaveCount(12);
});

test('a swapped exercise keeps its name and sets after a reload, and the next cycle shows the original', async ({ context }) => {
  const page = await onTrain(context);
  await swap(page, 'Wobble press', 'Pan flip');
  await expect(toast(page)).toHaveText(/^Exercise swapped\s*Undo$/);
  await weight(page, 'Pan flip', 1).fill('40');
  await tick(page, 'Pan flip', 1).click();
  await reload(page);
  await expect(names(page)).toHaveText(['Pan flip', ...USUAL.slice(1)]);
  await expect(card(page, 'Pan flip')).toContainText('Swapped in for Wobble press, this workout only.');
  await expect(card(page, 'Pan flip')).toContainText('3 sets · 7-11 reps'); // the slot's plan stays
  await expect(weight(page, 'Pan flip', 1)).toHaveValue('40');
  const b = await saved(page);
  expect(b.swaps).toEqual({ '0|0|0': 'alt:pan-flip' });
  expect(b.sets).toMatchObject([{ slot: 0, exercise: 'alt:pan-flip', name: 'Pan flip', done: true }]);

  await page.getByRole('button', { name: 'Next cycle' }).click();
  await expect(names(page)).toHaveText(USUAL);
  await expect(page.getByRole('button', { name: 'Use original' })).toHaveCount(0);
});

test('Undo after a swap brings back the old exercise with its sets, exactly', async ({ context }) => {
  const page = await onTrain(context);
  await weight(page, 'Wobble press', 1).fill('40');
  await reps(page, 'Wobble press', 1).fill('9');
  await tick(page, 'Wobble press', 1).click();
  await weight(page, 'Wobble press', 2).fill('45');
  await button(page, 'Wobble press', 'Remove set').click();
  await tick(page, 'Kettle curl', 1).click();
  const before = await saved(page);

  await button(page, 'Wobble press', 'Swap exercise').click();
  await expect(sheet(page)).toContainText('The sets typed here are removed. Undo brings them back.');
  await sheet(page).getByRole('button', { name: 'Pan flip' }).click();
  // the slot starts clean, with its planned sets
  await expect(card(page, 'Pan flip').locator('.set')).toHaveCount(3);
  await expect(weight(page, 'Pan flip', 1)).toHaveValue('');
  await expect(reps(page, 'Pan flip', 1)).toHaveValue('');
  await expect(tick(page, 'Pan flip', 1)).toHaveAttribute('aria-pressed', 'false');
  const after = await saved(page);
  expect(after.sets).toMatchObject([{ slot: 1, exercise: 'kettle-curl' }]);
  expect(after.cuts).toEqual({});

  await undo(page);
  expect(await saved(page)).toEqual(before);
  await expect(card(page, 'Wobble press').locator('.set')).toHaveCount(2);
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('40');
  await expect(reps(page, 'Wobble press', 1)).toHaveValue('9');
  await expect(weight(page, 'Wobble press', 2)).toHaveValue('45');
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'true');
});

test('Use original puts the programmed exercise back, and Undo returns the swap with its sets', async ({ context }) => {
  const page = await onTrain(context);
  await swap(page, 'Wobble press', 'Shelf reach');
  await weight(page, 'Shelf reach', 1).fill('25');
  await button(page, 'Shelf reach', 'Use original').click();
  await expect(toast(page)).toHaveText(/^Exercise swapped\s*Undo$/);
  await expect(names(page)).toHaveText(USUAL);
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('');
  expect((await saved(page)).swaps).toEqual({});
  await undo(page);
  await expect(weight(page, 'Shelf reach', 1)).toHaveValue('25');
});

test('after Move down and a reload the order is kept, and every set is under its own exercise', async ({ context }) => {
  const page = await onTrain(context);
  for (const [i, name] of USUAL.entries()) await weight(page, name, 1).fill(String(10 + i));
  await tick(page, 'Wobble press', 1).click();
  const { sets } = await saved(page);
  await button(page, 'Wobble press', 'Move down').click();
  await expect(toast(page)).toHaveText(/^Order changed\s*Undo$/);
  const moved = ['Kettle curl', 'Broom kickback', 'Wobble press', 'Teapot row'];
  await expect(names(page)).toHaveText(moved);
  await reload(page);
  await expect(names(page)).toHaveText(moved);
  for (const [i, name] of USUAL.entries()) await expect(weight(page, name, 1)).toHaveValue(String(10 + i));
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'true');
  expect((await saved(page)).sets).toEqual(sets);
  expect((await saved(page)).order).toEqual({ '0|0': [1, 2, 0, 3] });
  await expect(page.locator('#leadp')).toContainText('Next: Kettle curl'); // the next set follows the new order

  await page.getByRole('button', { name: 'Next cycle' }).click();
  await expect(names(page)).toHaveText(USUAL);
  await expect(reset(page)).toHaveCount(0);
});

test('a pair moves as one, and Reset order brings back the program order', async ({ context }) => {
  const page = await onTrain(context);
  await expect(reset(page)).toHaveCount(0);
  await expect(button(page, 'Wobble press', 'Move up')).toBeDisabled();
  await expect(button(page, 'Teapot row', 'Move down')).toBeDisabled();
  await expect(button(page, 'Broom kickback', 'Move up')).toHaveCount(0); // the pair has one set of arrows
  await expect(button(page, 'Broom kickback', 'Move down')).toHaveCount(0);

  await button(page, 'Kettle curl', 'Move down').click();
  const moved = ['Wobble press', 'Teapot row', 'Kettle curl', 'Broom kickback'];
  await expect(names(page)).toHaveText(moved);
  await reset(page).click();
  await expect(toast(page)).toHaveText(/^Order changed\s*Undo$/);
  await expect(names(page)).toHaveText(USUAL);
  await expect(reset(page)).toHaveCount(0);
  await undo(page);
  await expect(names(page)).toHaveText(moved);
  await reset(page).click();

  // moving back by hand leaves no changed order behind
  await button(page, 'Kettle curl', 'Move up').click();
  await expect(names(page)).toHaveText(['Kettle curl', 'Broom kickback', 'Wobble press', 'Teapot row']);
  await button(page, 'Kettle curl', 'Move down').click();
  await expect(names(page)).toHaveText(USUAL);
  await expect(reset(page)).toHaveCount(0);
  expect((await saved(page)).order).toEqual({});
});
