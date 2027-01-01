// The watch picture: the Body screen's list with and without the icons, in Light and Black, 211 by 257 points.
// The three cells and the aim above the list are cut from the built picture of docs/design/dec31-watch-readings, and
// the list under them is drawn here to the sizes of apple/Watch/Body/ReadingRows.swift. Every number is made up.
//   PLAYWRIGHT=<folder with node_modules/playwright-core> node watch.mjs <out.png>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { ICONS, ICON_CSS, tile, loose } from './icons.mjs';
const require = createRequire(process.env.PLAYWRIGHT + '/node_modules/');
const { chromium } = require('playwright-core');
const repo = new URL('../../../..', import.meta.url).pathname;
const data = f => readFileSync(repo + f).toString('base64');
const font = f => `url(data:font/woff2;base64,${data('fonts/' + f)}) format("woff2")`;

// id, number, unit, chip, its colour, a line under
const ROWS = [['hrv', '58', 'ms', '▲ 12', 'lime'], ['resting', '52', 'bpm', '▼ 3', 'lime'], ['breathing', '14.8', 'a minute', '▲ 0.6', 'sun'],
  ['onTime', '82', '%', '▼ 6', 'sun'], ['steps', '12,480', 'so far', '▲ 2,310', ''], ['burn', '3,240', 'kcal so far', '▲ 680', ''],
  ['asleep', '7:45', 'h', '▲ 45 min', 'lime'], ['weight', '176.8', 'lb', '▲ 0.9', ''], ['wrist', '36.4', '°C', '▲ 0.3', 'sun'],
  ['vo2max', '47.2', 'ml/kg/min', '▲ 0.4', 'lime', 'on Dec 28']];
