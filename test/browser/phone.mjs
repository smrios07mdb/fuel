// The made-up phone that the browser tests share. Import `test` from here: it fails on any error in the page.
import { test as base, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const APP = 'http://localhost/';
const LINE = 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12 | 1 bowl';

const errors = [];
export const test = base.extend({
  noPageErrors: [async ({}, use) => {
    errors.length = 0;
    await use();
    expect(errors, 'errors in the page').toEqual([]);
  }, { auto: true }],
});
export { expect };
// The errors so far, for a test that causes some on purpose. Taken here, they no longer fail it.
export const takeErrors = () => errors.splice(0);

// Sets up a browser context as a phone: the app is served from the repo, and nothing leaves the machine.
// The clock stands still at noon. Give `at` for one that starts then and can be moved,
// `html` for another version of the page than the one in the repo, and `viewport` for another size of screen.
// The size is set before the page loads: resized afterwards, WebKit keeps 100dvh at the old height, and a tap below a
// short page then misses the tab bar.
export async function setUpPhone(context, { at, html, viewport } = {}) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== APP) {
      errors.push('unexpected request: ' + url.href);
      return route.abort();
    }
    if (html && url.pathname === '/') return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
    const file = fileURLToPath(new URL('.' + (url.pathname === '/' ? '/index.html' : url.pathname), ROOT));
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  // The phone's clipboard and share sheet cannot be driven from a test, so stand in for them.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: async () => window.testClipboard || '', writeText: async () => {} },
    });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async ({ files }) => { window.testShared = { name: files[0].name, text: await files[0].text() }; },
    });
  });

  const page = await context.newPage();
  if (viewport) await page.setViewportSize(viewport);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  if (at) await page.clock.install({ time: new Date(at) });
  else await page.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await page.goto(APP);
  return page;
}

const navTo = (page, name) => page.locator('nav').getByRole('button', { name }).click();
// The gear's name carries the count of things to check.
// Stands in for the iPhone's setting: #textsize is what the page reads it from.
export async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
export const GEAR = /^Settings(,|$)/;
// Settings has no tab: it opens from the gear at the top of Today, and of Foods on the website, which has no Today.
export async function tab(page, name) {
  if (name !== 'Settings') return navTo(page, name);
  await navTo(page, await page.locator('nav button[data-t="today"]').isVisible() ? 'Today' : 'Foods');
  await page.getByRole('button', { name: GEAR }).click();
}
// A row on Foods that holds the made-up lunch: its meal, and once that is opened, the entry too.
export const entry = page => page.locator('#app button.row', { hasText: 'Test stew' });
export const entries = page => page.locator('#fmeals button.meal', { hasText: 'Test stew' });
// Opens a meal on Foods, to show what is in it.
export async function openMeal(page, slot) {
  const meal = page.locator('#fmeals button.meal', { has: page.locator('.nm', { hasText: slot }) });
  if (await meal.getAttribute('aria-expanded') !== 'true') await meal.click();
}

// The saved ingredients and meals, on the other half of Foods.
export async function savedFoods(page) {
  await tab(page, 'Foods');
  await page.getByRole('button', { name: 'Saved foods', exact: true }).click();
}
export const plus = page => page.locator('nav .fab');
// A row of the plus sheet, by its name.
export async function fromPlus(page, name) {
  await plus(page).click();
  await page.locator('#sheet').getByRole('button', { name }).click();
}
// The log sheet from the plus: its first row is food for the next meal.
export async function logFood(page) {
  await plus(page).click();
  await page.locator('#arows').getByRole('button', { name: /^Food for / }).click();
}

