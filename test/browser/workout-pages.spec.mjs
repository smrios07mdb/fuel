// The page behind a walk or a workout in My day (docs/today-pages.md, build task 7) in WebKit, as the iPhone app runs
// it: a walk, a workout from another app and one done in mTOR, each missing state, and the way back to the same row.
// All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone } from './phone.mjs';
import { bodyDay, bodyWorkout } from './made-up-body.mjs';

const TODAY = '2030-01-15', DATE = 'Tue, Jan 15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const DAY = bodyDay(TODAY);
const [WALK, LIFT] = DAY.workouts;
// no heart rate at all, as the app answers it
const NO_HEART = { covered: 0, beats: undefined, mean: undefined, top: undefined, zones: undefined, hard: 0, heartLoad: undefined };

const title = page => page.getByRole('heading', { level: 1 });
const first = page => page.locator('.rnow');
const headings = page => page.locator('#app .bcard h2').allTextContents();
const back = page => page.getByRole('button', { name: 'Back to Today' });
const row = (page, name) => page.locator('#myday .row', { hasText: name });
const place = page => page.evaluate(() => Math.round(scrollY));
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
// Text under 16 that is not a unit, and buttons under 44.
const small = page => page.evaluate(() => {
  const found = [], walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.closest('.u,.chip,.sr,.tip')) continue;
    const svg = el.closest('svg');
    const size = parseFloat(getComputedStyle(el).fontSize) * (svg ? svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : 1);
    if (size < 15.9) found.push(`${size.toFixed(1)} ${node.textContent.trim()}`);
  }
  for (const b of document.querySelectorAll('#app button')) {
    const r = b.getBoundingClientRect();
    if (r.width && Math.min(r.width, r.height) < 44) found.push(`button ${r.width}x${r.height} ${b.textContent.trim()}`);
  }
  return found;
});
// nothing small and nothing sideways, then the picture
async function fits(page, name) {
  expect(await small(page)).toEqual([]);
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await sideways(page), `${width} wide`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, name);
}

// Today with the made-up program. `ticked` ticks its first day's sets today, so that the lifting is that day's workout.
async function openToday(context, { day = DAY, ticked = true, at } = {}) {
  const phone = await bodyPhone(context, { at });
  const { page } = phone;
  phone.lift = await page.evaluate(([text, ticked]) => {
    addProgram(readProgram(text));
    const b = S.training.blocks['made-up-a'], name = trDay(b, 0, 0).name;
    if (ticked) for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need; i++)
      b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: today() });
    document.querySelector('#toast').classList.remove('on');
    render();
    return name;
  }, [PROGRAM, ticked]);
  await phone.answer(day);
  await page.evaluate(() => document.fonts.ready);
  return phone;
}
// Taps a row of My day and, when `health` is its name in Health, answers its page as the app would.
async function open(phone, name, health = name, more, day = DAY) {
  await row(phone.page, name).click();
  if (!health) return;
  await expect.poll(() => phone.workouts.at(-1)).toBe(`${health} ${day.k}`);
  await phone.answerWorkout(bodyWorkout(day, health, more));
}

test('a walk: its Load, its heart rate, what made it, the last three and what to do', async ({ context }) => {
  const phone = await openToday(context), { page } = phone;
  await open(phone, 'Walk', 'Walking');
  await expect(title(page)).toHaveText('Walk');
  expect(await page.locator('h1').count()).toBe(1);
  await expect(page.locator('#app .daylbl, #app .pagetop')).toContainText([DATE]);
  await expect(first(page).locator('.pnum p')).toHaveText('3.4 Load');
  await expect(first(page)).toContainText('7:30 to 8:05 AM, 35 minutes');
  await expect(first(page)).toContainText('0.3 above your usual walk, 3.1.');
  expect(await headings(page)).toEqual(['Mostly Zone 3: mean 100 bpm, top 111.', 'Zone 3 made most of it.', 'About the same each time.', 'Nothing to change.']);
  // the line is drawn over the five bands, each with its number, so there is no key under it
  for (const n of [1, 2, 3, 4, 5]) expect((await page.locator(`.hrchart rect.z${n}`).boundingBox()).height).toBeGreaterThan(8);
  await expect(page.locator('.hrchart text.v')).toHaveText(['1', '2', '3', '4', '5']);
  await expect(page.locator('.zkey')).toHaveCount(0);
  // a row for each zone with minutes, and one line for the rest
  await expect(page.locator('.zoned .rsum b')).toHaveText(['6 min', '8 min', '21 min']);
  await expect(page.locator('.zoned .nomin')).toHaveText('No minutes in Zones 4 and 5');
  expect((await page.locator('.hrchart polyline').boundingBox()).width).toBeGreaterThan(250);
  expect((await page.locator('.wbar i.z3').boundingBox()).width).toBeGreaterThan((await page.locator('.wbar i.z1').boundingBox()).width);
  await expect(page.locator('#app .btn.pri')).toHaveCount(0);
  await fits(page, 'walk');
});

