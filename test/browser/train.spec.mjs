// The Train tab: pick a cycle and day, and log sets. Both programs here are made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, GEAR } from './phone.mjs';
import { card, exLine, openEx, openSet, weight, reps, tick, ticked, tickSet, setRows, dots, more, howTo, shut, dayDots, fromDay, cycle, goDay } from './train-page.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const FIRST = read('made-up-program.json'), SECOND = read('made-up-program-2.json');

async function load(page, ...programs) {
  await page.evaluate(files => {
    files.forEach(text => addProgram(readProgram(text)));
    document.querySelector('#toast').classList.remove('on');
  }, programs);
}
async function onTrain(context, { at, programs = [FIRST] } = {}) {
  const page = await setUpPhone(context, { at });
  await load(page, ...programs);
  await tab(page, 'Train');
  return page;
}
const title = page => page.getByRole('heading', { level: 1 });
const toast = page => page.locator('#toast');
const undo = page => toast(page).getByRole('button', { name: 'Undo' }).click();
const saved = (page, block = 'made-up-a') => page.evaluate(id => JSON.parse(localStorage.getItem('fuel.v1')).training.blocks[id], block);

test('with no program, Train loads one from a file', async ({ context }) => {
  const page = await setUpPhone(context);
  await tab(page, 'Train');
  await expect(page.locator('#leadp')).toHaveText('No training program yet.');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Load program file' }).click();
  await (await chooser).setFiles(fileURLToPath(new URL('made-up-program.json', import.meta.url)));
  await expect(title(page)).toHaveText('Kitchen day');
});

test('one exercise is open, another opens with a tap, and each tells its plan behind its dots', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');
  await expect(press).toContainText('Mind the lamp');
  await expect(setRows(page, 'Wobble press')).toHaveCount(3);
  await expect(page.locator('#app .ex')).toHaveCount(1);
  await expect(exLine(page, 'Teapot row')).toContainText('2 sets of 13');

  await exLine(page, 'Teapot row').click();
  await expect(setRows(page, 'Teapot row')).toHaveCount(2);
  await expect(card(page, 'Wobble press')).toHaveCount(0);
  await expect(exLine(page, 'Wobble press')).toBeVisible();
  expect((await saved(page)).sets).toEqual([]);

  const sheet = await howTo(page, 'Wobble press');
  await expect(sheet).toContainText('3 sets of 7 to 11 reps, effort 7 of 10, rest 1:45 min');
  await expect(sheet).toContainText('Keep the broom level.');
  await expect(sheet).toContainText('How to progressAdd reps, then add load.');
  await shut(page);

  await fromDay(page, 'Program guide');
  await expect(page.locator('#sheet .guide')).toHaveText('A made-up guide.\nIt has two lines.', { useInnerText: true });
  await page.locator('#sheet').getByRole('button', { name: 'Done' }).click();

  const day = await dayDots(page);
  await day.getByRole('button', { name: 'Next cycle' }).click();
  await day.getByRole('button', { name: 'Next cycle' }).click();
  await expect(day.locator('.trcyc')).toContainText('Rest up · Loads stay');
  await expect(day).toContainText('Keep the loads as they are.');
  await expect(day.getByRole('button', { name: 'Next cycle' })).toBeDisabled();
  await day.getByRole('button', { name: /^Hallway day/ }).click();
  await expect(title(page)).toHaveText('Hallway day');
});

test('a note is typed behind the dots, shows under the name, and is still there the next cycle', async ({ context }) => {
  const page = await onTrain(context);
  await expect(card(page, 'Wobble press')).not.toContainText('Your note');
  const sheet = await dots(page, 'Wobble press');
  await sheet.getByLabel('Your note').pressSequentially('Elbows in. Seat at 4.');
  await expect(sheet.getByLabel('Your note')).toBeFocused(); // the keyboard stays up
  await shut(page);
  await expect(card(page, 'Wobble press')).toContainText('Your note. Elbows in. Seat at 4.');
  await page.reload();
  await tab(page, 'Train');
  await cycle(page, 'Next');
  await expect(card(page, 'Wobble press')).toContainText('Your note. Elbows in. Seat at 4.');
  await card(page, 'Wobble press').getByRole('button', { name: /Your note/ }).click();
  await expect(page.locator('#sheet').getByLabel('Your note')).toBeFocused();
});