// Fills the phone with two made-up weeks up to `day`, which shows every kind of row, chip, bar and chart:
// complete days, one day left open, burn, weigh-ins, body fat, saved meals, and a today with two meals empty.
export const fill = (page, day) => page.evaluate(day => {
  const food = name => S.foods.find(f => f.name.startsWith(name));
  const make = (slot, list, group) => list.map(([name, g]) => mkEntry(food(name), g, slot, group));
  const breakfast = () => make('Breakfast', [['Oats', 60], ['Raspberries', 100], ['Protein powder', 30]], 'Oats bowl');
  const lunch = () => make('Lunch', [['Chicken', 227], ['Brown rice', 225]], 'Chicken and rice');
  const dinner = () => make('Dinner', [['Ground beef', 300], ['Pasta', 300]], 'Beef and pasta');
  for (let i = 14; i >= 1; i--) {
    const k = addDays(day, -i), more = i % 4 === 3 ? 1500 : 500 + (i % 3) * 120;
    S.log[k] = { entries: [...breakfast(), ...lunch(), ...dinner(), ...make('Snacks', [['Yogurt', more]])], complete: i !== 1 };
    S.health[k] = { active: 620 + (i % 5) * 40, resting: 1850 };
  }
  for (let i = 27; i >= 0; i--) {
    const k = addDays(day, -i);
    S.weights[k] = 82 + i * 0.06 + (i % 3) * 0.25;
    S.body[k] = { fat: 18 + i * 0.05 + (i % 2) * 0.3 };
  }
  S.log[day] = { entries: [...breakfast(), ...lunch()], complete: false };
  S.targets.goalKg = 79;
  save();
  render();
}, day);

// Logs one made-up lunch of 400 kcal by pasting it, from Foods.
export async function pasteLine(page) {
  await page.evaluate(line => { window.testClipboard = line; }, LINE);
  const paste = page.locator('#app').getByRole('button', { name: 'Paste a meal', exact: true }); // on a day before today
  if (!await page.locator('#ffigs').isVisible()) await tab(page, 'Foods');
  if (await paste.isVisible()) await paste.click();
  else await fromPlus(page, 'Paste a meal');
  await page.getByRole('button', { name: 'Add 1 item · 400 kcal' }).click();
}

// The iPhone app, which has Today, on made-up data: the real apple/Phone/bridge.js, and the test as the phone. It
// notes each day, week view, health reading, what moved it, Load page, workout and Sleep page the page asks for. `answer` sends a day
// back, `answerWeek` a week view, `answerReading` a reading, `answerMoved` what moved it, `answerLoad` a Load page, `answerWorkout` a workout and
// `answerSleep` a Sleep page.
// `health: false` for a phone that has not connected Apple Health.
export async function bodyPhone(context, { health = true, at } = {}) {
  const asked = [], spans = [], readings = [], moves = [], loads = [], workouts = [], sleeps = [], ages = [], files = new Map(); // the phone's files, so that a reload finds what was saved
  context.on('dialog', dialog => {
    const { fuel, day, span, id, name, key, value } = JSON.parse(dialog.message());
    if (fuel === 'body') asked.push(day);
    if (fuel === 'bodyWeek') spans.push(span);
    if (fuel === 'bodyReading') readings.push(`${id} ${day}`);
    if (fuel === 'bodyMoved') moves.push(`${id} ${day}`);
    if (fuel === 'bodyLoad') loads.push(day);
    if (fuel === 'bodyWorkout') workouts.push(`${name} ${day}`);
    if (fuel === 'bodySleep') sleeps.push(day);
    if (fuel.startsWith('bodyAge') || fuel === 'bodyBirth') ages.push(fuel);
    if (fuel === 'set') files.set(key, value);
    if (fuel === 'remove') files.delete(key);
    const reply = fuel === 'get' ? { ok: true, value: files.get(key) } : fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true };
    return dialog.accept(JSON.stringify(reply)).catch(() => {});
  });
  await context.addInitScript({ path: fileURLToPath(new URL('apple/Phone/bridge.js', ROOT)) });
  if (health) await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  const page = await setUpPhone(context, { at });
  const answer = day => page.evaluate(text => window.fuelBody(text), JSON.stringify(day));
  const answerWeek = reply => page.evaluate(text => window.fuelBodyWeek(text), JSON.stringify(reply));
  const answerReading = reply => page.evaluate(text => window.fuelBodyReading(text), JSON.stringify(reply));
  const answerMoved = reply => page.evaluate(text => window.fuelBodyMoved(text), JSON.stringify(reply));
  const answerLoad = reply => page.evaluate(text => window.fuelBodyLoad(text), JSON.stringify(reply));
  const answerWorkout = reply => page.evaluate(text => window.fuelBodyWorkout(text), JSON.stringify(reply));
  const answerSleep = reply => page.evaluate(text => window.fuelBodySleep(text), JSON.stringify(reply));
  const answerAge = reply => page.evaluate(text => window.fuelBodyAge(text), JSON.stringify(reply));
  const answerLevel = reply => page.evaluate(text => window.fuelBodyAgeLevel(text), JSON.stringify(reply));
  return { page, asked, spans, readings, moves, loads, workouts, sleeps, ages, answer, answerWeek, answerReading, answerMoved, answerLoad, answerWorkout, answerSleep, answerAge, answerLevel };
}

