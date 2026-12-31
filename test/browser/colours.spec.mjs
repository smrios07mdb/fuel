// The two choices for the scores (docs/three-cells.md, "The two choices"): Load's colour and the card, in Settings, and
// every one of the 20 pairs on Today, in WebKit, as it runs inside the iPhone app. All data here is made up.
// PICTURES=<folder> also saves the pictures of docs/three-cells/built: the two rows, and the 20 pairs on Today.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, bodyPhone, takeErrors, GEAR } from './phone.mjs';
import { bodyDay } from './made-up-body.mjs';

const TODAY = '2030-01-15', PICTURES = process.env.PICTURES;
const LOADS = { jade: ['Jade', '#00B894'], spring: ['Spring green', '#3EE06A'], grape: ['Grape', '#BC5CFF'], sunny: ['Sunny', '#FFD93D'], turquoise: ['Turquoise', '#22D3EE'] };
// the ground, the text and the line of a cell (docs/three-cells.md, "The card")
const CARDS = {
  night: ['Night blue', '#141B4D', '#FFFFFF', '#F1ECFF'], soft: ['Soft light', '#F3EEFF', '#14102B', '#14102B'],
  sunshine: ['Sunshine', '#FFE680', '#14102B', '#14102B'], violet: ['Violet', '#5B2EFF', '#FFFFFF', '#14102B'],
};
const PAIRS = Object.keys(CARDS).flatMap(card => Object.keys(LOADS).map(load => [card, load]));
const INK = '#14102B', LIGHT = '#F1ECFF', RED = '#FF3B52', BLUE = '#8FB1FF', LIME = '#C6F432';
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(light(a), light(b)) + .05) / (Math.min(light(a), light(b)) + .05);

