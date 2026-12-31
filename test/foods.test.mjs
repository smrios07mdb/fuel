// Tests of page/foods.js: food, meals and the log.
// Shared helpers are in helpers.mjs. Run: node --test test/foods.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { flush, openApp, fromPlus, logByPaste, text, openMealOf, editEntry, todayTotals, rounded, LINES, LINES_TOTAL, fill, setClock, phoneInbox, watchApp, arrive, meal, tapTime, eatDays, moveTo, entryOf } from './helpers.mjs';

test('pasted food is logged with the right totals and is still there after a reload', async () => {
  const app = openApp();
  app.clipboard = LINES;
  await fromPlus(app, 'paste');
  assert.match(app.sheet(), />One food on each line, as in the example</);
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
const mealRows = screen => [...screen.matchAll(/class="row meal[^"]*"[\s\S]*?<span class="nm">(\w+)(?:<small>(.*?)<\/small>)?/g)].map(m => [m[1], m[2] || '']);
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
  assert.deepEqual(mealRows(screen), [['Breakfast', 'Test stew'], ['Lunch', ''], ['Snacks', ''], ['Dinner', 'Usually made-up beef bowl · 300\u00a0kcal']]);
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

// What one tap on Add logs: the usual, with the amount it had the last time it was logged in that meal.
const addButton = (screen, slot) => screen.match(new RegExp(`<button class="btn[^"]*" data-a="(\\w+)" data-slot="${slot}" aria-label="([^"]*)"`)).slice(1);
const rowSays = (screen, slot) => mealRows(screen).find(r => r[0] === slot)[1].replaceAll('\u00a0', ' ');
const eaten = app => app.json('entries(today()).filter(e => e.slot !== "Breakfast").map(e => [e.slot, e.name, e.group, e.g, e.kcal, !!e.copied])');

test('Add on a meal with a usual food logs the grams of its last time there in one tap, with Undo', async () => {
  const app = await foodPhone();
  app.run(`day('2030-01-13').entries.push(mkEntry(food('stew'), 500, 'Snacks'));
    day('2030-01-14').entries.push(mkEntry(food('stew'), 620, 'Snacks'), mkEntry(food('stew'), 90, 'Lunch')); save()`);
  let screen = await onFoods(app);
  assert.equal(rowSays(screen, 'Snacks'), 'Usually test stew, 620 g · 620 kcal', 'the last time in Snacks, not the 90 g at lunch');
  assert.deepEqual(addButton(screen, 'Snacks'), ['addUsual', 'Add Test stew to Snacks']);

  await app.tap('addUsual', { slot: 'Snacks' });
  assert.equal(app.sheet(), '', 'no picker');
  assert.deepEqual(eaten(app), [['Snacks', 'Test stew', '', 620, 620, false]]);
  assert.match(text(app, '#toast'), /Test stew added to Snacks<\/span><button data-a="undo">Undo/);
  await app.tap('undo');
  assert.deepEqual(eaten(app), []);
  assert.equal(rowSays(app.screen(), 'Snacks'), 'Usually test stew, 620 g · 620 kcal');

  // a tap on the row itself opens the picker
  await app.tap('addMeal', { slot: 'Snacks' });
  assert.match(app.sheet(), />Log a meal</);
});

test('a usual saved meal is logged at the size of its last time, with every ingredient as then', async () => {
  const app = await foodPhone();
  // the last one was half, with an ingredient that is not in the saved meal
  app.run(`S.foods.push({ id: 'oil', name: 'Made-up oil', kcal: 900, p: 0, c: 0, f: 100, src: 'manual' });
    day('2030-01-14').entries = [mkEntry(food('stew'), 100, 'Dinner', 'Made-up beef bowl'), mkEntry(food('oil'), 10, 'Dinner', 'Made-up beef bowl')]; save()`);
  const screen = await onFoods(app);
  assert.equal(rowSays(screen, 'Dinner'), 'Usually made-up beef bowl · 190 kcal');
  await app.tap('addUsual', { slot: 'Dinner' });
  assert.deepEqual(eaten(app), [['Dinner', 'Test stew', 'Made-up beef bowl', 100, 100, false], ['Dinner', 'Made-up oil', 'Made-up beef bowl', 10, 90, false]]);
  assert.equal(app.run('loggings(entries(today()).filter(e => e.slot === "Dinner")).length'), 1, 'one meal, one row');

  // an ingredient deleted since keeps the numbers it had, so the meal stays whole
  await app.tap('undo');
  app.run(`S.foods = S.foods.filter(f => f.id !== 'oil'); save(); render()`);
  assert.equal(rowSays(app.screen(), 'Dinner'), 'Usually made-up beef bowl · 190 kcal');
});

test('a usual logs the food’s numbers of now, and an estimate keeps those of its last time', async () => {
  const app = await foodPhone();
  app.run(`S.foods.push({ id: 'guess', name: 'Made-up guess', kcal: 100, p: 1, c: 1, f: 1, src: 'est' });
    for (const k of ['2030-01-13', '2030-01-14']) day(k).entries.push({ ...mkEntry(food('guess'), 200, 'Lunch'), kcal: 333 });
    food('stew').kcal = 110; save()`);
  const screen = await onFoods(app);
  assert.equal(rowSays(screen, 'Lunch'), 'Usually made-up guess, 200 g · 333 kcal');
  assert.equal(rowSays(screen, 'Dinner'), 'Usually made-up beef bowl · 330 kcal');
});

test('with the usual food or meal gone from Saved foods, Add opens the picker', async () => {
  const app = await foodPhone();
  app.run(`for (const k of ['2030-01-13', '2030-01-14']) day(k).entries.push({ ...mkEntry(food('stew'), 100, 'Lunch'), foodId: 'gone', name: 'Old soup' });
    S.meals = S.meals.filter(m => m.id !== 'beef'); save()`);
  const screen = await onFoods(app);
  assert.equal(rowSays(screen, 'Lunch'), 'Usually old soup', 'no amount: a tap would not log it');
  assert.equal(rowSays(screen, 'Dinner'), 'Usually made-up beef bowl');
  for (const slot of ['Lunch', 'Dinner', 'Snacks']) assert.deepEqual(addButton(screen, slot), ['addMeal', `Add to ${slot}`], slot);
  await app.tap('addMeal', { slot: 'Dinner' });
  assert.match(app.sheet(), />Log a meal</);
});

// A lunch of separate foods, not saved as a meal. days: what was at lunch so many days ago, as [food, grams, saved meal]
async function lunchPhone(days) {
  const app = await foodPhone();
  app.run(`for (const [id, name, kcal] of [['chick', 'Made-up chicken', 160], ['rice', 'Made-up rice', 130], ['cake', 'Made-up cake', 400]])
      S.foods.push({ id, name, kcal, p: 10, c: 10, f: 2, src: 'manual' });
    for (const [ago, list] of Object.entries(${JSON.stringify(days)}))
      day(addDays(today(), -ago)).entries.push(...list.map(([id, g, meal]) => mkEntry(food(id), g, 'Lunch', meal)));
    save(); render()`);
  return app;
}
const atLunch = app => app.json('entries(today()).filter(e => e.slot === "Lunch").map(e => [e.name, e.group, e.g, e.kcal])');
const both = [['chick', 150], ['rice', 180]];
// kcal left as Foods says it, and as the watch works it out from the pack
const leftOnFoods = app => Number(app.screen().match(/<b>([\d,]+)<\/b> kcal left/)[1].replace(',', ''));
const leftOnWatch = app => app.run(`(p => Math.round((p.training ? p.targets.train : p.targets.rest).kcal - p.eaten.kcal))(makePack())`);

test('a lunch of separate foods is logged whole in one tap, and one Undo takes it all back', async () => {
  const app = await lunchPhone({ 1: both, 2: both, 3: both });
  const screen = await onFoods(app), before = app.run('JSON.stringify(entries(today()))');
  assert.equal(rowSays(screen, 'Lunch'), 'Last time: made-up chicken + made-up rice, 330 g · 474 kcal');
  assert.deepEqual(addButton(screen, 'Lunch').map(s => s.replaceAll('\u00a0', ' ')), ['addUsual', 'Add made-up chicken + made-up rice to Lunch']);
  assert.equal(leftOnWatch(app), leftOnFoods(app));

  await app.tap('addUsual', { slot: 'Lunch' });
  assert.deepEqual(atLunch(app), [['Made-up chicken', '', 150, 240], ['Made-up rice', '', 180, 234]]);
  assert.match(text(app, '#toast'), /2 foods added to Lunch<\/span><button data-a="undo">Undo/);
  assert.equal(leftOnFoods(app), 2350 - 474);
  assert.equal(leftOnWatch(app), leftOnFoods(app));

  await app.tap('undo');
  assert.equal(app.run('JSON.stringify(entries(today()))'), before);
  assert.equal(leftOnFoods(app), 2350);
  assert.equal(leftOnWatch(app), leftOnFoods(app));
});

test('a meal that is usually one food logs that food, also when the last time had more beside it', async () => {
  const one = [['chick', 150]];
  const app = await lunchPhone({ 1: both, 2: one, 3: one });
  assert.equal(rowSays(await onFoods(app), 'Lunch'), 'Usually made-up chicken, 150 g · 240 kcal');
  await app.tap('addUsual', { slot: 'Lunch' });
  assert.deepEqual(atLunch(app), [['Made-up chicken', '', 150, 240]]);
  assert.match(text(app, '#toast'), /Made-up chicken added to Lunch</);

  // alone on half of its days is not usually
  await app.tap('undo');
  app.run(`day(addDays(today(), -3)).entries = []; save(); render()`);
  assert.equal(rowSays(app.screen(), 'Lunch'), 'Last time: made-up chicken + made-up rice, 330 g · 474 kcal');
});

test('the row names all that one tap logs, also when the last time was not like the others', async () => {
  // yesterday's lunch had none of the usual food, so it is not the last time of it
  const app = await lunchPhone({ 1: [['cake', 90]], 2: [['chick', 100], ['cake', 200], ['stew', 200, 'Made-up beef bowl']], 3: both, 4: both });
  assert.equal(rowSays(await onFoods(app), 'Lunch'), 'Last time: made-up chicken + made-up cake + made-up beef bowl, 500 g · 1,160 kcal');
  await app.tap('addUsual', { slot: 'Lunch' });
  assert.deepEqual(atLunch(app), [['Made-up chicken', '', 100, 160], ['Made-up cake', '', 200, 800], ['Test stew', 'Made-up beef bowl', 200, 200]]);
  assert.match(text(app, '#toast'), /3 foods added to Lunch</);
});

test('a saved meal with a food beside it is logged whole, whichever was logged first', async () => {
  const meal = ['stew', 200, 'Made-up beef bowl'], side = ['cake', 50];
  for (const [list, said] of [[[meal, side], 'made-up beef bowl + made-up cake'], [[side, meal], 'made-up cake + made-up beef bowl']]) {
    const app = await lunchPhone({ 1: list, 2: list });
    assert.equal(rowSays(await onFoods(app), 'Lunch'), `Last time: ${said}, 250 g · 400 kcal`);
    await app.tap('addUsual', { slot: 'Lunch' });
    assert.equal(atLunch(app).length, 2);
    assert.match(text(app, '#toast'), /2 foods added to Lunch</);
    await app.tap('undo');
    assert.deepEqual(atLunch(app), []);
  }
});

test('a lunch of separate foods stays whole without one of them, and opens the picker without all', async () => {
  const app = await lunchPhone({ 1: both, 2: both });
  app.run(`S.foods = S.foods.filter(f => f.id !== 'rice'); food('chick').kcal = 200; save(); render()`);
  assert.equal(rowSays(await onFoods(app), 'Lunch'), 'Last time: made-up chicken + made-up rice, 330 g · 534 kcal');
  app.run(`S.foods = S.foods.filter(f => f.id !== 'chick'); save(); render()`);
  const screen = app.screen();
  assert.match(rowSays(screen, 'Lunch'), /^Usually made-up (chicken|rice)$/);
  assert.deepEqual(addButton(screen, 'Lunch'), ['addMeal', 'Add to Lunch']);
});

test('Fits what is left is one row that opens the list in a sheet, and Add there logs with Undo', async () => {
  const app = await foodPhone();
  let screen = await onFoods(app);
  assert.doesNotMatch(screen, /data-a="fit(Add|Open)"/);
  const count = Number(screen.match(/Fits what is left<small>(\d+) foods? (?:and|or) meals?</)[1]);
  await app.tap('fitsOpen');
  assert.match(app.sheet(), />Fits what is left</);
  assert.equal(app.sheet().match(/data-a="fitAdd"/g).length, count);
  assert.equal(filled(app.sheet()).length, 1);

  // Back from an amount returns to this list
  await app.tap('fitOpen', { f: 'stew', g: '100', slot: 'Lunch' });
  await app.tap('backPick');
  assert.match(app.sheet(), />Fits what is left</);

  await app.tap('fitAdd', { f: 'stew', g: '100', slot: 'Lunch' });
  assert.equal(app.sheet(), '', 'the sheet closes, so Undo is in reach');
  assert.equal(todayTotals(app).kcal, 350);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 250);
});

test('in the evening, Fits what is left and the plus add to that time’s meal, not to a missed breakfast', async () => {
  const app = await foodPhone();
  setClock(app, '2030-01-15T20:00:00');
  app.run(`const d = day(today()); d.entries = [mkEntry(food('stew'), 250, 'Lunch'), mkEntry(food('stew'), 300, 'Dinner')]; save(); render()`);
  let screen = await onFoods(app);
  assert.match(filled(screen)[0], /data-slot="Breakfast"/, 'the list still points at the missed meal');
  await app.tap('fitsOpen');
  const slots = [...app.sheet().matchAll(/data-a="fitAdd"[^>]*data-slot="(\w+)"/g)].map(m => m[1]);
  await app.tap('close');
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

test('food from midnight to 4 AM is a snack of the new day, and Apple Health gets its real time', async () => {
  const app = await foodPhone();
  setClock(app, '2030-01-16T00:20:00');
  app.run('ui.date = ui.now = today(); render()');
  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for snacks/);
  app.fire('input', { id: 'aq', dataset: {}, value: 'beef' });
  await app.tap('quickMeal', { id: 'beef' });
  // also a second one, with Snacks already eaten: not dinner
  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for snacks/);
  assert.deepEqual(app.json('entries(today()).map(e => e.slot)'), ['Snacks']);
  assert.equal(app.json('dayKcal(today())'), 200, 'the calories stay on the new day');

  const sent = () => app.json('healthRecords(today()).filter(r => r.kind === "food" && r.day === today()).map(r => [r.slot, r.at])');
  const at = time => new Date(time).getTime();
  assert.deepEqual(sent(), [['Snacks', at('2030-01-16T00:20:00')]]);

  setClock(app, '2030-01-16T07:30:00');
  app.run('render()');
  const screen = await onFoods(app);
  assert.match(filled(screen)[0], /data-slot="Breakfast"/, 'breakfast is still to eat');

  const slotAt = time => { setClock(app, `2030-01-16T${time}:00`); return app.run('slotNow()'); };
  assert.deepEqual(['00:00', '03:59', '04:00', '23:00'].map(slotAt), ['Snacks', 'Snacks', 'Breakfast', 'Snacks']);

  // Another snack, or one logged after midnight to the day before, keeps the usual 3 PM.
  setClock(app, '2030-01-16T16:00:00');
  app.run(`day(today()).entries = [mkEntry(food('stew'), 100, 'Snacks')];
    day(addDays(today(), -1)).entries.push({ ...mkEntry(food('stew'), 100, 'Snacks'), at: new Date('2030-01-16T00:20:00').getTime() })`);
  assert.deepEqual(sent(), [['Snacks', at('2030-01-16T15:00:00')]]);
  assert.deepEqual(app.json('healthRecords(addDays(today(), -1)).filter(r => r.slot === "Snacks" && r.day !== today()).map(r => r.at)'),
    [at('2030-01-15T15:00:00')]);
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
  assert.match(app.screen(), />Mark day complete<\/span>/);
  await app.tap('complete');
  assert.equal(app.run('S.log[today()].complete'), true);
  assert.match(text(app, '#toast'), /Day complete\. It now counts in your averages and daily burn\./);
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
  // the arrows hold the date, under the title (docs/look.md). In the iPhone app nothing is left at the top right
  assert.match(app.screen(), /<h1>Foods<\/h1><div class="dayrow"><button [^>]*data-a="day" data-n="-1"[^>]*>.*?<\/button><p>[^<]+<\/p><button [^>]*data-a="day" data-n="1"/);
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

/* ---------- USDA search ---------- */
// made-up answers in the shape of a USDA search. 1003 protein, 1004 fat, 1005 carbs, 1008 and 2047 kcal, 1085 the other fat number
const usdaFood = (description, nutrients) => ({ fdcId: description, description, foodNutrients: Object.entries(nutrients).map(([id, value]) => ({ nutrientId: +id, value })) });
const usdaAnswer = foods => ({ ok: true, status: 200, json: async () => ({ foods }) });
function usdaPhone(fetch) {
  const app = openApp();
  app.context.fetch = fetch;
  app.run("openPicker('log','Lunch','usda')");
  app.search = q => app.run(`ctx.pick.q=${JSON.stringify(q)};usdaSearch()`);
  app.list = () => text(app, '#plist');
  return app;
}

test('a USDA oil reads its fat from the other number, and a food with no calories and a number missing is left out', async () => {
  const app = usdaPhone(async () => usdaAnswer([
    usdaFood('Made-up oil', { 1085: 93.7 }),
    usdaFood('Made-up dry beans', { 1003: 24.4, 1004: 1.5 }),
    usdaFood('Made-up berries', { 1003: 1.5 }),
    usdaFood('Made-up lean fat', { 1004: 80 }),
    usdaFood('Made-up mix', { 1003: 10, 1005: 20, 1085: 5 }),
    usdaFood('Made-up fish', { 1003: 29, 2047: 206, 1085: 10 }),
    usdaFood('Made-up paste', { 1003: 5, 1004: 2, 1005: 8, 1085: 50 }),
  ]));
  await app.search('made up');
  assert.deepEqual(app.json('ctx.pick.usda.map(f => [f.name, f.kcal, f.p, f.c, f.f])'), [
    ['Made-up oil', 843.3, 0, 0, 93.7],
    ['Made-up mix', 165, 10, 20, 5],
    ['Made-up fish', 206, 29, 0, 10],
    ['Made-up paste', 70, 5, 8, 2],
  ]);
});

test('a USDA search with no connection says so, whatever the browser calls the fault', async () => {
  for (const fetch of [
    async () => { throw new TypeError('Load failed'); }, // Safari and the iPhone app
    async () => { throw new TypeError('Failed to fetch'); },
    async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected EOF'); } }), // a cut-off answer
  ]) {
    const app = usdaPhone(fetch);
    await app.search('rice');
    assert.match(app.list(), /Could not reach USDA\. Check your connection\./);
  }
  const limited = usdaPhone(async () => ({ ok: false, status: 429 }));
  await limited.search('rice');
  assert.match(limited.list(), /Rate limit reached/);
});

test('a USDA search with no answer stops after 15 seconds', async () => {
  const app = usdaPhone((url, o) => new Promise((done, fail) => o?.signal?.addEventListener('abort', () => fail(o.signal.reason))));
  const timers = [];
  app.context.setTimeout = (fn, ms) => timers.push({ fn, ms });
  const search = app.search('rice');
  assert.match(app.list(), /Searching…/);
  const limit = timers.find(t => t.ms === 15000);
  assert.ok(limit, 'a 15 second limit');
  limit.fn();
  await search;
  assert.match(app.list(), /Could not reach USDA\. Check your connection\./);
});

test('a late answer to an older USDA search does not replace the newer one', async () => {
  const answers = [];
  const app = usdaPhone(() => new Promise((done, fail) => answers.push({ done, fail })));
  const salmon = app.search('salmon'), rice = app.search('rice');
  answers[1].done(usdaAnswer([usdaFood('Made-up rice', { 1008: 123 })]));
  await rice;
  answers[0].done(usdaAnswer([usdaFood('Made-up salmon', { 1008: 208 })]));
  await salmon;
  assert.match(app.list(), /Made-up rice/);
  assert.doesNotMatch(app.list(), /salmon/);

  const eggs = app.search('eggs'), oats = app.search('oats');
  answers[2].fail(new TypeError('Load failed'));
  await eggs;
  assert.match(app.list(), /Searching…/, 'an older failure says nothing about the newer search');
  answers[3].done(usdaAnswer([usdaFood('Made-up oats', { 1008: 379 })]));
  await oats;
  assert.match(app.list(), /Made-up oats/);
});

/* ---------- pasted amounts ---------- */
// the seed foods: Protein powder has a 30 g scoop, Egg a 50 g large egg, Oats bowl is a saved meal
const readLine = (app, line) => app.json(`parseLog(${JSON.stringify(line)}, today()).map(i => ({ kind: i.kind, g: r1(i.g || 0), kcal: r0(i.kcal || 0), scale: i.scale, msg: i.msg }))[0]`);

test('a pasted amount can be a fraction', () => {
  const app = openApp();
  for (const [amount, g] of [['1/2 scoop', 15], ['½ scoop', 15], ['1 1/2 scoops', 45], ['1½ scoops', 45], ['1 ½ scoops', 45], ['3/4 scoop', 22.5], ['1/2', 15], ['1/2 a scoop', 15]]) {
    assert.equal(readLine(app, `lunch | Protein powder, whey | ${amount}`).g, g, amount);
  }
  for (const amount of ['1/2x', '½x', '0.5x', '1/2 serving']) assert.equal(readLine(app, `lunch | Oats bowl | ${amount}`).scale, 0.5, amount);
  assert.equal(readLine(app, 'lunch | Oats bowl | 1 1/2x').scale, 1.5);
});

test('pasted grams and ounces can have words after them', () => {
  const app = openApp();
  for (const [amount, g] of [['100 g', 100], ['100g', 100], ['100 g raw', 100], ['100 grams, boiled', 100], ['100 g.', 100], ['100 g, 2 eggs', 100], ['8 oz cooked', 226.8], ['1 oz (28 g)', 28.3], ['1/2 lb raw', 226.8]]) {
    const line = readLine(app, `lunch | Egg, whole | ${amount}`);
    assert.deepEqual([line.kind, line.g], ['food', g], amount);
  }
  assert.equal(readLine(app, 'lunch | Egg, whole | 100 g raw').kcal, 143);
});

test('a pasted unit that is not the food’s serving skips the line and says what to write', async () => {
  const app = openApp();
  for (const [name, amount, g] of [['Protein powder, whey', '2 scoops', 60], ['Protein powder, whey', '1 serving', 30], ['Egg, whole', '2 eggs', 100], ['Egg, whole', '2 large eggs', 100],
    ['Egg, whole', '2x', 100], ['Egg, whole', '2x, boiled', 100], ['Egg, whole', '2 x eggs', 100], ['Egg, whole', '2 eggs, boiled', 100], ['Bacon, cooked', '3 strips', 24]]) {
    assert.equal(readLine(app, `lunch | ${name} | ${amount}`).g, g, `${name} ${amount}`);
  }
  for (const [name, amount] of [['Protein powder, whey', '1 cup'], ['Protein powder, whey', '1-2 scoops'], ['Protein powder, whey', '1 and a half scoops'], ['Egg, whole', '1 cup'],
    ['Egg, whole', '2 x 50 g'], ['Egg, whole', '2 x cups'], ['Egg, whole', '1 lb 2 oz'], ['Oats bowl', '1 cup'], ['Oats bowl', '2 x 50 g']]) {
    const line = readLine(app, `lunch | ${name} | ${amount}`);
    assert.equal(line.kind, 'err', `${name} ${amount}`);
    assert.match(line.msg, /Write /, `${name} ${amount}`);
  }
  assert.match(readLine(app, 'lunch | Protein powder, whey | 1 cup').msg, /grams, like 100 g, or 1 serving \(scoop\)/);
  assert.match(readLine(app, 'lunch | Arugula | 1 cup').msg, /Add grams, like 100 g/);
  await logByPaste(app, 'lunch | Protein powder, whey | 1 cup');
  assert.equal(app.run('entries(today()).length'), 0);

  // a line with its own calories keeps them: the unit only said how much it weighed
  const own = readLine(app, 'lunch | Egg, whole | 1 cup | kcal=200 p=20 c=2 f=12');
  assert.deepEqual([own.kind, own.g, own.kcal], ['food', 50, 200]);
  assert.deepEqual([readLine(app, 'lunch | Made-up curry | 1 bowl | kcal=600 p=30 c=60 f=26').kind], ['new']);
});

test('a size word is the serving when the food calls its serving that', () => {
  const app = openApp();
  app.run("S.foods.push({ id: 'banana', name: 'Made-up banana', kcal: 89, p: 1.1, c: 23, f: 0.3, serving: { label: 'medium', g: 118 } })");
  for (const [name, amount, g] of [['Made-up banana', '1 medium banana', 118], ['Made-up banana', '2 medium', 236], ['Made-up banana', '2x medium', 236],
    ['Egg, whole', '2 large', 100], ['Egg, whole', '2 large, boiled', 100], ['Egg, whole', '2 x large eggs', 100]]) {
    const line = readLine(app, `lunch | ${name} | ${amount}`);
    assert.deepEqual([line.kind, line.g], ['food', g], `${name} ${amount}`);
  }
  for (const [name, amount] of [['Made-up banana', '1 large banana'], ['Made-up banana', '1 large'], ['Egg, whole', '2 medium']]) {
    assert.equal(readLine(app, `lunch | ${name} | ${amount}`).kind, 'err', `${name} ${amount}`);
  }
});

test('a food with no serving size logs a counted line that has its own calories', async () => {
  const app = openApp();
  app.run("S.foods.push({ id: 'stew', name: 'Made-up stew', kcal: 120, p: 8, c: 10, f: 5, serving: null })");
  const macros = 'kcal=600 p=30 c=60 f=26';
  const read = amount => readLine(app, `lunch | Made-up stew | ${amount} | ${macros}`);
  // no amount logged yet: the smallest weight that holds the macros
  for (const amount of ['1 bowl', '1 serving', '2x', '1/2']) assert.deepEqual([read(amount).kind, read(amount).g, read(amount).kcal], ['food', 119, 600], amount);
  await logByPaste(app, 'lunch | Made-up stew | 250 g');
  for (const amount of ['1 serving', '2x']) assert.equal(read(amount).g, 250, amount);
  assert.match(readLine(app, 'lunch | Made-up stew | 1 serving').msg, /Add grams, like 100 g/); // no calories on the line
});

test('a saved meal with a unit it cannot read is skipped, also with calories on the line', () => {
  const line = readLine(openApp(), 'lunch | Oats bowl | 1 bowl | kcal=600 p=30 c=60 f=26');
  assert.equal(line.kind, 'err');
  assert.match(line.msg, /Write 1x for all of it/);
});

/* ---------- amounts that round to nothing ---------- */
const oats = app => app.json(`S.foods.find(f => f.name.startsWith('Oats'))`);
const logged0 = app => app.json('entries(today()).map(e => e.g)');

test('an amount that rounds to 0 g is refused wherever it is typed or pasted', async () => {
  const app = openApp(), id = oats(app).id;
  app.run("openPicker('log','Lunch','foods')");
  await app.tap('pickFood', { id });
  app.fire('input', { id: 'amt', value: '0.04', dataset: {} });
  await app.tap('amtOk');
  assert.deepEqual(logged0(app), []);

  for (const line of ['lunch | Oats, rolled, dry | 0.04 g', 'lunch | Oats, rolled, dry | 0 g', 'lunch | Oats bowl | 0x', 'lunch | Oats bowl | 0.0001x',
    'lunch | Made-up tea | 0.04 g | kcal=0.1 p=0 c=0 f=0']) assert.equal(readLine(app, line).kind, 'err', line);

  // a saved meal with a pinch of something: the pinch is left out of a quarter, not logged as 0 g
  app.run(`S.meals.push({ id: 'pinch', name: 'Made-up porridge', items: [{ foodId: '${id}', g: 40 }, { foodId: S.foods[1].id, g: 0.1 }] })`);
  await logByPaste(app, 'lunch | Made-up porridge | 0.25x');
  assert.deepEqual(logged0(app), [10]);
  app.run("day(today()).entries = []; ctx.pick = { slot: 'Lunch' }; A.fitAdd({ m: 'pinch', s: '0.25', slot: 'Lunch' })");
  assert.deepEqual(logged0(app), [10]);
});

test('editing a logged row of 0 g takes the food’s own numbers, and the data still opens as a backup', async () => {
  const app = openApp(), f = oats(app);
  app.run(`day(today()).entries.push(mkEntry(food('${f.id}'), 0, 'Lunch')); save(); render()`); // a row an older version saved
  const id = app.run('entries(today())[0].id');
  await editEntry(app, id);
  fill(app, { '#eg': '5', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk');
  const [e] = app.json('entries(today())');
  assert.deepEqual([e.g, e.kcal, e.p], [5, f.kcal * 5 / 100, f.p * 5 / 100]);
  assert.ok(app.run('okData(JSON.parse(JSON.stringify(S)))'));

  await editEntry(app, id);
  fill(app, { '#eg': '0.04' });
  await app.tap('entryOk');
  assert.deepEqual(logged0(app), [5]);
});

/* ---------- recipes inside recipes ---------- */
// saves a recipe as its editor does
function saveRecipe(app, { id, name, items, cooked }) {
  app.run(id ? `openRecipe(food('${id}'))` : 'openRecipe(null)');
  if (items) app.run(`ctx.meal.items = ${JSON.stringify(items)}`);
  fill(app, { '#mn': name, '#ry': String(cooked), '#rp': '' });
  app.run('A.recipeOk()');
  return app.run(`S.foods.find(f => f.name === ${JSON.stringify(name)}).id`);
}
const per100 = (app, id) => app.run(`food('${id}').kcal`);
// 100 g oats cooked to 200 g, a dish of only that sauce, and a plate of only that dish
function saucePhone() {
  const app = openApp(), base = oats(app).id;
  const sauce = saveRecipe(app, { name: 'Made-up sauce', items: [{ foodId: base, g: 100 }], cooked: 200 });
  const dish = saveRecipe(app, { name: 'Made-up dish', items: [{ foodId: sauce, g: 100 }], cooked: 100 });
  const plate = saveRecipe(app, { name: 'Made-up plate', items: [{ foodId: dish, g: 100 }], cooked: 100 });
  const all = () => [sauce, dish, plate].map(id => per100(app, id));
  assert.deepEqual(all(), [189.5, 189.5, 189.5]);
  return { app, base, sauce, dish, plate, all };
}

test('saving a recipe updates the recipes built on it, and Undo takes all of it back', async () => {
  const { app, sauce, all } = saucePhone();
  saveRecipe(app, { id: sauce, name: 'Made-up sauce', cooked: 400 });
  assert.deepEqual(all(), [94.8, 94.8, 94.8]);
  assert.deepEqual(openApp(app.localStorage).json(`S.foods.filter(f => f.recipe).map(f => f.kcal)`), [94.8, 94.8, 94.8]);
  app.run('A.undo()');
  assert.deepEqual(all(), [189.5, 189.5, 189.5]);
});

test('a corrected food reaches a recipe inside a recipe, whichever was saved first', async () => {
  const { app, base, all } = saucePhone();
  app.run('S.foods.reverse(); save()'); // the plate comes before the dish, and the dish before the sauce
  app.run(`openFood(food('${base}'), null)`);
  fill(app, { '#fn': 'Oats', '#fper': '100', '#fk': '300', '#fp': '10', '#fc': '60', '#ff': '2', '#fsl': '', '#fsg': '', '#fpast': '1' });
  app.run('A.foodOk()');
  assert.deepEqual(all(), [150, 150, 150]);
});

test('recipes that use each other still save, and a recipe with a deleted food keeps its numbers and those built on it', () => {
  const { app, base, sauce, dish, plate, all } = saucePhone();
  saveRecipe(app, { id: sauce, name: 'Made-up sauce', items: [{ foodId: base, g: 100 }, { foodId: plate, g: 10 }], cooked: 200 });
  assert.equal(per100(app, sauce), 199, 'as it was saved');

  app.run(`S.foods = S.foods.filter(f => f.id !== '${base}'); save()`);
  saveRecipe(app, { id: sauce, name: 'Made-up sauce', cooked: 200 }); // the editor no longer lists the deleted food
  assert.deepEqual(all().slice(1), [199, 199], 'what a deleted food does to other recipes is not decided here');
  assert.ok(per100(app, dish) > per100(app, sauce));
});

/* ---------- a corrected food in saved usual days ---------- */
// 100 g of oats as the library has them (379 kcal), oats pasted with their own 500 kcal, and a food that is not corrected,
// saved as a usual day. The log is then emptied but for one of the oats, so the usual day holds more than the log does
function usualOats() {
  const app = openApp(), { id } = oats(app);
  app.run(`S.foods.push({ id: 'milk', name: 'Test milk', kcal: 100, p: 5, c: 5, f: 4, src: 'manual' });
    const own = { ...mkEntry(food('${id}'), 100, 'Dinner'), kcal: 500 };
    day(today()).entries.push(mkEntry(food('${id}'), 100, 'Breakfast'), own, mkEntry(food('milk'), 200, 'Lunch'));
    openDays()`);
  fill(app, { '#dn': 'Made-up day' });
  app.run('A.daySave(); closeSheet(); day(today()).entries.length = 1; save()');
  const usual = () => app.json('S.days[0].entries');
  const rows = () => usual().map(e => [e.name, e.kcal]);
  const edit = (name, kcal, past) => {
    app.run(`openFood(food('${id}'), null)`);
    const f = app.json(`food('${id}')`);
    fill(app, { '#fn': name, '#fper': '100', '#fk': String(kcal), '#fp': String(f.p), '#fc': String(f.c), '#ff': String(f.f),
      '#fsl': '', '#fsg': '', '#fpast': past });
    app.run('A.foodOk()');
  };
  return { app, id, name: oats(app).name, usual, rows, edit };
}

test('a food corrected for past entries too is corrected in saved usual days', () => {
  const { app, name, usual, rows, edit } = usualOats();
  edit(name, 300, '1');
  assert.deepEqual(rows(), [[name, 300], [name, 300], ['Test milk', 200]]);
  assert.match(text(app, '#toast'), /updated 1 past entry</, 'usual days are not counted as past entries');
  assert.deepEqual(openApp(app.localStorage).json('S.days[0].entries'), usual(), 'saved');

  app.run('day(today()).entries = []; openDays()');
  app.run('A.dayLog({ id: S.days[0].id })');
  assert.deepEqual(app.json('entries(today()).map(e => e.kcal)'), [300, 300, 200], 'and the day adds the new numbers');
});

test('a renamed food is renamed in saved usual days, with their numbers as saved', () => {
  const { name, usual, rows, edit } = usualOats();
  const before = usual();
  edit('Test porridge oats', 379, '1');
  assert.deepEqual(rows(), [['Test porridge oats', 379], ['Test porridge oats', 500], ['Test milk', 200]]);
  assert.deepEqual(usual().map(e => ({ ...e, name: '' })), before.map(e => ({ ...e, name: '' })), 'nothing but the name');
});

test('a food corrected for future entries only leaves saved usual days alone', () => {
  const { usual, edit } = usualOats();
  const before = usual();
  edit('Test porridge oats', 300, '0');
  assert.deepEqual(usual(), before);
});

test('Undo puts saved usual days back with the food and the log', () => {
  const { app, usual, edit } = usualOats();
  const saved = () => app.json('[S.foods, S.log, S.days]');
  const before = saved(), rows = usual();
  edit('Test porridge oats', 300, '1');
  assert.notDeepEqual(usual(), rows);
  app.run('A.undo()');
  assert.deepEqual(saved(), before);
  assert.deepEqual(openApp(app.localStorage).json('[S.foods, S.log, S.days]'), before, 'saved');
});

test('Foods on a past day shows what was left against that day’s target', async () => {
  const app = openApp();
  moveTo(app, '2030-03-04');
  eatDays(app, '2030-03-04', 1, 2000, 150);
  moveTo(app, '2030-03-06');
  app.run('S.targets.kcal = 2100; S.targets.p = 140; save()');
  await app.tap('tab', { t: 'foods' });
  app.run("ui.date = '2030-03-04'; render()");
  assert.match(app.screen(), /2,000 of 2,600 kcal eaten/);
  assert.match(app.screen(), /150 of 190 g eaten/);
  app.run('ui.date = today(); render()');
  assert.match(app.screen(), /0 of 2,100 kcal eaten/);
});

// The watch and the widgets work out what is left themselves: apple/FuelCore reads this same file and must give each number.
const LEFT_FIXTURE = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/food-left.json', import.meta.url);
test('what is left of kcal and protein on many made-up days, for the watch and the widgets to match', () => {
  const app = openApp();
  let seed = 1;
  const rand = n => (seed = (seed * 48271) % 2147483647) % n;
  const days = Array.from({ length: 400 }, (_, i) => {
    // Targets and foods in halves and tenths, and every other day eaten to within a gram and a kcal of the target,
    // where the order of rounding shows.
    const target = { kcal: 1600 + rand(3600) / 2, p: 120 + rand(200) / 2 };
    const near = i % 2 ? { kcal: target.kcal + (rand(21) - 10) / 10, p: target.p + (rand(21) - 10) / 10 } : null;
    const shares = Array.from({ length: 1 + rand(5) }, () => ({ g: 20 + rand(400), kcal: 40 + rand(3000) / 10, p: rand(300) / 10 }));
    const entries = near ? [near] : shares.map(f => ({ kcal: f.kcal * f.g / 100, p: f.p * f.g / 100 }));
    app.run(`Object.assign(S.targets, { kcal: ${target.kcal}, p: ${target.p}, trainOn: false });
      S.log[today()] = { entries: ${JSON.stringify(entries.map(e => ({ ...e, c: 0, f: 0, slot: 'Lunch' })))} }`);
    const figs = app.run('foodFigs(today())');
    const [kcal, p] = ['kcal', 'g protein'].map(unit => {
      const [, amount, word] = figs.match(new RegExp(`<b>([\\d,]+)</b> ${unit} (left|over)<`));
      return Number(amount.replaceAll(',', '')) * (word === 'over' ? -1 : 1);
    });
    assert.equal(/Protein target met/.test(app.run('leftLine(today())')), p <= 0);
    const { kcal: ek, p: ep } = todayTotals(app);
    return { target, eaten: { kcal: ek, p: ep }, left: { kcal, p } };
  });
  if (process.env.UPDATE_FIXTURES) writeFileSync(LEFT_FIXTURE, '[\n' + days.map(d => JSON.stringify(d)).join(',\n') + '\n]\n');
  assert.deepEqual(days, JSON.parse(readFileSync(LEFT_FIXTURE, 'utf8')), 'run with UPDATE_FIXTURES=1 if the page changed what it shows on purpose');
  const apart = days.filter(d => ['kcal', 'p'].some(k => Math.round(d.target[k] - d.eaten[k]) !== d.left[k]));
  assert.ok(apart.length > 50, `the days tell the two orders of rounding apart: ${apart.length}`);
});

// Two made-up weigh-ins in kilograms, and the sheet open on one of them. was: what its Save button names as that day
function weighPhone() {
  const app = openApp();
  app.run(`S.settings.unit='kg';S.weights={'2020-01-03':80,'2020-01-05':81.6466};S.body={'2020-01-05':{fat:18,lean:66}};S.weightTyped={};save()`);
  app.run(`openWeigh('2020-01-05')`);
  const was = (app.sheet().match(/data-a="saveW"[^>]*data-was="([^"]+)"/) || [])[1];
  const save = async (day, kg, fat = '18') => { fill(app, { '#wd': day, '#wv': kg, '#wf': fat }); await app.tap('saveW', { src: 'wv', date: 'wd', fat: 'wf', ...(was && { was }) }); };
  return { app, save, days: () => app.json('[S.weights, S.body]') };
}
const BEFORE = [{ '2020-01-03': 80, '2020-01-05': 81.6466 }, { '2020-01-05': { fat: 18, lean: 66 } }];

test('a new date in Edit weigh-in moves it and leaves nothing on the old day, and Undo moves it back', async () => {
  const { app, save, days } = weighPhone();
  await save('2020-01-04', '81.6');
  assert.deepEqual(days(), [{ '2020-01-03': 80, '2020-01-04': 81.6466 }, { '2020-01-04': { fat: 18, lean: 66 } }], 'as it was measured');
  assert.deepEqual(app.json('[S.weightBy, S.weightTyped]'), [{ '2020-01-05': 'deleted' }, { '2020-01-04': true }], 'as a delete and a typed weigh-in');
  await app.tap('undo');
  assert.deepEqual(days(), BEFORE);
});

test('a moved weigh-in takes the new numbers typed with it', async () => {
  const { save, days } = weighPhone();
  await save('2020-01-03', '79', '17');
  assert.deepEqual(days(), [{ '2020-01-03': 79 }, { '2020-01-03': { fat: 17 } }]);
});

test('a weigh-in is not saved on a day still to come', async () => {
  const { app, save, days } = weighPhone();
  await save(app.run('addDays(today(),1)'), '79');
  assert.deepEqual(days(), BEFORE);
  assert.match(text(app, '#toast'), /Pick today or an earlier day\./);
});

test('an edit to a food the watch took back meanwhile says it is gone, not saved', async () => {
  const phone = phoneInbox(), app = watchApp(phone), day = app.run('today()');
  arrive(app, phone, meal('m1', day));
  await editEntry(app, app.run('entries(today())[0].id'));
  arrive(app, phone, entryOf('u1', day, '12:05', 'undo', { of: 'm1' }));
  fill(app, { '#eg': '300', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk');
  assert.doesNotMatch(text(app, '#toast'), /Entry saved/);
  assert.match(text(app, '#toast'), /This food was removed, so nothing changed\. Log it again\./);
  assert.equal(app.run('entries(today()).length'), 0);
  assert.equal(app.sheet(), '');
});

test('lines under a pasted date that does not exist are refused, not logged to a day nobody sees', async () => {
  const app = openApp();
  const line = name => `lunch | ${name} | 200 g | kcal=300 p=20 c=30 f=10`;
  const paste = ['2020-02-30', line('Made-up stew'), 'date: 2020-13-01', line('Made-up soup'), '2020-03-01', line('Made-up bowl')].join('\n');
  assert.deepEqual(app.json(`parseLog(${JSON.stringify(paste)}, today()).map(i => [i.name, i.kind, i.msg, i.k])`).map(([name, kind, msg, k]) => [name, kind, msg, kind === 'err' ? null : k]), [
    ['Made-up stew', 'err', '2020-02-30 is not a real date. Fix the date to add this.', null],
    ['Made-up soup', 'err', '2020-13-01 is not a real date. Fix the date to add this.', null],
    ['Made-up bowl', 'new', '', '2020-03-01'],
  ]);
  await logByPaste(app, paste);
  assert.deepEqual(app.json('Object.keys(S.log).filter(k => S.log[k].entries.length)'), ['2020-03-01']);
});

// docs/look.md, "Sheet": the lime button is the last thing on a sheet, with plain buttons and notes above it
const endsLime = (html, action) => assert.match(html, new RegExp(`<button class="btn pri full" data-a="${action}"[^>]*>[^<]*</button>(</div>)*$`));

test('the amount sheet and the meal sheet have Back above the lime button', async () => {
  const app = openApp();
  await app.run('A.navAdd()');
  app.run(`openPicker('log', 'Lunch'); openAmount(S.foods[0])`);
  assert.match(app.sheet(), /data-a="backPick">Back<\/button>/);
  endsLime(app.sheet(), 'amtOk');
  app.run(`openPicker('log', 'Lunch'); openMealLog(S.meals[0])`);
  assert.match(app.sheet(), /data-a="backPick">Back<\/button>/);
  endsLime(app.sheet(), 'mlOk');
});

test('the paste sheet ends with its button, under its two helpers and its note, also after typing', async () => {
  const app = openApp();
  app.run(`openPaste('')`);
  assert.match(app.sheet(), /<div id="plout"><\/div>[\s\S]*data-a="copyPrompt"[\s\S]*data-a="healthManual"[\s\S]*Health lines update burn and weight\.<\/p><div id="plfoot"><button class="btn pri full" data-a="plOk" disabled>Nothing to add yet<\/button>(<\/div>)+$/);
  app.fire('input', { id: 'pl', value: LINES, dataset: {} });
  assert.match(text(app, '#plout'), /Chicken rice bbq/);
  assert.doesNotMatch(text(app, '#plout'), /data-a="plOk"/);
  assert.match(text(app, '#plfoot'), /^<button class="btn pri full" data-a="plOk" >Add 2 items · 690 kcal<\/button>$/);
});

test('a USDA search waits in a row, fails in the notice with Try again, and no results is neither', async () => {
  let answer = async () => ({ ok: false, status: 500 });
  const app = usdaPhone(() => answer());
  const search = app.search('rice');
  assert.ok(app.list().includes('<p class="wait">Searching…</p>'));
  await search;
  assert.ok(app.list().includes('<span class="ft">USDA search failed (500). Try again in a minute.</span><button class="btn sm" data-a="usdaGo">Try again</button>'));
  answer = async () => usdaAnswer([]);
  await app.tap('usdaGo');
  await flush();
  assert.equal(app.list(), '<div class="empty">No results. Try a shorter name.</div>');
});
