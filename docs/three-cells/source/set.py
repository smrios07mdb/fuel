# Draws docs/three-cells/set: round two. Sleep, ATP and Load as one matching set, in three colour versions. Made-up numbers only. Round three (barbell.py) keeps only its first sheet and reuses the rest.
# From the repo root: python3 -B docs/three-cells/source/set.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/set   (needs Playwright)
# It reuses gen.py beside it (round one: the pages, the watch, Today, the widgets) and what that loads: today's icons and Tor.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('roundone', os.path.join(REPO, 'docs', 'three-cells', 'source', 'gen.py'))
G = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['gen.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(G); sys.argv = _keep
T, C, H = G.T, G.C, G.H
INK, PINK, LIME, CORAL, SUN, DISP = T.INK, T.PINK, T.LIME, T.CORAL, T.SUN, T.DISP
BLUE, ORANGE = '#8FB1FF', '#FFA245'                 # version b only: two colours the look does not have yet
LILAC = '#B5A1FF'                                   # version a only: Load with no aim to go by. Violet, made lighter
def mix(c, k=.58):
    """The colour with k parts of white: the part of Load that is not lit yet."""
    return '#' + ''.join('%02X' % round(int(c[i:i + 2], 16) * (1 - k) + 255 * k) for i in (1, 3, 5))
PALE = {c: mix(c) for c in (LIME, SUN, CORAL, PINK, BLUE, ORANGE, LILAC)}
AIM, TOP = G.AIM, G.TOP
DIMFILL, DIMLINE = '#1B1638', '#8C84B8'             # Tor's old score, in docs/tor-everywhere/source/gen.py
NS = 'vector-effect="non-scaling-stroke"'
LID = 3.1                          # half the width of a half open eye under a heavy lid: Sleep's on a medium night, Tor's on Ease off
def under(x, y, r):
    """The lower half of a circle: an eye under a flat lid."""
    return 'M%.2f %.2fA%s %s 0 0 0 %.2f %.2fZ' % (x - r, y, r, r, x + r, y)
def lid(x, y, ink, width):
    return '<path d="M%.2f %.2fh%.2f" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (x - LID - .9, y, 2 * (LID + .9), ink, width)

# ---------- what the three share, in a box of 56. All of it is Tor's ----------
HEAD, FOOT = 2.0, 54.0             # every body stands from 2 to 54, as Tor does
EYES, EYE_Y = (21.5, 34.5), 14.5   # Tor's eyes
BASE, SIZE = 40, 22                # Tor's number: its baseline and its size
def fit(pts):
    """Moves and scales a shape so that it stands from HEAD to FOOT, centred."""
    ys = [y for _, y in pts]; xs = [x for x, _ in pts]; k = (FOOT - HEAD) / (max(ys) - min(ys)); cx = (max(xs) + min(xs)) / 2
    out = [(28 + (x - cx) * k, HEAD + (y - min(ys)) * k) for x, y in pts]
    return 'M' + 'L'.join('%.2f %.2f' % p for p in out) + 'Z', min(x for x, _ in out), max(x for x, _ in out)
def oval(a, b, n, bend=0, turn=0):
    pts = []
    for i in range(120):
        t = 2 * math.pi * i / 120; c, s = math.cos(t), math.sin(t)
        x = math.copysign(a * abs(c) ** (2 / n), c); y = math.copysign(b * abs(s) ** (2 / n), s) + bend * ((x / a) ** 2 - .4)
        r = math.radians(turn); pts.append((x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r)))
    return fit(pts)
BEAN, BX0, BX1 = oval(26.5, 24, 2.45, bend=6, turn=-10)   # Sleep: round one's bean, as tall as Tor
FIBRE, FX0, FX1 = oval(24, 26, 2.75)                  # Load: round one's muscle cell, rounded so that it is not a lemon
_n = [0]
def key():
    _n[0] += 1; return 'k%d' % _n[0]
