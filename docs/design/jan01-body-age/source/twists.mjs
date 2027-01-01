// Round 3: three DNA twists for the top of the Body age page, each with its own colour for "adds years", and the
// slim twist of each for the row on Today. Drawings only. Every twist is two ribbons that pass in front of and
// behind each other, with an ink line and flat fills.
const INK = 'var(--ink)', f = n => (Math.round(n * 10) / 10).toString();

/** What a person's rows take and add, in years, and the share of it all that is taken. The level he set from his
 *  band is a row too, so the two sums always give the years beside the age. */
export const sums = p => {
  const years = [...p.rows, ...(p.band ? [p.band] : [])].map(r => r.years || 0), takes = -years.filter(y => y < 0).reduce((s, y) => s + y, 0), adds = years.filter(y => y > 0).reduce((s, y) => s + y, 0);
  return { takes, adds, share: takes + adds ? takes / (takes + adds) : .5 };
};

/** A helix seen from the side, along u from 0 to L, with v across it. Each strand is a ribbon cut where it turns,
 *  so that each piece is wholly in front or wholly behind: rungs first, then the pieces behind, then those in front.
 *  w: the two ribbons' widths. fill: for each, its colour in front and behind. rungs: [{ u, fill, dash }]. */
export function helix({ L, A, P, phi0 = Math.PI / 2, w = [14, 14], fill, rungs = [], T = 11, line = 3, rungLine = line, beads = null, dash = false, tube = false }) {
  const phi = u => phi0 + 2 * Math.PI * u / P, v = (k, u) => k * A * Math.sin(phi(u));
  const cuts = [0];
  for (let n = Math.ceil((phi0 - Math.PI / 2) / Math.PI); ; n++) { const u = (Math.PI / 2 + n * Math.PI - phi0) * P / (2 * Math.PI); if (u >= L - .01) break; if (u > .01) cuts.push(u); }
  cuts.push(L);
  const pieces = [];
  for (const k of [1, -1]) for (let i = 0; i < cuts.length - 1; i++) pieces.push({ k, a: cuts[i], b: cuts[i + 1], front: k * Math.cos(phi((cuts[i] + cuts[i + 1]) / 2)) > 0, first: i === 0, last: i === cuts.length - 2 });
  const stroke = `fill="none" style="stroke:${INK}" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round"`;
  const piece = s => {
    const i = s.k > 0 ? 0 : 1, h = w[i] / 2, n = 28, a = s.first ? -h : s.a, b = s.last ? L + h : s.b, pts = Array.from({ length: n + 1 }, (_, j) => { const u = a + (b - a) * j / n; return [u, v(s.k, u)]; });
    const cut = u => Math.max(0, Math.min(L, u)); // the two ends of the twist are cut straight across
    const e1 = pts.map(([u, y]) => `${f(cut(u - h))} ${f(y)}`), e2 = pts.map(([u, y]) => `${f(cut(u + h))} ${f(y)}`), c = fill[i];
    if (tube) { // an even tube for the small twist: its line, then its colour, with a round end where the twist ends
      const lap = .7, from = s.first ? s.a : s.a - lap, to = s.last ? s.b : s.b + lap; // pieces overlap where they meet, so no sliver shows
      const d = `M${Array.from({ length: n + 1 }, (_, j) => { const u = from + (to - from) * j / n; return `${f(u)} ${f(v(s.k, u))}`; }).join('L')}`, ends = [s.first && [s.a, v(s.k, s.a)], s.last && [s.b, v(s.k, s.b)]].filter(Boolean);
      const paint = (wide, col) => `<path d="${d}" fill="none" style="stroke:${col}" stroke-width="${wide}"/>${ends.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${wide / 2}" style="fill:${col}"/>`).join('')}`;
      return paint(w[i] + 2 * line, INK) + paint(w[i], s.front ? c.front : c.back);
    }
    if (dash) return `<path d="M${pts.map(([u, y]) => `${f(u)} ${f(y)}`).join('L')}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>`;
    const dots = beads && beads[i] ? pts.filter(([u], j) => u > 3 && u < L - 3 && j % beads[i].every === beads[i].every >> 1).map(([u, y]) => `<circle cx="${f(u)}" cy="${f(y)}" r="${beads[i].r}" style="fill:${beads[i].fill}"/>`).join('') : '';
    return `<path d="M${e1.join('L')}L${[...e2].reverse().join('L')}Z" style="fill:${s.front ? c.front : c.back}"/>${dots}<path d="M${e1.join('L')}M${e2.join('L')}${s.first ? `M${e1[0]}L${e2[0]}` : ''}${s.last ? `M${e1.at(-1)}L${e2.at(-1)}` : ''}" ${stroke}/>`;
  };
  const rung = r => {
    const y = A * Math.abs(Math.sin(phi(r.u))), d = `M${f(r.u)} ${f(-y)}V${f(y)}`;
    if (r.dash || dash) return `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 5" stroke-linecap="round"/>`;
    return `<path d="${d}" fill="none" style="stroke:${INK}" stroke-width="${T + 2 * rungLine}"/><path d="${d}" fill="none" style="stroke:${r.fill}" stroke-width="${T}"/>${r.mark || ''}`;
  };
  return rungs.map(rung).join('') + pieces.filter(s => !s.front).map(piece).join('') + pieces.filter(s => s.front).map(piece).join('');
}

