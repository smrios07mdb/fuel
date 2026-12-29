// The widgets and the watch screens of docs/design/dec29-calmer/README.md, drawn in the open page. Loaded by draw.cjs.
// They are SwiftUI, which only a Mac can run, so these are drawings: laid out from apple/PhoneWidget/Views.swift,
// apple/Watch and the pictures in docs/widgets/built and docs/look-culture/built/watch, with the page's own Tor.
// Sizes are points: a watch screen is 211 by 257, a medium widget 364 by 170, a small one 170 by 170.
window.Art = (() => {
  const CSS = `
  @font-face{font-family:'DM Mono';font-weight:500;src:url(/fonts/dm-mono-latin-500.woff2)}
  #stage{position:absolute;left:0;top:0;z-index:99;padding:0;background:#F1EAFF;font-family:var(--sans);line-height:1.2}
  #stage svg.tor,#stage svg.bit{display:block;width:100%;height:auto;overflow:visible}
  #stage .d{font-family:var(--display);font-weight:800;letter-spacing:-.02em}
  .wg{position:relative;overflow:hidden;border-radius:26px;border:2px solid #14102B;background:#5B2EFF;color:#fff}
  .wg .mem{position:absolute;inset:6px;border:2.5px dotted rgba(255,255,255,.6);border-radius:24px 19px 26px 20px/20px 26px 19px 24px}
  .st{display:flex;flex-direction:column;gap:1px}.st.r{align-items:flex-end}
  .st .l{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14px}.st.r .l{flex-direction:row-reverse}
  .st .bi{width:28px;height:28px;border-radius:9px}.st .bi svg{width:21px;height:21px}
  .st .v .d{font-size:24px}.st .u,.st .a{font-size:14px;font-weight:500}
  .big .l{font-size:16px}.big .v .d{font-size:32px}
  .cbar{display:block;position:relative;box-sizing:border-box;height:11px;margin:6px 0 4px;border:2px solid #fff;border-radius:999px;background:#4520D6}
  .cbar i{position:absolute;top:0;bottom:0}
  .wt{position:relative;width:211px;height:257px;overflow:hidden;font-size:14px;background:var(--g);color:var(--t)}
  .wt.L{--g:#FBF7FF;--c:#FFFFFF;--t:#14102B;--m:#4A4563;--ln:#E4DAFF;--edge:2px solid #14102B;--sh:2px 2px 0 #14102B;--todo:#14102B}
  .wt.K{--g:#000000;--c:#221A47;--t:#FFFFFF;--m:#C3BCE0;--ln:#4B4180;--edge:1px solid #4B4180;--sh:none;--todo:#8C84B8}
  .wt .top{display:flex;align-items:center;justify-content:space-between;padding:17px 17px 0;height:14px;font-weight:700}
  .wt .tm{font-family:'DM Mono',monospace;font-weight:500;font-size:12px}
  .wt .hr{background:#FF9BDD;color:#14102B;border-radius:999px;padding:1px 7px;font-weight:700}
  .wt .mu{color:var(--m)}
  .wb{display:flex;align-items:center;justify-content:center;gap:6px;height:44px;border-radius:999px;background:var(--c);border:var(--edge);box-shadow:var(--sh);font-weight:700;font-size:15px;box-sizing:border-box}
  .wb.go{background:#C6F432;color:#14102B}.wt.K .wb.go{border:0}
  .wbs{position:absolute;left:17px;right:17px;bottom:15px;display:flex;gap:6px}.wbs .wb{flex:1}
  .fibre{display:flex;gap:3px;margin:5px 17px 0}.fibre i{flex:1;height:10px;border-radius:4px;box-sizing:border-box}
  .fibre .done{background:repeating-linear-gradient(90deg,#C6F432 0 5px,#14102B 5px 6px);border:1.5px solid #14102B}
  .wt.K .fibre .done{border:0}
  .fibre .now{background:var(--t)}.fibre .todo{border:1.5px dashed var(--todo)}
  .boxes{display:flex;gap:6px;margin:6px 17px 0}
  .box{flex:1;height:75px;border-radius:14px;background:var(--c);border:var(--edge);box-sizing:border-box;text-align:center;position:relative}
  .box span{display:block;margin-top:4px;color:var(--m)}.box b{display:block;font-size:40px;line-height:44px}
  .wt.L .box.on{background:#C6F432;border:2px solid #14102B;box-shadow:var(--sh)}.wt.L .box.on span{color:#2B2547}
  .wt.K .box.on{border:2px solid #C6F432}
  .box.on::after{content:'';position:absolute;right:-2px;top:26px;width:4px;height:22px;border-radius:2px;background:#14102B}
  .wt.K .box.on::after{background:#C6F432}
  .mrow{display:flex;align-items:center;gap:8px;min-height:48px;margin:0 17px;border-top:1px solid var(--ln)}
  .wt.L .mrow{border-top-width:2px}
  .mrow .n{flex:1;font-size:16px;font-weight:700;line-height:1.15}.mrow .n small{display:block;font-size:14px;font-weight:400;color:var(--m)}
  .mrow .k{text-align:right;font-size:14px;color:var(--m)}.mrow .k b{display:block;font-size:16px;color:var(--t)}
  .pdots{position:absolute;left:0;right:0;bottom:5px;display:flex;justify-content:center;gap:4px}
  .pdots i{width:5px;height:5px;border-radius:50%;background:var(--ln)}.pdots i.on{background:var(--t)}`;

  // ---------- the widgets ----------
  const day = more => ({ ok: true, readings: true, sleep: 84, ready: 72, band: 'Go', load: 4.2, loadFrom: 11.5, loadTo: 14.5, ...more });
  const box = (w, html) => `<span style="display:block;width:${w}px">${html}</span>`;
  const tor = (b, w) => box(w, scoreTor(b));
  const aim = b => `${b.loadFrom}–${b.loadTo}`;
  const stat = (icon, name, n, unit, right, under, cls = '') => `<div class="st ${cls}${right ? ' r' : ''}"><div class="l">${icon ? bicon(icon, 'pinkt') : ''}<span>${name}</span></div>`
    + `<div class="v"><span class="d">${n}</span> <span class="u">${unit}</span></div>${under || ''}</div>`;
  const col = list => `<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%">${list.join('')}</div>`;
  const under = text => `<div class="a">${text}</div>`;
  const sleepBar = () => `<span class="cbar" style="width:100%"><i style="left:0;width:96%;background:#FF9BDD;border-radius:999px 0 0 999px"></i></span>`;
  const loadBar = b => `<span class="cbar" style="width:100%"><i style="left:${b.loadFrom / .21}%;width:${(b.loadTo - b.loadFrom) / .21}%;background:#C6F432"></i>`
    + `<i style="top:-7px;bottom:auto;left:calc(${b.load / .21}% - 4px);width:4px;height:17px;border-radius:3px;background:#fff;border:2px solid #14102B"></i></span>`;
  const frame = (w, inside) => `<div class="wg" style="width:${w}px;height:170px"><div class="mem"></div>${inside}</div>`;
  const three = (mid, left, right, torWidth, b) => frame(364, `<div style="position:absolute;inset:0;padding:17px 18px;display:grid;grid-template-columns:1fr ${mid}px 1fr;gap:10px;align-items:center">
      ${left}<div>${tor(b, torWidth)}</div>${right}</div>`);

  // The medium widget as built: four readings, each with an icon, a name, a number and a unit.
  const mediumNow = b => three(112, col([stat('sleep', 'Sleep', '7:42', 'h'), stat('hrv', 'HRV', '62', 'ms')]),
    col([stat('load', 'Load', b.load, '', true, under('aim ' + aim(b))), stat('burn', 'Burn', '2,710', 'kcal', true)]), 106, b);
  // A. Two readings, each with the bar it has on Today.
  const mediumA = b => three(128, `<div style="align-self:center">${stat('', 'Sleep', '7:42', 'h', false, sleepBar(), 'big')}</div>`,
    `<div style="align-self:center">${stat('', 'Load', b.load, '', true, `<span style="display:block;width:100%">${loadBar(b)}</span>`, 'big').replace('class="st big r"', 'class="st big r" style="align-items:stretch;text-align:right"')}</div>`, 124, b);
  // B. The four readings, without their icons.
  const mediumB = b => three(112, col([stat('', 'Sleep', '7:42', 'h'), stat('', 'HRV', '62', 'ms')]),
    col([stat('', 'Load', b.load, '', true, under('aim ' + aim(b))), stat('', 'Burn', '2,710', 'kcal', true)]), 106, b);
  // A for "Body and food": Tor and the two food numbers, each with its bar. Sleep and Load stay on "Body".
  const kcalBar = `<span class="cbar" style="width:100%;overflow:hidden"><i style="left:0;width:63%;background:repeating-linear-gradient(115deg,#3DDBCB 0 6px,#14102B 6px 7px)"></i></span>`;
  const beadBar = `<span class="cbar" style="width:100%"><i style="left:0;width:58%;background:#C6F432;border-radius:999px 0 0 999px"></i></span>`;
  const foodA = b => three(128, `<div style="align-self:center">${stat('', 'Kcal', '960', 'left', false, kcalBar, 'big')}</div>`,
    `<div style="align-self:center">${stat('', 'Protein', '40', 'g left', true, `<span style="display:block;width:100%">${beadBar}</span>`, 'big').replace('class="st big r"', 'class="st big r" style="align-items:stretch;text-align:right"')}</div>`, 124, b);
  const smallNow = b => frame(170, `<div style="position:absolute;left:14px;top:12px">${tor(b, 84)}</div>
      <div style="position:absolute;left:16px;bottom:12px;font-size:14px;font-weight:500;line-height:17px"><div class="d" style="font-size:22px;line-height:24px">ATP</div><div>Load ${b.load}</div><div>aim ${aim(b)}</div></div>`);
  const smallAfter = b => frame(170, `<div style="position:absolute;left:0;right:0;top:13px;display:flex;justify-content:center">${tor(b, 100)}</div>
      <div style="position:absolute;left:18px;right:18px;bottom:11px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14px">Load</b><span class="d" style="font-size:22px">${b.load}</span></div>${loadBar(b)}</div>`);

  // ---------- the watch ----------
  const top = (name, bpm) => `<div class="top"><span>${name}</span>${bpm ? `<span class="hr">♥ ${bpm}</span>` : ''}<span class="tm">10:19</span></div>`;
  const wt = (look, inside) => `<div class="wt ${look}">${inside}</div>`;
  const tick = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8.5l3.5 3.5 7.5-8"/></svg>';

  // One exercise. The cut-off target line goes: the boxes already hold the target.
  const set = look => wt(look, `${top('Set 2 of 3', 132)}
    <div class="d" style="font-size:20px;margin:8px 17px 0">Wobble press</div>
    <div class="mu" style="margin:1px 17px 0">Last 40 lb × 11</div>
    <div class="fibre"><i class="done"></i><i class="now"></i><i class="todo"></i></div>
    <div class="boxes"><div class="box on"><span>lb</span><b class="d">45</b></div><div class="box"><span>reps</span><b class="d">7</b></div></div>
    <div class="wbs"><div class="wb">Workout</div><div class="wb go">${tick} Done</div></div>`);

  // Rest. A true circle of dots. The heights are the watch's own (RestScreen.swift): top row 31, dots 105, one line
  // of 21, the "Change" line 36 under a gap of 2, then 4, the buttons 44 and 13 at the foot. 31+1+105+21+2+36+4+44+13 = 257.
  function rest(look) {
    const light = look === 'L', n = 7, got = 3, R = 45, cx = 105.5, cy = 52.5;
    const dots = [...Array(n)].map((_, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      return i < got ? `<circle cx="${x}" cy="${y}" r="6" fill="#3DDBCB" ${light ? 'stroke="#14102B" stroke-width="1.5"' : ''}/>`
        : `<circle cx="${x}" cy="${y}" r="5.5" fill="none" stroke="${light ? '#14102B' : '#8C84B8'}" stroke-width="1.5" stroke-dasharray="2.5 2.5"/>`;
    }).join('');
    return wt(look, `${top('Rest', 118)}
      <div style="position:relative;height:105px;margin-top:1px"><svg viewBox="0 0 211 105" width="211" height="105" style="position:absolute;left:0;top:0">${dots}</svg>
      <div class="d" style="position:absolute;left:0;right:0;top:33px;text-align:center;font-size:30px;line-height:39px">0:46</div></div>
      <div class="mu" style="text-align:center;font-size:16px;height:21px;line-height:21px">Next: set 3, <b style="color:var(--t)">45 × 7</b></div>
      <div style="margin:2px 17px 0;height:36px;box-sizing:border-box;border:1.5px dashed var(--todo);border-radius:999px;display:flex;align-items:center;justify-content:center;gap:8px"><span class="mu">Set 2: <b style="color:var(--t)">45 lb × 7</b></span><b>Change</b></div>
      <div class="wbs" style="bottom:13px"><div class="wb">+15 s</div><div class="wb">Skip rest</div></div>`);
  }

  const molecule = look => `<svg viewBox="0 0 26 26" width="26" height="26" ${look === 'L' ? 'stroke="#14102B" stroke-width="1.5"' : ''}><circle cx="9" cy="9" r="6" fill="#C6F432"/><circle cx="18" cy="12" r="6.5" fill="#3DDBCB"/><circle cx="10" cy="19" r="4.5" fill="#FFC736"/></svg>`;
  const meal = (look, name, p, kcal) => `<div class="mrow">${molecule(look)}<span class="n">${name}<small>${p} g protein</small></span><span class="k"><b class="d">${kcal}</b>kcal</span></div>`;
  // The foot of a watch list, as FoodScreen.swift has it: 13 points clear for the page dots, and a fade of 12 above.
  const foot = `<div style="position:absolute;left:0;right:0;bottom:0;height:25px;background:linear-gradient(to bottom,transparent,var(--g) 12px)"></div>
    <div class="pdots"><i></i><i></i><i class="on"></i><i></i><i></i></div>`;
  const meals = look => `<div class="mu" style="margin:3px 17px 1px;font-weight:700">Saved</div>${meal(look, 'Oat shake', 24, 310)}${meal(look, 'Chicken rice bowl', 48, 640)}${foot}`;
  // Food, A: the cell ring small, as a gauge, and each number beside its own words. Both meals sit above the foot.
  function foodRing(look) {
    const r = 20, c = 2 * Math.PI * r, eaten = .63;
    const ring = `<svg viewBox="0 0 50 50" width="50" height="50"><circle cx="25" cy="25" r="${r}" fill="var(--c)" stroke="#5B2EFF" stroke-width="8"/>
      <circle cx="25" cy="25" r="${r}" fill="none" stroke="#3DDBCB" stroke-width="8" stroke-dasharray="${c * eaten} ${c}" transform="rotate(-90 25 25)"/>
      <circle cx="25" cy="25" r="${r}" fill="none" stroke="var(--g)" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 6.18"/></svg>`;
    return wt(look, `${top('Food')}
      <div style="display:flex;align-items:center;gap:10px;margin:3px 17px 0">${ring}<div style="line-height:1.1;white-space:nowrap">
      <div><b class="d" style="font-size:24px">960</b> <span class="mu">kcal left</span></div>
      <div><b class="d" style="font-size:20px;${look === 'K' ? 'color:#C6F432' : ''}">40</b> <span class="mu">g protein left</span></div></div></div>${meals(look)}`);
  }
  // Food, B: the two bars of the Food left widget in place of the ring. It is taller, so the second meal is cut.
  function foodBars(look) {
    const edge = look === 'L' ? '1.5px solid #14102B' : '1px solid #4B4180';
    const beads = [...Array(19)].map((_, i) => `<i style="flex:1;aspect-ratio:1;border-radius:50%;box-sizing:border-box;${i < 15 ? `background:#C6F432;border:${look === 'L' ? edge : '0'}` : `border:1.5px dashed var(--todo)`}"></i>`).join('');
    return wt(look, `${top('Food')}
      <div style="margin:6px 17px 0"><b class="d" style="font-size:24px">960</b> <span class="mu">kcal left</span>
      <div style="height:10px;margin:2px 0 5px;border:${edge};border-radius:999px;background:var(--c);overflow:hidden"><i style="display:block;height:100%;width:63%;background:repeating-linear-gradient(115deg,#3DDBCB 0 6px,#14102B 6px 7px)"></i></div>
      <b class="d" style="font-size:20px">40</b> <span class="mu">g protein left</span><div style="display:flex;gap:2px;margin:3px 0 0">${beads}</div></div>${meals(look)}`);
  }

  // Puts one drawing on the page, alone, for its picture.
  function show(what, look) {
    document.querySelector('#stage')?.remove();
    const b = day();
    const html = { mediumNow: () => mediumNow(b), mediumA: () => mediumA(b), mediumB: () => mediumB(b), foodA: () => foodA(b), smallNow: () => smallNow(b), smallAfter: () => smallAfter(b),
      set: () => set(look), rest: () => rest(look), foodRing: () => foodRing(look), foodBars: () => foodBars(look) }[what]();
    document.body.insertAdjacentHTML('beforeend', `<div id="stage"><style>${CSS}</style><div id="art" style="width:max-content">${html}</div></div>`);
  }
  return { show };
})();
