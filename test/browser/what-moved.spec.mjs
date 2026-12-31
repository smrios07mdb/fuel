// "What moved it" on the reading and Sleep pages (docs/today-pages.md, build task 9) in WebKit, as the iPhone app runs
// it, on the made-up days of the pictures 03, 04 and 06.
import { test, expect, bodyPhone, small } from './phone.mjs';
import { bodyDay, bodyMoved, bodyReading, bodySleep, lateMoved, nothingMoved, sleepDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
// 2:10 PM, after a walk and Push day
const time = (h, m) => new Date(2030, 0, 15, h, m).getTime();
const DAY = bodyDay(TODAY, {
  workouts: [
    { name: 'Walking', load: 3.4, start: time(7, 30), end: time(8, 5) },
    { name: 'Strength training', load: 9.8, sets: 18, fuel: true, start: time(12, 0), end: time(13, 10) },
  ],
});
// id: the title of the card, and what stands at the right of each row
const PAGES = {
  hrv: ['An easy day yesterday is the likely reason.', ['9 ms', '8 ms', '7 ms']],
  resting: ['An easy day yesterday is the likely reason.', ['3 bpm', '2 bpm']],
  breathing: ['Hard days on Sunday and Monday are the likely reason.', ['0.4']],
  onTime: ['Friday and Saturday pulled it down.', ['58%', '68%', '78%']],
  steps: ['9 AM to 12 PM put you behind.', ['1,400 fewer', '4,950 steps']],
  burn: ['12 to 2 PM put you ahead.', ['570 kcal', '370 kcal', '160 kcal']],
  sleep: ['An early last meal is the likely reason.', ['6']], // the bedtime is in "What cost you most"
};
const card = page => page.locator('.bcard', { has: page.locator('.micro', { hasText: /^What moved it$/ }) });
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
// Rows that are wider than their card, or whose words lie under what stands at the right.
const crowded = page => card(page).evaluate(el => [...el.querySelectorAll('.mrow')].flatMap(row => {
  const [box, words, right] = [el, row.querySelector('.nm'), row.lastElementChild].map(x => x.getBoundingClientRect());
  return right.right > box.right - 15 || words.right > right.left || words.width < 110 ? [`${Math.round(words.width)} ${row.textContent}`] : [];
}));

async function open(context, id, day = id === 'sleep' ? sleepDay(TODAY) : DAY) {
  const phone = await bodyPhone(context);
  const { page } = phone;
  await page.evaluate(() => { S.workouts[today()] = [{ name: 'Walking', min: 35, kcal: 160 }]; });
  await phone.answer(day);
  await page.evaluate(() => document.fonts.ready);
  await page.locator(id === 'sleep' ? '.cell .ccol' : `.hread[data-id="${id}"]`).first().click();
  await expect.poll(() => phone.moves.at(-1)).toBe(`${id} ${TODAY}`);
  if (id === 'sleep') await phone.answerSleep(bodySleep(TODAY, day));
  else await phone.answerReading(bodyReading(TODAY, id, day));
  return phone;
}

for (const [id, [title, rights]] of Object.entries(PAGES)) {
  test(`what moved it: ${id}`, async ({ context }) => {
    const phone = await open(context, id);
    const { page } = phone;
    await expect(page.locator('.rchart').last()).toBeVisible();
    await expect(card(page)).toHaveCount(0); // not before its answer
    await phone.answerMoved(bodyMoved(TODAY, id));
    await expect(card(page).locator('h2')).toHaveText(title);
    await expect(card(page).locator('.mrow > :last-child')).toHaveText(rights);
    await expect(card(page).locator('.mrow .bi svg')).toHaveCount(rights.length);
    // on Sleep the morning note comes after it
    await expect(page.locator('.bcard:not(.openrow):not(:has(> [data-a="noteOpen"]))').last().locator('.micro').first()).toHaveText('What you can do');
    expect(await small(page)).toEqual(id === 'sleep' ? await sleepDrawing(page) : []);
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} wide`).toBeLessThanOrEqual(0);
      // a poll: the page draws itself anew for the new width, and the old card may be the one just measured
      await expect.poll(() => crowded(page), `${width} wide`).toEqual([]);
    }
    await shot(page, id);
  });
}
// the number inside the Sleep drawing is part of the drawing
const sleepDrawing = page => page.locator('.sleephero svg text').evaluateAll(all => all.map(t => {
  const svg = t.closest('svg'), size = parseFloat(getComputedStyle(t).fontSize) * svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
  return size < 15.9 ? `${size.toFixed(1)} ${t.textContent.trim()}` : null;
}).filter(Boolean));

// docs/design/dec29-sleep-causes, pictures 03, 04 and 07: the bedtime row. Under 360 wide a chip goes under its row's
// name at every text size. From 360 it stays beside it.
const LATE = {
  hrv: ['A late bedtime is the likely reason.', ['7 ms', '5 ms'], ['Asleep at 12:30 AM1:20 after your usual of 11:10 PM.', 'Hard day yesterdayLoad 14.5, usual 11.6.']],
  resting: ['A late bedtime or a short night is the likely reason.', ['4 bpm', '3 bpm'],
    ['Asleep at 12:30 AM1:20 after your usual of 11:10 PM.', 'A short night6:15 asleep. Mostly the same nights as “Asleep at 12:30 AM”, so either could be the reason.']],
};
const NOTE = 'Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.';
// Stands in for the iPhone's setting: #textsize is what the page reads it from.
async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
// Where each chip is: under the words of its row, or beside them. And what is wrong with the row.
const rowsAt = page => card(page).evaluate(el => [...el.querySelectorAll('.mrow')].map(row => {
  const [box, icon, words, chip] = [el, row.querySelector('.bi'), row.querySelector('.nm'), row.querySelector('.chip')].map(x => x.getBoundingClientRect());
  const wrong = [];
  if (chip.right > box.right - 15 || words.right > box.right - 15) wrong.push('wider than the card');
  if (words.width < 110) wrong.push(`words ${Math.round(words.width)} wide`);
  if (chip.top < words.bottom && chip.left < words.right) wrong.push('the chip lies on the words');
  if (words.left < icon.right) wrong.push('the words lie on the icon');
  // no words under 16 but the chip's
  for (const el of row.querySelectorAll('.nm, .nm small')) if (parseFloat(getComputedStyle(el).fontSize) < 15.9) wrong.push('small text: ' + el.textContent);
  return { chip: chip.top >= words.bottom ? 'under' : 'beside', wrong };
}));
const smallNote = page => card(page).locator('h2, p.note').evaluateAll(all => all.filter(el => parseFloat(getComputedStyle(el).fontSize) < 15.9).map(el => el.textContent));

for (const [id, [title, chips, words]] of Object.entries(LATE)) {
  test(`a late bedtime: ${id}, at 390 and 320 wide, with the usual and the largest text`, async ({ context }) => {
    const phone = await open(context, id);
    const { page } = phone;
    await phone.answerMoved(lateMoved(TODAY, id));
    await expect(card(page).locator('h2')).toHaveText(title);
    await expect(card(page).locator('.mrow .nm')).toHaveText(words);
    await expect(card(page).locator('.mrow .chip')).toHaveText(chips);
    await expect(card(page).locator('.mrow .chip.sun')).toHaveCount(2);
    await expect(card(page).locator('.mrow .bi svg')).toHaveCount(2);
    await expect(card(page).locator('p.note')).toHaveText(NOTE);
    for (const [px, grow] of [[17, 1], [23, 1.2]]) {
      await setText(page, px, grow);
      for (const [width, where] of [[390, 'beside'], [360, 'beside'], [320, 'under']]) {
        const at = `${width} wide, text ${grow}`;
        await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
        // a poll: the page draws itself anew for the new width
        await expect.poll(() => rowsAt(page), at).toEqual(chips.map(() => ({ chip: where, wrong: [] })));
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0);
        expect(await smallNote(page), at).toEqual([]);
        await shot(page, `late-${id}-${width}-${grow}`);
      }
    }
  });
}

test('nothing stands out: one line, and no note', async ({ context }) => {
  const phone = await open(context, 'hrv');
  await phone.answerMoved(nothingMoved(TODAY, 'hrv'));
  await expect(card(phone.page)).toHaveText('What moved itNothing stands out.');
  await shot(phone.page, 'nothing');
});

test('it could not be worked out: the page says so, and Try again asks for it again', async ({ context }) => {
  const phone = await open(context, 'steps');
  const { page, moves } = phone;
  await phone.answerMoved({ ok: false, id: 'steps', k: TODAY, rows: [] });
  await expect(page.locator('#app')).toContainText('What moved it could not be worked out.');
  const asked = moves.length;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => moves.length).toBe(asked + 1);
  await phone.answerReading(bodyReading(TODAY, 'steps', DAY));
  await phone.answerMoved(bodyMoved(TODAY, 'steps'));
  await expect(card(page).locator('h2')).toHaveText(PAGES.steps[0]);
});
