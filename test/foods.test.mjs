// Tests of page/foods.js: food, meals and the log.
// Shared helpers are in helpers.mjs. Run: node --test test/foods.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, fromPlus, logByPaste, text, openMealOf, editEntry, todayTotals, rounded, LINES, LINES_TOTAL, fill, setClock, phoneInbox, watchApp, arrive, meal, tapTime } from './helpers.mjs';

test('pasted food is logged with the right totals and is still there after a reload', async () => {
  const app = openApp();
  app.clipboard = LINES;
  await fromPlus(app, 'paste');
  assert.match(app.sheet(), /Add 2 items · 690 kcal/);
  await app.tap('plOk');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);

  const reloaded = openApp(app.localStorage);
  assert.deepEqual(rounded(todayTotals(reloaded)), LINES_TOTAL);
  assert.ok(reloaded.json('S.foods').some(f => f.name === 'Chicken rice bbq'), 'the new food joins the ingredients');
  assert.match(reloaded.screen(), /Chicken rice bbq/);
});

test('VoiceOver is told which half of saved foods, which food source and which unit is picked', async () => {
  const app = openApp();
  const picked = html => [...html.matchAll(/<button data-a="(seg|ptab|aunit)" data-.="([a-z]+)"[^>]*aria-pressed="(true|false)"/g)].map(m => m.slice(1).join(' '));
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  assert.deepEqual(picked(app.screen()), ['seg foods true', 'seg meals false']);
  app.run("openPicker('log','Lunch','foods')");
  assert.deepEqual(picked(app.sheet()), ['ptab recent false', 'ptab foods true', 'ptab meals false', 'ptab usda false']);
  await app.tap('pickFood', { id: app.run('S.foods[0].id') });
  assert.deepEqual(picked(app.sheet()).filter(x => x.startsWith('aunit')).slice(0, 2), ['aunit g true', 'aunit oz false']);
});

test('a comma before three digits separates thousands, any other is a decimal comma', () => {
  const app = openApp();
  for (const [typed, value] of [['1,250', 1250], ['1,250.5', 1250.5], ['12,500', 12500], ['1,250,000', 1250000], ['80,5', 80.5], ['0,125', 0.125],
    ['1,25', 1.25], ['1,2500', 1.25], ['0.5', 0.5], ['', 0]]) assert.equal(app.run(`num('${typed}')`), value, typed);

  const [line] = app.json(`parseLog('lunch | Vitamin 1,000 stew | 1,250 g | kcal=1,250 p=80,5 c=0,125 f=12 | 1,250 g bowl', today())`);
  assert.deepEqual([line.name, line.g, line.kcal, line.p, line.c, line.amt], ['Vitamin 1,000 stew', 1250, 1250, 80.5, 0.125, '1,250 g bowl']);

  const health = app.json(`readHealth('2020-01-02 active=1,250 resting=1,890.5 weight=80,5 kg\\n2020-01-03,612,1890\\n2020-01-04 1,250 1,890')`);
  assert.deepEqual(health.map(o => [o.k, o.active, o.resting, o.kg]),
    [['2020-01-02', 1250, 1891, 80.5], ['2020-01-03', 612, 1890, undefined], ['2020-01-04', 1250, 1890, undefined]]);

  // commas used both for thousands and between the two bare numbers: refused, never guessed
  for (const line of ['2020-01-02 1,250,1,890', '2020-01-02 612,1,890', '2020-01-02 1890,1,250']) assert.deepEqual(app.json(`readHealth('${line}')`), [], line);
  assert.deepEqual(app.json(`readHealth('2020-01-02 1,250,1890')`).map(o => [o.active, o.resting]), [[1250, 1890]]);
});

test('a delete happens at once and Undo brings it back, until a newer change', async () => {
  const app = openApp();
  const meals = () => app.json('S.meals.map(m => m.name)');
  const before = meals(), [first, second] = app.json('S.meals.map(m => m.id)');

  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  await app.tap('seg', { s: 'meals' });
  await app.tap('editMeal', { id: first });
  await app.tap('mealDel');
  assert.equal(meals().length, before.length - 1);
  await app.tap('undo');
  assert.deepEqual(meals(), before);
  assert.deepEqual(openApp(app.localStorage).json('S.meals.map(m => m.name)'), before, 'the undo is saved');

  await app.tap('editMeal', { id: second });
  await app.tap('mealDel');
  app.run('S.targets.p = 200; save()'); // any later change
  app.run('A.undo()');
  assert.equal(meals().length, before.length - 1, 'an old undo must not wipe the newer change');
  assert.equal(app.run('S.targets.p'), 200);
});