test('a ticked set is still there with its weight, reps and date after a reload', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('22,5');
  await (await reps(page, 'Wobble press', 1)).fill('9');
  await tickSet(page, 'Wobble press', 1);
  await expect(toast(page)).toHaveText(/^Set logged\s*Undo$/);
  await page.reload();
  await tab(page, 'Train');
  await openEx(page, 'Wobble press');
  await expect(setRows(page, 'Wobble press').first()).toContainText('22.5 lb×9 reps');
  await expect(ticked(page, 'Wobble press', 1)).toHaveCount(1);
  await expect(page.locator('#trsub')).toHaveText('1 of 5 sets done');
  const { sets } = await saved(page);
  expect(sets).toHaveLength(1);
  expect(sets[0]).toMatchObject({ weight: 10.206, reps: 9, done: true, date: '2030-01-15', at: new Date('2030-01-15T12:00:00').getTime() });
});

test('typed numbers are saved when the field is left, and by a reload that comes at once', async ({ context }) => {
  const page = await onTrain(context, { at: '2030-01-15T12:00:00' });
  const first = await weight(page, 'Wobble press', 1);
  await page.clock.pauseAt(new Date('2030-01-15T12:01:00')); // from here no timer saves
  await first.fill('22,5');
  expect((await saved(page)).sets).toEqual([]);
  await (await reps(page, 'Wobble press', 1)).fill('9'); // the weight field is left
  expect((await saved(page)).sets[0]).toMatchObject({ weight: 10.206, reps: null });
  await page.reload();
  expect((await saved(page)).sets[0]).toMatchObject({ weight: 10.206, reps: 9 });
});

test('a set in slot 1 of one block never shows in slot 1 of the other block', async ({ context }) => {
  const page = await onTrain(context, { programs: [FIRST, SECOND] });
  await (await weight(page, 'Wobble press', 1)).fill('40');
  await tickSet(page, 'Wobble press', 1);
  const pick = async name => {
    const day = await dayDots(page);
    await day.getByRole('button', { name: /^Training block/ }).click();
    await day.getByRole('radio', { name }).click();
    await shut(page);
  };
  await pick(/^Made-up block B/);
  await expect(title(page)).toHaveText('Garden day');
  await expect(page.locator('#app')).toContainText('Not current');
  await expect(await weight(page, 'Stair hop', 1)).toHaveValue('');
  await expect(ticked(page, 'Stair hop', 1)).toHaveCount(0);
  await (await weight(page, 'Stair hop', 1)).fill('15');
  await pick(/^Made-up block A/);
  await openEx(page, 'Wobble press');
  await expect(setRows(page, 'Wobble press').first()).toContainText('40 lb');
  expect((await saved(page, 'made-up-a')).sets.map(x => x.name)).toEqual(['Wobble press']);
  expect((await saved(page, 'made-up-b')).sets.map(x => x.name)).toEqual(['Stair hop']);
});