def paint(col, ground, state=None):
    """col: the body's colour. state: None, 'old' or 'none'. pale: the part not lit. strong: the lit part."""
    if ground == 'tint':
        a = '.22' if state else '.36'
        return dict(pale='rgba(255,255,255,%s)' % ('.22' if state else '.16'), strong='rgba(255,255,255,%s)' % a, over='rgba(255,255,255,.92)', edge=None, dash=False, ink='#fff',
                    cap='rgba(255,255,255,%s)' % ('.5' if state else '.9'), capedge=None, aim='#fff', aimedge=None, tint=True)
    flat = ground == 'black'
    if state == 'old': return dict(pale=DIMFILL, strong=DIMFILL, edge=DIMLINE, dash=False, ink=DIMLINE, cap=DIMFILL, capedge=DIMLINE, tint=False)
    if state == 'none':
        fill, edge, ink = (DIMFILL, DIMLINE, '#C3BCE0') if flat else ('#fff', INK, INK)
        return dict(pale=fill, strong=fill, edge=edge, dash=True, ink=ink, cap=fill, capedge=edge, tint=False)
    return dict(pale=PALE[col], strong=col, over=CORAL, edge=None if flat else INK, dash=False, ink=INK, cap='#fff', capedge=None if flat else INK, aim=LIME, aimedge=None if flat else INK, tint=False)
def body(d, p, rects, line):
    k = key(); s = '<defs><clipPath id="%s"><path d="%s"/></clipPath></defs><g clip-path="url(#%s)"><rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % (k, d, k, p['pale'])
    s += ''.join('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" fill="%s"/>' % r for r in rects) + '</g>'
    if p['edge']: s += '<path d="%s" fill="none" stroke="%s" stroke-width="%s"%s stroke-linejoin="round" %s/>' % (d, p['edge'], line, ' stroke-dasharray="4 4"' if p['dash'] else '', NS)
    return s
def eyes(kind, p, halo=False):
    """Tor's four (open, half, happy, shut) and two more: strain, for Load over the aim, and awake, for a night with hardly any sleep."""
    ink, y, s = p['ink'], EYE_Y, ''
    for i, x in enumerate(EYES):
        if kind == 'open': one = '<circle cx="%s" cy="%s" r="2.500" fill="%s"/>' % (x, y, ink) + ('' if p['tint'] else '<circle cx="%s" cy="%s" r=".800" fill="#fff"/>' % (x + .9, y - .9))
        elif kind == 'half':      # Sleep on a medium night: white, half covered by a heavy lid that cuts the pupil
            one = ('<path d="%s" fill="%s" stroke="%s" stroke-width="1.200" stroke-linejoin="round"/><path d="%s" fill="%s"/>' % (under(x, y, LID), 'none' if p['tint'] else '#fff', ink, under(x, y + .3, 1.35), ink)
                   + lid(x, y, ink, 1.7))
        elif kind == 'awake':
            one = ('<circle cx="%s" cy="%s" r="2.700" fill="%s" stroke="%s" stroke-width="1.200"/><circle cx="%s" cy="%s" r="1.150" fill="%s"/>' % (x, y, 'none' if p['tint'] else '#fff', ink, x, y, ink)
                   + '<path d="M%s %sq2.600 2 5.200 0" fill="none" stroke="%s" stroke-width="1" stroke-linecap="round"/>' % (x - 2.6, y + 4.2, ink))
        else:
            d = {'happy': 'M%s %sq2.600 -3.400 5.200 0' % (x - 2.6, y + 1), 'shut': 'M%s %sq2.600 2.800 5.200 0' % (x - 2.6, y - .4),
                 'strain': 'M%s %sl%s 2.200l%s 2.200' % (x + (2 if i else -2), y - 2.2, -4 if i else 4, 4 if i else -4)}[kind]
            one = ('<path d="%s" fill="none" stroke="rgba(0,0,0,.6)" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>' % d if halo else '') \
                + '<path d="%s" fill="none" stroke="%s" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>' % (d, ink)
        s += one
    return s
def number(t, p, size=None):
    size = size or SIZE * (.8 if len(t) > 2 else 1)
    return '<text x="28" y="%s" text-anchor="middle" style="%s;font-size:%spx" fill="%s">%s</text>' % (BASE, DISP, size, p['ink'], t)
def sparks(p, at):
    """Tor's two sparks of the top range, as apple/FuelCore's Tor.swift shapes them."""
    pts = lambda x, y, reach, waist: ' '.join('%.2f,%.2f' % (x + (reach if i % 2 == 0 else waist) * math.sin(math.pi / 4 * i), y - (reach if i % 2 == 0 else waist) * math.cos(math.pi / 4 * i)) for i in range(8))
    return ''.join('<polygon points="%s" fill="%s"/>' % (pts(*a), p['ink']) for a in at)