test('editing an ingredient for future entries only can be undone', async () => {
  const app = openApp();
  const egg = () => app.json(`S.foods.find(f => f.name === 'Egg, whole')`);
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  await app.tap('editFood', { id: egg().id });
  assert.match(app.sheet(), /Values below are per \(g\)/);
  fill(app, { '#fn': 'Egg, whole', '#fper': '100', '#fk': '150', '#fp': '12', '#fc': '1', '#ff': '10', '#fsl': '', '#fsg': '', '#fpast': '0' });
  await app.tap('foodOk');
  assert.equal(egg().kcal, 150);
  await app.tap('undo');
  assert.equal(egg().kcal, 143);
});

test('renaming a food keeps the logged calories and macros, and new numbers still follow Past logs', async () => {
  const app = openApp();
  await logByPaste(app, 'Lunch | Test bowl | 100 g | kcal=300 p=20 c=30 f=10');
  // a made-up stew of 165 kcal per 100 g, with more decimals than Save keeps, eaten twice as 600 and 900 kcal
  app.run(`S.foods.push({ id: 'stew', name: 'Test stew', kcal: 165, p: 10.25, c: 5, f: 2, src: 'manual' });
    day(today()).entries.push(...[[600, 'Lunch'], [900, 'Dinner']].map(([kcal, slot]) =>
      ({ id: 'e' + kcal, slot, foodId: 'stew', name: 'Test stew', g: 300, kcal, p: 30, c: 15, f: 6, from: 'w' + kcal })));
    S.foods.find(f => f.name === 'Test bowl').kcal = 165;`);
  const logged = () => app.json('entries(today())');
  const records = () => app.json('healthRecords(today()).filter(r => r.kind === "food")');
  const noName = list => list.map(({ name, ...rest }) => rest);
  const edit = async (from, to, past = '1') => {
    const f = app.json(`S.foods.find(f => f.name === ${JSON.stringify(from)})`);
    app.run("ui.tab='foods';ui.fv='saved';ui.meal=null;render()");
    await app.tap('editFood', { id: f.id });
    fill(app, { '#fn': to.name || from, '#fper': '100', '#fk': String(to.kcal ?? f.kcal), '#fp': String(to.p ?? f.p),
      '#fc': String(f.c), '#ff': String(f.f), '#fsl': '', '#fsg': '', '#fpast': past });
    await app.tap('foodOk');
  };
  const before = logged(), sent = records();

  await edit('Test bowl', { name: 'Test bowl, large' });
  await edit('Test stew', { name: 'Test goulash' });
  assert.deepEqual(logged().map(e => e.name), ['Test bowl, large', 'Test goulash', 'Test goulash']);
  assert.deepEqual(noName(logged()), noName(before), 'calories, macros, amounts and the watch link stay');
  assert.deepEqual(noName(records()), noName(sent), 'Apple Health gets the same numbers');
  assert.equal(app.json(`S.foods.find(f => f.id === 'stew').p`), 10.25);
  await app.tap('undo');
  assert.deepEqual(logged().map(e => e.name), ['Test bowl, large', 'Test stew', 'Test stew']);

  await edit('Test stew', { name: 'Test goulash' }, '0');
  assert.equal(logged()[1].name, 'Test stew', 'Future entries only leaves past entries alone');

  const renamed = logged();
  await edit('Test goulash', { kcal: 200 }, '0');
  assert.deepEqual(logged(), renamed);
  await edit('Test goulash', { p: 12 });
  assert.deepEqual(logged().slice(1).map(e => [e.name, e.kcal, e.p]), [['Test goulash', 600, 36], ['Test goulash', 600, 36]]);
  await app.tap('undo');
  assert.deepEqual(logged(), renamed);
});

// The entry's row on Foods, with its meal opened.
const rowFor = (app, name) => {
  openMealOf(app, app.run(`entries(ui.date).find(e=>e.name===${JSON.stringify(name)}).id`));
  return app.screen().split('<button').find(b => b.includes('data-a="editEntry"') && b.includes(name));
};

