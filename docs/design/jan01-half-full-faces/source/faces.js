// The faces of docs/design/jan01-half-full-faces/README.md, made on the open page. draw.mjs loads this file into the
// app after ../../jan01-medium-color/source/medium.js, whose choice 3 (half full) is the ground for all of them.
// It is a drawing aid, not the build: the build task is in the README. Nothing here changes the app.
//
// FACES says which face each level has. 'now' is the face the app draws today. A bad Sleep is never changed.
//   sleepMid: 'A' a larger white eye under a heavy lid. Settled
//   torMid:   'A' a larger ink eye under a heavy lid. Settled
//   torBad:   'C' dazed, 'D' droopy with a yawn, 'E' squeezed shut, 'F' melted
//   dot:      what a medium day is in a month: 'half', 'middle', 'small', or 'now' for the dot medium.js draws
//   pale:     the pale part of a medium Sleep. The first drawings had #D9E4FF. line: a thin line where the color starts
var FACES = {};
const FACES_NOW = { sleepMid: 'now', torMid: 'now', torBad: 'now', dot: 'now', pale: '#C9D9FF', line: false };
function setFaces(f = {}) { setMedium(3); FACES = { ...FACES_NOW, ...f }; }
setFaces();
// The element that carries the faces' colours and the dot of a month
const inFaces = (html, more = '') => inChoice(3, html, (FACES.pale ? `--sleep-blue-pale:${FACES.pale};` : '') + more).replace('class="inchoice m3"', `class="inchoice m3 dot-${FACES.dot}"`);