def cap(p, line):
    """The nightcap. Only Sleep wears it, in every state. It stands out of the bean but stays in the box of 56, where the app can draw."""
    st = ' stroke="%s" stroke-width="%s" stroke-linejoin="round" %s' % (p['capedge'], line, NS) if p['capedge'] else ''
    return ('<g transform="translate(14.800 9.700) rotate(-17) scale(.74)"><path d="M-9 0C-8.500 -9 0 -13.500 6.500 -11.500C11.500 -10 14.500 -6.500 15.500 -3L11.500 -2.500C10 -5 8.500 -6 6.500 -5.500C8 -4 8.700 -2 9 0Z" fill="%s"%s/>'
            '<rect x="-11" y="-2.200" width="22" height="4.600" rx="2.300" fill="%s"%s/><circle cx="14.300" cy="-1.200" r="3.200" fill="%s"%s/></g>') % (p['cap'], st, p['cap'], st, p['cap'], st)
def drop(p, line):
    """The sweat drop, on the brow beside the right eye. It is inside the body, so a round part cannot cut it off."""
    edge = 'rgba(0,0,0,.6)' if p['tint'] else p['ink']
    return '<path d="M44.800 6.400c-1.900 2.600 -2.300 3.800 -2.300 4.700a2.300 2.300 0 0 0 4.600 0c0 -.900 -.400 -2.100 -2.300 -4.700z" fill="#fff" stroke="%s" stroke-width="1" stroke-linejoin="round"/>' % edge

# ---------- Sleep: the bean in its nightcap ----------
RANGES = ((75, 'Charged'), (45, 'Steady'), (15, 'Low'), (0, 'Empty'))     # the cut-offs the watch shows for the live ATP, docs/body.md
def rng(v): return next(name for cut, name in RANGES if v >= cut)
RCOL = {'Charged': LIME, 'Steady': LIME, 'Low': SUN, 'Empty': CORAL}      # Tor's: four ranges, three colours
SEYES = {'Charged': 'shut', 'Steady': 'shut', 'Low': 'half', 'Empty': 'awake'}
SCOL = {'a': None, 'b': BLUE, 'c': PINK}
def sleep_cell(ver, v, ground='violet', old=False, line=2):
    state = 'none' if v is None else 'old' if old else None
    r = None if state else rng(v)
    p = paint(SCOL[ver] or RCOL.get(r, LIME), ground, state)
    # one solid colour, as Tor is. The eyes say the range
    s = body(BEAN, p, [(-10, -10, 76, 76, p['strong'])], line) + cap(p, line) + eyes(SEYES[r] if r else 'shut', p)
    if r == 'Charged': s += sparks(p, ((43, 11.5, 3.6, 1), (49.5, 19.5, 2.4, .8)))
    return s + number('--' if v is None else str(v), p)

# ---------- Load: the striped muscle cell with its face ----------
def where(v, aim): return 'under' if round(v, 1) < aim[0] else 'over' if round(v, 1) > aim[1] else 'inside'
LCOL = {'a': {'under': SUN, 'inside': LIME, 'over': CORAL, None: LILAC}, 'b': ORANGE, 'c': PINK}   # None: no aim, so none of the three
LEYES = {'under': 'open', 'inside': 'happy', 'over': 'strain'}
LSIZE = 19                         # 12.6 is four characters. Tor's rule for a long number would give 17.6
def stripes(p):
    """Whole at the two ends, short at the wall beside the number. None in one colour: the gap at the top of the aim would read as one more."""
    if p['tint']: return ''
    k = key(); d = ''.join('M0 %sH56' % y for y in (5.6, 9.4, 45.4, 49.6)) + ''.join('M0 %sH%sM%s %sH56' % (y, FX0 + 2.4, FX1 - 2.4, y) for y in (20, 25, 30, 35, 40))
    return '<defs><clipPath id="%s"><path d="%s"/></clipPath></defs><path d="%s" clip-path="url(#%s)" fill="none" stroke="%s" stroke-width="1.200"/>' % (k, FIBRE, d, k, p['ink'])
