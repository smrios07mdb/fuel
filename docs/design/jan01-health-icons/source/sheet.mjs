// The sheet of both sets, large and at their real sizes: node sheet.mjs <out.png>
// Playwright comes from a folder that has it: PLAYWRIGHT=<folder with node_modules/playwright-core>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { ICONS, COLOURS, ICON_CSS, tile, loose } from './icons.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const repo = new URL('../../../..', import.meta.url).pathname;
const font = f => `url(data:font/woff2;base64,${readFileSync(`${repo}/fonts/${f}`).toString('base64')}) format("woff2")`;

const cell = (ic, i, set) => {
  const [what, why, art] = ic[set === 'a' ? 2 : 3];
  const big = set === 'a' ? tile(art, 88) : loose(art, 76);
  const real = set === 'a' ? tile(art, 36) : loose(art, 30);
  const watch = set === 'a' ? tile(art, 20) : loose(art, 19);
  return `<div class="cell"><div class="pair"><span class="big">${big}</span>${real}${watch}</div><p><b>${i + 1} ${ic[1]}</b><br>${what}</p></div>`;
};
const panel = (set, title, note) => `<section><h2>${title}</h2><p class="note">${note}</p><div class="grid">${ICONS.map((ic, i) => cell(ic, i, set)).join('')}</div></section>`;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}
@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
:root{${COLOURS}}
*{box-sizing:border-box;margin:0}
body{font:16px/1.35 "DM Sans",sans-serif;color:var(--ink);background:#FBF7FF;width:1240px}
h1{font:800 40px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;padding:28px 32px 4px}
.lead{padding:0 32px 8px;max-width:75ch}
section{padding:20px 32px 24px}
section+section{border-top:2px solid #E4DAFF}
h2{font:800 28px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}
.note{margin:4px 0 20px;color:var(--muted);max-width:75ch}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:28px 16px}
.pair{display:flex;align-items:flex-end;gap:14px;min-height:88px}
.cell p{margin-top:10px;font-size:15px}.cell b{font-weight:700}
${ICON_CSS}
</style>
<h1>An icon for each health number</h1>
<p class="lead">Each one is shown large, at its size on the iPhone, and at its size on the watch. Every shape differs, so none is told apart by colour alone. None uses lime or yellow: on this list those two mean good and look again.</p>
${panel('a', 'A: specimens in a square', 'Ten parts of the body, each in a square like the one the app’s other rows have. Large, then 36 as on the iPhone’s list, then 20 as on the watch.')}
${panel('b', 'B: loose drawings', 'A second part for each number where there is a good one, drawn bolder and set on the card with no square. Large, then 30 as on the iPhone’s list, then 19 as on the watch.')}`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: process.argv[2], fullPage: true });
} finally { await browser.close(); }
