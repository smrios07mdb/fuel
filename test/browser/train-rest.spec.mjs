// The rest timer, rest times per exercise and supersets. The program here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';

// The shared made-up program, with a superset of two in the middle of its first day.
// Rest times: Wobble press 105 (the exercise), Kettle curl 50 (the slot), Broom kickback and Teapot row none.
function program() {
  const p = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
  Object.assign(p.exercises, { 'kettle-curl': { name: 'Kettle curl' }, 'broom-kickback': { name: 'Broom kickback' } });
  const [press, row] = p.plans.usual[0].slots;
  delete row.superset;
  const paired = (exercise, more) => ({ exercise, sets: 2, reps: '13', rule: 'steady', superset: 'duo', ...more });
  p.plans.usual[0].slots = [press, paired('kettle-curl', { rest: 50 }), paired('broom-kickback'), row];
  return JSON.stringify(p);
}

const NOON = new Date('2030-01-15T12:00:00').getTime();

async function onTrain(context) {
  // the phone's sound and screen lock cannot be read from a test, so stand-ins count what the app does with them
  await context.addInitScript(() => {
    window.sounds = 0;
    window.AudioContext = class {
      constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
      resume() {}
      createOscillator() { return { frequency: {}, connect() {}, start() { window.sounds++; }, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    };
    window.screenOn = false;
    Object.defineProperty(navigator, 'wakeLock', {
      value: { request: async () => { window.screenOn = true; return { addEventListener() {}, release: async () => { window.screenOn = false; } }; } },
    });
  });
  const page = await setUpPhone(context, { at: NOON });
  await page.clock.pauseAt(NOON + 1000); // time moves only when a test moves it
  await page.evaluate(file => {
    addProgram(readProgram(file));
    document.querySelector('#toast').classList.remove('on');
  }, program());
  await tab(page, 'Train');
  return page;
}
async function reload(page) {
  await page.reload();
  await tab(page, 'Train');
}
const card = (page, name) => page.locator('.ex', { has: page.getByRole('heading', { name }) });
const tick = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true });
const bar = page => page.getByRole('region', { name: 'Rest timer' });
const time = page => page.locator('#rtime');
const label = page => page.locator('#rlabel');
const next = page => page.locator('#rnext');
const press = (page, name) => bar(page).getByRole('button', { name, exact: true }).click();
const toast = page => page.locator('#toast');
const undo = page => toast(page).getByRole('button', { name: 'Undo' }).click();
const restTime = (page, name) => card(page, name).locator('.resttime b');
const longer = (page, name) => page.getByRole('button', { name: `Longer rest time, ${name}`, exact: true });
const shorter = (page, name) => page.getByRole('button', { name: `Shorter rest time, ${name}`, exact: true });
const programTime = (page, name) => card(page, name).getByRole('button', { name: 'Use program time' });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')).training.blocks['made-up-a']);
const box = async locator => locator.boundingBox();
// how far the top of a card is from the top of the screen, once the page has moved to it
const topOf = (page, name) => expect.poll(async () => Math.abs((await box(card(page, name))).y), { message: name + ' at the top' });

test('a ticked set starts that exercise’s rest, and the bar stays on every tab above the tabs', async ({ context }) => {
  const page = await onTrain(context);
  await expect(bar(page)).toBeHidden();
  await tick(page, 'Wobble press', 1).click();
  await expect(time(page)).toHaveText('1:45'); // the exercise's time, over the slot's 75 seconds
  await expect(label(page)).toHaveText('Rest');
  await expect(next(page)).toHaveText('Next: Wobble press, set 2');
  await expect.poll(() => page.evaluate(() => window.screenOn)).toBe(true);

  // Undo stays clear of the bar
  await expect.poll(async () => {
    const t = await box(toast(page)), r = await box(bar(page));
    return t.y + t.height <= r.y;
  }).toBe(true);

  for (const name of ['Today', 'Foods', 'Progress', 'Settings', 'Train']) {
    await tab(page, name);
    await expect(time(page)).toHaveText('1:45');
    const r = await box(bar(page)), nav = await box(page.locator('nav')), fab = await box(page.locator('nav .fab'));
    expect(r.y + r.height, name + ': above the tabs and the add button').toBeLessThanOrEqual(Math.min(nav.y, fab.y));
    for (const b of await bar(page).getByRole('button').all()) expect((await box(b)).height).toBeGreaterThanOrEqual(43.5);
  }

  // the save bar is at the top and stays clear too
  await page.evaluate(() => { save.ok = false; showBar(); });
  const top = await box(page.locator('#bar')), r = await box(bar(page));
  expect(top.y + top.height).toBeLessThanOrEqual(r.y);

  // the last thing on the page scrolls clear of the bar
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await box(page.locator('.ex').last());
  expect(last.y + last.height).toBeLessThanOrEqual((await box(bar(page))).y);
});