def load_cell(ver, v, ground='violet', aim=AIM, old=False, line=2, small=False):
    state = 'none' if v is None else 'old' if old else None
    w = None if state or not aim else where(v, aim)
    col = LCOL[ver]; col = col[w] if isinstance(col, dict) else col
    p = paint(col, ground, state); y = lambda x: FOOT - (FOOT - HEAD) * min(x, TOP) / TOP
    rects = [(-10, y(v), 76, 80, p['strong'])] if v and not state else []
    if w == 'over' and (ver != 'a' or p['tint']):                        # in a the whole cell is red. In b, c and one colour, the part over the aim
        rects.append((-10, y(v), 76, y(aim[1]) - y(v), p['over']))
        if p['tint']: rects.append((-10, y(aim[1]) - .8, 76, 1.6, 'rgba(0,0,0,.55)'))
    s = body(FIBRE, p, rects, line) + stripes(p)
    if w:                                                                 # the aim: the stretch of the wall beside it
        k = key(); path = '<path d="%s" fill="none" stroke-linejoin="round"' % FIBRE
        s += '<defs><clipPath id="%s"><rect x="-10" y="%.2f" width="76" height="%.2f"/></clipPath></defs><g clip-path="url(#%s)">' % (k, y(aim[1]), y(aim[0]) - y(aim[1]), k)
        if p['aimedge']: s += '%s stroke="%s" stroke-width="6.200"/>' % (path, p['aimedge'])
        # white in a: there the cell inside its aim is lime, and a lime mark on it is lost, most of all on Black, which has no ink line
        s += '%s stroke="%s" stroke-width="3.400"/></g>' % (path, '#fff' if ver == 'a' else p['aim'])
    e = eyes(LEYES[w] if w else 'shut' if state else 'open', p, halo=p['tint'] and w == 'over')
    if w == 'over' and not small: e += drop(p, line)
    return s + e + number('--' if v is None else '%.1f' % v, p, LSIZE)

# ---------- the three, by version. 'now' is today's icons, 'c1' round one's muscle cell ----------
VER = {'a': ('a. Colour follows the number', 'Lime, sun and coral, as Tor has them. Load: sun under its aim, lime inside, red over'),
       'b': ('b. Each its own colour', 'Sleep blue, ATP as Tor is, Load orange. No pink'),
       'c': ('c. Today&rsquo;s pink', 'Sleep and Load pink, as now. Only the shapes are new')}
SMALL = 44                          # under this width the sweat drop is left out
svg = C.svg
ln = lambda px: 2 if px > 70 else 1.7                                    # Tor's line: 2 px on the iPhone, 1.7 on the watch
def sleep(f, v, px, ground='violet', old=False):
    return C.sleep(v, px, ground, old) if f == 'now' else svg(px, sleep_cell(f, v, ground, old, ln(px)))
def loadp(f, v, px, ground='violet', aim=AIM, old=False):
    if f == 'now': return H.hp(v, px, ground, aim, old)
    if f == 'c1': return svg(px, G.c_load(v, ground, aim, old, px < SMALL))
    return svg(px, load_cell(f, v, ground, aim, old, ln(px), px < SMALL))
tor = G.tor
G.sleep, G.loadp = sleep, loadp     # so round one's watch, Today, face, widget and Lock Screen draw this set
G.FAM.update({v: (None, None) for v in VER})
BAND = {'Charged': 'go', 'Steady': 'go', 'Low': 'ease', 'Empty': 'rest'}
def atp(v, px, ground='violet', old=False):
    """Tor at a live number, in its range."""
    if v is None: return tor(None, None, px, ground)
    return tor(str(v), BAND[rng(v)], px, ground, old, spark=rng(v) == 'Charged' and not old)

# ---------- pages ----------
def part(x, light=False):
    """The round watch face part: a circle of 52 that cuts off what is outside it, as the watch does."""
    return '<div style="flex:none;width:52px;height:52px;border-radius:50%%;overflow:hidden;background:%s">%s</div>' % ('#E9E2FA' if light else '#1C1C1E', x)
def parts(items, light=False):
    return '<div style="background:%s;border:2px solid #14102B;border-radius:18px;padding:12px;display:flex;gap:10px;align-items:center">%s</div>' % ('#FBF7FF' if light else '#000', ''.join(part(x, light) for x in items))
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
sec, tile, tiles, circ, wz, two, BG = G.sec, G.tile, G.tiles, G.circ, G.wz, G.two, G.BG
MU = '#4A4563'
title = lambda f: 'Today' if f == 'now' else VER[f][0]
trio = lambda f, px, g, ld=12.6, sv=84, r=72: sleep(f, sv, px, g) + atp(r, px, g) + loadp(f, ld, px, g)

