// Two rules of the approved screens that hold on every screen, so no one screen's test covers them: one lime button
// at most (reading rule 6 in docs/look.md), and no food on Today in any state (docs/today-health.md, "Today").
// All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, tab, fill, savedFoods, progressScreen, GEAR } from './phone.mjs';
import { bodyDay, emptyDay, learningDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');

// Buttons filled lime on the screen, without the plus and without a done set's tick, which shows a state.
const lime = page => page.locator('#app button:visible').evaluateAll(all => all
  .filter(b => getComputedStyle(b).backgroundColor === 'rgb(198, 244, 50)' && b.getAttribute('aria-pressed') !== 'true')
  .map(b => b.textContent.trim()));

async function open(context, options) {
  const phone = await bodyPhone(context, options);
  await phone.page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  await fill(phone.page, TODAY);
  await phone.page.evaluate(() => document.querySelector('#toast').classList.remove('on'));
  return phone;
}

test('no screen has more than one lime button', async ({ context }) => {
  const { page, answer } = await open(context);
  await answer(bodyDay(TODAY));
  const check = async name => expect((await lime(page)).length, `${name}: ${await lime(page)}`).toBeLessThanOrEqual(1);
  await check('Today');
  await tab(page, 'Foods');
  await check('Foods');
  await savedFoods(page);
  await check('Saved foods');
  await tab(page, 'Train');
  await check('Train');
  await tab(page, 'Progress');
  await check('Progress');
  for (const name of ['muscles', 'weight', 'food', 'lift']) {
    await progressScreen(page, name);
    await check(name);
  }
  await tab(page, 'Settings');
  await check('Settings');
  for (const name of ['targets', 'profile', 'health', 'chat', 'usda', 'training', 'backup', 'bring']) {
    await page.evaluate(sp => { ui.sp = sp; render(); }, name);
    await check(name);
  }
});

test('food is on Foods, and Today shows none of it in any state', async ({ context }) => {
  const { page, answer } = await open(context);
  const FOOD = /kcal left|protein|Breakfast|Lunch|Snacks|Dinner|Oats|Chicken/;
  const days = {
    morning: bodyDay(TODAY),
    'a rest band': bodyDay(TODAY, { ready: 30, band: 'Rest' }),
    learning: learningDay(TODAY),
    'no readings': emptyDay(TODAY),
    'a day that failed': { ok: false, k: TODAY },
  };
  for (const [name, day] of Object.entries(days)) {
    await answer(day);
    await expect(page.locator('#app'), name).not.toContainText(FOOD);
  }
  await page.getByRole('button', { name: GEAR }).waitFor();
  await tab(page, 'Foods');
  await expect(page.locator('#app')).toContainText('kcal left');
  await expect(page.locator('#app')).toContainText('Breakfast');
});
