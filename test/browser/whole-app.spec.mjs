// The whole move, start to end, through the real screens: two programs, two Meso backups and an mTOR backup come in,
// something new is logged, one backup file is made and opened on an empty phone. Then the app with no network.
// All data here is made up.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, pasteLine, plus } from './phone.mjs';
import { dayDots, weight, reps, tickSet } from './train-page.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const PROGRAM_A = read('made-up-program.json'), PROGRAM_B = read('made-up-program-2.json');

/* ---------- the made-up old files ---------- */

const at = day => new Date(`${day}T18:00:00`).getTime();
const workout = day => ({ s: at(day), e: at(day) + 36e5 });
const set = (w, r, done) => ({ w, r, done }); // the old trackers keep loads and reps as typed text
const untouched = { skip: {}, swap: {}, ord: {}, rest: {}, inc: {}, wu: {}, wun: {}, gw: {} };

// Block A is in lb and its program carries the mark "teapot".
const MESO_A = {
  ...untouched, meso: 'teapot', ci: 1, ts: at('2029-03-20'),
  logs: {
    '0|0|0': [set('22.5', '11', true), set('25', '9', true), set('25', '8', false)],
    '0|0|1': [set('', '13', true), set('', '', false)],
    '0|1|0': [set('40', '9', true), set('40', '7', true)],
    '1|0|0': [set('15', '12', true)],
    '1|0|1': [set('12,5', '13', false)],
    '1|1|0': [set('45', '9', false)], // a workout that was never started: no date
    '7|0|0': [set('5', '5', true)], // the program has no cycle 8
  },
  sess: { '0|0': workout('2029-03-02'), '0|1': workout('2029-03-04'), '1|0': workout('2029-03-09') },
  swap: { '1|0|0': 'alt:mop-twirl' }, ord: { '1|0': [1, 0] }, rest: { 'teapot-row': 135 },
};
// Block B is in kg and has no mark.
const MESO_B = {
  ...untouched, ci: 0, ts: at('2029-03-21'),
  logs: {
    '0|0|0': [set('40', '15', true), set('42.5', '14', true)],
    '0|1|0': [set('30', '21', true), set('30', '19', false)],
    '1|2|0': [set('17.5', '25', true)],
  },
  sess: { '0|0': workout('2029-03-05'), '0|1': workout('2029-03-06'), '1|2': workout('2029-03-13') },
};

const food = (id, name, kcal, p, c, f, more) => ({ id, name, kcal, p, c, f, serving: null, src: 'manual', ...more });
const eaten = (id, slot, foodId, name, g, kcal, p, c, f, more) => ({ id, slot, foodId, name, g, kcal, p, c, f, group: '', ...more });
const FUEL = {
  v: 1,
  foods: [
    food('porridge1', 'Made-up porridge', 120, 4, 20, 2),
    food('dumpling2', 'Made-up dumpling', 210, 9, 28, 7, { serving: { label: 'piece', g: 40 } }),
    food('broth3', 'Made-up broth', 35, 3, 2, 1.5, { src: 'est' }),
  ],
  meals: [{ id: 'meal1', name: 'Made-up supper', items: [{ foodId: 'dumpling2', g: 160 }, { foodId: 'broth3', g: 250 }] }],
  days: [],
  log: {
    '2029-03-02': {
      entries: [
        eaten('e1', 'Breakfast', 'porridge1', 'Made-up porridge', 250, 300, 10, 50, 5),
        eaten('e2', 'Dinner', 'dumpling2', 'Made-up dumpling', 160, 336, 14.4, 44.8, 11.2, { group: 'Made-up supper', amt: '4 pieces' }),
      ],
      complete: true,
    },
    '2029-03-03': { entries: [eaten('e3', 'Lunch', 'broth3', 'Made-up broth', 400, 140, 12, 8, 6)], complete: false, skip: ['Dinner'] },
    '2029-03-09': { entries: [eaten('e4', 'Snacks', 'porridge1', 'Made-up porridge', 80, 96, 3.2, 16, 1.6)], complete: true, train: true },
  },
  weights: { '2029-03-02': 81.2, '2029-03-03': 80.95, '2029-03-09': 80.4 },
  health: { '2029-03-02': { active: 640, resting: 1810 }, '2029-03-03': { active: 505 } },
  body: { '2029-03-02': { fat: 18.4 }, '2029-03-09': { fat: 18.1, lean: 65.8 } },
  meta: { lastBackup: 0, snooze: '' },
  targets: { kcal: 2345, p: 171, c: 260, f: 69, mode: 'g', pp: 30, pc: 45, pf: 25, goal: 'custom', goalKg: 77.5, trainOn: true, trainKcal: 2600 },
  profile: { sex: 'm', age: 35, heightCm: 178, activity: 1.55 },
  settings: { unit: 'lb', usdaKey: '', branded: false },
};

