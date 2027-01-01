// The list behind Edit on Today: its rows are dragged with a finger, by the grip or a mouse, and moved with a keyboard and
// VoiceOver's buttons. A finger is made up from touch events: whether the iPhone sends them so was tried in its simulator
// (the pull request that added this). All made up.
import { test, expect, bodyPhone } from './phone.mjs';
import { bodyDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const FIRST = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'age']; // Body age stands last
const HIDDEN = ['wrist', 'vo2max', 'weight', 'asleep'];

async function open(context, edit = true) {
  const { page, answer } = await bodyPhone(context);
  await page.evaluate(() => { S.settings.morningNote = false; A.tab({ t: 'today' }); });
  await answer(bodyDay(TODAY));
  if (edit) await page.getByRole('button', { name: 'Edit', exact: true }).click();
  return page;
}
const row = (page, id) => page.locator(`#numlist [data-id="${id}"].numrow`);
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.body.rows')));
const groups = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('#numlist>*')], line = all.findIndex(el => 'hidden' in el.dataset);
  const ids = list => list.map(el => el.dataset.id).filter(Boolean);
  return [ids(all.slice(0, line)), ids(all.slice(line))];
});
const middle = async at => { const b = await at.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
// One finger, for steps that follow each other with no time between them: a slow machine could else take longer than a
// hold. It stays on the element it went down on, as a real one does. Says of each step whether the page kept the move for
// itself, and whether a row is lifted after it.
const touch = (page, steps) => page.evaluate(steps => steps.map(([type, { x, y }]) => {
  if (type === 'touchstart') window.under = document.elementFromPoint(x, y);
  const t = { identifier: 7, clientX: x, clientY: y, target: window.under }, ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(ev, { touches: { value: /end|cancel/.test(type) ? [] : [t] }, changedTouches: { value: [t] } });
  window.under.dispatchEvent(ev);
  return { kept: ev.defaultPrevented, lifted: !!document.querySelector('#numlist .lifted') };
}), steps);
const finger = async (page, type, at) => (await touch(page, [[type, at]]))[0].kept;
// How far the row sticks out of what the sheet shows, once it is at rest. 0: all of it is seen.
const cutOff = (page, id) => page.evaluate(async id => {
  await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
  const r = document.querySelector(`#numlist [data-id="${id}"].numrow`).getBoundingClientRect(), b = document.querySelector('#sheet .shb').getBoundingClientRect();
  return Math.round(Math.max(0, b.top - r.top, r.bottom - Math.min(b.bottom, innerHeight)));
}, id);
const lifted = page => page.locator('#numlist .lifted');

test('a held row lifts, the others make room, and the drop is saved at once', async ({ context }) => {
  const page = await open(context), from = await middle(row(page, 'steps')), to = await middle(row(page, 'resting'));
  expect(await touch(page, [['touchstart', from]]), 'not lifted by a touch alone').toEqual([{ kept: false, lifted: false }]);
  await expect(lifted(page)).toHaveAttribute('data-id', 'steps');
  const before = await row(page, 'resting').boundingBox();
  expect(await finger(page, 'touchmove', { ...from, y: to.y }), 'the sheet does not scroll').toBe(true);
  await expect.poll(async () => Math.round((await row(page, 'resting').boundingBox()).y - before.y)).toBe(Math.round(before.height));
  expect(await saved(page)).toBe(null);
  await finger(page, 'touchend', { ...from, y: to.y });
  const now = ['hrv', 'steps', 'resting', 'breathing', 'onTime', 'burn', 'age'];
  expect(await saved(page)).toEqual(now);
  expect(await groups(page)).toEqual([now, HIDDEN]);
  await expect(page.locator('#app .hread').nth(1)).toContainText('Steps');
});

test('a row dragged over the line is hidden, and one dragged back is shown where it is let go', async ({ context }) => {
  const page = await open(context);
  let from = await middle(row(page, 'breathing')), to = await middle(row(page, 'wrist'));
  await finger(page, 'touchstart', from);
  await expect(lifted(page)).toHaveCount(1);
  await finger(page, 'touchmove', { ...from, y: to.y });
  await expect(lifted(page)).toHaveClass(/off/);
  await finger(page, 'touchend', { ...from, y: to.y });
  // the hidden ones keep their own order, wherever one is let go
  expect(await groups(page)).toEqual([['hrv', 'resting', 'onTime', 'steps', 'burn', 'age'], ['breathing', ...HIDDEN]]);

  await page.locator('#numlist .lands').waitFor({ state: 'detached' });
  from = await middle(row(page, 'breathing')); to = await middle(row(page, 'hrv'));
  await finger(page, 'touchstart', from);
  await expect(lifted(page)).toHaveCount(1);
  await finger(page, 'touchmove', { ...from, y: to.y });
  await finger(page, 'touchend', { ...from, y: to.y });
  expect(await saved(page)).toEqual(['breathing', 'hrv', 'resting', 'onTime', 'steps', 'burn', 'age']);
});

test('a swipe over the rows scrolls the sheet, a rest without a move changes nothing, and a stopped touch puts the row back', async ({ context }) => {
  const page = await open(context), from = await middle(row(page, 'steps')), up = { ...from, y: from.y - 120 };
  const [, swipe] = await touch(page, [['touchstart', from], ['touchmove', up]]);
  expect(swipe.kept, 'the swipe is left to the sheet').toBe(false);
  await page.waitForTimeout(500);
  await expect(lifted(page)).toHaveCount(0);
  await finger(page, 'touchend', up);

  await finger(page, 'touchstart', from);
  await expect(lifted(page)).toHaveCount(1);
  await finger(page, 'touchend', from);
  await expect(lifted(page)).toHaveCount(0);

  await finger(page, 'touchstart', from);
  await expect(lifted(page)).toHaveCount(1);
  await finger(page, 'touchmove', up);
  await finger(page, 'touchcancel', up);
  await expect(lifted(page)).toHaveCount(0);
  expect(await groups(page)).toEqual([FIRST, HIDDEN]);
  expect(await saved(page)).toBe(null);
});

test('the grip lifts at once, and the list scrolls near the edges of the sheet', async ({ context }) => {
  const page = await open(context), box = page.locator('#sheet .shb'), scrolled = () => box.evaluate(el => el.scrollTop);
  const most = await box.evaluate(el => el.scrollHeight - el.clientHeight);
  expect(most, 'the list is longer than the sheet').toBeGreaterThan(40);
  const from = await middle(row(page, 'hrv').locator('.grip')), b = await box.boundingBox();
  expect((await touch(page, [['touchstart', from]]))[0].lifted, 'lifted at once').toBe(true);
  await finger(page, 'touchmove', { ...from, y: b.y + b.height - 5 });
  await expect.poll(scrolled).toBeGreaterThan(most - 2);
  await finger(page, 'touchmove', { ...from, y: b.y + 5 });
  await expect.poll(scrolled).toBe(0);
  await finger(page, 'touchend', { ...from, y: b.y + 5 });
  expect(await groups(page)).toEqual([FIRST, HIDDEN]);
});

test('a mouse drags a row, and all of them can be hidden', async ({ context }) => {
  const page = await open(context), from = await middle(row(page, 'burn')), to = await middle(row(page, 'hrv'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y - 30, { steps: 3 });
  await expect(lifted(page)).toHaveCount(1);
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  expect(await saved(page)).toEqual(['burn', 'hrv', 'resting', 'breathing', 'onTime', 'steps', 'age']);
  for (const id of ['burn', ...FIRST.slice(0, 5), 'age']) await page.evaluate(id => A.bodyRow({ id }), id);
  expect(await saved(page)).toEqual([]);
  await expect(page.locator('#app')).toContainText('No readings are chosen. Tap Edit to choose some.');
  // the empty group still takes a row
  const grip = await middle(row(page, 'steps').locator('.grip'));
  await finger(page, 'touchstart', grip);
  await finger(page, 'touchmove', { ...grip, y: (await page.locator('#numlist h3').first().boundingBox()).y });
  await finger(page, 'touchend', { ...grip, y: 0 });
  expect(await saved(page)).toEqual(['steps']);
});

test('holding a reading on Today opens the list with it lifted, and a tap still opens its page', async ({ context }) => {
  const page = await open(context, false), steps = page.locator('#app .hread', { hasText: 'Steps' });
  await steps.scrollIntoViewIfNeeded();
  const from = await middle(steps);
  await finger(page, 'touchstart', from);
  await expect(lifted(page)).toHaveAttribute('data-id', 'steps');
  await expect.poll(async () => Math.abs((await middle(lifted(page))).y - from.y)).toBeLessThan(2);
  const place = async id => (await middle(row(page, id))).y;
  expect(await place('onTime'), 'the list lies as Today does: the row before is over the finger').toBeLessThan(from.y);
  expect(await place('burn')).toBeGreaterThan(from.y);
  // a redraw behind the sheet takes the touched row out of the page, and its finger still moves the lifted one
  await page.evaluate(() => render());
  await finger(page, 'touchmove', { ...from, y: from.y - 60 });
  await finger(page, 'touchend', { ...from, y: from.y - 60 });
  expect(await saved(page), 'up by one row').toEqual(['hrv', 'resting', 'breathing', 'steps', 'onTime', 'burn', 'age']);
  await expect.poll(() => page.evaluate(() => { const l = document.querySelector('#numlist'), b = l.closest('.shb'); return l.offsetTop - b.offsetTop < 120 && !l.style.margin; }), 'the room is gone').toBe(true);
  await page.locator('#sheet').getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(500); // the cover that takes a double tap
  await steps.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Steps');
});

test('a keyboard and the buttons for VoiceOver move, hide and show a row, and stay on it', async ({ context }) => {
  const page = await open(context), focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await row(page, 'steps').focus();
  await page.keyboard.press('ArrowUp');
  expect(await focused()).toBe('Steps, 4 of 7 on Today');
  expect(await saved(page)).toEqual(['hrv', 'resting', 'breathing', 'steps', 'onTime', 'burn', 'age']);
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); // the fourth goes over the line
  expect(await focused()).toBe('Steps, hidden');
  await page.keyboard.press('ArrowUp');
  expect(await focused()).toBe('Steps, 7 of 7 on Today');
  await page.keyboard.press('Enter');
  expect(await focused()).toBe('Steps, hidden');

  const press = name => page.getByRole('button', { name, exact: true }).evaluate(b => { b.focus(); b.click(); });
  await press('Show Weight');
  expect(await focused()).toBe('Hide Weight');
  await expect(page.locator('#shsaid')).toHaveText('Weight, 7 of 7 on Today');
  for (let i = 0; i < 5; i++) await press('Move Weight up');
  expect(await focused()).toBe('Move Weight up');
  await press('Move Weight up');
  expect(await focused(), 'at the top there is no up').toBe('Move Weight down');
  await press('Hide Weight');
  expect(await focused()).toBe('Show Weight');
  expect(await saved(page)).toEqual(['hrv', 'resting', 'breathing', 'onTime', 'burn', 'age']);
});

test('a reading held on Today and dropped in any place is in view in the sheet, also with no move', async ({ context }) => {
  const page = await open(context, false), box = page.locator('#sheet .shb');
  const hold = async (id, by) => {
    const at = page.locator(`#app .hread[data-id="${id}"]`);
    await at.evaluate(el => el.scrollIntoView({ block: 'center' })); // not under the tab bar
    const from = await middle(at), to = { ...from, y: from.y + by };
    // the cover that takes a double tap lies over Today for a moment after a sheet closes
    await expect.poll(() => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.hread')?.dataset.id, from)).toBe(id);
    await finger(page, 'touchstart', from);
    await expect(lifted(page)).toHaveCount(1);
    if (by) await finger(page, 'touchmove', to);
    await finger(page, 'touchend', to);
    expect(await cutOff(page, id), `${id} moved by ${by}`).toBe(0);
  };
  const close = () => page.evaluate(() => closeSheet());
  await hold('hrv', 0);
  expect(await box.evaluate(el => el.scrollHeight - el.clientHeight), 'the list is longer than the sheet').toBeGreaterThan(40);
  await close();
  await hold('steps', -400);
  expect((await saved(page))[0]).toBe('steps');
  await close();
  await hold('steps', 60);
  expect((await saved(page))[1]).toBe('steps');
});

test('a row moved with the keyboard stays in view, and a failed save is what VoiceOver hears', async ({ context }) => {
  const page = await open(context), said = page.locator('#shsaid');
  await page.locator('#sheet .shb').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await row(page, 'burn').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp');
  expect((await saved(page))[0]).toBe('burn');
  expect(await cutOff(page, 'burn')).toBe(0);
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown');
  await expect(said).toHaveText('Burn from your watch, hidden');
  expect(await cutOff(page, 'burn')).toBe(0);

  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await page.keyboard.press('Enter');
  await expect(said).toHaveText('That could not be saved. Try again.');
  await page.evaluate(() => sheetSays(''));
  const from = await middle(row(page, 'steps').locator('.grip'));
  await finger(page, 'touchstart', from);
  await finger(page, 'touchmove', { ...from, y: from.y - 120 });
  await finger(page, 'touchend', { ...from, y: from.y - 120 });
  await expect(said).toHaveText('That could not be saved. Try again.');
  expect((await groups(page))[0]).toEqual(['hrv', 'resting', 'breathing', 'onTime', 'steps', 'age']);
});