test('a logged entry is marked generic or estimate only when its numbers come from that food', async () => {
  const app = openApp();
  await logByPaste(app, [
    'Breakfast | Egg, whole | 100 g', // the built-in food's own numbers
    'Lunch | Arugula | 100 g | kcal=80 p=9 c=4 f=3', // a built-in food, but the pasted numbers are kept
    'Dinner | Chicken rice bbq | 370 g | kcal=547 p=73 c=28 f=13.5', // a new estimate, rounded per 100 g
  ].join('\n'));
  assert.match(rowFor(app, 'Egg, whole'), />generic</);
  assert.doesNotMatch(rowFor(app, 'Arugula'), />generic</);
  assert.match(rowFor(app, 'Chicken rice bbq'), />estimate</);
});

test('Saved foods marks the generic ones only when some are not, and one Add opens the three ways to add', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  assert.match(app.screen(), /(\d+) of \1 ingredients use generic or estimated macros\./);
  assert.doesNotMatch(app.screen(), /class="chip sun"/);
  app.run("S.foods.push({...S.foods[0],id:'mine',name:'Made-up jam',src:'user'});render()");
  assert.match(app.screen(), /class="chip sun">generic</);
  for (const gen of [false, true]) {
    app.run(`ui.gen=${gen};render()`);
    assert.equal(app.screen().match(/data-a="addSaved">Add</g).length, 1);
    assert.doesNotMatch(app.screen(), /data-a="(newFood|newRecipe|usdaLib)"/);
  }
  await app.tap('addSaved');
  assert.deepEqual([...app.sheet().matchAll(/class="row" data-a="(\w+)"/g)].map(m => m[1]), ['newFood', 'newRecipe', 'usdaLib']);
});

test('the meters and the week bars turn coral from the first gram or kcal past the target', async () => {
  const app = openApp();
  app.run(`S.targets.kcal=1000; S.targets.p=100`);
  await logByPaste(app, 'Lunch | Test stew | 300 g | kcal=1030 p=103 c=1 f=1'); // 3% over
  assert.match(app.screen(), /class="over"/, 'protein meter');
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  assert.match(app.screen(), /class="past"/, 'week bar');
});

test('Add on a row of the log sheet logs what the row shows, closes the sheet, and Undo takes it back', async () => {
  const app = openApp();
  await logByPaste(app, 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12');
  await app.tap('navAdd');
  await app.tap('addFood');
  assert.match(app.sheet(), />Log a meal</);
  assert.match(app.sheet(), />You have 2,200 kcal and 160 g protein left today\.</);
  const id = app.json('S.foods').find(f => f.name === 'Test stew').id;
  await app.tap('quickFood', { id });
  assert.equal(Math.round(todayTotals(app).kcal), 800);
  assert.equal(app.sheet(), '');
  assert.match(text(app, '#toast'), /<span>Test stew added<\/span><button data-a="undo">Undo/);
  await app.tap('undo');
  assert.equal(Math.round(todayTotals(app).kcal), 400);
});

// Foods: the switch, the day's figures and meals, and the actions that moved there.
const onFoods = async app => { await app.tap('tab', { t: 'foods' }); return app.screen(); };
const mealRows = screen => [...screen.matchAll(/class="(?:row meal)"[\s\S]*?<span class="nm">(\w+)(?:<small>(.*?)<\/small>)?/g)].map(m => [m[1], m[2] || '']);
const filled = screen => screen.match(/class="btn pri[^"]*"[^>]*>/g) || [];
// A phone at noon with one saved meal eaten for breakfast, and a made-up beef bowl that is the usual dinner.
async function foodPhone() {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run(`ui.date = ui.now = today();
    S.foods.push({ id: 'stew', name: 'Test stew', kcal: 100, p: 10, c: 5, f: 2, src: 'manual' });
    S.meals.push({ id: 'beef', name: 'Made-up beef bowl', items: [{ foodId: 'stew', g: 200 }] });
    for (const n of [1, 2]) day(addDays(today(), -n)).entries.push(mkEntry(food('stew'), 300, 'Dinner', 'Made-up beef bowl'));
    day(today()).entries.push(mkEntry(food('stew'), 250, 'Breakfast'));
    Object.assign(S.targets, { kcal: 2600, p: 160, c: 300, f: 70 }); save(); render()`);
  return app;
}

test('Foods has a switch: Today, what is left and the meals, and Saved foods, the list', async () => {
  const app = await foodPhone();
  let screen = await onFoods(app);
  assert.match(screen, /<button data-a="foodsView" data-v="today" class="on" aria-pressed="true">Today</);
  assert.match(screen, /<b>2,350<\/b> kcal left[\s\S]*250 of 2,600 kcal eaten/);
  assert.match(screen, /<b>135<\/b> g protein left[\s\S]*25 of 160 g eaten<\/p>/);
  const beads = screen.split('class="beads"')[1].split('</div>')[0];
  assert.equal(beads.match(/<i/g).length, 16);
  assert.equal(beads.match(/class="no"/g).length, 14);
  const at = ['id="ffigs"', 'Today’s meals', 'Fits what is left', 'Usual days'].map(t => screen.indexOf(t));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), `in the picture's order: ${at}`);
  assert.doesNotMatch(screen, /data-a="(editFood|paste|copyPrev)"/, 'the plus sheet has Paste a meal and Copy last day');

  await app.tap('foodsView', { v: 'saved' });
  screen = app.screen();
  assert.match(screen, /data-v="saved" class="on"/);
  assert.match(screen, /data-a="seg"[\s\S]*id="flist"[\s\S]*Test stew/);
  assert.doesNotMatch(screen, /id="ffigs"|Fits what is left/);
  await app.tap('foodsView', { v: 'today' });
  assert.match(app.screen(), /id="ffigs"/);
});

