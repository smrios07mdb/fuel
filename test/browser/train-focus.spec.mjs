// Focus mode: one exercise fills the screen. The program here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, setText } from './phone.mjs';
import { card, openEx, dots, shut, fromDay, weight, ticked, tick, tickSet } from './train-page.mjs';

// The shared made-up program, with a superset of two in the middle of its first day.
// In order: Wobble press (3 sets), then Kettle curl and Broom kickback as a superset (2 each), then Teapot row (2).
function program() {
  const p = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
  Object.assign(p.exercises, { 'kettle-curl': { name: 'Kettle curl' }, 'broom-kickback': { name: 'Broom kickback' } });
  const [press, row] = p.plans.usual[0].slots;
  delete row.superset;
  const paired = exercise => ({ exercise, sets: 2, reps: '13', rule: 'steady', superset: 'duo' });
  p.plans.usual[0].slots = [press, paired('kettle-curl'), paired('broom-kickback'), row];
  return JSON.stringify(p);
}

const NOON = new Date('2030-01-15T12:00:00').getTime();

async function onTrain(context, viewport) {
  const page = await setUpPhone(context, { at: NOON, viewport });
  await page.clock.pauseAt(NOON + 60_000); // time moves only when a test moves it. Far enough on for a slow load
  await page.evaluate(file => {
    addProgram(readProgram(file));
    document.querySelector('#toast').classList.remove('on');
  }, program());
  await tab(page, 'Train');
  return page;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const open = page => fromDay(page, /^Focus/);
const next = page => button(page, 'Next').click();
const previous = page => button(page, 'Previous').click();
const close = page => page.locator('.focus').getByRole('button', { name: 'Close', exact: true }).click();
// the set lines in focus mode: a tap on one moves the fields there
const line = (page, n) => page.locator(`.focus button[data-a="trSetOpen"][data-i="${n - 1}"]:not([data-warm])`);
const title = page => page.locator('.focus h1');
const done = page => page.locator('.fdone');
async function focusDots(page, name) {
  await button(page, `More for ${name}`).click();
  return page.locator('#sheet');
}

// A finger that goes down on `from` and lifts dx points to the right and dy points down.
const swipe = (from, dx, dy = 0) => from.evaluate((el, [dx, dy]) => {
  const fire = (type, x, y) => {
    const touch = { identifier: 1, target: el, clientX: x, clientY: y };
    const event = new Event(type, { bubbles: true });
    Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : [touch] }, changedTouches: { value: [touch] } });
    el.dispatchEvent(event);
  };
  fire('touchstart', 200, 300);
  fire('touchend', 200 + dx, 300 + dy);
}, [dx, dy]);

test('Focus opens on the first unfinished exercise and follows a changed order', async ({ context }) => {
  const page = await onTrain(context);
  await open(page);
  await expect(title(page)).toHaveText('Wobble press');
  await expect(page.locator('.focus .micro').first()).toHaveText('Kitchen day · 1 of 4');
  await expect(page.locator('nav')).toBeHidden();
  await close(page);

  // Teapot row goes to the top of the day
  const sheet = await dots(page, 'Teapot row');
  await sheet.getByRole('button', { name: 'Move up or down' }).click();
  for (let i = 0; i < 2; i++) await sheet.getByRole('button', { name: 'Move up', exact: true }).click();
  await shut(page);
  await open(page);
  await expect(title(page)).toHaveText('Teapot row');
  await next(page);
  await expect(title(page)).toHaveText('Wobble press');
  await close(page);

  // with Teapot row finished, the next in that order is first
  for (const n of [1, 2]) await tickSet(page, 'Teapot row', n);
  await open(page);
  await expect(title(page)).toHaveText('Wobble press');
});

