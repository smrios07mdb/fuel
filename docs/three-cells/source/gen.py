# Draws docs/three-cells: three families of cells for Sleep, ATP and Load, beside today's icons. Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/gen.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells   (needs Playwright)
# It reuses docs/cell-looks/source/heart.py and what that loads: today's bean and heart, Tor, the widgets and the pages.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
def load(name, path, *argv):
    keep = sys.argv; sys.argv = ['gen.py', *argv]
    spec = importlib.util.spec_from_file_location(name, os.path.join(REPO, 'docs', *path)); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); sys.argv = keep
    return m
H = load('heartgen', ('cell-looks', 'source', 'heart.py'), REPO, tempfile.mkdtemp())
C, T = H.C, H.T
INK, PINK, LIME, CORAL, DISP, DIM = T.INK, T.PINK, T.LIME, T.CORAL, T.DISP, C.DIM
AIM, TOP = (11.5, 14.5), 21.0       # the made-up aim of the pictures, and the end of the Load scale
svg = C.svg

# ---------- what the new cells share, in a box of 56 ----------
# The colours of today's bean and heart on each ground. limb: arms, weights and the nightcap's line. cap: the nightcap.
GROUND = {g: dict(p, limb=l, cap=c) for (g, p), l, c in zip(H.GROUND.items(), (INK, INK, '#fff', 'rgba(255,255,255,.85)'), ('#fff', '#fff', '#fff', 'rgba(255,255,255,.85)'))}
OLD = C.OLD
_n = [0]
def key():
    _n[0] += 1; return 'c%d' % _n[0]
def paint(ground, old): return dict(GROUND[ground], one=ground == 'tint', **(OLD.get(ground, {}) if old else {}))
def solid(d, p, rects, tf=''):
    """One solid shape: what is not lit, then the lit parts, then the ink line round it. rects: (x, y, w, h, colour)."""
    k = key(); path = '<path d="%s"%s' % (d, ' transform="%s"' % tf if tf else '')
    s = '<defs><clipPath id="%s">%s/></clipPath></defs><g clip-path="url(#%s)"><rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % (k, path, k, p['un'])
    s += ''.join('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" fill="%s"/>' % r for r in rects) + '</g>'
    if p['edge']: s += '%s fill="none" stroke="%s" stroke-width="1.700" stroke-linejoin="round"/>' % (path, p['edge'])
    return s
def number(t, x, y, size, p):
    return '<text x="%s" y="%s" text-anchor="middle" style="%s;font-size:%spx;letter-spacing:-.03em" fill="%s" stroke="%s" stroke-width="%.1f" stroke-linejoin="round" paint-order="stroke">%s</text>' % (x, y, DISP, size, p['num'], p['out'], size * .24, t)