test('each meal is one row, and only the next one to eat has the filled Add', async () => {
  const app = await foodPhone();
  let screen = await onFoods(app);
  assert.deepEqual(mealRows(screen), [['Breakfast', 'Test stew'], ['Lunch', ''], ['Snacks', ''], ['Dinner', 'Usually made-up beef bowl']]);
  assert.equal(filled(screen).length, 1);
  assert.match(filled(screen)[0], /data-slot="Lunch"/);

  await app.tap('addMeal', { slot: 'Lunch' });
  assert.match(app.sheet(), />Log a meal</);
  await app.tap('quickFood', { id: 'stew' });
  screen = app.screen();
  assert.match(filled(screen)[0], /data-slot="Snacks"/);
  await app.tap('undo');
  assert.match(filled(app.screen())[0], /data-slot="Lunch"/);

  app.run(`day(today()).skip = ['Lunch']; save(); render()`);
  assert.deepEqual(mealRows(app.screen())[1], ['Lunch', 'Skipped']);
  assert.match(filled(app.screen())[0], /data-slot="Snacks"/);
});

test('in the evening, Fits what is left and the plus add to that time’s meal, not to a missed breakfast', async () => {
  const app = await foodPhone();
  setClock(app, '2030-01-15T20:00:00');
  app.run(`const d = day(today()); d.entries = [mkEntry(food('stew'), 250, 'Lunch'), mkEntry(food('stew'), 300, 'Dinner')]; save(); render()`);
  let screen = await onFoods(app);
  assert.match(filled(screen)[0], /data-slot="Breakfast"/, 'the list still points at the missed meal');
  const slots = [...screen.split('id="ffits"')[1].split('id="fquick"')[0].matchAll(/data-a="fitAdd"[^>]*data-slot="(\w+)"/g)].map(m => m[1]);
  assert.ok(slots.length && slots.every(s => s === 'Dinner'), `Fits what is left adds to ${slots}`);

  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for dinner/);
  app.fire('input', { id: 'aq', dataset: {}, value: 'beef' });
  assert.match(text(app, '#afound'), /<h2>Add to Dinner<\/h2>/);
  await app.tap('quickMeal', { id: 'beef' });
  assert.deepEqual(app.json('entries(today()).map(e => e.slot)'), ['Lunch', 'Dinner', 'Dinner']);

  // after 22:00 it is Snacks, as on Today, also with dinner not logged
  setClock(app, '2030-01-15T23:00:00');
  app.run(`day(today()).entries = []; save()`);
  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for snacks/);
});

test('an eaten meal opens on Foods: edit, delete with Undo, and add more', async () => {
  const app = await foodPhone();
  await onFoods(app);
  assert.doesNotMatch(app.screen(), /data-a="editEntry"/);
  await app.tap('mealOpen', { slot: 'Breakfast' });
  assert.match(app.screen(), /data-a="addMeal" data-slot="Breakfast">Add to Breakfast</);
  const id = app.run('entries(today())[0].id');
  await editEntry(app, id);
  fill(app, { '#eg': '300', '#es': 'Breakfast', '#ea': '' });
  await app.tap('entryOk');
  assert.equal(todayTotals(app).kcal, 300);
  await editEntry(app, id);
  await app.tap('entryDel');
  assert.equal(todayTotals(app).kcal, 0);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 300);
});

