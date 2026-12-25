#!/usr/bin/env python3
"""Draws the round ATP watch face part three ways. Made-up numbers only.
Use: python3 gen.py FONTS_FOLDER OUT_FOLDER   (writes four pages)
Then: node shot.cjs OUT_FOLDER PICTURES_FOLDER"""
import math, sys
FONTS, OUT = sys.argv[1], sys.argv[2]
LIME, SUN, CORAL, PINK, DIM, INK = '#C6F432', '#FFC736', '#FF6B5E', '#FF9BDD', '#8C84B8', '#14102B'
MUTED, LINE, CARD = '#C3BCE0', '#4B4180', '#221A47'
BAND = {'go': (LIME, 'GO'), 'ease': (SUN, 'EASE'), 'rest': (CORAL, 'REST')}
TINT = '#FF9F0A'
DISP = "font-family:'Bricolage Grotesque';font-weight:800"
MONO = "font-family:'DM Mono';font-weight:500"

def arc(r, a0, a1, cx=28, cy=28):
    """Clockwise arc, angles in degrees from the top."""
    p = lambda a: (cx + r * math.sin(math.radians(a)), cy - r * math.cos(math.radians(a)))
    (x0, y0), (x1, y1) = p(a0), p(a1)
    return f'M{x0:.2f} {y0:.2f}A{r} {r} 0 {1 if a1 - a0 > 180 else 0} 1 {x1:.2f} {y1:.2f}'

def blob(r=26.2, seed=0.6):
    pts = []
    for i in range(72):
        t = 2 * math.pi * i / 72
        rr = r + 1.1 * math.sin(3 * t + seed) + 0.6 * math.sin(5 * t + 2 * seed)
        pts.append(f'{28 + rr * math.cos(t):.2f} {28 + rr * math.sin(t):.2f}')
    return 'M' + 'L'.join(pts) + 'Z'

def num(text, size, y, fill, x=28):
    if len(text) > 2: size *= 0.8
    return f'<text x="{x}" y="{y}" text-anchor="middle" style="{DISP};font-size:{size}px" fill="{fill}">{text}</text>'

def lab(text, size, y, fill, op=1):
    return f'<text x="28" y="{y}" text-anchor="middle" style="{MONO};font-size:{size}px;letter-spacing:.06em" fill="{fill}" opacity="{op}">{text}</text>'

# A state is (score or None, band or None, old). tint is None or the face colour.
def today(score, band, old, tint, wrist=False):
    part = (score or 0) / 100
    if tint: track, fill, text = 'rgba(255,255,255,.25)', (tint if not old else tint + '80'), '#fff'
    else: track, fill, text = ('#3A2FC0' if wrist else CARD), (DIM if old or not band else BAND[band][0]), (DIM if old else '#fff')
    s = f'<circle cx="28" cy="28" r="22" fill="none" stroke="{track}" stroke-width="{6 if tint else 10}"/>'
    if score: s += f'<path d="{arc(22, 0, 359.9 * part)}" fill="none" stroke="{fill}" stroke-width="6"/>'
    return s + num(str(score) if score else '--', 19, 34.6, text)

def cell(score, band, old, tint):
    """A. The cell: dotted membrane, band arc, the word ATP."""
    part = (score or 0) / 100
    if tint: dots, fill, text, sub = 'rgba(255,255,255,.4)', tint, '#fff', 'rgba(255,255,255,.75)'
    else: dots, fill, text, sub = '#6A5FB0', (DIM if old or not band else BAND[band][0]), (DIM if old else '#fff'), (DIM if old else MUTED)
    s = f'<circle cx="28" cy="28" r="24.5" fill="none" stroke="{dots}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.1 4.176"/>'
    band_stroke = '#99600A' if tint and old else fill
    if score: s += f'<path d="{arc(24.5, 0, 359.9 * part)}" fill="none" stroke="{band_stroke}" stroke-width="5" stroke-linecap="round"/>'
    return s + num(str(score) if score else '--', 21, 32.5, text) + lab('ATP', 7.2, 41.5, sub)