# 0. The set in its three colour versions, beside today's icons
def allrow(f):
    lab = '<div style="flex:none;width:176px"><div class="d" style="font-size:23px;line-height:1.05">%s</div><div style="color:#4A4563;margin-top:4px">%s</div></div>' % (title(f), 'A pink mitochondrion, Tor, a heart' if f == 'now' else VER[f][1])
    stack = lambda *x: '<div style="flex:none;display:flex;flex-direction:column;gap:8px">%s</div>' % ''.join(x)
    return ('<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">%s%s%s%s%s%s</div>' % (
        lab, tile(trio(f, 100, 'light'), 'light', 132, 356), tile(loadp(f, 4.2, 100, 'light') + loadp(f, 17.3, 100, 'light'), 'light', 132, 236),
        tile(trio(f, 96, 'violet'), 'violet', 132, 340), stack(tile(trio(f, 57, 'light'), 'light', 70, 200), tile(trio(f, 57, 'black'), 'black', 70, 200)),
        tile('<div style="display:flex;gap:8px">%s</div>' % ''.join(circ(x) for x in (sleep(f, 84, 60, 'tint'), tor('72', 'go', 66, 'tint'), loadp(f, 12.6, 60, 'tint'), loadp(f, 17.3, 60, 'tint'))), 'tint', 132, 360)))
HEADROW = '<div style="display:flex;gap:12px;font-weight:700;margin-bottom:6px">%s</div>' % ''.join('<div style="flex:none;width:%dpx">%s</div>' % (w, t) for w, t in (
    (176, ''), (356, 'Enlarged, Light: Sleep 84, ATP 72, Load 12.6 inside the aim'), (236, 'Load under the aim, and over it'), (340, 'iPhone Today, real size'), (200, 'Watch, real size: Light, Black'), (360, 'One colour, Lock Screen size: Load inside, then over')))
open(os.path.join(OUT, '0-set-in-three-colours.html'), 'w').write(
    '<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:1766px"><h2>One matching set, in three colour versions</h2>'
    '<p>Sleep is the bean in its nightcap, ATP is Tor, Load is the striped muscle cell with a face. All three have Tor&rsquo;s height, line, eyes and number. Today&rsquo;s icons first. Made-up numbers.</p>%s%s</div></body>'
    % (T.CSS, HEADROW, ''.join(allrow(f) for f in ('now', 'a', 'b', 'c'))))

# 1. Why they are one set
def wide(name, title, lead, body, w=800):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (T.CSS, w, title, lead, body))
def ruled(x, px=168):
    """The drawing with four lines over it: the top, the eyes, the foot of the number, the foot of the body."""
    k = px / 56; rule = lambda y, c: '<i style="position:absolute;left:-10px;right:-10px;top:%.1fpx;border-top:1.5px dashed %s"></i>' % (y * k, c)
    return '<div style="position:relative;flex:none;width:%dpx;height:%dpx">%s%s</div>' % (px, px, x, ''.join(rule(y, '#5B2EFF') for y in (HEAD, EYE_Y, BASE, FOOT)))