test('Carbs and fat opens to both, and the training day or rest day choice', async () => {
  const app = await foodPhone();
  app.run('S.targets.trainOn = true; save()');
  let screen = await onFoods(app);
  assert.match(screen, /data-a="carbsFat" aria-expanded="false"/);
  assert.doesNotMatch(screen, /class="macro"|data-a="dayKind"/);
  await app.tap('carbsFat');
  screen = app.screen();
  assert.match(screen, /<b>Carbs<\/b><span>287 g left</);
  assert.match(screen, /<b>Fat<\/b><span>65 g left</);
  await app.tap('dayKind', { v: 'train' });
  assert.equal(app.run('isTraining(today())'), true);
  assert.match(app.screen(), /kcal eaten\. Training day target/);
});

test('usual days and marking the day complete are on Foods, paste and copy last day behind the plus', async () => {
  const app = await foodPhone();
  await onFoods(app);
  app.clipboard = 'Lunch | Test stew | 100 g';
  await fromPlus(app, 'paste');
  await app.tap('plOk');
  assert.equal(todayTotals(app).kcal, 350);
  await fromPlus(app, 'copyPrev');
  assert.equal(todayTotals(app).kcal, 650);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 350);
  await app.tap('days');
  assert.match(app.sheet(), />Usual days</);
  await app.tap('close');
  await app.tap('complete');
  assert.equal(app.run('S.log[today()].complete'), true);
  assert.match(app.screen(), /Day is complete\. Tap to reopen/);
  assert.equal(filled(app.screen()).length, 0, 'a complete day asks for nothing');
});

test('an earlier day is reached from Foods, and the tab comes back to today', async () => {
  const app = await foodPhone();
  await onFoods(app);
  await app.tap('day', { n: '-1' });
  assert.match(app.screen(), /<h2>Meals<\/h2>/);
  // the plus adds to today, so what goes on this day is here
  assert.match(app.screen(), /data-a="paste"[\s\S]*data-a="copyPrev"[\s\S]*data-a="days"/);
  assert.match(app.screen(), /data-a="day" data-n="1"/);
  await onFoods(app);
  assert.match(app.screen(), /Today’s meals/);
});

test('the plus opens Add: search, then the next meal’s food, paste, copy last day and weight', async () => {
  const app = await foodPhone();
  app.run(`S.weights['2030-01-14'] = 82; save()`);
  await app.tap('tab', { t: 'train' });
  await app.tap('navAdd');
  assert.equal(app.run('ui.tab'), 'train', 'it adds over whatever screen is open');
  const sheet = app.sheet();
  assert.match(sheet, /id="shttl">Add</);
  assert.match(sheet, /placeholder="Search your foods"/);
  assert.deepEqual([...sheet.matchAll(/<span class="nm">([^<]+)/g)].map(m => m[1]), ['Food for lunch', 'Paste a meal', 'Copy last day', 'Weight']);
  assert.match(sheet, /2,350 kcal and 135 g protein left/);
  assert.match(sheet, /Last: 82 kg, yesterday|Last: 180\.8 lb, yesterday/);

  app.fire('input', { id: 'aq', dataset: {}, value: 'beef' });
  assert.match(text(app, '#afound'), /<h2>Add to Lunch<\/h2>[\s\S]*Made-up beef bowl/);
  await app.tap('quickMeal', { id: 'beef' });
  assert.equal(todayTotals(app).kcal, 450);

  await app.tap('navAdd');
  await fromPlus(app, 'copyPrev');
  assert.equal(app.sheet(), '', 'the sheet closes, so Undo is in reach');
  assert.equal(todayTotals(app).kcal, 750);
  await app.tap('undo');

  await app.tap('navAdd');
  await app.tap('weigh', { k: '2030-01-15' });
  assert.match(app.sheet(), />Log weight</);
});

test('an empty meal offers to repeat the last one, from Foods and from the plus', async () => {
  const app = await foodPhone();
  await onFoods(app);
  await app.tap('addMeal', { slot: 'Dinner' });
  assert.match(app.sheet(), /Repeat yesterday<small>Made-up beef bowl, 300 kcal</);
  await app.tap('copySlot', { slot: 'Dinner', k: '2030-01-14' });
  assert.equal(app.sheet(), '');
  assert.equal(todayTotals(app).kcal, 550);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 250);
});

