# Draws docs/cell-looks: Sleep as a mitochondrion and Load in its three looks, beside Tor. Made-up numbers only.
# From the repo root: python3 docs/cell-looks/source/gen.py . OUT_FOLDER
# then: node docs/tor-everywhere/source/shot.cjs OUT_FOLDER docs/cell-looks
# It reuses docs/tor-everywhere/source/gen.py (Tor, the pages) and docs/body/load-face/source/gen.py (the Load looks).
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
def load(name, path, *argv):
    keep = sys.argv; sys.argv = ['gen.py', *argv]
    spec = importlib.util.spec_from_file_location(name, os.path.join(REPO, 'docs', *path)); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); sys.argv = keep
    return m
T = load('torgen', ('tor-everywhere', 'source', 'gen.py'), REPO, tempfile.mkdtemp())
L = load('loadgen', ('body', 'load-face', 'source', 'gen.py'), os.path.join(REPO, 'fonts'), tempfile.mkdtemp())
G, INK, PINK, LIME, DISP = T.G, T.INK, T.PINK, T.LIME, T.DISP
DIM, AIM = '#8C84B8', (11.5, 14.5)
svg = lambda px, x: '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 56 56" style="display:block;flex:none;overflow:visible">%s</svg>' % (px, px, x)

# ---------- Sleep: the textbook mitochondrion, in a box of 56 ----------
# lit: the part of the score. un: the rest. ink: the wall inside and the edge of a fold. edge: the line round the bean.
GROUND = {
    'violet': dict(lit=PINK, un='#4520D6', ink=INK, edge=INK, num='#fff', out=INK),
    'light': dict(lit=PINK, un='#E4DAFF', ink=INK, edge=INK, num='#fff', out=INK),
    'black': dict(lit=PINK, un='#3B3170', ink='#000', edge=None, num='#fff', out=INK),
    'tint': dict(lit='rgba(255,255,255,.85)', un='rgba(255,255,255,.22)', ink='rgba(0,0,0,.6)', edge=None, num='#fff', out='#000')}
OLD = {'light': dict(lit=DIM, out='#4A4563'), 'black': dict(lit=DIM, un='#2C2553', num='#C3BCE0'), 'tint': dict(lit='rgba(255,255,255,.5)')}
A, B, N, BEND, TILT, WALL = 26.5, 17.5, 2.7, 4.6, -10, 3.1   # half width, half height, squareness, bend, degrees, wall
lift = lambda x: BEND * ((x / A) ** 2 - .4)                  # what bends the oval into a bean
def outline(inset):
    a, b, pts = A - inset, B - inset, []
    for i in range(96):
        t = 2 * math.pi * i / 96; c, s = math.cos(t), math.sin(t)
        x = math.copysign(a * abs(c) ** (2 / N), c); y = math.copysign(b * abs(s) ** (2 / N), s)
        pts.append('%.2f %.2f' % (28 + x, 28 + y + lift(x)))
    return 'M' + 'L'.join(pts) + 'Z'
def folds():
    """Nine folds, 5 apart, from the top wall and the foot in turn. Beside the number they are long, behind it short."""
    d = ''
    for i, x in enumerate(range(-20, 21, 5)):
        w = (B - WALL) * max(0, 1 - abs(x / (A - WALL)) ** N) ** (1 / N)
        long = 2 * w * (.64 if abs(x) > 12 else .2); down = i % 2 == 0; y = 28 + lift(x)
        d += 'M%.2f %.2fV%.2f' % (28 + x, y - w - 1 if down else y + w + 1, y - w + long if down else y + w - long)
    return d
