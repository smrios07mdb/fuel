// The three cells on the pages Today opens (docs/three-cells.md, "The pages behind the cells"): Sleep, Load and ATP each
// open on the chosen card with the cell of Today, larger, and Tor in the charts is lime, half full or red. In WebKit, as
// the pages run inside the iPhone app. All data here is made up.
// PICTURES=<folder> also saves the pictures of docs/three-cells/built: each page on a good, a medium and a bad day, and
// the charts. TILES=<folder> keeps the single pictures, and BEFORE=<folder> is such a folder from the code before a
// change: its pictures then stand in a row above the new ones.
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, bodyPhone } from './phone.mjs';
import { atpDays, bodyDay, bodyLoad, bodyMonth, bodySleep, bodyWeek } from './made-up-body.mjs';

const TODAY = '2030-01-15', PICTURES = process.env.PICTURES, BEFORE = process.env.BEFORE;
const INK = '#14102B', LIGHT = '#F1ECFF', LIME = '#C6F432', RED = '#FF3B52', BLUE = '#8FB1FF', LILAC = '#B5A1FF';
const LOADS = { grape: '#BC5CFF', jade: '#00B894', spring: '#3EE06A', sunny: '#FFD93D', turquoise: '#22D3EE' };
// the ground, the text and the line of a cell (docs/three-cells.md, "The card")
const CARDS = { night: ['#141B4D', '#FFFFFF', LIGHT], soft: ['#F3EEFF', INK, INK], sunshine: ['#FFE680', INK, INK], violet: ['#5B2EFF', '#FFFFFF', INK] };
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
// A good, a medium and a bad day: each score in that range, and Load inside, under and over its aim
const DAYS = {
  good: bodyDay(TODAY, { week: atpDays(TODAY) }),
  medium: bodyDay(TODAY, { sleep: 52, asleep: 385 * 60, ready: 48, band: 'Ease off', readyDiff: -15, load: 4.2, loadFrom: 8, loadTo: 11 }),
  bad: bodyDay(TODAY, { sleep: 28, asleep: 290 * 60, ready: 30, band: 'Rest', readyDiff: -33, load: 9.4, loadFrom: 0, loadTo: 5.5 }),
};
const LOOKS = { good: [BLUE, LIME, null, 'go'], medium: [BLUE, LIME, null, 'ease'], bad: [RED, RED, RED, 'rest'] }; // Sleep, Tor, Load, his pose
const PAGES = { sleep: ['Sleep', '.sleephero', 0], atp: ['ATP', '.readyhero', 1], load: ['Load', '.loadhero', 2] };