test('a changed rest time is used next time, also after a reload, and Use program time removes it', async ({ context }) => {
  const page = await onTrain(context);
  await expect(restTime(page, 'Wobble press')).toHaveText('1:45');
  await expect(restTime(page, 'Kettle curl')).toHaveText('0:50');
  await expect(restTime(page, 'Teapot row')).toHaveText('1:30'); // the program gives none
  await expect(programTime(page, 'Teapot row')).toHaveCount(0);

  await longer(page, 'Teapot row').click();
  await longer(page, 'Teapot row').click();
  await expect(restTime(page, 'Teapot row')).toHaveText('2:00');
  await tick(page, 'Teapot row', 1).click();
  await expect(time(page)).toHaveText('2:00');
  await reload(page);
  await expect(restTime(page, 'Teapot row')).toHaveText('2:00');
  expect((await saved(page)).rest).toEqual({ 'teapot-row': 120 });
  await tick(page, 'Teapot row', 2).click();
  await expect(time(page)).toHaveText('2:00');

  await programTime(page, 'Teapot row').click();
  await expect(restTime(page, 'Teapot row')).toHaveText('1:30');
  expect((await saved(page)).rest).toEqual({});
  await undo(page);
  await expect(restTime(page, 'Teapot row')).toHaveText('2:00');

  // stepping back to the program's time keeps nothing
  await longer(page, 'Wobble press').click();
  await shorter(page, 'Wobble press').click();
  expect((await saved(page)).rest).toEqual({ 'teapot-row': 120 });
});

test('a rest time of his own stays between 15 seconds and 10 minutes', async ({ context }) => {
  const page = await onTrain(context);
  for (let i = 0; i < 3; i++) await shorter(page, 'Kettle curl').click();
  await expect(restTime(page, 'Kettle curl')).toHaveText('0:15'); // 50, 35, 20, then the lowest
  await expect(shorter(page, 'Kettle curl')).toBeDisabled();
  for (let i = 0; i < 39; i++) await longer(page, 'Kettle curl').click();
  await expect(restTime(page, 'Kettle curl')).toHaveText('10:00');
  await expect(longer(page, 'Kettle curl')).toBeDisabled();
  expect((await saved(page)).rest).toEqual({ 'kettle-curl': 600 });
});

test('the time left comes from the clock, and the end makes one sound and counts up', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press', 1).click();
  await expect(time(page)).toHaveText('1:45');
  await page.clock.fastForward(60000);
  await reload(page);
  await expect(time(page)).toHaveText('0:45'); // 60 seconds less

  await tick(page, 'Wobble press', 2).click(); // a tap, so the sound may play
  await page.clock.runFor(104000);
  await expect(time(page)).toHaveText('0:01');
  expect(await page.evaluate(() => window.sounds)).toBe(0);
  await page.clock.runFor(3000);
  await expect(label(page)).toHaveText('Rest over');
  await expect(time(page)).toHaveText('0:02 ago');
  await expect(bar(page).getByRole('button', { name: '−15 s' })).toBeDisabled();
  expect(await page.evaluate(() => window.sounds)).toBe(2); // one sound of two notes
  expect(await page.evaluate(() => window.screenOn)).toBe(false);
  await page.clock.fastForward(5 * 60000);
  await expect(time(page)).toHaveText('5:02 ago');
  expect(await page.evaluate(() => window.sounds)).toBe(2);

  // +15 s rests again, and Skip rest ends it
  await press(page, '+15 s');
  await expect(label(page)).toHaveText('Rest');
  await expect(time(page)).toHaveText('0:15');
  await press(page, 'Skip rest');
  await expect(bar(page)).toBeHidden();
  await reload(page);
  await expect(bar(page)).toBeHidden();
});