def eyes(kind, col, y=14.5):
    if kind == 'open':
        return ''.join(f'<circle cx="{x}" cy="{y}" r="2.5" fill="{col}"/><circle cx="{x + .9}" cy="{y - .9}" r=".8" fill="#fff"/>' for x in (21.5, 34.5))
    if kind == 'half':
        return ''.join(f'<path d="M{x - 2.6} {y}a2.6 2.6 0 0 0 5.2 0z" fill="{col}"/>' for x in (21.5, 34.5))
    return ''.join(f'<path d="M{x - 2.6} {y - .4}q2.6 2.8 5.2 0" fill="none" stroke="{col}" stroke-width="1.5" stroke-linecap="round"/>' for x in (21.5, 34.5))

def tor(score, band, old, tint):
    """B. Tor: the whole part is the cell, in the band colour. The number is ink. There is no word."""
    b = blob()
    if tint:
        s = f'<path d="{b}" fill="{tint}" opacity="{.22 if old or not score else .36}"/>'
        ink, sub = '#fff', 'rgba(255,255,255,.8)'
    elif old or not score:
        s = f'<path d="{b}" fill="#1B1638" stroke="{DIM}" stroke-width="1.4" stroke-dasharray="{"2.2 2.6" if not score else "none"}"/>'
        ink, sub = (DIM if old else MUTED), DIM
    else:
        s = f'<path d="{b}" fill="{BAND[band][0]}"/>'
        ink, sub = INK, INK
    kind = 'shut' if old or not score or band == 'rest' else ('half' if band == 'ease' else 'open')
    s += eyes(kind, ink)
    if kind == 'shut' and (old or not score):
        s += f'<text x="41" y="12" style="{MONO};font-size:6px" fill="{sub}">z</text>'
    return s + num(str(score) if score else '--', 22, 40, ink)

def gauge(score, band, old, tint):
    """C. The gauge: open at the foot like the heart rate variability part, with the band word in the gap."""
    part = (score or 0) / 100
    if tint: track, fill, text, word = 'rgba(255,255,255,.28)', tint, '#fff', tint
    else:
        col = DIM if old or not band else BAND[band][0]
        track, fill, text, word = '#4A4190', col, (DIM if old else '#fff'), col
    s = f'<path d="{arc(24, 225, 495)}" fill="none" stroke="{track}" stroke-width="2.2" stroke-linecap="round"/>'
    if score:
        s += f'<path d="{arc(24, 225, 225 + 270 * part)}" fill="none" stroke="{fill}" stroke-width="6" stroke-linecap="round"/>'.replace(TINT, '#99600A' if old else TINT)
    s += num(str(score) if score else '--', 22, 34, text)
    w = 'ATP' if old or not score else BAND[band][1]
    return s + lab(w, 8, 52.5, word if not (old or not score) else (DIM if not tint else 'rgba(255,255,255,.7)'))

# ---------------- Load: 0 to 21, one decimal. A state is (load or None, aim low, aim high, old).
TOP = 21
UNLIT = '#3B3170'
# A light face: its ground, the unlit part (violet tint) and the muted ink of an old or missing score.
GROUND_LIGHT, UNLIT_LIGHT, MUTED_LIGHT = '#FBF7FF', '#E4DAFF', '#4A4563'
def lnum(text, size, y, fill, stroke=None):
    st = f' stroke="{stroke}" stroke-width="4.6" stroke-linejoin="round" paint-order="stroke"' if stroke else ''
    return f'<text x="28" y="{y}" text-anchor="middle" style="{DISP};font-size:{size}px;letter-spacing:-.02em" fill="{fill}"{st}>{text}</text>'
def ltxt(load): return f'{load:.1f}' if load is not None else '--'
def lcols(old, tint, none=False, light=False):
    """lit, unlit, aim, text. Lime cannot be seen on a light face, so the aim marks there are ink."""
    if tint: return (tint + ('80' if old else '')), 'rgba(255,255,255,.22)', '#fff', '#fff'
    if light: return (DIM, UNLIT_LIGHT, None, MUTED_LIGHT) if old or none else (PINK, UNLIT_LIGHT, INK, INK)
    if old or none: return DIM, '#2C2553', None, DIM if old else MUTED
    return PINK, UNLIT, LIME, '#fff'