OUTER, INNER, FOLDS = outline(0), outline(WALL), folds()
_n = [0]
def bean(v, ground='violet', old=False):
    """v: 0 to 100, or None for no score. Pink runs from the left end to v parts of 100 of the bean's width."""
    _n[0] += 1; k = 's%d' % _n[0]; p = dict(GROUND[ground], **(OLD[ground] if old else {})); w = 2 * A * (v or 0) / 100
    part = '<rect x="%.2f" y="0" width="%.2f" height="56"' % (28 - A, w)
    line = '<path d="%s" fill="none" stroke="%%s" stroke-width="%%s" stroke-linecap="round"/>' % FOLDS
    s = '<defs><clipPath id="%so"><path d="%s"/></clipPath><clipPath id="%si"><path d="%s"/></clipPath><clipPath id="%sp">%s/></clipPath></defs>' % (k, OUTER, k, INNER, k, part)
    s += '<g transform="rotate(%d 28 28)"><g clip-path="url(#%so)"><rect width="56" height="56" fill="%s"/>%s fill="%s"/></g>' % (TILT, k, p['un'], part, p['lit'])
    s += '<path d="%s" fill="rgba(20,16,43,.2)" stroke="%s" stroke-width="1.100"/>' % (INNER, p['ink'])
    s += '<g clip-path="url(#%si)">%s%s<g clip-path="url(#%sp)">%s%s</g></g>' % (k, line % (p['ink'], 5.4), line % (p['un'], 3.2), k, line % (p['lit'], 3.2), line % ('rgba(255,255,255,.55)', 3.2))
    if p['edge']: s += '<path d="%s" fill="none" stroke="%s" stroke-width="1.500" stroke-linejoin="round"/>' % (OUTER, p['edge'])
    return s + '</g><text x="28" y="34.800" text-anchor="middle" style="%s;font-size:19px;letter-spacing:-.02em" fill="%s" stroke="%s" stroke-width="4.600" stroke-linejoin="round" paint-order="stroke">%s</text>' % (DISP, p['num'], p['out'], '--' if v is None else v)
sleep = lambda v, px, ground='violet', old=False: svg(px, bean(v, ground, old))

# ---------- Load: the three looks of the round face part, on each ground ----------
LOOKS = {'muscle': (L.stack, 'The muscle', 'Fills from the foot, 3 points a stripe'),
         'pulse': (L.pulse, 'The pulse', 'A beat for about 5 points. Dashed lime is still to do'),
         'bundle': (L.bundle, 'The bundle', '19 fibres. Lime rings are still to do')}
def loadp(look, v, px, ground='violet', aim=AIM, old=False):
    lo, hi = (None, None) if old or v is None or not aim else aim
    s = LOOKS[look][0](v, lo, hi, old, '#FFFFFF' if ground == 'tint' else None, ground == 'light')
    if ground == 'violet': s = s.replace('#3B3170', '#4520D6').replace('#2C2553', '#4520D6').replace('stroke="#000"', 'stroke="#14102B"')
    if look == 'muscle' and ground in ('violet', 'light'): s += '<circle cx="28" cy="28" r="26.500" fill="none" stroke="#14102B" stroke-width="1.200"/>'
    return svg(px, s)

# ---------- in place ----------
def trio(v, tor, look, ld, under, aim=AIM):
    one = lambda d, n, sub: '<div style="flex:1"><div style="height:104px;display:flex;align-items:center;justify-content:center">%s</div><div class="n">%s</div><div>%s</div></div>' % (d, n, sub)
    return '<div class="dials">%s%s%s</div>' % (one(sleep(v, 96), 'Sleep', '7:42 h' if v is not None else '&ndash;'), one(tor, 'ATP', under), one(loadp(look, ld, 96, aim=aim), 'Load', 'aim %g&ndash;%g' % aim if aim else '&nbsp;'))
def large(look, s='done'):
    """The large widget of docs/tor-everywhere, with its two rings replaced."""
    r, ld, lo, hi, _ = T.WS[s]; page = T.large(s); slot = '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>'
    for ring, new in ((T.ring(88, .84, PINK, '84', 24, '%'), sleep(84, 78)), (T.ring(88, ld / 21, PINK, '%.1f' % ld, 22, aim=(lo / 2.1, hi / 2.1)), loadp(look, ld, 78, aim=(lo, hi)))):
        assert ring in page; page = page.replace(ring, slot % new)
    return page
