// The proposal of docs/design/jan01-live-atp-iphone/README.md, made on the open page. draw.mjs loads this file into the
// app after it started, so nothing of the app is changed. It is a drawing aid, not the build: the build tasks are in the
// README. It reads `liveNow` from the day's answer, as the iPhone app will hand it over (docs/watch-sync.md, "Live ATP on
// the iPhone"): {day, value, shown, at, read, from, activity, vitals, sleep}.
//
// LIVE_VERSION: 'A' puts the morning number under Tor, 'B' in a line of its own under the three cells.
var LIVE_VERSION = 'A';
var LIVE_OLD = 36e5; // an hour, as LIVE_FRESH: past it the number has its time and no sure colour

// The four ranges of the live number (docs/body.md): colour, arms, eyes, and the two sparks of the top one.
const LIVE_LOOKS = { Charged: ['lime', 'go', 'open', true], Steady: ['lime', 'go', 'open'], Low: ['orange', 'ease', 'half'], Empty: ['red', 'rest', 'shut'] };
const liveWordOf = shown => { const n = Math.round(shown / 10); return n >= 8 ? 'Charged' : n >= 5 ? 'Steady' : n >= 2 ? 'Low' : 'Empty'; };
// 'fresh', 'old', 'none' (a morning ATP and no live number), 'noscore' or 'past'
function liveNowState(b) {
  const r = b.liveNow;
  if (b.k !== bodyToday()) return 'past';
  if (b.ready == null) return 'noscore';
  if (!r || r.day !== b.k || !isNum(r.shown) || !isNum(r.at)) return 'none';
  return Date.now() - r.at < LIVE_OLD ? 'fresh' : 'old';
}
const liveShows = b => ['fresh', 'old'].includes(liveNowState(b));
const TOR_SPARKS = [[41.5, 12, 3.6, 1], [14, 11.5, 2.4, .8]]; // `sparks` in Face/Tor.swift
const torSpark = ([x, y, reach, waist]) => `<polygon class="spark" points="${Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? waist : reach, a = Math.PI / 4 * i; return at2(x + r * Math.sin(a)) + ',' + at2(y - r * Math.cos(a)); }).join(' ')}" style="fill:var(--ink)"/>`;
// Tor's colour now is another than the morning band had: then the aim says whose it is, as on the watch
const liveApart = b => liveNowState(b) === 'fresh' && LIVE_LOOKS[liveWordOf(b.liveNow.shown)][0] !== torColour(b.band);

/* Tor: the live number in its own range, or dim with its number once it is old */
const scoreTorMorning = scoreTor;
scoreTor = function (b, label, line, card = cellPick.card) {
  const state = liveNowState(b);
  if (state !== 'fresh' && state !== 'old') return scoreTorMorning(b, label, line, card);
  const n = r0(b.liveNow.shown), on = CELL_CARDS[card] || CELL_CARDS.night, said = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  if (state === 'old') return `<svg class="tor atp old" data-eyes="shut" viewBox="0 0 56 56" ${said}>${
    torShapes(n, on.dark ? 'cell-dim' : 'white', 'shut', { line, edge: on.dark ? 'cell-dim-line' : 'ink', ink: on.dark ? 'cell-dim-ink' : 'muted' })}</svg>`;
  const [fill, pose, eyes, sparks] = LIVE_LOOKS[liveWordOf(n)];
  const inside = b.load != null && b.loadTo != null && +one(b.load) >= b.loadFrom && +one(b.load) <= b.loadTo;
  const look = inside && fill === 'lime' ? 'happy' : eyes; // happy once Load is inside the aim, in the two lime ranges only: lower down the eyes say the range
  return `<svg class="tor atp" data-eyes="${look}" data-arms="${pose}" viewBox="0 0 56 56" ${said}>${
    torShapes(n, fill, look, { arms: pose, line, edge: on.line })}${sparks ? TOR_SPARKS.map(torSpark).join('') : ''}</svg>`;
};

/* the morning number, with a dot in the colour its band has */
const morningDot = b => `<i class="mdot" style="background:var(--${torColour(b.band)})"></i>`;
const liveTime = b => clockOf(new Date(b.liveNow.at));