def aimed(load, lo, hi, old, count):
    """(marks to draw, marks done, marks over the aim). Under the low end one mark is always left to do, and over the
    high end the last is always past it, even when Load and the aim round to the same count."""
    n = 0 if load is None else count(load)
    if lo is None or old or load is None: return n, n, 0
    if load < lo:
        total = max(count(lo), 1)
        return total, min(n, total - 1), 0
    if load > hi:
        total = max(n, 1)
        return total, total, max(1, total - count(hi))
    return n, n, 0

def ring(load, lo, hi, old, tint, light=False, wrist=False):
    """Today: a solid ring with a wide dark band under it."""
    lit, unlit, _, text = lcols(old, tint, light=light)
    track = 'rgba(255,255,255,.25)' if tint else (unlit if light else '#3A2FC0' if wrist else CARD)
    s = f'<circle cx="28" cy="28" r="22" fill="none" stroke="{track}" stroke-width="{6 if tint else 10}"/>'
    if load: s += f'<path d="{arc(22, 0, 359.9 * load / TOP)}" fill="none" stroke="{lit}" stroke-width="6"/>'
    return s + lnum(ltxt(load), 17, 34, text)

def stack(load, lo, hi, old, tint, light=False):
    """C. The muscle: one striped muscle fibre that fills from the foot, three points of Load a stripe. Lime marks today's aim."""
    lit, unlit, aim, text = lcols(old, tint, load is None, light)
    top, foot, bands = 3.5, 52.5, 7
    h = (foot - top) / bands
    yof = lambda v: foot - (foot - top) * v / TOP
    s = '<defs><clipPath id="CID"><circle cx="28" cy="28" r="26.5"/></clipPath></defs><g clip-path="url(#CID)">'
    for i in range(bands):
        y1, y0 = foot - i * h - .55, foot - (i + 1) * h + .55
        s += f'<rect x="0" y="{y0:.2f}" width="56" height="{y1 - y0:.2f}" fill="{unlit}"/>'
        if load is not None:
            yl = max(y0, min(y1, yof(load)))
            if y1 - yl > .4: s += f'<rect x="0" y="{yl:.2f}" width="56" height="{y1 - yl:.2f}" fill="{lit}"/>'
    s += '</g>'
    if aim and lo and not old and load is not None:
        for x in (.6, 50.6): s += f'<rect x="{x}" y="{yof(hi):.2f}" width="4.8" height="{yof(lo) - yof(hi):.2f}" rx="2.4" fill="{aim}" stroke="{GROUND_LIGHT if light else "#000"}" stroke-width="1"/>'
    return s + lnum(ltxt(load), 18.5, 34.6, '#fff' if tint else text, '#000' if tint else '#fff' if light else INK)

_n = [0]
def uniq(f):
    def g(*a):
        _n[0] += 1
        return f(*a).replace('CID', f'c{_n[0]}')
    return g
stack = uniq(stack)

def pulse(load, lo, hi, old, tint, light=False):
    """D. The pulse: a heartbeat line under the number, because Load is counted from heart rate. Up to four beats. A
    dashed lime beat is still to do for today's aim, and a sun beat is past it."""
    lit, unlit, aim, text = lcols(old, tint, load is None, light)
    total, done, over = aimed(load, lo, hi, old, lambda v: min(4, int(v / TOP * 4 + .5)))
    cy, w = 40, 11.4
    x0 = 28 - w * max(total, 1) / 2
    flat = DIM if (old or load is None) else lit
    def beat(x): return f'M{x:.2f} {cy}h2.6l1.5 -2.2l1.4 2.2l1.3 -12.5l1.9 18l1.3 -5.5h1.4'
    s = f'<path d="M2.5 {cy}H{x0:.2f}M{x0 + w * max(total, 1):.2f} {cy}H53.5" fill="none" stroke="{flat}" stroke-width="2.3" stroke-linecap="round"/>'
    if total == 0: s += f'<path d="M{x0:.2f} {cy}h{w}" fill="none" stroke="{flat}" stroke-width="2.3"/>'
    def line(x, col, width, more=' stroke-linecap="round"'):
        return f'<path d="{beat(x)}" fill="none" stroke="{col}" stroke-width="{width}" stroke-linejoin="round"{more}/>'
    for i in range(total):
        x = x0 + i * w
        if i >= done: s += line(x, aim, 2, ' stroke-dasharray="2 1.4"')
        elif i < done - over: s += line(x, lit, 2.3)
        else:
            if light: s += line(x, INK, 4.2)  # sun alone is too faint on a light face
            s += line(x, '#fff' if tint else SUN, 2.3)
    return s + lnum(ltxt(load), 20.5, 22.6, text)

