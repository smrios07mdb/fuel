// The choices of docs/design/jan01-medium-color/README.md, made on the open page. draw.mjs loads this file into the app
// after it started, so nothing of the app is changed. It is a drawing aid, not the build: the build tasks are in the
// README. Every colour of a choice is in MEDIUM_CHOICES below, and colours.mjs beside it measures the same values.
//
// A choice is drawn inside an element made by `inChoice`, which carries its colours. So one sheet can show several.
const MEDIUM_HALF = 23; // choice 3: the cell has its colour from here down, in the box of 56. Between the eyes and the number
const MEDIUM_CHOICES = {
  now: { tor: '#FF8A1F', sleep: '#FF8A1F' },
  1: { tor: '#E3FA99', sleep: '#D2E0FF' },
  2: { tor: '#C9FD99', sleep: '#C9FD99' },
  3: { tor: '#C6F432', sleep: '#8FB1FF', torPale: '#ECFBB9', sleepPale: '#D9E4FF' },
};
var MEDIUM = 'now', EYES_CLEAR = false;
SLEEP_LOOK.medium[0] = 'sleep-mid'; // Sleep's medium gets a token of its own; Tor's stays `orange`, which the charts and their key use too
function setMedium(choice, clear = false) {
  MEDIUM = String(choice); EYES_CLEAR = clear;
  CELL_CARDS.violet.near = ['sleep-blue', 'load-grape', 'lilac', ...(MEDIUM === '3' ? ['sleep-mid'] : [])];
}
// The element that carries a choice's colours
function inChoice(choice, html, more = '') {
  const c = MEDIUM_CHOICES[choice];
  return `<div class="inchoice m${choice}" style="--orange:${c.tor};--sleep-mid:${c.sleep};--lime-pale:${c.torPale || c.tor};--sleep-blue-pale:${c.sleepPale || c.sleep};${more}">${html}</div>`;
}

/* Clearer eyes for medium: a lid line over the half eye, wider than the eye */
const lidded = html => html.replace(/<path d="M([\d.]+) ([\d.]+)a2\.60* 2\.60* 0 0 0 5\.20* 0z" style="fill:var\(--([\w-]+)\)"\/>/g,
  (eye, x, y, ink) => `${eye}<path class="lid" d="M${(+x - 1.2).toFixed(2)} ${y}h7.6" style="fill:none;stroke:var(--${ink})" stroke-width="1.9" stroke-linecap="round"/>`);
const cellEyesPlain = cellEyes;
cellEyes = function (kind, p) { const html = cellEyesPlain(kind, p); return EYES_CLEAR ? lidded(html) : html; };

/* Choice 3, Sleep: pale above, its colour from MEDIUM_HALF down. `cellBody` already draws Load under its aim this way */
const cellBodyPlain = cellBody;
cellBody = function (d, p, line, pale, level) {
  return MEDIUM === '3' && p.fill === 'sleep-mid' && !pale ? cellBodyPlain(d, p, line, 'sleep-blue-pale', MEDIUM_HALF) : cellBodyPlain(d, p, line, pale, level);
};
/* Choice 3, Tor: the same. His fists stay in his colour */
const torShapesPlain = torShapes;
let halfClips = 0;
torShapes = function (n, fill, eyes, o = {}) {
  let html = torShapesPlain(n, fill, eyes, o);
  if (MEDIUM === '3' && fill === 'orange') {
    const k = 'half' + ++halfClips;
    html = html.replace(/<path class="blob"[^>]*\/>/, blob => blob.replace('fill:var(--orange)', 'fill:var(--lime-pale)')
      + `<clipPath id="${k}"><path d="${TOR_BODY}"/></clipPath><rect class="lit" clip-path="url(#${k})" x="-10" y="${MEDIUM_HALF}" width="76" height="60" style="fill:var(--orange)"/>`
      + blob.replace('fill:var(--orange)', 'fill:none'));
  }
  return EYES_CLEAR ? lidded(html) : html;
};

