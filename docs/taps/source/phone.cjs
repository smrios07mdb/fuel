// The made-up phone that audit.cjs and draw.cjs share. Made-up numbers only.
//
// It opens the repo's index.html as test/browser/phone.mjs does, without the test runner: the app is served from the
// repo, nothing leaves the machine, and the clock stands still. On top of the made-up program of test/browser it adds
// eight muscles, six made-up exercises and five weeks of ticked sets, so that Progress has something to show.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..') + '/';
const TODAY = '2030-01-18'; // a Friday
const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
// Made-up exercises: the muscles each set counts for, and by how much.
const EXERCISES = {
  'wobble-press': { name: 'Wobble press', volume: { Chest: 1, Shoulders: 0.5, Arms: 0.5 } },
  'teapot-row': { name: 'Teapot row', volume: { Back: 1, Arms: 0.5 } },
  'sofa-lift': { name: 'Sofa lift', volume: { Quads: 1, Glutes: 1, Hamstrings: 0.5 } },
  'mop-twirl': { name: 'Mop twirl', volume: { Shoulders: 1 } },
  'ladder-pull': { name: 'Ladder pull', volume: { Back: 1, Arms: 0.5 } },
  'kettle-fly': { name: 'Kettle fly', volume: { Chest: 1 } },
  'stair-raise': { name: 'Stair raise', volume: { Calves: 1 } },
};
// Ticked sets by week, newest last: [days before TODAY, exercise, sets]. The last week is this one, Mon to Fri.
const WEEKS = [
  [[32, 'wobble-press', 6], [32, 'kettle-fly', 5], [31, 'teapot-row', 4], [30, 'sofa-lift', 4], [29, 'mop-twirl', 3], [29, 'ladder-pull', 4]],
  [[25, 'wobble-press', 6], [25, 'kettle-fly', 6], [24, 'teapot-row', 4], [23, 'sofa-lift', 5], [22, 'mop-twirl', 3], [22, 'ladder-pull', 4]],
  [[18, 'wobble-press', 5], [18, 'kettle-fly', 4], [17, 'teapot-row', 5], [16, 'sofa-lift', 5], [15, 'mop-twirl', 4], [15, 'ladder-pull', 5]],
  [[11, 'wobble-press', 7], [11, 'kettle-fly', 6], [10, 'teapot-row', 5], [9, 'sofa-lift', 6], [8, 'mop-twirl', 4], [8, 'ladder-pull', 5]],
  [[4, 'wobble-press', 4], [4, 'kettle-fly', 2], [3, 'teapot-row', 5], [3, 'ladder-pull', 5], [2, 'sofa-lift', 3], [1, 'mop-twirl', 3]],
];

// A phone of the given size on TODAY at noon. `health: true` stands in for the iPhone app, as test/browser does.
async function phone(browser, { width = 390, height = 844, scale = 2, health = true, program = true, init = [] } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: width < 700, hasTouch: width < 1200, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  if (health) {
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
  }
  for (const file of init) await context.addInitScript({ path: file });
  const page = await context.newPage();
  page.on('pageerror', e => console.log('error in the page:', e.message));
  await page.clock.setFixedTime(new Date(TODAY + 'T12:00:00'));
  await page.goto('http://localhost/');
  if (program) {
    const made = JSON.parse(fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8'));
    made.volume = { low: 10, high: 16, muscles: MUSCLES };
    Object.assign(made.exercises, EXERCISES);
    await page.evaluate(([text, weeks, day]) => {
      addProgram(readProgram(text));
      const b = S.training.blocks['made-up-a'];
      const names = JSON.parse(text).exercises;
      weeks.forEach((week, w) => week.forEach(([ago, exercise, sets], i) => {
        for (let set = 0; set < sets; set++) {
          b.sets.push({ block: 'made-up-a', cycle: 0, day: w * 10 + i, slot: 9, set, exercise, name: names[exercise].name, weight: 20 + w * 2.5, reps: 9, done: true, date: addDays(day, -ago) });
        }
      }));
      const food = name => S.foods.find(f => f.name.startsWith(name));
      const make = (slot, list, group) => list.map(([name, g]) => mkEntry(food(name), g, slot, group));
      for (let i = 14; i >= 0; i--) {
        S.log[addDays(day, -i)] = { entries: [...make('Breakfast', [['Oats', 60], ['Raspberries', 100]], 'Oats bowl'), ...make('Lunch', [['Chicken', 227], ['Brown rice', 225]], 'Chicken and rice'), ...(i ? make('Dinner', [['Ground beef', 300], ['Pasta', 300]], 'Beef and pasta') : [])], complete: i > 1 };
      }
      for (let i = 27; i >= 0; i--) S.weights[addDays(day, -i)] = 82 + i * 0.06 + (i % 3) * 0.25;
      S.targets.goalKg = 79;
      save();
      render();
      document.querySelector('#toast').classList.remove('on');
    }, [JSON.stringify(made), WEEKS, TODAY]);
  }
  const send = fn => reply => page.evaluate(([fn, text]) => window[fn](text), [fn, JSON.stringify(reply)]);
  return { page, context, answer: send('fuelBody') };
}

const nav = (page, name) => page.locator('nav').getByRole('button', { name, exact: true }).click();

module.exports = { ROOT, TODAY, MUSCLES, EXERCISES, WEEKS, phone, nav };
