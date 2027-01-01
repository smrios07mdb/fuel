// The pages opened from Today (docs/today-pages.md, build task 1) in WebKit, as the iPhone app runs them: the arrows,
// one shell with the way back, and the same place on Today after it. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, tab } from './phone.mjs';
import { atpDays, bodyDay, emptyDay, liveRecord } from './made-up-body.mjs';

const TODAY = '2030-01-15', DATE = 'Tue, Jan 15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const ALL = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'wrist', 'vo2max', 'weight', 'asleep'];
// every reading shown, and both notices
const full = k => bodyDay(k, { warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: 1.4 }] });

const title = page => page.getByRole('heading', { level: 1 });
const cell = page => page.locator('.cell');
const back = page => page.getByRole('button', { name: 'Back to Today' });
const todayTab = page => page.locator('nav button[data-t="today"]');
const place = page => page.evaluate(() => Math.round(scrollY));
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// The Sleep page says its score in the bean, the others say their number under the title.
const shows = (page, name, number, what) => name === 'Sleep'
  ? expect(page.locator('.sleephero svg'), what).toHaveAttribute('aria-label', 'Sleep ' + number)
  : expect(page.locator('.pnum p'), what).toHaveText(number);
const shot = (page, name, fullPage = true) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage });

async function openToday(context, { day = full, rows = ALL, health } = {}) {
  await context.addInitScript(rows => localStorage.setItem('fuel.body.rows', JSON.stringify(rows)), rows);
  const phone = await bodyPhone(context, { health });
  const { page } = phone;
  // the iPhone's own size: resized after the load, WebKit would miss a tap on the tab bar below a short page (phone.mjs)
  await page.evaluate(text => { addProgram(readProgram(text)); document.querySelector('#toast').classList.remove('on'); render(); }, PROGRAM);
  if (day) await phone.answer(day(TODAY));
  await page.evaluate(() => document.fonts.ready);
  return phone;
}

// A finger that goes down at x and lifts dx points to the right and dy points down.
const swipe = (page, x, dx, dy = 0) => page.evaluate(([x, dx, dy]) => {
  const el = document.querySelector('#app');
  const fire = (type, clientX, clientY) => {
    const touch = { identifier: 1, target: el, clientX, clientY };
    const event = new Event(type, { bubbles: true });
    Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : [touch] }, changedTouches: { value: [touch] } });
    el.dispatchEvent(event);
  };
  fire('touchstart', x, 300);
  fire('touchend', x + dx, 300 + dy);
}, [x, dx, dy]);

// Each card: how to find it, the name of its page and what the page holds under it.
const reading = (id, name, number) => ({ what: name + ' row', find: page => page.locator(`.hread[data-id="${id}"]`), name, number });
const CARDS = [
  { what: 'Sleep drawing', find: page => cell(page).locator('.ccol').nth(0), name: 'Sleep', number: '84 of 100' },
  { what: 'Load drawing', find: page => cell(page).locator('.ccol').nth(2), name: 'Load', heart: 'Load 12.6, aim 11.5 to 14.5' },
  { what: 'wrist notice', find: page => page.locator('button.alert[data-id="wrist"]'), name: 'Wrist temperature', number: '34.6 °C' },
  { what: 'breathing notice', find: page => page.locator('button.alert[data-id="breathing"]'), name: 'Breathing rate', number: '14.1 breaths a minute' },
  { what: 'walk row', find: page => page.locator('#myday .row').nth(0), name: 'Walk', number: '3.4 Load' },
  { what: 'mTOR workout row', find: page => page.locator('#myday .row').nth(1), name: 'Weights', number: '11.2 Load' },
  reading('hrv', 'Heart rate variability', '62 ms'),
  reading('resting', 'Resting heart rate', '51 bpm'),
  reading('breathing', 'Breathing rate', '14.1 breaths a minute'),
  reading('onTime', 'Sleep on time', '78 %'),
  reading('steps', 'Steps', '8,420 steps so far'),
  reading('burn', 'Burn from your watch', '2,710 kcal so far'),
  reading('wrist', 'Wrist temperature', '34.6 °C'),
  reading('vo2max', 'VO2 max', '46.2 ml/kg/min'),
  reading('weight', 'Weight', '179.9 lb'),
  { what: 'Hours of sleep row', find: page => page.locator('.hread').nth(9), name: 'Sleep', number: '84 of 100' },
];

