// The daily burn on days without the watch: the line on Progress, Energy that says how it was worked out, and Today's
// line in place of a reminder. The clock stands at noon on Tuesday 2030-01-15. All data here is made up.
import { test, expect, bodyPhone, setUpPhone, audit, progressScreen, tab, GEAR } from './phone.mjs';
import { bodyDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const VIEW = { width: 390, height: 844 };
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
// 56 days of food and a steady weight, the first 28 with a full burn, so the correction is learned. Then a burn and the hours the watch was worn on the days `hours` answers for
const fill = (page, hours) => page.evaluate(hours => {
  for (let n = 0; n < 56; n++) {
    const k = addDays(today(), -n);
    S.log[k] = { complete: true, entries: [{ id: 'e' + n, slot: 'Lunch', name: 'Test stew', g: 300, kcal: 2700, p: 100, c: 200, f: 80 }] };
    S.weights[k] = 80;
    if (n >= 28) S.health[k] = { active: 1000, resting: 2000 };
    else if (hours[n] != null) S.health[k] = { active: hours[n] < 10 ? 150 : 1000, resting: 2000, watchHours: hours[n] };
  }
  save();
  render();
}, hours);

for (const [name, hours, line, days] of [
  ['watch', n => n === 0 ? null : n === 2 ? 4 : n === 4 ? 0 : 14, 'From your watch, 4 days, corrected.', ['Jan 13Watch worn 4 h, not counted', 'Jan 11Watch not worn, not counted']],
  ['food', n => n < 14 ? null : 14, 'From your food and weight, 28 days. The watch has too few days.', []],
]) {
  test(`Energy says the daily burn is from ${name}`, async ({ context }) => {
    const page = await setUpPhone(context, { viewport: VIEW });
    await fill(page, Array.from({ length: 28 }, (_, n) => hours(n)));
    await progressScreen(page, 'food');
    const energy = page.locator('#energy');
    await expect(energy.locator('#burnfrom')).toHaveText(line);
    await expect(energy.locator('.hero')).toHaveText('2,700kcal');
    await expect(energy.locator('.kv', { hasText: 'not counted' })).toHaveText(days);
    expect(await audit(page, '#app')).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shot(page, 'energy-' + name);
  });
}

test('Today says there is no watch data for a day Health had nothing for, and does not count it on the gear', async ({ context }) => {
  const { page, answer } = await bodyPhone(context);
  await page.setViewportSize(VIEW);
  await fill(page, Array.from({ length: 28 }, (_, n) => n < 2 ? null : 14));
  await answer(bodyDay(TODAY));
  const line = page.locator('#app').getByText('No watch data for Mon.'), gear = page.getByRole('button', { name: GEAR });
  await page.evaluate(() => { S.meta.lastBackup = Date.now(); S.targets.p = 180; delete S.healthRead; render(); }); // own targets: no line for starting numbers
  await expect(gear.locator('.badge')).toHaveText('1');
  await expect(line).toHaveCount(0);
  await page.evaluate(() => { S.healthRead = { at: Date.now() }; render(); });
  await expect(gear.locator('.badge')).toHaveCount(0);
  await expect(line).toBeVisible();
  expect(await audit(page, '#app')).toEqual([]);
  await shot(page, 'today-no-watch');
  await tab(page, 'Settings');
  await expect(page.locator('#app')).not.toContainText('Missing from Health');
});
