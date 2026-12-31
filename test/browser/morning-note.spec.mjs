// The morning note (docs/design/dec29-sleep-causes, section 3, pictures 05, 06 and 07) in WebKit, as the iPhone app runs
// it: asked on Today before the scores show, changed later on the Sleep page, and its switch in Settings. It is
// checked at the usual and the largest text, 1.2 times, on phones 390 and 320 wide. All data here is made up.
import { test, expect, bodyPhone, audit, small as smallAll, tab, takeErrors } from './phone.mjs';
import { sleepMorning } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const at = (hour, minute) => new Date(2030, 0, 15, hour, minute).getTime();
// The bad night of the pictures: asleep at 12:30 AM, awake at 7:25 AM, and a walk after it.
const morning = sleepMorning(TODAY, 'bad');
const DAY = { ...morning.day, workouts: [{ name: 'Walking', load: 2.1, start: at(8, 0), end: at(8, 25) }] };

// the count on the gear is a badge of 14, as on every screen
const small = async page => (await smallAll(page)).filter(found => !/^14\.0 \d$/.test(found));
const note = page => page.locator('#mnote');
const group = (root, name) => root.locator(`[role="group"][aria-label="${name}"]`);
const pick = (root, question, answer) => group(root, question).getByRole('button', { name: answer }).click();
const chosen = root => root.locator('button[aria-pressed="true"]').allTextContents();
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem('fuel.v1') || window.fuelFiles.getItem('fuel.v1')).mornings[k] || null, TODAY);
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png') });
// Stands in for the iPhone's setting: #textsize is what the page reads it from.
async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
// Today at `time` on the made-up morning.
async function openAt(context, time = '08:40') {
  const phone = await bodyPhone(context, { at: `${TODAY}T${time}:00` });
  await phone.answer(DAY);
  await phone.page.evaluate(() => document.fonts.ready);
  return phone;
}
// what the night gave: the three scores, the readings and the week
async function held(page, yes) {
  await expect(page.locator('#app .cell')).toHaveCount(yes ? 0 : 1);
  await expect(page.locator('#app .tcells')).toHaveCount(yes ? 0 : 1);
  await expect(page.locator('#app .tlinks')).toHaveCount(yes ? 0 : 1);
  await expect(page.locator('#myday')).toBeVisible();
  await expect(page.locator('nav button[data-t="today"]')).toBeVisible();
}
// `el` is on the first screen: above the tab bar, with no scroll
async function onFirstScreen(page, el) {
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const box = await el.boundingBox(), bar = await page.locator('nav').boundingBox();
  return box.y >= 0 && box.y + box.height <= bar.y;
}
// Yes and No stand beside their question, or under it
const under = page => note(page).locator('.q.two').evaluateAll(list => list.map(q => q.querySelector('.seg').getBoundingClientRect().top >= q.querySelector('b').getBoundingClientRect().bottom));

