// One backup file for everything: made on one phone, opened on another through Import backup. All data is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, fill } from './phone.mjs';

const [PROGRAM_A, PROGRAM_B] = ['made-up-program.json', 'made-up-program-2.json']
  .map(name => readFileSync(new URL(name, import.meta.url), 'utf8'));

const at = day => new Date(`2029-03-${day}T18:00:00`).getTime();
const oldSet = (w, r, done) => ({ w, r, done });
// Block A's program carries the mark "teapot". Block B's has none, like its backup.
const MESO_A = JSON.stringify({
  meso: 'teapot', ci: 0, ts: at(20), sync: { url: 'https://sync.example.test', k: 'made-up-token' },
  logs: { '0|0|0': [oldSet('20', '9', true), oldSet('20', '8', false)], '0|0|1': [oldSet('', '13', true)] },
  sess: { '0|0': { s: at('02'), e: at('02') + 36e5 } },
  skip: {}, swap: {}, ord: {}, rest: {}, inc: {}, wu: {}, wun: {}, gw: {},
});
const MESO_B = JSON.stringify({
  ci: 0, ts: at(21),
  logs: { '0|0|0': [oldSet('40', '15', true)], '0|1|0': [oldSet('30', '21', true)] },
  sess: { '0|0': { s: at('05'), e: at('05') + 24e5 }, '0|1': { s: at('06'), e: at('06') + 24e5 } },
  skip: {}, swap: {}, ord: {}, rest: {}, inc: {}, wu: {}, wun: {}, gw: {},
});

const sheet = page => page.locator('#sheet');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const stored = page => page.evaluate(() => localStorage.getItem('fuel.v1'));
const data = async page => JSON.parse(await stored(page));
// Every row the app counts, as [name, number].
const counts = page => page.evaluate(() => COUNTS.map(([name, n]) => [name, n(S)]));
const loadPrograms = page => page.evaluate(([a, b]) => { addProgram(readProgram(a)); addProgram(readProgram(b)); }, [PROGRAM_A, PROGRAM_B]);

async function openBackup(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
}
async function importFile(page, text, name = 'fuel-backup.json') {
  const chooser = page.waitForEvent('filechooser');
  await button(page.locator('#app'), 'Import backup').click();
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
}
async function backUp(page) {
  await button(page.locator('#app'), 'Back up now').click();
  await expect(page.locator('#toast')).toContainText('Backup saved');
  return page.evaluate(() => window.testShared);
}
async function replaceData(page) {
  await button(sheet(page), 'Replace my data').click();
  await expect(page.locator('#toast')).toContainText('Backup restored');
}

