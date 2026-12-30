// The Sleep page (docs/today-pages.md, build task 5) in WebKit, as the iPhone app runs it: a full night, a night with no
// stages and no night, and the ways that lead to it. All data here is made up.
import { test, expect, bodyPhone } from './phone.mjs';
import { bodySleep, sleepDay } from './made-up-body.mjs';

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

test('a full night: the bean, the points that add up, the night, the need, the nights and the bedtime', async ({ context }) => {
  const { page } = await open(context);
  await expect(title(page)).toHaveText('Sleep');
  expect(await page.locator('h1').count()).toBe(1);
  await expect(page.locator('.sleephero')).toContainText('6:48 asleep. You needed 8:00.');
  await expect(page.locator('.sleephero svg')).toHaveAttribute('aria-label', 'Sleep 62 of 100');
  expect(await headings(page)).toEqual([
    'Hours cost the most: 1:12 short.', '11:20 PM to 7:09 AM, awake for 1:01 of it.', 'Yesterday’s Load and the night before added 50 minutes.',
    'Under 7:10 asleep on 3 of the last 7 nights.', 'Be asleep by 10:45 PM tonight.',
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
    'Hours cost the most: 1:12 short.', 'Yesterday’s Load and the night before added 50 minutes.', 'Under 7:10 asleep on 3 of the last 7 nights.',
    'Be asleep by 10:45 PM tonight.',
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