def watch(look, light=True, band='go', morning=72, now=58, ld=11.3, aim=AIM, words='Aim 11.5 to 14.5.'):
    """The watch's Body screen of docs/tor-everywhere, with its two rings replaced."""
    g = 'light' if light else 'black'; page = T.wbody(band, morning, now, ld, aim, words, light); slot = '<div style="height:60px;display:flex;align-items:center">%s</div>'
    for ring, new in ((T.wring('84', .84, light), sleep(84, 57, g)), (T.wring('%.1f' % ld, ld / 21, light, aim), loadp(look, ld, 57, g, aim))):
        assert ring in page; page = page.replace(ring, slot % new)
    return page

# ---------- the setting ----------
thumb = lambda x: '<span style="flex:none;width:76px;height:48px;border-radius:14px;border:2px solid #14102B;background:#5B2EFF;display:inline-flex;align-items:center;justify-content:center;gap:3px">%s</span>' % x
radio = lambda on: '<span style="flex:none;width:26px;height:26px;border-radius:50%%;border:2px solid #14102B;background:%s;display:inline-flex;align-items:center;justify-content:center">%s</span>' % (LIME if on else '#fff', G.tick(14) if on else '')
NOTE = {'muscle': 'A striped fibre that fills up', 'pulse': 'A beat for about 5 points', 'bundle': '19 fibres that light up'}
PHONESET = ('<div class="frag"><div class="top"><div style="display:flex;align-items:center;gap:12px">' + G.rb(G.BACK) + '<div><div class="d" style="font-size:28px">Load look</div><div class="mu">iPhone, widgets and watch</div></div></div></div><div class="card">'
            + G.row(thumb(''.join(loadp(k, 12.6, 21) for k in LOOKS)), 'Change every day', 'Muscle, pulse, bundle, in turn', radio(True))
            + ''.join(G.row(thumb(loadp(k, 12.6, 38)), LOOKS[k][1], NOTE[k], radio(False)) for k in LOOKS)
            + '</div><div class="mu">Sleep and ATP have one look each. Only Load has a choice.</div></div>')
wrow = lambda x, name, on: '<div style="display:flex;align-items:center;gap:8px;height:44px;border:1.500px solid #14102B;border-radius:13px;background:%s;padding:0 9px;font-weight:700;font-size:14px">%s<span style="flex:1;white-space:nowrap">%s</span>%s</div>' % (LIME if on else '#fff', x, name, G.tick(14) if on else '')
WATCHSET = ('<div class="wt" style="background:#FBF7FF;color:#14102B;padding:12px 12px 8px;gap:5px"><div class="d" style="font-size:17px;padding-left:8px;margin-bottom:2px">Load look</div>'
            + wrow('', 'Change every day', True) + ''.join(wrow(loadp(k, 12.6, 28, 'light'), LOOKS[k][1], False) for k in LOOKS) + '</div>')

# ---------- pages ----------
sec, frag, wz = T.sec, T.frag, T.wz
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
BG = {'violet': '#5B2EFF', 'light': '#FBF7FF', 'black': '#000', 'tint': '#4A4563'}
tile = lambda x, g, h=92: '<div style="flex:1;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:center">%s</div>' % (h, BG[g], x)
def tiles(items, h=92):
    """items: (drawing, ground, words under it)"""
    return ('<div style="display:flex;gap:10px">%s</div><div style="display:flex;gap:10px;font-size:14px;color:#4A4563;margin:4px 0 12px;text-align:center">%s</div>'
            % (''.join(tile(x, g, h) for x, g, _ in items), ''.join('<span style="flex:1">%s</span>' % t for *_, t in items)))
