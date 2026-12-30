// Targets from last time and warm-up sets on Train. The programs here are made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';
import { card, exLine, openEx, more, shut, cycle, goDay, weight, reps, tickSet, howTo, pickBlock, warmRows, warmBox, warmPlans, warmTick, dots } from './train-page.mjs';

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
// The target and its button are behind How to do it, in the exercise's sheet
async function target(page, name, check) {
  const sheet = await howTo(page, name);
  await check(sheet.locator('[id^="tgs-"]'), sheet);
  if (await page.evaluate(() => sheetOpen())) await shut(page); // Use target closes the sheet by itself
}
const says = (page, name, text) => target(page, name, t => expect(t).toContainText(text));
const next = page => cycle(page, 'Next');

async function log(page, name, sets) {
  for (const [i, [w, r]] of sets.entries()) {
    await (await weight(page, name, i + 1)).fill(String(w));
    await (await reps(page, name, i + 1)).fill(String(r));
    await tickSet(page, name, i + 1);
  }
}
async function values(page, name, n, field = weight) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push(await (await field(page, name, i)).inputValue());
  return out;
}

test('with no history it says so, and typing a first weight fills in the warm-up weights at once', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');
  await expect(press).toContainText('Last time: none yet');
  await target(page, 'Wobble press', async t => {
    await expect(t).toHaveText(FIRST_TIME);
    await expect(t.getByRole('button', { name: 'Use target' })).toHaveCount(0);
  });
  await expect(warmRows(page, 'Wobble press')).toContainText(['35% of your working weight', '65% of your working weight']);
  expect(await warmPlans(page, 'Wobble press')).toEqual([['', '9'], ['', '3']]);
  await expect(press).toContainText('Type a weight for set 1 to see the warm-up weights.');

  const first = await weight(page, 'Wobble press', 1);
  await first.pressSequentially('100');
  await expect.poll(() => warmPlans(page, 'Wobble press')).toEqual([['35', '9'], ['65', '3']]);
  await expect(press).not.toContainText('Type a weight');
  await expect(first).toBeFocused(); // the keyboard stays up
});

test('all sets at the top of the range: the next cycle shows the weight plus the load step', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[60, 11], [60, 11], [60, 12]]);
  await next(page);
  await openEx(page, 'Wobble press');
  await expect(card(page, 'Wobble press')).toContainText('Last time: 60 lb, 11, 11 and 12 reps');
  await expect(await weight(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '65'); // the target's
  await expect.poll(() => warmPlans(page, 'Wobble press')).toEqual([['25', '9'], ['40', '3']]); // from the target, 65 lb

  await target(page, 'Wobble press', async (t, sheet) => {
    await expect(sheet).toContainText('Cycle 1, Tue, Jan 15: 60 lb × 11, 11 and 12 reps');
    await expect(t).toContainText('65 lb × 7 reps. Every set reached 11, so add 5 lb.');
    await t.getByRole('button', { name: 'Use target' }).click();
  });
  expect(await values(page, 'Wobble press', 3)).toEqual(['65', '65', '65']);
  expect(await values(page, 'Wobble press', 3, reps)).toEqual(['', '', '']);
  await target(page, 'Wobble press', t => expect(t.getByRole('button', { name: 'Use target' })).toBeDisabled());
  await page.reload();
  await tab(page, 'Train');
  await next(page); // the cycle on screen is not kept
  expect(await values(page, 'Wobble press', 3)).toEqual(['65', '65', '65']);
});

test('after a raise, ticking an empty set logs the target’s weight and reps', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[60, 11], [60, 11], [60, 11]]);
  await next(page);
  await expect(await reps(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '7');
  await tickSet(page, 'Wobble press', 1);
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('65');
  await expect(await reps(page, 'Wobble press', 1)).toHaveValue('7');
});