const BY = Object.fromEntries(ICONS.map(ic => [ic[0], ic]));
const arrow = up => `<svg viewBox="0 0 12 10"><path d="${up ? 'M1 9L6 1l5 8z' : 'M1 1l5 8 5-8z'}"/></svg>`;
const row = ([id, n, unit, chip, tone, under], set) => {
  const ic = BY[id], icon = set === 'a' ? tile(ic[2][2], 20) : set === 'b' ? loose(ic[3][2], 19) : '';
  return `<div class="r"><div class="nm">${icon}<span>${ic[1]}</span></div><div class="ln"><span class="n">${n}</span><span class="u">${unit}</span><span class="chip ${tone}">${arrow(chip[0] === '▲')}${chip.slice(2)}</span>${under ? `<span class="on">${under}</span>` : ''}</div></div>`;
};
const watch = (look, set, whole) => `<div class="w ${look}${whole ? ' whole' : ''}"><div class="top"></div><div class="list"><h3>Against usual</h3>${ROWS.map(r => row(r, set)).join('')}</div>${whole ? '' : '<div class="foot"></div><div class="dots"><i></i><i></i><i></i><i></i><i></i></div>'}</div>`;
const fig = (cap, sub, look, set, whole) => `<figure><figcaption><b>${cap}</b><small>${sub}</small></figcaption>${watch(look, set, whole)}</figure>`;
const band = (look, name) => `<h2>${name}</h2><div class="row">
${fig('Now', 'as it opens', look, '')}${fig('A: in a square', '20 points, before the name', look, 'a')}${fig('B: loose', '19 points, before the name', look, 'b')}
${fig('Now', 'the whole list', look, '', 1)}${fig('A: in a square', 'the whole list', look, 'a', 1)}${fig('B: loose', 'the whole list', look, 'b', 1)}</div>`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}@font-face{font-family:"DM Sans";font-weight:500;src:${font('dm-sans-latin-500.woff2')}}@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
:root{--ink:#14102B;--white:#FFFFFF;--violet:#5B2EFF;--pink:#FF9BDD;--lilac:#B5A1FF;--aqua:#3DDBCB;--violet-tint:#E4DAFF;--pink-tint:#FFE4F5}
*{box-sizing:border-box;margin:0}body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB;width:max-content}
#b{padding:28px 28px 36px}h1{font:800 36px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}h1+p{margin:6px 0 4px;max-width:75ch}
h2{font:800 24px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;margin:26px 0 10px}
.row{display:flex;gap:20px;align-items:flex-start}figcaption{margin-bottom:8px}figcaption small{display:block;font-size:14px;color:#4A4563}
.w{position:relative;width:211px;height:257px;border-radius:52px;overflow:hidden;background:var(--ground);color:var(--text);
  --ground:#FBF7FF;--card:#FFFFFF;--text:#14102B;--muted:#4A4563;--rule:#E4DAFF;--chipedge:1.5px solid #14102B;--other:#E4DAFF}
.w.black{--ground:#000;--card:#221A47;--text:#FFFFFF;--muted:#C3BCE0;--rule:#4B4180;--chipedge:1px solid #4B4180;--other:#4B4180}
.w.whole{height:auto;padding-bottom:30px}
.w .top{width:211px;height:144px;background:url(data:image/png;base64,${data('docs/design/dec31-watch-readings/built/1-main-screen.png')}) -711px -114px/946px auto}
.w.black .top{background-position:-711px -1118px}
.w .foot{position:absolute;left:0;bottom:0;width:211px;height:30px;background:linear-gradient(to bottom,transparent,var(--ground) 45%)}
.w .dots{position:absolute;left:0;bottom:5px;width:211px;display:flex;justify-content:center;gap:5px}
.w .dots i{width:5px;height:5px;border-radius:50%;background:var(--other)}.w .dots i:first-child{background:var(--text)}
.list{padding:0 13px}.list h3{font:700 14px/18px "DM Sans";color:var(--muted);padding:9px 0 3px}
.r{border-top:1px solid var(--rule);padding:5px 0 6px}.list h3+.r{border-top:0;padding-top:1px}
.r .nm{font:700 16px/20px "DM Sans";display:flex;align-items:flex-start;gap:5px}
.r .ln{display:flex;flex-wrap:wrap;align-items:center;column-gap:5px}
.r .n{font:800 20px/26px "Bricolage Grotesque";letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.r .u{font:500 14px/18px "DM Sans";color:var(--muted);white-space:nowrap;padding-top:3px}
.r .chip{margin-left:auto}.r .on{flex-basis:100%;font:500 14px/17px "DM Sans";color:var(--muted)}
.chip{display:inline-flex;align-items:center;gap:4px;font:700 14px/18px "DM Sans";padding:1px 7px;border-radius:99px;border:var(--chipedge);background:var(--card);color:var(--text);white-space:nowrap}
.chip svg{width:10px;height:8px;fill:currentColor}.chip.lime{background:#C6F432;color:#14102B}.chip.sun{background:#FFC736;color:#14102B}
.black .chip.lime,.black .chip.sun{border-color:transparent}
${ICON_CSS}.w .hi.tile{border-width:1.5px}.w .hi.loose{height:20px}.w.black .hi.tile{border-color:transparent}.w.black .hi.loose{--ln:#fff}
</style><div id="b"><h1>The icons on the watch’s first screen</h1><p>211 by 257 points. Each look shows the screen as it opens, then the whole list you reach with the crown. The watch’s text does not grow with the text size setting, so this is also its largest text.</p>
${band('light', 'Light')}${band('black', 'Black')}</div>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  console.log(await page.evaluate(() => [...document.querySelectorAll('.w.light.whole')].map((w, i) => {
    const two = [...w.querySelectorAll('.nm span:last-child')].filter(s => s.getBoundingClientRect().height > 24).map(s => s.textContent);
    const under = [...w.querySelectorAll('.r')].filter(r => r.querySelector('.chip').getBoundingClientRect().top > r.querySelector('.n').getBoundingClientRect().bottom - 4).map(r => r.querySelector('.nm').textContent);
    return `${['now', 'A', 'B'][i]}: list ${Math.round(w.querySelector('.list').getBoundingClientRect().height)} high; names on two lines: ${two.join(', ') || 'none'}; chip under its number: ${under.join(', ') || 'none'}`;
  }).join('\n')));
  await page.locator('#b').screenshot({ path: process.argv[2] });
} finally { await browser.close(); }