/* ---------- an eye under a lid ---------- */
const f2 = n => +n.toFixed(2);
const line = (d, ink, w) => `<path d="${d}" fill="none" style="stroke:var(--${ink})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bag = (x, y, ink, wide = 2.6, w = 1) => line(`M${f2(x - wide)} ${f2(y)}q${wide} 2 ${f2(wide * 2)} 0`, ink, w);
// The part of a circle of r round (x, y) under a flat lid at y + drop. drop 0 is a half open eye, under 0 more open
const under = (x, y, r, drop) => { const half = Math.sqrt(r * r - drop * drop); return `M${f2(x - half)} ${f2(y + drop)}A${r} ${r} 0 ${drop < 0 ? 1 : 0} 0 ${f2(x + half)} ${f2(y + drop)}Z`; };
const lid = (x, y, r, drop, ink, w) => { const half = Math.sqrt(r * r - drop * drop) + .9; return line(`M${f2(x - half)} ${f2(y + drop)}h${f2(half * 2)}`, ink, w); };
// Sleep's: white, with an ink line and a pupil that the lid cuts
function sleepLidEye(x, y, r, drop, p) {
  const pupil = 1.35, py = Math.max(y + drop, y + .3);
  return `<path d="${under(x, y, r, drop)}" style="fill:var(--white);stroke:var(--${p.ink})" stroke-width="1.2" stroke-linejoin="round"/>`
    + (drop < -.5 ? `<circle cx="${x}" cy="${f2(y + .5)}" r="1.25" style="fill:var(--${p.ink})"/>` : `<path d="M${f2(x - pupil)} ${f2(py)}a${pupil} ${pupil} 0 0 0 ${pupil * 2} 0z" style="fill:var(--${p.ink})"/>`)
    + lid(x, y, r, drop, p.ink, 1.7);
}
// Tor's: all ink, as his open eyes are, with their glint where there is room
const torLidEye = (x, y, r, drop, ink, w = 2) => `<path d="${under(x, y, r, drop)}" style="fill:var(--${ink})"/>`
  + (drop < .5 ? `<circle cx="${f2(x + .9)}" cy="${f2(y + Math.max(drop, 0) + 1.15)}" r=".8" style="fill:var(--white)"/>` : '') + lid(x, y, r, drop, ink, w);
// [radius, how far the lid hangs] for the left and the right eye
const MID_EYES = { A: [[3.1, 0], [3.1, 0]] };

/* ---------- Sleep on a medium night ---------- */
const cellEyesWas = cellEyes;
cellEyes = function (kind, p) {
  if (kind === 'half' && FACES.sleepMid !== 'now') return CELL_EYES.map((x, i) => sleepLidEye(x, CELL_EYE_Y, ...MID_EYES[FACES.sleepMid][i], p)).join('');
  return cellEyesWas(kind, p);
};
const sleepShapesWas = sleepShapes;
sleepShapes = function (v, card, width) {
  let html = sleepShapesWas(v, card, width);
  // a thin line where the colour starts, to hold the pale part on a light card
  if (v != null && sleepRange(v) === 'medium' && FACES.line) html = html.replace('<g class="cap"', `<path class="half" d="M1 ${MEDIUM_HALF}h54" clip-path="url(#${/clipPath id="(bit\d+)"/.exec(html)[1]})" style="stroke:var(--ink)" stroke-width="1" vector-effect="non-scaling-stroke"/><g class="cap"`);
  return html;
};

/* ---------- Tor ---------- */
const TOR_EYE_X = [21.5, 34.5], TOR_EYE_Y = 14.5;
const TOR_HALF_EYES = /<path d="M[\d.]+ 14\.500a2\.600 2\.600 0 0 0 5\.200 0z" style="fill:var\(--[\w-]+\)"\/>/g;
const TOR_SHUT_EYES = /<path d="M[\d.]+ 14\.100q2\.600 2\.800 5\.200 0"[^>]*\/>/g;
const eyesFor = (html, was, draw) => { let i = 0; return html.replace(was, () => draw(TOR_EYE_X[i], TOR_EYE_Y, i++)); };
const ring = (x, y, r, ink, w = 1.3) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" style="fill:var(--white);stroke:var(--${ink})" stroke-width="${w}"/>`;
const dot = (x, y, r, ink) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" style="fill:var(--${ink})"/>`;
/* A bad Tor. i: 0 the left eye, 1 the right */
const BAD_EYES = {
  // C, dazed: large round eyes, one larger than the other, that look two ways, with a line under each
  C: (x, y, i, ink) => { const r = i ? 3.3 : 3.9; return ring(x, y, r, ink) + dot(x + (i ? 1.2 : -1.4), y + (i ? 1.1 : -1.2), 1.5, ink) + bag(x, y + r + 1.7, ink, 2.8, 1.2); },
  // D, droopy: large white eyes under a thick lid, two heavy lines under each, and a small open mouth
  D: (x, y0, i, ink) => { const y = y0 - 1.5; return `<path d="${under(x, y, 3.8, .2)}" style="fill:var(--white);stroke:var(--${ink})" stroke-width="1.3" stroke-linejoin="round"/><path d="M${f2(x - 1.6)} ${f2(y + .2)}a1.6 1.6 0 0 0 3.2 0z" style="fill:var(--${ink})"/>`
    + lid(x, y, 3.8, .2, ink, 2.1) + bag(x, y + 5.3, ink, 3, 1.3) + bag(x, y + 7, ink, 2.1, 1.1); },
  // E, squeezed shut: each eye is a large arrowhead that points at his middle
  E: (x, y0, i, ink) => { const d = i ? -1 : 1, y = y0 - 1.2; return line(`M${f2(x - d * 3.2)} ${f2(y - 3.1)}L${f2(x + d * 2.8)} ${y}L${f2(x - d * 3.2)} ${f2(y + 3.1)}`, ink, 2); },
  // F, melted: round eyes that look down, with a line under each
  F: (x, y, i, ink) => ring(x, y, 3.2, ink) + dot(x, y + 1.2, 1.5, ink) + bag(x, y + 4.9, ink, 2.7, 1.2),
};
const BAD_MOUTH = {
  D: ink => `<ellipse class="mouth" cx="28" cy="20" rx="1.9" ry="2.1" style="fill:var(--${ink})"/>`,
  E: ink => line('M24.6 20.4q1.7 -2 3.4 0q1.7 2 3.4 0', ink, 1.6),
};
// F: his body sinks to 78% of its height and spreads, his face and number move down, and his arms lie on the ground
const MELT = { wide: 1.08, high: .78, eyes: 6.6, number: 47, size: 20, arm: [[6.5, 46], [2, 46], [0, 48.2], [-1.4, 50], [-2.6, 50.9]] };
function meltedArms(fill, edge, width) {
  const at = q => q[0].toFixed(2) + ' ' + q[1].toFixed(2), sides = [q => q, q => [56 - q[0], q[1]]], [a, b, c, d, fist] = MELT.arm;
  const st = `stroke-width="${width}" stroke-linecap="round" vector-effect="non-scaling-stroke"`;
  return `<path class="arms" d="${sides.map(m => `M${at(m(a))}C${at(m(b))} ${at(m(c))} ${at(m(d))}`).join('')}" style="fill:none;stroke:var(--${edge})" ${st}/>`
    + sides.map(m => `<circle cx="${m(fist)[0].toFixed(2)}" cy="${fist[1].toFixed(2)}" r="${TOR_FIST}" style="fill:var(--${fill});stroke:var(--${edge})" ${st}/>`).join('');
}
const torShapesWas = torShapes;
torShapes = function (n, fill, eyes, o = {}) {
  const ink = o.ink || 'ink', mid = fill === 'orange' && eyes === 'half', bad = fill === 'red' && eyes === 'shut', face = FACES.torBad;
  if (bad && face === 'F') {
    const html = eyesFor(torShapesWas(n, fill, eyes, { ...o, arms: null }), TOR_SHUT_EYES, (x, y, i) => BAD_EYES.F(x, y + MELT.eyes, i, ink))
      .replace('<path class="blob"', `<path class="blob" transform="translate(28 54) scale(${MELT.wide} ${MELT.high}) translate(-28 -54)"`)
      .replace(/<text x="28" y="40" text-anchor="middle" font-size="22"/, `<text x="28" y="${MELT.number}" text-anchor="middle" font-size="${MELT.size}"`);
    return (o.arms ? meltedArms(fill, o.edge || 'ink', o.line || 2) : '') + html;
  }
  let html = torShapesWas(n, fill, eyes, o);
  if (mid && FACES.torMid !== 'now') html = eyesFor(html, TOR_HALF_EYES, (x, y, i) => torLidEye(x, y, ...MID_EYES[FACES.torMid][i], ink));
  if (bad && BAD_EYES[face]) html = eyesFor(html, TOR_SHUT_EYES, (x, y, i) => BAD_EYES[face](x, y, i, ink)) + (BAD_MOUTH[face] ? BAD_MOUTH[face](ink) : '');
  return html;
};

