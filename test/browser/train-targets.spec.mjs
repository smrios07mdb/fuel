// Targets from last time and warm-up sets on Train. The programs here are made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const FIRST_TIME = 'No history yet. Pick a weight you can lift for the lowest reps.';

// The shared made-up program, with no history unless asked, and one slot of each rule on a third day.
function program({ history = false } = {}) {
  const p = read('made-up-program.json');
  if (!history) delete p.history;
  Object.assign(p.exercises, {
    'pan-flip': { name: 'Pan flip', muscles: ['Imaginary'] },
    'stack-lift': { name: 'Stack lift' }, 'flat-press': { name: 'Flat press' }, 'band-wave': { name: 'Band wave' },
  });
  Object.assign(p.rules, {
    stack: { kind: 'every-set', text: 'Add to every set.' },
    flat: { kind: 'fixed-reps', text: 'Add to the heaviest.' },
  });
  p.plans.usual.push({ name: 'Cellar day', slots: [
    { exercise: 'stack-lift', sets: 2, reps: '9, 7', setReps: ['9', '7'], rule: 'stack', step: 10 },
    { exercise: 'flat-press', sets: 2, reps: '8', rule: 'flat', step: 5 },
    { exercise: 'band-wave', sets: 2, reps: '10-15', repsLow: 10, repsHigh: 15, rule: 'steady' },
  ] });
  p.plans.easy.push({ name: 'Cellar day', slots: [{ exercise: 'stack-lift', sets: 1, reps: '7', rule: 'stack', step: 10 }] });
  return p;
}

async function onTrain(context, ...programs) {
  const page = await setUpPhone(context);
  await page.evaluate(files => {
    files.forEach(text => addProgram(readProgram(text)));
    document.querySelector('#toast').classList.remove('on');
  }, (programs.length ? programs : [program()]).map(p => JSON.stringify(p)));
  await tab(page, 'Train');
  return page;
}
const card = (page, name) => page.locator('.ex', { has: page.getByRole('heading', { name }) });
const target = (page, name) => card(page, name).locator('.tg');
const button = (page, name, label) => card(page, name).getByRole('button', { name: label, exact: true });
const weight = (page, name, n) => page.getByLabel(`Weight in lb, ${name} set ${n}`, { exact: true });
const reps = (page, name, n) => page.getByLabel(`Reps, ${name} set ${n}`, { exact: true });
const tick = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true });
const warm = (page, name) => card(page, name).locator('.warm .wl');
const next = page => page.getByRole('button', { name: 'Next cycle' }).click();
const day = (page, name) => page.getByRole('button', { name: new RegExp(name) }).click();

async function log(page, name, sets) {
  for (const [i, [w, r]] of sets.entries()) {
    await weight(page, name, i + 1).fill(String(w));
    await reps(page, name, i + 1).fill(String(r));
    await tick(page, name, i + 1).click();
  }
}
const values = async (page, name, n, field = weight) => Promise.all([...Array(n).keys()].map(i => field(page, name, i + 1).inputValue()));

test('with no history it says so, and typing a first weight fills in the warm-up weights at once', async ({ context }) => {
  const page = await onTrain(context);
  await expect(target(page, 'Wobble press')).toHaveText(FIRST_TIME);
  await expect(card(page, 'Wobble press')).not.toContainText('Last time');
  await expect(button(page, 'Wobble press', 'Use target')).toHaveCount(0);
  await expect(warm(page, 'Wobble press')).toHaveText([/^9 reps\s*35% of your working weight$/, /^3 reps\s*65% of your working weight$/]);
  await expect(card(page, 'Wobble press')).toContainText('Type a weight for set 1 to see the warm-up weights.');

  await weight(page, 'Wobble press', 1).pressSequentially('100');
  await expect(warm(page, 'Wobble press')).toHaveText([/^35 lb × 9 reps/, /^65 lb × 3 reps/]);
  await expect(card(page, 'Wobble press')).not.toContainText('Type a weight');
  await expect(weight(page, 'Wobble press', 1)).toBeFocused(); // the keyboard stays up
});

