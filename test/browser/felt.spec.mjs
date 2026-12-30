// After lifting (docs/design/dec29-effort): the card, the row and "How it felt" on Train, at 390, 744 and 1280 wide,
// the card under "Workout done", the sheet and Undo, and the card on the workout's page, which only the iPhone has.
// All data here is made up. PICTURES=<folder> also saves a picture of each state.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, bodyPhone, audit, small, tab } from './phone.mjs';
import { fromDay, tick } from './train-page.mjs';
import { bodyDay, bodyWorkout } from './made-up-body.mjs';

const TODAY = '2030-01-15', TOMORROW = '2030-01-16';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');

// Kitchen day, on screen, with `sets` of its 5 sets ticked today from 5:10 PM, `apart` minutes from one another.
// watch: saved on the watch, and `felt` answered there. lastYes: another day was answered "yes" to caffeine.
async function kitchenDay(page, { sets = 5, apart = 12, watch = false, felt = {}, lastYes = false } = {}) {
  await page.evaluate(([text, sets, apart, watch, felt, lastYes, day]) => {
    addProgram(readProgram(text));
    const b = blocks()['made-up-a'], start = new Date(day + 'T17:10:00').getTime();
    let n = 0;
    for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need && n < sets; i++, n++)
      b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20.41166, reps: 9, done: true, date: day, at: start + n * apart * 6e4 });
    if (sets) b.times['0|0'] = { start, end: start + 68 * 6e4, offset: clockOffset(start), ...(watch ? { from: 'made-up-entry', health: true } : {}) };
    if (watch) b.saved = { '0|0': 'made-up-entry' };
    for (const [field, value] of Object.entries(felt)) feltPut(b, 0, 0, field, value, start + 5e6, watch ? 'made-up-felt' : undefined);
    if (lastYes) feltPut(b, 0, 1, 'caffeine', true, start - 1e8);
    save();
    document.querySelector('#toast').classList.remove('on');
    ui.tab = 'train'; ui.focus = null; ui.tr = { b: 'made-up-a', c: 0, d: 0 };
    render();
  }, [PROGRAM, sets, apart, watch, felt, lastYes, TODAY]);
  await page.evaluate(() => document.fonts.ready);
}
const felt = page => page.evaluate(() => (blocks()['made-up-a'].felt || {})['0|0'] || null);
const ask = page => page.locator('#app .card.felt', { hasText: 'After lifting' });
const past = page => page.locator('#app .card.felt', { hasText: 'How it felt' });
const row = page => page.locator('#app .felt-row button');
const number = (root, n) => root.getByRole('group', { name: 'How hard it was, 1 to 10' }).getByRole('button', { name: String(n), exact: true });
const half = (root, name) => root.getByRole('group', { name: 'Caffeine before this workout?' }).getByRole('button', { name, exact: true });
const sheet = page => page.locator('#sheet');
const toast = page => page.locator('#toast');
const nextMorning = async page => { await page.clock.setFixedTime(new Date(TOMORROW + 'T09:00:00')); await page.evaluate(() => { rollDay(); render(); }); };
const picture = async (page, name) => {
  if (!process.env.PICTURES) return;
  await page.screenshot({ path: `${process.env.PICTURES}/${page.viewportSize().width}-${name}.png`, fullPage: !await page.evaluate(() => document.body.classList.contains('sheet')) });
};
// the message is on screen, under all the sheet asks: a tap meant for a question cannot land on it
async function offTheQuestions(page, name) {
  await expect(toast(page), name).toHaveClass(/\bon\b/);
  expect(await page.evaluate(() => {
    const t = document.querySelector('#toast').getBoundingClientRect();
    const over = [...document.querySelectorAll('#sheet .fgrid button, #sheet .fcaf p, #sheet .fcaf .seg button')].filter(e => {
      const r = e.getBoundingClientRect();
      return r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
    }).map(e => e.textContent);
    return { over, under: t.top >= document.querySelector('#sheet .shb').getBoundingClientRect().bottom, inside: t.bottom <= innerHeight };
  }), name).toEqual({ over: [], under: true, inside: true });
}
// nothing small, cut, overlapping or sideways
async function fits(page, name) {
  const root = await page.evaluate(() => (document.body.classList.contains('sheet') ? '#sheet' : '#app'));
  expect(await audit(page, root, true), name).toEqual([]);
  if (root === '#app') expect(await small(page), name).toEqual([]);
  await picture(page, name);
}

