// Tor does the exercise on the open Train card (docs/design/dec30-tor-on-train): the tile, its three reps, Reduce Motion,
// and the lime button on the fullest card. Common gym names and made-up numbers only.
import { test, expect, setUpPhone, tab, setText } from './phone.mjs';
import { card, exLine, openEx, tick } from './train-page.mjs';

const slot = (exercise, low, more = {}) => ({ exercise, sets: 3, reps: `${low}-${low + 2}`, repsLow: low, repsHigh: low + 2, rule: 'climb', step: 5, ...more });
const PROGRAM = JSON.stringify({
  format: 'fuel-program', version: 1, block: 'made-up-tor', name: 'Made-up block', unit: 'lb',
  exercises: { bench: { name: 'Bench press' }, squat: { name: 'Back squat' }, pulldown: { name: 'Lat pulldown' }, teapot: { name: 'Teapot row' }, row: { name: 'Chest-supported dumbbell row' } },
  rules: { climb: { kind: 'double', text: 'Add reps, then add load.' } },
  warmup: { roundTo: 5, rest: { between: 35, last: 55 }, ramp: { 1: [{ percent: 55, reps: '7' }], 2: [{ percent: 40, reps: '9' }, { percent: 70, reps: '4' }] } },
  history: Object.fromEntries([['bench', 95, [9, 8, 8]], ['squat', 115, [7, 7, 6]], ['pulldown', 70, [11, 10, 10]]].map(([id, load, sets]) => [id, { label: 'Made-up block, cycle 1', sets: sets.map(reps => ({ load, reps })) }])),
  cycles: [{ plan: 'usual' }],
  plans: { usual: [{ name: 'Made-up day', slots: [
    slot('bench', 8, { warmups: { min: 1, usual: 1, max: 1 } }), slot('squat', 6),
    slot('pulldown', 10, { warmups: { min: 1, usual: 2, max: 2 }, flag: 'Easy on the left elbow' }), slot('teapot', 10), slot('row', 8)] }] },
});

const tile = page => page.locator('#app .tortile');
const art = page => page.evaluate(() => document.querySelector('#torart')?.innerHTML);

// The clock is the test's, so a rep of 3 seconds goes by when the test says
async function onTrain(context, { viewport, reduce } = {}) {
  const page = await setUpPhone(context, { at: '2030-01-15T12:00:00', viewport });
  if (reduce) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.pauseAt(new Date('2030-01-15T12:01:00'));
  await page.evaluate(text => {
    addProgram(readProgram(text));
    S.training.notes = { pulldown: 'Seat at 3. Elbows to the pockets.' };
    save();
    document.querySelector('#toast').classList.remove('on');
  }, PROGRAM);
  await tab(page, 'Train');
  return page;
}
/* How many times Tor leaves the start in the next `ms`: once a rep. start: the picture he holds */
async function reps(page, start, ms) {
  let count = 0, away = await art(page) !== start;
  for (let at = 0; at < ms; at += 250) {
    await page.clock.runFor(250);
    const now = await art(page) !== start;
    if (now && !away) count++;
    away = now;
  }
  return count;
}

test('Tor plays three slow reps when the card opens, then holds the start, and a tap plays three more', async ({ context }) => {
  const page = await onTrain(context), start = await art(page);
  expect(await reps(page, start, 12000)).toBe(3);
  expect(await art(page)).toBe(start);
  expect(await reps(page, start, 6000)).toBe(0);

  await tile(page).click();
  expect(await reps(page, start, 12000)).toBe(3);
  expect(await art(page)).toBe(start);
});

test('a tap while he plays lets the rep end and then plays three', async ({ context }) => {
  const page = await onTrain(context), start = await art(page);
  expect(await reps(page, start, 4000)).toBe(2); // in the second rep
  await tile(page).click();
  expect(await reps(page, start, 16000)).toBe(3);
});

// a mouse or trackpad sends the press and the release apart, with frames between them that draw him anew
test('a click held on the drawing while he moves still adds three reps', async ({ context }) => {
  const page = await onTrain(context), start = await art(page);
  expect(await reps(page, start, 4000)).toBe(2); // in the second rep
  const box = await page.locator('#torart').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const pressed = await art(page);
  await page.clock.runFor(500);
  expect(await art(page)).not.toBe(pressed);
  await page.mouse.up();
  expect(await reps(page, start, 16000)).toBe(3);
});

