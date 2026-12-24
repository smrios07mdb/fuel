// The Train tab: pick a cycle and day, and log sets. Both programs here are made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, GEAR } from './phone.mjs';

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
const card = (page, name) => page.locator('.ex', { has: page.getByRole('heading', { name }) });
const tick = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true });
const weight = (page, name, n, unit = 'lb') => page.getByLabel(`Weight in ${unit}, ${name} set ${n}`, { exact: true });
const reps = (page, name, n) => page.getByLabel(`Reps, ${name} set ${n}`, { exact: true });
const rows = (page, name) => card(page, name).locator('.set');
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

test('a day shows each exercise with its plan, and its notes when opened', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');
  await expect(press).toContainText('3 sets · 7-11 reps · effort 7 · rest 1:45 min');
  await expect(press).toContainText('Mind the lamp');
  await expect(rows(page, 'Wobble press')).toHaveCount(3);
  await expect(card(page, 'Teapot row')).toContainText('2 sets · 13 reps');
  await expect(press).not.toContainText('Keep the broom level.');
  await press.getByRole('button', { name: 'Wobble press', exact: true }).click();
  await expect(press).toContainText('Keep the broom level.');
  await expect(press).toContainText('How to progress: Add reps, then add load.');

  await page.getByRole('button', { name: 'Program guide' }).click();
  await expect(page.locator('#sheet .guide')).toHaveText('A made-up guide.\nIt has two lines.', { useInnerText: true });
  await page.locator('#sheet').getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Next cycle' }).click();
  await page.getByRole('button', { name: 'Next cycle' }).click();
  await expect(page.locator('.subtop')).toContainText('Rest up · Loads stay');
  await expect(page.locator('#app')).toContainText('Keep the loads as they are.');
  await expect(page.getByRole('button', { name: 'Next cycle' })).toBeDisabled();
  await page.getByRole('button', { name: /Hallway day/ }).click();
  await expect(title(page)).toHaveText('Hallway day');
});

test('a ticked set is still there with its weight, reps and date after a reload', async ({ context }) => {
  const page = await onTrain(context);
  await weight(page, 'Wobble press', 1).fill('22,5');
  await reps(page, 'Wobble press', 1).fill('9');
  await tick(page, 'Wobble press', 1).click();
  await expect(toast(page)).toHaveText(/^Set logged\s*Undo$/);
  await page.reload();
  await tab(page, 'Train');
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('22.5');
  await expect(reps(page, 'Wobble press', 1)).toHaveValue('9');
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#leadp')).toContainText('set 2 of 3. 1 of 5 sets logged. Started Tue, Jan 15.');
  const { sets } = await saved(page);
  expect(sets).toHaveLength(1);
  expect(sets[0]).toMatchObject({ weight: 10.206, reps: 9, done: true, date: '2030-01-15', at: new Date('2030-01-15T12:00:00').getTime() });
});

test('a set in slot 1 of one block never shows in slot 1 of the other block', async ({ context }) => {
  const page = await onTrain(context, { programs: [FIRST, SECOND] });
  await weight(page, 'Wobble press', 1).fill('40');
  await tick(page, 'Wobble press', 1).click();
  const picker = page.getByLabel('Training block');
  await picker.selectOption({ label: 'Made-up block B' });
  await expect(title(page)).toHaveText('Garden day');
  await expect(weight(page, 'Stair hop', 1)).toHaveValue('');
  await expect(tick(page, 'Stair hop', 1)).toHaveAttribute('aria-pressed', 'false');
  await weight(page, 'Stair hop', 1).fill('15');
  await picker.selectOption({ label: 'Made-up block A (current)' });
  await expect(weight(page, 'Wobble press', 1)).toHaveValue('40');
  expect((await saved(page, 'made-up-a')).sets.map(x => x.name)).toEqual(['Wobble press']);
  expect((await saved(page, 'made-up-b')).sets.map(x => x.name)).toEqual(['Stair hop']);
});

test('Undo takes back a tick, a removed set and a skip', async ({ context }) => {
  const page = await onTrain(context);
  const press = card(page, 'Wobble press');

  await tick(page, 'Wobble press', 1).click();
  await undo(page);
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'false');
  expect((await saved(page)).sets).toEqual([]);
  expect((await saved(page)).times).toEqual({});

  await press.getByRole('button', { name: 'Remove set' }).click(); // a planned set can go too
  await expect(rows(page, 'Wobble press')).toHaveCount(2);
  await undo(page);
  await expect(rows(page, 'Wobble press')).toHaveCount(3);
  await weight(page, 'Wobble press', 3).fill('30');
  await press.getByRole('button', { name: 'Add set' }).click();
  await expect(rows(page, 'Wobble press')).toHaveCount(4);
  await expect(weight(page, 'Wobble press', 4)).toHaveValue('30');
  await press.getByRole('button', { name: 'Remove set' }).click();
  await expect(toast(page)).toHaveText(/^Set removed\s*Undo$/);
  await expect(rows(page, 'Wobble press')).toHaveCount(3);
  await undo(page);
  await expect(rows(page, 'Wobble press')).toHaveCount(4);
  await expect(weight(page, 'Wobble press', 4)).toHaveValue('30');

  await press.getByRole('button', { name: 'Skip exercise' }).click();
  await expect(toast(page)).toHaveText(/^Exercise skipped\s*Undo$/);
  await expect(rows(page, 'Wobble press')).toHaveCount(0);
  await undo(page);
  await expect(rows(page, 'Wobble press')).toHaveCount(4);

  await press.getByRole('button', { name: 'Skip exercise' }).click();
  await page.reload();
  await tab(page, 'Train');
  await press.getByRole('button', { name: 'Bring back' }).click();
  await expect(weight(page, 'Wobble press', 3)).toHaveValue('30');
});

test('sets logged at 11:58 PM and 12:05 AM count as one workout day', async ({ context }) => {
  const page = await onTrain(context, { at: '2030-01-15T23:58:00' });
  await tick(page, 'Wobble press', 1).click();
  await page.clock.fastForward('07:00');
  await tick(page, 'Wobble press', 2).click();
  await expect(title(page)).toHaveText('Kitchen day');
  await expect(page.locator('#leadp')).toContainText('2 of 5 sets logged. Started Tue, Jan 15.');
  const b = await saved(page);
  expect(b.sets.map(x => x.date)).toEqual(['2030-01-15', '2030-01-15']);
  expect(new Date(b.sets[1].at).getDate()).toBe(16);
  expect(Object.keys(b.times)).toEqual(['0|0']);
});

test('the screen stays on a finished day, then opens on the next one', async ({ context }) => {
  const page = await onTrain(context, { programs: [SECOND] });
  await page.getByRole('button', { name: 'Go to next set' }).click();
  await expect(weight(page, 'Stair hop', 1, 'lb')).toBeFocused();
  await tick(page, 'Stair hop', 1).click();
  await tick(page, 'Stair hop', 2).click();
  await expect(title(page)).toHaveText('Garden day');
  await expect(page.locator('#leadp')).toContainText('Day done: 2 sets logged.');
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
  for (const name of ['Targets', 'Profile', 'Training program', 'Apple Health', 'Log by chat', 'USDA food search', 'Backup']) {
    await page.locator('#app button.row', { hasText: name }).click();
    await expect(title(page)).toHaveText(name);
    await page.getByRole('button', { name: '‹ Settings' }).click();
  }
  await page.getByRole('button', { name: '‹ Foods' }).click();
  await expect(page.locator('#ffigs')).toBeVisible();
});