// Scrolls Today so that the card is in the middle of the screen, or as near as the page lets it, and taps it.
async function openFrom(page, card) {
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const at = await place(page);
  await card.click();
  return at;
}

test('every card on Today opens its page, and the way back returns to the same place', async ({ context }) => {
  test.setTimeout(90_000);
  const { page } = await openToday(context);
  await expect(page.locator('.hread')).toHaveCount(11); // ten readings and Body age (body-age.spec.mjs)
  const places = [];
  for (const { what, find, name, number, heart } of CARDS) {
    const card = find(page);
    await expect(card.locator('svg.go, svg.chev'), what).toHaveCount(1);
    const box = await card.boundingBox();
    expect(Math.min(box.width, box.height), what).toBeGreaterThanOrEqual(44);
    await expect(card, what).toHaveAccessibleName(new RegExp(`Open ${name}$`));
    const at = await openFrom(page, card);
    places.push(at);
    await expect(title(page), what).toHaveText(name);
    await expect(page.locator('.pagetop .micro'), what).toHaveText(DATE);
    // the Load page has its number in the Load cell (load-page.spec.mjs)
    if (heart) await expect(page.locator('.loadhero svg'), what).toHaveAccessibleName(heart);
    else await shows(page, name, number, what);
    await expect(todayTab(page), what).toHaveClass('on');
    await expect(page.locator('nav'), what).toBeVisible();
    expect(await place(page), what).toBe(0);
    expect(await sideways(page), what).toBeLessThanOrEqual(0);
    await back(page).click();
    await expect(cell(page), what).toBeVisible();
    expect(await place(page), what).toBe(at);
  }
  // the places tested are not all the top
  expect(new Set(places).size).toBeGreaterThan(4);
});

test('ATP and the week view go back to the same place too', async ({ context }) => {
  const { page } = await openToday(context);
  for (const [what, card, name] of [
    ['ATP drawing', cell(page).locator('.ccol').nth(1), 'ATP'],
    ['Last 7 days', page.locator('.tlinks [data-a="bodyWeekOpen"]'), 'Last 7 days'],
  ]) {
    await expect(card.locator('svg.go, svg.chev'), what).toHaveCount(1);
    const at = await openFrom(page, card);
    await expect(title(page), what).toHaveText(name);
    await back(page).click();
    await expect(cell(page), what).toBeVisible();
    expect(await place(page), what).toBe(at);
  }
});

test('a swipe from the left edge goes back, and no other swipe does', async ({ context }) => {
  const { page } = await openToday(context);
  for (const [card, name] of [
    [page.locator('.hread[data-id="steps"]'), 'Steps'],
    [cell(page).locator('.ccol').nth(1), 'ATP'],
    [page.locator('.tlinks [data-a="bodyWeekOpen"]'), 'Last 7 days'],
  ]) {
    const at = await openFrom(page, card);
    await swipe(page, 120, 200); // from the middle
    await swipe(page, 8, 40); // too short
    await swipe(page, 8, 90, 120); // more down than across
    await swipe(page, 8, -90); // the wrong way
    await expect(title(page)).toHaveText(name);
    await swipe(page, 8, 90);
    await expect(cell(page)).toBeVisible();
    expect(await place(page)).toBe(at);
  }
  // on Today itself it does nothing
  await swipe(page, 8, 90);
  await expect(title(page)).toHaveText('Today');
});