for (const [width, height] of [[390, 844], [744, 1133], [1280, 800]]) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height } });
    // the iPhone app at its own width, the website at the wider ones
    async function open(context, options) {
      const page = width === 390 ? (await bodyPhone(context)).page : await setUpPhone(context);
      await page.clock.setFixedTime(new Date(TODAY + 'T18:20:00'));
      await kitchenDay(page, options);
      return page;
    }

    test('the card after the last set: each tap is kept, the chosen one takes it back, and Undo', async ({ context }) => {
      const page = await open(context, { lastYes: true });
      const card = ask(page);
      await expect(card.getByRole('heading', { name: 'How hard was it?' })).toBeVisible();
      await expect(card).toContainText('Last time: yes. A tap answers.');
      await expect(half(card, 'Yes')).toHaveClass('flast');
      await expect(half(card, 'Yes')).toHaveAttribute('aria-pressed', 'false');
      expect((await number(card, 1).boundingBox()).height).toBeGreaterThanOrEqual(48);
      // two rows of five
      const top = async n => Math.round((await number(card, n).boundingBox()).y);
      expect(await top(5)).toBe(await top(1));
      expect(await top(6)).toBeGreaterThan(await top(5));
      await fits(page, 'card-empty');

      await number(card, 7).click();
      await expect(card.getByRole('heading', { name: '7 of 10, hard.' })).toBeVisible();
      await expect(toast(page)).toContainText('Effort: 7 of 10, hard');
      expect(await felt(page)).not.toHaveProperty('caffeine');
      await half(card, 'Yes').click();
      await expect(half(card, 'Yes')).toHaveAttribute('aria-pressed', 'true');
      await expect(card).toContainText('Started 5:10 PM. mTOR saved the time.');
      expect(await felt(page)).toMatchObject({ effort: 7, caffeine: true });
      await fits(page, 'card-answered');

      await number(card, 7).click();
      await expect(card.getByRole('heading', { name: 'How hard was it?' })).toBeVisible();
      expect(await felt(page)).not.toHaveProperty('effort');
      await toast(page).getByRole('button', { name: 'Undo' }).click();
      await expect(card.getByRole('heading', { name: '7 of 10, hard.' })).toBeVisible();
    });

    test('with sets left, one row under the open exercise, and its sheet', async ({ context }) => {
      const page = await open(context, { sets: 2 });
      await expect(ask(page)).toHaveCount(0);
      await expect(row(page)).toContainText('How hard was it?');
      await expect(row(page)).toContainText('Answer when you stop, also with sets left');
      const [exercise, under] = [await page.locator('#app .ex').boundingBox(), await row(page).boundingBox()];
      expect(under.y).toBeGreaterThan(exercise.y + exercise.height - 1);
      await fits(page, 'row');

      await row(page).click();
      await expect(sheet(page).getByRole('heading', { name: 'After lifting' })).toBeVisible();
      await number(sheet(page), 8).click();
      await expect(sheet(page).getByRole('heading', { name: '8 of 10, hard.' })).toBeVisible();
      // Undo leaves the sheet open, with what is there again
      await toast(page).getByRole('button', { name: 'Undo' }).click();
      await expect(sheet(page).getByRole('heading', { name: 'How hard was it?' })).toBeVisible();
      await fits(page, 'sheet');
      await number(sheet(page), 3).click();
      await sheet(page).getByRole('button', { name: 'Close' }).click();
      await expect(row(page)).toContainText('Effort 3 of 10, easy');
      await expect(row(page)).toContainText('Caffeine: not answered');
    });

    test('in the sheet, the message lies under the questions, also while a rest runs', async ({ context }) => {
      const page = await open(context, { sets: 2 });
      for (const resting of [false, true]) {
        if (resting) {
          // the third set, ticked on Train: its rest starts, with "Set logged" and Undo still up when the sheet opens
          await page.getByRole('button', { name: /^Done, start rest, / }).click();
          await expect(page.locator('body')).toHaveClass(/\bresting\b/);
        }
        await row(page).click();
        if (resting) await offTheQuestions(page, 'the set’s message');
        await number(sheet(page), resting ? 8 : 6).click();
        await offTheQuestions(page, `effort, resting ${resting}`);
        await half(sheet(page), resting ? 'No' : 'Yes').click();
        await offTheQuestions(page, `caffeine, resting ${resting}`);
        await picture(page, resting ? 'message-resting' : 'message');
        await sheet(page).getByRole('button', { name: 'Close' }).click();
      }
    });

    test('a day later: nothing without an answer, "How it felt" with one', async ({ context }) => {
      const page = await open(context);
      await nextMorning(page);
      await expect(page.locator('#app .felt')).toHaveCount(0);
      await page.evaluate(() => { feltPut(blocks()['made-up-a'], 0, 0, 'effort', 7, Date.now()); save(); render(); });
      const card = past(page);
      await expect(card.getByRole('heading', { name: 'Effort 7 of 10, hard.' })).toBeVisible();
      await expect(card.locator('.rsum')).toHaveText(['Caffeine beforeNot answered', 'Started5:10 PM']);
      await fits(page, 'how-it-felt');
      await card.getByRole('button', { name: 'Change' }).click();
      await half(sheet(page), 'No').click();
      await sheet(page).getByRole('button', { name: 'Close' }).click();
      await expect(card.locator('.rsum').first()).toHaveText('Caffeine beforeNo');
    });

    test('saved on the watch with sets left: the card with the watch’s answers', async ({ context }) => {
      const page = await open(context, { sets: 3, watch: true, felt: { effort: 7, caffeine: true } });
      await expect(ask(page).getByRole('heading', { name: '7 of 10, hard.' })).toBeVisible();
      await expect(ask(page)).toContainText('Answered on your watch. Started 5:10 PM.');
      await expect(row(page)).toHaveCount(0);
      await fits(page, 'from-the-watch');
    });

    test('in focus mode, the card stands under "Workout done", and not before', async ({ context }) => {
      const page = await open(context, { sets: 4 });
      await fromDay(page, /^Focus/);
      await expect(page.locator('#app .felt')).toHaveCount(0);
      // the last set of the day, in its exercise
      await page.evaluate(() => { const b = blocks()['made-up-a']; ui.focus.s = trNextUp(b, 0, 0).s; render(); });
      await tick(page, 'Teapot row', 2).click();
      await expect(page.locator('.fdone')).toBeVisible();
      await expect(ask(page)).toBeVisible();
      const [done, card] = [await page.locator('.fdone').boundingBox(), await ask(page).boundingBox()];
      expect(card.y).toBeGreaterThan(done.y + done.height);
      await number(ask(page), 9).click();
      await expect(ask(page).getByRole('heading', { name: '9 of 10, all out.' })).toBeVisible();
      await picture(page, 'focus');
      expect(await audit(page, '#app', true)).toEqual([]);
      await page.locator('.focus').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(ask(page)).toBeVisible();
    });
  });
}