def siblings():
    row = lambda items, h=250: '<div style="display:flex;gap:10px;align-items:flex-start">%s</div>' % ''.join(
        '<div style="flex:1"><div style="height:%dpx;background:#FBF7FF;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:center;gap:26px;padding-top:14px;box-sizing:border-box">%s</div><div style="font-size:14px;color:#4A4563;margin:4px 0 12px;text-align:center">%s</div></div>' % (h, x, t) for x, t in items)
    three = ''.join(ruled(x) for x in (sleep('a', 84, 168, 'light'), atp(72, 168, 'light'), loadp('a', 12.6, 168, 'light')))
    return (sec('Four lines they share', 'The top of the body, the eyes, the foot of the number, the foot of the body. Nothing leaves the box of 56: the nightcap stands out of the bean but not out of the box', row([(three, 'Sleep 84, ATP 72, Load 12.6, at 3 times')], 236))
            + sec('All of it stays in the box', 'The square is the box of 56 the app draws in. The circle is the round watch face part, which cuts off what is outside it',
                  row([(''.join('<div style="position:relative;flex:none;width:140px;height:140px;outline:1.5px dashed #5B2EFF">%s<i style="position:absolute;inset:0;border-radius:50%%;border:1.5px dashed #5B2EFF"></i></div>' % x
                                for x in (sleep('a', 84, 140, 'light'), sleep('a', 9, 140, 'light'), atp(88, 140, 'light'), loadp('a', 17.3, 140, 'light'))), 'Sleep 84, Sleep 9, ATP 88, Load 17.3 over the aim')], 190))
            + sec('Tor does not change', 'The other two were moved to his height, his line, his eyes and his number. Today&rsquo;s Tor, then Tor in the set',
                  row([(tor('72', 'go', 120, 'light') + tor('72', 'go', 120, 'light'), 'ATP 72'), (tor('88', 'go', 120, 'light', spark=True) + tor('88', 'go', 120, 'light', spark=True), 'ATP 88, Charged')], 170))
            + sec('Load: from a lemon to a rounded cell', 'Round one&rsquo;s muscle cell, then the new one. The number grows from 15.5 to 19 in a box of 56',
                  row([(loadp('c1', 12.6, 120, 'light') + loadp('c', 12.6, 120, 'light'), 'Inside the aim'), (loadp('c1', 17.3, 120, 'light') + loadp('c', 17.3, 120, 'light'), 'Over the aim')], 170))
            + sec('Sleep: the bean, as tall as Tor', 'Round one&rsquo;s bean, then the new one. It is one solid colour now, with Tor&rsquo;s ink eyes and number',
                  row([(svg(120, G.b_sleep(84, 'light')) + sleep('c', 84, 120, 'light'), 'Sleep 84'), (svg(120, G.b_sleep(48, 'light')) + sleep('c', 48, 120, 'light'), 'Sleep 48')], 170))
            + sec('Real size', 'Watch 57 wide and watch face part 52, Light then Black. Then iPhone Today, 96 wide',
                  ''.join(tiles([(trio('a', 57, g), g, 'Watch'), (sleep('a', 84, 52, g) + atp(72, 52, g) + loadp('a', 12.6, 52, g), g, 'Face part size')], 84) for g in ('light', 'black'))
                  + tiles([(trio('a', 96, 'violet'), 'violet', 'iPhone Today')], 132)))
wide('1-one-set', 'Why they are one set', 'The three now share a height, a foot line, an ink line, eyes and a number. Each keeps its own outline: a bean lying down, a round cell, an upright cell with stripes. Shown in version a. Made-up numbers.', siblings())

# 2. Version a, every range
def ranges():
    out = ''
    for g, name in (('light', 'Light'), ('violet', 'on the iPhone&rsquo;s violet'), ('black', 'Black')):
        px = 68
        out += sec('Sleep, ' + name, 'Asleep in the two best ranges, eyes half open when it was low, wide awake when there was hardly any',
                   tiles([(sleep('a', v, px, g), g, t) for v, t in ((91, 'Charged, 75 to 100'), (62, 'Steady, 45 to 74'), (31, 'Low, 15 to 44'), (9, 'Empty, 0 to 14'))], 104))
        out += sec('ATP, ' + name, 'Tor as he is today: sparks, eyes open, half shut, shut',
                   tiles([(atp(v, px, g), g, t) for v, t in ((88, 'Charged'), (62, 'Steady'), (31, 'Low'), (9, 'Empty'))], 104))
        out += sec('Load, ' + name, 'By its aim of 11.5 to 14.5, not by how high it is: eyes open under, happy inside, shut tight with a sweat drop over. The aim marks are white here',
                   tiles([(loadp('a', v, px, g), g, t) for v, t in ((4.2, 'Under the aim'), (12.6, 'Inside'), (15.4, 'Just over'), (20.9, 'Far over'))], 104))
        out += sec('Load with no aim, ' + name, 'With under 7 days of Load there is no aim. Lilac, eyes open, no marks: none of the three colours, so it never reads as on aim',
                   tiles([(loadp('a', v, px, g, None), g, t) for v, t in ((2.1, 'Load 2.1'), (6.3, 'Load 6.3'), (13.0, 'Load 13.0'))], 104))
        out += sec('An old score, ' + name, 'Dim, and it keeps its number. Only Tor has the z', tiles([(sleep('a', 84, px, g, True), g, 'Sleep'), (atp(64, px, g, True), g, 'ATP'), (loadp('a', 9.2, px, g, old=True), g, 'Load')], 104))
        out += sec('No number, ' + name, 'A dashed line and two dashes', tiles([(sleep('a', None, px, g), g, 'Sleep'), (atp(None, px, g), g, 'ATP'), (loadp('a', None, px, g), g, 'Load')], 104))
    return out