/* ---------- the dot of a month, 8 wide ---------- */
// half: white above and lime below. middle: a white dot with a lime middle. small: a lime dot of 5
const DOT_DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
<linearGradient id="dothalf" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#fff"/><stop offset=".5" stop-color="#C6F432"/></linearGradient>
<radialGradient id="dotmiddle"><stop offset=".5" stop-color="#C6F432"/><stop offset=".5" stop-color="#fff"/></radialGradient></defs></svg>`;
const FACES_CSS = `
.inchoice.dot-half .wkchart .dot.orange{fill:url(#dothalf)}
.inchoice.dot-middle .wkchart .dot.orange{fill:url(#dotmiddle)}
.inchoice.dot-small .wkchart .dot.orange{fill:var(--lime);r:2.5px}
.inchoice.dot-half .legend .orange{background:linear-gradient(#fff 50%,var(--lime) 50%)}
.inchoice.dot-middle .legend .orange{background:radial-gradient(var(--lime) 35%,#fff 36%)}
.inchoice.dot-small .legend .orange{background:var(--lime);width:8px;height:8px}
#stage .phone{width:390px}
#stage .phone h1{font-size:30px}
#stage .phone h1+p{font-size:17px}
#stage .phone h2{font:800 24px/1.2 var(--display);margin:34px 0 4px;padding-top:18px;border-top:2px solid #14102B}
#stage .phone h3{font:700 19px/1.3 var(--sans);margin:18px 0 2px;text-align:left}
#stage .phone h3 .tag{margin-left:6px;vertical-align:2px}
#stage .phone .mnote{margin:2px 0 10px;font-size:16px}
#stage .phone .lvl{font:700 19px/1.3 var(--sans);margin:18px 0 6px;text-align:left}
#stage .phone .real{zoom:1;width:390px}
#stage .phone .close{display:flex;margin:8px 0 2px}
#stage .phone .close .strip{flex:1;justify-content:space-around;padding:12px 6px}
#stage .phone .watches .inchoice{display:flex;gap:10px;zoom:.8}
#stage .dots{display:flex;align-items:center;gap:10px}
`;
// good, medium and bad as a dot of a month, 8 wide on the chart's white card, then 5 times as large
function dotRow(kind) {
  const fill = { half: 'url(#dothalf)', middle: 'url(#dotmiddle)', now: 'url(#halfdot)', small: '#C6F432', same: '#C6F432' }[kind];
  const dot = (colour, size, r = 4) => `<svg width="${size * 1.5}" height="${size * 1.5}" viewBox="-6 -6 12 12" style="overflow:visible"><circle r="${r}" style="fill:${colour};stroke:#14102B" stroke-width="${16 / size}"/></svg>`;
  const three = size => dot('#C6F432', size) + dot(fill, size, kind === 'small' ? 2.5 : 4) + dot('#FF3B52', size);
  return `<div class="dots">${three(8)}${SPLIT}${three(40)}</div>`;
}

/* ---------- the large widget's top part, and the cells side by side ---------- */
// Sleep, Tor with his arms and Load as on the large widget at 364 wide: 78, 76 and 78, with the two bars
function wLarge(sleep, tor, card = 'night') {
  const side = (name, art, bar, words) => `<div class="wcol" style="width:96px"><b>${name}</b>${art}${bar}<span class="ww">${words}</span></div>`;
  return `<div class="wg" style="width:364px;height:168px"><div class="wrow3" style="padding:0 18px;align-items:flex-start;top:16px">${side('Sleep', mSleep(sleep, 78, { card }), wSleepBar(78, sleep), { good: '<b>7:42</b> of 8:00', medium: '<b>6:10</b> of 8:00', bad: '<b>4:50</b> of 8:00' }[sleep])}
    ${side('ATP', mTor(tor, 76, { card }), '', '')}${side('Load', mLoad(W_LOAD, W_AIM, 78, { card }), wLoadBar(78), `aim ${W_AIM[0]}–${W_AIM[1]}`)}</div></div>`;
}
// one cell at the three levels, with the words under them
const three = (which, size, o = {}) => LEVELS.map(l => named(which === 'sleep' ? mSleep(l, size, o) : `<span style="padding:0 ${Math.round(size * .17)}px">${mTor(l, size, o)}</span>`, l)).join('');