def bundle(load, lo, hi, old, tint, light=False):
    """E. The bundle: a muscle cut across, 19 round fibres that light from the foot up, under the number so that none
    is ever behind it. Lime rings are the fibres left for today's aim."""
    lit, unlit, aim, text = lcols(old, tint, load is None, light)
    d, r, cy, cells = 6.8, 3.05, 40, []
    for row, cnt in ((-2, 3), (-1, 4), (0, 5), (1, 4), (2, 3)):
        for k in range(cnt): cells.append((28 + (k - (cnt - 1) / 2) * d, cy + row * d * .866))
    cells.sort(key=lambda c: (-c[1], c[0]))
    total, done, _ = aimed(load, lo, hi, old, lambda v: int(v / TOP * 19 + .5))
    s = ''
    for i, (x, y) in enumerate(cells):
        if i < done: s += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{lit}"/>'
        elif i < total: s += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r - .7:.2f}" fill="{unlit}" stroke="{aim}" stroke-width="1.4"/>'
        else: s += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{unlit}"/>'
    return s + lnum(ltxt(load), 20.5, 22.6, text)

VERSIONS = [('Today', lambda *a: ring(*a, wrist=True)), ('C. The muscle', stack), ('D. The pulse', pulse), ('E. The bundle', bundle)]
NOTES = {'Today': 'Solid ring on a wide dark band', 'C. The muscle': 'A striped muscle that fills from the foot',
         'D. The pulse': 'A heartbeat line: Load is counted from heart rate', 'E. The bundle': 'A muscle cut across: 19 fibres light up'}
AIM = (11.5, 14.5)
STATES = [('Early in the day', (4.2, *AIM, False)), ('Still under your aim', (9.8, *AIM, False)), ('In your aim', (12.6, *AIM, False)),
          ('Over your aim', (17.3, *AIM, False)), ('Old score', (9.2, None, None, True)), ('No score', (None, None, None, False))]
SUBS = ['morning', 'lime shows what is left', 'aim 11.5 to 14.5', 'a hard day', "yesterday's, dim", 'nothing today']

def part_svg(draw, state, tint, px, light=False):
    return f'<svg width="{px}" height="{px}" viewBox="0 0 56 56">{draw(*state, tint, light)}</svg>'