/* ---------- what has to arrive, written out by hand ---------- */

const lb = n => Math.round(n * 453.59237) / 1000; // mTOR stores kg to the gram
// block, cycle, day, slot, set (all counted from 0), exercise, weight in kg, reps, tick, date
const SETS = [
  ['made-up-a', 0, 0, 0, 0, 'wobble-press', lb(22.5), 11, true, '2029-03-02'],
  ['made-up-a', 0, 0, 0, 1, 'wobble-press', lb(25), 9, true, '2029-03-02'],
  ['made-up-a', 0, 0, 0, 2, 'wobble-press', lb(25), 8, false, '2029-03-02'],
  ['made-up-a', 0, 0, 1, 0, 'teapot-row', null, 13, true, '2029-03-02'],
  ['made-up-a', 0, 0, 1, 1, 'teapot-row', null, null, false, '2029-03-02'],
  ['made-up-a', 0, 1, 0, 0, 'sofa-lift', lb(40), 9, true, '2029-03-04'],
  ['made-up-a', 0, 1, 0, 1, 'sofa-lift', lb(40), 7, true, '2029-03-04'],
  ['made-up-a', 1, 0, 0, 0, 'alt:mop-twirl', lb(15), 12, true, '2029-03-09'],
  ['made-up-a', 1, 0, 1, 0, 'teapot-row', lb(12.5), 13, false, '2029-03-09'],
  ['made-up-a', 1, 1, 0, 0, 'sofa-lift', lb(45), 9, false, null],
  ['made-up-a', 7, 0, 0, 0, '', lb(5), 5, true, null],
  ['made-up-b', 0, 0, 0, 0, 'stair-hop', 40, 15, true, '2029-03-05'],
  ['made-up-b', 0, 0, 0, 1, 'stair-hop', 42.5, 14, true, '2029-03-05'],
  ['made-up-b', 0, 1, 0, 0, 'bucket-carry', 30, 21, true, '2029-03-06'],
  ['made-up-b', 0, 1, 0, 1, 'bucket-carry', 30, 19, false, '2029-03-06'],
  ['made-up-b', 1, 2, 0, 0, 'stair-hop', 17.5, 25, true, '2029-03-13'],
];
// The set logged in mTOR after the move: cycle 3, the hallway day, on the test's own today.
const NEW_SET = ['made-up-a', 2, 1, 0, 0, 'sofa-lift', lb(35), 12, true, '2030-01-15'];
const TODAY = '2030-01-15';

// What each block keeps beside its sets. A workout is named by cycle and day. The trackers timed theirs for an hour.
const times = days => Object.fromEntries(Object.entries(days).map(([key, day]) => [key, { start: at(day), end: at(day) + 36e5 }]));
const KEPT = {
  'made-up-a': {
    times: times({ '0|0': '2029-03-02', '0|1': '2029-03-04', '1|0': '2029-03-09' }),
    order: { '1|0': [1, 0] }, swaps: { '1|0|0': 'alt:mop-twirl' }, rest: { 'teapot-row': 135 },
  },
  'made-up-b': { times: times({ '0|0': '2029-03-05', '0|1': '2029-03-06', '1|2': '2029-03-13' }), order: {}, swaps: {}, rest: {} },
};
// The workout the new set starts, at the noon the test's clock stands at.
const TICKED = new Date(`${TODAY}T12:00:00`);
// a workout started on the phone also keeps how far its clock was ahead of UTC (docs/training-data.md)
const NEW_TIME = { '2|1': { start: TICKED.getTime(), end: TICKED.getTime(), offset: 0 - TICKED.getTimezoneOffset() } };

const sorted = rows => [...rows].sort((a, b) => JSON.stringify(a.slice(0, 5)).localeCompare(JSON.stringify(b.slice(0, 5))));
// Every set the phone holds, in the shape of SETS. Sets the program has no place for are sets too.
const setsIn = data => sorted(Object.entries(data.training.blocks).flatMap(([id, block]) =>
  [...block.sets, ...(block.unfit || [])].map(x => [id, x.cycle, x.day, x.slot, x.set, x.exercise, x.weight, x.reps, x.done, x.date])));

