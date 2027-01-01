// The Sleep page (docs/today-pages.md, build task 5) in WebKit, as the iPhone app runs it: a full night, a night with no
// stages and no night, and the ways that lead to it. All data here is made up.
import { test, expect, bodyPhone } from './phone.mjs';
import { bodyMoved, bodySleep, nothingMoved, sleepDay, sleepMorning } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const title = page => page.getByRole('heading', { level: 1 });
const headings = page => page.locator('#app .bcard h2').allTextContents();
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
// Text under 16 that is not a unit or a chip, and buttons under 44.
const small = page => page.evaluate(() => {
  const found = [], walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.closest('.u,.chip,.sr,.tip,.bit,.tor')) continue;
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

async function openToday(context, day = sleepDay(TODAY), rows) {
  if (rows) await context.addInitScript(list => localStorage.setItem('fuel.body.rows', list), JSON.stringify(rows));
  const phone = await bodyPhone(context);
  await phone.answer(day);
  await phone.page.evaluate(() => document.fonts.ready);
  return phone;
}
async function answer(phone, day = sleepDay(TODAY), more) {
  await expect.poll(() => phone.sleeps.at(-1)).toBe(day.k);
  await phone.answerSleep(bodySleep(day.k, day, more));
}
// Opens the page from the drawing and answers it.
async function open(context, day = sleepDay(TODAY), more) {
  const phone = await openToday(context, day);
  await phone.page.locator('.cell .ccol').first().click();
  await answer(phone, day, more);
  return phone;
}
// the widths the site rules name for a phone and the narrowest one the app is used at
async function fits(page) {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await sideways(page), `${width} wide`).toBeLessThanOrEqual(0);
  }
}

test('a full night: the Sleep cell, what cost most, the points that add up, the night, the need, the nights and the bedtime', async ({ context }) => {
  const { page } = await open(context);
  await expect(title(page)).toHaveText('Sleep');
  expect(await page.locator('h1').count()).toBe(1);
  await expect(page.locator('.sleephero')).toContainText('6:48 asleep. You needed 8:00.');
  await expect(page.locator('.sleephero svg')).toHaveAttribute('aria-label', 'Sleep 62 of 100');
  expect(await headings(page)).toEqual([
    'Too little sleep, then time awake.', '11:20 PM to 7:09 AM, awake for 1:01 of it.', 'Yesterday’s Load and the night before added 50 minutes.',
    'Under 7:10 asleep on 3 of the last 7 nights.', 'Be asleep by 10:45 PM tonight.', 'No note this morning.',
  ]);
  const points = await page.locator('.sphead span b').allTextContents();
  expect(points.map(Number).reduce((a, b) => a - b)).toBe(62); // the other two take away
  await expect(page.locator('.pts')).toHaveCount(1);
  await expect(page.locator('.stage i')).toHaveCount(4);
  await expect(page.locator('.rchart rect.bar')).toHaveCount(7);
  await expect(page.locator('.rchart text.v')).toHaveText(['7:24', '7:06', '6:18', '7:25', '7:30', '7:20', '6:48']);
  await expect(page.locator('#app .btn.pri')).toHaveCount(0); // no lime button
  expect(await small(page)).toEqual([]);
  await fits(page);
  await shot(page, 'full-night');
});

// docs/three-cells.md, "The charts of Sleep and Load": blue under a cell of any colour
for (const [night, score, cell] of [['good', 80, 'rgb(143, 177, 255)'], ['medium', 62, 'rgb(143, 177, 255)'], ['bad', 28, 'rgb(255, 59, 82)']]) {
  test(`the charts of Sleep are blue on a ${night} night`, async ({ context }) => {
    const blue = 'rgb(143, 177, 255)';
    const { page } = await open(context, sleepDay(TODAY, { sleep: score }));
    await expect(page.locator('.sleephero .lit')).toHaveCSS('fill', cell);
    const bars = page.locator('.rchart rect.bar'), fills = () => bars.evaluateAll(all => all.map(b => getComputedStyle(b).fill));
    expect(await fills()).toEqual(Array(7).fill(blue));
    await adds(page).locator('summary').click();
    await expect(page.locator('.pts i')).toHaveCSS('background-color', blue);
    await shot(page, `charts-${night}`);
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    await expect(bars).toHaveCount(30);
    expect(await fills()).toEqual(Array(30).fill(blue));
  });
}

