// The My day card as the page draws it, with Tor doing each workout: node tor-myday.mjs <repo with the kinds> <A or B> <out.png>
import { createRequire } from 'node:module';
// Playwright comes from a folder that has it: PLAYWRIGHT=<folder with node_modules/playwright-core>
import { existsSync } from 'node:fs';
import { iconsOf, GROUNDS } from './tor.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const [repo, version, out] = process.argv.slice(2);
const ICONS = iconsOf(version);
const APP = 'http://localhost/';

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== APP) return route.abort();
    const file = repo + (url.pathname === '/' ? '/index.html' : url.pathname);
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const page = await context.newPage();
  await page.goto(APP);
  await page.addStyleTag({ content: Object.entries(GROUNDS).map(([k, v]) => `.g-${k}{background:${v}}`).join('') });
  await page.evaluate(({ version, icons, rows }) => {
    for (const [key, , , art] of icons) BODY_ICONS[key] = art;
    const ground = Object.fromEntries(icons.map(i => [i[0], 'g-' + i[2]]));
    const row = ([icon, name, sub, load]) => `<button class="row">${bicon(icon, ground[icon])}<span class="nm">${name}<small>${sub}</small></span><span class="val"><b>${load}</b> <span class="u">Load</span></span>${CHEV}</button>`;
    document.querySelector('#app').innerHTML = `<div class="reads tgrid broad"><div class="tday"><h2>My day</h2><div class="card" id="myday">${rows.map(row).join('')}</div></div></div>`;
    document.querySelector('.tday h2').textContent = 'My day, ' + version;
  }, { version, icons: ICONS, rows: [['rope', 'Jump rope', '7:10 to 7:40 AM', '9.4'], ['weights', 'Weights', '12:05 to 12:50 PM', '6.2'], ['walk', 'Walk', '6:15 to 6:50 PM', '2.1']] });
  await page.evaluate(() => document.fonts.load('700 16px "DM Sans"').then(() => document.fonts.load('800 20px "Bricolage Grotesque"')).then(() => document.fonts.ready));
  const box = await page.locator('.tday').boundingBox();
  await page.screenshot({ path: out, clip: { x: 0, y: box.y - 12, width: 390, height: box.height + 30 } });
} finally { await browser.close(); }