// Every day, food, weight, set and program on the phone, value by value. after: what was logged since the move.
function expectEverything(data, after) {
  const { [TODAY]: today, ...days } = data.log;
  expect(days).toEqual(FUEL.log);
  const { [TODAY]: weighed, ...weights } = data.weights;
  expect(weights).toEqual(FUEL.weights);
  for (const part of ['health', 'body', 'meals', 'days', 'targets']) expect(data[part], part).toEqual(FUEL[part]);
  expect(data.foods.slice(0, FUEL.foods.length)).toEqual(FUEL.foods);
  expect(setsIn(data)).toEqual(sorted(after ? [...SETS, NEW_SET] : SETS));
  for (const [id, text] of [['made-up-a', PROGRAM_A], ['made-up-b', PROGRAM_B]]) {
    const block = data.training.blocks[id], kept = KEPT[id];
    expect(block.program.plans).toEqual(JSON.parse(text).plans);
    expect(block.times, id).toEqual(after && id === NEW_SET[0] ? { ...kept.times, ...NEW_TIME } : kept.times);
    for (const part of ['order', 'swaps', 'rest']) expect(block[part], `${id} ${part}`).toEqual(kept[part]);
  }

  if (!after) {
    expect([today, weighed, data.foods.length]).toEqual([undefined, undefined, FUEL.foods.length]);
    return;
  }
  expect(today.entries).toHaveLength(1);
  expect(today.entries[0]).toMatchObject({ slot: 'Lunch', name: 'Test stew', g: 300, kcal: 400, p: 30, c: 40, f: 12, amt: '1 bowl' });
  expect(weighed).toBe(lb(178.4));
  expect(data.foods.slice(FUEL.foods.length).map(f => f.name)).toEqual(['Test stew']);
}

/* ---------- the screens ---------- */

const asFile = (name, data) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
const sheet = page => page.locator('#sheet');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const toast = page => page.locator('#toast');
const title = page => page.getByRole('heading', { level: 1 });
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const hideToast = page => page.evaluate(() => document.querySelector('#toast').classList.remove('on'));

async function settings(page, row) {
  await hideToast(page);
  await tab(page, 'Settings');
  await page.getByRole('button', { name: row }).click();
}
async function pick(page, opener, files) {
  const chooser = page.waitForEvent('filechooser');
  await opener.click();
  await (await chooser).setFiles(files);
}

test('the whole move: every day and set comes in, is added to, and reaches an empty phone from one file', async ({ context, browser }) => {
  const page = await setUpPhone(context);

  await settings(page, /^Training program/);
  for (const [text, name] of [[PROGRAM_A, 'Made-up block A'], [PROGRAM_B, 'Made-up block B']]) {
    await pick(page, button(page.locator('#app'), 'Load program file'), asFile('program.json', text));
    await expect(toast(page)).toContainText('Block added: ' + name);
    await hideToast(page);
  }

  await button(page, 'Back to Settings').click();
  await settings(page, /^Bring in old data/);
  await pick(page, button(page, 'Choose backups'), [asFile('block-a.json', MESO_A), asFile('block-b.json', MESO_B), asFile('food.json', FUEL)]);
  await expect(sheet(page)).toContainText('After matches your files on every row.');
  await expect(sheet(page).locator('thead').first().locator('th')).toHaveText(['In your files', 'On this phone', 'After']);
  // every row as [name, in your files, after], against numbers counted by hand from the made-up files
  const rows = await sheet(page).locator('tbody tr').evaluateAll(list =>
    list.map(tr => [0, 1, 3].map(i => tr.children[i].textContent)));
  const same = (name, n) => [name, String(n), String(n)];
  const block = numbers => ['Workouts', 'Exercise logs', 'Sets', 'No date', 'Not in this program'].map((name, i) => same(name, numbers[i]));
  expect(rows).toEqual([
    ...block([5, 7, 11, 2, 1]), ...block([3, 3, 5, 0, 0]),
    same('Food days', 3), same('Food entries', 4), same('Weigh-ins', 3), same('Foods', 3), same('Saved meals', 1),
    same('Health days', 2), same('Body days', 2),
  ]);
  await button(sheet(page), 'Bring in my data').click();
  await expect(toast(page)).toContainText('Old data brought in');
  await page.reload(); // saved on the phone, not only on screen
  expectEverything(await stored(page), false);

  // a meal, a weight and a set
  await pasteLine(page);
  await hideToast(page);
  await plus(page).click();
  await page.locator('#arows').getByRole('button', { name: /^Weight/ }).click();
  await page.locator('#wv').fill('178.4');
  await button(sheet(page), 'Save').click();
  await expect(toast(page)).toContainText('Weight saved');
  await hideToast(page);
  await tab(page, 'Train');
  const day = await dayDots(page);
  const next = button(day, 'Next cycle');
  while (await next.isEnabled()) await next.click();
  await day.getByRole('button', { name: /^Hallway day/ }).click();
  await expect(title(page)).toHaveText('Hallway day');
  await (await weight(page, 'Sofa lift', 1)).fill('35');
  await (await reps(page, 'Sofa lift', 1)).fill('12');
  await tickSet(page, 'Sofa lift', 1);
  await expect(toast(page)).toContainText('Set logged');
  const mine = await stored(page);
  expectEverything(mine, true);

  // one backup file
  await settings(page, /^Backup/);
  await button(page.locator('#app'), 'Back up now').click();
  await expect(toast(page)).toContainText('Backup saved');
  const file = await page.evaluate(() => window.testShared);
  expect(file.name).toBe(`mtor-backup-${TODAY}.json`);

  // opened on an empty phone
  const emptyContext = await browser.newContext();
  const empty = await setUpPhone(emptyContext);
  await settings(empty, /^Backup/);
  await pick(empty, button(empty.locator('#app'), 'Import backup'), asFile(file.name, file.text));
  await button(sheet(empty), 'Replace my data').click();
  await expect(toast(empty)).toContainText('Backup restored');
  await empty.reload();
  const got = await stored(empty);
  expectEverything(got, true);
  // and the two phones agree on the rest too: workout times, swaps, order, rest times and the current block
  expect(got.training).toEqual(mine.training);
  for (const part of ['log', 'weights', 'foods']) expect(got[part], part).toEqual(mine[part]);
  await emptyContext.close();
});

