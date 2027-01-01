// The iPhone widgets of docs/design/jan01-live-atp-iphone/README.md, drawn with the page's own cells. draw.mjs loads
// this file into the open app after live.js, and asks it for each widget as HTML. The sizes are those of docs/widgets.md
// and docs/widget-cells.md on the smallest iPhone, where the fit is tightest. Made-up numbers only.
//
// A state is what Tor has to show: {live: 64} a number just worked out, {old: 64, time: '9:40 AM'} one past the cut-off,
// {morning: 72} no live number yet, or {} no morning ATP. `band` is the morning's word, and sets the aim.
const W_STATES = {
  steady: { live: 64, band: 'Go', aim: [11.5, 14.5], time: '2:05 PM' },
  charged: { live: 88, band: 'Go', aim: [11.5, 14.5], time: '2:05 PM' },
  low: { live: 38, band: 'Go', aim: [11.5, 14.5], time: '2:05 PM' },
  empty: { live: 12, band: 'Rest', aim: [0, 10.5], time: '2:05 PM' },
  old: { old: 64, band: 'Go', aim: [11.5, 14.5], time: '10:40 AM' }, // the widest time there is,
  morning: { morning: 72, band: 'Go', aim: [11.5, 14.5] },
  none: {},
};
const W_LOAD = 4.2, W_SLEEP = 84;
// Load inside the aim: Tor has happy eyes in the two lime ranges, as on Today. Lower down his eyes say the range.
W_STATES.inside = { ...W_STATES.steady, load: 12.6 };
W_STATES.lowInside = { ...W_STATES.low, load: 12.6 };
const wLoad = s => s.load ?? W_LOAD;
const wInside = s => !!s.aim && wLoad(s) >= s.aim[0] && wLoad(s) <= s.aim[1];
const wWord = s => s.live != null ? liveWordOf(s.live) : '';

/* Tor at `size`. one: in one colour, as the Lock Screen draws him */
function wTor(s, size, { arms = true, one = false } = {}) {
  const svg = (inner, cls = '') => `<svg class="wtor ${cls}" viewBox="0 0 56 56" width="${size}" height="${size}">${inner}</svg>`;
  const spark = one ? t => torSpark(t).replace('var(--ink)', 'var(--white)') : torSpark;
  if (one) {
    const o = { line: 0, edge: 'lock0', ink: 'white' };
    if (s.live != null) { const [fill, , look, sparks] = LIVE_LOOKS[wWord(s)], eyes = wInside(s) && fill === 'lime' ? 'happy' : look; return svg(torShapes(s.live, 'lock36', eyes, o) + (sparks ? TOR_SPARKS.map(spark).join('') : '')); }
    if (s.old != null) return svg(torShapes(s.old, 'lock22', 'shut', o));
    if (s.morning != null) return svg(torShapes(s.morning, 'lock36', TOR_EYES[s.band], o));
    return svg(torShapes(null, 'lock22', 'shut', { ...o, line: 1.5, edge: 'lock60' }));
  }
  const dim = { edge: 'cell-dim-line', ink: 'cell-dim-ink' };
  if (s.live != null) { const [fill, pose, look, sparks] = LIVE_LOOKS[wWord(s)], eyes = wInside(s) && fill === 'lime' ? 'happy' : look; return svg(torShapes(s.live, fill, eyes, { arms: arms ? pose : null, edge: 'light-line' }) + (sparks ? TOR_SPARKS.map(spark).join('') : '')); }
  if (s.old != null) return svg(torShapes(s.old, 'cell-dim', 'shut', dim), 'old');
  if (s.morning != null) { const [fill, pose] = TOR_LOOK[s.band]; return svg(torShapes(s.morning, fill, TOR_EYES[s.band], { arms: arms ? pose : null, edge: 'light-line' })); }
  return svg(torShapes(null, 'cell-dim', 'shut', dim));
}
const wCell = (shapes, size) => `<svg class="wtor" viewBox="0 0 56 56" width="${size}" height="${size}">${shapes}</svg>`;
// What stands under Tor: the time of a live number, or what to do
const wUnder = s => s.live != null ? s.time : s.old != null ? `from ${s.time}` : s.morning != null ? '' : 'Open mTOR';
const wSleepBar = w => `<span class="wbar" style="width:${w}px"><i style="left:0;width:96%;background:var(--sleep-blue)"></i></span>`;
const wLoadBar = (s, w) => s.aim ? `<span class="wbar" style="width:${w}px"><i style="left:${s.aim[0] / 21 * 100}%;width:${(s.aim[1] - s.aim[0]) / 21 * 100}%;background:var(--load-grape);border-radius:0"></i><b style="left:${wLoad(s) / 21 * 100}%"></b></span>` : '';
const wAim = s => s.aim ? `aim ${s.aim[0]}–${s.aim[1]}` : '';
const wFrame = (w, h, inner, cls = '') => `<div class="wg ${cls}" style="width:${w}px;height:${h}px">${inner}</div>`;