test('one set has the fields and the lime button, every other set is a line, and the rest is behind the dots', async ({ context }) => {
  const page = await onTrain(context);
  await open(page);
  const view = page.locator('.focus');
  await expect(view).toContainText('Last time: ');
  await expect(view).toContainText('Target: ');
  await expect(view).not.toContainText('once every');
  await expect(view).not.toContainText('Rest time');
  await expect(view).not.toContainText('Keep the broom level.');
  await expect(view.getByRole('textbox')).toHaveCount(2);
  await expect(view.locator('.trn .btn.pri')).toHaveText('Done');
  await expect(view.locator('.fnav .pri')).toHaveCount(0);
  await expect(view.locator('.sethead')).toHaveText('Weight (lb)Reps');
  // the two fields stand side by side under their names
  const [w, r] = await Promise.all((await view.getByRole('textbox').all()).map(x => x.boundingBox()));
  expect(r.y).toBe(w.y);
  expect(r.x).toBeGreaterThan(w.x + w.width);

  // the target in an empty working set is muted, a warm-up's suggestion is not
  const colour = box => box.evaluate(el => getComputedStyle(el, '::placeholder').color);
  const warm = await colour(view.getByRole('textbox').first());
  await line(page, 1).click();
  expect(await colour(view.getByRole('textbox').first())).not.toBe(warm);

  // a tap on a line moves the fields there, and they save from there
  await line(page, 3).click();
  await expect(view.getByRole('textbox', { name: 'Weight in lb, Wobble press set 3' })).toBeVisible();
  await expect(view.getByRole('textbox')).toHaveCount(2);

  const sheet = await focusDots(page, 'Wobble press');
  await sheet.getByRole('button', { name: 'How to do it' }).click();
  await expect(sheet).toContainText('Keep the broom level.');
  await expect(sheet).toContainText('effort 7');
  await shut(page);
  await (await focusDots(page, 'Wobble press')).getByRole('button', { name: 'Swap for another exercise' }).click();
  await page.getByRole('button', { name: /Mop twirl/ }).click();
  await expect(title(page)).toHaveText('Mop twirl');
  await expect(view).toContainText('Swapped in for Wobble press');
});

