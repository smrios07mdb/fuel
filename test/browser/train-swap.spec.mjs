// Swap and reorder exercises in a workout. The program here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';
import { card, openEx, dots, more, dayDots, fromDay, shut, cycle, weight, reps, tick, ticked, tickSet, setRows, inOrder, howTo } from './train-page.mjs';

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
// the lines of the exercises that are not open, as they stand on screen
const lines = page => page.locator('#app button[data-a="trOpenEx"] b');
const toast = page => page.locator('#toast');
const undo = page => toast(page).getByRole('button', { name: 'Undo' }).click();
const sheet = page => page.locator('#sheet');
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')).training.blocks['made-up-a']);
async function swap(page, from, to) {
  await more(page, from, 'Swap for another exercise');
  await sheet(page).getByRole('button', { name: to }).click();
}
// Move up or Move down, behind an exercise's dots
async function movePanel(page, name) {
  const s = await dots(page, name);
  await s.getByRole('button', { name: 'Move up or down' }).click();
  return s;
}
async function move(page, name, way) {
  await (await movePanel(page, name)).getByRole('button', { name: `Move ${way}`, exact: true }).click();
  await shut(page);
}
const order = (page, names) => expect.poll(() => inOrder(page)).toEqual(names);

test('the swap list offers what the program allows, ranked first, without what is in the workout', async ({ context }) => {
  const page = await onTrain(context);
  await dots(page, 'Teapot row');
  await expect(sheet(page).getByRole('button', { name: 'Swap for another exercise' })).toHaveCount(0); // nothing shares a muscle with it
  await shut(page);
  await more(page, 'Wobble press', 'Swap for another exercise');
  await expect(sheet(page)).toContainText('Choose what to do instead of Wobble press, this workout only.');
  await expect(sheet(page)).not.toContainText('are removed');
  // not Broom kickback (in this workout), not Vase hold (never offered), not Sock toss (another muscle)
  await expect(sheet(page).locator('.row')).toHaveText([/^Pan flip\s*In the program$/, /^Shelf reach\s*Shelf pick$/, 'Mop twirl']);
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  expect((await saved(page)).swaps).toEqual({});
});

test('a long swap list shows 8 rows until Show all', async ({ context }) => {
  const page = await onTrain(context, program(9));
  await more(page, 'Wobble press', 'Swap for another exercise');
  await expect(sheet(page).locator('.row[data-id]')).toHaveCount(8);
  await sheet(page).getByRole('button', { name: 'Show all 12' }).click();
  await expect(sheet(page).locator('.row[data-id]')).toHaveCount(12);
});

test('a swapped exercise keeps its name and sets after a reload, and the next cycle shows the original', async ({ context }) => {
  const page = await onTrain(context);
  await swap(page, 'Wobble press', 'Pan flip');
  await expect(toast(page)).toHaveText(/^Exercise swapped\s*Undo$/);
  await (await weight(page, 'Pan flip', 1)).fill('40');
  await tickSet(page, 'Pan flip', 1);
  await reload(page);
  await order(page, ['Pan flip', ...USUAL.slice(1)]);
  await expect(card(page, 'Pan flip')).toContainText('Swapped in for Wobble press, this workout only.');
  await expect(await howTo(page, 'Pan flip')).toContainText('3 sets of 7 to 11 reps'); // the slot's plan stays
  await shut(page);
  await expect(await weight(page, 'Pan flip', 1)).toHaveValue('40');
  const b = await saved(page);
  expect(b.swaps).toEqual({ '0|0|0': 'alt:pan-flip' });
  expect(b.sets).toMatchObject([{ slot: 0, exercise: 'alt:pan-flip', name: 'Pan flip', done: true }]);

  await cycle(page, 'Next');
  await order(page, USUAL);
  await expect(page.getByRole('button', { name: 'Use original' })).toHaveCount(0);
});