/* A. Body, medium: three cells in a row. The line under Tor is the one "Open mTOR" has today */
function wBody(s, w = 321, h = 148) {
  const cell = Math.round(h / 2), tor = Math.round(h * .68), has = s.band != null;
  const side = (name, art, bar, words) => `<div class="wcol" style="width:${cell + 14}px"><b>${name}</b>${art}${bar || '<span class="wbar off"></span>'}<span class="ww">${words || '&nbsp;'}</span></div>`;
  return wFrame(w, h, `<div class="wrow3">${side('Sleep', wCell(sleepShapes(W_SLEEP, 'night'), cell), wSleepBar(cell), '<b>7:42</b> of 8:00')}
    <div class="wmid" style="width:${tor}px">${wTor(s, tor)}<span class="ww under${s.old != null || !has ? ' strong' : ''}">${wUnder(s) || '&nbsp;'}</span></div>
    ${side('Load', wCell(loadShapes(wLoad(s), s.aim || null, { card: 'night', colour: 'grape' }), cell), wLoadBar(s, cell), wAim(s))}</div>`);
}
/* B. Body and food, medium: Tor between kcal left and protein left */
function wFood(s, w = 364, h = 170) {
  const stale = s.old != null || s.band == null, tor = stale ? 106 : 124;
  const side = (name, n, unit, fill) => `<div class="wread"><span class="wn">${name}</span><b class="wv">${n}<small>${unit}</small></b><span class="wbar" style="width:100%"><i style="left:0;width:${fill}"></i></span></div>`;
  return wFrame(w, h, `<div class="wrow3 food">${side('Kcal left', '960', '', '62%;background:var(--aqua)')}
    <div class="wmid" style="width:${tor + 8}px"><span class="wblob" style="width:${tor + 14}px;height:${tor + 14}px"></span>${wTor(s, tor)}${stale ? `<span class="ww under strong">${wUnder(s)}</span>` : ''}</div>
    ${side('Protein left', '40', ' g', '78%;background:var(--lime)')}</div>`);
}
/* ATP, small: Tor over Load. Old and none say what to do in the place of Load */
function wSmall(s, w = 148) {
  const stale = s.old != null || s.band == null;
  const foot = stale ? `<b class="wopen">Open mTOR</b><span class="ww">${s.old != null ? `from ${s.time}` : 'No score yet'}</span>`
    : `<div class="wload"><span>Load</span><b>${one(wLoad(s))}</b></div>${wLoadBar(s, w - 44)}`;
  return wFrame(w, w, `<div class="wsmall">${wTor(s, stale ? 70 : 84)}${foot}</div>`);
}
/* Large: the cell on top, four health cells on paper under it. dark: the paper in dark */
function wLarge(s, dark, w = 364, h = 382) {
  const col = (name, art, bar, words) => `<div class="wcol" style="width:100px"><b>${name}</b>${art}${bar || '<span class="wbar off"></span>'}<span class="ww">${words || '&nbsp;'}</span></div>`;
  const reads = [['HRV', '62', 'ms', 'lime', '▲ 4'], ['Resting', '51', 'bpm', 'lime', '▼ 1'], ['Breathing', '14.1', '', '', 'Same'], ['Burn', '2,710', 'kcal', '', '▲ 70']];
  return wFrame(w, h, `<div class="wtop"><div class="wrow3">${col('Sleep', wCell(sleepShapes(W_SLEEP, 'night'), 78), wSleepBar(84), '7:42 of 8:00')}
    ${col('ATP', wTor(s, 76), '', `<span class="${s.old != null || s.band == null ? 'strong' : ''}">${wUnder(s)}</span>`)}
    ${col('Load', wCell(loadShapes(wLoad(s), s.aim || null, { card: 'night', colour: 'grape' }), 78), wLoadBar(s, 84), wAim(s))}</div></div>
    <div class="wpaper">${reads.map(([name, n, unit, chip, said]) => `<div class="wh"><span>${name}</span><div><b>${n}<small> ${unit}</small></b><i class="wchip ${chip}">${said}</i></div></div>`).join('')}</div>`, 'large' + (dark ? ' dark' : ''));
}
/* Lock Screen: the line over the clock, the box and the circle. iOS draws them in one colour */
const wLockWords = s => s.live != null ? `ATP ${s.live}, ${wWord(s)}` : s.old != null ? `ATP ${s.old} at ${s.time}` : s.morning != null ? `ATP ${s.morning}, ${s.band}` : '';
const wLine = s => `<div class="lline">${s.band == null ? 'Open mTOR' : `${wLockWords(s)} · Load ${one(wLoad(s))}`}</div>`;
function wBox(s, w = 153, h = 68) {
  const lines = s.band == null ? ['<b>Open mTOR</b>'] : [`<b>${s.live != null ? `ATP, ${wWord(s)}` : s.old != null ? `At ${s.time}` : `ATP, ${s.band}`}</b>`, `Load ${one(wLoad(s))}`, wAim(s)];
  return `<div class="lbox" style="width:${w}px;height:${h}px">${wTor(s, 46, { one: true })}<div>${lines.map(t => `<span>${t}</span>`).join('')}</div></div>`;
}
const wCircle = s => `<div class="lcircle">${wTor(s, 60, { one: true })}</div>`;