test('under 4 hours after waking, Today asks before the scores; three taps and "Show my scores" store it and show them at once', async ({ context }) => {
  const { page } = await openAt(context);
  await expect(note(page)).toContainText('Before your scores');
  await expect(note(page).locator('h2')).toHaveText('How did you wake up?');
  await held(page, true);
  await expect(page.locator('#app')).not.toContainText(/Sleep|ATP|Heart rate variability/);
  expect(await page.locator('h1').count()).toBe(1);
  expect(await chosen(note(page))).toEqual([]); // nothing is chosen at the start
  await expect(page.locator('#app .btn.pri')).toHaveText(['Show my scores']); // the one lime button
  await expect(page.locator('#mnote .badge, nav .badge')).toHaveCount(0); // no badge for the note
  expect(await onFirstScreen(page, note(page).getByRole('button', { name: 'Skip' }))).toBe(true);
  expect(await onFirstScreen(page, note(page).getByRole('button', { name: 'Show my scores' }))).toBe(true); // 390 wide
  expect(await under(page)).toEqual([false, false]);
  expect(await small(page)).toEqual([]);
  expect(await audit(page, '#app', true)).toEqual([]);
  await shot(page, '05-asked');

  await pick(note(page), 'How rested do you feel?', '4');
  await pick(note(page), 'Drinks last night?', 'Yes');
  await pick(note(page), 'Drinks last night?', 'No');
  await pick(note(page), 'Ill today?', 'No');
  expect(await chosen(note(page))).toEqual(['4', 'No', 'No']);
  await held(page, true);
  expect(await page.evaluate(k => S.mornings[k] || null, TODAY)).toBe(null); // nothing is stored before the button
  await shot(page, '05-three-taps');
  // a tap on a chosen answer clears it
  await pick(note(page), 'Ill today?', 'No');
  expect(await chosen(note(page))).toEqual(['4', 'No']);

  await note(page).getByRole('button', { name: 'Show my scores' }).click();
  await expect(note(page)).toHaveCount(0);
  await held(page, false);
  await expect(page.locator('#app .cell')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const saved = await stored(page);
  expect(saved).toEqual({ at: saved.at, rested: 4, drinks: false }); // the open question has no field
  expect(await small(page)).toEqual([]);

  // opened again the same morning, it is not asked again
  await page.reload();
  // WebKit refuses the calls to the phone that a closing page makes
  expect(takeErrors().filter(e => !/window\.prompt is not allowed while unloading/.test(e))).toEqual([]);
  await page.evaluate(day => window.fuelBody(JSON.stringify(day)), DAY);
  await held(page, false);
  await expect(note(page)).toHaveCount(0);
});

for (const [width, height, px, grow] of [[320, 568, 17, 1], [320, 568, 23, 1.2], [390, 844, 23, 1.2]]) {
  // the size is set before the page loads: resized afterwards, WebKit keeps the tab bar where the old height had it
  test.describe(`${width} wide, ${grow === 1 ? 'the usual' : '1.2'} text`, () => {
  test.use({ viewport: { width, height } });
  test('the note: Skip is on the first screen, and one tap shows the scores', async ({ context }) => {
    const { page } = await openAt(context);
    await setText(page, px, grow);
    await held(page, true);
    expect(await onFirstScreen(page, note(page).getByRole('button', { name: 'Skip' })), 'Skip needs no scroll').toBe(true);
    expect(await under(page)).toEqual([true, true]); // Yes and No under their question
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await expect.poll(() => small(page)).toEqual([]);
    expect(await audit(page, '#app', true)).toEqual([]);
    await pick(note(page), 'How rested do you feel?', '4');
    await pick(note(page), 'Drinks last night?', 'No');
    await pick(note(page), 'Ill today?', 'No');
    expect(await chosen(note(page))).toEqual(['4', 'No', 'No']);
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, `07-${width}-${grow === 1 ? 'usual' : 'large'}`);
    await page.screenshot({ path: test.info().outputPath(`07-${width}-${grow === 1 ? 'usual' : 'large'}-whole.png`), fullPage: true });

    await note(page).getByRole('button', { name: 'Skip' }).click();
    await expect(note(page)).toHaveCount(0);
    await held(page, false);
    const saved = await stored(page);
    expect(saved).toEqual({ at: saved.at }); // a skip keeps no answer
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
  });
}

test('while the note waits the rest of the app works; the switch in Settings turns it off and the scores show at once', async ({ context }) => {
  const { page } = await openAt(context);
  await held(page, true);
  await tab(page, 'Foods');
  await expect(page.locator('#ffigs')).toBeVisible();
  await tab(page, 'Today');
  await held(page, true); // still waiting

  await tab(page, 'Settings');
  const sw = page.getByRole('switch', { name: /^Morning note/ });
  await expect(sw).toHaveAttribute('aria-checked', 'true'); // on at first
  await expect(sw).toContainText('Asks how you woke up before your scores show.');
  expect(await audit(page, '#app', true)).toEqual([]);
  await sw.evaluate(el => el.scrollIntoView({ block: 'center' })); // clear of the tab bar, for its picture
  await shot(page, 'settings-switch-on');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(sw).toContainText('Off. Your scores show as mTOR opens.');
  expect(await audit(page, '#app', true)).toEqual([]);
  for (const [width, px, grow] of [[320, 23, 1.2], [390, 17, 1]]) {
    await page.setViewportSize({ width, height: 844 });
    await setText(page, px, grow);
    expect(await audit(page, '#app', true), `${width} wide`).toEqual([]);
  }
  await page.getByRole('button', { name: /Today$/ }).first().click();
  await held(page, false);
  await expect(note(page)).toHaveCount(0);
  expect(await page.evaluate(k => [S.mornings[k] || null, S.settings.morningNote], TODAY)).toEqual([null, false]); // nothing was answered for him
});

test('4 hours after waking the scores show, and the Sleep page adds the note and changes it', async ({ context }) => {
  const phone = await openAt(context, '11:25'), { page } = phone; // he woke at 7:25
  const SIZE = page.viewportSize();
  await held(page, false);
  await expect(note(page)).toHaveCount(0);
  await page.locator('.cell .ccol').first().click();
  await expect.poll(() => phone.sleeps.at(-1)).toBe(TODAY);
  await phone.answerSleep(morning.sleep);
  const card = page.locator('.bcard', { has: page.locator('.micro', { hasText: /^Your morning note$/ }) });
  await expect(card.locator('h2')).toHaveText('No note this morning.');
  // above "How Sleep is worked out"
  expect(await card.evaluate(el => el.nextElementSibling.textContent)).toContain('How Sleep is worked out');
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: test.info().outputPath('06-skipped.png') });

  await card.getByRole('button', { name: 'Add it' }).click();
  const sheet = page.locator('#sheet');
  await expect(sheet.locator('#shttl')).toHaveText('Your morning note');
  await expect(sheet.locator('#shmicro')).toHaveText('Tue, Jan 15');
  expect(await chosen(sheet)).toEqual([]);
  expect(await audit(page, '#sheet', true)).toEqual([]);
  await pick(sheet, 'How rested do you feel?', '2');
  await pick(sheet, 'Drinks last night?', 'Yes');
  expect(await chosen(sheet)).toEqual(['2', 'Yes']);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('body')).not.toHaveClass(/sheet/);
  await expect(card.locator('h2')).toHaveText('Rested 2 of 5. Drinks last night.');
  await expect(card.locator('.rline')).toHaveText('Not answered: ill.');
  const first = await stored(page);
  expect(first).toEqual({ at: first.at, rested: 2, drinks: true });
  await card.screenshot({ path: test.info().outputPath('06-one-open.png') });

  await page.waitForTimeout(500); // the cover that takes the second tap of a double tap, after a sheet closes
  await card.getByRole('button', { name: 'Change it' }).click();
  expect(await chosen(sheet)).toEqual(['2', 'Yes']);
  await pick(sheet, 'How rested do you feel?', '4');
  await pick(sheet, 'Drinks last night?', 'No');
  await pick(sheet, 'Ill today?', 'No');
  expect(await chosen(sheet)).toEqual(['4', 'No', 'No']);
  expect(await audit(page, '#sheet', true)).toEqual([]);
  await shot(page, '06-change-it');
  // the largest text on the narrowest phone
  await page.setViewportSize({ width: 320, height: 568 });
  await setText(page, 23, 1.2);
  expect(await chosen(sheet)).toEqual(['4', 'No', 'No']);
  expect(await audit(page, '#sheet', true)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, '06-change-it-320-large');
  // back at the size the page loaded at before a tap in the sheet: WebKit keeps the sheet where the old height had it
  await page.setViewportSize(SIZE);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(card.locator('h2')).toHaveText('Rested 4 of 5. No drinks last night. Not ill.');
  await expect(card.locator('.rline')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => small(page)).toEqual([]);
  expect(await audit(page, '#app', true)).toEqual([]);
  await card.screenshot({ path: test.info().outputPath('06-answered-320-large.png') });
  await page.setViewportSize(SIZE);
  await setText(page, 17, 1);
  await expect.poll(() => small(page)).toEqual([]);
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: test.info().outputPath('06-answered.png') });
});

for (const [width, height] of [[744, 1133], [1133, 744], [1280, 800]]) {
  test.describe(`${width} by ${height}`, () => {
  test.use({ viewport: { width, height } });
  test('on a wide screen the note is the top of the first column, with My day beside it', async ({ context }) => {
    const { page } = await openAt(context);
    await held(page, true);
    const [card, day] = [await note(page).boundingBox(), await page.locator('.tday').boundingBox()];
    expect(day.x).toBeGreaterThan(card.x + card.width - 1);
    expect(Math.abs(day.y - card.y)).toBeLessThan(2);
    expect(card.width).toBeLessThan(560);
    // every answer is inside the card
    expect(await note(page).evaluate(el => [...el.querySelectorAll('.seg,.btn')].filter(x => x.getBoundingClientRect().right > el.getBoundingClientRect().right - 12).length)).toBe(0);
    expect(await audit(page, '#app', true)).toEqual([]);
    expect(await small(page)).toEqual([]);
    await shot(page, `wide-${width}`);
    await note(page).getByRole('button', { name: 'Skip' }).click();
    await held(page, false);
  });
  });
}
