// A made-up phone of a realistic size for open.mjs: over a year of food, weight and workouts. Nothing in it is a real
// reading. It is plain data and uses no name inside index.html, so it also opens in the version before this one.
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { onePageAt } from '../one-page.mjs';

export const DAYS = 400;
const LB = 0.45359237;
const pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const FOODS = [
  ['oats', 'Made-up oats', 380, 13, 68, 6.5], ['curd', 'Made-up curd', 61, 10, 4, 0.5], ['stew', 'Made-up stew', 165, 22, 6, 6],
  ['rice', 'Made-up rice', 125, 2.7, 26, 1], ['fish', 'Made-up fish', 190, 25, 0, 9.5], ['bread', 'Made-up bread', 250, 9, 47, 3],
].map(([id, name, kcal, p, c, f]) => ({ id: `made${id}`, name, kcal, p, c, f, serving: null }));
const MEALS = [
  ['Breakfast', 'Teapot bowl', 8, [['oats', 80], ['curd', 250]]], ['Lunch', 'Sofa lunch', 13, [['stew', 350], ['rice', 250]]],
  ['Snacks', '', 16, [['bread', 90]]], ['Dinner', 'Lamp dinner', 19, [['fish', 280], ['rice', 300]]],
];
const LIFTS = ['Wobble press', 'Teapot row', 'Sofa lift', 'Mop twirl', 'Lamp curl', 'Kettle squat'];
const DAY_NAMES = ['Kitchen day', 'Hallway day', 'Attic day'];
const SLOTS = 5, SETS = 4;

const exercise = (day, slot) => (day * 2 + slot) % LIFTS.length;

function program(cycles) {
  const names = LIFTS.map((name) => name.toLowerCase().replace(' ', '-'));
  return {
    format: 'fuel-program', version: 1, block: 'made-up-year', name: 'Made-up year', unit: 'lb',
    exercises: Object.fromEntries(names.map((id, i) => [id, { name: LIFTS[i], muscles: ['Imaginary'], volume: { Imaginary: 1 } }])),
    rules: { climb: { kind: 'double', text: 'Add reps, then add load.' } },
    plans: { usual: DAY_NAMES.map((name, day) => ({ name, slots: Array.from({ length: SLOTS }, (_, slot) => (
      { exercise: names[exercise(day, slot)], sets: SETS, reps: '8-12', repsLow: 8, repsHigh: 12, rule: 'climb', rest: 90, step: 5 })) })) },
    cycles: Array.from({ length: cycles }, () => ({ plan: 'usual' })),
  };
}

/** What the phone keeps as fuel.json, up to the day of `now`. */
export function madeUpYear(now = new Date()) {
  const log = {}, weights = {}, body = {}, health = {}, sets = [], times = {};
  let workouts = 0;
  for (let back = DAYS; back >= 0; back--) {
    const at = (hour, minute = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, hour, minute).getTime();
    const day = new Date(at(12)), k = key(day);
    log[k] = { complete: back > 0, entries: MEALS.filter(([, , hour]) => at(hour) <= now.getTime()).flatMap(([slot, group, hour, items]) =>
      items.map(([id, usual], i) => {
        const food = FOODS.find((f) => f.id === `made${id}`), g = usual + ((back * 7 + i) % 5) * 10;
        const part = (n) => n * g / 100;
        return { id: `m${back}x${hour}x${i}`, slot, group, foodId: food.id, name: food.name, g, kcal: part(food.kcal), p: part(food.p), c: part(food.c), f: part(food.f), at: at(hour) };
      })) };
    weights[k] = Math.round((82 + back * 0.01 + (back % 4) * 0.2) * 1000) / 1000;
    if (back % 3 === 0) body[k] = { fat: 18 + (back % 5) / 10 };
    if (back) health[k] = { active: 600 + (back % 6) * 40, resting: 1850 };
    // Monday, Wednesday and Friday, and none today: the next workout is on the watch.
    if (back && [1, 3, 5].includes(day.getDay())) {
      const cycle = Math.floor(workouts / 3), d = workouts++ % 3, start = at(17, 10);
      for (let slot = 0; slot < SLOTS; slot++) for (let set = 0; set < SETS; set++) {
        const name = LIFTS[exercise(d, slot)];
        sets.push({
          block: 'made-up-year', cycle, day: d, slot, set, exercise: name.toLowerCase().replace(' ', '-'), name,
          weight: (60 + slot * 20 + cycle) * LB, reps: 8 + (cycle + set) % 5, done: true, date: k, at: start + (slot * SETS + set) * 210_000,
        });
      }
      times[`${cycle}|${d}`] = { start, end: start + (SLOTS * SETS - 1) * 210_000 };
    }
  }
  return {
    v: 1, foods: FOODS, days: [], log, weights, body, health,
    meals: MEALS.filter(([, group]) => group).map(([, name, , items]) => ({ id: `made${name[0]}`, name, items: items.map(([id, g]) => ({ foodId: `made${id}`, g })) })),
    profile: { sex: 'm', age: 40, heightCm: 180, activity: 1.55 },
    training: { current: 'made-up-year', notes: { 'sofa-lift': 'Keep the lamp out of the way.' },
      blocks: { 'made-up-year': { program: program(Math.floor(workouts / 3) + 8), cycle: 0, sets, times } } },
  };
}

/** The pack for the watch, as the page in `html` makes it when it opens on `data`. */
export function packFrom(html, data) {
  const page = onePageAt(html instanceof URL ? fileURLToPath(html) : html).match(/<script>([\s\S]*?)<\/script>/)[1];
  // Stands in for everything of the browser that has no part in this: any call or field of it gives itself back.
  const nothing = new Proxy(function () {}, {
    get: (_, name) => (name === Symbol.toPrimitive ? () => '' : name === Symbol.iterator ? function* () {} : name === 'then' ? undefined : nothing),
    set: () => true, apply: () => nothing, construct: () => nothing,
  });
  const kept = new Map([['fuel.v1', JSON.stringify(data)]]), local = new Map([['fuel.health', '1']]);
  const storage = (map) => ({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) });
  let pack;
  vm.runInNewContext(page, {
    document: nothing, navigator: {}, location: { protocol: 'fuel:' }, localStorage: storage(local),
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    window: {
      fuelFiles: storage(kept), scrollTo() {},
      fuelWatch: { waiting: () => [], added() {}, pack: (text) => { pack = text; } },
    },
  });
  if (!pack) throw new Error('the page made no pack for the watch');
  return pack;
}