const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// Stands in for the iPhone's text size, as test/browser/text-size.spec.mjs does. 53 px is the largest the iPhone draws
async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
async function pick(page, [card, load]) {
  await page.evaluate(([card, load]) => { S.settings.cardColour = card; S.settings.loadColour = load; save(); render(); }, [card, load]);
}
// Every face is loaded before a picture or a measure: a stand-in font is narrower
const faces = page => page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => {}))).then(() => {}));
async function open(context, day = DAYS.good) {
  const phone = await bodyPhone(context);
  await phone.page.setViewportSize({ width: 390, height: 844 });
  await phone.answer(day);
  await expect(phone.page.locator('#app .cell .cdials')).toBeVisible();
  await faces(phone.page);
  return phone;
}
// From Today, opens the page behind a cell and answers it, as the app would
async function openPage(phone, id, day) {
  const { page } = phone, [name, hero, nth] = PAGES[id];
  await page.locator('#app .cell .ccol').nth(nth).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  if (id === 'sleep') { await expect.poll(() => phone.sleeps.at(-1)).toBe(day.k); await phone.answerSleep(bodySleep(day.k, day)); }
  if (id === 'load') { await expect.poll(() => phone.loads.at(-1)).toBe(day.k); await phone.answerLoad(bodyLoad(day.k, day)); }
  await expect(page.locator(hero)).toBeVisible();
}
const back = page => page.locator('[data-back]').click();
// The shapes of a drawing: what each is, where, and what it is painted in. The line's width is left out, since a larger
// cell has a thicker line, and so are the names of the clip paths. The page draws itself again when its width changes, so
// each measure finds its drawing in the same step
const shapes = (page, svg) => page.evaluate(svg => [...document.querySelector(svg).querySelectorAll('path,rect,circle,polygon,text')].map(el => {
  const s = getComputedStyle(el), own = n => el.getAttribute(n) || '';
  return [el.tagName, ...['d', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'points', 'transform', 'font-size', 'stroke-dasharray'].map(own).filter(Boolean),
    el.closest('clipPath') ? 'clip' : `${s.fill} ${s.stroke}`, el.textContent].join(' | ');
}), svg);
// What stands where in a hero: the drawing with all it reaches to, such as Tor's fists, the words, and the card
const boxes = (page, hero) => page.evaluate(hero => {
  const el = document.querySelector(hero), svg = el.querySelector('svg'), words = el.querySelector(':scope>div'), card = el.getBoundingClientRect();
  const parts = [svg, ...svg.querySelectorAll('.arms,circle,.cap,.plate,.drop,.spark')].map(x => x.getBoundingClientRect()).filter(r => r.width);
  const lines = [...words.querySelectorAll('b,p,.chip,.micro')].map(x => x.getBoundingClientRect()).filter(r => r.width);
  return {
    card: [card.left, card.right], svg: svg.getBoundingClientRect().width,
    drawing: [Math.min(...parts.map(r => r.left)), Math.max(...parts.map(r => r.right))],
    words: [Math.min(...lines.map(r => r.left)), Math.max(...lines.map(r => r.right))],
    cut: [...words.querySelectorAll('*:not(.sr)')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.className + ' ' + x.textContent), // .sr is hidden: only VoiceOver reads it
  };
}, hero);
// One picture of many, each under its name
async function sheet(browser, name, columns, tiles, wide) {
  const page = await browser.newPage({ viewport: { width: columns * (wide + 24) + 24, height: 100 }, deviceScaleFactor: 2 });
  await page.setContent(`<body style="margin:0;padding:24px 12px;background:#fff;font:600 15px -apple-system,Helvetica,sans-serif;color:${INK}">
    <div style="display:grid;grid-template-columns:repeat(${columns},${wide}px);gap:28px 24px;padding:0 12px;align-items:start">${tiles.map(([label, file]) =>
    `<figure style="margin:0"><figcaption style="margin-bottom:8px">${label}</figcaption><img style="display:block;width:${wide}px;border:1px solid #ddd" src="data:image/png;base64,${readFileSync(file).toString('base64')}"></figure>`).join('')}</div>`);
  await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth)); // a picture not yet read is drawn blank
  await Promise.all(await page.locator('img').evaluateAll(all => all.map(i => i.decode())));
  await page.screenshot({ path: join(PICTURES, name), fullPage: true });
  await page.close();
}

test('pictures: each page on a good, a medium and a bad day, and the charts', async ({ context, browser }) => {
  test.skip(!PICTURES, 'only draws pictures');
  test.setTimeout(240_000);
  const tiles = process.env.TILES || mkdtempSync(join(tmpdir(), 'cell-pages-'));
  mkdirSync(tiles, { recursive: true });
  mkdirSync(PICTURES, { recursive: true });
  const phone = await open(context), { page } = phone;
  const rows = (name, said) => [...(BEFORE && existsSync(join(BEFORE, name)) ? [['Before · ' + said, join(BEFORE, name)]] : []), [(BEFORE ? 'After · ' : '') + said, join(tiles, name)]];
  const set = list => [0, 1].flatMap(row => list.map(pair => pair[row]).filter(Boolean)); // the row of before, then the row of after
  for (const [n, id] of [[8, 'sleep'], [9, 'load'], [10, 'atp']]) {
    const all = [];
    for (const [when, day] of Object.entries(DAYS)) {
      await phone.answer(day);
      await openPage(phone, id, day);
      await faces(page);
      const foot = await page.locator(PAGES[id][1]).evaluate(el => Math.ceil(el.getBoundingClientRect().bottom + scrollY) + 20);
      await page.screenshot({ path: join(tiles, `${id}-${when}.png`), clip: { x: 0, y: 0, width: 390, height: foot } });
      all.push(rows(`${id}-${when}.png`, `${PAGES[id][0]}, a ${when} day`));
      await back(page);
    }
    await sheet(browser, `${n}-${id}-page.png`, 3, set(all), 390);
  }
  // the charts: the last 7 days on ATP opened, then a week and a month of the week view
  const charts = [];
  await phone.answer(DAYS.good);
  await openPage(phone, 'atp', DAYS.good);
  await page.locator('.weekcard').screenshot({ path: join(tiles, 'chart-7-days.png') });
  charts.push(rows('chart-7-days.png', 'ATP, last 7 days'));
  await page.getByRole('button', { name: 'Week, month and 6 months' }).click();
  for (const [span, reply] of [['week', bodyWeek(TODAY)], ['month', bodyMonth(TODAY)]]) {
    if (span === 'month') await page.getByRole('button', { name: 'Month', exact: true }).click();
    await expect.poll(() => phone.spans.at(-1)).toBe(span);
    await phone.answerWeek(reply);
    await page.locator('.bcard:has(.wkchart)').screenshot({ path: join(tiles, `chart-${span}.png`) });
    charts.push(rows(`chart-${span}.png`, span === 'week' ? 'Last 7 days' : 'Last 30 days'));
  }
  await sheet(browser, '11-charts.png', 3, set(charts), 358);
  // each page's card on the four grounds, on a medium day, then at 320 wide with the largest text
  await page.locator('[data-back]').click();
  await back(page);
  const grounds = [], narrow = [];
  for (const id of Object.keys(PAGES)) for (const [card, load, name] of [['night', 'grape', 'Night blue'], ['soft', 'jade', 'Soft light'], ['sunshine', 'sunny', 'Sunshine'], ['violet', 'turquoise', 'Violet']]) {
    await pick(page, [card, load]);
    await phone.answer(DAYS.medium);
    await openPage(phone, id, DAYS.medium);
    await page.locator(PAGES[id][1]).screenshot({ path: join(tiles, `${id}-on-${card}.png`) });
    grounds.push([`${PAGES[id][0]} on ${name}`, join(tiles, `${id}-on-${card}.png`)]);
    await back(page);
  }
  await sheet(browser, '12-pages-on-each-card.png', 4, grounds, 358);
  await pick(page, ['night', 'grape']);
  for (const id of Object.keys(PAGES)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await setText(page, 17, 1);
    await phone.answer(DAYS.bad);
    await openPage(phone, id, DAYS.bad);
    await page.setViewportSize({ width: 320, height: 844 });
    await setText(page, 53, 1.2);
    await page.screenshot({ path: join(tiles, `${id}-320.png`), clip: { x: 0, y: 0, width: 320, height: await page.evaluate(hero => Math.ceil(document.querySelector(hero).getBoundingClientRect().bottom + scrollY) + 20, PAGES[id][1]) } });
    narrow.push([`${PAGES[id][0]}, a bad day, 320 wide, largest text`, join(tiles, `${id}-320.png`)]);
    await back(page);
  }
  await sheet(browser, '13-pages-320-largest-text.png', 3, narrow, 320);
});