test('a card sinks into its shadow under a finger', async ({ context }) => {
  const { page } = await openToday(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const held = async (target, check) => {
    await target.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await check();
    await page.mouse.move(2, 2);
    await page.mouse.up();
  };
  const notice = page.locator('button.alert[data-id="wrist"]');
  await held(notice, async () => {
    await expect(notice).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 3, 3)');
    await expect(notice).toHaveCSS('box-shadow', /1px 1px 0px 0px$/);
  });
  // a row is a part of its card, so only its ground changes
  const reading = page.locator('.hread[data-id="hrv"]');
  await held(reading, async () => {
    await expect(reading).toHaveCSS('background-color', 'rgb(241, 234, 255)');
    await shot(page, 'pressed-row', false);
  });
  const row = page.locator('#myday .row').nth(0);
  await held(row, () => expect(row).toHaveCSS('background-color', 'rgb(241, 234, 255)'));
  const sleep = cell(page).locator('.ccol').nth(0);
  await held(sleep, () => expect(sleep).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 3, 3)'));
  // with Reduce Motion nothing moves by itself, pressed or opened
  await reading.click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('a page opens for the day shown on Today', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await page.getByRole('button', { name: 'Previous day' }).click();
  await phone.answer(bodyDay('2030-01-14', { sleep: 61 }));
  await cell(page).locator('.ccol').nth(0).click();
  await expect(page.locator('.pagetop .micro')).toHaveText('Mon, Jan 14');
  await shows(page, 'Sleep', '61 of 100');
  await back(page).click();
  await expect(title(page)).toHaveText('Jan 14');
  // the Today tab goes to today's Today
  await page.locator('.hread[data-id="steps"]').click();
  await tab(page, 'Today');
  await expect(title(page)).toHaveText('Today');
});

test('a card with two dashes keeps its arrow, and its page shows two dashes', async ({ context }) => {
  const { page, answer } = await openToday(context, { day: emptyDay });
  await expect(cell(page).locator('.ccol svg.go')).toHaveCount(2); // with nothing worked out there is no ATP to open
  await expect(page.locator('.hread')).toHaveCount(0); // and one line stands for the rows (today.spec.mjs)
  // with readings, but none behind these rows
  await answer({ ...emptyDay(TODAY), readings: true });
  await expect(page.locator('.hread svg.chev')).toHaveCount(11);
  await page.locator('.hread[data-id="hrv"]').click();
  await expect(title(page)).toHaveText('Heart rate variability');
  await expect(page.locator('.pnum p')).toHaveText('––');
});

test('before Apple Health is connected, nothing on Today opens a page', async ({ context }) => {
  const { page } = await openToday(context, { health: false, day: null });
  await expect(page.locator('#app svg.go, [data-a="cardOpen"]')).toHaveCount(0);
});

// docs/look.md, "Health drawings"
test('each row has its drawing, smaller at larger text, where no name takes more than two lines', async ({ context }) => {
  const { page } = await openToday(context, { rows: ALL.slice(0, 8) });
  // the square and its drawing, each size that is there once
  const sizes = rows => page.locator(rows + ' > .hicon').evaluateAll(all => [...new Set(all.map(el =>
    [el.offsetWidth, el.offsetHeight, Math.round(el.querySelector('svg').getBoundingClientRect().width)].join(' ')))]);
  const names = () => page.locator('.hread .nm').evaluateAll(all => all.map(nm => {
    const range = document.createRange();
    range.selectNodeContents(nm.firstChild);
    return [nm.firstChild.textContent, new Set([...range.getClientRects()].map(r => Math.round(r.top))).size];
  }));
  await page.evaluate(rows => { localStorage.setItem('fuel.body.rows', JSON.stringify(rows)); render(); }, ALL);
  await expect(page.locator('.hread > .hicon[aria-hidden="true"]')).toHaveCount(11);
  expect(await sizes('.hread')).toEqual(['36 36 28']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { document.documentElement.style.setProperty('--grow', 1.2); document.documentElement.classList.add('grown'); });
  expect(await sizes('.hread')).toEqual(['30 30 23']);
  expect((await names()).filter(([, lines]) => lines > 2)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'today-390-large');
  // on the narrowest iPhone the number goes under a name, which keeps its words beside the drawing
  await page.evaluate(() => { document.documentElement.style.setProperty('--grow', 1); document.documentElement.classList.remove('grown'); });
  await page.setViewportSize({ width: 320, height: 568 });
  expect((await names()).filter(([, lines]) => lines > 2)).toEqual([]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  // the Edit list has them smaller, and paler in a hidden row
  await page.evaluate(rows => { localStorage.setItem('fuel.body.rows', JSON.stringify(rows)); render(); }, ALL.slice(0, 8));
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('.numrow > .hicon')).toHaveCount(11);
  expect(await sizes('.numrow')).toEqual(['24 24 19']);
  await expect(page.locator('.numrow.off > .hicon').first()).toHaveCSS('opacity', '0.55');
  await expect(page.locator('.numrow:not(.off) > .hicon').first()).toHaveCSS('opacity', '1');
});

// The rows and the drawings, as drawn: the arrow at the row's right end, and no word broken in two.
test('the arrows sit where they are drawn, and no row breaks a word', async ({ context }) => {
  test.setTimeout(90_000); // six screen sizes, each with every row and a picture
  const { page } = await openToday(context);
  for (const [width, height] of [[320, 568], [360, 780], [375, 667], [390, 844], [430, 932], [744, 1133], [1133, 744]]) {
    await page.setViewportSize({ width, height });
    const broken = await page.locator('.hread .nm, .hread .nm small').evaluateAll(all => all.flatMap(part => {
      const text = part.firstChild, words = [...text.textContent.matchAll(/\S+/g)];
      return words.filter(w => {
        const range = document.createRange();
        range.setStart(text, w.index); range.setEnd(text, w.index + w[0].length);
        return range.getClientRects().length > 1;
      }).map(w => w[0]);
    }));
    expect(broken, `${width} wide`).toEqual([]);
    const card = await page.locator('.hrows').boundingBox();
    for (const row of await page.locator('.hread').all()) {
      const [box, arrow] = [await row.boundingBox(), await row.locator('svg.chev').boundingBox()];
      expect(box.x + box.width - arrow.x - arrow.width, `${await row.textContent()} at ${width}`).toBeCloseTo(0, 0);
      expect(box.x + box.width).toBeLessThan(card.x + card.width);
      // the chip is inside the row, and on no name
      if (await row.locator('.chip').count()) {
        const [chip, name] = [await row.locator('.chip').boundingBox(), await row.locator('.nm').boundingBox()];
        expect(chip.x >= name.x + name.width - 0.5 || chip.y >= name.y + name.height - 0.5, `${await row.textContent()} at ${width}`).toBe(true);
      }
    }
    // a notice's arrow is at its right end, as a row's is
    for (const notice of await page.locator('button.alert').all()) {
      const [card, arrow] = [await notice.boundingBox(), await notice.locator('svg.chev').boundingBox()];
      expect(card.x + card.width - arrow.x - arrow.width).toBeCloseTo(14, 0);
    }
    for (const column of await cell(page).locator('.ccol b').all()) expect((await column.boundingBox()).height).toBeLessThan(24);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await shot(page, `today-${width}`);
  }
  // the pictures for the pull request: Today as drawn, and a page
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.hread[data-id="hrv"]').click();
  await shot(page, 'page-hrv', false);
});

// ATP opened (build task 8): the watch's live number, the last 7 days and the arrows on the four bars.
const clock = (date, hour, minute) => new Date(2030, 0, date, hour, minute).getTime();
const atp = (live, more) => k => bodyDay(k, { week: atpDays(k), ...(live && { live }), ...more });
const liveCard = page => page.locator('.livecard');
const openAtp = async (context, day) => {
  const phone = await openToday(context, { day });
  await openFrom(phone.page, cell(phone.page).locator('.ccol').nth(1));
  await expect(title(phone.page)).toHaveText('ATP');
  return phone;
};
// The text on the page under 16 px, but for chips, tags, ticks and Tor's own number.
const small = page => page.locator('#app').evaluate(root => {
  const found = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const text = walk.currentNode, el = text.parentElement;
    if (!text.data.trim() || el.closest('svg, .chip, .micro, .scale, .legend')) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 16) found.push(text.data.trim());
  }
  return found;
});