// docs/design/dec29-sleep-causes, section 1, pictures 01, 02 and 07: "What cost you most", the closed row under it
// and the heart line, on a bad, an ordinary and a good night.
const cost = page => page.locator('.bcard', { has: page.locator('.micro', { hasText: /^What cost you most$/ }) });
const adds = page => page.locator('details[data-fold="adds"]');
async function openMorning(context, name, more) {
  const m = sleepMorning(TODAY, name, more), phone = await openToday(context, m.day);
  await phone.page.locator('.cell .ccol').first().click();
  await expect.poll(() => phone.sleeps.at(-1)).toBe(TODAY);
  await phone.answerSleep(m.sleep);
  return phone;
}
// Stands in for the iPhone's setting: #textsize is what the page reads it from.
async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
// What is wrong with a row of the card: wider than the card, words squeezed or under the points or the icon.
const rowsWrong = page => cost(page).evaluate(el => [...el.querySelectorAll('.mrow')].flatMap(row => {
  const [box, icon, words] = [el, row.querySelector('.bi'), row.querySelector('.nm')].map(x => x.getBoundingClientRect());
  const points = row.querySelector('.val'), right = points && points.getBoundingClientRect(), wrong = [];
  if (words.right > box.right - 15 || right && right.right > box.right - 15) wrong.push('wider than the card');
  if (words.width < 110) wrong.push(`words ${Math.round(words.width)} wide`);
  if (right && words.right > right.left) wrong.push('the words lie on the points');
  if (words.left < icon.right) wrong.push('the words lie on the icon');
  // the number and its unit are one over the other, and never broken
  if (points && points.querySelector('.u').getBoundingClientRect().top < points.querySelector('b').getBoundingClientRect().bottom - 2) wrong.push('the unit is beside its number');
  return wrong.map(w => `${w}: ${row.textContent}`);
}));
const MORNINGS = {
  bad: { title: 'Too little sleep, then a late bedtime.', score: 45, line: [],
    rows: ['Short of what you neededBy 1:55. Yesterday was hard, so you needed 8:10.34 points', 'LateAsleep at 12:30 AM, 1:20 after your usual.8 points',
      'Your heart took long to settle2:10 to reach its low. Your usual is 50 minutes.'] },
  ordinary: { title: 'Too little sleep.', score: 80, line: [], rows: ['Short of what you neededBy 45 minutes. You needed 7:35.18 points'] },
  good: { title: 'Nothing cost you much.', score: 96, line: ['7:25 asleep of 7:35, on time, 12 minutes awake.'], rows: [] },
};
for (const [name, its] of Object.entries(MORNINGS)) {
  test(`what cost you most, a ${name} night: as drawn, at 390 and 360 wide, and at 320 wide with the largest text`, async ({ context }) => {
    const phone = await openMorning(context, name), { page } = phone;
    await expect(cost(page).locator('h2')).toHaveText(its.title);
    await expect(cost(page).locator('p.rline')).toHaveText(its.line);
    await expect(cost(page).locator('.mrow')).toHaveText(its.rows);
    await expect(cost(page).locator('.mrow .bi svg')).toHaveCount(its.rows.length);
    await expect(cost(page).locator('.chip')).toHaveCount(0); // points, never a chip
    // it takes the place of "What made 45": the first card under the bean, with the parts closed in the row under it
    await expect(page.locator('#app .bcard').first().locator('.micro').first()).toHaveText('What cost you most');
    await expect(page.locator('#app').getByText(/^What made/)).toHaveCount(0);
    await expect(adds(page).locator('summary')).toHaveText(`How ${its.score} adds up`);
    await expect(adds(page)).not.toHaveAttribute('open');
    await expect(adds(page).locator('.spart').first()).toBeHidden();
    if (name === 'bad') { // the heart line: under its own heading, with no points
      await expect(cost(page).locator('.also')).toHaveText('Also last night, not in the score');
      await expect(cost(page).locator('.also + .mrow .val')).toHaveCount(0);
      await expect(cost(page).locator('.mrow .val')).toHaveText(['34 points', '8 points']);
    } else await expect(cost(page).locator('.also')).toHaveCount(0);
    // "What moved it" has no bedtime row, and no card at all when no row is left
    await phone.answerMoved(nothingMoved(TODAY, 'sleep'));
    await expect(page.locator('#app')).not.toContainText('Nothing stands out.');
    await expect(page.locator('#app .micro', { hasText: /^What moved it$/ })).toHaveCount(0);
    await phone.answerMoved(bodyMoved(TODAY, 'sleep'));
    await expect(page.locator('.bcard', { has: page.locator('.micro', { hasText: /^What moved it$/ }) }).locator('.mrow')).toHaveCount(1);
    expect(await small(page)).toEqual([]);
    expect(await rowsWrong(page)).toEqual([]);
    await fits(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, `cost-${name}`);
    await expect(() => cost(page).screenshot({ path: test.info().outputPath(`cost-${name}-card.png`), timeout: 2000 })).toPass(); // as below: the page may draw itself anew

    // a tap opens the parts, and they add up to the score
    await adds(page).locator('summary').click();
    await expect(adds(page).locator('.spart')).toHaveCount(3);
    await expect(adds(page).locator('.spart').first()).toBeVisible();
    const points = await adds(page).locator('.sphead span b').allTextContents();
    expect(points.map(Number).reduce((a, b) => a - b)).toBe(its.score);
    expect((await adds(page).locator('summary').boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await small(page)).toEqual([]);
    await page.setViewportSize({ width: 390, height: 1400 }); // tall, so that the tab bar is not over the row in its picture
    await expect(() => adds(page).screenshot({ path: test.info().outputPath(`cost-${name}-open.png`), animations: 'disabled', timeout: 2000 })).toPass();

    // the narrowest phone and the largest text
    for (const [width, px, grow] of [[320, 17, 1], [320, 23, 1.2], [390, 23, 1.2]]) {
      await page.setViewportSize({ width, height: 1400 }); // tall, so that the tab bar is not over the card in its picture
      await setText(page, px, grow);
      await expect(adds(page)).toHaveAttribute('open', ''); // it stays open through a new drawing
      expect(await sideways(page), `${width} wide, ${grow}`).toBeLessThanOrEqual(0);
      await expect.poll(() => rowsWrong(page), `${width} wide, ${grow}`).toEqual([]);
      await expect.poll(() => small(page), `${width} wide, ${grow}`).toEqual([]); // a poll: the chart is drawn anew for the new width
      // the page may still draw itself anew for the new width or text size, which takes the card away under the picture
      await expect(() => cost(page).screenshot({ path: test.info().outputPath(`cost-${name}-${width}-${grow === 1 ? 'usual' : 'large'}.png`), timeout: 2000 })).toPass();
    }
  });
}

test('the heart line can show on a good night, and a cause this page has no words for has no row', async ({ context }) => {
  const phone = await openMorning(context, 'good', { also: [{ id: 'heart', minutes: 130, usual: 50 }] }), { page } = phone;
  await expect(cost(page).locator('h2')).toHaveText('Nothing cost you much.');
  await expect(cost(page).locator('.mrow')).toHaveText(['Your heart took long to settle2:10 to reach its low. Your usual is 50 minutes.']);
  expect(await small(page)).toEqual([]);
  await cost(page).screenshot({ path: test.info().outputPath('cost-good-heart-card.png') });
  const other = sleepMorning(TODAY, 'bad', { costs: [{ id: 'wakeups', points: 40 }, { id: 'late', points: 8 }], also: [{ id: 'drinks' }] });
  await phone.answer(other.day);
  await phone.answerSleep(other.sleep);
  await expect(cost(page).locator('h2')).toHaveText('A late bedtime.');
  await expect(cost(page).locator('.mrow')).toHaveText(['LateAsleep at 12:30 AM, 1:20 after your usual.8 points']);
  await expect(cost(page).locator('.also')).toHaveCount(0);
});

test('Month and 6 months, with a finger on the chart', async ({ context }) => {
  const { page } = await open(context);
  for (const [span, marks, name] of [['Month', 30, 'month'], ['6 months', 26, 'half']]) {
    await page.getByRole('button', { name: span, exact: true }).click();
    await expect(page.locator('.rchart rect.bar')).toHaveCount(marks);
    expect(await small(page)).toEqual([]);
    const chart = page.locator('#readingchart svg');
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('#readingchart .tip')).toContainText(' h');
    await shot(page, name);
  }
});