test('a set ticked in focus mode is ticked in the Train list and after a reload', async ({ context }) => {
  const page = await onTrain(context);
  await open(page);
  await line(page, 1).click();
  await page.getByRole('textbox', { name: 'Weight in lb, Wobble press set 1' }).fill('45');
  await tick(page, 'Wobble press', 1).click();
  await expect(tick(page, 'Wobble press', 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(title(page)).toHaveText('Wobble press'); // sets remain, so it stays
  await expect(page.getByRole('region', { name: 'Rest timer' })).toBeVisible();

  await close(page);
  const stays = async () => {
    await openEx(page, 'Wobble press');
    await expect(ticked(page, 'Wobble press', 1)).toHaveCount(1);
    await expect(await weight(page, 'Wobble press', 1)).toHaveValue('45');
  };
  await stays();
  await page.reload();
  await tab(page, 'Train');
  await stays();
});

test('Next, Previous and a swipe each change the exercise by one', async ({ context }) => {
  const page = await onTrain(context);
  await open(page);
  await expect(button(page, 'Previous')).toBeDisabled();
  await next(page);
  await expect(title(page)).toHaveText('Kettle curl');
  await next(page);
  await expect(title(page)).toHaveText('Broom kickback');
  await previous(page);
  await expect(title(page)).toHaveText('Kettle curl');

  await swipe(title(page), -120);
  await expect(title(page)).toHaveText('Broom kickback');
  await swipe(title(page), 120);
  await expect(title(page)).toHaveText('Kettle curl');

  // too short, or more up and down than sideways, is not a swipe
  await swipe(title(page), -40);
  await swipe(title(page), -120, 90);
  await expect(title(page)).toHaveText('Kettle curl');
  // nor is one that starts on a number field or a button
  await swipe(page.getByRole('textbox', { name: 'Weight in lb, Kettle curl set 1' }), -120);
  await swipe(page.getByRole('textbox', { name: 'Reps, Kettle curl set 1' }), 120);
  await swipe(tick(page, 'Kettle curl', 1), -120);
  await expect(title(page)).toHaveText('Kettle curl');
  // a keyboard's arrows change it too
  await page.keyboard.press('ArrowRight');
  await expect(title(page)).toHaveText('Broom kickback');
  await page.keyboard.press('ArrowLeft');
  await expect(title(page)).toHaveText('Kettle curl');

  // there is nothing past the last one
  await next(page);
  await next(page);
  await expect(title(page)).toHaveText('Teapot row');
  await expect(button(page, 'Next')).toBeDisabled();
  await swipe(title(page), -120);
  await expect(title(page)).toHaveText('Teapot row');

  // Close returns to the same exercise in the list
  await close(page);
  await expect(page.locator('nav')).toBeVisible();
  await expect.poll(async () => Math.abs((await card(page, 'Teapot row').boundingBox()).y)).toBeLessThan(page.viewportSize().height / 2);
  await expect(card(page, 'Teapot row')).toBeInViewport();
  await swipe(card(page, 'Teapot row'), 120); // a swipe on the list does nothing
  await expect(page.locator('.focus')).toHaveCount(0);
  await open(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.focus')).toHaveCount(0);
});

test('a finished exercise moves on by itself, a superset goes to the partner, and the day ends with the done cell', async ({ context }) => {
  const page = await onTrain(context);
  await open(page);
  for (const n of [1, 2]) await tick(page, 'Wobble press', n).click();
  await expect(title(page)).toHaveText('Wobble press');
  await tick(page, 'Wobble press', 3).click();
  await expect(title(page)).toHaveText('Kettle curl');
  await expect(page.locator('.focus')).toContainText('Superset with Broom kickback.');

  await tick(page, 'Kettle curl', 1).click();
  await expect(title(page)).toHaveText('Broom kickback');
  // Undo goes back to the exercise whose set it takes back
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(title(page)).toHaveText('Kettle curl');
  await expect(button(page, 'Done, Kettle curl set 1')).toBeVisible(); // not done: the fields are on it again

  await tick(page, 'Kettle curl', 1).click();
  await tick(page, 'Broom kickback', 1).click();
  await expect(title(page)).toHaveText('Kettle curl');
  // the rest bar's button stays in focus mode
  await previous(page);
  await page.getByRole('region', { name: 'Rest timer' }).getByRole('button', { name: /^Next: / }).click(); // its words
  await expect(title(page)).toHaveText('Kettle curl');
  await tick(page, 'Kettle curl', 2).click();
  await tick(page, 'Broom kickback', 2).click();
  await expect(title(page)).toHaveText('Teapot row');
  await expect(done(page)).toHaveCount(0);

  await tick(page, 'Teapot row', 1).click();
  await page.clock.fastForward('42:00');
  await tick(page, 'Teapot row', 2).click();
  await expect(done(page).getByRole('heading')).toHaveText('Kitchen day done');
  await expect(done(page)).toContainText('9 sets · 42 minutes');
  await expect(done(page)).toBeInViewport();
  await expect(title(page)).toHaveText('Teapot row');

  // opened again on a finished day, it starts at the first exercise and still says so
  await close(page);
  await open(page);
  await expect(title(page)).toHaveText('Wobble press');
  await expect(done(page)).toContainText('9 sets · 42 minutes');
});

// Teapot row has no log and no drawing: the target says there is no history, and nothing says it a second time
for (const [width, height] of [[390, 844], [320, 693]]) {
  test(`focus mode says once that there is no history, ${width} wide, also at the largest text`, async ({ context }) => {
    const page = await onTrain(context, { width, height });
    await openEx(page, 'Teapot row');
    await expect(card(page, 'Teapot row')).toContainText('Last time: none yet');
    await open(page);
    await next(page);
    await next(page);
    await next(page);
    await expect(title(page)).toHaveText('Teapot row');
    const view = page.locator('.focus .ex');
    for (const [px, grow] of [[17, 1], [23, 1.2]]) {
      await setText(page, px, grow);
      await expect(view).toContainText('No history yet. Pick a weight you can lift for the lowest reps.');
      await expect(view).not.toContainText('none yet');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await close(page);
    await expect(card(page, 'Teapot row')).toContainText('Last time: none yet');
  });
}

test.describe('at 375 points wide', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('every button in focus mode is at least 44 points high, and nothing runs off the side', async ({ context }) => {
    const page = await onTrain(context);
    await open(page);
    const check = async where => {
      const buttons = await page.getByRole('button').all(); // only what is on the screen and in use: the tabs are hidden
      expect(buttons.length, where).toBeGreaterThan(5);
      for (const b of buttons) {
        const label = where + ': ' + (await b.getAttribute('aria-label') || await b.textContent());
        expect((await b.boundingBox()).height, label).toBeGreaterThanOrEqual(43.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(375);
    };
    await check('on opening');
    await tick(page, 'Wobble press', 1).click(); // the rest bar and Undo
    await check('resting');

    // Previous and Next sit at the foot of the screen, under the rest bar
    const bar = await page.getByRole('region', { name: 'Rest timer' }).boundingBox(), foot = await page.locator('.fnav').boundingBox();
    expect(Math.round(foot.y + foot.height)).toBe(667);
    expect(bar.y + bar.height).toBeLessThanOrEqual(foot.y);
    // and the last thing on the page scrolls clear of both
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = await page.locator('.focus .ex > :last-child').boundingBox(), over = await page.locator('#rest').boundingBox();
    expect(last.y + last.height).toBeLessThanOrEqual(over.y);

    await (await focusDots(page, 'Wobble press')).getByRole('button', { name: 'Skip it today' }).click();
    await check('skipped');
  });
});
