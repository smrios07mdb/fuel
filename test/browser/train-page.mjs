// Steps on Train for the browser tests. One exercise is open, the others are a line each, and what is rarely
// pressed sits behind three dots: the day's at the top, and each exercise's on its card.
const literal = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const card = (page, name) => page.locator('#app .ex', { has: page.getByRole('heading', { name, exact: true }) });
// an exercise that is not open, as one line of Next or Done
export const exLine = (page, name) => page.locator('#app button[data-a="trOpenEx"]').filter({ has: page.locator('b', { hasText: new RegExp(`^${literal(name)}$`) }) });
export const sheetOf = page => page.locator('#sheet');
export const shut = page => sheetOf(page).getByRole('button', { name: 'Close', exact: true }).click();

export async function openEx(page, name) {
  await card(page, name).or(exLine(page, name)).first().waitFor();
  if (!await card(page, name).count()) await exLine(page, name).click();
  return card(page, name);
}
// The dots of an exercise, and a row of the sheet they open. A row with a value beside it takes a pattern.
export async function dots(page, name) {
  await (await openEx(page, name)).getByRole('button', { name: `More for ${name}`, exact: true }).click();
  return sheetOf(page);
}
export async function more(page, name, row) {
  await (await dots(page, name)).getByRole('button', { name: row, exact: true }).click();
}
// The dots of the day.
export async function dayDots(page) {
  await page.getByRole('button', { name: 'Day, focus and program guide' }).click();
  return sheetOf(page);
}
export async function fromDay(page, row) {
  await (await dayDots(page)).getByRole('button', { name: row }).click();
}
// The cycle before or after, and a day of the cycle on screen.
export async function cycle(page, which) {
  await (await dayDots(page)).getByRole('button', { name: `${which} cycle` }).click();
  await shut(page);
}
export const goDay = (page, name) => fromDay(page, new RegExp('^' + literal(name)));

// What ticks set n: its own round check, or the button under the fields of the set to do now. Focus mode has
// the checks only. The button says no rest where a superset partner comes next.
export const tick = (page, name, n) => page.getByRole('button', { name: new RegExp(`^(Done(, start rest)?, ${literal(name)} set ${n}|${literal(name)} set ${n} done)$`) });
// the same for warm-up set n
export const warmTick = (page, name, n) => tick(page, `${name} warm-up`, n);
export const ticked = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true, pressed: true });
export async function tickSet(page, name, n) {
  await openEx(page, name);
  await tick(page, name, n).click();
}

// The two fields show for one set of the open exercise. A tap on another set's line moves them there.
export async function openSet(page, name, n) {
  await openEx(page, name);
  const field = page.getByLabel(`Reps, ${name} set ${n}`, { exact: true });
  if (!await field.count()) await card(page, name).locator(`button[data-a="trSetOpen"][data-i="${n - 1}"]:not([data-warm])`).click();
  await field.waitFor();
}
export async function weight(page, name, n, unit = 'lb') {
  await openSet(page, name, n);
  return page.getByLabel(`Weight in ${unit}, ${name} set ${n}`, { exact: true });
}
export async function reps(page, name, n) {
  await openSet(page, name, n);
  return page.getByLabel(`Reps, ${name} set ${n}`, { exact: true });
}
// the set lines of the open exercise, the one with the fields too
export const setRows = (page, name) => card(page, name).locator('.trline:not(.trwu .trline), .trnow:not(.trwu .trnow)');
export const warmRows = (page, name) => card(page, name).locator('.trwu > .trline, .trwu > .trnow');
// One of the two boxes of warm-up set n, the same on the card and in focus mode. On the card a tap on its line brings them.
export async function warmBox(page, name, n, field = 'Weight in lb') {
  const box = page.getByLabel(`${field}, ${name} warm-up set ${n}`, { exact: true });
  await page.locator('#app .ex').first().waitFor();
  if (!await box.count()) await card(page, name).locator(`.trwu button[data-a="trSetOpen"][data-i="${n - 1}"]`).click();
  await box.waitFor();
  return box;
}
// what each warm-up suggests, as [weight, reps]: from its boxes, or from its line
export const warmPlans = (page, name) => warmRows(page, name).evaluateAll(rows => rows.map(r => {
  const boxes = [...r.querySelectorAll('input')], shown = [...r.querySelectorAll('.amt b')].map(b => b.textContent);
  return boxes.length ? boxes.map(x => x.placeholder) : shown.length < 2 ? ['', ...shown] : shown;
}));
// the names on Train in the order the sheet of the day keeps them: the open one, then the lines
export const inOrder = page => page.evaluate(() => trSlots(blocks()[ui.tr.b], ui.tr.c, ui.tr.d).map(q => q.ex.name));
// How to do it, unfolded in the exercise's sheet
export async function howTo(page, name) {
  const sheet = await dots(page, name);
  await sheet.getByRole('button', { name: 'How to do it' }).click();
  return sheet;
}
export async function restPanel(page, name) {
  const sheet = await dots(page, name);
  await sheet.getByRole('button', { name: /^Rest time/ }).click();
  return sheet;
}
// Another training block, picked in the sheet of the day.
export async function pickBlock(page, name) {
  const day = await dayDots(page);
  await day.getByRole('button', { name: /^Training block/ }).click();
  await day.getByRole('radio', { name }).click();
  await shut(page);
}