const cell = page => page.locator('#app .cell:not(.pickshow)');
const row = (page, name) => page.getByRole('group', { name });
const swatch = (page, group, name) => row(page, group).getByRole('button', { name, exact: true });
const chosen = (page, group) => row(page, group).locator('button[aria-pressed="true"]').evaluateAll(all => all.map(b => b.getAttribute('aria-label')));
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const saved = page => page.evaluate(() => [S.settings.loadColour, S.settings.cardColour]);
const settings = async page => { await page.getByRole('button', { name: GEAR }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings'); };
// Stands in for the iPhone's text size, as test/browser/text-size.spec.mjs does. 53 px is the largest the iPhone draws
async function setText(page, px, grow) {
  await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(String(grow));
}
async function pick(page, [card, load]) {
  await page.evaluate(([card, load]) => { S.settings.cardColour = card; S.settings.loadColour = load; save(); render(); }, [card, load]);
}
// What a cell of the scores card, or of the example in Settings, is drawn in
const drawn = (page, root, kind) => page.locator(`${root} svg.${kind}`).evaluate(svg => {
  const style = (el, k) => el && getComputedStyle(el)[k];
  return { body: style(svg.querySelector('.lit'), 'fill'), line: style(svg.querySelector('.edge'), 'stroke'), near: style(svg.querySelector('.near'), 'stroke') || null };
});
// Whether each thing inside `root` is whole: inside the screen, and not under another one of them
const whole = (page, root, parts) => page.evaluate(([root, parts]) => {
  const out = [], boxes = [...document.querySelectorAll(root + ' ' + parts)].map(el => [el, el.getBoundingClientRect()]);
  for (const [el, b] of boxes) if (b.left < 0 || b.right > innerWidth + .5 || !b.width) out.push(`${el.className || el.tagName} leaves the screen`);
  boxes.forEach(([a, x], i) => boxes.slice(i + 1).forEach(([b, y]) => {
    if (x.left < y.right - .5 && y.left < x.right - .5 && x.top < y.bottom - .5 && y.top < x.bottom - .5) out.push(`${a.className} is on ${b.className}`);
  }));
  return out;
}, [root, parts]);

async function open(context, day = bodyDay(TODAY)) {
  const phone = await bodyPhone(context);
  await phone.page.setViewportSize({ width: 390, height: 844 });
  await phone.answer(day);
  await expect(cell(phone.page)).toBeVisible();
  return phone;
}
// One picture of many, each under its name
async function sheet(browser, name, columns, tiles, wide) {
  const page = await browser.newPage({ viewport: { width: columns * (wide + 24) + 24, height: 100 }, deviceScaleFactor: 2 });
  await page.setContent(`<body style="margin:0;padding:24px 12px;background:#fff;font:600 15px -apple-system,Helvetica,sans-serif;color:${INK}">
    <div style="display:grid;grid-template-columns:repeat(${columns},${wide}px);gap:28px 24px;padding:0 12px">${tiles.map(([label, file]) =>
    `<figure style="margin:0"><figcaption style="margin-bottom:8px">${label}</figcaption><img style="display:block;width:${wide}px" src="data:image/png;base64,${readFileSync(file).toString('base64')}"></figure>`).join('')}</div>`);
  await page.screenshot({ path: join(PICTURES, name), fullPage: true });
  await page.close();
}

test('Settings has the two rows, and a tap shows at once on the example and on Today, and is kept', async ({ context }) => {
  const phone = await open(context), { page } = phone;
  await expect(cell(page)).toHaveAttribute('data-card', 'night'); // a new install: Grape on Night blue
  expect((await drawn(page, '#app .cell', 'load')).body).toBe(rgb(LOADS.grape[1]));
  await settings(page);
  // each row has every choice, by name, in the order Sergio gave, and says which one is chosen
  for (const [group, names, first] of [['Load color', Object.values(LOADS).map(x => x[0]), 'Grape'], ['Card color', Object.values(CARDS).map(x => x[0]), 'Night blue']]) {
    expect(await row(page, group).getByRole('button').evaluateAll(all => all.map(b => b.getAttribute('aria-label')))).toEqual(names);
    expect(await chosen(page, group)).toEqual([first]);
    await expect(row(page, group).locator('xpath=..').locator('.picknm')).toHaveText(group + first);
    for (const b of await row(page, group).getByRole('button').all()) {
      const box = await b.boundingBox();
      expect(Math.min(box.width, box.height), 'a swatch is 44 to tap').toBeGreaterThanOrEqual(44);
    }
  }
  // the two rows are beside each other, under the example
  const tops = await page.locator('#colours .pickshow, #colours .pick').evaluateAll(all => all.map(el => Math.round(el.getBoundingClientRect().top)));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(page.locator('#colours .pickshow')).toHaveAttribute('aria-label', 'Example of Today’s scores: Load in Grape on Night blue');

  // a tap: no Save button, the example follows, and the data has it
  await swatch(page, 'Load color', 'Jade').click();
  expect(await chosen(page, 'Load color')).toEqual(['Jade']);
  expect(await saved(page)).toEqual(['jade', 'night']);
  expect((await drawn(page, '#colours', 'load')).body).toBe(rgb(LOADS.jade[1]));
  await expect(swatch(page, 'Load color', 'Jade')).toBeFocused(); // the screen was drawn again, and the keyboard stays on it
  await swatch(page, 'Card color', 'Sunshine').click();
  expect(await chosen(page, 'Card color')).toEqual(['Sunshine']);
  await expect(page.locator('#colours .pickshow')).toHaveAttribute('data-card', 'sunshine');
  await expect(page.locator('#colours .pickshow')).toHaveCSS('background-color', rgb(CARDS.sunshine[1]));
  await expect(page.locator('#colours .pickshow')).toHaveAttribute('aria-label', 'Example of Today’s scores: Load in Jade on Sunshine');
  await expect(page.locator('#colours button', { hasText: /save/i })).toHaveCount(0);
  // Sleep and Tor keep their colours
  expect((await drawn(page, '#colours', 'sleep')).body).toBe(rgb(BLUE));
  await expect(page.locator('#colours svg.tor .blob')).toHaveCSS('fill', rgb(LIME));

  // Today has the pair
  await page.getByRole('button', { name: 'Back to Today' }).click();
  await expect(cell(page)).toHaveAttribute('data-card', 'sunshine');
  await expect(cell(page)).toHaveCSS('background-color', rgb(CARDS.sunshine[1]));
  expect(await drawn(page, '#app .cell', 'load')).toEqual({ body: rgb(LOADS.jade[1]), line: rgb(INK), near: null });
  await expect(cell(page).locator('.dbar .goal')).toHaveCSS('background-color', rgb(LOADS.jade[1]));
  // and the watch and the widgets are sent it: the pack the phone app gets
  expect(await page.evaluate(() => makePack().colours)).toEqual({ load: 'jade', card: 'sunshine' });

  // it is still there after the app starts again
  await page.reload();
  // leaving, the page tries to write once more, which this browser refuses a page that is going. The phone app never reloads
  expect(takeErrors().filter(e => !/window\.prompt is not allowed while unloading/.test(e))).toEqual([]);
  expect(await saved(page)).toEqual(['jade', 'sunshine']);
  await phone.answer(bodyDay(TODAY));
  await expect(cell(page)).toHaveAttribute('data-card', 'sunshine');
  await settings(page);
  expect([await chosen(page, 'Load color'), await chosen(page, 'Card color')]).toEqual([['Jade'], ['Sunshine']]);
});

test('Load over its aim stays red in every colour, on every card', async ({ context }) => {
  const { page } = await open(context, bodyDay(TODAY, { load: 17.3 }));
  for (const pair of PAIRS) {
    await pick(page, pair);
    const load = await drawn(page, '#app .cell', 'load');
    expect(load.body, pair.join(' on ')).toBe(rgb(RED));
    await expect(cell(page).locator('.dbar .goal')).toHaveCSS('background-color', rgb(LOADS[pair[1]][1])); // the aim keeps Load's colour
  }
});

test('every one of the 20 pairs reads on Today, from 320 to 430 wide and at the largest text', async ({ context, browser }) => {
  test.setTimeout(240_000);
  // a morning: Load under its aim, so the cell has its colour and its pale part, and a good day beside it
  const days = { 'inside its aim': bodyDay(TODAY), 'under its aim': bodyDay(TODAY, { load: 4.2, loadFrom: 6, loadTo: 8 }) };
  const phone = await open(context), { page } = phone, tiles = { 'inside its aim': [], 'under its aim': [] };
  if (PICTURES) mkdirSync(join(PICTURES, 'parts'), { recursive: true });
  for (const [card, load] of PAIRS) {
    const [, ground, text, line] = CARDS[card], colour = LOADS[load][1], said = `${LOADS[load][0]} on ${CARDS[card][0]}`;
    await pick(page, [card, load]);
    // the colours themselves: the words on the card, the number on Load, and what holds a cell apart from its card
    expect(contrast(text, ground), `${said}: the words`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(INK, colour), `${said}: the number`).toBeGreaterThanOrEqual(4.5);
    for (const [when, day] of Object.entries(days)) {
      await phone.answer(day);
      for (const [width, px, grow] of [[320, 17, 1], [320, 53, 1.2], [390, 17, 1], [430, 17, 1], [430, 53, 1.2]]) {
        await page.setViewportSize({ width, height: 844 });
        await setText(page, px, grow);
        const at = `${said}, ${when}, ${width} wide, text ${px}`;
        await expect(cell(page), at).toHaveCSS('background-color', rgb(ground));
        await expect(cell(page).locator('.ccol b').first(), at).toHaveCSS('color', rgb(text));
        const cells = { sleep: await drawn(page, '#app .cell', 'sleep'), load: await drawn(page, '#app .cell', 'load') };
        // Load has its colour, every cell has the card's line, and on Violet the near ones have a light edge too
        expect(cells.load, at).toEqual({ body: rgb(colour), line: rgb(line), near: card === 'violet' && load === 'grape' ? rgb(LIGHT) : null });
        expect(cells.sleep, at).toEqual({ body: rgb(BLUE), line: rgb(line), near: card === 'violet' ? rgb(LIGHT) : null });
        for (const one of Object.values(cells)) expect(Math.max(contrast(line, ground), one.near ? contrast(LIGHT, ground) : 0), at).toBeGreaterThanOrEqual(2.8);
        await expect(cell(page).locator('svg.tor .blob'), at).toHaveCSS('stroke', rgb(line)); // Tor has the card's line too, and keeps his lime
        await expect(cell(page).locator('svg.tor .blob'), at).toHaveCSS('fill', rgb(LIME));
        await expect(cell(page).locator('.dbar .goal'), at).toHaveCSS('background-color', rgb(colour));
        // nothing is cut or lies on its neighbour, and the screen does not scroll sideways
        expect(await whole(page, '#app .cell:not(.pickshow)', '.ccol'), at).toEqual([]);
        expect(await page.locator('#app .cell:not(.pickshow) .ccol').evaluateAll(all => all.filter(c => c.scrollWidth > c.clientWidth + 1).length), at).toBe(0);
        expect(await sideways(page), at).toBeLessThanOrEqual(0);
        if (PICTURES && width === 390) {
          const file = join(PICTURES, 'parts', `${card}-${load}-${when.split(' ')[0]}.png`);
          await cell(page).screenshot({ path: file });
          tiles[when].push([said, file]);
        }
      }
    }
  }
  if (PICTURES) {
    await sheet(browser, '6-twenty-pairs.png', 5, tiles['inside its aim'], 358);
    await sheet(browser, '7-twenty-pairs-under-the-aim.png', 5, tiles['under its aim'], 358);
  }
});

test('the two rows fit from 320 to 430 wide and at the largest text, and every pair shows in the example', async ({ context, browser }) => {
  test.setTimeout(120_000);
  const { page } = await open(context), tiles = [];
  await settings(page);
  if (PICTURES) mkdirSync(join(PICTURES, 'parts'), { recursive: true });
  for (const [width, px, grow] of [[320, 17, 1], [320, 53, 1.2], [390, 17, 1], [430, 17, 1], [430, 53, 1.2]]) {
    await page.setViewportSize({ width, height: 844 });
    await setText(page, px, grow);
    for (const [card, load] of PAIRS) {
      await pick(page, [card, load]);
      const at = `${LOADS[load][0]} on ${CARDS[card][0]}, ${width} wide, text ${px}`;
      expect(await drawn(page, '#colours', 'load'), at).toEqual({ body: rgb(LOADS[load][1]), line: rgb(CARDS[card][3]), near: card === 'violet' && load === 'grape' ? rgb(LIGHT) : null });
      expect(await whole(page, '#colours', '.swatch'), at).toEqual([]);
      expect(await whole(page, '#colours', '.pickshow svg'), at).toEqual([]);
      expect(await sideways(page), at).toBeLessThanOrEqual(0);
    }
  }
  if (!PICTURES) return;
  await page.setViewportSize({ width: 390, height: 1500 }); // tall, so the tab bar is not over the rows
  await setText(page, 17, 1);
  for (const pair of [['night', 'grape'], ['soft', 'jade'], ['sunshine', 'turquoise'], ['violet', 'spring']]) {
    await pick(page, pair);
    const file = join(PICTURES, 'parts', `rows-${pair.join('-')}.png`);
    await page.locator('#colours').screenshot({ path: file });
    tiles.push([`${LOADS[pair[1]][0]} on ${CARDS[pair[0]][0]}`, file]);
  }
  await sheet(browser, '5-settings-colours.png', 4, tiles, 358);
});