def eyes(kind, xs, y, p):
    """shut: asleep. open: at work. happy: Load is inside the aim. strain: Load is over it. White with an ink line, as the number is."""
    s = ''
    for i, x in enumerate(xs):
        if kind == 'open':
            s += '<circle cx="%s" cy="%s" r="2.900" fill="%s" stroke="%s" stroke-width="1.100"/><circle cx="%s" cy="%s" r=".850" fill="%s"/>' % (x, y, p['out'], p['num'], x + .9, y - .9, p['num'])
            continue
        d = {'shut': 'M%s %sq2.800 3.200 5.600 0' % (x - 2.8, y - .6), 'happy': 'M%s %sq2.800 -3.800 5.600 0' % (x - 2.8, y + 1.6),
             'strain': 'M%s %sl%s 2.400l%s 2.400' % (x + (2.2 if i else -2.2), y - 2.4, -4.4 if i else 4.4, 4.4 if i else -4.4)}[kind]
        s += ''.join('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (d, c, w) for c, w in ((p['out'], 4), (p['num'], 1.7)))
    return s
def cap(p, x, y, turn):
    """The nightcap. Only Sleep wears it, in every state, and it stands out of the shape, so it shows in one colour too."""
    st = ' stroke="%s" stroke-width="1.500" stroke-linejoin="round"' % p['edge'] if p['edge'] else ''
    return ('<g transform="translate(%s %s) rotate(%s)"><path d="M-9 0C-8.500 -9 0 -13.500 6.500 -11.500C11.500 -10 14.500 -6.500 15.500 -3L11.500 -2.500C10 -5 8.500 -6 6.500 -5.500C8 -4 8.700 -2 9 0Z" fill="%s"%s/>'
            '<rect x="-11" y="-2.200" width="22" height="4.600" rx="2.300" fill="%s"%s/><circle cx="14.300" cy="-1.200" r="3.200" fill="%s"%s/></g>') % (x, y, turn, p['cap'], st, p['cap'], st, p['cap'], st)
def drop(p, x, y):
    return '<path d="M%s %sc-2.200 3 -2.700 4.400 -2.700 5.500a2.700 2.700 0 0 0 5.400 0c0 -1.100 -.500 -2.500 -2.700 -5.500z" fill="%s" stroke="%s" stroke-width="1.200" stroke-linejoin="round"/>' % (x, y, p['num'], p['limb'] if p['edge'] is None else p['out'])
def asleep(d, v, ground, old, x0, x1, face, cap_at, tf=''):
    """Sleep, in any family: lit from the left end to v parts of 100, eyes shut, the nightcap, the number."""
    p = paint(ground, old); ex, ey, ny, size = face
    lit = [(x0, -10, (x1 - x0) * v / 100, 76, p['lit'])] if v else []
    t = '--' if v is None else str(v)
    return solid(d, p, lit, tf) + cap(p, *cap_at) + eyes('shut', ex, ey, p) + number(t, sum(ex) / 2, ny, size * (.82 if len(t) > 2 else 1), p)
def mood(v, aim, old):
    if old or v is None or not aim or round(v, 1) < aim[0]: return 'open'
    return 'strain' if round(v, 1) > aim[1] else 'happy'
def atwork(d, v, ground, aim, old, foot, high, face, tf='', back='', front='', sweat=None, small=False):
    """Load, in any family: lit from the foot up to v of 21, red over the aim, the aim as two marks on the wall."""
    p = paint(ground, old); aim = None if old or v is None else aim; ex, ey, ny, size = face
    y = lambda x: foot - (foot - high) * min(x, TOP) / TOP
    rects = [(-10, y(v), 76, 80, p['lit'])] if v else []
    over = bool(v and aim and round(v, 1) > aim[1])
    if over:
        rects.append((-10, y(v), 76, y(aim[1]) - y(v), p['over']))
        if ground == 'tint': rects.append((-10, y(aim[1]) - .8, 76, 1.6, 'rgba(0,0,0,.55)'))   # in one colour a gap marks the top of the aim
    s = back(p) if back else ''
    s += solid(d, p, rects, tf)
    if aim:
        k = key(); path = '<path d="%s"%s fill="none" stroke-linejoin="round"' % (d, ' transform="%s"' % tf if tf else '')
        s += '<defs><clipPath id="%s"><rect x="-10" y="%.2f" width="76" height="%.2f"/></clipPath></defs><g clip-path="url(#%s)">' % (k, y(aim[1]), y(aim[0]) - y(aim[1]), k)
        if p['edge']: s += '%s stroke="%s" stroke-width="5.800"/>' % (path, p['edge'])
        s += '%s stroke="%s" stroke-width="3.200"/></g>' % (path, p['aim'])
    if front: s += front(p)
    if over and sweat and not small: s += drop(p, *sweat)
    t = '--' if v is None else '%.1f' % v
    return s + eyes(mood(v, aim, old), ex, ey, p) + number(t, sum(ex) / 2, ny, size, p)

# ---------- A. One Tor, three poses ----------
BLOB = T.BLOB
shrink = lambda k, cy: 'translate(28 %s) scale(%s) translate(-28 -28)' % (cy, k)
def a_sleep(v, ground='violet', old=False, small=False):
    return asleep(BLOB, v, ground, old, 5.4, 50.6, ((22.5, 33.5), 22, 43.5, 19), (25, 10.8, -8), shrink(.86, 31))
def a_arms(p):
    """Tor's own arms, as when he flexes, with a dumbbell in each fist."""
    k = .74; line = 'fill="none" stroke="%s" stroke-width="%.2f" stroke-linecap="round"' % (p['limb'], 2 / k)
    s = '<path d="M5.500 36c-8 0-11-8-7.500-15M50.500 36c8 0 11-8 7.500-15" transform="%s" %s/>' % (shrink(k, 31), line)
    for fx in (5.4, 50.6):
        fy = 24.3
        s += '<path d="M%s %sh10" stroke="%s" stroke-width="2.400" stroke-linecap="round"/>' % (fx - 5, fy, p['limb'])
        s += ''.join('<rect x="%s" y="%s" width="3.400" height="10.400" rx="1.200" fill="%s"/>' % (x, fy - 5.2, p['limb']) for x in (fx - 5.6, fx + 2.2))
    return s
def a_load(v, ground='violet', aim=AIM, old=False, small=False):
    return atwork(BLOB, v, ground, aim, old, 50.4, 11.6, ((23.2, 32.8), 21.5, 41, 14.5), shrink(.74, 31), back=a_arms, sweat=(44, 3), small=small)

# ---------- B. Three siblings, each with a shape of its own ----------
def bean(a=26.5, b=19.5, n=2.6, bend=3.4, cy=30):
    pts = []
    for i in range(96):
        t = 2 * math.pi * i / 96; c, s = math.cos(t), math.sin(t)
        x = math.copysign(a * abs(c) ** (2 / n), c); y = math.copysign(b * abs(s) ** (2 / n), s)
        pts.append('%.2f %.2f' % (28 + x, cy + y + bend * ((x / a) ** 2 - .4)))
    return 'M' + 'L'.join(pts) + 'Z'
BEAN = bean()
def b_sleep(v, ground='violet', old=False, small=False):
    return asleep(BEAN, v, ground, old, 1.6, 54.4, ((21.5, 34.5), 22.5, 44, 20), (19.5, 12.2, -16), 'rotate(-7 28 30)')
LIFTER = 'M28 54.500C16 54.500 8 47.500 7 36.500C6 27.500 8.500 20 14.500 17C18.500 15 23 14.500 28 14.500C33 14.500 37.500 15 41.500 17C47.500 20 50 27.500 49 36.500C48 47.500 40 54.500 28 54.500Z'
def b_bar(p):
    """A barbell held overhead."""
    s = '<path d="M13.500 19.500L10.500 7.500M42.500 19.500L45.500 7.500" fill="none" stroke="%s" stroke-width="2.200" stroke-linecap="round"/>' % p['limb']
    s += '<path d="M2 7h52" stroke="%s" stroke-width="2.200" stroke-linecap="round"/>' % p['limb']
    s += ''.join('<rect x="%s" y="1.200" width="4.400" height="11.600" rx="1.400" fill="%s"/>' % (x, p['limb']) for x in (3.2, 48.4))
    return s + ''.join('<circle cx="%s" cy="7.200" r="2.800" fill="%s" stroke="%s" stroke-width="1.500"/>' % (x, p['un'], p['limb']) for x in (10.5, 45.5))
def b_load(v, ground='violet', aim=AIM, old=False, small=False):
    return atwork(LIFTER, v, ground, aim, old, 54.5, 14.5, ((21.5, 34.5), 25.5, 45.5, 17), back=b_bar, sweat=(52, 16.5), small=small)

# ---------- C. Real cells: a nerve cell asleep, a muscle cell at work ----------
def nerve(cx=26.5, cy=30, r0=16):
    """A cell body with five short branches and one long one, the axon, down to the right."""
    arms = ((-152, 9.5, .14), (-33, 10, .14), (12, 7, .13), (56, 16, .11), (118, 9, .14), (174, 8, .14))
    pts = []
    for i in range(240):
        t = 2 * math.pi * i / 240 - math.pi
        r = r0 + sum(h * math.exp(-(math.remainder(t - math.radians(a), 2 * math.pi) / w) ** 2) for a, h, w in arms)
        pts.append('%.2f %.2f' % (cx + r * math.cos(t), cy + r * math.sin(t)))
    return 'M' + 'L'.join(pts) + 'Z'
NERVE = nerve()
def c_sleep(v, ground='violet', old=False, small=False):
    return asleep(NERVE, v, ground, old, 3, 50, ((21, 32), 25, 43, 17), (24.5, 14.6, -8))
FIBRE = 'M28 2C31 2 33.500 4 36 7C43.500 15 48.500 22 48.500 29.500C48.500 37 43.500 44.500 36 51.500C33.500 54 31 55.500 28 55.500C25 55.500 22.500 54 20 51.500C12.500 44.500 7.500 37 7.500 29.500C7.500 22 12.500 15 20 7C22.500 4 25 2 28 2Z'
def c_stripes(p):
    """The stripes of a muscle cell: whole at its two ends, short at the wall beside the face and the number.
    None in one colour: there the gap at the top of the aim would read as one more of them."""
    if p['one']: return ''
    k = key(); d = ''.join('M0 %sH%sM%s %sH56' % (y, 28 - g, 28 + g, y) for y in range(7, 54, 5) for g in ((16.5 if 13 < y < 46 else 0),))
    return '<defs><clipPath id="%s"><path d="%s"/></clipPath></defs><path d="%s" clip-path="url(#%s)" fill="none" stroke="%s" stroke-width="1.300"/>' % (k, FIBRE, d, k, p['ink'])
def c_load(v, ground='violet', aim=AIM, old=False, small=False):
    return atwork(FIBRE, v, ground, aim, old, 55, 1.5, ((22.5, 33.5), 20.5, 40, 15.5), front=c_stripes, sweat=(49.5, 6), small=small)

# ---------- the families ----------
FAM = {'A': ('One Tor, three poses', 'Tor in a nightcap, Tor as he is, Tor with dumbbells', a_sleep, a_load),
       'B': ('Three siblings', 'A bean asleep, Tor, a broad cell under a barbell', b_sleep, b_load),
       'C': ('Real cells', 'A nerve cell asleep, Tor, a striped muscle cell', c_sleep, c_load)}
SMALL = 44                          # under this width the sweat drop is left out
def sleep(f, v, px, ground='violet', old=False):
    return C.sleep(v, px, ground, old) if f == 'now' else svg(px, FAM[f][2](v, ground, old, px < SMALL))
def loadp(f, v, px, ground='violet', aim=AIM, old=False):
    return H.hp(v, px, ground, aim, old) if f == 'now' else svg(px, FAM[f][3](v, ground, aim, old, px < SMALL))
MODE = {'violet': 'ink', 'light': 'ink', 'black': 'flat', 'tint': 'tint'}
def tor(n, band, px, ground='violet', old=False, spark=False, arms=False):
    """Tor as he is today. spark: the watch's top range, as apple/FuelCore's Tor.swift places the two sparks."""
    s = T.tor(n, band, px, MODE[ground], arms=arms, line=2 if px > 70 else 1.7, old=old)
    if spark:
        pts = lambda x, y, reach, waist: ' '.join('%.2f,%.2f' % (x + (reach if i % 2 == 0 else waist) * math.sin(math.pi / 4 * i), y - (reach if i % 2 == 0 else waist) * math.cos(math.pi / 4 * i)) for i in range(8))
        s = s.replace('</svg>', ''.join('<polygon points="%s" fill="%s"/>' % (pts(*a), '#fff' if ground == 'tint' else INK) for a in ((41.5, 12, 3.6, 1), (14, 11.5, 2.4, .8))) + '</svg>')
    return s
# ---------- in place ----------
BG, sec, frag, wz = C.BG, T.sec, T.frag, T.wz
MU = '#4A4563'
def tile(x, g, h=92, w=None):
    return '<div style="%s;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:center;gap:%dpx">%s</div>' % ('flex:none;width:%dpx' % w if w else 'flex:1', h, BG[g], h // 9, x)
def tiles(items, h=92):
    """items: (drawing, ground, words under it)"""
    return ('<div style="display:flex;gap:10px">%s</div><div style="display:flex;gap:10px;font-size:14px;color:#4A4563;margin:4px 0 12px;text-align:center">%s</div>'
            % (''.join(tile(x, g, h) for x, g, _ in items), ''.join('<span style="flex:1">%s</span>' % t for *_, t in items)))
def trio(f, px, g, ld=12.6, aim=AIM, sv=84, r='72', band='go'):
    return sleep(f, sv, px, g) + tor(r, band, px, g) + loadp(f, ld, px, g, aim)

def wbody(f, light=True, ld=12.6, aim=AIM, band='go', now=58, morning=72, spark=False, old=False, none=False):
    """The watch's Body screen as built: the names, the three drawings, the aim, this morning's ATP, two readings."""
    g = 'light' if light else 'black'; mu = MU if light else '#C3BCE0'
    col = lambda n, x: '<div style="width:61px;display:flex;flex-direction:column;align-items:center"><div style="font-size:14px;line-height:1.2;color:%s;margin-bottom:3px">%s</div><div style="height:58px;display:flex;align-items:center">%s</div></div>' % (mu, n, x)
    three = (col('Sleep', sleep(f, None if none else 84, 57, g, old)) + col('ATP', tor(None if none else str(now), None if none else band, 57, g, old, spark))
             + col('Load', loadp(f, None if none else ld, 57, g, aim, old)))
    box = lambda n, v: '<div style="flex:1;background:%s;border:%s;border-radius:12px;padding:5px 9px;font-size:14px;line-height:1.2"><b style="color:%s">%s</b><div class="d" style="font-size:17px">%s</div></div>' % ('#fff' if light else '#221A47', '2px solid #14102B' if light else '1px solid #4B4180', mu, n, v)
    words = ('<div style="font-size:16px;line-height:1.2;margin-top:8px">No scores yet</div>' if none else
             '<div style="font-size:16px;line-height:1.2;margin-top:8px">Aim <b>%g to %g</b></div><div style="font-size:16px;font-weight:700;line-height:1.2;margin-top:6px">%s</div>' % (*aim, 'From yesterday' if old else 'This morning %d' % morning))
    return T.wframe('<div style="display:flex;justify-content:space-between;margin-top:5px">%s</div>%s<div style="display:flex;gap:6px;margin-top:8px">%s%s</div>' % (three, words, box('HRV', 62), box('Rest HR', 51)), light)
two = T.two

def today(f, ld=12.6, aim=AIM, band='go', r='72', sv=84, btn='Start workout'):
    """The cell at the top of Today as built: names above, a bar under Sleep and under Load."""
    inside = aim[0] <= ld <= aim[1]
    bar = lambda x: '<div style="position:relative;width:92px;height:10px;background:#fff;border:2px solid #14102B;border-radius:6px;margin-top:8px">%s</div>' % x
    sbar = bar('<div style="position:absolute;left:0;top:0;bottom:0;width:%d%%;background:%s;border-radius:4px"></div>' % (sv, PINK))
    lbar = bar('<div style="position:absolute;left:%.1f%%;width:%.1f%%;top:0;bottom:0;background:%s"></div><div style="position:absolute;left:calc(%.1f%% - 4px);top:-6px;width:5px;height:18px;background:#fff;border:2px solid #14102B;border-radius:3px"></div>'
               % (aim[0] / .21, (aim[1] - aim[0]) / .21, LIME, min(ld, 21) / .21))
    one = lambda n, d, under: '<div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="font-weight:700">%s &rsaquo;</div><div style="height:104px;display:flex;align-items:center;justify-content:center">%s</div>%s</div>' % (n, d, under)
    foot = lambda b, t: b + '<div style="margin-top:4px;white-space:nowrap">%s</div>' % t
    d = (one('Sleep', sleep(f, sv, 96), foot(sbar, '7:42 of 8:00')) + one('ATP', tor(r, band, 96, arms=inside and band != 'rest' and f != 'A'), '')
         + one('Load', loadp(f, ld, 96, aim=aim), foot(lbar, 'aim %g&ndash;%g' % aim)))
    return frag('<div class="cell"><div class="dials">%s</div>%s</div>' % (d, '<div class="pill lime full" style="margin-top:16px">%s</div>' % btn if btn else ''))

def face(f, ld=12.6):
    """A watch face: the rectangle, then the round ATP and Load parts beside another app's."""
    page = T.face(); ring = T.wdial(11.3 / 21, PINK, '11.3', False).replace('width="56" height="56"', 'width="52" height="52"')
    assert ring in page
    return page.replace(ring, loadp(f, ld, 52, 'black')).replace('11.3', '%.1f' % ld)
def large(f):
    """The large widget, with this family's Sleep and Load. In A Tor does not flex: the Tor with the dumbbells says it."""
    keep = C.sleep, C.loadp, T.WS['done']
    if f == 'A': T.WS['done'] = T.WS['done'][:4] + (False,)
    C.sleep = lambda v, px, ground='violet', old=False: sleep(f, v, px, ground, old)
    C.loadp = lambda look, v, px, ground='violet', aim=AIM, old=False: loadp(f, v, px, ground, aim, old)
    try: return C.large('x')
    finally: C.sleep, C.loadp, T.WS['done'] = keep
circ = H.circ
lockrow = lambda f, ld=12.6: H.photo(H.CLOCK + circ(tor('72', 'go', 66, 'tint')) + circ(loadp(f, ld, 60, 'tint')))
dark = lambda items: (T.dark('<div style="display:flex;gap:10px">%s</div>' % ''.join(circ(x) for x, _ in items))
                      + '<div style="display:flex;gap:10px;font-size:14px;color:#4A4563;margin:4px 0 12px 16px">%s</div>' % ''.join('<span style="width:76px;text-align:center">%s</span>' % t for _, t in items))

# ---------- pages ----------
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
NOW = ('Today', 'A pink mitochondrion, Tor, a heart')
names = lambda f: NOW if f == 'now' else FAM[f][:2]
title = lambda f: 'Today' if f == 'now' else '%s. %s' % (f, FAM[f][0])

# 0. Every family beside today's icons, on one sheet
def allrow(f):
    name, idea = names(f)
    lab = '<div style="flex:none;width:170px"><div class="d" style="font-size:24px;line-height:1.05">%s</div><div style="color:#4A4563;margin-top:4px">%s</div></div>' % (title(f), idea)
    stack = lambda *x: '<div style="flex:none;display:flex;flex-direction:column;gap:8px">%s</div>' % ''.join(x)
    return ('<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">%s%s%s%s%s%s</div>' % (
        lab, tile(trio(f, 100, 'light'), 'light', 132, 356), tile(loadp(f, 4.2, 100, 'light') + loadp(f, 17.3, 100, 'light'), 'light', 132, 236),
        tile(trio(f, 96, 'violet'), 'violet', 132, 340), stack(tile(trio(f, 57, 'light'), 'light', 62, 200), tile(trio(f, 57, 'black'), 'black', 62, 200)),
        tile(''.join('<div style="display:flex;gap:8px">%s</div>' % ''.join(circ(x) for x in (sleep(f, 84, 60, 'tint'), tor('72', 'go', 66, 'tint'), loadp(f, 12.6, 60, 'tint'), loadp(f, 17.3, 60, 'tint'))) for _ in (0,)), 'tint', 132, 360)))
HEAD = '<div style="display:flex;gap:12px;font-weight:700;margin-bottom:6px">%s</div>' % ''.join('<div style="flex:none;width:%dpx">%s</div>' % (w, t) for w, t in (
    (170, ''), (356, 'Enlarged, Light: Sleep 84, ATP 72, Load 12.6 inside the aim'), (236, 'Load low, and over the aim'), (340, 'iPhone Today, real size'), (200, 'Watch, real size: Light, Black'), (360, 'One colour, Lock Screen size: Load inside, then over')))
open(os.path.join(OUT, '0-all-families.html'), 'w').write(
    '<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:1760px"><h2>Three families of cells for Sleep, ATP and Load</h2>'
    '<p>Today&rsquo;s icons first, then the three to pick from. In all of them the number is inside, pink is the score, the lime marks are today&rsquo;s aim for Load, and Load over the aim is red. Made-up numbers.</p>%s%s</div></body>'
    % (T.CSS, HEAD, ''.join(allrow(f) for f in ('now', 'A', 'B', 'C'))))

# 1 to 3. One sheet a family
LEAD = {'A': 'One character for all three. Tor wears a nightcap for Sleep and curls two dumbbells for Load. The middle Tor is as he is today.',
        'B': 'Three cells of one kind, each with its own outline: a bean lying down, Tor, and a broad cell pressing a barbell. Tor is as he is today.',
        'C': 'Real cell types. Sleep is a nerve cell, because sleep is the brain&rsquo;s. Load is a muscle cell with its stripes, because Load is muscle at work. Tor is as he is today.'}
REST = (0, 10.5)
def family(i, f):
    S = lambda v, px=68, g='light', old=False: sleep(f, v, px, g, old)
    L = lambda v, px=68, g='light', aim=AIM, old=False: loadp(f, v, px, g, aim, old)
    body = (sec('Enlarged, Light', 'Sleep 84, ATP 72, Load 12.6 inside the aim of 11.5 to 14.5', tiles([(S(84, 96), 'light', 'Sleep'), (tor('72', 'go', 96, 'light'), 'light', 'ATP'), (L(12.6, 96), 'light', 'Load')], 124))
            + sec('Load through a day', 'The face says it too: eyes open under the aim, happy inside it, shut tight over it',
                  tiles([(L(v), 'light', t) for v, t in ((4.2, 'Low'), (12.6, 'Inside'), (15.4, 'Just over'), (20.9, 'Far over'))])
                  + tiles([(L(2.4, aim=REST), 'light', 'Rest day, low'), (L(12.2, aim=REST), 'light', 'Rest day, over'), (L(9.2, old=True), 'light', 'Old'), (L(None), 'light', 'No number')]))
            + sec('Sleep through the scores', 'Pink runs from the left. The eyes are always shut', tiles([(S(v), 'light', t) for v, t in ((100, 'Full'), (84, 'Good'), (48, 'Poor'), (None, 'No number'))]))
            + sec('Sleep is never a sleeping Tor', 'Only Sleep wears the nightcap. Only Tor has the z, the dashed line and coral',
                  tiles([(S(48), 'light', 'Sleep, poor'), (S(84, old=True), 'light', 'Sleep, old'), (S(None), 'light', 'Sleep, none')])
                  + tiles([(tor('8', 'rest', 68, 'light'), 'light', 'Tor, Empty'), (tor('64', 'go', 68, 'light', old=True), 'light', 'Tor, old'), (tor(None, None, 68, 'light'), 'light', 'Tor, none')]))
            + sec('Watch Body screen, Light', 'Inside the aim. Tor is Charged, with his sparks', wz(wbody(f, now=88, spark=True)))
            + sec('Low, then over the aim', '', two(wbody(f, ld=4.2), wbody(f, ld=17.3, band='ease', now=41)))
            + sec('An old score, then none', '', two(wbody(f, old=True), wbody(f, none=True)))
            + sec('Watch Body screen, Black', 'Inside the aim, then over it', two(wbody(f, False), wbody(f, False, ld=17.3, band='ease', now=41)))
            + sec('Black: low, old, none', '', tiles([(S(84, 57, 'black') + L(4.2, 57, 'black'), 'black', 'Low'), (S(84, 57, 'black', True) + L(9.2, 57, 'black', old=True), 'black', 'Old'), (S(None, 57, 'black') + L(None, 57, 'black'), 'black', 'No number')], 80))
            + sec('Real size on the watch', 'Light, then Black', '<div style="display:flex;flex-direction:column;gap:10px">%s%s</div>' % (wz(wbody(f), 1), wz(wbody(f, False), 1)))
            + sec('Watch face', 'The round Load part beside Tor, at 1.8 times', '<div style="zoom:1.8;border:5px solid #2a2a2e;border-radius:55px;width:max-content">%s</div>' % face(f))
            + sec('The round part, real size', 'Low, inside, over, no number, then one colour',
                  '<div style="background:#000;border-radius:18px;padding:12px;display:flex;gap:10px;align-items:center">%s</div>' % ''.join(L(v, 52, g) for v, g in ((4.2, 'black'), (12.6, 'black'), (17.3, 'black'), (None, 'black'), (12.6, 'tint'), (17.3, 'tint'))))
            )
    phone = (sec('iPhone Today', 'Inside the aim', today(f)) + sec('Low, in the morning', '', today(f, 4.2)) + sec('Over the aim, on a day that says Ease off', '', today(f, 17.3, band='ease', r='48', sv=71, btn=None))
            + sec('Large widget', '', large(f))
            + sec('Lock Screen', 'One colour. Inside the aim', lockrow(f)) + sec('Over the aim', 'Red cannot show, so the part over the aim is solid white above a thin gap', lockrow(f, 17.3))
            + sec('Every circle', '', dark([(L(4.2, 60, 'tint'), 'Low'), (L(12.6, 60, 'tint'), 'Inside'), (L(17.3, 60, 'tint'), 'Over'), (L(None, 60, 'tint'), 'No number')])
                  + dark([(S(84, 60, 'tint'), 'Sleep'), (S(None, 60, 'tint'), 'No number'), (tor('64', 'go', 66, 'tint', old=True), 'Tor, old'), (L(20.9, 60, 'tint'), 'Longest')])))
    T.page('%d-family-%s-watch' % (i, f.lower()), title(f), LEAD[f] + ' Made-up numbers.', body)
    T.page('%d-family-%s-iphone' % (i, f.lower()), title(f) + ', on the iPhone', 'Today, the large widget and the Lock Screen. The iPhone has one look, Light. Made-up numbers.', phone)
for i, f in enumerate(FAM, 1): family(i, f)

# 4. The smallest sizes
def smallest():
    def grid(px, g):
        return ''.join('<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b style="flex:none;width:52px">%s</b><div style="flex:1;height:%dpx;background:%s;border:2px solid #14102B;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:%dpx">%s</div></div>'
                       % ('Today' if f == 'now' else f, px + 14, BG[g], max(4, px // 5), sleep(f, 84, px, g) + loadp(f, 4.2, px, g) + loadp(f, 12.6, px, g) + loadp(f, 17.3, px, g)) for f in ('now', 'A', 'B', 'C'))
    both = lambda px: grid(px, 'light') + '<div style="height:8px"></div>' + grid(px, 'black')
    T.page('4-smallest', 'At the smallest sizes', 'Each row: Sleep 84, then Load low, inside the aim and over it. Light, then Black, then one colour. Real size when this picture fills an iPhone&rsquo;s width. Made-up numbers.',
           sec('52 wide', 'The round watch face part: the smallest place Load is drawn today', both(52))
           + sec('40 wide', 'Smaller than any place today. The sweat drop is left out under 44', both(40))
           + sec('30 wide', 'Too small for a number inside any of them, today&rsquo;s too', both(30))
           + sec('One colour, 52 wide', 'A Lock Screen circle holds 60', grid(52, 'tint')) + sec('One colour, 40 wide', '', grid(40, 'tint')))
smallest()