/* ---------- with no network ---------- */

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };

// The app keeps itself for offline use only over https, so it is served that way, with a certificate made for this run.
async function serve() {
  const dir = mkdtempSync(join(tmpdir(), 'fuel-test-'));
  const [key, cert] = ['key.pem', 'cert.pem'].map(name => join(dir, name));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const server = https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
    const path = new URL(req.url, 'https://localhost').pathname;
    const file = join(ROOT, path === '/' ? 'index.html' : path);
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
  });
  rmSync(dir, { recursive: true });
  await new Promise(done => server.listen(0, 'localhost', done));
  return {
    url: `https://localhost:${server.address().port}/`,
    stop: () => new Promise(done => { server.close(done); server.closeAllConnections(); }),
  };
}

test('after the first visit, Foods and Train open with no network', async ({ browser }) => {
  const server = await serve();
  const context = await browser.newContext({ serviceWorkers: 'allow', ignoreHTTPSErrors: true });
  const errors = [];
  const watch = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    return page;
  };
  try {
    const first = watch(await context.newPage());
    await first.goto(server.url);
    // the app asks to be kept on its own; wait until that is done
    await expect.poll(() => first.evaluate(() => navigator.serviceWorker.controller?.state || 'not kept'),
      { message: 'the app keeps itself for offline use' }).toBe('activated');
    await first.evaluate(program => { addProgram(readProgram(program)); }, PROGRAM_A);
    await first.close();
    await server.stop();

    const page = watch(await context.newPage()); // the app, opened again
    await page.goto(server.url);
    await expect(title(page)).toHaveText('Foods');
    await expect(page.locator('#ffigs')).toContainText('kcal left');
    await tab(page, 'Train');
    await expect(title(page)).toHaveText('Kitchen day');
    await expect(page.getByRole('heading', { name: 'Wobble press' })).toBeVisible();
    // the fonts were kept too: every face the styles ask for is made to load, and has to
    const faces = await page.evaluate(async () => {
      const all = [...document.fonts];
      await Promise.all(all.map(f => f.load().catch(() => {})));
      return all.map(f => `${f.family.replaceAll('"', '')} ${f.weight} ${f.status}`).sort();
    });
    expect(faces).toEqual(['Bricolage Grotesque 800 loaded',
      'DM Sans 400 loaded', 'DM Sans 500 loaded', 'DM Sans 700 loaded']);
    expect(errors, 'errors in the page').toEqual([]);
    // and there really is no network: a file that was never kept cannot be had
    expect(await page.evaluate(() => fetch('never-kept.txt').then(() => 'answered', () => 'no network'))).toBe('no network');
  } finally {
    await context.close();
    await server.stop();
  }
});