GROUNDS = (('violet', 'iPhone, widgets'), ('light', 'Watch, light'), ('black', 'Watch, black'))
T.page('1-sleep', 'Sleep is a mitochondrion', 'Drawn as a biology book draws it: a bean, a double wall, and folds reaching in. The pink part is the score. Made-up numbers.',
       sec('On each ground', '', tiles([(sleep(84, 84, g), g, t) for g, t in GROUNDS], 112))
       + sec('Through the scores', 'Pink runs from the left', tiles([(sleep(v, 68), 'violet', t) for v, t in ((100, 'Full'), (92, 'Great'), (71, 'Fair'), (48, 'Poor'))]))
       + sec('No sleep recorded', 'Nothing lit, and two dashes', tiles([(sleep(None, 84, g), g, t) for g, t in GROUNDS], 112))
       + sec('An old score, on the watch', 'Dim, with its number', tiles([(sleep(84, 84, g, True), g, t) for g, t in GROUNDS[1:]], 112))
       + sec('One colour', 'A tinted or clear Home Screen: a score, then none', tiles([(sleep(v, 68, 'tint'), 'tint', t) for v, t in ((84, 'A score'), (None, 'No score'))])))
T.page('2-load', 'Load has three looks', 'The same three as on the watch face, in place of the Load circle everywhere. Lime is today&rsquo;s aim, here 11.5 to 14.5. On a light ground the aim is ink.',
       ''.join(sec(name, note, tiles([(loadp(k, 9.8, 84, g), g, t) for g, t in GROUNDS], 112)
                   + tiles([(loadp(k, v, 68), 'violet', t) for v, t in ((4.2, 'Early'), (12.6, 'In your aim'), (17.3, 'Over it'), (None, 'No score'))])
                   + tiles([(loadp(k, 9.2, 68, g, old=True), g, 'Old score') for g in ('light', 'black')] + [(loadp(k, 12.6, 68, 'tint'), 'tint', 'One colour')])) for k, (_, name, note) in LOOKS.items()))
T.page('3-today', 'Today', 'Sleep, Tor and Load are each 96 wide. Which Load look shows depends on the day, or on your choice in Settings.',
       sec('Morning', 'The muscle', frag(T.card(trio(84, T.tor('72', 'go', 96), 'muscle', 4.2, 'Go'), 'ATP is 72.<br>Push day fits.', 'That is 9 above your usual.', 'Start workout')))
       + sec('After training', 'The bundle. Tor flexes as Load is inside the aim', frag(T.card(trio(84, T.tor('72', 'go', 96, arms=True), 'bundle', 12.6, 'Go'), 'Push day is done.<br>Load is on aim.', 'You have 40 g of protein to go.', 'Open Foods')))
       + sec('Rest, after a poor night', 'The pulse. A low Load has no beat yet', frag(T.card(trio(52, T.tor('30', 'rest', 96), 'pulse', 2.4, 'Rest', (0, 10.5)), 'ATP is 30.<br>Rest today.', 'That is 33 below your usual.', None)))
       + sec('No sleep recorded', 'No score has no lit part', frag(T.card(trio(None, T.tor(None, None, 96), 'muscle', 4.2, '&ndash;', None), 'No ATP today.', 'No sleep was recorded.', 'Start workout'))))
T.page('4-setting', 'Load look, in Settings', 'One choice for the iPhone, the widgets and the watch. It starts on &ldquo;Change every day&rdquo;. Change it on either device.',
       sec('On the iPhone', 'Settings, then Load look', PHONESET) + sec('On the watch', 'The same four, at the foot of its Settings', wz(WATCHSET)))
T.page('5-watch-and-widget', 'Watch and large widget', 'On the watch each of the three is about 57 wide. Tor shows the live ATP.',
       sec('Body, light look', 'With the muscle', wz(watch('muscle'))) + sec('With the pulse, and with the bundle', '', T.two(watch('pulse'), watch('bundle')))
       + sec('Black look', 'With the muscle, and a Rest day with the pulse', T.two(watch('muscle', False), watch('pulse', False, 'rest', 31, 27, 5.0, (0, 6), 'Aim under 6.')))
       + sec('Large widget', 'With the muscle', large('muscle')) + sec('Large widget', 'Ease off, with the bundle', large('bundle', 'ease')))