test('Undo takes back a tick, a removed set and a skip', async ({ context }) => {
  const page = await onTrain(context);
  const rows = setRows(page, 'Wobble press');

  await tickSet(page, 'Wobble press', 1);
  await undo(page);
  await expect(ticked(page, 'Wobble press', 1)).toHaveCount(0);
  expect((await saved(page)).sets).toEqual([]);
  expect((await saved(page)).times).toEqual({});

  await more(page, 'Wobble press', 'Remove a set'); // a planned set can go too
  await expect(rows).toHaveCount(2);
  await undo(page);
  await expect(rows).toHaveCount(3);
  await (await weight(page, 'Wobble press', 3)).fill('30');
  await more(page, 'Wobble press', 'Add a set');
  await expect(rows).toHaveCount(4);
  await expect(await weight(page, 'Wobble press', 4)).toHaveValue('30');
  await more(page, 'Wobble press', 'Remove a set');
  await expect(toast(page)).toHaveText(/^Set removed\s*Undo$/);
  await expect(rows).toHaveCount(3);
  await undo(page);
  await openEx(page, 'Wobble press');
  await expect(rows).toHaveCount(4);
  await expect(await weight(page, 'Wobble press', 4)).toHaveValue('30');

  await more(page, 'Wobble press', 'Skip it today');
  await expect(toast(page)).toHaveText(/^Exercise skipped\s*Undo$/);
  await expect(exLine(page, 'Wobble press')).toContainText('Skipped');
  await undo(page);
  await openEx(page, 'Wobble press');
  await expect(rows).toHaveCount(4);

  await more(page, 'Wobble press', 'Skip it today');
  await page.reload();
  await tab(page, 'Train');
  await openEx(page, 'Wobble press');
  await expect(card(page, 'Wobble press')).toContainText('Skipped today. Its sets do not count.');
  await card(page, 'Wobble press').getByRole('button', { name: 'Bring back' }).click();
  await expect(await weight(page, 'Wobble press', 3)).toHaveValue('30');
});

test('a done set is corrected by a tap: no lime button shows until it is saved', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('40');
  await (await reps(page, 'Wobble press', 1)).fill('9');
  await tickSet(page, 'Wobble press', 1);
  await openEx(page, 'Wobble press');
  const press = card(page, 'Wobble press'), lime = page.locator('#app .btn.pri');
  await expect(lime).toHaveCount(1);
  await press.getByRole('button', { name: /^Set 1 / }).click();
  await expect(press).toContainText('Set 1, done');
  await expect(press).toContainText('Set 2, next');
  await expect(lime).toHaveCount(0);
  await press.getByLabel('Reps, Wobble press set 1').fill('8');
  await press.getByRole('button', { name: 'Save, Wobble press set 1' }).click();
  await expect(lime).toHaveCount(1);
  expect((await saved(page)).sets[0]).toMatchObject({ reps: 8, done: true });
  await press.getByRole('button', { name: /^Set 1 / }).click();
  await press.getByRole('button', { name: 'Mark not done, Wobble press set 1' }).click();
  expect((await saved(page)).sets[0]).toMatchObject({ reps: 8, done: false });
  await expect(press).toContainText('Set 1, now');
});

test('sets logged at 11:58 PM and 12:05 AM count as one workout day', async ({ context }) => {
  const page = await onTrain(context, { at: '2030-01-15T23:58:00' });
  await tickSet(page, 'Wobble press', 1);
  await page.clock.fastForward('07:00');
  await tickSet(page, 'Wobble press', 2);
  await expect(title(page)).toHaveText('Kitchen day');
  await expect(page.locator('#trsub')).toHaveText('2 of 5 sets done. Started Tue, Jan 15.');
  const b = await saved(page);
  expect(b.sets.map(x => x.date)).toEqual(['2030-01-15', '2030-01-15']);
  expect(new Date(b.sets[1].at).getDate()).toBe(16);
  expect(Object.keys(b.times)).toEqual(['0|0']);
});

test('the screen stays on a finished day, then opens on the next one', async ({ context }) => {
  const page = await onTrain(context, { programs: [SECOND] });
  await fromDay(page, /^Go to next set/);
  await expect(page.getByLabel('Weight in lb, Stair hop set 1', { exact: true })).toBeFocused();
  await tickSet(page, 'Stair hop', 1);
  await tickSet(page, 'Stair hop', 2);
  await expect(title(page)).toHaveText('Garden day');
  await expect(page.locator('.trdone')).toContainText('Garden day is done.');
  await expect(page.locator('.trdone')).toContainText('2 sets logged');
  await expect(page.locator('#app .btn.pri')).toHaveText(['Open the next day']);
  await page.getByRole('button', { name: 'Open the next day' }).click();
  await expect(title(page)).toHaveText('Shed day');
  await page.reload();
  await tab(page, 'Train');
  await expect(title(page)).toHaveText('Shed day');
});