/* ---------- single cells, for the sheets ---------- */
const M_BANDS = { good: ['Go', 72], medium: ['Ease off', 48], bad: ['Rest', 31] };
const M_SLEEP = { good: 84, medium: 52, bad: 28 };
const mSvg = (shapes, size, cls = '') => `<svg class="mcell ${cls}" viewBox="0 0 56 56" width="${size}" height="${size}">${shapes}</svg>`;
// Tor at a level. arms: false where he has none (the charts, the watch). n: '' for no number, as in a chart
function mTor(level, size, { card = 'night', arms = true, n, line = 2, edge } = {}) {
  const [band, score] = M_BANDS[level], [fill, pose] = TOR_LOOK[band];
  return mSvg(torShapes(n ?? score, fill, TOR_EYES[band], { arms: arms ? pose : null, line, edge: edge || CELL_CARDS[card].line }), size);
}
const mSleep = (level, size, { card = 'night', line = 2 } = {}) => mSvg(sleepShapes(M_SLEEP[level], card, line), size);
const mLoad = (load, aim, size, { card = 'night', colour = 'grape' } = {}) => mSvg(loadShapes(load, aim, { card, colour }), size);
/* An old score: Tor's dim body with the line and the number in one dim colour, on every card (docs/three-cells.md) */
const dimmed = html => html.replace(/fill:var\(--white\);stroke:var\(--ink\)/g, 'fill:var(--cell-dim);stroke:var(--cell-dim-line)')
  .replace(/fill:var\(--(sleep-blue|sleep-mid|lime|orange|red)\)/g, 'fill:var(--cell-dim)').replace(/var\(--(light-line|ink)\)/g, 'var(--cell-dim-line)');
const mTorOld = size => mSvg(torShapesPlain(64, 'cell-dim', 'shut', { edge: 'cell-dim-line', ink: 'cell-dim-line' }), size);
const mSleepOld = size => { const was = MEDIUM; MEDIUM = 'now'; const html = mSvg(dimmed(sleepShapes(84, 'night')), size); MEDIUM = was; return html; };
/* No score: the dim body with a dashed line on Night blue, a white one with a dashed ink line on the light cards */
const mTorNone = (size, card = 'night') => { const dark = CELL_CARDS[card].dark; return mSvg(torShapesPlain(null, dark ? 'cell-dim' : 'white', 'shut', { edge: dark ? 'cell-dim-line' : 'ink', ink: dark ? 'cell-dim-ink' : 'ink' }), size); };
const mSleepNone = (size, card = 'night') => mSvg(sleepShapes(null, card), size);
/* One colour, as iOS and watchOS draw the Lock Screen and a tinted face: the body white at 36%, what is not filled at
   16%, and the eyes and the number white, with no line (docs/three-cells.md, "Where colour cannot show") */
const oneColour = html => html.replace(/style="fill:var\(--white\);stroke:var\(--ink\)" stroke-width="1\.2"/g, 'style="fill:none;stroke:#fff" stroke-width="1.2"')
  .replace(/fill:var\(--white\);stroke:var\(--ink\)/g, 'fill:rgba(255,255,255,.6);stroke:none')
  .replace(/fill:var\(--[\w-]+-pale\)/g, 'fill:rgba(255,255,255,.16)')
  .replace(/fill:var\(--(sleep-blue|sleep-mid|lime|orange|red|lilac|load-[\w-]+)\)/g, 'fill:rgba(255,255,255,.36)')
  .replace(/stroke:var\(--(light-line)\)/g, 'stroke:none').replace(/var\(--ink\)/g, '#fff');
