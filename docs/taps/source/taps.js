// The drawings of docs/taps/README.md, made in the open page. Loaded by draw.cjs. Made-up numbers only.
//
// Nothing here is the app: it is a drawing of a proposal. The watch is SwiftUI, which only a Mac can run, so its
// screens are laid out here from apple/Watch/Body/BodyPage.swift and docs/watch-look.md, with the page's own Tor,
// mitochondrion and heart. The muscle page is built from the page's own cards (the ones of the pages behind Today).
window.Taps = (() => {
  // ---------- the watch ----------
  // docs/watch-look.md: 211 by 257, side edge 13, the two looks and their colours.
  const LOOK = {
    light: { ground: '#FBF7FF', card: '#FFFFFF', text: '#14102B', muted: '#4A4563', line: '#14102B', edge: 2, track: '#E4DAFF', rule: '#E4DAFF', none: '#E4DAFF' },
    black: { ground: '#000000', card: '#221A47', text: '#FFFFFF', muted: '#C3BCE0', line: '#4B4180', edge: 1, track: '#221A47', rule: '#4B4180', none: '#4B4180' },
  };
  const CSS = `
  #stage{position:absolute;left:0;top:0;z-index:99;padding:16px;background:#F1EAFF;font-family:var(--sans);line-height:1.2}
  #stage svg.tor,#stage svg.bit{display:block;width:100%;height:auto;overflow:visible}
  .tw{position:relative;width:211px;height:257px;border-radius:46px;overflow:hidden;font-size:14px;box-sizing:content-box;border:5px solid #14102B}
  .tw.all{height:auto;border-radius:46px 46px 14px 14px}
  .tw .d{font-family:var(--display);font-weight:800;letter-spacing:-.02em}
  .tw .tw-wtop{display:flex;justify-content:space-between;align-items:center;height:17px;padding:12px 18px 0;font-weight:700}
  .tw .tw-wtop span:first-child{display:flex;align-items:center;gap:3px}
  .tw .tw-wtop svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round}
  .tw .tw-win{padding:0 13px}
  .tw .tw-wh{display:flex;align-items:center;gap:9px;margin-top:8px;min-height:58px}
  .tw .tw-wh .tw-wart{flex:none;width:58px}
  .tw .tw-ws{font-size:16px;font-weight:700;line-height:1.15}
  .tw .tw-wbig{font-size:34px;line-height:1;white-space:nowrap;flex:none}
  .tw .tw-wbar{position:relative;height:10px;margin:9px 0 4px;border-radius:999px}
  .tw .tw-wbar i{position:absolute;top:0;bottom:0;border-radius:999px}
  .tw .tw-wbar b{position:absolute;top:-4px;width:6px;height:18px;margin-left:-3px;border-radius:4px}
  .tw .tw-wlab{margin-top:9px;font-weight:700}
  .tw .tw-wweek{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:5px;position:relative}
  .tw .tw-wweek>span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:60px;position:relative}
  .tw .tw-wweek em{font-style:normal;height:17px;line-height:17px}
  .tw .tw-wweek u{display:block;width:100%;border-radius:5px 5px 2px 2px;box-sizing:border-box}
  .tw .tw-wweek .tw-wband{position:absolute;left:0;right:0;border-radius:3px}
  .tw .tw-wdo{margin-top:10px;padding-top:9px;font-size:16px;font-weight:700;line-height:1.2}
  .tw .tw-wtile{flex:1;border-radius:12px;padding:6px 9px;position:relative}
  .tw .tw-wtile svg,.tw .tw-wnm svg{width:10px;height:10px;fill:none;stroke:currentColor;stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round}
  .tw .tw-hit{position:absolute;border:2px dashed #E5007A;border-radius:10px;pointer-events:none}`;
  const BACK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', GO = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
  const box = (w, html) => `<span style="display:block;width:${w}px">${html}</span>`;
  const day = more => ({ ok: true, readings: true, sleep: 84, ready: 60, band: 'Go', load: 12.6, loadFrom: 11.5, loadTo: 14.5, ...more });
  const art = { sleep: b => bit('sleep', beanShapes(b.sleep)), atp: b => scoreTor({ ...b, load: null }), load: b => bit('heart', heartShapes(b.load, b.loadTo == null ? null : [b.loadFrom, b.loadTo])) };
  const TONE = { Go: 'var(--lime)', 'Ease off': 'var(--sun)', Rest: 'var(--coral)' };
  const DAYS = ['S', 'S', 'M', 'T', 'W', 'T', 'F']; // the seven days that end on the made-up Friday

  // The range bar: a band for what is normal (or the aim), a mark for now, and an open mark for the usual.
  function bar(L, { from, to, now, usual, top = 100, low = 0, band = 'var(--pink)' }) {
    const at = v => (100 * (Math.min(Math.max(v, low), top) - low) / (top - low)).toFixed(1) + '%';
    return `<div class="tw-wbar" style="background:${L.track};box-shadow:inset 0 0 0 ${L.edge}px ${L.line}">`
      + (from == null ? '' : `<i style="left:${at(from)};width:calc(${at(to)} - ${at(from)});background:${band};box-shadow:inset 0 0 0 ${L.edge}px ${L.line}"></i>`)
      + (usual == null ? '' : `<b style="left:${at(usual)};background:${L.ground};border:2px solid ${L.text};box-sizing:border-box"></b>`)
      + (now == null ? '' : `<b style="left:${at(now)};background:${L.text}"></b>`) + '</div>';
  }
  // Seven bars, oldest first, today last and outlined. null is a day with no reading: a short dashed stub.
  function week(L, values, { top, tone = () => 'var(--pink)', band } = {}) {
    const h = v => Math.max(6, Math.round(41 * v / top));
    const bars = values.map((v, i) => `<span>${v == null
      ? `<u style="height:6px;border:1.5px dashed ${L.muted};background:none"></u>`
      : `<u style="height:${h(v)}px;background:${tone(v, i)};${i === 6 ? `border:2px solid ${L.text}` : L === LOOK.light ? `border:1.5px solid ${L.line}` : ''}"></u>`}<em style="color:${i === 6 ? L.text : L.muted};font-weight:${i === 6 ? 700 : 500}">${DAYS[i]}</em></span>`).join('');
    const zone = band ? `<i class="tw-wband" style="bottom:${17 + h(band[0])}px;height:${h(band[1]) - h(band[0])}px;border:1.5px dashed ${L.muted}"></i>` : '';
    return `<div class="tw-wweek">${zone}${bars}</div>`;
  }
  const frame = (look, name, inner, { all, back = true } = {}) => {
    const L = LOOK[look];
    return `<div class="tw${all ? ' all' : ''}" style="background:${L.ground};color:${L.text}"><div class="tw-wtop"><span>${back ? BACK : ''}${name}</span><span>9:41</span></div><div class="tw-win">${inner(L)}</div>${all ? '<div style="height:22px"></div>' : ''}</div>`;
  };
  // One short page: the drawing and what it says, normal or not, the week, one line on what to do.
  const page = p => L => `<div class="tw-wh">${p.art ? `<div class="tw-wart">${p.art}</div>` : `<div class="d tw-wbig">${p.big}<span style="font-family:var(--sans);font-size:14px;font-weight:500;letter-spacing:0"> ${p.unit}</span></div>`}`
    + `<div><div class="tw-ws">${p.say}</div>${p.under ? `<div style="color:${L.muted};margin-top:2px">${p.under}</div>` : ''}</div></div>`
    + (p.bar ? bar(L, p.bar) + `<div style="color:${L.muted}">${p.barSays}</div>` : p.barSays ? `<div style="color:${L.muted};margin-top:6px;font-size:16px;line-height:1.2">${p.barSays}</div>` : '')
    + (p.week ? `<div class="tw-wlab" style="color:${L.muted}">${p.weekName}</div>` + week(L, p.week, p.weekHow) : '')
    + (p.does ? `<div class="tw-wdo" style="border-top:${L.edge}px solid ${L.rule}">${p.does}</div>` : '');

  // Built when asked for: the page's own drawings are not loaded yet when this file is.
  const go = () => day();
  const pages = () => ({
    sleep: ['Sleep', { art: art.sleep(go()), say: 'Normal for you', under: '7:42 of 8:00', bar: { from: 76, to: 88, now: 84, usual: 82, low: 40 }, barSays: 'Normal 76 to 88',
      weekName: 'Last 7 nights', week: [78, 82, 61, 74, 88, 80, 84], weekHow: { top: 100, band: [76, 88] }, does: 'Asleep by 10:50 PM.' }],
    atp: ['ATP', { art: art.atp(go()), say: 'Above your normal', under: 'This morning 72', bar: { from: 55, to: 71, now: 72, usual: 63, low: 20 }, barSays: 'Normal 55 to 71',
      weekName: 'Last 7 mornings', week: [58, 66, 44, 31, 64, 77, 72], weekHow: { top: 100, tone: v => v >= 55 ? TONE.Go : v >= 40 ? TONE['Ease off'] : TONE.Rest }, does: 'Aim for Load 11.5 to 14.5.' }],
    load: ['Load', { art: art.load(go()), say: 'On aim', under: 'Aim 11.5 to 14.5', bar: { from: 11.5, to: 14.5, now: 12.6, usual: 11.6, top: 21, band: 'var(--lime)' }, barSays: 'Usual full day 11.6',
      weekName: 'Last 7 days', week: [9.4, 15.8, 6.8, 11.2, 13.1, 16.4, 12.6], weekHow: { top: 21, tone: (v, i) => [1, 5].includes(i) ? 'var(--coral)' : 'var(--pink)' }, does: '1.9 more still fits.' }],
    loadUnder: ['Load', { art: art.load(day({ load: 4.2 })), say: 'Under your aim', under: 'Aim 11.5 to 14.5', bar: { from: 11.5, to: 14.5, now: 4.2, usual: 11.6, top: 21, band: 'var(--lime)' }, barSays: 'Usual full day 11.6',
      weekName: 'Last 7 days', week: [9.4, 15.8, 6.8, 11.2, 13.1, 16.4, 4.2], weekHow: { top: 21, tone: (v, i) => [1, 5].includes(i) ? 'var(--coral)' : 'var(--pink)' }, does: '7.3 more reaches your aim.' }],
    atpEase: ['ATP', { art: art.atp(day({ ready: 40, band: 'Ease off' })), say: 'Below your normal', under: 'This morning 48', bar: { from: 55, to: 71, now: 48, usual: 63, low: 20 }, barSays: 'Normal 55 to 71',
      weekName: 'Last 7 mornings', week: [66, 44, 31, 64, 77, 72, 48], weekHow: { top: 100, tone: v => v >= 55 ? TONE.Go : v >= 40 ? TONE['Ease off'] : TONE.Rest }, does: 'Aim for Load 10.5 to 12.5.' }],
    hrv: ['HRV', { big: '62', unit: 'ms', say: 'Normal for you', bar: { from: 53, to: 64, now: 62, usual: 58, low: 40, top: 76 }, barSays: 'Normal 53 to 64',
      weekName: 'Last 7 nights', week: [57, 61, 49, 52, 60, 63, 62], weekHow: { top: 76, band: [53, 64] }, does: 'Nothing to change.' }],
    // ---- empty states ----
    sleepNone: ['Sleep', { art: art.sleep(day({ sleep: null })), say: 'No sleep read', under: 'last night', barSays: 'Normal 76 to 88',  bar: { from: 76, to: 88, usual: 82, low: 40 },
      weekName: 'Last 7 nights', week: [78, 82, 61, 74, 88, 80, null], weekHow: { top: 100, band: [76, 88] }, does: 'Wear your watch to bed.' }],
    sleepFew: ['Sleep', { art: art.sleep(go()), say: 'No usual yet', under: '7:42 of 8:00', barSays: '4 of 7 nights are in.',
      weekName: 'Last 7 nights', week: [null, null, null, 74, 88, 80, 84], weekHow: { top: 100 }, does: 'Asleep by 10:50 PM.' }],
    atpNone: ['ATP', { art: art.atp(day({ ready: null })), say: 'No ATP today', barSays: 'Needs last night’s readings.',
      weekName: 'Last 7 mornings', week: [58, 66, 44, 31, 64, 77, null], weekHow: { top: 100, tone: v => v >= 55 ? TONE.Go : v >= 40 ? TONE['Ease off'] : TONE.Rest }, does: 'Wear your watch to bed.' }],
    atpFew: ['ATP', { art: art.atp(day({ ready: null })), say: 'Learning your usual', barSays: '4 of 7 nights are in.', does: 'Wear your watch to bed.' }],
    loadNoAim: ['Load', { art: art.load(day({ load: 6.2, loadFrom: null, loadTo: null })), say: 'No aim yet', under: '4 of 7 days are in',
      weekName: 'Last 7 days', week: [null, null, null, 9.1, 12.4, 7.7, 6.2], weekHow: { top: 21 }, does: 'Wear your watch all day.' }],
    loadNone: ['Load', { art: art.load(day({ load: null, loadFrom: null, loadTo: null })), say: 'No Load today', barSays: 'Needs heart rate from your watch.',
      weekName: 'Last 7 days', week: [9.4, 15.8, 6.8, 11.2, 13.1, 16.4, null], weekHow: { top: 21 }, does: 'Wear your watch all day.' }],
  });
  // Body, as built since Dec 26 (`arrows: false`) and with the arrows that say what opens.
  function body(look, arrows, hits) {
    const L = LOOK[look], b = go();
    const one = (kind, name) => `<div style="text-align:center;color:${L.muted};position:relative"><div class="tw-wnm" style="display:flex;justify-content:center;align-items:center;gap:2px;height:17px">${name}${arrows ? GO : ''}</div>`
      + `<div style="width:60px;height:60px;display:flex;align-items:center;justify-content:center">${box(57, art[kind](b))}</div>${hits ? '<i class="tw-hit" style="inset:-3px -2px -3px"></i>' : ''}</div>`;
    const tile = (name, n) => `<div class="tw-wtile" style="background:${L.card};box-shadow:inset 0 0 0 ${L.edge}px ${L.line}"><div style="font-weight:700;color:${L.muted};display:flex;justify-content:space-between;align-items:center">${name}${arrows ? GO : ''}</div><div class="d" style="font-size:17px">${n}</div>${hits ? '<i class="tw-hit" style="inset:-3px"></i>' : ''}</div>`;
    return frame(look, 'Body', () => `<div style="display:flex;justify-content:space-between;padding-top:7px">${one('sleep', 'Sleep')}${one('atp', 'ATP')}${one('load', 'Load')}</div>
      <div style="margin-top:6px;font-size:16px">Aim <b>11.5 to 14.5</b></div><div style="margin-top:6px;font-size:16px"><b>This morning 72</b></div>
      <div style="display:flex;gap:6px;margin-top:8px">${tile('HRV', '62')}${tile('Rest HR', '51')}</div>`, { back: false });
  }
  // `how`: 'top' is the screen as it opens, 'all' the whole page as the crown scrolls it, 'back' marks where a tap goes back.
  function watch(what, look, how = 'top') {
    if (what === 'body' || what === 'bodyNow') return body(look, what === 'body', how === 'hits');
    const [name, p] = pages()[what];
    const html = frame(look, name, page(p), { all: how === 'all' });
    return how === 'back' ? html.replace('<div class="tw-wtop">', '<i class="tw-hit" style="left:4px;top:2px;width:60px;height:44px"></i><div class="tw-wtop">') : html;
  }
  function show(html) {
    document.querySelector('#stage')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="stage"><style>${CSS}</style><div id="art" style="width:max-content">${html}</div></div>`);
  }

  // ---------- the muscle page ----------
  const PCSS = `
  .tapsweeks{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;height:136px;margin:14px 0 4px;align-items:end}
  .tapsweeks>span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:var(--f-note);position:relative;z-index:1}
  .tapsweeks u{display:block;width:100%;max-width:64px;border:var(--line);border-radius:8px 8px 3px 3px;text-decoration:none;text-align:center;font-weight:700;font-size:var(--f-text);color:#14102B;padding-top:2px;box-sizing:border-box}
  .tapsweeks u.soon{border:var(--dash)}
  .tapsweeks b{font-size:var(--f-text)}
  .tapsweeks em{font-style:normal;color:var(--muted);height:22px;line-height:22px;white-space:nowrap;font-size:var(--f-text)}
  .tapsweeks .aim{position:absolute;left:0;right:0;border:var(--dash);border-radius:8px;z-index:0}
  .tapsnow{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
  .tapsnow .n{font-family:var(--display);font-weight:800;font-size:var(--f-big);line-height:1}
  .bcard h2+.tapsrow{border-top:0}.bcard h2+p{margin-top:6px!important}.tapsrow{width:100%;display:flex;align-items:center;gap:10px;min-height:var(--row);padding:8px 0;border-top:2px solid var(--violet-tint);text-align:left}
  .tapsrow .nm{flex:1;min-width:0;font-weight:700}.tapsrow small{display:block;font-weight:400;color:var(--muted);font-size:var(--f-text)}
  .tapsrow .chev,.mus .chev{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
  .tapsrow>b{font-family:var(--display);font-size:var(--f-title)}
  button.mus{display:block;width:100%;text-align:left}
  .mhead .end{display:flex;align-items:center;gap:6px;flex:none}
  .dayline.tapsgo{position:relative;padding-right:24px}.dayline.tapsgo>.chev{position:absolute;right:3px;top:50%;margin-top:-10px;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
  .tapsnew{margin:10px 0 0;padding:10px 12px;border:var(--dash);border-radius:var(--r-field);color:var(--muted)}`;
  const DARK = `
  :root{--page:#14102B;--card:#221A47;--white:#221A47;--muted:#C3BCE0;--violet-tint:#4B4180;--press:#2B2547;--line:2px solid #8C84B8;--dash:2px dashed #8C84B8;--shadow-card:none;--shadow-btn:none;--graph-dot:#2B2547}
  html,body{color:#fff}.chip,.btn.pri,nav .fab{color:#14102B}nav{background:#14102B}nav button.on .ni{background:#fff;color:#14102B}nav button.on{background:none;color:#fff}.btn.round{background:#221A47;color:#fff}
  .mbar i,.tapsweeks u{border-color:#14102B}`;
  const MUSCLE = {
    short: { name: 'Chest', n: 6, state: 'Short', off: 'Short by 4.', when: 'Last trained Mon.',
      weeks: [['Dec 17', 11], ['Dec 24', 12], ['Dec 31', 9], ['Jan 7', 13], ['Jan 14', 6, 1]], weeksSay: 'On aim in 3 of the last 4 weeks.',
      from: ['Wobble press gave 4 of the 6 sets.', [['Wobble press', '4 sets on Mon', '4'], ['Kettle fly', '2 sets on Mon', '2']]],
      add: ['4 more sets reach the aim.', 'Kitchen day is next in your program. It has 5 sets for Chest.'] },
    onaim: { name: 'Back', n: 10, state: 'On target', off: '', when: 'Last trained Tue.',
      weeks: [['Dec 17', 8], ['Dec 24', 8], ['Dec 31', 10], ['Jan 7', 10], ['Jan 14', 10, 1]], weeksSay: 'On aim for 3 weeks in a row.',
      from: ['Two exercises gave 5 sets each.', [['Teapot row', '5 sets on Tue', '5'], ['Ladder pull', '5 sets on Tue', '5']]],
      add: ['Nothing to add.', 'Up to 6 more sets stay inside the aim.'] },
    half: { name: 'Arms', n: 7, state: 'Short', off: 'Short by 3.', when: 'Last trained Tue.',
      weeks: [['Dec 17', 7], ['Dec 24', 7], ['Dec 31', 7.5], ['Jan 7', 8.5], ['Jan 14', 7, 1]], weeksSay: 'Short in each of the last 4 weeks.',
      from: ['No exercise trains Arms directly.', [['Teapot row', '5 sets on Tue, each counts half', '2.5'], ['Ladder pull', '5 sets on Tue, each counts half', '2.5'], ['Wobble press', '4 sets on Mon, each counts half', '2']]],
      add: ['3 more sets reach the aim.', 'Kitchen day is next in your program. Its sets add 2 for Arms.'] },
    never: { name: 'Calves', n: 0, state: 'Short', off: 'Short by 10.', when: 'Not trained yet.',
      add: ['10 sets reach the aim.', 'Stair raise is the one exercise for Calves in your program. It is on Hallway day.'] },
    first: { name: 'Chest', n: 6, state: 'Short', off: 'Short by 4.', when: 'Last trained Mon.', weeksNone: 'This is your first week in this program.',
      from: ['Wobble press gave 4 of the 6 sets.', [['Wobble press', '4 sets on Mon', '4'], ['Kettle fly', '2 sets on Mon', '2']]],
      add: ['4 more sets reach the aim.', 'Kitchen day is next in your program. It has 5 sets for Chest.'] },
  };
  const ARROW = () => CHEV;
  function muscle(which, { newData } = {}) {
    const m = MUSCLE[which], low = 10, high = 16, max = 20, tone = { Short: 'sun', 'On target': 'lime', High: 'coral' }[m.state];
    const at = v => Math.min(100, v / max * 100).toFixed(1);
    const card = (micro, title, inner) => `<div class="card bcard"><div class="micro">${micro}</div><h2>${title}</h2>${inner}</div>`;
    const now = `<div class="card bcard"><div class="tapsnow"><span class="n">${m.n}</span><b>${m.n === 1 ? 'set' : 'sets'}</b><span>aim ${low} to ${high}</span>${m.state === 'Short' ? '' : `<span class="chip ${tone}" style="margin-left:auto">${m.state}</span>`}</div>
      <div class="mbar" aria-hidden="true" style="margin-top:16px"><b style="left:${at(low)}%;width:${(at(high) - at(low)).toFixed(1)}%"></b>${m.n ? `<i class="${tone}" style="width:calc(${at(m.n)}% + 2px)"></i>` : ''}</div><p style="margin:8px 0 0">${m.off} ${m.when}</p></div>`;
    const h = v => Math.round(110 * v / max);
    const weeks = m.weeks ? card('The last weeks', m.weeksSay, `<div class="tapsweeks" aria-hidden="true"><i class="aim" style="bottom:${22 + h(low)}px;height:${h(high) - h(low)}px"></i>${m.weeks.map(([d, v, soon]) =>
      `<span><u class="${soon ? 'soon' : ''}" style="height:${h(v)}px;background:var(--${v < low ? 'sun' : v > high ? 'coral' : 'lime'})">${v}</u><em>${d}</em></span>`).join('')}</div><p class="note" style="margin:6px 0 0">The dashed box is your aim. The week of Jan 14 ends on Sunday.</p>`)
      : m.weeksNone ? card('The last weeks', 'No earlier week yet.', `<p style="margin:0">${m.weeksNone}</p>`) : '';
    const from = m.from ? card(`Where the ${m.n} sets came from`, m.from[0], m.from[1].map(([name, how, n]) =>
      `<button class="tapsrow"><span class="nm">${name}<small>${how}</small></span><b>${n}</b>${ARROW()}</button>`).join('')) : '';
    const add = card('What to add', m.add[0], `<p style="margin:0 0 4px">${m.add[1]}</p><button class="tapsrow" style="margin-top:8px"><span class="nm">Open Train</span>${ARROW()}</button>`
      + (newData ? '<p class="tapsnew">Not in this design, needs new data: how sore the muscle is, and an injury. Both would need a note from you.</p>' : ''));
    document.querySelector('#app').innerHTML = `<style>${PCSS}</style><div class="readytop pagetop"><button class="btn round" aria-label="Back to Sets per muscle">${chevron(-1)}</button><div><div class="micro">This week, Mon to Sun</div><h1>${m.name}</h1></div></div>`
      + `<div class="pcols broad">${now}<div class="pright">${weeks}${from}</div>${add}</div>`;
  }
  // The rows of Sets per muscle as buttons, each with its arrow. On the Progress tab and on the list of all muscles.
  function rows() {
    document.querySelector('#app').insertAdjacentHTML('afterbegin', `<style>${PCSS}</style>`);
    for (const el of document.querySelectorAll('#app .mus')) {
      const head = el.querySelector('.mhead'), chip = head.querySelector('.chip');
      head.insertAdjacentHTML('beforeend', `<span class="end">${chip ? chip.outerHTML : ''}${CHEV}</span>`);
      chip?.remove();
    }
  }
  // Day by day: each day that has passed opens that day in Foods.
  function days() {
    document.querySelector('#app').insertAdjacentHTML('afterbegin', `<style>${PCSS}</style>`);
    for (const el of document.querySelectorAll('#app .dayline:not(.dayhead)')) {
      if (/Sat|Sun/.test(el.innerText)) continue;
      el.classList.add('tapsgo');
      el.insertAdjacentHTML('beforeend', CHEV);
    }
    document.querySelector('#app .dayhead')?.classList.add('tapsgo');
  }
  const dark = () => document.head.insertAdjacentHTML('beforeend', `<style>${DARK}</style>`);
  return { watch, show, muscle, rows, days, dark };
})();