test('one set below the top: same weight, more reps, and ticking an empty set fills it in', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[60, 11], [60, 10], [60, 11]]);
  await next(page);
  await says(page, 'Wobble press', '60 lb, more reps than last time. Add 5 lb once every set reaches 11.');
  await (await weight(page, 'Wobble press', 2)).fill('35');
  await tickSet(page, 'Wobble press', 1);
  await tickSet(page, 'Wobble press', 2);
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('60');
  await expect(await reps(page, 'Wobble press', 1)).toHaveValue('11'); // as last time
  await expect(await weight(page, 'Wobble press', 2)).toHaveValue('35'); // what was typed stays
  await expect(await reps(page, 'Wobble press', 2)).toHaveValue('10');
});

test('an easy week shows the same weight as last time', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[60, 11], [60, 11], [60, 11]]);
  await next(page);
  await next(page);
  await target(page, 'Wobble press', async (t, sheet) => {
    await expect(t).toContainText('60 lb, same as last time. This cycle holds your loads.');
    await t.getByRole('button', { name: 'Use target' }).click();
  });
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('60');
});

test('the other rules: add to every set, add to the heaviest, and reps only', async ({ context }) => {
  const page = await onTrain(context);
  await goDay(page, 'Cellar day');
  await log(page, 'Stack lift', [[120, 9], [100, 7]]);
  await log(page, 'Flat press', [[60, 8], [60, 8]]);
  await log(page, 'Band wave', [[20, 12], [20, 11]]);
  await next(page);
  await goDay(page, 'Cellar day');
  await says(page, 'Stack lift', '130, 110 lb × 9, 7 reps. Every set made its reps, so add 10 lb.');
  await says(page, 'Flat press', '65 lb × 8 reps. That is 5 lb more than your heaviest set last time.');
  await says(page, 'Band wave', '13+ reps a set at 20 lb. Your best set last time had 12.');
  await tickSet(page, 'Stack lift', 2);
  await expect(await weight(page, 'Stack lift', 2)).toHaveValue('110');
  await expect(await reps(page, 'Stack lift', 2)).toHaveValue('7'); // the set's own reps

  await log(page, 'Band wave', [[20, 15], [20, 15]]);
  await next(page); // the easy week
  await says(page, 'Stack lift', '110 lb, same as last time. This cycle holds your loads.');
});

test('missed reps keep the weight, and missed twice in a row lower it', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[100, 6], [100, 5], [100, 4]]);
  await next(page);
  await openEx(page, 'Wobble press');
  await says(page, 'Wobble press', '100 lb, more reps than last time. Add 5 lb once every set reaches 11.');
  await log(page, 'Wobble press', [[100, 6], [100, 6], [100, 5]]);
  await next(page); // the lighter week, third in the block
  await openEx(page, 'Wobble press');
  await says(page, 'Wobble press', '90 lb × 7 reps. Reps fell short two times in a row, so this is lighter.');
  await expect(await weight(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '90');
});

test('the load step can be changed for an exercise, and blank goes back to the program', async ({ context }) => {
  const page = await onTrain(context);
  await log(page, 'Wobble press', [[60, 11], [60, 11], [60, 11]]);
  await next(page);
  await target(page, 'Wobble press', async (t, sheet) => {
    const step = sheet.getByLabel('Load step (lb)');
    await expect(step).toHaveValue('5');
    await step.fill('2.5');
    await expect(t).toContainText('62.5 lb × 7 reps. Every set reached 11, so add 2.5 lb.');
  });
  await page.reload();
  await tab(page, 'Train');
  await next(page);
  await target(page, 'Wobble press', async (t, sheet) => {
    await expect(t).toContainText('62.5 lb');
    await sheet.getByLabel('Load step (lb)').fill('');
    await expect(t).toContainText('65 lb');
  });
});