// in one colour what is filled lies over the pale part, so a half cell is drawn with its lower part alone at 36%
const oneHalf = html => !html.includes('rgba(255,255,255,.16)') ? html : html.replace(/(<rect class="lit"[^>]*style="fill:)rgba\(255,255,255,\.36\)/g, '$1rgba(255,255,255,.24)');
const mTorOne = (level, size) => mSvg(oneHalf(oneColour(mTor(level, 56, { arms: false }))).replace(/^<svg[^>]*>|<\/svg>$/g, ''), size);
const mSleepOne = (level, size) => mSvg(oneHalf(oneColour(mSleep(level, 56))).replace(/^<svg[^>]*>|<\/svg>$/g, ''), size);

/* ---------- the sheets ---------- */
const M_CSS = `
#stage{display:inline-block;padding:28px 28px 32px;background:#EDE6FB;color:#14102B;font:16px/1.4 var(--sans)}
#stage h1{font:800 34px/1.1 var(--display);letter-spacing:-.02em;max-width:1500px;margin:0}
#stage h1+p{font-size:20px;margin:8px 0 6px;max-width:1400px}
#stage h2{font:700 20px/1.3 var(--sans);margin:26px 0 10px;text-align:left}
#stage h2 .tag{margin-left:8px;vertical-align:2px}
#stage .tag{font-size:14px;font-weight:700;border:2px solid #14102B;border-radius:999px;padding:1px 10px;background:#C6F432;white-space:nowrap}
#stage .mrow{display:flex;gap:18px;align-items:flex-start}
#stage figure{flex:none;margin:0}
#stage figcaption{font-weight:700;margin-bottom:8px;min-height:44px;display:flex;align-items:flex-end;text-align:left}
#stage figure .mnote{max-width:290px}
#stage .mnote{margin:8px 0 0;color:#4A4563;font-size:16px;max-width:1300px;text-align:left}
#stage .mnote.bad{color:#14102B;font-weight:700}
#stage .real{width:358px;zoom:.8}
#stage .real.small{zoom:.6}
#stage .sim-deutan{filter:url(#deutan)}
#stage .sim-protan{filter:url(#protan)}
#stage .mgrid{display:grid;gap:10px 12px;justify-content:start;align-items:center}
#stage .mgrid>b{font:700 16px/1.2 var(--sans);text-align:left}
#stage .mcell{display:block;flex:none;overflow:visible}
#stage .strip{display:flex;align-items:center;gap:var(--gap,14px);padding:16px 22px;border-radius:18px;border:2px solid #14102B}
#stage .strip.tight{padding:10px 12px}
#stage .strip.live{--gap:40px;padding:16px 34px}
#stage .ground-night{background:var(--card-night-blue);color:#fff}
#stage .ground-soft{background:var(--card-soft-light)}
#stage .ground-sunshine{background:var(--card-sunshine)}
#stage .ground-violet{background:var(--violet);color:#fff}
#stage .ground-black{background:#000;color:#fff}
#stage .ground-paper{background:#FBF7FF}
#stage .ground-lock{background:#2B2450;color:#fff}
#stage .split{width:2px;align-self:stretch;background:currentColor;opacity:.25;margin:0 6px}
#stage .under{display:flex;flex-direction:column;align-items:center;gap:4px;font:700 14px/17px var(--sans)}
#stage table.mt{border-collapse:collapse;font-size:16px}
#stage table.mt td,#stage table.mt th{padding:6px 14px 6px 0;text-align:left;vertical-align:middle}
.m3 .wkchart .dot.orange{fill:url(#halfdot)}
.m3 .legend .orange{background:linear-gradient(var(--lime-pale) 46%,var(--orange) 46%)}
`;
function stage(title, line, body) {
  document.querySelector('#stage')?.remove();
  for (const el of document.body.children) el.style.display = 'none';
  if (!document.querySelector('#mcss')) { document.head.insertAdjacentHTML('beforeend', `<style id="mcss">${M_CSS}${W_MORE_CSS}</style>`); document.body.insertAdjacentHTML('beforeend', SIM_FILTERS); }
  if (!document.querySelector('#halfdot')) document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="halfdot" x1="0" y1="0" x2="0" y2="1"><stop offset=".46" stop-color="#ECFBB9"/><stop offset=".46" stop-color="#C6F432"/></linearGradient></defs></svg>');
  document.body.style.background = '#EDE6FB';
  document.body.insertAdjacentHTML('beforeend', `<div id="stage"><h1>${title}</h1><p>${line}</p>${body}</div>`);
}
// Back to the app, to draw more of its own screens
function unstage() {
  document.querySelector('#stage')?.remove();
  for (const el of document.body.children) el.style.display = '';
}
const mFig = (says, html, note = '') => `<figure><figcaption>${says}</figcaption>${html}${note ? `<p class="mnote">${note}</p>` : ''}</figure>`;


/* ---------- the strips of the sheets ---------- */
CELL_CARDS.black = { line: 'no-line', dark: true }; // the watch in Black has no line round a cell
CELL_CARDS.light = { line: 'ink' };
const LEVELS = ['good', 'medium', 'bad'];
const TOR_SPARKS = [[41.5, 12, 3.6, 1], [14, 11.5, 2.4, .8]]; // `sparks` in Face/Tor.swift
const torSpark = ([x, y, reach, waist]) => `<polygon points="${Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? waist : reach, a = Math.PI / 4 * i; return (x + r * Math.sin(a)).toFixed(2) + ',' + (y - r * Math.cos(a)).toFixed(2); }).join(' ')}" style="fill:var(--ink)"/>`;
const strip = (ground, html, more = '') => `<div class="strip ground-${ground} ${more}">${html}</div>`;
const named = (html, word) => `<span class="under">${html}<span>${word}</span></span>`;
const SPLIT = '<i class="split"></i>';
// Sleep and Tor at the three levels. arms: Tor's, where the place has room. one: in one colour
function levels(size, { card = 'night', arms = true, one = false, words = false, n } = {}) {
  const put = (html, level) => words ? named(html, level) : html;
  const sleep = LEVELS.map(l => put(one ? mSleepOne(l, size) : mSleep(l, size, { card }), l)).join('');
  const tor = LEVELS.map(l => put(one ? mTorOne(l, size) : mTor(l, size, { card, arms, n }), l)).join('');
  return sleep + SPLIT + tor;
}
const torRow = (size, o = {}) => LEVELS.map(l => o.one ? mTorOne(l, size) : mTor(l, size, { arms: false, ...o })).join('');
// A medium cell beside an old score and no score
const notOff = (size, card) => [named(mSleep('medium', size, { card }), 'medium'), named(mSleepOld(size), 'old'), named(mSleepNone(size, card), 'none'), SPLIT,
  named(mTor('medium', size, { card, arms: false }), 'medium'), named(mTorOld(size), 'old'), named(mTorNone(size, card), 'none')].join('');

/* The live number's four ranges (docs/body.md): Charged and Steady are the good look, Low the medium one, Empty the bad */
const LIVE = [['Charged', 'good', 88, true], ['Steady', 'good', 64], ['Low', 'medium', 38], ['Empty', 'bad', 12]];
function liveRow(size, { card = 'night', arms = true, one = false } = {}) {
  return LIVE.map(([word, level, n, sparks]) => {
    const [band] = M_BANDS[level], [fill, pose] = TOR_LOOK[band];
    let shapes = torShapes(n, fill, TOR_EYES[band], { arms: arms && !one ? pose : null, edge: CELL_CARDS[card].line }) + (sparks ? TOR_SPARKS.map(torSpark).join('') : '');
    if (one) shapes = oneHalf(oneColour(shapes));
    return named(mSvg(shapes, size), word);
  }).join('');
}

/* The iPhone widgets on Night blue, at their size on the smallest iPhone (docs/widgets.md, docs/widget-cells.md) */
const W_MORE_CSS = `
.wg{position:relative;flex:none;box-sizing:border-box;border:2px solid var(--card-night-edge);border-radius:22px;background:var(--card-night-blue);color:var(--white);font:500 14px/17px var(--sans);overflow:hidden;text-align:left}
.wg::before{content:'';position:absolute;inset:6px;border:2px dotted var(--card-night-edge);border-radius:16px;pointer-events:none}
.wrow3{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 12px}
.wcol{display:flex;flex-direction:column;align-items:center;white-space:nowrap}
.wcol>b{font:700 16px/19px var(--sans);margin-bottom:1px}
.wbar{position:relative;display:block;box-sizing:border-box;height:10px;margin:5px 0 2px;border:2px solid var(--light-line);border-radius:99px;background:transparent}
.wbar i{position:absolute;top:0;bottom:0;border-radius:99px}
.wbar b{position:absolute;top:-5px;bottom:-5px;width:4px;margin-left:-2px;background:var(--white);outline:2px solid var(--ink);border-radius:2px}
.ww{display:block;font:500 14px/17px var(--sans);white-space:nowrap}
.ww b{font-weight:700}
.wmid{position:relative;display:flex;flex-direction:column;align-items:center;align-self:stretch;justify-content:center}
.wsmall{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:12px 20px 0}
.wload{display:flex;justify-content:space-between;align-items:baseline;width:100%;margin-top:4px;font:700 16px/22px var(--sans)}
.wload b{font:800 24px/24px var(--display);letter-spacing:-.02em}
.wsmall .wbar{margin-top:3px}
.lcircle{display:flex;align-items:center;justify-content:center;width:76px;height:76px;border-radius:50%;background:rgba(255,255,255,.14)}
.watch{box-sizing:border-box;width:211px;padding:14px 8px 12px;border-radius:34px;display:flex;flex-direction:column;align-items:center;gap:8px;font:700 14px/17px var(--sans)}
.watch .three{display:flex;gap:6px}
.watch.black{background:#000;color:#fff}.watch.light{background:#FBF7FF;color:#14102B;border:2px solid #14102B}
`;
const W_AIM = [8.5, 11.5], W_LOAD = 4.2;
const wBar = (w, inner) => `<span class="wbar" style="width:${w}px">${inner}</span>`;
const wSleepBar = (w, level) => wBar(w, `<i style="left:0;width:${{ good: 96, medium: 77, bad: 60 }[level]}%;background:var(--${SLEEP_LOOK[sleepRange(M_SLEEP[level])][0]})"></i>`);
const wLoadBar = w => wBar(w, `<i style="left:${W_AIM[0] / 21 * 100}%;width:${(W_AIM[1] - W_AIM[0]) / 21 * 100}%;background:var(--load-grape);border-radius:0"></i><b style="left:${W_LOAD / 21 * 100}%"></b>`);
// Body, medium: three cells in a row
function wBody(sleep, tor, w = 321, h = 148) {
  const cell = Math.round(h / 2), size = Math.round(h * .68);
  const side = (name, art, bar, words) => `<div class="wcol" style="width:${cell + 14}px"><b>${name}</b>${art}${bar}<span class="ww">${words}</span></div>`;
  return `<div class="wg" style="width:${w}px;height:${h}px"><div class="wrow3">${side('Sleep', mSleep(sleep, cell), wSleepBar(cell, sleep), { good: '<b>7:42</b> of 8:00', medium: '<b>6:10</b> of 8:00', bad: '<b>4:50</b> of 8:00' }[sleep])}
    <div class="wmid" style="width:${size}px">${mTor(tor, size)}</div>
    ${side('Load', mLoad(W_LOAD, W_AIM, cell), wLoadBar(cell), `aim ${W_AIM[0]}–${W_AIM[1]}`)}</div></div>`;
}
// ATP, small: Tor over Load
const wSmall = (tor, w = 148) => `<div class="wg" style="width:${w}px;height:${w}px"><div class="wsmall">${mTor(tor, 84)}<div class="wload"><span>Load</span><b>${one(W_LOAD)}</b></div>${wLoadBar(w - 44)}</div></div>`;
const wCircles = () => LEVELS.map(l => `<div class="lcircle">${mTorOne(l, 60)}</div>`).join('');
// The watch's Body screen at the width of the Ultra: the three cells 57 wide and 6 apart, Tor with no arms
const watchBody = (look, sleep, tor) => `<div class="watch ${look}"><div class="three">${mSleep(sleep, 57, { card: look, line: 1.7 })}${mTor(tor, 57, { card: look, arms: false, line: 1.7 })}${mLoad(W_LOAD, W_AIM, 57, { card: look })}</div><span>Sleep · ATP · Load</span></div>`;

/* Red-green eyes: Machado, Oliveira and Fernandes (2009), at full strength */
const SIM_FILTERS = `<svg width="0" height="0" style="position:absolute"><defs>
<filter id="deutan" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values=".367322 .860646 -.227968 0 0 .280085 .672501 .047413 0 0 -.011820 .042940 .968881 0 0 0 0 0 1 0"/></filter>
<filter id="protan" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values=".152286 1.052583 -.204868 0 0 .114503 .786281 .099216 0 0 -.003882 -.048116 1.051998 0 0 0 0 0 1 0"/></filter></defs></svg>`;