// A phone with two weeks of food and weight, two blocks, and something in every part of each block.
async function fullPhone(context) {
  const page = await setUpPhone(context);
  await fill(page, '2030-01-15');
  await loadPrograms(page);
  await page.evaluate(() => {
    const set = (block, slot, exercise, name) => ({ block, cycle: 0, day: 0, slot, set: 0, exercise, name, weight: 20, reps: 9, done: true, date: '2030-01-10', at: 1894300000000 });
    Object.assign(S.training.blocks['made-up-a'], {
      cycle: 1, sets: [set('made-up-a', 0, 'wobble-press', 'Wobble press'), set('made-up-a', 1, 'teapot-row', 'Teapot row')],
      unfit: [{ cycle: 7, day: 0, slot: 0, set: 0, exercise: '', weight: 5, reps: 5, done: true, date: null }],
      times: { '0|0': { start: 1894300000000, end: 1894303600000 } }, cuts: { '0|0|1': 1 }, cutFor: { '0|0|1': 'teapot-row' }, skips: { '1|0|1': true },
      swaps: { '1|0|0': 'alt:mop-twirl' }, order: { '1|0': [1, 0] }, rest: { 'wobble-press': 135 }, steps: { 'wobble-press': 2.5 },
      warmSets: [{ cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press', weight: 12.5, reps: null, done: true, at: 1894300000000, weightAt: 1894300000000 }],
      warmTicks: { '0|0|0': [true] }, generalTicks: { '0|0': [true, false] }, warmCounts: { '0|0|0': 1 },
    });
    S.training.blocks['made-up-b'].sets = [set('made-up-b', 0, 'stair-hop', 'Stair hop')];
    Object.assign(S.targets, { trainOn: true, trainKcal: 2900 });
    Object.assign(S.profile, { sex: 'f', age: 41, heightCm: 170 });
    Object.assign(S.settings, { unit: 'kg', usdaKey: 'made-up-key', syncUrl: 'https://sync.example.test' });
    S.syncUrl = 'https://sync.example.test'; // left by an older file: it must not travel
    save();
    render();
  });
  await openBackup(page);
  return page;
}

test('a backup with two blocks gives an empty phone the same counts on every row, and the same programs', async ({ context, browser }) => {
  const page = await fullPhone(context);
  await expect(page.locator('#app')).toContainText('Keep this file private.');
  await expect(page.locator('#app').getByRole('button', { name: 'Bring in old data' })).toHaveCount(0); // it has its own row in Settings
  const how = page.locator('[data-fold=backups]'), holds = how.getByText('The file holds your food, weight and training, including your programs. Original files from your old trackers are not in it.');
  await expect(holds).toBeHidden();
  await how.locator('summary').click();
  await expect(holds).toBeVisible();
  const file = await backUp(page);
  expect(file.name).toBe('mtor-backup-2030-01-15.json');
  expect(JSON.parse(file.text)).toMatchObject({ format: 'fuel-backup', version: 2 });
  expect(file.text).not.toContain('sync');
  const mine = await counts(page), had = await data(page);
  expect(mine.find(([name]) => name === 'Training blocks')[1]).toBe(2);
  expect(mine.every(([name, n]) => n > 0 || name === 'Saved meals')).toBe(true);

  const emptyContext = await browser.newContext();
  const empty = await setUpPhone(emptyContext);
  await openBackup(empty);
  await importFile(empty, file.text, file.name);
  await expect(sheet(empty).locator('thead th')).toHaveText(['On this phone', 'After']);
  const after = await sheet(empty).locator('tbody tr').evaluateAll(list =>
    list.map(tr => [tr.children[0].textContent, Number(tr.children[2].textContent.replace(/,/g, ''))]));
  expect(after).toEqual(mine);
  await replaceData(empty);
  await empty.reload(); // saved on the phone, not only on screen

  expect(await counts(empty)).toEqual(mine);
  const got = await data(empty);
  for (const [id, block] of Object.entries(had.training.blocks)) expect(got.training.blocks[id].program).toEqual(block.program);
  for (const part of ['training', 'foods', 'meals', 'days', 'log', 'weights', 'health', 'body', 'targets', 'profile']) {
    expect(got[part], part).toEqual(had[part]);
  }
  expect(got.settings).toEqual({ unit: 'kg', usdaKey: 'made-up-key', branded: false, morningNote: true, loadColour: 'grape', cardColour: 'night' });
  await emptyContext.close();
});

test('a made-up older mTOR file opens, the sheet says training stays, and it does', async ({ context }) => {
  const page = await fullPhone(context);
  const training = (await data(page)).training;
  const older = await page.evaluate(() => {
    const old = seed();
    old.log['2029-03-02'] = { entries: [mkEntry(old.foods.find(f => f.name.startsWith('Egg')), 100, 'Breakfast')], complete: true };
    old.weights['2029-03-02'] = 81.2;
    return JSON.stringify(old);
  });

  await importFile(page, older);
  await expect(sheet(page)).toContainText('This older backup has no training. Your training stays as it is.');
  await expect(sheet(page)).toContainText('Safety copy saved.');
  await expect(sheet(page).locator('tbody tr', { hasText: 'Training blocks' }).locator('td')).toHaveText(['2', '2']);
  await replaceData(page);
  const got = await data(page);
  expect(got.training).toEqual(training);
  expect(Object.keys(got.log)).toEqual(['2029-03-02']);
  expect(got.weights).toEqual({ '2029-03-02': 81.2 });
});

test('a made-up Meso file of each block opens from the same button and lands in its own block', async ({ context }) => {
  const page = await setUpPhone(context);
  await openBackup(page);
  await importFile(page, MESO_B, 'block-b.json');
  await expect(page.locator('#app')).toContainText('Load the program for this block first.');
  await expect(sheet(page)).toBeHidden();

  await loadPrograms(page);
  const food = (await data(page)).log;
  const sets = async () => Object.fromEntries(Object.entries((await data(page)).training.blocks).map(([id, b]) => [id, b.sets.length]));
  const bring = async (text, name) => {
    await openBackup(page);
    await importFile(page, text, name);
    await expect(sheet(page).getByRole('heading', { level: 2 }).first()).toHaveText('Bring in old data');
    await button(sheet(page), 'Bring in my data').click();
    await expect(sheet(page)).toBeHidden(); // closes once the data is saved. The first toast may still be up
    await expect(page.locator('#toast')).toContainText('Old data brought in');
  };
  await page.evaluate(() => { ui.sp = null; render(); });
  await bring(MESO_A, 'block-a.json');
  expect(await sets()).toEqual({ 'made-up-a': 3, 'made-up-b': 0 });
  const blockA = (await data(page)).training.blocks['made-up-a'];
  await bring(MESO_B, 'block-b.json');
  expect(await sets()).toEqual({ 'made-up-a': 3, 'made-up-b': 2 });
  expect((await data(page)).training.blocks['made-up-a']).toEqual(blockA);
  expect((await data(page)).log).toEqual(food);
});

test('a backup from a newer mTOR is refused and nothing changes', async ({ context }) => {
  const page = await fullPhone(context);
  const newer = JSON.stringify({ ...JSON.parse((await backUp(page)).text), version: 3, weights: {} });
  const before = await stored(page);
  const copies = () => page.evaluate(() => idb('readonly', st => st.getAllKeys()).then(ks => ks.filter(k => !k.startsWith('auto-'))));

  await importFile(page, newer);
  await expect(page.locator('#toast')).toHaveText('This backup is from a newer mTOR. Update mTOR, then try again.');
  await expect(sheet(page)).toBeHidden();
  expect(await stored(page)).toBe(before);
  expect(await copies()).toEqual([]);
});
