// The made-up iPhone of draw.cjs, and what it measures. Made-up numbers only.
//
// It opens the repo's index.html as test/browser/phone.mjs does, without the test runner: the app is served from the
// repo, nothing leaves the machine, and the clock stands still. The data is the made-up program, foods and body day
// of test/browser.
//
// "1.2 times" is the page's six size tokens times 1.2, set on the open page. No file of the app is changed. What the
// page draws at a size of its own, such as the numbers inside the drawings, keeps that size.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..') + '/';
const TODAY = '2030-01-15';
const TOKENS = { '--f-label': 12, '--f-note': 14, '--f-text': 16, '--f-title': 20, '--f-sheet': 28, '--f-big': 40 };

// A phone on TODAY at noon, as the iPhone app: with Today and Apple Health. `times`: the text size, 1 or 1.2.
// `hold`: tokens that keep today's size.
async function phone(browser, { times = 1, hold = [], width = 390, height = 844 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const files = new Map();
  context.on('dialog', dialog => {
    let m = {};
    try { m = JSON.parse(dialog.message()); } catch {}
    if (m.fuel === 'set') files.set(m.key, m.value);
    const reply = m.fuel === 'get' ? { ok: true, value: files.get(m.key) } : m.fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true };
    dialog.accept(JSON.stringify(reply)).catch(() => {});
  });
  await context.addInitScript({ path: ROOT + 'apple/Phone/bridge.js' });
  await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  const page = await context.newPage();
  page.on('pageerror', e => console.log('error in the page:', e.message));
  await page.clock.setFixedTime(new Date(TODAY + 'T12:00:00'));
  await page.goto('http://localhost/');
  await page.evaluate(([tokens, times, hold]) => {
    for (const [name, px] of Object.entries(tokens)) if (!hold.includes(name)) document.documentElement.style.setProperty(name, px * times + 'px');
  }, [TOKENS, times, hold]);
  // The made-up program, two made-up weeks of food and weigh-ins, and a today with two meals logged.
  await page.evaluate(([text, day]) => {
    addProgram(readProgram(text));
    const food = name => S.foods.find(f => f.name.startsWith(name));
    const make = (slot, list, group) => list.map(([name, g]) => mkEntry(food(name), g, slot, group));
    const breakfast = () => make('Breakfast', [['Oats', 60], ['Raspberries', 100], ['Protein powder', 30]], 'Oats bowl');
    const lunch = () => make('Lunch', [['Chicken', 227], ['Brown rice', 225]], 'Chicken and rice');
    const dinner = () => make('Dinner', [['Ground beef', 300], ['Pasta', 300]], 'Beef and pasta');
    for (let i = 14; i >= 1; i--) {
      const k = addDays(day, -i);
      S.log[k] = { entries: [...breakfast(), ...lunch(), ...dinner(), ...make('Snacks', [['Yogurt', 500 + (i % 3) * 120]])], complete: i !== 1 };
      S.health[k] = { active: 620 + (i % 5) * 40, resting: 1850 };
    }
    for (let i = 27; i >= 0; i--) S.weights[addDays(day, -i)] = 82 + i * 0.06 + (i % 3) * 0.25;
    S.log[day] = { entries: [...breakfast(), ...lunch()], complete: false };
    S.targets.goalKg = 79;
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, [fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8'), TODAY]);
  const { bodyDay } = await import(ROOT + 'test/browser/made-up-body.mjs');
  const answer = () => page.evaluate(text => window.fuelBody(text), JSON.stringify(bodyDay(TODAY)));
  return { page, context, answer };
}

const nav = (page, name) => page.locator('nav').getByRole('button', { name, exact: true }).click();

// The four screens. Each leaves the page on the screen to draw.
const SCREENS = {
  today: async ({ page, answer }) => { await nav(page, 'Today'); await answer(); },
  foods: async ({ page }) => { await nav(page, 'Foods'); },
  // One set typed and ticked, the next one being typed.
  train: async ({ page }) => {
    await nav(page, 'Train');
    const field = label => page.getByLabel(label, { exact: true });
    await field('Weight in lb, Wobble press set 1').fill('42.5');
    await field('Reps, Wobble press set 1').fill('9');
    await page.getByRole('button', { name: /^Done, start rest, Wobble press set 1$/ }).click();
    await field('Weight in lb, Wobble press set 2').fill('42.5');
    await page.evaluate(() => document.activeElement.blur());
  },
  settings: async ({ page }) => { await nav(page, 'Today'); await page.getByRole('button', { name: /^Settings(,|$)/ }).click(); },
};

// Every text on the screen: where it is, its size, how many lines it takes, and what is wrong with it. The checks
// are those of `audit` in test/browser/phone.mjs, and two more: a word that breaks in the middle, and a pill button
// whose words take more lines than one. Run it on a screen as long as the page, so that nothing is under the fold.
const measure = () => {
  const seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length;
  const where = el => { const p = []; for (; el && el !== document.body; el = el.parentElement) p.unshift([...el.parentElement.children].indexOf(el)); return p.join('.'); };
  const out = [], range = document.createRange();
  for (const el of document.querySelectorAll('#app *, nav *, #rest *')) {
    if (!seen(el) || el.matches('.sr,.sr *') || el.closest('option')) continue;
    const words = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    const s = getComputedStyle(el), r = el.getBoundingClientRect(), wrong = [];
    if (!el.matches('input,textarea,select,svg *') && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) wrong.push('is cut at the side');
    if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) wrong.push('ends in dots');
    if (el.matches('input') && el.scrollWidth > el.clientWidth + 1) wrong.push('does not show all of its number');
    if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5) && !el.closest('svg')) wrong.push('is wider than the screen');
    if (!words.length && !wrong.length && !el.matches('input')) continue;
    const frame = el.closest('.card,.mc,.cell,.btn,.chip,.seg,.alert'), f = frame && frame.getBoundingClientRect();
    const tops = new Set();
    for (const word of words) {
      range.selectNodeContents(word);
      for (const t of range.getClientRects()) {
        tops.add(Math.round(t.top));
        if (t.left < -0.5 || t.right > innerWidth + 0.5) wrong.push('runs off the screen');
        if (f && (t.left < f.left - 0.5 || t.right > f.right + 0.5)) wrong.push('runs out of its box at the side');
      }
      // two letters of one word on two lines
      const text = word.textContent, top = i => { range.setStart(word, i); range.setEnd(word, i + 1); return range.getBoundingClientRect().top; };
      for (let i = 1; i < text.length; i++) {
        if (/[^\s-]/.test(text[i - 1]) && /\S/.test(text[i]) && Math.abs(top(i) - top(i - 1)) > 4) wrong.push('breaks inside a word');
      }
    }
    const button = el.closest('button'), b = button && button.getBoundingClientRect();
    const pill = !!b && b.height < 90 && parseFloat(getComputedStyle(button).borderTopLeftRadius) >= b.height / 2 - 1;
    if (pill && tops.size > 1) wrong.push('takes two lines inside its button');
    const svg = el.closest('svg'), box = svg && svg.viewBox.baseVal.width ? svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : 1;
    // What a mark is drawn around: the row, button, notice or heading the text is in.
    const group = el.closest('button, a, h2, h3, .alert'), g = group && group.getBoundingClientRect();
    const held = g && g.height < 200 ? group : el, m = held.getBoundingClientRect();
    out.push({
      at: where(el), text: (el.matches('input') ? el.value || el.placeholder : words.map(n => n.textContent.trim()).join(' ')).slice(0, 48),
      size: Math.round(parseFloat(s.fontSize) * box * 10) / 10, lines: tops.size, drawn: !!svg,
      x: r.left, y: r.top + scrollY, w: r.width, h: r.height, wrong: [...new Set(wrong)],
      group: where(held), box: [m.left, m.top + scrollY, m.width, m.height],
    });
  }
  return { texts: out, long: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth };
};

// Draws the marks of draw.cjs over the open page: a box and a round badge each, or the badge alone over a text that keeps its size.
const mark = marks => {
  const layer = document.createElement('div');
  layer.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:0;z-index:99999;pointer-events:none';
  for (const { box: [x, y, w, h], fill, sign, bare } of marks) {
    const edge = document.createElement('div');
    edge.style.cssText = `position:absolute;left:${x - 3}px;top:${y - 3}px;width:${w + 6}px;height:${h + 6}px;box-sizing:border-box;border:3px solid ${fill};border-radius:10px;outline:1px solid #14102B`;
    const badge = document.createElement('div');
    badge.textContent = sign;
    badge.style.cssText = `position:absolute;left:${Math.max(1, bare ? x + w / 2 - 12 : x - 13)}px;top:${bare ? y - 27 : y - 13}px;width:24px;height:24px;box-sizing:border-box;border:2px solid #14102B;border-radius:12px;background:${fill};color:#14102B;font:700 14px/20px "DM Sans";text-align:center`;
    layer.append(...(bare ? [badge] : [edge, badge]));
  }
  document.body.append(layer);
};

module.exports = { ROOT, TODAY, TOKENS, SCREENS, phone, nav, measure, mark };
