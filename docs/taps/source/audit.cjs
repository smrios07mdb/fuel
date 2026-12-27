// Lists what looks tappable on Foods, Train and Progress and opens nothing. Made-up numbers only.
//
//   node docs/taps/source/audit.cjs            prints the list
//   node docs/taps/source/audit.cjs <folder>   also saves a picture of each screen there, with the finds outlined
//
// Needs Playwright with Chromium, as draw.cjs does. It opens the repo's index.html on the made-up phone of phone.cjs.
//
// "Looks tappable" is: drawn as a box (a border, a shadow or a fill of its own, 30 high or more), or holding an arrow.
// "Opens nothing" is: neither it, nor anything around it or inside it, is a button, a link, a field or has `data-a`.
// A person then reads the list: a chart, a bar and a box around a whole section are boxes too, and are not asked to open.
const { chromium } = require('playwright');
const { phone, nav, TODAY } = require('./phone.cjs');

const out = process.argv[2];

const find = () => {
  const LIVE = 'button,a,input,select,textarea,label,summary,[data-a],[role=button]';
  const root = document.querySelector('.sheet.on') || document.querySelector('#app');
  const found = [];
  for (const el of root.querySelectorAll('*')) {
    if (el.closest(LIVE) || el.querySelector(LIVE) || el.closest('svg')) continue;
    const box = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (box.height < 30 || box.width < 60 || s.visibility === 'hidden') continue;
    const boxed = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' && parseFloat(s.borderLeftWidth) > 0 || s.boxShadow !== 'none';
    const arrow = !!el.querySelector('svg.chev, .chev');
    if (!boxed && !arrow) continue;
    if (found.some(f => f.el.contains(el))) continue;
    found.push({ el, what: el.tagName.toLowerCase() + '.' + [...el.classList].join('.'), size: Math.round(box.width) + '×' + Math.round(box.height), says: el.innerText.replace(/\s+/g, ' ').slice(0, 60) });
  }
  for (const f of found) f.el.style.outline = '3px dashed #E5007A';
  return found.map(({ el, ...rest }) => rest);
};

(async () => {
  const browser = await chromium.launch();
  const { page, answer } = await phone(browser);
  const B = await import(require('path').resolve(__dirname, '../../../test/browser/made-up-body.mjs'));
  await answer(B.bodyDay(TODAY));
  const week = reply => page.evaluate(text => window.fuelBodyWeek(text), JSON.stringify(reply));
  const progress = name => async () => { await nav(page, 'Progress'); await page.locator(`#app [data-a="pgOpen"][data-p="${name}"]`).first().click(); };
  const screens = [
    ['Foods', () => nav(page, 'Foods')],
    ['Foods, Saved foods', async () => { await nav(page, 'Foods'); await page.getByRole('button', { name: 'Saved foods', exact: true }).click(); }],
    ['Train', () => nav(page, 'Train')],
    ['Progress', () => nav(page, 'Progress')],
    ['Progress, Day by day', progress('week')],
    ['Progress, Sets per muscle', progress('muscles')],
    ['Progress, Weight', progress('weight')],
    ['Progress, Food', progress('food')],
    ['Progress, Training', progress('lift')],
    ['Progress, ATP', async () => {
      await nav(page, 'Progress');
      await week(B.bodyHalf(TODAY));
      await page.locator('#app [data-a="pgOpen"][data-p="score"]').first().click();
      for (const span of [B.bodyWeek, B.bodyMonth, B.bodyHalf]) await week(span(TODAY));
    }],
  ];
  let n = 0;
  for (const [name, go] of screens) {
    await go();
    await page.waitForTimeout(200);
    const found = await page.evaluate(find);
    console.log(`\n${name}: ${found.length}`);
    for (const f of found) console.log(`  ${f.what}  ${f.size}  "${f.says}"`);
    if (out) {
      const height = await page.evaluate(() => Math.max(844, document.documentElement.scrollHeight));
      await page.setViewportSize({ width: 390, height });
      await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name.replace(/[^a-z]+/gi, '-').toLowerCase()}.png` });
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (await page.locator('.sheet.on').count()) await page.locator('#sheet [data-a="close"]').click().catch(() => {});
  }
  await browser.close();
})();
