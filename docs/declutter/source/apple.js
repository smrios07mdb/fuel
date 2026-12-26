// The widgets and the watch's Body page, drawn in the open page for docs/declutter.md. Loaded by draw.cjs.
// They are SwiftUI, which only a Mac can run, so these are drawings: laid out from apple/PhoneWidget/Views.swift and
// apple/Watch/Body/BodyPage.swift and the pictures in docs/widgets/built and docs/tor-everywhere/built, with the
// page's own Tor, mitochondrion, heart and icons. `after: true` draws the change proposed in docs/declutter.md.
window.Apple = (() => {
  const CSS = `
  #stage{position:absolute;left:0;top:0;z-index:99;padding:16px;background:#F1EAFF;font-family:var(--sans);line-height:1.2}
  #stage svg.tor,#stage svg.bit{display:block;width:100%;height:auto;overflow:visible}
  .wg{position:relative;overflow:hidden;border-radius:26px;border:2px solid var(--ink);background:var(--violet);color:#fff}
  .wg .mem{position:absolute;inset:6px;border:2.5px dotted rgba(255,255,255,.6);border-radius:24px 19px 26px 20px/20px 26px 19px 24px}
  .wg .d,.wt .d{font-family:var(--display);font-weight:800}
  .stk{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:9px;border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink);font-family:var(--display);font-weight:800;font-size:15px;color:var(--ink);white-space:nowrap;transform:rotate(-7deg)}
  .st{display:flex;flex-direction:column;gap:1px}.st.r{align-items:flex-end}
  .st .l{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14px}.st.r .l{flex-direction:row-reverse}
  .st .bi,.hc .bi{width:28px;height:28px;border-radius:9px}.st .bi svg,.hc .bi svg{width:21px;height:21px}
  .st .v .d{font-size:24px}.st .u,.st .a{font-size:14px;font-weight:500}
  .hc{background:#fff;border:2px solid var(--ink);border-radius:16px;padding:6px 10px;color:var(--ink);display:flex;flex-direction:column;gap:2px}
  .hc .l{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14px}
  .hc .chip{font-size:14px}
  .wt{position:relative;width:211px;height:257px;border-radius:44px;border:5px solid var(--ink);background:var(--page);color:var(--ink);overflow:hidden;font-size:14px}`;
  const day = more => ({ ok: true, readings: true, sleep: 84, ready: 72, band: 'Go', load: 4.2, loadFrom: 11.5, loadTo: 14.5, ...more });
  const colour = { 'Go': 'var(--lime)', 'Ease off': 'var(--sun)', 'Rest': 'var(--coral)' };
  const box = (w, html) => `<span style="display:block;width:${w}px">${html}</span>`;
  const tor = (b, w) => box(w, scoreTor(b));
  const bean = (b, w) => box(w, bit('sleep', beanShapes(b.sleep)));
  const heart = (b, w) => box(w, bit('heart', heartShapes(b.load, [b.loadFrom, b.loadTo])));
  const aim = b => `${b.loadFrom}–${b.loadTo}`;
  // The band as a sticker. After: only a band that asks for a change is written; Tor's colour and eyes say Go.
  const sticker = (b, after, style = '') => after && b.band === 'Go' ? '' : `<span class="stk" style="background:${colour[b.band]};${style}">${b.band.toUpperCase()}</span>`;
  const stat = (icon, name, n, unit, right, under) => `<div class="st${right ? ' r' : ''}"><div class="l">${bicon(icon, 'pinkt')}<span>${name}</span></div>`
    + `<div class="v"><span class="d">${n}</span> <span class="u">${unit}</span></div>${under ? `<div class="a">${under}</div>` : ''}</div>`;

  function medium(b, after) {
    const col = list => `<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%">${list.join('')}</div>`;
    return `<div class="wg" style="width:364px;height:170px"><div class="mem"></div>
      <div style="position:absolute;inset:0;padding:17px 18px;display:grid;grid-template-columns:1fr 112px 1fr;gap:8px;align-items:center">
      ${col([stat('sleep', 'Sleep', '7:42', 'h'), stat('hrv', 'HRV', '62', 'ms')])}
      <div style="position:relative;margin-top:${after && b.band === 'Go' ? 0 : -12}px">${tor(b, 106)}<div style="position:absolute;left:0;right:0;bottom:-15px;text-align:center">${sticker(b, after)}</div></div>
      ${col([stat('load', 'Load', b.load, '', true, 'aim ' + aim(b)), stat('burn', 'Burn', '2,710', 'kcal', true)])}</div></div>`;
  }
  function small(b, after) {
    return `<div class="wg" style="width:170px;height:170px"><div class="mem"></div>
      <div style="position:absolute;left:14px;top:12px">${tor(b, 84)}</div>
      <div style="position:absolute;right:12px;top:26px">${sticker(b, after)}</div>
      <div style="position:absolute;left:16px;bottom:12px;font-size:14px;font-weight:500;line-height:17px"><div class="d" style="font-size:22px;line-height:24px">ATP</div><div>Load ${b.load}</div><div>aim ${aim(b)}</div></div></div>`;
  }
  // After: the names above the drawings and a bar under Sleep and Load, as on Today's card.
  function large(b, after, line) {
    const bar = (fill, band, mark) => `<span style="display:block;position:relative;width:76px;height:8px;margin:5px auto 3px;border:2px solid #fff;border-radius:999px">`
      + (band ? `<i style="position:absolute;top:0;bottom:0;left:${band[0]}%;width:${band[1] - band[0]}%;background:var(--lime)"></i>` : '')
      + (fill ? `<i style="position:absolute;top:0;bottom:0;left:0;width:${fill}%;background:var(--pink);border-radius:999px 0 0 999px"></i>` : '')
      + (mark ? `<i style="position:absolute;top:-6px;left:calc(${mark}% - 4px);width:4px;height:16px;border-radius:3px;background:#fff;border:2px solid var(--ink)"></i>` : '') + '</span>';
    const name = text => `<div style="font-weight:700;font-size:16px">${text}</div>`;
    const one = (art, text, under, height) => `<div style="flex:1;text-align:center">${after ? name(text) : ''}<div style="height:${height}px;display:flex;align-items:center;justify-content:center">${art}</div>`
      + `${after ? '' : name(text)}<div style="font-size:14px;min-height:17px">${under}</div></div>`;
    const cell = (icon, name, n, unit, chip, tone = '') => `<div class="hc"><div class="l">${bicon(icon, 'pinkt')}<span>${name}</span></div>`
      + `<div style="display:flex;align-items:baseline;justify-content:space-between"><span style="white-space:nowrap"><span class="d" style="font-size:24px">${n}</span> <span style="font-size:14px;font-weight:500">${unit}</span></span><span class="chip ${tone}">${chip}</span></div></div>`;
    const h = after ? 70 : 88, w = after ? 66 : 78;
    return `<div class="wg" style="width:364px;height:382px;background:var(--page)">
      <div style="position:relative;height:192px;background:var(--violet);border-bottom:2px solid var(--ink);padding:${after ? 12 : 10}px 16px 0"><div class="mem" style="inset:6px 6px 5px"></div>
      <div style="display:flex">${one(bean(b, w), 'Sleep', after ? bar(96) + '7:42 of 8:00' : '7:42 h', h)}${one(tor(b, w - 2), 'ATP', after ? '' : b.band, h)}${one(heart(b, w), 'Load', after ? bar(0, [b.loadFrom / .21, b.loadTo / .21], b.load / .21) + 'aim ' + aim(b) : 'aim ' + aim(b), h)}</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:${after ? 2 : 6}px;padding:0 6px"><div class="d" style="font-size:22px;flex:1">${after ? '' : line}</div>${sticker(b, after)}</div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 11px 0">
      ${cell('hrv', 'HRV', '62', 'ms', '▲ 4', 'lime')}${cell('rhr', 'Resting', '51', 'bpm', '▼ 1', 'lime')}${cell('breath', 'Breathing', '14.1', '', 'Same')}${cell('burn', 'Burn', '2,710', 'kcal', '▲ 70')}</div></div>`;
  }
  // The watch's Body page in the Light look, at the top of its scroll. Tor shows the live number; the block is the morning's.
  function watch(after) {
    const b = day({ ready: 58, load: 12.6 });
    const one = (art, name) => `<div style="text-align:center;color:var(--muted)"><div style="width:59px;height:60px;display:flex;align-items:center">${art}</div>${name}</div>`;
    const tile = (name, n) => `<div style="flex:1;border:2px solid var(--ink);border-radius:12px;padding:6px 10px;background:#fff"><div style="font-weight:700">${name}</div><div class="d" style="font-size:17px">${n}</div></div>`;
    const block = after ? `<div style="margin:6px 10px 0;font-size:16px"><b>This morning 72</b></div>`
      : `<div style="margin:8px 10px 0;padding:8px 12px;border:2px solid var(--ink);border-radius:14px;background:var(--lime)"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="d" style="font-size:17px">Go</span><b>7-day HRV up</b></div><b>This morning 72</b></div>`;
    return `<div class="wt"><div style="display:flex;justify-content:space-between;padding:12px 18px 0;font-weight:700"><span class="d" style="font-size:16px">Body</span><span>9:41</span></div>
      <div style="display:flex;justify-content:space-between;padding:7px 10px 0">${one(bean(b, 57), 'Sleep')}${one(tor({ ...b, load: null }, 59), 'ATP')}${one(heart(b, 57), 'Load')}</div>
      <div style="margin:6px 10px 0;font-size:16px">${after ? 'Aim <b>11.5 to 14.5</b>' : '<b>Load 12.6.</b> Aim 11.5 to 14.5.'}</div>${block}
      <div style="display:flex;gap:6px;margin:8px 10px 0">${tile('HRV', '62')}${tile('Rest HR', '51')}</div></div>`;
  }
  // Puts one drawing on the page, alone, for its picture.
  function show(what, after) {
    document.querySelector('#stage')?.remove();
    const go = day(), ease = day({ ready: 48, band: 'Ease off', loadFrom: 10.5, loadTo: 12.5 });
    const html = { medium: () => medium(go, after), mediumEase: () => medium(ease, after), small: () => small(go, after),
      large: () => large(go, after, 'Kitchen day fits.'), largeEase: () => large(ease, after, 'Keep it light.'), watch: () => watch(after) }[what]();
    document.body.insertAdjacentHTML('beforeend', `<div id="stage"><style>${CSS}</style><div id="art" style="width:max-content">${html}</div></div>`);
  }
  return { show };
})();