test('a workout from another app shows its kcal', async ({ context }) => {
  const day = bodyDay(TODAY, { workouts: [{ name: 'Running', load: 9.2, start: WALK.start, end: WALK.end }] });
  const phone = await openToday(context, { day, ticked: false }), { page } = phone;
  await page.evaluate(() => { S.workouts[today()] = [{ name: 'Running', min: 35, kcal: 310 }]; });
  await open(phone, 'Run', 'Running', {
    beats: Array.from({ length: 35 }, (_, i) => 118 + (i * 7) % 34), limits: [129, 142, 154, 167], usual: 9.9, last: [{ k: '2030-01-12', load: 10.4 }, { k: '2030-01-08', load: 9.1 }],
  }, day);
  await expect(first(page)).toContainText('35 minutes, 310 kcal');
  await expect(page.locator('#app')).toContainText('Zone 1 counts only from 84 bpm, as all 12 of its minutes did.');
  await expect(page.getByRole('button', { name: 'Open the sets in Train' })).toHaveCount(0);
  await fits(page, 'other-app');
});

test('a workout done in mTOR: lifting in its Load, no kcal, and the row to its sets', async ({ context }) => {
  const phone = await openToday(context), { page, lift } = phone;
  await page.evaluate(() => { S.workouts[today()] = [{ name: 'Strength training', min: 70, kcal: 420 }]; });
  await open(phone, lift, 'Strength training');
  await expect(title(page)).toHaveText(lift);
  await expect(first(page)).toContainText('5:10 to 6:20 PM, 18 sets, 70 minutes');
  await expect(page.locator('#app')).toContainText('Lifting added the rest');
  await expect(page.locator('#app')).not.toContainText('kcal');
  await fits(page, 'mtor');
  await page.getByRole('button', { name: 'Open the sets in Train' }).click();
  await expect(page.locator('nav button.on')).toHaveText('Train');
});

test('with no heart rate, the Load is from the effort score and there is no line', async ({ context }) => {
  const phone = await openToday(context), { page } = phone;
  await open(phone, 'Walk', 'Walking', { ...NO_HEART, effort: 4, estimated: false });
  await expect(page.locator('#app')).toContainText('No heart rate for this walk.');
  await expect(page.locator('#app')).toContainText('Its effort score did.');
  await expect(page.locator('.hrchart, .wbar')).toHaveCount(0);
  await fits(page, 'effort-score');
});

test('with no heart rate and no effort score there are two dashes, and where to set a score', async ({ context }) => {
  const day = bodyDay(TODAY, { workouts: [{ name: 'Walking', start: WALK.start, end: WALK.end }, LIFT] });
  const phone = await openToday(context, { day }), { page } = phone;
  await open(phone, 'Walk', 'Walking', { ...NO_HEART, load: undefined }, day);
  await expect(first(page).locator('.pnum p')).toHaveText('–– Load');
  await expect(first(page)).toContainText('No Load for this walk. That is not zero.');
  expect(await headings(page)).toEqual(['No heart rate and no effort score.', 'Give it an effort score.']);
  await fits(page, 'no-score');
});