// What is wrong with the screen as it is now, inside `root`. `sizes`: also hold its text to the reading rules of the
// new screens (Today, Foods, Train, Progress, Sets per muscle). The older screens behind them are only held to fit.
export const audit = (page, root, sizes) => page.evaluate(([root, sizes]) => {
  const out = [], seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length;
  const name = el => `"${(el.textContent.trim() || el.ariaLabel || el.className).toString().slice(0, 40)}"`;
  const box = document.querySelector(root), range = document.createRange();
  const side = parseFloat(document.documentElement.style.getPropertyValue('--safe-l')) || 0; // set by cutout()
  for (const el of box.querySelectorAll('*')) {
    if (!seen(el) || el.matches('.sr')) continue; // .sr: the words only VoiceOver reads, which are never drawn
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const words = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (words.length && !el.closest('option')) {
      // 16 and up, but 14 for units and chips, and 12 for tab names
      const least = el.closest('nav button[data-t]') ? 12 : el.matches('.u,.u *,.k small,.chip,.chip *,.badge') ? 14 : 16;
      if (sizes && parseFloat(s.fontSize) < least) out.push(`${name(el)} is ${s.fontSize}`);
      // every line of the text is on the screen, and inside the card, cell or button that holds it
      const frame = el.closest('.card,.cell,.btn,.chip,.seg,.alert');
      const f = frame && frame.getBoundingClientRect();
      for (const word of words) {
        range.selectNodeContents(word);
        for (const t of range.getClientRects()) {
          if (t.left < -0.5 || t.right > innerWidth + 0.5) out.push(`${name(el)} runs off the screen`);
          if (f && (t.left < f.left - 0.5 || t.right > f.right + 0.5)) out.push(`${name(el)} runs out of its box`);
        }
      }
    }
    if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`${name(el)} is wider than the screen`);
    // Settings and the other one-column screens are centred, far from the sides
    if (r.width && el.matches('#app *') && (r.left < side - 0.5 || r.right > innerWidth - side + 0.5)) out.push(`${name(el)} is under the camera cutout`);
    // cut: more inside than shows. An input's own text scrolls, which is how an input works
    if (!el.matches('input,textarea,select,svg *') && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut at the side`);
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) out.push(`${name(el)} ends in dots`);
  }
  // no card lies over another
  const cards = [...box.querySelectorAll('.card,.cell')].filter(seen);
  cards.forEach((a, i) => cards.slice(i + 1).forEach(b => {
    if (a.contains(b) || b.contains(a)) return;
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(`${name(a)} lies over ${name(b)}`);
  }));
  for (const el of [document.documentElement, ...document.querySelectorAll('.shb')]) {
    if (el.scrollWidth > el.clientWidth) out.push(`scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);
  }
  return out;
}, [root, sizes]);

// Text under 16 that is not a unit or a chip, and buttons under 44.
export const small = page => page.evaluate(() => {
  const found = [], walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.closest('.u,.chip,.sr,.tip')) continue;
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

// One of the screens opened from Progress: the week, the muscles, or a full chart (week, muscles, weight, food, lift, score).
export async function progressScreen(page, name) {
  await tab(page, 'Progress');
  await page.locator(`#app [data-a="pgOpen"][data-p="${name}"]`).click();
}