test('a rest that ended hours ago is gone', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press', 1).click();
  await page.clock.fastForward(5 * 3600000);
  await reload(page);
  await expect(bar(page)).toBeHidden();
});

test('−15 s and +15 s change the running rest only', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press', 1).click();
  await press(page, '−15 s');
  await expect(time(page)).toHaveText('1:30');
  await press(page, '+15 s');
  await press(page, '+15 s');
  await expect(time(page)).toHaveText('2:00');
  await expect(restTime(page, 'Wobble press')).toHaveText('1:45');
  expect((await saved(page)).rest).toEqual({});
});

test('a superset is one block, and each tick points to the partner and moves to it', async ({ context }) => {
  const page = await onTrain(context);
  const block = page.locator('.ssblock');
  await expect(block).toHaveCount(1);
  await expect(block.locator('.sshead')).toHaveText('Superset');
  await expect(block.locator('.ex h2 span:not(.chev)')).toHaveText(['Kettle curl', 'Broom kickback']);

  await tick(page, 'Kettle curl', 1).click();
  await expect(time(page)).toHaveText('0:50');
  await expect(next(page)).toHaveText('Next: Broom kickback, set 1');
  await topOf(page, 'Broom kickback').toBeLessThan(20);
  await tick(page, 'Broom kickback', 1).click();
  await expect(time(page)).toHaveText('1:30');
  await expect(next(page)).toHaveText('Next: Kettle curl, set 2');
  await topOf(page, 'Kettle curl').toBeLessThan(20);
  await tick(page, 'Kettle curl', 2).click();
  await expect(next(page)).toHaveText('Next: Broom kickback, set 2');
  // both done: the next unfinished exercise
  await tick(page, 'Broom kickback', 2).click();
  await expect(next(page)).toHaveText('Next: Teapot row, set 1');
  await expect(card(page, 'Teapot row').getByRole('heading')).toBeInViewport();
});

test('Go to next opens Train at the next set from another tab', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Kettle curl', 1).click();
  await tab(page, 'Foods');
  await press(page, 'Go to next');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kitchen day');
  await expect(page.getByLabel('Weight in lb, Broom kickback set 1', { exact: true })).toBeInViewport();
});

test('Undo of a set also stops the timer it started, and unticking does too', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press', 1).click();
  await expect(bar(page)).toBeVisible();
  await undo(page);
  await expect(bar(page)).toBeHidden();
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => window.screenOn)).toBe(false);
  await reload(page);
  await expect(bar(page)).toBeHidden();

  await tick(page, 'Wobble press', 1).click();
  await tick(page, 'Wobble press', 1).click();
  await expect(bar(page)).toBeHidden();

  // another set unticked, or another change undone, leaves the rest running
  await tick(page, 'Wobble press', 1).click();
  await tick(page, 'Teapot row', 1).click();
  await tick(page, 'Wobble press', 1).click();
  await expect(time(page)).toHaveText('1:30');
  await card(page, 'Kettle curl').getByRole('button', { name: 'Skip exercise' }).click();
  await undo(page);
  await expect(time(page)).toHaveText('1:30');
});

test('a warm-up set rests as the program says, and unticking it stops the rest', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press warm-up', 1).click();
  await expect(time(page)).toHaveText('0:35');
  await expect(next(page)).toHaveText('Next: Wobble press, warm-up W2');
  await tick(page, 'Wobble press warm-up', 2).click();
  await expect(time(page)).toHaveText('0:55');
  await expect(next(page)).toHaveText('Next: Wobble press, set 1');
  await tick(page, 'Wobble press warm-up', 2).click();
  await expect(bar(page)).toBeHidden();
});