// A made-up saved meal of two foods, 500 kcal, on a phone with a watch, at noon
function oatsPhone() {
  const phone = phoneInbox(), app = watchApp(phone);
  setClock(app, '2030-01-15T12:00:00');
  app.run(`ui.date = ui.now = today();
    S.foods.push({ id: 'oats', name: 'Test oats', kcal: 400, p: 10, c: 60, f: 8, src: 'manual' },
      { id: 'milk', name: 'Test milk', kcal: 100, p: 5, c: 5, f: 4, src: 'manual' });
    S.meals.push({ id: 'bowl', name: 'Made-up oats', items: [{ foodId: 'oats', g: 100 }, { foodId: 'milk', g: 100 }] }); save(); render()`);
  return { app, phone };
}
async function logOats(app) {
  app.run(`openPicker('log', 'Lunch')`);
  await app.tap('ptab', { t: 'meals' });
  await app.tap('quickMeal', { id: 'bowl' });
}
const watchOats = (app, phone) => arrive(app, phone, { ...meal('w1', '2030-01-15', '11:00'), group: 'Made-up oats',
  items: [{ foodId: 'oats', name: 'Test oats', g: 100, kcal: 400, p: 10, c: 60, f: 8 }, { foodId: 'milk', name: 'Test milk', g: 100, kcal: 100, p: 5, c: 5, f: 4 }] });
// the rows of a saved meal in the open Lunch, as [items, kcal]
const mealGroups = app => [...app.screen().matchAll(/data-a="grp" data-key="([^"]*)"[^>]*><span class="nm">[^<]*<small>(\d+) items[\s\S]*?<span class="k">([\d,]+)/g)]
  .map(([, key, items, kcal]) => ({ key, row: [Number(items), kcal] }));
const groupRows = app => mealGroups(app).map(g => g.row);
const openLunch = async app => { await app.tap('tab', { t: 'foods' }); if (!app.screen().includes('data-a="addMeal" data-slot="Lunch"')) await app.tap('mealOpen', { slot: 'Lunch' }); };
// opens the nth row of a saved meal and taps its Remove
async function removeGroup(app, n) {
  await app.tap('grp', { key: mealGroups(app)[n].key });
  const [button] = app.screen().match(/<button[^>]*data-a="grpDel"[^>]*>/);
  await app.tap('grpDel', Object.fromEntries([...button.matchAll(/data-(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]])));
}
const logged = (app, day = 'today()') => app.json(`entries(${day})`);
const TWICE = [[2, '500'], [2, '500']];

test('a saved meal logged on the iPhone and then on the watch is two rows, and Remove takes only the one tapped', async () => {
  const { app, phone } = oatsPhone();
  await logOats(app);
  watchOats(app, phone);
  await openLunch(app);
  assert.deepEqual(groupRows(app), TWICE);

  const both = logged(app), fromPhone = both.filter(e => !e.from), fromWatch = both.filter(e => e.from === 'w1');
  await removeGroup(app, 0);
  assert.deepEqual(logged(app), fromWatch);
  await app.tap('undo');
  assert.deepEqual(logged(app), both, 'Undo puts back exactly what was removed');

  await app.tap('grp', { key: mealGroups(app)[0].key }); // closes the row that is still open
  await removeGroup(app, 1);
  assert.deepEqual(logged(app), fromPhone);
  await app.tap('undo');
  assert.deepEqual(logged(app), both);
});

test('the same saved meal logged twice on the iPhone is two rows, and each opens and is removed by itself', async () => {
  const { app } = oatsPhone();
  await logOats(app);
  setClock(app, '2030-01-15T12:00:01');
  await logOats(app);
  await openLunch(app);
  assert.deepEqual(groupRows(app), TWICE);

  const both = logged(app);
  await app.tap('grp', { key: mealGroups(app)[1].key });
  assert.equal(app.screen().match(/data-a="editEntry"/g).length, 2, 'only the foods of the row tapped');
  await app.tap('grp', { key: mealGroups(app)[1].key });
  await removeGroup(app, 1);
  assert.deepEqual(logged(app), both.slice(0, 2));
  assert.equal(app.screen().match(/data-a="editEntry"/g), null, 'the row left does not open by itself');
  await app.tap('undo');
  assert.deepEqual(logged(app), both);
});