/* the aim under Load says "morning aim" once Tor has another colour than the morning band had */
const loadBarMorning = loadBar;
loadBar = function (b) {
  const html = loadBarMorning(b);
  return LIVE_VERSION === 'A' && liveApart(b) ? html.replace(/aim ([\d.–]+)<\/span>$/, '<span class="maim">morning aim</span> $1</span>') : html;
};

/* Today's card. A: the morning number under Tor. B: in a line under the three */
cellDials = function (b) {
  const col = (art, name, under, opens) => `<b>${name}${opens ? GO : ''}</b><div class="cdraw">${art}</div>${under}`, trend = b.ready != null && TREND[b.trend];
  const open = b.ok && b.readings, state = liveNowState(b), shows = liveShows(b);
  const under = !shows ? '' : LIVE_VERSION === 'A'
    ? `<span aria-hidden="true"><span class="dtime">${state === 'old' ? 'from ' + liveTime(b) : ''}</span><span class="mline">${morningDot(b)}Morning ${r0(b.ready)}</span></span>` : '';
  const ready = col(scoreTor(b, '', 2, cellPick.card), SCORE, under, open);
  const door = (id, name, art, under, said) => `<button class="ccol" data-a="cardOpen" data-id="${id}" aria-label="${said.filter(Boolean).join(', ')}. Open ${name}">${col(art, name, under, true)}</button>`;
  const word = shows ? liveWordOf(b.liveNow.shown) : '';
  const label = !shows ? `${SCORE} ${b.ready == null ? 'no number' : r0(b.ready) + ' percent, ' + esc(b.band)}`
    : state === 'old' ? `${SCORE} was ${r0(b.liveNow.shown)} at ${liveTime(b)}, this morning ${r0(b.ready)}, ${esc(b.band)}`
    : `${SCORE} ${r0(b.liveNow.shown)} now, ${word}, this morning ${r0(b.ready)}, ${esc(b.band)}${trend ? `, heart rate variability ${trend} over 7 nights` : ''}`;
  const sleep = b.sleep == null ? null : r0(b.sleep), load = b.load == null ? null : +one(b.load);
  const aim = b.loadTo == null ? null : [b.loadFrom || 0, b.loadTo];
  const sleepSaid = sleep == null ? NONE : String(sleep), loadSaid = load == null ? NONE : one(load);
  const line = shows && LIVE_VERSION === 'B' ? `<p class="mornrow">${morningDot(b)}<span>${state === 'old' ? `From ${liveTime(b)}. ` : ''}This morning ${r0(b.ready)}${
    liveApart(b) ? ', which sets the aim' : ''}</span></p>` : '';
  return `<div class="cdials">${door('sleep', 'Sleep', bit('sleep', sleepShapes(sleep), sleepSaid), sleepBar(b, sleep == null ? null : SLEEP_LOOK[sleepRange(sleep)][0]), [sleepSaid, 'Sleep'])}
    ${open ? `<button class="ccol" data-a="readyOpen" aria-label="${label}. Open ${SCORE}">${ready}</button>` : `<div class="ccol">${ready}</div>`}
    ${door('load', 'Load', bit('load', loadShapes(load, aim), loadSaid), loadBar(b), [loadSaid, 'Load', aimSaid(b)])}</div>${line}`;
};