const WHITE = { front: 'var(--white)', back: 'var(--violet-tint)' };
/** A twist of `halves` half turns that starts and ends `e` past a crossing, so its ends stand open. `at`: where the
 *  rungs of each half turn stand, from its widest place. Gives helix() its L, phi0 and the rungs' places. */
const turns = (halves, P, e, at) => ({ L: halves * P / 2 + 2 * e, P, phi0: -2 * Math.PI * e / P, us: Array.from({ length: halves }, (_, h) => at.map(d => e + (h + .5) * P / 2 + d)).flat() });
/** Of `n` rungs, how many are lime: the share of the years that is taken. One at least of each kind that is there. */
/** The same, but it starts and ends where the strands are widest apart and run straight, so each end is cut square. */
const straight = (halves, P, d) => ({ L: halves * P / 2, P, phi0: Math.PI / 2, us: Array.from({ length: halves + 1 }, (_, h) => [h * P / 2 - d, h * P / 2 + d]).flat().filter(u => u > 0 && u < halves * P / 2) });
const limes = (p, n) => { const s = sums(p); return Math.max(s.takes ? 1 : 0, Math.min(n - (s.adds ? 1 : 0), Math.round(s.share * n))); };
const seam = (u, T) => `<path d="M${f(u - T / 2)} 0h${T}" fill="none" style="stroke:${INK}" stroke-width="3"/>`;

/** 1. Upright, beside the age. Six fat rungs: the lime ones, from the top, are the share of the years his habits
 *  take, and the pink ones, each in two halves, the share they add. `p` null: no age yet, dashed. */
export function upright(p) {
  const t = turns(3, 156, 13, [-20, 20]), n = t.us.length, lime = p ? limes(p, n) : 0, T = 14;
  const rungs = t.us.map((u, i) => (n - 1 - i < lime ? { u, fill: 'var(--lime)' } : { u, fill: 'var(--pink)', mark: seam(u, T) }));
  return `<svg class="twist t1" viewBox="0 0 112 272" aria-hidden="true"><g transform="translate(56 266) rotate(-90)">${helix({ ...t, A: 43, w: [12, 12], fill: [WHITE, WHITE], rungs, T, dash: !p })}</g></svg>`;
}

/** 2. At a slant, in two solid colours. The lime strand is what takes years and the lilac one, with beads, what
 *  adds: each is as wide as its share. */
export function slant(p) {
  const share = p ? sums(p).share : .5, wide = s => 8 + 18 * s, t = straight(3, 204, 25);
  const rungs = t.us.map(u => ({ u, fill: 'var(--white)' }));
  return `<svg class="twist t2" viewBox="0 0 326 182" aria-hidden="true"><g transform="translate(16 140) rotate(-17)">${helix({ ...t, A: 42, w: [wide(share), wide(1 - share)],
    fill: [{ front: 'var(--lime)', back: 'var(--lime)' }, { front: 'var(--lilac)', back: 'var(--lilac)' }], beads: [null, { every: 4, r: 2.2, fill: INK }], rungs, T: 10, dash: !p })}</g></svg>`;
}

/** 3. Lying across the card, with Tor sitting on it. Nine rungs, one for each input in the order of the list: lime
 *  takes years, aqua in two halves adds, white does neither. Tor's arms and eyes follow the result. */