test('each set ticked plays three reps again, a warm-up set too, and so does the card of the next exercise', async ({ context }) => {
  const page = await onTrain(context), start = await art(page);
  await reps(page, start, 10000);
  await tick(page, 'Bench press warm-up', 1).click();
  expect(await reps(page, start, 12000)).toBe(3);
  await tick(page, 'Bench press', 1).click();
  expect(await reps(page, start, 12000)).toBe(3);

  await openEx(page, 'Back squat');
  expect(await reps(page, await art(page), 12000)).toBe(3);
});

test('Tor stops when the card closes or the app goes to the background', async ({ context }) => {
  const page = await onTrain(context), start = await art(page);
  await page.clock.runFor(1500);
  expect(await art(page)).not.toBe(start);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await art(page)).toBe(start);
  expect(await reps(page, start, 9000)).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await reps(page, start, 6000)).toBe(0);

  await tab(page, 'Foods');
  await expect(tile(page)).toHaveCount(0);
  await tab(page, 'Train'); // the card opens again
  expect(await reps(page, start, 12000)).toBe(3);
});

test('one tile, on the open card only, described for a screen reader, in the look’s colours', async ({ context }) => {
  const page = await onTrain(context);
  await expect(tile(page)).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Tor shows Bench press: Bar at the chest, then Arms straight. It works the chest. Play it again.' })).toBeVisible();
  await expect(tile(page)).toContainText('Chest');
  // the drawing takes its colours from the look's tokens
  const fills = await page.evaluate(() => [...document.querySelectorAll('#torart svg [fill^="var("]')].map(el => getComputedStyle(el).fill));
  expect(fills).toContain('rgb(198, 244, 50)');
  expect(fills).not.toContain('rgb(0, 0, 0)');
  const box = await tile(page).boundingBox(), note = await card(page, 'Bench press').locator('.tortext').boundingBox();
  expect(Math.round(box.width)).toBe(116);
  expect(box.x).toBeGreaterThan(note.x + note.width);

  await exLine(page, 'Teapot row').click();
  await expect(card(page, 'Teapot row')).toBeVisible();
  await expect(tile(page)).toHaveCount(0); // no drawing: the card without Tor
});

test('with Reduce Motion both poses stand side by side and nothing moves', async ({ context }) => {
  const page = await onTrain(context, { reduce: true });
  await expect(page.locator('#app button.tortile, #torart')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Tor shows Bench press: Bar at the chest, then Arms straight. It works the chest.' })).toBeVisible();
  const [first, then, last] = await tile(page).locator('.tart.poses > svg').evaluateAll(all => all.map(x => x.getBoundingClientRect().toJSON()));
  expect(then.left).toBeGreaterThanOrEqual(first.right - 1);
  expect(last.left).toBeGreaterThanOrEqual(then.right - 1);
  expect(first.width).toBeGreaterThan(40);
  const before = await tile(page).innerHTML();
  await page.clock.runFor(6000);
  expect(await tile(page).innerHTML()).toBe(before);
});

test('Reduce Motion switched on or off redraws Tor, and no screen without him', async ({ context }) => {
  const page = await onTrain(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#app .tart.poses')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#torart')).toHaveCount(1);

  await tab(page, 'Foods');
  await page.locator('#app > *').first().evaluate(el => { el.dataset.kept = '1'; });
  // added after the page's own listener, so it hears the change after that one has run
  await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => { window.heard = true; }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => window.heard)).toBe(true);
  await expect(page.locator('#app > [data-kept]')).toHaveCount(1);
});

test('a done exercise opened again has Tor flexing, still', async ({ context }) => {
  const page = await onTrain(context);
  await tick(page, 'Bench press warm-up', 1).click();
  for (const n of [1, 2, 3]) await tick(page, 'Bench press', n).click();
  await exLine(page, 'Bench press').click();
  await expect(page.getByRole('img', { name: 'Tor flexes: Bench press is done' })).toBeVisible();
  await expect(tile(page)).toContainText('Done');
  await expect(page.locator('#app button.tortile, #torart')).toHaveCount(0);
});