test('the workout’s page has the card under its Load, and offers "Add"', async ({ context }) => {
  const phone = await bodyPhone(context), { page } = phone;
  await page.clock.setFixedTime(new Date(TODAY + 'T18:20:00'));
  await kitchenDay(page);
  const day = bodyDay(TODAY);
  await tab(page, 'Today');
  await phone.answer(day);
  await page.locator('#myday .row', { hasText: 'Kitchen day' }).first().click();
  await expect.poll(() => phone.workouts.length).toBeGreaterThan(0);
  await phone.answerWorkout(bodyWorkout(day, 'Strength training'));
  const card = past(page);
  await expect(card.getByRole('heading', { name: 'Not answered yet.' })).toBeVisible();
  const [load, under] = [await page.locator('#app .rnow').boundingBox(), await card.boundingBox()];
  expect(under.y).toBeGreaterThan(load.y + load.height);
  expect(await page.locator('h1').count()).toBe(1);
  await fits(page, 'workout-page-empty');

  await card.getByRole('button', { name: 'Add' }).click();
  await number(sheet(page), 6).click();
  await half(sheet(page), 'Yes').click();
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(card.getByRole('heading', { name: 'Effort 6 of 10, moderate.' })).toBeVisible();
  await expect(card.locator('.rsum').first()).toHaveText('Caffeine beforeYes');
  await expect(card.getByRole('button', { name: 'Change' })).toBeVisible();
  await fits(page, 'workout-page');
});