test('a set added with Add set comes before moving on, also on the last exercise', async ({ context }) => {
  const page = await onTrain(context);
  const top = page.locator('#leadp'), goSet = page.getByRole('button', { name: 'Go to next set' });
  const focus = page.getByRole('button', { name: 'Focus', exact: true }), close = page.getByRole('button', { name: 'Close', exact: true });
  const workoutDone = page.getByRole('heading', { name: 'Workout done' }), day = page.locator('.daypick.on');
  for (const name of ['Wobble press', 'Teapot row']) await card(page, name).getByRole('button', { name: 'Add set' }).click();

  // on an earlier exercise: the top line and its buttons name the same set as the bar
  for (const n of [1, 2, 3]) await tick(page, 'Wobble press', n).click(); // every planned set of it
  await expect(next(page)).toHaveText('Next: Wobble press, set 4');
  await expect(top).toContainText('Next: Wobble press, set 4 of 4. 3 of 9 sets logged.'); // planned sets are counted
  await goSet.click();
  await expect(page.getByLabel('Weight in lb, Wobble press set 4', { exact: true })).toBeFocused();
  await focus.click();
  await expect(tick(page, 'Wobble press', 4)).toBeVisible(); // focus shows one exercise, and opens on this one
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.fdots i.done')).toHaveCount(0); // its dot is not done with the added set open
  await close.click();

  await tick(page, 'Wobble press', 4).click();
  for (const n of [1, 2]) for (const name of ['Kettle curl', 'Broom kickback']) await tick(page, name, n).click();
  await tick(page, 'Teapot row', 1).click();
  await tick(page, 'Teapot row', 2).click(); // the last planned set, on the last exercise
  await expect(next(page)).toHaveText('Next: Teapot row, set 3');
  await expect(bar(page).getByRole('button', { name: 'Go to next' })).toBeEnabled();
  await expect(tick(page, 'Teapot row', 3)).toBeInViewport();
  await expect(top).toContainText('Next: Teapot row, set 3 of 3. 9 of 9 sets logged.');
  await expect(goSet).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the next day' })).toBeHidden();

  // neither the day button nor focus mode calls the day done with the added set open
  await expect(day).not.toContainText('✓');
  await focus.click();
  await expect(tick(page, 'Teapot row', 3)).toBeVisible();
  await expect(workoutDone).toBeHidden();
  await expect(close).not.toHaveClass(/\bpri\b/);

  await tick(page, 'Teapot row', 3).click(); // the added set done, the day is
  await expect(workoutDone).toBeVisible();
  await expect(close).toHaveClass(/\bpri\b/);
  await close.click();
  await expect(day).toContainText('✓');
  await expect(top).toContainText('Day done: 11 sets logged.');
  await expect(page.getByRole('button', { name: 'Open the next day' })).toBeVisible();
});

test('Undo of a mistaken tick or untick brings back the rest that was running', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press', 1).click();
  await page.clock.fastForward(10000);
  await tick(page, 'Teapot row', 1).click(); // the wrong set
  await expect(time(page)).toHaveText('1:30');
  await undo(page);
  await expect(time(page)).toHaveText('1:35'); // the first rest, 10 seconds on
  await expect(next(page)).toHaveText('Next: Wobble press, set 2');
  await reload(page);
  await expect(time(page)).toHaveText('1:35');

  await tick(page, 'Wobble press', 1).click(); // unticks the set that started it
  await expect(bar(page)).toBeHidden();
  await undo(page);
  await expect(time(page)).toHaveText('1:35');

  // with no rest running before the tick, Undo leaves none
  await press(page, 'Skip rest');
  await tick(page, 'Teapot row', 1).click();
  await undo(page);
  await expect(bar(page)).toBeHidden();
});

test('after a warm-up set, a skipped or finished exercise is passed over', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Wobble press warm-up', 1).click();
  await card(page, 'Wobble press').getByRole('button', { name: 'Skip exercise' }).click();
  await expect(next(page)).toHaveText('Next: Kettle curl, set 1');
  await press(page, 'Go to next');
  await expect(page.getByLabel('Weight in lb, Kettle curl set 1', { exact: true })).toBeInViewport();
  await card(page, 'Wobble press').getByRole('button', { name: 'Bring back' }).click();

  for (const n of [1, 2, 3]) await tick(page, 'Wobble press', n).click();
  await tick(page, 'Wobble press warm-up', 2).click(); // ticked late, with every working set done
  await expect(next(page)).toHaveText('Next: Kettle curl, set 1');
});