/* The fullest card: a flag, a note, two warm-up sets ticked and the last set next, the page at its top */
for (const [name, reduce] of [['', false], [', with Reduce Motion', true]]) {
  test(`the lime button stays on screen on the fullest card, on Train and in focus mode${name}`, async ({ context }) => {
    const page = await onTrain(context, { viewport: { width: 390, height: 844 }, reduce });
    await openEx(page, 'Lat pulldown');
    await page.locator('#rest').getByRole('button', { name: 'Skip rest' }).click({ timeout: 100 }).catch(() => {});
    for (const n of [1, 2]) await tick(page, 'Lat pulldown warm-up', n).click();
    for (const n of [1, 2]) await tick(page, 'Lat pulldown', n).click();
    await page.getByRole('button', { name: 'Skip rest' }).click();
    const under = bar => page.evaluate(bar => {
      scrollTo(0, 0);
      return Math.round(document.querySelector('#app .ex .trgo').getBoundingClientRect().bottom - document.querySelector(bar).getBoundingClientRect().top);
    }, bar);
    expect(await under('nav'), 'on Train').toBeLessThanOrEqual(0);
    await page.evaluate(() => { ui.focus = { s: 2 }; render(); });
    expect(await under('.fnav'), 'in focus mode').toBeLessThanOrEqual(0);
    await expect(tile(page)).toHaveClass(/small/);
    await expect(card(page, 'Lat pulldown').or(page.locator('#app .focus .ex'))).toContainText('Target:');
  });
}

/* Focus mode: where only last time would stand beside him, the target stands there too (dec31-after-the-week, fix 3).
   Slots: 4 has no history, 0 has history, 2 has a flag and a note */
for (const [width, height] of [[390, 844], [320, 693]]) {
  for (const [size, px, grow] of [['', 17, 1], [', at the largest text', 23, 1.2]]) {
    test(`in focus mode the target stands beside Tor where the row was half empty, ${width} wide${size}`, async ({ context }) => {
      const page = await onTrain(context, { viewport: { width, height } });
      await setText(page, px, grow);
      const show = async s => {
        await page.evaluate(s => { ui.focus = { s }; ui.set = null; render(); scrollTo(0, 0); }, s);
        return page.evaluate(() => {
          const box = q => document.querySelector('#app .focus ' + q)?.getBoundingClientRect().toJSON();
          return { tile: box('.tortile'), words: box('.tortext'), target: box('[id^="tg-"]'), sets: box('.trsets'),
            go: box('.trgo'), bar: box('.fnav'), beside: !!document.querySelector('.focus .tortext > [id^="tg-"]'),
            text: document.querySelector('#app .focus').textContent, wide: document.documentElement.scrollWidth };
        });
      };
      const beside = (at, name) => {
        expect(at.beside, name).toBe(true);
        expect(at.target.right, name).toBeLessThanOrEqual(at.tile.left);
        expect(at.target.top, name).toBeLessThan(at.tile.bottom);
        // nothing is under the row but the sets
        expect(at.sets.top - Math.max(at.tile.bottom, at.words.bottom), name).toBeLessThanOrEqual(12);
        expect(at.go.bottom, name).toBeLessThanOrEqual(at.bar.top);
        expect(at.wide, name).toBeLessThanOrEqual(width);
      };

      const first = await show(4);
      beside(first, 'no history');
      expect(first.text).toContain('No history yet.');
      expect(first.text).not.toContain('none yet');

      const again = await show(0);
      beside(again, 'with history');
      expect(again.text).toMatch(/Last time: 95 lb.*Target: /);

      const full = await show(2); // a flag and a note already fill the place
      expect(full.beside).toBe(false);
      expect(full.target.top).toBeGreaterThanOrEqual(full.tile.bottom);
      expect(full.target.width).toBeGreaterThan(full.words.width);
      expect(full.wide).toBeLessThanOrEqual(width);

      // the card on Train has no target line, and keeps its last time
      await page.evaluate(() => { ui.focus = null; render(); });
      await openEx(page, 'Chest-supported dumbbell row');
      await expect(card(page, 'Chest-supported dumbbell row').locator('.tortext')).toHaveText('Last time: none yet');
      await expect(card(page, 'Chest-supported dumbbell row')).not.toContainText('No history yet.');
    });
  }
}