test('the stage rows keep their columns at 320 wide and 1.2 text', async ({ context }) => {
  const stages = { deep: 3600, core: 14400, rem: 7200, awake: 3600 };
  const phone = await open(context, sleepDay(TODAY), { stages }), { page } = phone;
  await page.setViewportSize({ width: 320, height: 693 });
  await page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '23px'; });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe('1.2');
  // per row: the lines each text takes, what is cut, and where the two values end
  const rows = () => page.locator('.srow').evaluateAll(list => list.map(row => {
    const texts = [row.querySelector(':scope>span'), ...row.querySelectorAll('b span'), row.querySelector('small')];
    const lines = el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter(x => x.width > 20).map(x => Math.round(x.top))).size; };
    return { lines: texts.map(lines), cut: row.scrollWidth > row.clientWidth, ends: texts.slice(1).map(el => Math.round(el.getBoundingClientRect().right)),
      beside: texts[0].getBoundingClientRect().bottom > texts[1].getBoundingClientRect().top,
      under: texts[3].getBoundingClientRect().top >= texts[2].getBoundingClientRect().bottom - 1, size: parseFloat(getComputedStyle(texts[3]).fontSize) };
  }));
  const four = await rows();
  expect(four.map(r => r.lines)).toEqual(Array(4).fill([1, 1, 1, 1]));
  expect(four.map(r => r.cut || !r.beside)).toEqual(Array(4).fill(false));
  expect(new Set(four.map(r => String(r.ends))).size).toBe(1);
  await expect(page.locator('.srow b')).toHaveText(['1:00 h 13%', '4:00 h 50%', '2:00 h 25%', '1:00 h 12%']);
  // the usual is a line of its own under the two, ends where they end, and is no smaller than the text of the page
  expect(four.map(r => r.under && r.size >= 16)).toEqual(Array(4).fill(true));
  await expect(page.locator('.srow small')).toHaveText(['usual 15%', 'usual 53%', 'usual 24%', 'well above usual 8%']);
  await expect(page.locator('.srow').first()).toMatchAriaSnapshot('- text: Deep 1:00 h 13% usual 15%'); // VoiceOver reads all three
  await expect(page.locator('.srow').last()).toMatchAriaSnapshot('- text: Awake 1:00 h 12% well above usual 8%');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.locator('.stage.night').locator('..').screenshot({ path: test.info().outputPath('stages-320-large.png') });

  // the longest name has no room beside them: they go under it, in the same columns
  await phone.answerSleep(bodySleep(TODAY, sleepDay(TODAY), { stages: { ...stages, other: 60 } }));
  const five = await rows();
  expect(five.map(r => r.lines)).toEqual(Array(5).fill([1, 1, 1, 1]));
  expect(five.map(r => r.cut)).toEqual(Array(5).fill(false));
  expect(new Set(five.map(r => String(r.ends))).size).toBe(1);
  await expect(page.locator('.srow b').nth(3)).toHaveText('0:01 h <1%');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.locator('.stage.night').locator('..').screenshot({ path: test.info().outputPath('stages-320-large-no-stage.png') });
});