test('Undo after a swap brings back the old exercise with its sets, exactly', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('40');
  await (await reps(page, 'Wobble press', 1)).fill('9');
  await tickSet(page, 'Wobble press', 1);
  await (await weight(page, 'Wobble press', 2)).fill('45');
  await more(page, 'Wobble press', 'Remove a set');
  await tickSet(page, 'Kettle curl', 1);
  const before = await saved(page);

  await more(page, 'Wobble press', 'Swap for another exercise');
  await expect(sheet(page)).toContainText('The sets typed here are removed. Undo brings them back.');
  await sheet(page).getByRole('button', { name: 'Pan flip' }).click();
  // the slot starts clean, with its planned sets
  await openEx(page, 'Pan flip');
  await expect(setRows(page, 'Pan flip')).toHaveCount(3);
  await expect(await weight(page, 'Pan flip', 1)).toHaveValue('');
  await expect(await reps(page, 'Pan flip', 1)).toHaveValue('');
  await expect(ticked(page, 'Pan flip', 1)).toHaveCount(0);
  const after = await saved(page);
  expect(after.sets).toMatchObject([{ slot: 1, exercise: 'kettle-curl' }]);
  expect(after.cuts).toEqual({});

  await undo(page);
  expect(await saved(page)).toEqual(before);
  await openEx(page, 'Wobble press');
  await expect(setRows(page, 'Wobble press')).toHaveCount(2);
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('40');
  await expect(await reps(page, 'Wobble press', 1)).toHaveValue('9');
  await expect(await weight(page, 'Wobble press', 2)).toHaveValue('45');
  await expect(ticked(page, 'Wobble press', 1)).toHaveCount(1); // a line again, with its tick
});

test('Use original puts the programmed exercise back, and Undo returns the swap with its sets', async ({ context }) => {
  const page = await onTrain(context);
  await swap(page, 'Wobble press', 'Shelf reach');
  await (await weight(page, 'Shelf reach', 1)).fill('25');
  await card(page, 'Shelf reach').getByRole('button', { name: 'Use original' }).click();
  await expect(toast(page)).toHaveText(/^Exercise swapped\s*Undo$/);
  await order(page, USUAL);
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('');
  expect((await saved(page)).swaps).toEqual({});
  await undo(page);
  await expect(await weight(page, 'Shelf reach', 1)).toHaveValue('25');
});

test('after Move down and a reload the order is kept, and every set is under its own exercise', async ({ context }) => {
  const page = await onTrain(context);
  for (const [i, name] of USUAL.entries()) await (await weight(page, name, 1)).fill(String(10 + i));
  await tickSet(page, 'Wobble press', 1);
  const { sets } = await saved(page);
  await (await movePanel(page, 'Wobble press')).getByRole('button', { name: 'Move down', exact: true }).click();
  await expect(toast(page)).toHaveText(/^Order changed\s*Undo$/);
  await expect(sheet(page)).toContainText('It is 2nd of 3 today.');
  await shut(page);
  const moved = ['Kettle curl', 'Broom kickback', 'Wobble press', 'Teapot row'];
  await order(page, moved);
  await reload(page);
  await order(page, moved);
  await openEx(page, 'Teapot row');
  await expect(lines(page)).toHaveText(moved.slice(0, 3)); // the lines follow the new order
  for (const [i, name] of USUAL.entries()) await expect(await weight(page, name, 1)).toHaveValue(String(10 + i));
  expect((await saved(page)).sets).toEqual(sets);
  expect((await saved(page)).order).toEqual({ '0|0': [1, 2, 0, 3] });
  await dayDots(page);
  await expect(sheet(page).getByRole('button', { name: /^Go to next set/ })).toContainText('Kettle curl'); // the next set follows the new order
  await shut(page);

  await cycle(page, 'Next');
  await order(page, USUAL);
  await dayDots(page);
  await expect(sheet(page).getByRole('button', { name: /^Reset order/ })).toHaveCount(0);
});

test('a pair moves as one, and Reset order brings back the program order', async ({ context }) => {
  const page = await onTrain(context);
  const reset = async count => {
    await dayDots(page);
    await expect(sheet(page).getByRole('button', { name: /^Reset order/ })).toHaveCount(count);
    await shut(page);
  };
  const can = async (name, way, yes) => {
    const button = (await movePanel(page, name)).getByRole('button', { name: `Move ${way}`, exact: true });
    await (yes ? expect(button).toBeEnabled() : expect(button).toBeDisabled());
    await shut(page);
  };
  await reset(0);
  await can('Wobble press', 'up', false);
  await can('Teapot row', 'down', false);
  await can('Broom kickback', 'down', true);

  await move(page, 'Broom kickback', 'down'); // either of the two moves both
  const moved = ['Wobble press', 'Teapot row', 'Kettle curl', 'Broom kickback'];
  await order(page, moved);
  await fromDay(page, /^Reset order/);
  await expect(toast(page)).toHaveText(/^Order changed\s*Undo$/);
  await order(page, USUAL);
  await reset(0);
  await undo(page);
  await order(page, moved);
  await fromDay(page, /^Reset order/);

  // moving back by hand leaves no changed order behind
  await move(page, 'Kettle curl', 'up');
  await order(page, ['Kettle curl', 'Broom kickback', 'Wobble press', 'Teapot row']);
  await move(page, 'Kettle curl', 'down');
  await order(page, USUAL);
  await reset(0);
  expect((await saved(page)).order).toEqual({});
});