test('ATP opened shows the live number and the last 7 days, and fits every width', async ({ context }) => {
  test.setTimeout(90_000);
  const { page } = await openAtp(context, atp(liveRecord(TODAY, clock(15, 11, 40))));
  await expect(liveCard(page)).toContainText('Right now');
  await expect(liveCard(page)).toContainText('Your watch had this at 11:40 AM.');
  await expect(page.locator('.atpweek')).toHaveCount(1);
  await shot(page, 'atp-fresh');
  for (const [width, height] of [[360, 780], [375, 667], [390, 844], [430, 932], [744, 1133], [1133, 744]]) {
    await page.setViewportSize({ width, height });
    // measured in one step, after the page has drawn itself again at the new width
    const sizes = await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => {
      const chart = document.querySelector('.atpweek'), box = el => el.getBoundingClientRect();
      done({ over: box(chart).right - box(chart.parentElement).right, bars: [...document.querySelectorAll('button.why')].map(el => box(el).height) });
    }))));
    expect(await sideways(page), `${width} wide`).toBeLessThanOrEqual(0);
    expect(sizes.over, `${width} wide`).toBeLessThanOrEqual(0);
    expect(sizes.bars.length).toBe(4);
    for (const tall of sizes.bars) expect(tall).toBeGreaterThanOrEqual(44);
  }
  expect(await small(page)).toEqual([]);
});