test('Settings opens from the gear, and every Settings screen is there', async ({ context }) => {
  const page = await setUpPhone(context);
  // the website has no Today, so the gear is on Foods
  await expect(page.locator('nav').getByRole('button')).toHaveText(['Foods', '', 'Train', 'Progress']);
  await page.getByRole('button', { name: GEAR }).click();
  for (const name of ['Daily targets', 'Profile', 'Training program', 'Apple Health', 'Log by chat', 'USDA food search', 'Backup']) {
    await page.locator('#app button.row', { hasText: name }).click();
    await expect(title(page)).toHaveText(name);
    await page.getByRole('button', { name: 'Back to Settings' }).click();
  }
  await page.getByRole('button', { name: 'Back to Foods' }).click();
  await expect(page.locator('#ffigs')).toBeVisible();
});

test('on a finished day the general warm-up opens from the Done list, and its steps can be ticked', async ({ context }) => {
  const page = await onTrain(context);
  for (const n of [1, 2, 3]) await tickSet(page, 'Wobble press', n);
  for (const n of [1, 2]) await tickSet(page, 'Teapot row', n);
  await expect(page.locator('.trdone')).toBeVisible();
  const list = page.locator('.general');
  await expect(list).toHaveCount(0); // it is a row of the Done list
  await page.getByRole('button', { name: /General warm-up/ }).click();
  await expect(list.locator('.trline')).toHaveCount(2);
  await list.getByRole('button', { name: 'Walk to the kettle done' }).click();
  await expect(list.getByRole('button', { name: 'Walk to the kettle done' })).toHaveAttribute('aria-pressed', 'true');
  await list.getByRole('button', { name: /General warm-up/ }).click();
  await expect(list.locator('.trline')).toHaveCount(0);
});

test('a weight cleared from a done set leaves an empty field, not the planned number', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('40');
  await tickSet(page, 'Wobble press', 1);
  const field = await weight(page, 'Wobble press', 1);
  await field.fill('');
  await expect(field).toHaveValue('');
  await expect(field).toHaveAttribute('placeholder', '');
  await card(page, 'Wobble press').getByRole('button', { name: 'Save, Wobble press set 1' }).click();
  expect((await saved(page)).sets[0]).toMatchObject({ weight: null, done: true });
  await expect(await weight(page, 'Wobble press', 1)).toHaveAttribute('placeholder', '');
});

test('in focus mode, a load step typed in the exercise’s sheet changes the target in the sheet', async ({ context }) => {
  const page = await onTrain(context);
  await (await weight(page, 'Wobble press', 1)).fill('40');
  await (await reps(page, 'Wobble press', 1)).fill('11');
  for (const n of [1, 2, 3]) {
    if (n > 1) { await (await weight(page, 'Wobble press', n)).fill('40'); await (await reps(page, 'Wobble press', n)).fill('11'); }
    await tickSet(page, 'Wobble press', n);
  }
  await (await dayDots(page)).getByRole('button', { name: 'Next cycle' }).click();
  await page.locator('#sheet').getByRole('button', { name: /^Focus/ }).click();
  await page.evaluate(() => { setNote('wobble-press', 'Seat at 4.'); render(); });
  await page.locator('.focus').getByRole('button', { name: /Your note/ }).click();
  const sheet = page.locator('#sheet');
  await sheet.getByRole('button', { name: 'How to do it' }).click();
  await sheet.getByLabel('Load step (lb)').fill('2.5');
  await expect(sheet.locator('[id^="tgs-"]')).toContainText('42.5 lb');
});
