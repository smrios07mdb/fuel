// Draws the sheet of workout icons: node sheet.mjs <repo with fonts> <out.png>
import { createRequire } from 'node:module';
// Playwright comes from a folder that has it: PLAYWRIGHT=<folder with node_modules/playwright-core>
import { readFileSync } from 'node:fs';
import { ICONS, tile } from './icons.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const [repo, out] = process.argv.slice(2);
const font = (f) => `url(data:font/woff2;base64,${readFileSync(`${repo}/fonts/${f}`).toString('base64')}) format("woff2")`;

const cell = (ic, i, big, small) => `<div class="cell"><div class="pair">${tile(ic, big)}${tile(ic, small)}</div><p><b>${i + 1}</b> ${ic[1]}</p></div>`;
const panel = (cls, title, note, small) => `<section class="${cls}"><h2>${title}</h2><p class="note">${note}</p><div class="grid">${ICONS.map((ic, i) => cell(ic, i, 72, small)).join('')}</div></section>`;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}
@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
:root{--ink:#14102B;--white:#FFFFFF;--violet:#5B2EFF;--sun:#FFC736;--pink:#FF9BDD;--lime:#C6F432;--muted:#4A4563}
*{box-sizing:border-box;margin:0}
body{font:16px/1.35 "DM Sans",sans-serif;color:var(--ink);background:#FBF7FF;width:1180px}
h1{font:800 40px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;padding:28px 32px 4px}
.lead{padding:0 32px 20px;max-width:75ch}
section{padding:24px 32px 28px}
section.dark{background:#000;color:#fff}
h2{font:800 28px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}
.note{margin:4px 0 20px;color:var(--muted)}.dark .note{color:#D9D2F2}
.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:26px 12px}
.pair{display:flex;align-items:flex-end;gap:14px}
.cell p{margin-top:8px}.cell b{font-weight:700;display:inline-block;min-width:1.4em}
.tile{display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--ink);flex:none}
.k{stroke:var(--ink);stroke-linecap:round;stroke-linejoin:round}
</style>
<h1>A drawing for each kind of workout</h1>
<p class="lead">Each one is shown large and at its real size. The shapes all differ, so no one is told apart by its colour alone. Four grounds: yellow for fast cardio, lilac for strength, aqua for water and outdoors, pink for sport, yoga and the rest.</p>
${panel('light', 'Light: the iPhone', 'Large, and beside it the 44 point square of a row in My day.', 32)}
${panel('dark', 'Dark: the watch', 'Large, and beside it a 32 point square, as on the watch.', 23)}`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 800 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, fullPage: true });
} finally { await browser.close(); }
