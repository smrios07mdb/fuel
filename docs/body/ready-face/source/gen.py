#!/usr/bin/env python3
"""Draws the round Ready watch face part three ways. Made-up numbers only.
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
    """A. The cell: dotted membrane, band arc, the word READY."""
    part = (score or 0) / 100
    if tint: dots, fill, text, sub = 'rgba(255,255,255,.4)', tint, '#fff', 'rgba(255,255,255,.75)'
    else: dots, fill, text, sub = '#6A5FB0', (DIM if old or not band else BAND[band][0]), (DIM if old else '#fff'), (DIM if old else MUTED)
    s = f'<circle cx="28" cy="28" r="24.5" fill="none" stroke="{dots}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.1 4.176"/>'
    band_stroke = '#99600A' if tint and old else fill
    if score: s += f'<path d="{arc(24.5, 0, 359.9 * part)}" fill="none" stroke="{band_stroke}" stroke-width="5" stroke-linecap="round"/>'
    return s + num(str(score) if score else '--', 21, 32.5, text) + lab('READY', 7.2, 41.5, sub)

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
    w = 'READY' if old or not score else BAND[band][1]
    return s + lab(w, 8, 52.5, word if not (old or not score) else (DIM if not tint else 'rgba(255,255,255,.7)'))

VERSIONS = [('Today', lambda *a: today(*a, wrist=True)), ('A. The cell', cell), ('B. Tor', tor), ('C. The gauge', gauge)]
STATES = [('Go', (72, 'go', False)), ('Ease off', (48, 'ease', False)), ('Rest', (23, 'rest', False)),
          ('Old score', (64, None, True)), ('No score', (None, None, False))]

def part_svg(draw, state, tint, px):
    return f'<svg width="{px}" height="{px}" viewBox="0 0 56 56">{draw(*state, tint)}</svg>'

# ---- a busy dark face, in points (205 x 251), with our part bottom right
def face(draw, state, tint=None, scale=1.0, label=''):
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
    s += g(102, 208, f'<circle cx="28" cy="28" r="27" fill="{grey}"/><text x="28" y="22" text-anchor="middle" style="font-family:\'DM Sans\';font-weight:700;font-size:11px" fill="{c("#FF453A")}">WED</text>' + num('23', 22, 44, w))
    s += g(152, 200, draw(*state, tint))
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
.pick{outline:4px solid #5B2EFF;outline-offset:6px;border-radius:26px}
"""
def page(name, body):
    pad = 'padding:20px 2px 24px' if name.startswith('4') else ''
    open(f'{OUT}/{name}.html', 'w').write(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><div class="sheet" style="{pad}">{body}</div>')

NOTES = {'Today': 'Solid violet track, no name', 'A. The cell': 'Dotted cell wall, the word READY',
         'B. Tor': 'The whole part is Tor, in the band colour', 'C. The gauge': 'Open ring, the band word at the foot'}
ease = STATES[1][1]
b = '<h1>Ready on your watch face</h1><p>Made-up numbers. A dark face with busy neighbours like yours. Ready is bottom right, here on an Ease off day.</p><div class="row">'
b += ''.join(face(d, ease, None, 1.7, f'{n}<small>{NOTES[n]}</small>') for n, d in VERSIONS)
b += '</div>'
page('1-on-your-face', b)

b = '<h1>Every state, enlarged and small</h1><p>Each box shows the part three times its size, then at the size it has on the face. The last row is a face set to one colour: the watch keeps only that colour and white.</p><table><tr><th></th>'
b += ''.join(f'<th>{n}</th>' for n, _ in VERSIONS) + '</tr>'
rows = [(n, s, None, {'Go': '57 and up', 'Ease off': '37 to 56', 'Rest': 'under 37', 'Old score': "yesterday's, dim", 'No score': 'nothing today'}[n]) for n, s in STATES]
rows += [('One colour', STATES[0][1], TINT, 'face tinted orange'), ('One colour, old', STATES[3][1], TINT, 'dimmer')]
for n, st, tint, sub in rows:
    b += f'<tr><td class="n">{n}<small>{sub}</small></td>'
    for vn, d in VERSIONS:
        dd = d if vn != 'Today' else (lambda *a: today(*a))
        b += f'<td class="c"><div class="tile">{part_svg(dd if tint else d, st, tint, 120)}{part_svg(dd if tint else d, st, tint, 40)}</div></td>'
    b += '</tr>'
page('2-every-state', b + '</table>')

b = '<h1>On a face set to one colour</h1><p>Some faces paint every part in one colour. The band colour is lost there, so the number and the shape must carry it.</p><div class="row">'
b += ''.join(face(d, STATES[0][1], TINT, 1.7, n) for n, d in VERSIONS[1:]) + '</div>'
page('3-one-colour', b)

b = '<h1 style="font-size:26px">About true size</h1><p style="font-size:14px;max-width:400px;margin-bottom:16px">Open this picture full width on your iPhone, held upright: each face is then close to the size of your watch.</p><div style="display:grid;grid-template-columns:186px 186px;gap:18px 14px">'
b += ''.join(face(d, st, None, 186 / 205, n + ', ' + sn) for (n, d), (sn, st) in zip(VERSIONS, [STATES[1], STATES[1], STATES[1], STATES[1]]))
b += ''.join(face(d, st, None, 186 / 205, n + ', ' + sn) for (n, d), (sn, st) in zip(VERSIONS[1:] + [VERSIONS[2]], [STATES[0], STATES[0], STATES[0], STATES[2]]))
page('4-true-size', b.replace('<div class="sheet">', '') + '</div>')