const W_CSS = `
.wg{position:relative;flex:none;box-sizing:border-box;border:2px solid var(--card-night-edge);border-radius:22px;background:var(--card-night-blue);color:var(--white);font:500 14px/17px var(--sans);overflow:hidden}
.wg::before{content:'';position:absolute;inset:6px;border:2px dotted var(--card-night-edge);border-radius:16px;pointer-events:none}
.wtor{display:block;flex:none;overflow:visible}
.wrow3{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 12px}
.wcol{display:flex;flex-direction:column;align-items:center;white-space:nowrap}
.wcol>b{font:700 16px/19px var(--sans);margin-bottom:1px}
.wbar{position:relative;display:block;box-sizing:border-box;height:10px;margin:5px 0 2px;border:2px solid var(--light-line);border-radius:99px;background:transparent}
.wbar.off{border-color:transparent}
.wbar i{position:absolute;top:0;bottom:0;border-radius:99px}
.wbar b{position:absolute;top:-5px;bottom:-5px;width:4px;margin-left:-2px;background:var(--white);outline:2px solid var(--ink);border-radius:2px}
.ww{display:block;font:500 14px/17px var(--sans);white-space:nowrap}
.ww b{font-weight:700}
.strong{font-weight:700}
.wmid{position:relative;display:flex;flex-direction:column;align-items:center;align-self:stretch;justify-content:center}
.wmid .under{position:absolute;left:-30px;right:-30px;bottom:10px;text-align:center}
.food .wmid .under{bottom:8px}
.food .wmid .wtor{margin-top:-14px}
.wrow3.food{padding:0 12px}
.wblob{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);border-radius:46% 54% 52% 48%;background:rgba(255,255,255,.07)}
.food .wmid .wblob{margin-top:-7px}
.wread{display:flex;flex-direction:column;width:84px;white-space:nowrap}
.wn{font:700 16px/19px var(--sans)}
.wv{font:800 26px/30px var(--display);letter-spacing:-.02em}
.wv small,.wh small{font:500 14px/17px var(--sans);letter-spacing:0}
.wsmall{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:12px 20px 0}
.wload{display:flex;justify-content:space-between;align-items:baseline;width:100%;margin-top:4px;font:700 16px/22px var(--sans)}
.wload b{font:800 24px/24px var(--display);letter-spacing:-.02em}
.wsmall .wbar{margin-top:3px}
.wopen{font:800 20px/24px var(--display);letter-spacing:-.02em;margin-top:6px;white-space:nowrap}
.wg.large{background:var(--page);border-color:var(--ink);color:var(--ink)}
.wg.large::before{display:none}
.wtop{position:absolute;left:0;right:0;top:0;height:188px;background:var(--card-night-blue);color:var(--white);border-bottom:2px solid var(--ink)}
.wtop .wrow3{padding:0 22px;align-items:flex-start;top:14px}
.wtop .wcol>b{margin-bottom:4px}
.wpaper{position:absolute;left:0;right:0;top:190px;bottom:0;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px 12px 14px}
.wh{display:flex;flex-direction:column;justify-content:space-between;padding:10px 12px;border:2px solid var(--ink);border-radius:14px;background:var(--white);font:700 14px/17px var(--sans)}
.wh div{display:flex;justify-content:space-between;align-items:center}
.wh b{font:800 22px/24px var(--display);letter-spacing:-.02em}
.wchip{font:700 14px/16px var(--sans);font-style:normal;padding:1px 8px;border:2px solid var(--ink);border-radius:99px;background:var(--white);color:var(--ink)}
.wchip.lime{background:var(--lime)}
.wg.large.dark{background:#14102B;border-color:#4B4180;color:var(--white)}
.wg.large.dark .wtop{border-bottom-color:#4B4180}
.wg.large.dark .wh{background:#221A47;border-color:#4B4180}
.wg.large.dark .wchip:not(.lime){background:#14102B;border-color:#4B4180;color:var(--white)}
.lock{--lock36:rgba(255,255,255,.36);--lock22:rgba(255,255,255,.22);--lock60:rgba(255,255,255,.6);--lock0:transparent;color:#fff;font:500 14px/17px var(--sans)}
.lline{font:500 16px/20px var(--sans);white-space:nowrap}
.lbox{box-sizing:border-box;display:flex;align-items:center;gap:6px;padding:0 6px;border-radius:14px;background:rgba(255,255,255,.14)}
.lbox>div{display:flex;flex-direction:column;min-width:0;white-space:nowrap}
.lbox b{font-weight:700}
.lcircle{display:flex;align-items:center;justify-content:center;width:76px;height:76px;border-radius:50%;background:rgba(255,255,255,.14)}
`;