/* ATP opened: Tor and the words beside him are the live number. The morning one heads the card of what made it */
const liveWhyNow = b => {
  const r = b.liveNow, morning = r0(b.ready), value = r0(r.shown), up = value > morning;
  if (value === morning) return `It is the same as this morning’s ${morning}.`;
  const names = LIVE_PARTS.filter(([id]) => r[id] === (up ? 'Raising' : 'Lowering')).map(p => p[1]);
  const all = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  return names.length ? `It is ${up ? 'above' : 'below'} this morning’s ${morning}, and ${all} ${names.length > 1 ? 'are' : 'is'} ${up ? 'raising' : 'lowering'} it.`
    : `It is worked out by itself from these three parts, not from this morning’s ${morning}.`;
};
const vReadyMorning = vReady;
vReady = function (k, b, now) {
  const state = liveNowState(b);
  if (state === 'past' || state === 'noscore') return vReadyMorning(k, b, now).replace('<div class="micro">From your watch</div><h2>No live number today.</h2>', '<div class="micro">Right now</div><h2>No live number today.</h2>')
    .replace('The watch starts from this morning’s', 'It starts from this morning’s');
  if (state === 'none') { // Tor keeps the morning number, and one line says there is no live one
    const html = vReadyMorning(k, { ...b, live: null }, now);
    return html.replace(/<div class="card bcard livecard">.*?<\/p><\/div>/s, '<div class="card bcard livecard"><div class="micro">Right now</div><h2>No live number yet.</h2><p class="rline">mTOR works it out from today’s readings in Apple Health.</p></div>');
  }
  chartW = pageChartWidth();
  liveShown = '';
  const r = b.liveNow, n = r0(r.shown), word = liveWordOf(n), d = b.readyDiff;
  const head = `<div class="readytop"><button class="btn round" data-a="readyClose" data-back aria-label="Back to Today">${chevron(-1)}</button><div><div class="micro">${niceDate(k)}</div><h1>${SCORE}</h1></div></div>`;
  const hero = `<div class="cell readyhero" ${cardAttr()}>${scoreTor(b, `${SCORE} ${n}`, HERO_LINE)}<div>${state === 'fresh'
    ? `<div class="micro">Right now</div><span class="sr">${word}</span><p>As of ${liveTime(b)}.</p><p>mTOR’s own estimate.</p>`
    : `<div class="micro">Earlier today</div><b>It was ${n} at ${liveTime(b)}.</b><p>mTOR has no newer readings from Apple Health yet.</p>`}</div></div>`;
  const marks = LIVE_PARTS.map(([id, name, of]) => `<div class="lmark"><span><b>${name}.</b> ${of}</span>${markChip(r[id])}</div>`).join('');
  const parts = state === 'fresh' ? `<div class="card bcard livecard"><div class="micro">What moves it</div>${marks}<p class="note">${liveWhyNow(b)}</p></div>` : '';
  const said = d == null ? `No usual ${SCORE} yet.` : d ? `${Math.abs(d)} ${d > 0 ? 'above' : 'below'} your usual of ${b.readyUsual}.` : `The same as your usual of ${b.readyUsual}.`;
  const trend = TREND[b.trend], usual = b.parts.some(p => p.usual != null);
  const why = `<div class="card bcard whycard"><div class="micro">This morning</div><h2 class="mhead">${morningDot(b)}${r0(b.ready)}, ${esc(b.band)}</h2><p class="rline">${said}${
    b.loadTo != null ? ' It sets today’s aim and does not move.' : ' It does not move.'}</p>${trend ? `<p class="rline">Heart rate variability over 7 nights: ${trend}.</p>` : ''}<div class="micro mwhat">What made it</div><div class="legend" aria-hidden="true"><span>${tri(false)} last night</span>${
    usual ? `<span>${tri(true)} your usual</span><span><i></i>normal range</span>` : ''}</div>${b.parts.map(p => whyBar(p, now)).join('')}</div>`;
  const load = liveApart(b) ? loadCard(b, now).replace('Aim for ', 'The morning’s aim is ') : loadCard(b, now);
  const t = b.tonight, tonight = t ? `<div class="card bcard"><div class="micro">Tonight</div><h2>Asleep by ${clockMin(t.bed)}</h2><p class="note">For ${hmm(t.base + t.fromLoad)} of sleep.</p></div>` : '';
  const how = howRow(SCORE, `${SCORE} is how recovered your body is today, 0 to 100, named after the fuel cells run on.`, 'The chips beside each reading are points against a usual night.', '');
  return head + pageCols(hero + warningsHTML(b, now) + parts, why + weekCard(b), load + tonight + how);
};

document.head.insertAdjacentHTML('beforeend', `<style>
.mdot{display:inline-block;flex:none;width:10px;height:10px;margin-right:6px;border:1.5px solid currentColor;border-radius:50%;vertical-align:1px}
.dtime{display:block;height:23px;line-height:23px;font-size:var(--f-note)}
.grown .dtime{height:auto;min-height:23px}
.mline{display:block}
.maim{display:block;margin-bottom:-2px}
.grown .mline,.grown .maim{font-size:var(--f-note)}
.mornrow{position:relative;margin:12px 0 0;font-size:var(--f-text);line-height:1.35;text-align:center}
.mhead{display:flex;align-items:center;justify-content:flex-start}
.mhead .mdot{width:14px;height:14px;margin-right:8px;border-width:2px}
.mwhat{margin-top:14px;padding-top:12px;border-top:2px solid var(--violet-tint)}
</style>`);