test('each page starts on the chosen card with the cell of Today, in its colour and with Tor’s arms', async ({ context }) => {
  test.setTimeout(120_000);
  const phone = await open(context), { page } = phone;
  for (const [card, load] of [['night', 'grape'], ['soft', 'jade'], ['sunshine', 'sunny'], ['violet', 'turquoise']]) {
    const [ground, text, line] = CARDS[card];
    await pick(page, [card, load]);
    for (const [when, day] of Object.entries(DAYS)) {
      const [sleep, tor, over, pose] = LOOKS[when], at = `${load} on ${card}, a ${when} day`;
      await phone.answer(day);
      const today = { sleep: await shapes(page, '#app .cell svg.bit.sleep'), atp: await shapes(page, '#app .cell svg.tor'), load: await shapes(page, '#app .cell svg.bit.load') };
      for (const id of Object.keys(PAGES)) {
        const hero = PAGES[id][1], svg = `${hero} svg`;
        await openPage(phone, id, day);
        // the card is the chosen one: its ground, its words and its edge
        await expect(page.locator(hero), at).toHaveAttribute('data-card', card);
        await expect(page.locator(hero), at).toHaveCSS('background-color', rgb(ground));
        await expect(page.locator(`${hero}>div :is(b,p)`).first(), at).toHaveCSS('color', rgb(text));
        // and the drawing is Today's, shape for shape and colour for colour
        expect(await shapes(page, svg), `${id}: ${at}`).toEqual(today[id]);
        const body = page.locator(`${svg} :is(.lit,.blob)`).first(); // a half full Tor has his colour in the lower half
        await expect(body, `${id}: ${at}`).toHaveCSS('fill', rgb({ sleep, atp: tor, load: over || LOADS[load] }[id]));
        await expect(page.locator(`${svg} :is(.edge,.blob)`).last(), `${id}: ${at}`).toHaveCSS('stroke', rgb(line));
        if (id === 'atp') {
          await expect(page.locator(svg), at).toHaveAttribute('data-arms', pose); // his arms, in the pose of his colour
          await expect(page.locator(`${svg} .arms`), at).toHaveCSS('stroke', rgb(line));
        }
        await back(page);
      }
    }
  }
  // no aim: lilac, whatever the choice. No score: a dashed line, two dashes, and no arms
  const none = bodyDay(TODAY, { loadFrom: undefined, loadTo: undefined });
  await phone.answer(none);
  await openPage(phone, 'load', none);
  await expect(page.locator('.loadhero svg .lit')).toHaveCSS('fill', rgb(LILAC));
  await back(page);
  const empty = bodyDay(TODAY, { sleep: undefined, asleep: undefined, load: undefined });
  await phone.answer(empty);
  for (const id of ['sleep', 'load']) {
    await openPage(phone, id, empty);
    await expect(page.locator(`${PAGES[id][1]} svg text`)).toHaveText('--');
    await expect(page.locator(`${PAGES[id][1]} svg .edge`)).toHaveAttribute('stroke-dasharray', '4 4');
    await back(page);
  }
});