T.page('2-a-every-range', 'Version a: every range', 'Colour follows the number, and the face says it too. Sleep and ATP have four ranges and three colours, as Tor has in the code. Load has three, by its aim. Made-up numbers.', ranges())
def onecolour():
    d = lambda items: G.dark(items)
    return (sec('One colour: Sleep', 'No colour can show. The eyes say the range, and the sparks say Charged',
                d([(sleep('a', v, 60, 'tint'), t) for v, t in ((91, 'Charged'), (62, 'Steady'), (31, 'Low'), (9, 'Empty'))]))
            + sec('One colour: ATP', '', d([(atp(v, 66, 'tint'), t) for v, t in ((88, 'Charged'), (62, 'Steady'), (31, 'Low'), (9, 'Empty'))]))
            + sec('One colour: Load', 'Over the aim is solid white above a thin gap', d([(loadp('a', v, 60, 'tint'), t) for v, t in ((4.2, 'Under'), (12.6, 'Inside'), (15.4, 'Just over'), (20.9, 'Far over'))]) + d([(loadp('a', 6.3, 60, 'tint', None), 'No aim')]))
            + sec('One colour: old, then none', '', d([(sleep('a', 84, 60, 'tint', True), 'Sleep, old'), (loadp('a', 9.2, 60, 'tint', old=True), 'Load, old'), (sleep('a', None, 60, 'tint'), 'Sleep, none'), (loadp('a', None, 60, 'tint'), 'Load, none')]))
            + sec('The sleeper is never Tor Empty, old or dim', 'The sleeper, then Tor. The cap and the bean say Sleep at every score. A sleeper with shut eyes is lime, never coral: a coral sleeper is wide awake',
                  tiles([(sleep('a', 84, 68, 'light'), 'light', 'Sleep 84'), (sleep('a', 9, 68, 'light'), 'light', 'Sleep 9'), (sleep('a', 84, 68, 'light', True), 'light', 'Sleep, old'), (sleep('a', None, 68, 'light'), 'light', 'Sleep, none')], 104)
                  + tiles([(atp(72, 68, 'light'), 'light', 'Tor 72'), (atp(9, 68, 'light'), 'light', 'Tor, Empty'), (atp(64, 68, 'light', True), 'light', 'Tor, old'), (atp(None, 68, 'light'), 'light', 'Tor, none')], 104)
                  + d([(sleep('a', 84, 60, 'tint'), 'Sleep 84'), (sleep('a', 84, 60, 'tint', True), 'Sleep, old'), (atp(9, 66, 'tint'), 'Tor, Empty'), (atp(64, 66, 'tint', True), 'Tor, old')])))
T.page('2-a-one-colour', 'Version a in one colour, and the sleeper beside Tor', 'The Lock Screen and a tinted watch face show one colour. So nothing here is said by colour alone. Made-up numbers.', onecolour())

