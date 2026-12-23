// Training programs are loaded from files, one per block. Both programs here are made up.
import { test, expect, setUpPhone, tab } from './phone.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = name => fileURLToPath(new URL(name, import.meta.url));
const FIRST = file('made-up-program.json'), SECOND = file('made-up-program-2.json');
const BAD = 'This is not a training program file. Nothing was changed.';

const stored = page => page.evaluate(() => localStorage.getItem('fuel.v1'));
const training = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')).training);
const block = (page, name) => page.locator('#app .card', { has: page.getByRole('heading', { name, exact: true }) });

async function openTraining(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Training program/ }).click();
}
// Taps a button that opens the file picker, and picks the file.
async function pick(page, button, file) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button, exact: true }).click();
  await (await chooser).setFiles(file);
}
const load = (page, file) => pick(page, 'Load program file', file);
const typed = contents => ({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(contents) });

async function twoBlocks(context) {
  const page = await setUpPhone(context);
  await openTraining(page);
  await load(page, FIRST);
  await expect(block(page, 'Made-up block A')).toBeVisible();
  await load(page, SECOND);
  await expect(block(page, 'Made-up block B')).toBeVisible();
  return page;
}
// Nothing logs a set yet, so one is put in each block the way docs/training-data.md stores it.
const logSets = page => page.evaluate(() => {
  for (const [id, b] of Object.entries(S.training.blocks)) {
    const exercise = b.program.plans[b.program.cycles[0].plan][0].slots[0].exercise;
    b.sets.push({ block: id, cycle: 0, day: 0, slot: 0, set: 0, exercise, name: b.program.exercises[exercise].name, weight: 20, reps: 9, done: true, date: '2030-01-15' });
  }
  save();
});
const setNames = async page => Object.values((await training(page)).blocks).map(b => b.sets.map(s => s.name));
const NAMES = [['Wobble press'], ['Stair hop']];

async function expectBothBlocks(page) {
  await expect(page.locator('#app h2')).toHaveText(['Made-up block A', 'Made-up block B']);
  await expect(block(page, 'Made-up block A')).toContainText('3 cycles · 2 days a cycle');
  await expect(block(page, 'Made-up block A')).toContainText('Kitchen day, Hallway day');
  await expect(block(page, 'Made-up block B')).toContainText('2 cycles · 3 days a cycle');
  await expect(block(page, 'Made-up block B')).toContainText('Garden day, Shed day, Porch day');
}

test('two program files show as two blocks with names, cycles and days, also after a reload', async ({ context }) => {
  const page = await setUpPhone(context);
  await openTraining(page);
  await expect(page.locator('#leadp')).toHaveText('No training program yet.');
  await load(page, FIRST);
  await expect(page.locator('#toast')).toContainText('Block added: Made-up block A');
  await load(page, SECOND);
  await expect(page.locator('#toast')).toContainText('Block added: Made-up block B');
  await expectBothBlocks(page);

  await page.reload();
  await tab(page, 'Settings');
  await expect(page.getByRole('button', { name: /^Training program/ })).toContainText('Current block: Made-up block A');
  await openTraining(page);
  await expectBothBlocks(page);

  await load(page, FIRST); // the same block again
  await expect(page.locator('#toast')).toContainText('Program updated: Made-up block A');
  await expectBothBlocks(page);
});

test('Use this block changes the current block, and sets in both blocks stay', async ({ context }) => {
  const page = await twoBlocks(context);
  await logSets(page);
  await expect(block(page, 'Made-up block A')).toContainText('Current block');
  await expect(page.getByRole('button', { name: 'Use this block' })).toHaveCount(1);

  await block(page, 'Made-up block B').getByRole('button', { name: 'Use this block' }).click();
  await expect(block(page, 'Made-up block B')).toContainText('Current block');
  await expect(block(page, 'Made-up block A').getByRole('button', { name: 'Use this block' })).toBeVisible();
  expect((await training(page)).current).toBe('made-up-b');
  expect(await setNames(page)).toEqual(NAMES);

  await page.reload();
  await openTraining(page);
  await expect(block(page, 'Made-up block B')).toContainText('Current block');
  expect(await setNames(page)).toEqual(NAMES);
});

test('a wrong file shows the message and changes nothing', async ({ context }) => {
  const page = await twoBlocks(context);
  await logSets(page);
  const before = await stored(page);
  const noCycles = JSON.parse(readFileSync(FIRST, 'utf8'));
  noCycles.cycles = [];
  for (const contents of ['not a program', before, JSON.stringify(noCycles)]) {
    await page.locator('#toast').evaluate(el => { el.textContent = ''; });
    await load(page, typed(contents));
    await expect(page.locator('#toast')).toHaveText(BAD);
    await expectBothBlocks(page);
    expect(await stored(page)).toBe(before);
  }
});

test('an older mTOR backup opens and both programs are still there', async ({ context }) => {
  const page = await twoBlocks(context);
  await logSets(page);
  const before = await training(page);
  const older = await page.evaluate(() => JSON.stringify(seed())); // no training in it
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
  await pick(page, 'Import backup', typed(older));
  await expect(page.locator('#sheet tbody tr', { hasText: 'Training blocks' })).toHaveText(/^Training blocks\s*2\s*2$/);
  await page.locator('#sheet').getByRole('button', { name: 'Replace my data' }).click();
  await expect(page.locator('#toast')).toContainText('Backup restored');
  expect(await training(page)).toEqual(before);

  await page.reload();
  await openTraining(page);
  await expectBothBlocks(page);
});

test('erase removes training, and Undo brings it back', async ({ context }) => {
  const page = await twoBlocks(context);
  await logSets(page);
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
  await page.getByRole('button', { name: 'Erase all data' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Erase all data' }).click();
  await expect(page.locator('#toast')).toContainText('All data erased');
  expect(await training(page)).toBeUndefined();
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  expect(await setNames(page)).toEqual(NAMES);
  await openTraining(page);
  await expectBothBlocks(page);
});

test('the cycle on screen and a swap to an id with a colon are still there after a reload', async ({ context }) => {
  const page = await twoBlocks(context);
  await page.evaluate(() => {
    Object.assign(S.training.blocks['made-up-a'], { cycle: 2, swaps: { '0|0|1': 'alt:mop-twirl' } });
    save();
  });
  await page.reload();
  const a = (await training(page)).blocks['made-up-a'];
  expect([a.cycle, a.swaps['0|0|1'], a.program.exercises['alt:mop-twirl'].name]).toEqual([2, 'alt:mop-twirl', 'Mop twirl']);
  await openTraining(page);
  await expectBothBlocks(page);
});