export function lying(p) {
  const t = turns(3, 198, 9, [-26, 0, 26]), T = 12;
  const rungs = t.us.map((u, i) => { const r = p && p.rows[i], y = r ? r.years : null; return y == null ? { u, dash: true } : y < 0 ? { u, fill: 'var(--lime)' } : y > 0 ? { u, fill: 'var(--aqua)', mark: seam(u, T) } : { u, fill: 'var(--white)' }; });
  const mood = !p ? null : p.delta <= -1 ? 'happy,go' : p.delta >= 1 ? 'half,rest' : 'open,ease';
  return `<svg class="twist t3" viewBox="0 0 326 172" aria-hidden="true"><g transform="translate(5.500 118)">${helix({ ...t, A: 46, w: [13, 13], fill: [WHITE, WHITE], rungs, T, dash: !p })}</g>${
    mood ? `<g transform="translate(${163 - 31} 14) scale(1.1)">@TOR(${mood})</g>` : ''}</svg>`;
}

export const TWISTS = [
  { n: 1, lead: 'It stands beside the age. Of its six rungs, the lime ones from the top are the share of the years his habits take. The pink ones, each in two halves, are the share they add.', name: 'Upright, beside the age', draw: upright, adds: 'pink', mark: 'seam' },
  { n: 2, lead: 'The lime strand is what takes years. The lilac one, with beads, is what adds. Each is as wide as its share, so the wider strand tells the result.', name: 'At a slant, in two solid strands', draw: slant, adds: 'lilac', mark: 'beads' },
  { n: 3, lead: 'Nine rungs, one for each input in the order of the list: lime takes years, aqua in two halves adds, white does neither. Tor sits on it, and his arms and eyes follow the result.', name: 'Lying, with Tor on it', draw: lying, adds: 'aqua', mark: 'seam', each: true },
];

/** The key under a twist: what his rows take and add, each with its mark. `each`: the rungs stand for single inputs. */
const key = (fill, mark) => `<svg viewBox="0 0 26 16"><rect x="1.5" y="1.5" width="23" height="13" rx="3" style="fill:var(--${fill});stroke:${INK}" stroke-width="2"/>${mark === 'seam' ? `<path d="M13 1.500v13" style="stroke:${INK}" stroke-width="2"/>` : mark === 'beads' ? [7, 13, 19].map(x => `<circle cx="${x}" cy="8" r="1.700" style="fill:${INK}"/>`).join('') : ''}</svg>`;
export const legend = (p, t) => { const s = sums(p); return `<div class="tleg" aria-hidden="true"><span>${key('lime')}${t.each ? 'a rung that takes years' : `takes ${s.takes.toFixed(1)} years`}</span><span>${key(t.adds, t.mark)}${t.each ? 'one that adds' : `adds ${s.adds.toFixed(1)}`}</span>${t.each && p.rows.some(r => r.years === 0) ? `<span>${key('white')}one that does neither</span>` : ''}</div>`; };
export const TWIST_CSS = `.agehero.tw{padding:16px}.agehero.tw svg.twist{display:block;width:100%;max-width:440px;height:auto;margin:0 auto 8px}
.agehero.tw1 .side{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 16px}.agehero.tw1 svg.twist{flex:none;width:108px;margin:0}.agehero.tw1 .side>div{flex:1 1 calc(176px * var(--grow));min-width:0}
.tleg{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:10px}.tleg span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.tleg svg{flex:none;width:26px;height:16px}
.tw1 .chip.sun{background:var(--pink)}.tw2 .chip.sun{background:var(--lilac)}.tw3 .chip.sun{background:var(--aqua)}`;

/** The slim twist for the row on Today, in the 32 by 32 box of an icon: upright, a white strand and a lilac one that
 *  pass over each other, four rungs. Each strand is one colour from end to end, so nothing breaks where it turns. It
 *  has no lime: the chip beside the age says the result. A slanted and a lying one were drawn and left out, as at
 *  26 points they read as a knot and as two crosses. */
export function slim() {
  const t = { ...straight(2, 26, 0), us: [2.2, 10.7, 15.3, 23.8] }, one = c => ({ front: `var(--${c})`, back: `var(--${c})` });
  return `<g transform="translate(16 29) rotate(-90)">${helix({ ...t, A: 8.4, w: [2.3, 2.3], fill: [one('white'), one('lilac')], rungs: t.us.map(u => ({ u, fill: INK })), line: 1.4, rungLine: 0, T: 1.9, tube: true })}</g>`;
}