test('a workout done in mTOR and not read yet: its sets, "Not read yet" and the row to Train', async ({ context }) => {
  const day = bodyDay(TODAY, { workouts: [WALK] });
  const phone = await openToday(context, { day }), { page, lift } = phone;
  await open(phone, lift, null);
  await expect(first(page)).toContainText('Not read yet.');
  await expect(page.getByRole('button', { name: 'Open the sets in Train' })).toHaveCount(1);
  await fits(page, 'not-read');
});

test('a reading workout, one being updated and one that could not be worked out', async ({ context }) => {
  const phone = await openToday(context), { page } = phone;
  await open(phone, 'Walk', null);
  await expect(page.locator('#app')).toContainText('Reading this workout…');
  await phone.answerWorkout({ ok: true, k: TODAY, start: WALK.start, name: 'Walking', updating: true });
  await expect(page.locator('#app')).toContainText('Updating your readings after the update.');
  await phone.answerWorkout({ ok: false, k: TODAY, start: WALK.start, name: 'Walking' });
  const asked = phone.workouts.length;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => phone.workouts.length).toBe(asked + 1);
});

test('the way back returns to the row the page was opened from', async ({ context }) => {
  const phone = await openToday(context), { page, lift } = phone;
  for (const [name, health] of [['Walk', 'Walking'], [lift, 'Strength training']]) {
    await row(page, name).evaluate(el => el.scrollIntoView({ block: 'center' }));
    const at = await place(page), box = await row(page, name).boundingBox();
    expect(at).toBeGreaterThan(0);
    await open(phone, name, health);
    expect(await place(page)).toBe(0);
    await back(page).click();
    await expect(row(page, name)).toBeVisible();
    expect(await place(page)).toBe(at);
    expect((await row(page, name).boundingBox()).y).toBeCloseTo(box.y, 0);
  }
});

test('a zone too narrow for its number keeps the whole key, in the tones of the chart', async ({ context }) => {
  const phone = await openToday(context), { page } = phone;
  // a 3 bpm zone under a top of 190
  await open(phone, 'Walk', 'Walking', { beats: [...Array(34).fill(100), 190], limits: [129, 132, 154, 167] });
  await expect(page.locator('.hrchart text.v')).toHaveText(['1', '3', '4', '5']);
  await expect(page.locator('.zkey i')).toHaveText(['1', '2', '3', '4', '5']);
  for (const n of [1, 2, 3, 4, 5]) {
    const band = await page.locator(`.hrchart rect.z${n}`).evaluate(el => getComputedStyle(el).fill);
    expect(await page.locator(`.zkey .z${n}`).evaluate(el => getComputedStyle(el).backgroundColor), `zone ${n}`).toBe(band);
  }
  await fits(page, 'narrow-zone');
});

test('the five tones differ in every Load color, and the chart, the bar and the rows share them', async ({ context }) => {
  const phone = await openToday(context), { page } = phone;
  // a made-up run through all five of Apple's zones, with ten minutes the watch missed
  const beats = [80, 96, 118, 127, 131, 136, 139, 143, 147, 150, null, null, null, null, null, 146, 150, 153, 156, 158, 161, 164, 166, 168, 171, 173, 170, 165, 158, 151, 144, 137, 130, 121, 108];
  await open(phone, 'Walk', 'Walking', { beats, limits: [129, 142, 154, 167] });
  const colour = selector => page.locator(selector).first().evaluate(el => getComputedStyle(el).fill === 'none' || el.tagName !== 'rect' ? getComputedStyle(el).backgroundColor : getComputedStyle(el).fill);
  for (const pick of ['jade', 'spring', 'sunny', 'turquoise', 'grape']) {
    await page.evaluate(pick => { S.settings.loadColour = pick; render(); }, pick);
    const tones = [];
    for (const n of [1, 2, 3, 4, 5]) {
      const tone = await colour(`.hrchart rect.z${n}`);
      for (const at of ['.wbar i', '.sw']) expect(await colour(`${at}.z${n}`), `${pick} ${at} ${n}`).toBe(tone);
      tones.push(tone);
    }
    expect(new Set(tones).size, `${pick}: ${tones}`).toBe(5);
    await shot(page, `zones-${pick}`);
  }
  await fits(page, 'zones');
});