test('a night with no stages has no card for them', async ({ context }) => {
  const { page } = await open(context, sleepDay(TODAY), { stages: undefined });
  await expect(page.locator('.stage')).toHaveCount(0);
  expect(await headings(page)).toEqual([
    'Too little sleep, then time awake.', 'Yesterday’s Load and the night before added 50 minutes.', 'Under 7:10 asleep on 3 of the last 7 nights.',
    'Be asleep by 10:45 PM tonight.', 'No note this morning.',
  ]);
  expect(await small(page)).toEqual([]);
  await fits(page);
  await shot(page, 'no-stages');
});

test('no night: two dashes, why, the nights before and what to do', async ({ context }) => {
  const day = sleepDay(TODAY, { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined, ready: undefined, band: undefined });
  const { page } = await open(context, day);
  await expect(page.locator('.sleephero')).toContainText('No sleep was recorded last night.');
  await expect(page.locator('.sleephero svg text')).toHaveText('--');
  expect(await headings(page)).toEqual(['No night to add. The six nights before are below.', 'Wear your watch tonight.']);
  await expect(page.locator('.rchart rect.bar')).toHaveCount(6);
  expect(await small(page)).toEqual([]);
  await fits(page);
  await shot(page, 'no-night');
});

test('the drawing, hours of sleep and the Sleep bar on ATP all open it, and the way back returns', async ({ context }) => {
  const phone = await openToday(context, sleepDay(TODAY), ['asleep']);
  const { page } = phone;
  const place = () => page.evaluate(() => Math.round(scrollY));
  for (const card of [page.locator('.cell .ccol').first(), page.locator('.hread[data-id="sleep"]')]) {
    await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const at = await place();
    await card.click();
    await answer(phone);
    await expect(title(page)).toHaveText('Sleep');
    await page.getByRole('button', { name: 'Back to Today' }).click();
    await expect(title(page)).toHaveText('Today');
    expect(await place()).toBe(at);
  }
  await page.locator('.cell .ccol').nth(1).click(); // ATP
  const bar = page.getByRole('button', { name: /Open Sleep$/ });
  await bar.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const at = await place();
  await shot(page, 'atp-sleep-bar');
  await bar.click();
  await answer(phone);
  await expect(title(page)).toHaveText('Sleep');
  await page.getByRole('button', { name: 'Back to ATP' }).click();
  await expect(title(page)).toHaveText('ATP');
  expect(await place()).toBe(at);
});