test('a swapped exercise uses its own history, from the other block too, not that of the slot', async ({ context }) => {
  const other = program();
  Object.assign(other, { block: 'made-up-c', name: 'Made-up block C' });
  const page = await onTrain(context, program(), other);
  const swap = async () => {
    await more(page, 'Wobble press', 'Swap for another exercise');
    await page.locator('#sheet').getByRole('button', { name: 'Pan flip' }).click();
  };

  await pickBlock(page, /^Made-up block C/); // heavy Pan flips in the other block
  await swap();
  await log(page, 'Pan flip', [[200, 11]]);
  await pickBlock(page, /^Made-up block A/);
  await log(page, 'Wobble press', [[90, 11]]); // the slot's own exercise
  await next(page);
  await swap();
  await expect(card(page, 'Pan flip')).toContainText('Last time: 200 lb, 11 reps');
  await target(page, 'Pan flip', (t, sheet) => expect(sheet).toContainText('Made-up block C, cycle 1 (Tue, Jan 15): 200 lb × 11 reps'));
  await log(page, 'Pan flip', [[30, 9]]);
  await expect(card(page, 'Wobble press').or(exLine(page, 'Wobble press'))).toHaveCount(0);
  await cycle(page, 'Previous');
  await says(page, 'Wobble press', FIRST_TIME); // Pan flip's sets are not the slot's
});

test('history from before the block is the last time until the block has its own', async ({ context }) => {
  const page = await onTrain(context, program({ history: true }));
  await expect(card(page, 'Wobble press')).toContainText('Last time: 25 lb × 9');
  await target(page, 'Wobble press', async (t, sheet) => {
    await expect(sheet).toContainText('Attic block, cycle 4: 25 lb × 9');
    await expect(t).toContainText('25 lb, more reps than last time. Add 5 lb once every set reaches 13.');
  });
});

test('warm-up sets can be ticked, and their number changed within the range', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');
  const done = press.getByRole('button', { name: 'Wobble press warm-up set 1 done' });
  await (await weight(page, 'Wobble press', 1)).fill('100');
  await warmTick(page, 'Wobble press', 1).click();
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  // the number of warm-up sets is behind the dots, not on the card
  await expect(press.getByRole('button', { name: 'Fewer warm-up sets, Wobble press' })).toHaveCount(0);
  const sheet = await dots(page, 'Wobble press');
  await sheet.getByRole('button', { name: /^Warm-up sets/ }).click();
  const fewer = sheet.getByRole('button', { name: 'Fewer warm-up sets, Wobble press' });
  await expect(sheet.getByRole('button', { name: 'More warm-up sets, Wobble press' })).toBeDisabled();
  await fewer.click();
  await expect(fewer).toBeDisabled();
  await shut(page);
  await expect(warmRows(page, 'Wobble press')).toHaveCount(1);
  await expect(warmRows(page, 'Wobble press')).not.toContainText('%'); // the line holds the weight
  expect(await warmPlans(page, 'Wobble press')).toEqual([['35', '9']]); // done: it keeps what it was ticked with
  await page.reload();
  await tab(page, 'Train');
  await expect(warmRows(page, 'Wobble press')).toHaveCount(1);
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await done.click(); // unticked, it follows the suggestion for one set again
  expect(await warmPlans(page, 'Wobble press')).toEqual([['55', '7']]);
  await openEx(page, 'Teapot row');
  await expect(card(page, 'Teapot row').locator('.trwu > *')).toHaveCount(0); // the program gives it none
});

