// What VoiceOver needs of the page: the picked tab is said, and the focus stays on the button that was used, or starts a
// sheet at its title. Only a real browser moves the focus. All made up.
import { test, expect, setUpPhone, tab, plus, fill, progressScreen } from './phone.mjs';

async function phone(context) {
  const page = await setUpPhone(context);
  await fill(page, '2030-01-15');
  return page;
}
// What has the focus, and whether it is outlined. The app moves the focus after a touch with no outline.
const focused = page => page.evaluate(() => {
  const el = document.activeElement;
  return { says: el.getAttribute('aria-label') || el.textContent.trim(), outline: getComputedStyle(el).outlineStyle };
});
const quietly = says => ({ says, outline: 'none' });

test('the tab bar says which screen is open', async ({ context }) => {
  const page = await phone(context);
  const pressed = () => page.locator('nav button[aria-pressed="true"]');
  await expect(pressed()).toHaveText('Foods'); // the website has no Today
  await tab(page, 'Progress');
  await expect(pressed()).toHaveText('Progress');
});

test('after a redraw the button that was tapped has the focus again, without an outline', async ({ context }) => {
  const page = await phone(context);
  await progressScreen(page, 'weight');
  const all = page.getByRole('button', { name: 'All', exact: true });
  await all.click();
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(all).toBeFocused();
  expect(await focused(page)).toEqual(quietly('All'));
  await page.evaluate(() => render()); // an answer from the phone redraws later
  await expect(all).toBeFocused();
  expect(await focused(page)).toEqual(quietly('All'));
});

test('a sheet starts at its title, keeps the place when it redraws, and gives it back when it closes', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Foods');
  await plus(page).click();
  const title = page.locator('#shttl');
  await expect(title).toBeFocused();
  expect(await focused(page)).toEqual(quietly('Add'));

  await page.locator('#arows').getByRole('button', { name: /^Food for / }).click();
  await expect(title).toHaveText('Log a meal');
  await expect(title).toBeFocused();
  const meals = page.locator('#sheet').getByRole('button', { name: 'Meals', exact: true });
  await meals.click();
  await expect(meals).toHaveAttribute('aria-pressed', 'true');
  await expect(meals).toBeFocused();

  await page.locator('#sheet').getByRole('button', { name: 'Close' }).click();
  await expect(plus(page)).toBeFocused();
  expect(await focused(page)).toEqual(quietly('Add'));
});

test('a new unit is said as picked, and its button is the same one as before', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Foods');
  await plus(page).click();
  await page.locator('#arows').getByRole('button', { name: /^Food for / }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Foods', exact: true }).click();
  await page.locator('#plist [data-a="pickFood"]').first().click();
  const ounces = await page.getByRole('button', { name: 'Ounces' }).elementHandle();
  await ounces.click();
  expect(await ounces.evaluate(el => [el.isConnected, el.getAttribute('aria-pressed')])).toEqual([true, 'true']);
  await expect(page.getByRole('button', { name: 'Grams' })).toHaveAttribute('aria-pressed', 'false');
});

test('a message is said inside an open sheet too, as nothing behind the sheet is read', async ({ context }) => {
  const page = await phone(context);
  await plus(page).click();
  await page.evaluate(() => toast('Made-up message'));
  await expect(page.locator('#sheet').getByRole('status')).toHaveText('Made-up message');
});

test('a keyboard keeps its outline on the button it used', async ({ context }) => {
  const page = await phone(context);
  await progressScreen(page, 'weight');
  const all = page.getByRole('button', { name: 'All', exact: true });
  await all.focus();
  await page.keyboard.press('Enter');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(all).toBeFocused();
  expect((await focused(page)).outline).toBe('solid');
});
