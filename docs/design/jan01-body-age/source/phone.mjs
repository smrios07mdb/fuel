// The real page as the iPhone app, on made-up data, with nothing leaving the Mac.
//   PLAYWRIGHT=<folder with node_modules/playwright-core>
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
export const { chromium } = require('playwright-core');
export const repo = new URL('../../../..', import.meta.url).pathname;
const APP = 'http://localhost/';
export const font = f => `url(data:font/woff2;base64,${readFileSync(`${repo}/fonts/${f}`).toString('base64')}) format("woff2")`;

/** A page of the app at this size, on Tuesday Jan 15, 2030 at noon. `style` is added to the page's own styles. */
export async function open(browser, { width, height, style = '' }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== APP) return route.abort();
    const file = repo + (url.pathname === '/' ? '/index.html' : url.pathname);
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const files = new Map();
  context.on('dialog', dialog => {
    let m = {}; try { m = JSON.parse(dialog.message()); } catch { }
    if (m.fuel === 'set') files.set(m.key, m.value);
    const reply = m.fuel === 'get' ? { ok: true, value: files.get(m.key) } : m.fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true };
    return dialog.accept(JSON.stringify(reply)).catch(() => { });
  });
  await context.addInitScript({ path: repo + '/apple/Phone/bridge.js' });
  await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await page.goto(APP);
  if (style) await page.addStyleTag({ content: style });
  await page.evaluate(() => Promise.all(['400', '500', '700'].map(w => document.fonts.load(w + ' 16px "DM Sans"'))).then(() => document.fonts.load('800 20px "Bricolage Grotesque"')).then(() => document.fonts.ready));
  return page;
}
