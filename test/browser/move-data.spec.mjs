// Bring in old data: made-up backups with the shape of the two Meso trackers' and of mTOR's, through the real screen.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, pasteLine, fill } from './phone.mjs';
import { card, openEx, dots, dayDots, shut, weight, inOrder } from './train-page.mjs';

const PROGRAM = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const [PROGRAM_A, PROGRAM_B] = ['made-up-program.json', 'made-up-program-2.json'].map(PROGRAM);

const at = day => new Date(`2029-03-${day}T18:00:00`).getTime();
const set = (w, r, done) => ({ w, r, done });
// Block A: its program carries the mark "teapot". Indented, with letters outside ASCII and a last line break,
// so a saved copy that was rewritten would show.
const MESO_A = JSON.stringify({
  rev: 3, meso: 'teapot', ci: 0, ts: at(20), note: 'café ✓ 🫖',
  logs: {
    '0|0|0': [set('20', '9', true), set('20', '8', false)],
    '0|0|1': [set('', '13', true)],
    '1|0|0': [set('25', '7', true)],
    '1|0|1': [set('', '13', false)],
    '1|1|0': [set('15', '9', false)],
    '7|0|0': [set('5', '5', true)],
  },
  sess: { '0|0': { s: at('02'), e: at('02') + 36e5 }, '1|0': { s: at(10), e: at(10) + 18e5 } },
  skip: {}, swap: { '1|0|0': 'alt:mop-twirl' }, ord: { '1|0': [1, 0] },
  rest: { 'teapot-row': 135 }, inc: {}, wu: { '0|0|0': [true] }, wun: { '0|0|0': 1 }, gw: { '0|0': [true] },
}, null, 1) + '\n';
// Block B: no mark.
const MESO_B = JSON.stringify({
  rev: 3, ci: 0, ts: at(21),
  logs: { '0|0|0': [set('40', '15', true), set('42.5', '15', true)], '0|1|0': [set('30', '21', true)] },
  sess: { '0|0': { s: at('05'), e: at('05') + 24e5 }, '0|1': { s: at('06'), e: at('06') + 24e5 } },
  skip: {}, swap: {}, ord: {}, rest: {}, inc: {}, wu: {}, wun: {}, gw: {},
});
const day = entries => ({ entries, complete: true });
const fuelText = page => page.evaluate(entryDay => {
  const data = seed();
  const egg = data.foods.find(f => f.name.startsWith('Egg'));
  data.log['2029-03-02'] = entryDay;
  data.log['2029-03-02'].entries = [mkEntry(egg, 100, 'Breakfast')];
  data.weights['2029-03-02'] = 81.2;
  return JSON.stringify(data);
}, day([]));

const asFile = (name, text) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
const threeFiles = async page => [asFile('block-a.json', MESO_A), asFile('block-b.json', MESO_B), asFile('food.json', await fuelText(page))];
const sheet = page => page.locator('#sheet');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const stored = page => page.evaluate(() => localStorage.getItem('fuel.v1'));
const kept = page => page.evaluate(() => fileList().then(all => all.map(f => f.name)));

async function openBring(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Bring in old data/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bring in old data');
}
async function choose(page, files) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Choose backups').click();
  await (await chooser).setFiles(files);
}
async function loadProgram(page, text) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Load program file').click();
  await (await chooser).setFiles(asFile('program.json', text));
}
// Every row of every table, as [name, in your files, on this phone, after]
const rows = page => sheet(page).locator('tbody tr').evaluateAll(list => list.map(tr => [...tr.children].map(c => c.textContent)));

async function phoneWithPrograms(context) {
  const page = await setUpPhone(context);
  await openBring(page);
  await page.evaluate(([a, b]) => { addProgram(readProgram(a)); addProgram(readProgram(b)); }, [PROGRAM_A, PROGRAM_B]);
  return page;
}
async function bringInAll(page, files) {
  await choose(page, files || await threeFiles(page));
  await button(sheet(page), 'Bring in my data').click();
  await expect(page.locator('#toast')).toContainText('Old data brought in');
}

test('with no program it says to load one first, and loading it lets the files in', async ({ context }) => {
  const page = await setUpPhone(context);
  await openBring(page);
  await choose(page, asFile('block-b.json', MESO_B));
  await expect(page.locator('#app')).toContainText('Load the program for this block first.');
  await expect(sheet(page)).toBeHidden();

  await loadProgram(page, PROGRAM_B);
  await expect(page.locator('#app')).not.toContainText('Load the program for this block first.');
  await choose(page, asFile('block-b.json', MESO_B));
  await expect(button(sheet(page), 'Bring in my data')).toBeEnabled();
});

