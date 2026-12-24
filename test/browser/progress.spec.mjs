// Progress on one page and Sets per muscle (docs/today-health.md), at the width of the approved picture. All made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, progressScreen } from './phone.mjs';

const PROGRAM = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
const MUSCLES = { Attic: 8, Cellar: 12, Porch: 17, Shed: 0 };
const SUN = 'rgb(255, 199, 54)', LIME = 'rgb(198, 244, 50)', CORAL = 'rgb(255, 107, 94)';

// A Friday at noon, with this week's ticked sets for four made-up muscles and an aim of 10 to 16.
async function phone(context, volume = { low: 10, high: 16 }) {
  const page = await setUpPhone(context, { at: '2030-01-18T12:00:00' });
  await page.setViewportSize({ width: 390, height: 844 });
  const program = structuredClone(PROGRAM);
  program.volume = { ...volume, muscles: Object.keys(MUSCLES) };
  for (const m of Object.keys(MUSCLES)) program.exercises['made-' + m] = { name: 'Made-up ' + m, muscles: [m] };
  await page.evaluate(({ text, muscles }) => {
    addProgram(readProgram(text));
    const b = S.training.blocks['made-up-a'];
    Object.entries(muscles).forEach(([m, n], day) => {
      for (let i = 0; i < n; i++) b.sets.push({ block: 'made-up-a', cycle: 0, day, slot: 9, set: i, exercise: 'made-' + m, name: m, weight: 10, reps: 9, done: true, date: '2030-01-15' });
    });
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, { text: JSON.stringify(program), muscles: MUSCLES });
  return page;
}
const rows = page => page.locator('#app .mus');
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
// Where the fill and the dashed aim end, as parts of the bar.
const bar = row => row.locator('.mbar').evaluate(el => {
  const all = el.getBoundingClientRect(), at = e => e && (e.getBoundingClientRect().right - all.left) / all.width;
  return { fill: at(el.querySelector('i')), aim: at(el.querySelector('b')) };
});

test('the card shows the first three muscles, and its last row opens all of them', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Progress');
  await expect(page.locator('#app h2')).toHaveText(['This week', 'Sets per muscle', 'Last 28 days']);
  await expect(page.locator('#muscles h3')).toHaveText('2 muscles are short');
  await expect(rows(page)).toHaveCount(3);
  expect(await fits(page)).toBe(true);

  await progressScreen(page, 'muscles');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sets per muscle');
  expect((await page.getByRole('heading', { level: 1 }).boundingBox()).height).toBeLessThan(40); // one line, as drawn
  await expect(rows(page).locator('.chip')).toHaveText(['Short', 'On target', 'High', 'Short']);
  for (const [i, colour] of [SUN, LIME, CORAL, SUN].entries()) await expect(rows(page).nth(i).locator('.chip')).toHaveCSS('background-color', colour);
  await expect(rows(page).locator('p.mu')).toHaveText(['Short by 2. Last trained Tue.', 'Last trained Tue.', '1 over. Last trained Tue.', 'Short by 10. Not trained yet.']);
  // the bar runs to 20 sets: the fill to what was done, the dashed box to the top of the aim
  const { fill, aim } = await bar(rows(page).first());
  expect(fill).toBeCloseTo(0.4, 1);
  expect(aim).toBeCloseTo(0.8, 1);
  await expect(rows(page).nth(3).locator('.mbar i')).toHaveCount(0);
  expect(await fits(page)).toBe(true);

  await page.getByRole('button', { name: 'Back to Progress' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Progress');
});

test('with no top in the file the aim reads “or more” and its box runs to the end of the bar', async ({ context }) => {
  const page = await phone(context, { low: 10 });
  await progressScreen(page, 'muscles');
  await expect(rows(page).nth(2)).toContainText('17 sets, aim 10 or more');
  await expect(rows(page).locator('.chip')).toHaveText(['Short', 'On target', 'On target', 'Short']);
  expect((await bar(rows(page).first())).aim).toBeCloseTo(1, 1);
});

test('everything you tap on Progress is 44 points or more, and every word 16 px but the chips', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Progress');
  const small = () => page.evaluate(() => ({
    taps: [...document.querySelectorAll('#app button')].filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent.trim()),
    words: [...document.querySelectorAll('#app *')].filter(e => !e.closest('.chip,svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
      && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.textContent.trim()),
  }));
  expect(await small()).toEqual({ taps: [], words: [] });
  await progressScreen(page, 'muscles');
  expect(await small()).toEqual({ taps: [], words: [] });
});