# 3 to 5. One version in every place
def version(i, f):
    S = lambda v, px=68, g='light', old=False: sleep(f, v, px, g, old)
    L = lambda v, px=68, g='light', aim=AIM, old=False: loadp(f, v, px, g, aim, old)
    wb = G.wbody
    watch = (sec('Enlarged, Light', 'Sleep 84, ATP 72, Load 12.6 inside the aim of 11.5 to 14.5', tiles([(S(84, 96), 'light', 'Sleep'), (atp(72, 96, 'light'), 'light', 'ATP'), (L(12.6, 96), 'light', 'Load')], 132))
             + sec('Load through a day', '', tiles([(L(v), 'light', t) for v, t in ((4.2, 'Under'), (12.6, 'Inside'), (15.4, 'Just over'), (20.9, 'Far over'))], 104)
                   + tiles([(L(2.4, aim=G.REST), 'light', 'Rest day, inside'), (L(12.2, aim=G.REST), 'light', 'Rest day, over'), (L(9.2, old=True), 'light', 'Old'), (L(None), 'light', 'No number')], 104)
                   + tiles([(L(6.3, 68, g, None), g, 'No aim yet, ' + t) for g, t in (('light', 'Light'), ('violet', 'violet'), ('black', 'Black'))], 104))
             + sec('Sleep through the scores', '', tiles([(S(v), 'light', t) for v, t in ((91, 'Charged'), (62, 'Steady'), (31, 'Low'), (9, 'Empty'))], 104) + tiles([(S(84, old=True), 'light', 'Old'), (S(None), 'light', 'No number')], 104))
             + sec('Watch Body screen, Light', 'Inside the aim. Tor is Charged, with his sparks', wz(wb(f, now=88, spark=True)))
             + sec('Under, then over the aim', '', two(wb(f, ld=4.2), wb(f, ld=17.3, band='ease', now=41)))
             + sec('An old score, then none', '', two(wb(f, old=True), wb(f, none=True)))
             + sec('Watch Body screen, Black', 'Inside the aim, then over it', two(wb(f, False), wb(f, False, ld=17.3, band='ease', now=41)))
             + sec('Black: under, old, none', '', tiles([(S(84, 57, 'black') + L(4.2, 57, 'black'), 'black', 'Under'), (S(84, 57, 'black', True) + L(9.2, 57, 'black', old=True), 'black', 'Old'), (S(None, 57, 'black') + L(None, 57, 'black'), 'black', 'No number')], 84))
             + sec('Real size on the watch', 'Light, then Black', '<div style="display:flex;flex-direction:column;gap:10px">%s%s</div>' % (wz(wb(f), 1), wz(wb(f, False), 1)))
             + sec('Watch face', 'The round Load part beside Tor, at 1.8 times', '<div style="zoom:1.8;border:5px solid #2a2a2e;border-radius:55px;width:max-content">%s</div>' % G.face(f))
             + sec('The round part, real size, Black', 'In its circle, which cuts off what is outside. Under, inside, over, no aim, no number', parts([L(4.2, 52, 'black'), L(12.6, 52, 'black'), L(17.3, 52, 'black'), L(6.3, 52, 'black', None), L(None, 52, 'black')]))
             + sec('The round part, real size, Light', '', parts([L(4.2, 52, 'light'), L(12.6, 52, 'light'), L(17.3, 52, 'light'), L(6.3, 52, 'light', None), L(None, 52, 'light')], True))
             + sec('The round part, real size, one colour', 'Under, inside, just over, far over, no number', parts([L(4.2, 52, 'tint'), L(12.6, 52, 'tint'), L(15.4, 52, 'tint'), L(20.9, 52, 'tint'), L(None, 52, 'tint')])))
    def today(*x, sv=84, **k):
        G.PINK = SCOL[f] or RCOL[rng(sv)]                                 # the bar under Sleep takes the cell's colour
        try: return G.today(f, *x, sv=sv, **k)
        finally: G.PINK = PINK
    phone = (sec('iPhone Today', 'Inside the aim', today()) + sec('Under the aim, in the morning', '', today(4.2)) + sec('Over the aim, on a day that says Ease off', '', today(17.3, band='ease', r='48', sv=38, btn=None))
             + sec('Large widget', '', G.large(f))
             + sec('Lock Screen', 'One colour. Inside the aim', G.lockrow(f)) + sec('Over the aim', 'Red cannot show, so the part over the aim is solid white above a thin gap', G.lockrow(f, 17.3))
             + sec('Every circle', '', G.dark([(L(4.2, 60, 'tint'), 'Under'), (L(12.6, 60, 'tint'), 'Inside'), (L(17.3, 60, 'tint'), 'Over'), (L(None, 60, 'tint'), 'No number')])
                   + G.dark([(S(84, 60, 'tint'), 'Sleep'), (S(31, 60, 'tint'), 'Sleep, low'), (S(None, 60, 'tint'), 'No number'), (L(20.9, 60, 'tint'), 'Far over')])))
    name = VER[f][0].replace('&rsquo;', "'")
    T.page('%d-%s-watch' % (i, f), 'Version ' + VER[f][0] + ', on the watch', VER[f][1] + '. Made-up numbers.', watch)
    T.page('%d-%s-iphone' % (i, f), 'Version ' + VER[f][0] + ', on the iPhone', 'Today, the large widget and the Lock Screen. The iPhone has one look, Light. Made-up numbers.', phone)
for i, f in enumerate(VER, 3): version(i, f)
