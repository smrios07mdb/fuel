// The made-up iPhone behind the pictures of docs/design/dec30-one-app. Made-up numbers only.
//
// It opens the repo's index.html as test/browser/phone.mjs does, without the test runner: the app is served from the
// repo, nothing leaves the machine, and the clock stands still. The data is the made-up program, foods and body day
// of test/browser. No file of the app is changed.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const TODAY = '2030-01-15';

// A phone at noon of `day`, as the iPhone app: with Today and Apple Health. `scripts`: files to load before the page.
async function phone(browser, { day = TODAY, width = 390, height = 844, scripts = [] } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const files = new Map();
  let pack = null;
  context.on('dialog', dialog => {
    let m = {};
    try { m = JSON.parse(dialog.message()); } catch {}
    if (m.fuel === 'set') files.set(m.key, m.value);
    if (m.fuel === 'pack') pack = m.pack;
    const reply = m.fuel === 'get' ? { ok: true, value: files.get(m.key) } : m.fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true };
    dialog.accept(JSON.stringify(reply)).catch(() => {});
  });
  await context.addInitScript({ path: ROOT + 'apple/Phone/bridge.js' });
  await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  for (const file of scripts) await context.addInitScript({ path: file });
  const page = await context.newPage();
  page.on('pageerror', e => console.log('error in the page:', e.message));
  await page.clock.setFixedTime(new Date(day + 'T12:00:00'));
  await page.goto('http://localhost/');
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
  }, [fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8'), day]);
  const B = await import(ROOT + 'test/browser/made-up-body.mjs');
  const answer = (reply = B.bodyDay(day)) => page.evaluate(text => window.fuelBody(text), JSON.stringify(reply));
  // What the iPhone app answers when a page asks for more: say('Sleep', reply) is its answer for the Sleep page.
  const say = (kind, reply) => page.evaluate(([name, text]) => window[name](text), ['fuelBody' + kind, JSON.stringify(reply)]);
  return { page, context, answer, say, B, day, pack: () => page.evaluate(() => JSON.stringify(makePack())) };
}

const nav = (page, name) => page.locator('nav').getByRole('button', { name, exact: true }).click();

module.exports = { ROOT, TODAY, phone, nav };