test('the weight and reps of a warm-up can be typed, stay as typed, and go back to the suggestion', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('100');
  const back = page.getByRole('button', { name: 'Use the suggestion, Wobble press warm-up set 1' });
  await expect(back).toBeHidden();
  const box = await warmBox(page, 'Wobble press', 1);
  await box.click();
  await page.keyboard.type('42.5');
  await expect(box).toBeFocused(); // nothing is redrawn under the keyboard
  await expect(back).toBeVisible();
  await expect(back).toHaveText('Use 35 lb × 9 reps');
  await (await warmBox(page, 'Wobble press', 2, 'Reps')).fill('4');
  await (await weight(page, 'Wobble press', 1)).fill('120');
  await expect(await warmBox(page, 'Wobble press', 1)).toHaveValue('42.5');
  await expect(await warmBox(page, 'Wobble press', 2)).toHaveAttribute('placeholder', '80'); // left alone, it follows

  await page.reload();
  await tab(page, 'Train');
  await expect(box).toHaveValue('42.5'); // warm-up 1 is the one to do, so its boxes show
  await page.getByRole('button', { name: 'Day, focus and program guide' }).click();
  await page.locator('#sheet').getByRole('button', { name: /^Focus/ }).click();
  await expect(box).toHaveValue('42.5'); // the same boxes in focus mode
  await expect(await warmBox(page, 'Wobble press', 2, 'Reps')).toHaveValue('4');
  await warmBox(page, 'Wobble press', 1); // a tap on its line brings its boxes, and the link, back
  await back.click();
  await expect(box).toHaveValue('');
  await expect(box).toHaveAttribute('placeholder', '40');
  await expect(back).toBeHidden();
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(box).toHaveValue('42.5');
});

test('the warm-up boxes fit a phone: 44 points to tap, 16 for text, nothing past the edge', async ({ context }) => {
  const page = await onTrain(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await (await weight(page, 'Wobble press', 1)).fill('1102.5');
  await (await warmBox(page, 'Wobble press', 1)).fill('722.5');
  const check = async rows => {
    const seen = await rows.evaluateAll(list => list.map(row => ({
      inputs: [...row.querySelectorAll('input')].map(x => ({ h: x.offsetHeight, size: parseFloat(getComputedStyle(x).fontSize), cut: x.scrollWidth > x.clientWidth })),
      back: [...row.querySelectorAll('.trlk')].filter(x => !x.hidden).map(x => x.getBoundingClientRect().height),
      // how far the link's tap area reaches into a box or tick of any warm-up
      over: Math.max(...[...row.querySelectorAll('.trlk')].filter(x => !x.hidden).flatMap(x => {
        const a = x.getBoundingClientRect();
        return [...row.parentElement.querySelectorAll('input, .tick')].map(y => y.getBoundingClientRect())
          .filter(b => b.left < a.right && b.right > a.left).map(b => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      })),
    })));
    for (const row of seen) {
      for (const x of row.inputs) { expect(x.h).toBeGreaterThanOrEqual(44); expect(x.size).toBeGreaterThanOrEqual(16); expect(x.cut).toBe(false); }
      if (row.back.length) expect(row.over).toBeLessThanOrEqual(0);
      for (const h of row.back) expect(h).toBeGreaterThanOrEqual(44);
    }
    expect(seen.flatMap(row => row.back)).toHaveLength(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  };
  await check(warmRows(page, 'Wobble press'));
  await page.getByRole('button', { name: 'Day, focus and program guide' }).click();
  await page.locator('#sheet').getByRole('button', { name: /^Focus/ }).click();
  await check(warmRows(page, 'Wobble press'));
});

test('the general warm-up folds away once every step that is not optional is ticked', async ({ context }) => {
  const page = await onTrain(context);
  const list = page.locator('.general');
  await expect(list).toContainText('0 of 2 done');
  await expect(list).toContainText('3 min');
  await expect(list).toContainText('Optional');
  await list.getByRole('button', { name: 'Walk to the kettle done' }).click();
  await expect(list).toContainText('1 of 2 done, the rest is optional');
  await expect(list.locator('.trline')).toHaveCount(0);
  await list.getByRole('button', { name: /General warm-up/ }).click();
  await expect(list.locator('.trline')).toHaveCount(2);
  await expect(list.getByRole('button', { name: 'Walk to the kettle done' })).toHaveAttribute('aria-pressed', 'true');
});