test('all sets at the top of the range: the next cycle shows the weight plus the load step', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[40, 11], [40, 11], [40, 12]]);
  await next(page);
  const press = card(page, 'Wobble press');
  await expect(press).toContainText('Last time, cycle 1 (Tue, Jan 15): 40 lb × 11, 11, 12');
  await expect(target(page, 'Wobble press')).toHaveText('Target: 45 lb × 7 reps. Every set reached 11, so add 5 lb.');
  await expect(weight(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '40');
  await expect(warm(page, 'Wobble press')).toHaveText([/^15 lb × 9 reps/, /^30 lb × 3 reps/]); // from the target, 45 lb

  await button(page, 'Wobble press', 'Use target').click();
  expect(await values(page, 'Wobble press', 3)).toEqual(['45', '45', '45']);
  expect(await values(page, 'Wobble press', 3, reps)).toEqual(['', '', '']);
  await expect(button(page, 'Wobble press', 'Use target')).toBeDisabled();
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  expect(await values(page, 'Wobble press', 3)).toEqual(['', '', '']);
});

test('after a raise, ticking an empty set logs the target’s weight and reps', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[40, 11], [40, 11], [40, 11]]);
  await next(page);
  await expect(reps(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '7');
  await tick(page, 'Wobble press', 1).click();
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('45');
  await expect(reps(page, 'Wobble press', 1)).toHaveValue('7');
});

test('one set below the top: same weight, more reps, and ticking an empty set fills it in', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[40, 11], [40, 10], [40, 11]]);
  await next(page);
  await expect(target(page, 'Wobble press')).toHaveText('Target: 40 lb, more reps than last time. Add 5 lb once every set reaches 11.');
  await weight(page, 'Wobble press', 2).fill('35');
  await tick(page, 'Wobble press', 1).click();
  await tick(page, 'Wobble press', 2).click();
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('40');
  await expect(reps(page, 'Wobble press', 1)).toHaveValue('11'); // as last time
  await expect(weight(page, 'Wobble press', 2)).toHaveValue('35'); // what was typed stays
  await expect(reps(page, 'Wobble press', 2)).toHaveValue('10');
});

test('an easy week shows the same weight as last time', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[40, 11], [40, 11], [40, 11]]);
  await next(page);
  await next(page);
  await expect(page.locator('.subtop')).toContainText('Loads stay');
  await expect(target(page, 'Wobble press')).toHaveText('Target: 40 lb, same as last time. This cycle holds your loads.');
  await button(page, 'Wobble press', 'Use target').click();
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('40');
});

test('the other rules: add to every set, add to the heaviest, and reps only', async ({ context }) => {
  const page = await onTrain(context);
  await day(page, 'Cellar day');
  await log(page, 'Stack lift', [[100, 5], [80, 4]]);
  await log(page, 'Flat press', [[60, 8], [50, 8]]);
  await log(page, 'Band wave', [[20, 12], [20, 11]]);
  await next(page);
  await day(page, 'Cellar day');
  await expect(target(page, 'Stack lift')).toHaveText('Target: 110, 90 lb, same reps. This exercise adds 10 lb every time.');
  await expect(target(page, 'Flat press')).toHaveText('Target: 65 lb × 8 reps. That is 5 lb more than your heaviest set last time.');
  await expect(target(page, 'Band wave')).toHaveText('Target: 13+ reps a set at 20 lb. Your best set last time had 12.');
  await tick(page, 'Stack lift', 2).click();
  await expect(weight(page, 'Stack lift', 2)).toHaveValue('90');
  await expect(reps(page, 'Stack lift', 2)).toHaveValue('7'); // the set's own reps

  await log(page, 'Band wave', [[20, 15], [20, 15]]);
  await page.getByRole('button', { name: 'Next cycle' }).click(); // the easy week
  await expect(target(page, 'Stack lift')).toHaveText('Target: 90 lb, same as last time. This cycle holds your loads.');
});