# ---- a busy dark face, in points (205 x 251), with our part bottom right
def face(draw, state, tint=None, scale=1.0, label='', torstate=(72, 'go', False)):
    c = (lambda col: tint) if tint else (lambda col: col)
    grey = 'rgba(255,255,255,.13)' if not tint else tint + '38'
    w = '#fff'
    s = f'<svg width="{205 * scale:.0f}" height="{251 * scale:.0f}" viewBox="0 0 205 251"><rect width="205" height="251" rx="50" fill="#000"/>'
    # edge marks and the two edge gauges
    for i in range(34):
        y = 48 + i * 4.7
        for x, d in ((9, 1), (196, -1)):
            long = i % 8 == 0
            s += f'<rect x="{x - (3 if long and d < 0 else 0)}" y="{y}" width="{6 if long else 3}" height="1.1" fill="{w}" opacity=".7"/>'
    s += f'<rect x="7" y="138" width="6" height="46" rx="3" fill="{c("#2F8CFF")}"/><rect x="192" y="86" width="6" height="56" rx="3" fill="{c("#7A5CFF")}"/>'
    s += f'<path id="tr" d="M150 16 Q188 22 197 60" fill="none"/><text style="{MONO};font-size:6.5px" fill="{w}" opacity=".85"><textPath href="#tr" startOffset="8">TRAINING</textPath></text>'
    s += f'<path id="ab" d="M136 244 Q186 240 200 196" fill="none"/><text style="font-family:\'DM Sans\';font-weight:700;font-size:7px" fill="{c("#9A6BFF")}"><textPath href="#ab" startOffset="22">ABOVE</textPath></text>'
    s += f'<path id="fv" d="M10 200 Q20 240 66 245" fill="none"/><text style="font-family:\'DM Sans\';font-weight:700;font-size:7px" fill="{c("#3DDBCB")}"><textPath href="#fv" startOffset="14">STEADY</textPath></text>'
    def g(cx, cy, inner): return f'<g transform="translate({cx - 20} {cy - 20}) scale({40 / 56})">{inner}</g>'
    # neighbours
    s += g(50, 52, f'<path d="{arc(23, 225, 330)}" fill="none" stroke="{c("#FF9F0A")}" stroke-width="5" stroke-linecap="round"/><path d="{arc(23, 338, 495)}" fill="none" stroke="{c("#FF453A")}" stroke-width="5" stroke-linecap="round"/>' + num('18', 21, 33, w) + f'<text x="19" y="48" text-anchor="middle" style="font-family:\'DM Sans\';font-weight:700;font-size:8px" fill="{c("#FF9F0A")}">14</text><text x="37" y="48" text-anchor="middle" style="font-family:\'DM Sans\';font-weight:700;font-size:8px" fill="{c("#FF453A")}">21</text>')
    s += g(102, 44, f'<circle cx="28" cy="28" r="23" fill="none" stroke="{c("#1F6B2A")}" stroke-width="5"/><path d="{arc(23, 0, 150)}" fill="none" stroke="{c("#5DE06A")}" stroke-width="5" stroke-linecap="round"/>' + num('45', 20, 35, w))
    s += g(154, 52, f'<circle cx="28" cy="28" r="27" fill="{grey}"/><path d="M17 22l8-8 6 4 8 0 0 5-22 0z" fill="{c("#9A6BFF")}"/>' + num('120', 19, 43, w))
    s += g(52, 200, ''.join(f'<circle cx="28" cy="28" r="{r}" fill="none" stroke="{c(col)}" stroke-width="5.4" opacity=".3"/><path d="{arc(r, 0, a)}" fill="none" stroke="{c(col)}" stroke-width="5.4" stroke-linecap="round"/>' for r, col, a in ((24, '#FF375F', 250), (17.6, '#A6FF00', 200), (11.2, '#40E0FF', 300))))
    s += g(102, 208, draw(*state, tint))
    s += g(152, 200, tor(*torstate, tint))
    # time and the calendar strip
    s += f'<text x="100" y="121" text-anchor="middle" style="font-family:\'DM Sans\';font-weight:500;font-size:46px;letter-spacing:-.03em" fill="{w}">10:09<tspan fill="{c("#2F8CFF")}">:30</tspan></text>'
    s += f'<text x="28" y="141" style="font-family:\'DM Sans\';font-weight:700;font-size:11.5px" fill="{w}">11:00AM Lunch with Ana</text>'
    for i in range(13):
        x = 30 + i * 12.2
        s += f'<rect x="{x}" y="147" width=".8" height="{24 if i % 4 == 0 else 17}" fill="{w}" opacity=".55"/>'
        if i % 4 == 0: s += f'<text x="{x + 2}" y="172" style="font-family:\'DM Sans\';font-weight:700;font-size:6.5px" fill="{w}" opacity=".8">{("10 AM", "11 AM", "12 PM", "1")[i // 4]}</text>'
    s += f'<rect x="44" y="146" width="1.6" height="22" rx=".8" fill="{c("#FF453A")}"/><rect x="50" y="150" width="6" height="11" rx="3" fill="{w}" opacity=".85"/>'
    return f'<figure>{s}</svg>' + (f'<figcaption>{label}</figcaption>' if label else '') + '</figure>'