test('three files match on every row, Cancel changes nothing, and the same files again change no count', async ({ context }) => {
  const page = await phoneWithPrograms(context);
  const before = await stored(page);
  const files = await threeFiles(page);
  await choose(page, files);
  await expect(sheet(page)).toContainText('After matches your files on every row.');
  await expect(sheet(page).locator('thead').first().locator('th')).toHaveText(['In your files', 'On this phone', 'After']);
  const first = await rows(page);
  expect(first.map(r => r[0])).toEqual([
    ...Array(2).fill(['Workouts', 'Exercise logs', 'Sets', 'No date', 'Not in this program']).flat(),
    'Food days', 'Food entries', 'Weigh-ins', 'Foods', 'Saved meals', 'Health days', 'Body days',
  ]);
  expect(first.map(r => r[3])).toEqual(first.map(r => r[1]));
  expect(first.slice(0, 5).map(r => r[1])).toEqual(['4', '6', '7', '2', '1']);
  await button(sheet(page), 'Cancel').click();
  expect(await stored(page)).toBe(before);
  expect(await kept(page)).toEqual([]);

  await bringInAll(page, files);
  const brought = await stored(page);
  await expect(page.locator('#keptfiles').getByRole('button', { name: 'Save original file' })).toHaveCount(3);

  await choose(page, files);
  await expect(button(sheet(page), 'Bring in my data')).toBeEnabled();
  const again = await rows(page);
  const inFiles = first.map(r => r[1]);
  for (const i of [1, 2, 3]) expect(again.map(r => r[i])).toEqual(inFiles);
  await button(sheet(page), 'Bring in my data').click();
  await expect(sheet(page)).toBeHidden();
  expect(await kept(page)).toEqual(['block-a.json', 'block-b.json', 'food.json']);
  const counts = text => page.evaluate(t => { const s = JSON.parse(t); return [Object.values(s.training.blocks).map(b => b.sets.length), Object.keys(s.log).length, s.foods.length]; }, text);
  expect(await counts(await stored(page))).toEqual(await counts(brought));
});

test('Save original file gives back the same text, letter for letter', async ({ context }) => {
  const page = await phoneWithPrograms(context);
  await bringInAll(page);
  await page.reload(); // kept on the phone, not only in memory
  await openBring(page);
  await page.locator('#keptfiles .row', { hasText: 'block-a.json' }).getByRole('button', { name: 'Save original file' }).click();
  await expect.poll(() => page.evaluate(() => window.testShared)).toEqual({ name: 'block-a.json', text: MESO_A });
});

test('swaps, order and rest times show on Train, and the same slot keeps each block’s exercise', async ({ context }) => {
  const page = await phoneWithPrograms(context);
  await bringInAll(page);
  const openDay = (b, c, d) => page.evaluate(([b, c, d]) => { ui.tab = 'train'; ui.tr = { b, c, d }; render(); }, [b, c, d]);

  const order = names => expect.poll(() => inOrder(page)).toEqual(names);

  await openDay('made-up-a', 1, 0);
  await order(['Teapot row', 'Mop twirl']); // the order set, not the program's
  await openEx(page, 'Mop twirl');
  await expect(card(page, 'Mop twirl')).toContainText('Swapped in for Wobble press, this workout only.');
  await expect(await weight(page, 'Mop twirl', 1)).toHaveValue('25');
  await expect((await dots(page, 'Teapot row')).getByRole('button', { name: /^Rest time/ })).toContainText('2:15');
  await shut(page);
  await expect((await dayDots(page)).getByRole('button', { name: /^Reset order/ })).toBeVisible();
  await shut(page);

  await openDay('made-up-a', 0, 0);
  await order(['Wobble press', 'Teapot row']);
  await expect(await weight(page, 'Wobble press', 1)).toHaveValue('20');
  await openDay('made-up-b', 0, 0);
  await order(['Stair hop']);
  await expect(await weight(page, 'Stair hop', 2)).toHaveValue('93.7'); // 42.5 kg, shown in lb
});

test('the screen and the check fit a phone, with full-size buttons and one filled choice', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, '2030-01-15');
  await pasteLine(page);
  await openBring(page);
  await page.evaluate(([a, b]) => { addProgram(readProgram(a)); addProgram(readProgram(b)); }, [PROGRAM_A, PROGRAM_B]);
  const fits = () => page.evaluate(() => [document.documentElement, document.querySelector('.shb')]
    .every(el => !el || el.scrollWidth <= el.clientWidth));
  const small = scope => scope.locator('button').evaluateAll(list => list.filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).length);
  await expect(page.locator('#app .btn.pri')).toHaveText(['Choose backups']);
  await choose(page, await threeFiles(page));
  await expect(sheet(page)).toContainText('Your mTOR backup replaces the food and weight on this phone.');
  await expect(sheet(page).locator('.btn.pri')).toHaveText(['Bring in my data']);
  expect(await fits()).toBe(true);
  expect(await small(sheet(page))).toBe(0);
  await button(sheet(page), 'Bring in my data').click();
  await expect(page.locator('#app')).toContainText('Not in this program');
  expect(await fits()).toBe(true);
  expect(await small(page.locator('#app'))).toBe(0);
});