test('the load step can be changed for an exercise, and blank goes back to the program', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[40, 11], [40, 11], [40, 11]]);
  await next(page);
  await card(page, 'Wobble press').getByRole('button', { name: 'Wobble press', exact: true }).click();
  const step = card(page, 'Wobble press').getByLabel('Load step (lb)');
  await expect(step).toHaveValue('5');
  await step.fill('2.5');
  await expect(target(page, 'Wobble press')).toHaveText('Target: 42.5 lb × 7 reps. Every set reached 11, so add 2.5 lb.');
  await page.reload();
  await tab(page, 'Train');
  await next(page);
  await expect(target(page, 'Wobble press')).toContainText('42.5 lb');
  await card(page, 'Wobble press').getByRole('button', { name: 'Wobble press', exact: true }).click();
  await step.fill('');
  await expect(target(page, 'Wobble press')).toContainText('45 lb');
});

test('a swapped exercise uses its own history, not that of the slot or the other block', async ({ context }) => {
  const other = program();
  Object.assign(other, { block: 'made-up-c', name: 'Made-up block C' });
  const page = await onTrain(context, program(), other);
  const picker = page.getByLabel('Training block');
  const swap = async () => {
    await button(page, 'Wobble press', 'Swap exercise').click();
    await page.locator('#sheet').getByRole('button', { name: 'Pan flip' }).click();
  };

  await picker.selectOption({ label: 'Made-up block C' }); // heavy Pan flips in the other block
  await swap();
  await log(page, 'Pan flip', [[200, 11]]);
  await picker.selectOption({ label: 'Made-up block A (current)' });
  await log(page, 'Wobble press', [[90, 11]]); // the slot's own exercise
  await next(page);
  await swap();
  await expect(target(page, 'Pan flip')).toHaveText(FIRST_TIME);
  await log(page, 'Pan flip', [[30, 9]]);
  await expect(target(page, 'Wobble press')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous cycle' }).click();
  await expect(target(page, 'Wobble press')).toHaveText(FIRST_TIME); // Pan flip's sets are not the slot's
});

test('history from before the block is the last time until the block has its own', async ({ context }) => {
  const page = await onTrain(context, program({ history: true }));
  await expect(card(page, 'Wobble press')).toContainText('Last time, Attic block, cycle 4: 25 lb × 9, no weight × 8');
  await expect(target(page, 'Wobble press')).toHaveText('Target: 25 lb, more reps than last time. Add 5 lb once every set reaches 11.');
});

test('warm-up sets can be ticked, and their number changed within the range', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');
  const done = press.getByRole('button', { name: 'Wobble press warm-up set 1 done' });
  await weight(page, 'Wobble press', 1).fill('100');
  await done.click();
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await expect(press.getByRole('button', { name: 'More warm-up sets, Wobble press' })).toBeDisabled();
  await press.getByRole('button', { name: 'Fewer warm-up sets, Wobble press' }).click();
  await expect(warm(page, 'Wobble press')).toHaveText([/^55 lb × 7 reps\s*55% of your working weight$/]);
  await expect(press.getByRole('button', { name: 'Fewer warm-up sets, Wobble press' })).toBeDisabled();
  await page.reload();
  await tab(page, 'Train');
  await expect(warm(page, 'Wobble press')).toHaveCount(1);
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await expect(card(page, 'Teapot row').locator('.warm')).toHaveCount(0); // the program gives it none
});

test('the general warm-up folds away once every step that is not optional is ticked', async ({ context }) => {
  const page = await onTrain(context);
  const list = page.locator('.general');
  await expect(list).toContainText('0 of 2 done.');
  await expect(list).toContainText('3 min');
  await expect(list).toContainText('optional');
  await list.getByRole('button', { name: 'Walk to the kettle done' }).click();
  await expect(list).toContainText('1 of 2 done.');
  await expect(list.locator('.wrow')).toHaveCount(0);
  await list.getByRole('button', { name: 'General warm-up' }).click();
  await expect(list.locator('.wrow')).toHaveCount(2);
  await expect(list.getByRole('button', { name: 'Walk to the kettle done' })).toHaveAttribute('aria-pressed', 'true');
});