CSS = ''.join(f"@font-face{{font-family:'{fam}';font-weight:{wt};src:url('file://{FONTS}/{f}')}}" for fam, wt, f in (
    ('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800.woff2'), ('DM Mono', 500, 'dm-mono-latin-500.woff2'),
    ('DM Sans', 400, 'dm-sans-latin-400.woff2'), ('DM Sans', 500, 'dm-sans-latin-500.woff2'), ('DM Sans', 700, 'dm-sans-latin-700.woff2'))) + """
body{margin:0;background:#EDE5FA;color:#14102B;font-family:'DM Sans';width:max-content}
.sheet{padding:44px 48px 48px}
h1{font-family:'Bricolage Grotesque';font-weight:800;font-size:38px;margin:0 0 6px;letter-spacing:-.02em}
p{font-size:17px;color:#4A4563;margin:0 0 26px;max-width:1100px}
h2{font-family:'DM Sans';font-weight:700;font-size:19px;margin:30px 0 14px}
.row{display:flex;gap:28px;align-items:flex-start}
figure{margin:0;text-align:center}figcaption{font-weight:700;font-size:16px;margin-top:10px}
figcaption small{display:block;font-weight:400;font-size:14px;color:#4A4563;margin-top:2px}
table{border-collapse:separate;border-spacing:0 10px}th{font-size:16px;text-align:center;padding:0 0 4px}
td.n{font-weight:700;font-size:16px;padding-right:22px;white-space:nowrap}td.n small{display:block;font-weight:400;color:#4A4563;font-size:13px}
td.c{padding:0 14px}.tile{background:#000;border-radius:22px;padding:14px 18px;display:flex;gap:16px;align-items:center;justify-content:center}
.tile.light{background:#FBF7FF}
.pick{outline:4px solid #5B2EFF;outline-offset:6px;border-radius:26px}
"""
def page(name, body):
    pad = 'padding:20px 2px 24px' if name.startswith('4') else ''
    open(f'{OUT}/{name}.html', 'w').write(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><div class="sheet" style="{pad}">{body}</div>')

mid = STATES[2][1]
b = '<h1>Load on your watch face</h1><p>Made-up numbers. Load sits bottom middle, beside Tor. Here Load is 12.6, inside today&#39;s aim of 11.5 to 14.5.</p><div class="row">'
b += ''.join(face(d, mid, None, 1.7, f'{n}<small>{NOTES[n]}</small>') for n, d in VERSIONS) + '</div>'
page('1-on-your-face', b)

b = '<h1>Through a day, enlarged and small</h1><p>The Load part changes its look each day: the muscle, the pulse, the bundle. Each box shows the part three times its size, then at the size it has on the face. Lime marks today&#39;s aim, and ink does on a light face. The last rows are a face set to one colour, then a light face.</p><table><tr><th></th>'
b += ''.join(f'<th>{n}</th>' for n, _ in VERSIONS) + '</tr>'
rows = [(n, s, None, sub, False) for (n, s), sub in zip(STATES, SUBS)] + [('One colour', STATES[2][1], TINT, 'face tinted orange', False)]
rows += [('Light face', STATES[i][1], None, sub, True) for i, sub in ((1, 'under your aim'), (3, 'over your aim'), (4, 'old score'))]
for n, st, tint, sub, light in rows:
    b += f'<tr><td class="n">{n}<small>{sub}</small></td>'
    for vn, d in VERSIONS:
        dd = d if vn != 'Today' else ring
        b += f'<td class="c"><div class="tile{" light" if light else ""}">{part_svg(dd, st, tint, 120, light)}{part_svg(dd, st, tint, 40, light)}</div></td>'
    b += '</tr>'
page('2-every-state', b + '</table>')

b = '<h1 style="font-size:26px">About true size</h1><p style="font-size:14px;max-width:400px;margin-bottom:16px">Open this picture full width on your iPhone, held upright: each face is then close to the size of your watch.</p><div style="display:grid;grid-template-columns:186px 186px;gap:18px 14px">'
b += ''.join(face(d, mid, None, 186 / 205, n) for n, d in VERSIONS)
b += ''.join(face(d, STATES[1][1], None, 186 / 205, n + ', under aim', (48, 'ease', False)) for n, d in VERSIONS[1:])
b += face(pulse, STATES[3][1], None, 186 / 205, 'D. The pulse, over aim', (23, 'rest', False))
page('3-true-size', b + '</div>')