test('each page fits from 320 to 430 wide and at the largest text, on a good, a medium and a bad day', async ({ context }) => {
  test.setTimeout(180_000);
  const phone = await open(context), { page } = phone;
  for (const [when, day] of Object.entries(DAYS)) for (const id of Object.keys(PAGES)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await setText(page, 17, 1);
    await phone.answer(day);
    await openPage(phone, id, day);
    for (const width of [320, 360, 375, 390, 430]) for (const [px, grow] of [[17, 1], [53, 1.2]]) {
      await page.setViewportSize({ width, height: 844 });
      await setText(page, px, grow);
      const at = `${id}, a ${when} day, ${width} wide, text ${px}`, b = await boxes(page, PAGES[id][1]);
      expect(await sideways(page), at).toBeLessThanOrEqual(0);
      // the drawing, with Tor's fists, the cap and the plates, stays inside the card's dotted line and clear of the words
      expect(b.drawing[0], at + ': the drawing leaves the card').toBeGreaterThanOrEqual(b.card[0] + 9);
      expect(b.words[0] - b.drawing[1], at + ': the drawing is on the words').toBeGreaterThanOrEqual(2);
      expect(b.words[1], at + ': the words leave the card').toBeLessThanOrEqual(b.card[1] - 9);
      expect(b.cut, at + ': words are cut').toEqual([]);
      expect(b.svg, at).toBeGreaterThanOrEqual(96); // as wide as on Today, or wider
      expect(b.svg, at).toBeLessThanOrEqual(112.5);
    }
    await back(page);
  }
});

test('Tor in the charts is lime, half full or melted, with no arms, and so are the dots and their key', async ({ context }) => {
  const phone = await open(context), { page } = phone;
  await openPage(phone, 'atp', DAYS.good);
  // the last 7 days of ATP opened: 58, 66, 44, 31, 64, 77, 72
  const tors = root => page.locator(`${root} g.tor`).evaluateAll(all => all.map(g => [getComputedStyle(g.querySelector('.lit, .blob')).fill, !!g.querySelector('.lit')]));
  const week = [LIME, LIME, LIME, RED, LIME, LIME, LIME].map((c, i) => [rgb(c), i === 2]); // the third day is half full
  expect(await tors('.atpweek')).toEqual(week);
  // neither colour of the half full one has a line of its own: the chart's line on a rect would cross his middle
  const lines = root => page.locator(`${root} g.tor rect`).evaluateAll(all => all.map(r => getComputedStyle(r).stroke));
  expect(await lines('.atpweek')).toEqual(['none', 'none']);
  await expect(page.locator('.atpweek .arms')).toHaveCount(0);
  expect((await page.locator('.atpweek g.tor').first().boundingBox()).width).toBeCloseTo(26, 0);
  await page.getByRole('button', { name: 'Week, month and 6 months' }).click();
  await expect.poll(() => phone.spans.at(-1)).toBe('week');
  await phone.answerWeek(bodyWeek(TODAY));
  expect(await tors('.wkchart')).toEqual(week);
  expect(await lines('.wkchart')).toEqual(['none', 'none']);
  await expect(page.locator('.wkchart .arms')).toHaveCount(0);
  // the key: lime, half a dot with white above, and red
  const keys = () => page.locator('.legend i.round').evaluateAll(all => all.map(i => getComputedStyle(i)).map(c => c.backgroundImage === 'none' ? c.backgroundColor : c.backgroundImage));
  const KEYS = [rgb(LIME), `linear-gradient(${rgb('#FFFFFF')} 50%, ${rgb(LIME)} 50%)`, rgb(RED)];
  expect(await keys()).toEqual(KEYS);
  // a month: a dot a day, with the same three looks
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await expect.poll(() => phone.spans.at(-1)).toBe('month');
  const month = bodyMonth(TODAY);
  await phone.answerWeek(month);
  const dots = await page.locator('.wkchart circle.dot').evaluateAll(all => all.map(d => getComputedStyle(d).fill));
  expect(dots).toEqual(month.marks.map(m => ({ Go: rgb(LIME), 'Ease off': 'url("#halfdot")', Rest: rgb(RED) })[m.band]));
  expect(new Set(dots).size).toBe(3);
  expect(await keys()).toEqual(KEYS);
  await page.screenshot({ path: test.info().outputPath('month-dots.png') });
});
