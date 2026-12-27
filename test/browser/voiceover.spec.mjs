// What VoiceOver needs of the page: the picked tab is said, and the focus stays on the button that was used, or starts a
// sheet at its title. Only a real browser moves the focus. All made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, plus, fill, progressScreen } from './phone.mjs';
import { more, sheetOf, fromDay } from './train-page.mjs';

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

// Train on the made-up program, with the two exercises of its first day apart: Wobble press, then Teapot row.
async function onTrain(context) {
  const page = await setUpPhone(context);
  const program = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
  delete program.plans.usual[0].slots[1].superset;
  await page.evaluate(file => {
    addProgram(readProgram(file));
    setNote('wobble-press', 'Made-up note');
    save();
  }, JSON.stringify(program));
  await tab(page, 'Train');
  return page;
}

test('a move in an exercise’s sheet is said there, and one that reaches the top starts the sheet at its title', async ({ context }) => {
  const page = await onTrain(context);
  const said = await page.locator('#shsaid').elementHandle(); // the status is there before a sheet, and is never rebuilt
  await more(page, 'Teapot row', 'Move up or down');
  const up = sheetOf(page).getByRole('button', { name: 'Move up', exact: true });
  await up.click();
  await expect(up).toBeDisabled();
  await expect(sheetOf(page).getByRole('status')).toHaveText('Order changed');
  expect(await said.evaluate(el => [el.isConnected, el.textContent])).toEqual([true, 'Order changed']);
  await expect(page.locator('#shttl')).toBeFocused();
});

test('rest time changed in the sheet in focus mode keeps the focus in the sheet', async ({ context }) => {
  const page = await onTrain(context);
  await fromDay(page, /^Focus/);
  await page.getByRole('button', { name: /^Your note/ }).click(); // the card behind has the same rest buttons
  await sheetOf(page).getByRole('button', { name: /^Rest time/ }).click();
  const longer = sheetOf(page).getByRole('button', { name: 'Longer rest time, Wobble press' });
  await longer.click();
  await expect(longer).toBeFocused();
  await sheetOf(page).getByRole('button', { name: 'Use program time' }).click();
  await expect(sheetOf(page).getByRole('status')).toHaveText('Using program rest time');
  await expect(page.locator('#shttl')).toBeFocused();
});

test('on a screen, a button that stops working hands the focus to the one beside it', async ({ context }) => {
  const page = await onTrain(context);
  await fromDay(page, /^Focus/);
  await page.getByRole('button', { name: 'Next', exact: true }).click(); // to the last exercise
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeFocused();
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
