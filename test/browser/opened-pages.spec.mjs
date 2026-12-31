// One title size and one Back (docs/look.md): a tab's title is 40, and every page you open has the round Back at the
// left with its title at 28 beside it. Settings and its pages too. In WebKit, as the iPhone app runs them.
// All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, tab, progressScreen } from './phone.mjs';
import { bodyDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');

// The head of the screen as drawn now: the title, and the Back before it when there is one.
const head = page => page.evaluate(() => {
  const titles = [...document.querySelectorAll('#app h1')], h1 = titles[0], t = h1.getBoundingClientRect();
  const el = h1.closest('.readytop')?.querySelector('button'), b = el?.getBoundingClientRect();
  return {
    titles: titles.length, title: h1.textContent, size: parseFloat(getComputedStyle(h1).fontSize),
    back: el && {
      name: el.getAttribute('aria-label'), round: el.matches('.btn.round') && !el.textContent.trim(), w: b.width, h: b.height,
      before: b.right <= t.left, beside: b.top < t.bottom && t.top < b.bottom, first: !el.closest('.readytop').previousElementSibling,
    },
    sideways: document.documentElement.scrollWidth - innerWidth,
  };
});

async function opened(page, title, backTo) {
  await expect(page.getByRole('heading', { level: 1 }), title).toHaveText(title);
  const h = await head(page);
  expect(h, title).toMatchObject({ titles: 1, size: 28, sideways: 0 });
  expect(h.back, title).toEqual({ name: 'Back to ' + backTo, round: true, w: 44, h: 44, before: true, beside: true, first: true });
}

async function aTab(page, name, title = name) {
  await tab(page, name);
  await expect(page.getByRole('heading', { level: 1 }), name).toHaveText(title);
  expect(await head(page), name).toMatchObject({ titles: 1, size: 40, back: undefined });
}

test('a tab’s title is 40; every page you open has the round Back and its title at 28', async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('fuel.body.rows', JSON.stringify(['hrv', 'resting'])));
  const phone = await bodyPhone(context), { page } = phone;
  await page.evaluate(text => { addProgram(readProgram(text)); document.querySelector('#toast').classList.remove('on'); render(); }, PROGRAM);
  await phone.answer(bodyDay(TODAY));
  await page.evaluate(() => document.fonts.ready);
  const back = name => page.getByRole('button', { name: 'Back to ' + name, exact: true }).click();

  await aTab(page, 'Today');
  for (const [find, title] of [
    [page.locator('.cell .ccol').nth(0), 'Sleep'], [page.locator('.cell .ccol').nth(1), 'ATP'], [page.locator('.cell .ccol').nth(2), 'Load'],
    [page.locator('.hread[data-id="hrv"]'), 'Heart rate variability'], [page.locator('.tlinks [data-a="bodyWeekOpen"]'), 'Last 7 days'],
  ]) {
    await find.click();
    await opened(page, title, 'Today');
    await back('Today');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Today');
  }

  await tab(page, 'Settings');
  await opened(page, 'Settings', 'Today');
  const rows = page.locator('#app button.row[data-a="sp"]'), count = await rows.count();
  expect(count).toBeGreaterThan(5);
  for (let i = 0; i < count; i++) {
    const name = await rows.nth(i).evaluate(row => SP[row.dataset.p][0]);
    await rows.nth(i).click();
    await opened(page, name, 'Settings');
    await back('Settings');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  }
  await back('Today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Today');

  await aTab(page, 'Foods');
  await aTab(page, 'Train', /./);
  await aTab(page, 'Progress');
  const pages = await page.locator('#app [data-a="pgOpen"]').evaluateAll(list => [...new Set(list.map(el => el.dataset.p))]);
  expect(pages.length).toBeGreaterThan(1);
  for (const name of pages) {
    await progressScreen(page, name);
    await opened(page, await page.locator('#app h1').textContent(), 'Progress');
  }
});

test('at the largest text an opened page’s title grows with the rest and stays beside its Back', async ({ context }) => {
  const { page } = await bodyPhone(context);
  await page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '53px'; });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe('1.2');
  await tab(page, 'Settings');
  for (const title of ['Settings', 'Bring in old data']) {
    if (title !== 'Settings') await page.locator('#app button.row[data-a="sp"]', { hasText: title }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    const h = await head(page);
    expect(h.size, title).toBeCloseTo(33.6, 1);
    expect(h, title).toMatchObject({ sideways: 0, back: { w: 44, h: 44, before: true, beside: true } });
  }
});