test('an older day without times keeps one row by name, and a later logging on it is a row of its own', async () => {
  const { app } = oatsPhone();
  app.run(`for (const n of [1, 2]) day(addDays(today(), -1)).entries.push(...S.meals.at(-1).items.map(i => { const e = mkEntry(food(i.foodId), i.g, 'Lunch', 'Made-up oats'); delete e.at; return e; })); save()`);
  await app.tap('tab', { t: 'foods' });
  await app.tap('day', { n: '-1' });
  await app.tap('mealOpen', { slot: 'Lunch' });
  assert.deepEqual(groupRows(app), [[4, '1,000']]);

  const older = logged(app, 'ui.date');
  await logOats(app);
  assert.deepEqual(groupRows(app), [[4, '1,000'], [2, '500']]);
  const all = logged(app, 'ui.date');
  await removeGroup(app, 0);
  assert.deepEqual(logged(app, 'ui.date'), all.slice(4));
  await app.tap('undo');
  assert.deepEqual(logged(app, 'ui.date'), all);
  await app.tap('grp', { key: mealGroups(app)[0].key });
  await removeGroup(app, 1);
  assert.deepEqual(logged(app, 'ui.date'), older);
});

test('foods of one logging stay in one row: stamped a few milliseconds apart, or edited after the watch sent them', async () => {
  const { app, phone } = oatsPhone();
  await logOats(app);
  app.run('entries(today())[1].at += 7; save()'); // each food reads the clock for itself
  watchOats(app, phone);
  await openLunch(app);
  assert.deepEqual(groupRows(app), TWICE);

  await app.tap('grp', { key: mealGroups(app)[1].key });
  const id = logged(app).find(e => e.from === 'w1').id;
  await editEntry(app, id);
  fill(app, { '#eg': '200', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk'); // drops the watch's mark from this food
  assert.deepEqual(groupRows(app), [[2, '500'], [2, '900']]);
  assert.equal(app.screen().match(/data-a="editEntry"/g).length, 2, 'the row stays open');
});

test('copying a day keeps two loggings of a saved meal as two rows', async () => {
  const { app } = oatsPhone();
  await logOats(app);
  setClock(app, '2030-01-15T18:00:00');
  await logOats(app);
  setClock(app, '2030-01-16T12:00:00');
  app.run('ui.date = ui.now = today(); render()');
  await fromPlus(app, 'copyPrev');
  await openLunch(app);
  assert.deepEqual(groupRows(app), TWICE);

  app.run('day(today()).entries = []; save(); render()');
  app.run(`ctx.pick = { slot: 'Lunch' }; A.copySlot({ slot: 'Lunch', k: addDays(today(), -1) })`);
  assert.deepEqual(groupRows(app), TWICE);
});

test('a usual day saved with the same meal twice comes back as two rows', async () => {
  const { app, phone } = oatsPhone();
  await logOats(app);
  watchOats(app, phone);
  await app.tap('tab', { t: 'foods' });
  await app.tap('days');
  fill(app, { '#dn': 'Made-up day' });
  await app.tap('daySave');
  const id = app.run('S.days.at(-1).id');
  const addDay = async () => {
    app.run('closeSheet(); day(today()).entries = []; save(); render()');
    await app.tap('days');
    await app.tap('dayLog', { id });
    await openLunch(app);
  };

  setClock(app, '2030-01-16T12:00:00');
  app.run('ui.date = ui.now = today(); render()');
  await addDay();
  assert.deepEqual(groupRows(app), TWICE);
  const both = logged(app);
  await removeGroup(app, 0);
  assert.deepEqual(logged(app), both.slice(2));

  app.run('for (const e of S.days.at(-1).entries) delete e.at; save()'); // a day saved by an older app
  await addDay();
  assert.deepEqual(groupRows(app), [[4, '1,000']]);
});

test('two pasted lines of the same saved meal are two rows', async () => {
  const { app } = oatsPhone();
  await logByPaste(app, 'lunch | Made-up oats\nlunch | Made-up oats');
  await openLunch(app);
  assert.deepEqual(groupRows(app), TWICE);
  const both = logged(app);
  await removeGroup(app, 1);
  assert.deepEqual(logged(app), both.slice(0, 2));
});