test('each bar on ATP opens its reading, and the week view comes back to ATP', async ({ context }) => {
  const { page } = await openAtp(context, atp());
  const backToAtp = () => page.getByRole('button', { name: 'Back to ATP' });
  for (const [id, name] of [['hrv', 'Heart rate variability'], ['resting', 'Resting heart rate'], ['sleep', 'Sleep'], ['breathing', 'Breathing rate']]) {
    const bar = page.locator(`button.why[data-id="${id}"]`);
    await expect(bar).toHaveAccessibleName(new RegExp(`Open ${name}$`));
    const at = await openFrom(page, bar);
    await expect(title(page)).toHaveText(name);
    await backToAtp().click();
    await expect(title(page)).toHaveText('ATP');
    expect(await place(page), name).toBe(at);
  }
  const at = await openFrom(page, page.getByRole('button', { name: 'Week, month and 6 months' }));
  await backToAtp().click();
  await expect(title(page)).toHaveText('ATP');
  expect(await place(page)).toBe(at);
});

test('a number that changed hours ago is right now when the watch just checked it', async ({ context }) => {
  const { page } = await openAtp(context, atp(liveRecord(TODAY, clock(15, 9, 40), { checked: clock(15, 11, 40) })));
  await expect(liveCard(page)).toContainText('Right now');
  await expect(liveCard(page)).toContainText('Your watch had this at 11:40 AM.');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await small(page)).toEqual([]);
  await shot(page, 'atp-checked');
});

for (const [what, live, more, says] of [
  ['from earlier today', liveRecord(TODAY, clock(15, 9, 40), { value: 60, band: 'Steady' }), {}, 'It was 60, Steady, at 9:40 AM.'],
  ['from an earlier day', liveRecord('2030-01-14', clock(14, 21, 20), { value: 60 }), {}, 'Nothing from today yet.'],
  ['missing', null, {}, 'No live number yet.'],
  ['missing with no ATP', null, { ready: undefined, band: undefined, why: 'noSleep', week: atpDays(TODAY, [58, 66, 44, 31, 64, 77, null], 'No ATP today. The six days before are below.') }, 'No live number today.'],
]) {
  test(`ATP opened says so when the live number is ${what}`, async ({ context }) => {
    const { page } = await openAtp(context, atp(live, more));
    await expect(liveCard(page)).toContainText(says);
    await expect(liveCard(page)).not.toContainText('Right now');
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    expect(await small(page)).toEqual([]);
    await shot(page, `atp-${what.replaceAll(' ', '-')}`);
  });
}
