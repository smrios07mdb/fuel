# Draws docs/three-cells/settled: the three cells as settled on Dec 30, 2026. Sleep is blue on a good night, ATP is Tor in lime
# with his arms, and Load has barbell C, a fill under its aim and two aim lines a side. The finish is plain: one flat colour inside
# the line. Load's colour and the card are two choices in Settings, five and four, so every colour here is a named value.
# Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/settled   (needs Playwright)
# It reuses set.py beside it (round two: the bean, the cap, the eyes, the number) and what that loads.
# Round three's sheets in docs/three-cells/barbell (four colour sets, three barbells) were drawn by this file as it was in commit 1d1b707.
# original.py beside it draws the two sheets Sergio chose the colours from.
import importlib.util, math, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('roundtwo', os.path.join(REPO, 'docs', 'three-cells', 'source', 'set.py'))
S = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['set.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(S); sys.argv = _keep
G, T, C, H = S.G, S.T, S.C, S.H
INK, LIME, CORAL, SUN, AQUA, PINK = T.INK, T.LIME, T.CORAL, T.SUN, T.AQUA, T.PINK

# ---------- every colour, in one place: named values ----------
# The cells are plain: one flat colour inside the line, with no gradient, gloss, shade or rim. Sergio, Dec 30, 2026: "I don't know
# that i love the candy finish and the colors for the cells. I liked the original lime green for tor atp and color for blue sleep cell."
BLUE = '#8FB1FF'                    # Sleep on a good night. First drawn in commit edf6d55 (round two), on main in 1d1b707 (pull request 281)
assert LIME == '#C6F432'            # Tor on Go. The app's lime, --lime in page/style.css, since commit 50bf050 (pull request 9)
RED = '#FF3B52'                     # bad. First drawn in commit bf52521 (pull request 290), there with Candy. Flat here
# Medium is half full, in the good colour: Sleep's blue and Tor's lime from HALF down, their pale above it. Sergio, Jan 1, 2027.
SLEEP_PALE, LIME_PALE = '#C9D9FF', '#ECFBB9'
HALF = 23                           # in the box of 56: between the eyes and the number
LILAC = '#B5A1FF'                   # Load with no aim to go by. Since commit edf6d55
# Load's colour is a choice in Settings. The build reads the choice and takes its values from here: it never fixes one colour.
LOADS = {'grape': ('Grape', '#BC5CFF'), 'jade': ('Jade', '#00B894'), 'spring': ('Spring green', '#3EE06A'),
         'sunny': ('Sunny', '#FFD93D'), 'turquoise': ('Turquoise', '#22D3EE')}
# The card is a choice too: the ground of Today's scores card and of the iPhone widgets.
# text: what is written on it. edge: the card's own border. line: the outline of a cell, of Tor's arms and of a bar.
# track: the empty part of a bar. faint: the dotted line and the cell insides drawn on a widget.
# aimedge: the line at the two ends of the aim on Load's bar and where the fill of Sleep's bar ends, 1 px wide, where the bar has a white empty part. Load's colours are
# faint on white (Sunny 1.4 to 1), so there the edge holds the aim apart. On Night blue the aim stands on the card itself and needs none.
LIGHTLINE = '#F1ECFF'
CARDS = {'night': dict(name='Night blue', bg='#141B4D', text='#FFFFFF', edge='#4B4180', line=LIGHTLINE, track='transparent', faint='rgba(241,236,255,.3)', aimedge=None, dark=True),
         'soft': dict(name='Soft light', bg='#F3EEFF', text=INK, edge=INK, line=INK, track='#FFFFFF', faint='rgba(91,46,255,.38)', aimedge=INK, dark=False),
         'sunshine': dict(name='Sunshine', bg='#FFE680', text=INK, edge=INK, line=INK, track='#FFFFFF', faint='rgba(20,16,43,.3)', aimedge=INK, dark=False),
         # The card's first violet, --violet in page/style.css since commit 50bf050, as Today's scores card has it in the app: white text, an ink
         # edge and an ink line round a cell. Sergio, Dec 30, 2026, 16:45 UTC: "i also want violet option".
         # halo: a thin light edge outside the ink line of a cell that is near the card. The cell's colour does not change.
         'violet': dict(name='Violet', bg='#5B2EFF', text='#FFFFFF', edge=INK, line=INK, track='#FFFFFF', faint='rgba(255,255,255,.6)', aimedge=INK, dark=False, halo=LIGHTLINE)}
AIMEDGE = 1                         # how wide that line is, in px
HALO_NEAR, HALO_WIDE = 90, 1        # a cell under 90 from the card, in CIE Lab, gets the edge. It is 1 px wide, at every size
DRAWN = ('night', 'soft', 'sunshine')   # the cards every sheet shows. Violet came last and has one row, on the sheet of all the pairs
START = dict(load='grape', card='night')   # what a new install has
NOW = dict(START)                   # the pair being drawn
VIOLET = CARDS['violet']['bg']
def blend(a, b, t):
    """The colour t of the way from a to b."""
    return '#' + ''.join('%02X' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def contrast(a, b):
    lum = lambda c: sum(k * (v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))))
    x, y = sorted((lum(a), lum(b))); return (y + .05) / (x + .05)
def lab(c):
    r, g, b = ((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    x, y, z = (.4124 * r + .3576 * g + .1805 * b) / .9505, .2126 * r + .7152 * g + .0722 * b, (.0193 * r + .1192 * g + .9505 * b) / 1.089
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))
def apart(a, b):
    """How far two colours are from each other, in CIE Lab. Lime and red are 125 apart, Sleep's blue and its pale 27."""
    return math.dist(lab(a), lab(b))
def flat(c):
    """What a cell of this colour needs. bar: its bar under the cell. pale: what is not filled of Load under its aim, 34 parts of
    the colour and 66 of white. The number is white where white reads better on the colour than ink."""
    ink, white = contrast(c, INK), contrast(c, '#FFFFFF'); assert max(ink, white) >= 4.5, 'the number is hard to read on %s' % c
    return dict(a=c, bar=c, pale=blend('#FFFFFF', c, .34), white=white > ink, reads=max(ink, white))
ROWS = dict(sleep=flat(BLUE), tor=flat(LIME), red=flat(RED), lilac=flat(LILAC), load=flat(LOADS[START['load']][1]))
def use(load=None, card=None):
    """Draws what follows in this pair of choices. With nothing, in the pair a new install has."""
    NOW.update(load=load or START['load'], card=card or START['card']); ROWS['load'] = flat(LOADS[NOW['load']][1])

# Every pair must stay readable, and red must still read as over the aim. The script stops when one of these fails.
FAR, NEAR, SEEN = 30, 20, 3         # two colours with two meanings; two of Load's choices; a line on its ground, as a contrast
FIXED = (('Sleep', BLUE), ('Tor', LIME), ('red', RED))
SINKS = []                          # the pairs where only the line holds Load apart from the card
for _i, (_k, (_n, _c)) in enumerate(LOADS.items()):
    for _m, _d in FIXED: assert apart(_c, _d) >= FAR, '%s is too near %s: %.0f' % (_n, _m, apart(_c, _d))
    for _m, _d in list(LOADS.values())[_i + 1:]: assert apart(_c, _d) >= NEAR, '%s is too near %s: %.0f' % (_n, _m, apart(_c, _d))
    for _ck, _card in CARDS.items():
        if apart(_c, _card['bg']) < FAR: SINKS.append((_k, _ck))
for _ck, _card in CARDS.items():
    # On Violet the ink line is 2.9 to 1, as it is in the app today: there the light edge holds a near cell apart
    assert contrast(_card['text'], _card['bg']) >= 4.5 and contrast(_card.get('halo', _card['line']), _card['bg']) >= SEEN, 'the words or a cell\u2019s line are lost on %s' % _card['name']
    for _n, _c in LOADS.values():   # the aim on Load's bar: on its own it must stand off what is under it, or it has an ink edge that does
        _under = _card['bg'] if _card['track'] == 'transparent' else _card['track']
        assert contrast(_c, _under) >= SEEN or (_card['aimedge'] and contrast(_card['aimedge'], _under) >= SEEN), 'the aim in %s is lost on a bar on %s' % (_n, _card['name'])
    for _m, _d in FIXED + (('lilac', LILAC),): assert apart(_d, _card['bg']) >= FAR, '%s sinks into %s: %.0f' % (_m, _card['name'], apart(_d, _card['bg']))
def inside(d, r, k, pale=None, level=-10):
    """The body, cut to the outline d, in the box of 56: one flat colour. level: with pale, the fill starts there."""
    under = '<rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % pale if pale else ''
    return '<defs><clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)">%s<rect x="-10" y="%.2f" width="76" height="80" fill="%s"/></g>' % (k, d, k, under, level, r['a'])
DARK = [False]                      # drawing on a dark card, Night blue
HALO = [None]                       # drawing on a card with a light edge for the cells near it: that card
def near(c):
    """This colour is near the card being drawn, so its cell gets the light edge."""
    return bool(HALO[0]) and apart(c, HALO[0]['bg']) < HALO_NEAR
def paint(name, ground, state=None):
    """Round two's paint, with the colour of the row. On a dark card the body's line is light. The nightcap is white, so its own line stays ink."""
    p = S.paint(LIME, ground, state)
    if state or ground == 'tint': return dict(p, row=None)
    r = ROWS[name]; p.update(row=r, strong=r['a'], ink='#fff' if r['white'] else INK)
    if DARK[0]: p['edge'] = LIGHTLINE
    return p
def body(d, p, line, level=None, pale=None):
    """The body: round two's for an old score, none and one colour. level: Load under its aim and a medium Sleep, filled from
    there down. pale: what is above it, where that is not the row's own."""
    if not p['row']: return S.body(d, p, [(-10, -10 if level is None else level, 76, 80, p['strong'])], line)
    s = inside(d, p['row'], S.key(), (pale or p['row']['pale']) if level is not None else None, -10 if level is None else level)
    if p['edge'] and near(p['row']['a']):    # under the body and its ink line, so that it shows only outside them
        s = '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" %s/>' % (d, HALO[0]['halo'], line + 2 * HALO_WIDE, S.NS) + s
    if p['edge']: s += '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" %s/>' % (d, p['edge'], line, S.NS)
    return s
AIM, DIMLINE, NS, FOOT = S.AIM, S.DIMLINE, S.NS, S.FOOT
svg, sec, tiles, tile, ln = S.svg, S.sec, S.tiles, S.tile, S.ln

# ---------- the colours. Colour follows the number ----------
SLEEPCOL = {'Charged': 'sleep', 'Steady': 'sleep', 'Low': 'sleep', 'Empty': 'red'}    # good from 67, medium 34 to 66, bad 33 and under. From 75 a good night adds the sparks
def srng(v):
    """Sleep's own steps, picked by Sergio on Dec 29, 2026. Not those of Tor's live ATP, which keeps 75, 45 and 15."""
    return 'Charged' if v >= 75 else 'Steady' if v >= 67 else 'Low' if v >= 34 else 'Empty'
LOADCOL = {'under': 'load', 'inside': 'load', 'over': 'red', None: 'lilac'}   # under the aim the cell is a pale tint of its colour and fills with it
# ---------- Sleep: round two's bean in its nightcap, in its colours ----------
CAP = (14.9, 10.4, -17, .71)       # where the cap is, its turn and its size. Round two's cap was 14.8, 9.7, -17, .74: its line left the box
CAPD = ((-9, 0), (-8.5, -9), (0, -13.5), (6.5, -11.5), (11.5, -10), (14.5, -6.5), (15.5, -3))   # the two curves of its top
def captop():
    """The highest point of the cap in the box of 56, without its line."""
    x0, y0, turn, k = CAP; r = math.radians(turn); pts = [(-11 + 2.3 * (1 - math.cos(a)), 0.1 - 2.3 * math.sin(a)) for a in (i * math.pi / 40 for i in range(21))]
    for i in (0, 3):
        a, b, c, d = CAPD[i:i + 4]
        pts += [tuple((1 - t) ** 3 * a[j] + 3 * (1 - t) ** 2 * t * b[j] + 3 * (1 - t) * t * t * c[j] + t ** 3 * d[j] for j in (0, 1)) for t in (n / 60 for n in range(61))]
    pts += [(14.3 + 3.2 * math.cos(i * math.pi / 30), -1.2 + 3.2 * math.sin(i * math.pi / 30)) for i in range(60)]
    return min(y0 + k * (x * math.sin(r) + y * math.cos(r)) for x, y in pts)
assert captop() - 1 * 56 / 57 >= .1, 'the line of the cap leaves the box of 56'       # half of the thickest line: 2 px, drawn as small as 57 wide
def cap(p, line):
    """Round two's nightcap, a little smaller and lower, so that its line too stays in the box of 56."""
    return S.cap(p, line).replace('translate(14.800 9.700) rotate(-17) scale(.74)', 'translate(%s %s) rotate(%s) scale(%s)' % CAP)
def sleep_cell(v, ground='violet', old=False, line=2):
    state = 'none' if v is None else 'old' if old else None
    r = None if state else srng(v)
    p = paint(SLEEPCOL.get(r, 'sleep'), ground, state)
    s = body(S.BEAN, p, line, HALF if r == 'Low' else None, SLEEP_PALE) + cap(p, line) + S.eyes(S.SEYES[r] if r else 'shut', p)
    if r == 'Charged': s += S.sparks(p, ((43, 11.5, 3.6, 1), (49.5, 19.5, 2.4, .8)))
    return s + S.number('--' if v is None else str(v), p)

# ---------- Load: a cell like Tor, with barbell C across the chest ----------
CELL = T.blob(26.2, 2.1)            # Tor's outline with another start, so it is his sibling and not his copy
BAR_Y, PLATE_X, BAR_END, HANDS = 20.0, 6.2, 3.4, (14.5, 41.5)   # the bar, the middle of its main plates, where it ends, the two hands
TALL, BEND, MORE, RX = 10.0, 1.2, 6.0, 1.3                       # its large plates, how far its ends drop over the aim, the plate added then, a plate's round corner
def plates(w, state=None):
    """Every plate of one side pair: (x of its middle, y of its middle, width, height, turn in degrees)."""
    bend = BEND if w == 'over' else 0; out = []
    size = (2.4, 5.2) if (state or w is None) else (3.6, 8.0) if w == 'under' else (4.4, TALL)
    at = lambda x: BAR_Y + bend * (1 - 2 * (1 - abs(x - 28) / 26.4) ** 2) if bend else BAR_Y      # on the bent bar
    for side, x in ((-1, PLATE_X), (1, 56 - PLATE_X)):
        out.append((x, at(x), *size, side * bend * 4))
        if w == 'over': x2 = x - side * 4.3; out.append((x2, at(x2), 2.6, MORE, side * bend * 4))    # one more plate, inside
    return out
def corners(w):
    """The middles of the round corners of every plate."""
    for x, y, wd, h, turn in plates(w):
        r = math.radians(turn)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cx, cy = sx * (wd / 2 - RX), sy * (h / 2 - RX)
                yield x + cx * math.cos(r) - cy * math.sin(r), y + cx * math.sin(r) + cy * math.cos(r)
STATES = ('under', 'inside', 'over', None)
for _w in STATES:                   # the barbell must be inside the circle of the round watch part, with the dark line round it on Black
    _far = max([math.hypot(x - 28, y - 28) + RX for x, y in corners(_w)] + [math.hypot(BAR_END - 28, BAR_Y + (BEND if _w == 'over' else 0) - 28) + 1])
    assert _far + .4 <= 28, 'the barbell leaves the circle of the round part: %s' % _w

# The aim lines. Fixed marks: Sergio said yes on Dec 29, 2026 (docs/three-cells.md): they do not show where today's aim is, and
# they do not move with the aim: they stand in the one place that is free at every aim, under the plates
# and beside the number, where the cell is widest. The fill is measured against them.
HIGH_Y, LOW_Y, THICK = 29.0, 34.6, 2.2        # the middle of the upper lines and of the lower ones, which the fill runs to, and how thick a line is
LINE_IN, LINE_OUT = 6.9, 1.2                  # a line runs from 1.2 outside the wall to x = 6.9, and the same mirrored on the right
NUMBER = (7.9, 27.1)                          # the widest Load number, 20.0, at size 19: where its ink starts on the left, and its top. Measured in Chromium
_pts = [tuple(map(float, p.split())) for p in CELL[1:-1].split('L')]
def wall(y):
    """Where the body's wall is at this height: its left and its right."""
    xs = [x0 + (x1 - x0) * (y - y0) / (y1 - y0) for (x0, y0), (x1, y1) in zip(_pts, _pts[1:] + _pts[:1]) if (y0 - y) * (y1 - y) <= 0 and y0 != y1]
    return min(xs), max(xs)
def lines():
    """The four lines: (x, y, width, height)."""
    out = []
    for y in (HIGH_Y, LOW_Y):
        l, r = wall(y); out += [(l - LINE_OUT, y - THICK / 2, LINE_IN - l + LINE_OUT, THICK), (56 - LINE_IN, y - THICK / 2, r + LINE_OUT - 56 + LINE_IN, THICK)]
    return out
CLEAR = 1.0                                   # what stays free round a line, in the box of 56: about a point on the watch
assert HIGH_Y - THICK / 2 - max(y + RX + .4 for w in STATES for _, y in corners(w)) >= CLEAR, 'an aim line meets the plates'
assert NUMBER[0] - LINE_IN >= CLEAR, 'an aim line meets the widest number'
assert LOW_Y - HIGH_Y - THICK >= 3, 'the two aim lines run together on the watch'
for _x, _y, _w, _h in lines():
    assert _x >= 0 and _x + _w <= 56 and all(math.hypot(x - 28, y - 28) <= 28 for x in (_x, _x + _w) for y in (_y, _y + _h)), 'an aim line leaves the box or the circle of the round part'
def level(v, aim):
    """Where the fill ends under the aim: at the foot with no Load, and at the low line as Load reaches the aim."""
    return FOOT - (FOOT - LOW_Y) * min(v / aim[0], 1)
def barbell(w, p, ground, state):
    """w: under, inside, over, or None with no aim. The plates say it too: collars only with no aim, small plates under,
    large inside, and over the aim one more plate a side and a bar that bends."""
    flat, tint = ground == 'black', p['tint']
    col = '#fff' if flat and not state else 'rgba(255,255,255,.92)' if tint else p['ink']
    case = INK if flat and not state else 'rgba(0,0,0,.5)' if tint else None
    bend = BEND if w == 'over' else 0; x0, x1 = BAR_END, 56 - BAR_END
    d = 'M%s %.2fQ28 %.2f %s %.2f' % (x0, BAR_Y + bend, BAR_Y - bend, x1, BAR_Y + bend) if bend else 'M%s %sH%s' % (x0, BAR_Y, x1)
    s = ''.join('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (d, c, k) for c, k in ((case, 3.6), (col, 2.0)) if c)
    edge = ' stroke="%s" stroke-width=".800"' % case if case else ''
    s += ''.join('<rect x="%.2f" y="%.2f" width="%s" height="%s" rx="%s" fill="%s"%s transform="rotate(%s %.2f %.2f)"/>' % (x - wd / 2, yy - h / 2, wd, h, RX, col, edge, turn, x, yy)
                 for x, yy, wd, h, turn in plates(w, state))
    fist = dict(fill='#fff', stroke='rgba(0,0,0,.55)') if tint else dict(fill=p['strong'], stroke=p['edge'] or p['ink'])
    return s + ''.join('<circle cx="%s" cy="%.2f" r="2.100" fill="%s" stroke="%s" stroke-width="1.100"/>' % (x, BAR_Y - bend * .55, fist['fill'], fist['stroke']) for x in HANDS)
def load_cell(v, ground='violet', aim=AIM, old=False, line=2, small=False):
    state = 'none' if v is None else 'old' if old else None
    w = None if state or not aim else S.where(v, aim)
    p = paint(LOADCOL[w], ground, state)
    s = body(CELL, p, line, level(v, aim) if w == 'under' else None)
    if w: s += ''.join('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx=".5" fill="%s"/>' % (*r, 'rgba(255,255,255,.92)' if p['tint'] else p['ink']) for r in lines())
    s += S.eyes(S.LEYES[w] if w else 'shut' if state else 'open', p, halo=p['tint'] and w == 'over')
    s += barbell(w, p, ground, state)
    if w == 'over' and not small: s += '<g transform="translate(-2.5 2)">%s</g>' % S.drop(p, line)
    return s + S.number('--' if v is None else '%.1f' % v, p, S.LSIZE)

# ---------- Tor: half full on Ease off, melted on Rest, and his arms ----------
TORROW = {'go': 'tor', 'ease': 'tor', 'rest': 'red'}
# The arms, one pose for each of Tor's colours. Each is the left arm in the box of 56: where it leaves the body, the two handles of
# its curve, where it ends, and the middle of the fist. The right arm is its mirror. They are drawn behind the body.
POSES = {'go': ((5.5, 36), (-2.5, 36), (-5.5, 28), (-2, 21), (-2.5, 19)),            # good: both arms up, flexing. As drawn in set 3
         'ease': ((5, 29.5), (-3.5, 29.5), (-6.5, 37), (.6, 41.2), (1.6, 43.2)),      # medium: hands on his hips, elbows out
         'rest': ((6.5, 46), (2, 46), (0, 48.2), (-1.4, 50), (-2.6, 50.9))}           # bad: both arms on the ground
FIST = 4.2
ARMS = [False]                      # the place being drawn has room for the arms
def reach(band, px, line=2):
    """How far the arms stand out of the box of 56 on each side, in px at this width."""
    a, b, c, d, f = POSES[band]; out = min(min((1 - t) ** 3 * a[0] + 3 * (1 - t) ** 2 * t * b[0] + 3 * (1 - t) * t * t * c[0] + t ** 3 * d[0] for t in (i / 50 for i in range(51))), f[0] - FIST)
    return -out * px / 56 + line / 2
def arms(band, fill, stroke, line):
    st = 'stroke="%s" stroke-width="%s" stroke-linecap="round" %s' % (stroke, line, NS)
    a, b, c, d, f = POSES[band]; m = lambda q: (56 - q[0], q[1])
    path = ''.join('M%.2f %.2fC%.2f %.2f %.2f %.2f %.2f %.2f' % (*x(a), *x(b), *x(c), *x(d)) for x in (lambda q: q, m))
    return '<path d="%s" fill="none" %s/>' % (path, st) + ''.join('<circle cx="%.2f" cy="%.2f" r="%s" fill="%s" %s/>' % (*x, FIST, fill, st) for x in (f, m(f)))
_tor = T.tor
def melted(r=26.2, seed=.6):
    """Tor on Rest: his outline 108% as wide and 78% as high, on the same foot."""
    pts = []
    for i in range(72):
        t = 2 * math.pi * i / 72; rr = r + 1.1 * math.sin(3 * t + seed) + .6 * math.sin(5 * t + 2 * seed)
        pts.append('%.2f %.2f' % (28 + rr * math.cos(t) * 1.08, 54 + (28 + rr * math.sin(t) - 54) * .78))
    return 'M' + 'L'.join(pts) + 'Z'
MELTED, SUNK = melted(), 14.5 + 6.6            # his body on Rest, and the height of his eyes there
def tired(s, band, ink, tint):
    """The eyes of round one's Tor, made those of Ease off or Rest: half covered by a heavy lid, or round and looking down with
    a line under each."""
    y = 14.5
    for x in (21.5, 34.5):
        if band == 'ease':
            was = '<path d="M%s %sa2.600 2.600 0 0 0 5.200 0z" fill="%s"/>' % (x - 2.6, y, ink)
            new = ('<path d="%s" fill="%s"/><circle cx="%s" cy="%.2f" r=".800" fill="#fff"/>' % (S.under(x, y, S.LID), ink, x + .9, y + 1.15)
                   + S.lid(x, y, ink, 2))
        else:
            was = '<path d="M%s %sq2.600 2.800 5.200 0" fill="none" stroke="%s" stroke-width="1.500" stroke-linecap="round"/>' % (x - 2.6, y - .4, ink)
            new = ('<circle cx="%s" cy="%.2f" r="3.200" fill="%s" stroke="%s" stroke-width="1.300"/><circle cx="%s" cy="%.2f" r="1.500" fill="%s"/>' % (x, SUNK, 'none' if tint else '#fff', ink, x, SUNK + 1.2, ink)
                   + '<path d="M%.2f %.2fq2.700 2 5.400 0" fill="none" stroke="%s" stroke-width="1.200" stroke-linecap="round"/>' % (x - 2.7, SUNK + 4.9, ink))
        s = s.replace(was, new)    # with happy eyes there is nothing to change
    return s
def tor_cell(n, band, px, mode='ink', arms_=False, line=2, dark=False, old=False, **k):
    """Round one's Tor, in the colours above. arms_ still gives him happy eyes: Load is inside its aim. Whether the arms are
    drawn is up to the place (ARMS), and their pose follows his colour."""
    arms_ = k.pop('arms', arms_); assert not k
    s = _tor(n, band, px, mode, arms_, line, dark, old)
    s = re.sub(r'<path d="M5\.500 36c[^>]*/>(?:<circle cx="(?:-2\.5|58\.5)" cy="19"[^>]*/>){2}', '', s)
    if n is None or old or not band: return s
    r = ROWS[TORROW[band]]; edge = LIGHTLINE if DARK[0] else INK
    s = tired(s, band, '#fff' if mode == 'tint' else INK, mode == 'tint')
    if band == 'rest':
        s = s.replace(T.BLOB, MELTED).replace('y="40" text-anchor="middle"', 'y="47" text-anchor="middle"')
        s = s.replace('font-size:%spx' % 22.0, 'font-size:20px').replace('font-size:%spx' % 22, 'font-size:20px').replace('font-size:%spx' % (22 * .8), 'font-size:16px')
    if mode != 'tint':
        m = re.search(r'<path d="([^"]+)" fill="%s" ([^>]*)/>' % T.BAND[band][0], s); assert m and not r['white']
        outline = '<path d="%s" fill="none" %s/>' % (m.group(1), m.group(2).replace('stroke="%s"' % INK, 'stroke="%s"' % edge)) if m.group(2) else ''
        s = s.replace(m.group(0), inside(m.group(1), r, S.key(), LIME_PALE if band == 'ease' else None, HALF if band == 'ease' else -10) + outline)
    if ARMS[0]:
        a = arms(band, 'none', '#fff', line) if mode == 'tint' else arms(band, r['a'], edge if mode == 'ink' else r['a'], line)
        s = s.replace('>', '>' + a, 1)
    return s
T.tor = tor_cell
class place:
    """with place(): the drawings in it stand on a card. dark: on Night blue. arms: there is room for Tor's arms."""
    def __init__(self, dark=False, arms=True): self.dark, self.arms = dark, arms
    def __enter__(self): self.was = ARMS[0], DARK[0]; ARMS[0], DARK[0] = self.arms, self.dark
    def __exit__(self, *x): ARMS[0], DARK[0] = self.was
def card(k=None): return CARDS[k or NOW['card']]
def aimedge(c):
    """The style of the aim's two ends on this card's bars."""
    return 'box-sizing:border-box;border-left:%dpx solid %s;border-right:%dpx solid %s' % (AIMEDGE, c['aimedge'], AIMEDGE, c['aimedge']) if c['aimedge'] else ''
def fillend(c):
    """The same line where the fill of Sleep's bar ends: the blue is 2.1 to 1 on white."""
    return 'box-sizing:border-box;border-right:%dpx solid %s' % (AIMEDGE, c['aimedge']) if c['aimedge'] else ''

# ---------- the three. G's watch, Today, face and Lock Screen draw them by the key 's' ----------
F = 's'
def sleep(f, v, px, ground='violet', old=False): return svg(px, sleep_cell(v, ground, old, ln(px)))
def loadp(f, v, px, ground='violet', aim=AIM, old=False): return svg(px, load_cell(v, ground, aim, old, ln(px), px < S.SMALL))
G.sleep, G.loadp = sleep, loadp; G.FAM[F] = (None, None)
atp, tor = S.atp, S.tor
Sl = lambda v, px=76, g='light', old=False: sleep(F, v, px, g, old)
Ld = lambda v, px=76, g='light', aim=AIM, old=False: loadp(F, v, px, g, aim, old)
trio = lambda px, g, ld=12.6, sv=84, r=72: Sl(sv, px, g) + atp(r, px, g) + Ld(ld, px, g)
def today(*x, sv=84, slept=(7, 42), look=None, **k):
    """Today's scores card, on the chosen card. Tor has his arms here."""
    c = card(look); col = ROWS[SLEEPCOL[srng(sv)]]['bar']; G.PINK, G.LIME = col, ROWS['load']['bar']   # the bar under Sleep takes the cell's colour, and Load's aim on its bar Load's
    try:
        HALO[0] = c if 'halo' in c else None
        with place(c['dark']): out = G.today(F, *x, sv=sv, **k)
    finally: G.PINK, G.LIME = PINK, LIME; HALO[0] = None
    was, now = 'width:%d%%;background:%s' % (sv, col), 'width:%.0f%%;background:%s;%s' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, col, fillend(c))
    assert was in out and '7:42 of 8:00' in out and 'class="cell"' in out  # the bar is the hours slept of the hours needed, not the score
    out = out.replace('class="cell"', 'class="cell" style="background:%s;color:%s;border-color:%s"' % (c['bg'], c['text'], c['edge']), 1)
    # The two bars take the card's line and empty part, as on the widgets, and the aim its edge
    bar, aim = 'height:10px;background:#fff;border:2px solid #14102B;border-radius:6px', 'top:0;bottom:0;background:%s"' % ROWS['load']['bar']
    assert out.count(bar) == 2 and out.count(aim) == 1
    out = out.replace(bar, 'height:10px;background:%s;border:2px solid %s;border-radius:6px' % (c['track'], c['line'])).replace(aim, aim[:-1] + ';%s"' % aimedge(c))
    return out.replace(was, now).replace('7:42 of 8:00', '%d:%02d of 8:00' % slept)
parts, dark, wb, wz, two = S.parts, G.dark, G.wbody, G.wz, G.two
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
S.BG.update({k: v['bg'] for k, v in CARDS.items()})
LOW, HIGH = (0, 5.5), (16.5, 19.5)  # a low aim, as on a Rest day, and a high one
swatch = lambda c, t: '<span style="display:inline-flex;align-items:center;gap:6px;margin:0 12px 6px 0"><i style="width:22px;height:22px;border-radius:7px;border:2px solid #14102B;background:%s"></i>%s</span>' % (c, t)
note = lambda t: '<div style="margin:4px 0 8px;font-size:14px;color:#4A4563">%s</div>' % t
def wide(name, title, lead, body, w):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (T.CSS, w, title, lead, body))
KEYS = DRAWN                        # the three cards, as grounds of a tile
G_ = 'violet'                       # the paint of a cell that stands on a card: with its line
def on(k, f):
    """Draws f() as it stands on this card."""
    with place(CARDS[k]['dark']): return f()
def grounded(g, f, arms=False):
    """f(paint) on the ground g of a tile: a card, Light or Black."""
    if g in CARDS:
        with place(CARDS[g]['dark'], arms): return f(G_)
    return f(g)
trio_ = lambda px, ld=12.6, sv=84, r=72: lambda g: Sl(sv, px, g) + atp(r, px, g) + Ld(ld, px, g)
def tri(px, g, *a): return grounded(g, trio_(px, *a))
def choices(f):
    """f() once for each of Load's five colours, then back to the one being drawn."""
    was = NOW['load']; out = []
    for k in LOADS: use(k, NOW['card']); out.append((k, f()))
    use(was, NOW['card']); return out
CARDWORDS = ', '.join(c['name'] for c in CARDS.values())

# 0. The three
def posed(band, v, px, g='light', inside=False):
    if g in CARDS:
        with place(CARDS[g]['dark']): return tor(str(v), band, px, 'violet', arms=inside)
    with place(): return tor(str(v), band, px, g, arms=inside)
POSE = (('go', 72, 'Good: both arms up, flexing'), ('ease', 48, 'Medium: hands on his hips'), ('rest', 12, 'Bad: melted, arms on the ground'))
def armrow(px, g, h, inside=True):
    return tiles([(posed(b, v, px, g, inside and b == 'go'), g, t if px > 90 else t.split(':')[0]) for b, v, t in POSE], h)
def three():
    c = NOW['card']; name = LOADS[NOW['load']][0]
    out = sec('A good day, on Today', 'Sleep 84, ATP 72, Load 12.6 inside its aim of 11.5 to 14.5. Load is %s and the card %s: what a new install has. Real size' % (name, card()['name']), today())
    out += sec('The three, without the card', 'Enlarged, then at the size of Today, then at the size of the watch', tiles([(tri(108, 'light'), 'light', 'Enlarged, Light')], 146)
               + tiles([(tri(96, c), c, 'iPhone Today, real size')], 132) + tiles([(tri(57, 'light'), 'light', 'Watch, real size, Light'), (tri(57, 'black'), 'black', 'Black')], 84))
    out += sec('In the morning', 'Sleep 84, ATP 72, Load 4.2: the cell has begun to fill', today(4.2)
               + '<div style="height:10px"></div>' + tiles([(tri(57, 'light', 4.2), 'light', 'Watch, Light'), (tri(57, 'black', 4.2), 'black', 'Black')], 84))
    out += sec('A medium night, and Load over its aim', 'Sleep 48, ATP 48, Load 17.3. Medium is half full on Sleep and ATP, and Tor has his hands on his hips. Red is over the aim', today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None)
               + '<div style="height:10px"></div>' + tiles([(tri(57, 'light', 17.3, 48, 38), 'light', 'Watch, Light'), (tri(57, 'black', 17.3, 48, 38), 'black', 'Black')], 84))
    out += sec('A bad night', 'Sleep 20, ATP 12, Load 4.2. Red is bad on every cell: Sleep is wide awake, and Tor has melted', today(4.2, band='rest', r='12', sv=20, slept=(2, 10), btn=None))
    out += sec('On Soft light and on Sunshine', 'The same good day. Violet, the fourth card, has its row on the sheet of all the pairs', today(look='soft') + '<div style="height:10px"></div>' + today(look='sunshine'))
    out += sec('Tor&rsquo;s arms', 'One pose for each of his colours. Enlarged, then at the size of Today and of the large widget', armrow(104, 'light', 140) + armrow(96, c, 126) + armrow(76, 'soft', 104))
    out += sec('%s inside the aim, red over it' % name, 'The face and the bar say it too: over the aim the eyes shut tight, a sweat drop falls, a plate is added a side and the bar bends',
               tiles([(grounded(c, lambda g: Ld(12.6, 96, g)), c, 'Inside, 12.6'), (grounded(c, lambda g: Ld(17.3, 96, g)), c, 'Over, 17.3')], 126)
               + tiles([(Ld(12.6, 57, 'light') + Ld(17.3, 57, 'light'), 'light', 'Watch, real size, Light'), (Ld(12.6, 57, 'black') + Ld(17.3, 57, 'black'), 'black', 'Black')], 84))
    out += sec('One colour', 'The Lock Screen and a tinted watch face. Shape alone tells them apart', dark([(Sl(84, 60, 'tint'), 'Sleep'), (atp(72, 66, 'tint'), 'ATP'), (Ld(12.6, 60, 'tint'), 'Load')]))
    return out
T.page('0-the-three', 'The three cells, as settled', 'Sleep is blue on a good night and wears its nightcap. ATP is Tor, in lime, with his arms. Load lifts a barbell across its chest, and its colour is a choice: here Grape. The finish is plain: one flat colour inside the line. Made-up numbers.', three())

# 1. Load in every state
def loads():
    name = LOADS[NOW['load']][0]
    rise = ((0.4, 'Load 0.4'), (4.2, '4.2'), (8.0, '8.0'), (11.2, '11.2, nearly there'))
    out = sec('Under the aim: the cell fills from the foot', 'A pale tint of its colour, and the colour up to where Load is. The fill reaches the lower lines as Load reaches the aim, here 11.5',
              tiles([(Ld(v, 76), 'light', t) for v, t in rise], 104) + ''.join(tiles([(''.join(Ld(v, 57, g) for v, _ in rise), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black'))))
    out += sec('Inside the aim, and over it', '%s inside, with happy eyes and large plates. Red over it: eyes shut tight, a sweat drop, one more plate a side and a bar that bends' % name,
               tiles([(Ld(11.5, 76), 'light', '11.5, just inside'), (Ld(12.6, 76), 'light', '12.6'), (Ld(14.6, 76), 'light', '14.6, just over'), (Ld(20.0, 76), 'light', '20.0, the widest number')], 104))
    out += sec('The two lines a side', 'Ink, 2.2 thick, across the wall of the cell. They are fixed marks: the fill runs up to the lower pair, and they do not show where today&rsquo;s aim is. Enlarged 3 times',
               tiles([(Ld(4.2, 168), 'light', 'Under'), (Ld(20.0, 168), 'light', 'Over, with the widest number')], 196)
               + note('The lines stand under the plates and beside the number, at least 1 away from both in the box of 56. They are in the same place at every aim. The bar under Load shows where today&rsquo;s aim is.'))
    for g, gname in GROUNDS:
        px = 57 if g == 'black' else 76; d = lambda f: grounded(g, f)
        out += sec('Every state, ' + gname, '', tiles([(d(lambda q: Ld(4.2, px, q)), g, 'Under'), (d(lambda q: Ld(12.6, px, q)), g, 'Inside'), (d(lambda q: Ld(17.3, px, q)), g, 'Over'), (d(lambda q: Ld(6.3, px, q, None)), g, 'No aim')], 104)
                   + tiles([(d(lambda q: Ld(9.2, px, q, old=True)), g, 'Old'), (d(lambda q: Ld(None, px, q)), g, 'No number')], 104))
    states = lambda px: lambda q: Ld(4.2, px, q) + Ld(12.6, px, q) + Ld(17.3, px, q) + Ld(6.3, px, q, None)
    for k, x in choices(lambda: ''.join(tiles([(grounded(g, states(76)), g, 'On ' + CARDS[g]['name'])], 104) for g in KEYS)
                        + ''.join(tiles([(states(57)(g), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black')))):
        out += sec('%s, on the three cards and the watch' % LOADS[k][0], 'Under its aim, inside, over, and with no aim. Red is over the aim and lilac is no aim, whatever the choice', x)
    out += sec('No aim', 'With under 7 days of Load there is no aim. Lilac, with collars only: no lines and no fill', tiles([(Ld(v, 76, 'light', None), 'light', 'Load %.1f' % v) for v in (2.1, 6.3, 13.0)], 104))
    for aim, aname in ((LOW, 'A low aim, 0 to 5.5, as on a Rest day'), (AIM, 'The aim of 11.5 to 14.5'), (HIGH, 'A high aim, 16.5 to 19.5')):
        vs = [v for v in (aim[0] * .35, aim[0] * .85, (aim[0] + aim[1]) / 2, aim[1] + 1.4) if v > 0]
        out += sec(aname, 'The lines stay where they are. ' + ('An aim that starts at 0 has no under: the cell has its colour from the first minute' if not aim[0] else 'Under, nearly there, inside, over'),
                   tiles([(''.join(Ld(v, 76, 'light', aim) for v in vs), 'light', 'Light')], 104)
                   + ''.join(tiles([(''.join(Ld(v, 57, g, aim) for v in vs), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black')))
                   + parts([Ld(v, 52, 'black', aim) for v in vs]) + note('The round watch part, real size'))
    out += sec('One colour', 'Under: the fill is the brighter part. Inside and over are one tone: the plates, the bar and the eyes tell them apart',
               dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Ld(9.2, 60, 'tint', old=True), 'Old'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
GROUNDS = (('light', 'Light'),) + tuple((k, 'on ' + CARDS[k]['name']) for k in DRAWN) + (('black', 'Black'),)
T.page('1-load', 'Load in every state', 'Its colour inside the aim, here Grape, and red over it. Under it the cell is a pale tint and fills from the foot. The fill runs to the lower of the two ink lines a side. Lilac with no aim. Then each of the five choices. Made-up numbers.', loads())

# 2. Sleep in every range
def sleeps():
    rows = ((91, 'Good, 75 and up: sparks'), (70, 'Good, 67 to 74'), (48, 'Medium, 34 to 66'), (20, 'Bad, 33 and under'))
    out = sec('The ranges', 'Blue on a good night, half full of it on a medium one, red on a bad one', tiles([(Sl(91, 120) + Sl(70, 120), 'light', 'Good: 91, with two sparks, and 70. Asleep')], 150)
              + tiles([(Sl(48, 120) + Sl(20, 120), 'light', 'Medium 48: eyes half open. Bad 20: wide awake')], 150))
    for g, gname in GROUNDS:
        px = 57 if g == 'black' else 76
        out += sec('Every range, ' + gname, '', tiles([(grounded(g, lambda q: Sl(v, px, q)), g, t) for v, t in rows], 104))
    out += sec('At the cut-offs', 'Good from 67, medium from 34. The sparks come at 75', ''.join(tiles([(Sl(v, 68), 'light', str(v)) for v in vs], 104) for vs in ((75, 74, 67), (66, 34, 33))))
    out += sec('Old, and no number', 'Tor&rsquo;s dim body, and his dashed line', tiles([(Sl(84, 76, g, True), g, 'Old') for g in ('light', 'black')] + [(Sl(None, 76, g), g, 'No number') for g in ('light', 'black')], 104))
    out += sec('The sleeper is never Tor Empty, old or dim', 'The sleeper, then Tor. A sleeper with shut eyes is never red: a red sleeper is wide awake. Only Tor has the z',
               tiles([(Sl(84, 68), 'light', 'Sleep 84'), (Sl(9, 68), 'light', 'Sleep 9'), (Sl(84, 68, 'light', True), 'light', 'Sleep, old'), (Sl(None, 68), 'light', 'Sleep, none')], 104)
               + tiles([(atp(72, 68, 'light'), 'light', 'Tor 72'), (atp(9, 68, 'light'), 'light', 'Tor, Empty'), (atp(64, 68, 'light', True), 'light', 'Tor, old'), (atp(None, 68, 'light'), 'light', 'Tor, none')], 104))
    out += sec('One colour', 'No colour can show. The eyes and the sparks say the range', dark([(Sl(v, 60, 'tint'), t.split(':')[0].split(',')[0] + ' %d' % v) for v, t in rows]))
    return out
T.page('2-sleep', 'Sleep in every range', 'Good is 67 and up, medium 34 to 66, bad 33 and under. From 75 a good night has two sparks. Made-up numbers.', sleeps())

# 3. On the watch
def watch():
    side = lambda *x: '<div style="display:flex;gap:10px;margin-bottom:6px">%s</div>' % ''.join(wz(i, 1) for i in x)
    out = sec('Body, real size', 'Light, then Black. Inside the aim, and Tor is Charged, with his sparks', side(wb(F, now=88, spark=True), wb(F, False, now=88, spark=True)))
    out += sec('Enlarged', 'At 1.7 times, Light then Black', wz(wb(F, now=88, spark=True)) + '<div style="height:10px"></div>' + wz(wb(F, False, now=88, spark=True)))
    out += sec('Under, then over the aim', '', two(wb(F, ld=4.2), wb(F, ld=17.3, band='ease', now=41)) + two(wb(F, False, ld=4.2), wb(F, False, ld=17.3, band='ease', now=41)))
    out += sec('Under the aim, enlarged', 'The fill and the four lines at 1.7 times', wz(wb(F, ld=8.0)) + '<div style="height:10px"></div>' + wz(wb(F, False, ld=8.0)))
    out += sec('A low aim, then a high one', 'Load 2.4 inside 0 to 5.5, and Load 13.9 under 16.5 to 19.5. The lines stay clear of the plates and the number',
               two(wb(F, ld=2.4, aim=LOW, band='rest', now=22, morning=31), wb(F, ld=13.9, aim=HIGH)) + two(wb(F, False, ld=2.4, aim=LOW, band='rest', now=22, morning=31), wb(F, False, ld=13.9, aim=HIGH)))
    out += sec('An old score, then none', '', two(wb(F, old=True), wb(F, none=True)) + two(wb(F, False, old=True), wb(F, False, none=True)))
    each = choices(lambda: (tri(57, 'light'), tri(57, 'black')))
    out += sec('Load&rsquo;s five colours on the watch', 'The watch draws the colour chosen on the iPhone. Real size, Light then Black. The watch has no card: it keeps Light and Black',
               ''.join(tiles([(a, 'light', LOADS[k][0]), (b, 'black', LOADS[k][0])], 80) for k, (a, b) in each))
    face = lambda ld=12.6: '<div style="zoom:1.5;border:5px solid #2a2a2e;border-radius:55px;width:max-content;margin-bottom:8px">%s</div>' % G.face(F, ld)
    out += sec('Watch face, Black', 'The round Load part beside Tor, at 1.5 times. Inside the aim, under it, over it', face() + face(4.2) + face(17.3))
    out += sec('Watch face, real size', 'Inside the aim, then under it', '<div style="display:flex;gap:10px">%s%s</div>' % (G.face(F), G.face(F, 4.2)))
    with place(): armed = side(wb(F, now=72), wb(F, False, now=72)) + side(wb(F, ld=17.3, band='ease', now=41), wb(F, ld=4.2, band='rest', now=12, morning=14))
    out += sec('Tor&rsquo;s arms are left off on the watch', 'Not used. Drawn here to show why: on the Body screen the three stand 6 apart, and the arms need %.0f to %.0f a side, so they touch Sleep and Load. Real size' % (reach('ease', 57, 1.7), reach('go', 57, 1.7)), armed)
    out += sec('And on the round part', 'Not used. The circle cuts the arms off, and beside the clock there is no room to make Tor smaller. Tor&rsquo;s part, real size, Black then Light',
               parts([posed(b, v, 52, 'black') for b, v, _ in POSE]) + '<div style="height:8px"></div>' + parts([posed(b, v, 52, 'light') for b, v, _ in POSE], True))
    for g, light in (('black', False), ('light', True), ('tint', False)):
        out += sec('The round part, real size, ' + {'black': 'Black', 'light': 'Light', 'tint': 'one colour'}[g], 'Under at 4.2 and at 10.9, inside, over, no aim, no number',
                   parts([Ld(4.2, 52, g), Ld(10.9, 52, g), Ld(12.6, 52, g), Ld(17.3, 52, g), Ld(6.3, 52, g, None), Ld(None, 52, g)], light))
    return out
wide('3-on-the-watch', 'On the watch', 'The Body screen and the watch face, in Light and Black, at real size and enlarged. Tor has no arms on the watch. Load is Grape here, then each of its five colours. Made-up numbers.', watch(), 480)

# 4. On the iPhone
W = T.W
def wbar(inner, w='100%'):
    c = card(); return '<div style="position:relative;box-sizing:border-box;width:%s;height:10px;border:2px solid %s;border-radius:5px;margin-top:5px;background:%s">%s</div>' % (w, c['line'], c['track'], inner)
def sleepbar(sv, slept, w='100%'):
    return wbar('<i style="position:absolute;left:0;top:0;bottom:0;width:%.0f%%;border-radius:3px 0 0 3px;background:%s;%s"></i>' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, ROWS[SLEEPCOL[srng(sv)]]['bar'], fillend(card())), w)
def loadbar(ld, aim, w='100%'):
    """The whole scale of 0 to 21, with the aim in Load's colour and a mark with a white middle at the Load so far."""
    return wbar('<i style="position:absolute;left:%.1f%%;width:%.1f%%;top:0;bottom:0;background:%s;%s"></i><i style="position:absolute;box-sizing:border-box;left:calc(%.1f%% - 4px);top:-6px;width:8px;height:18px;border-radius:4px;background:#fff;border:2px solid %s"></i>'
                % (aim[0] / .21, (aim[1] - aim[0]) / .21, ROWS['load']['bar'], aimedge(card()), min(ld, 21) / .21, INK), w)
def insides(w, h):
    """The faint cell insides of a widget, in the card's faint colour in place of the violet ones."""
    c = card(); return re.sub(r'#4A22E0|#4F27EA', c['faint'].replace('.38', '.12').replace('.3)', '.1)'), W.organelles(w, h))
def ground(more=''):
    c = card(); return 'background:%s;color:%s;border-color:%s;%s' % (c['bg'], c['text'], c['edge'] if c['dark'] else INK, more)
MEM = lambda more='': '<div class="mem" style="border-color:%s;%s"></div>' % (card()['faint'], more)
def large(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The large widget as apple/PhoneWidget/Views.swift builds it, on the chosen card: the names over the drawings, 78 wide and Tor 76, a bar
    under Sleep with the hours slept of 8:00, and a bar under Load with the aim and a mark at the Load. The four health cells are those of docs/widgets."""
    inside = aim[0] <= ld <= aim[1]; c = card()
    words = lambda t: '<div style="font-size:14px;line-height:17px;margin-top:2px;white-space:nowrap">%s</div>' % t
    one = lambda n, d, under: ('<div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div>'
                               '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>%s</div>') % (n, d, under)
    with place(c['dark']):
        cells3 = (one('Sleep', Sl(sv, 78, G_), sleepbar(sv, slept, '76px') + words('%d:%02d of 8:00' % slept)) + one('ATP', tor(str(r), band, 76, 'violet', arms=inside and band == 'go'), '')
                  + one('Load', Ld(ld, 78, G_, aim), loadbar(ld, aim, '76px') + words('aim %g&ndash;%g' % aim)))
    top = ('<div style="position:relative;box-sizing:border-box;border-bottom:2px solid #14102B;height:192px;padding:12px 16px;%s">%s%s'
           '<div style="position:relative;display:flex;align-items:flex-start">%s</div></div>') % (ground(), insides(360, 190), MEM('inset:6px 6px 5px'), cells3)
    cells = ''.join([W.hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME), W.hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME),
                     W.hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff'), W.hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff')])
    return '<div class="wg L pg" style="color:#14102B">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 11px 0">%s</div></div>' % (top, cells)
def reading(name, n, unit, bar, right=False):
    return ('<div style="text-align:%s"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div><div class="d" style="font-size:30px;line-height:34px;white-space:nowrap">%s%s</div>%s</div>'
            % ('right' if right else 'left', name, n, ' <span style="font:500 14px \'DM Sans\'">%s</span>' % unit if unit else '', bar))
def medium(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The medium Body widget as built since Dec 29, 2026, on the chosen card: Tor 124 wide, Sleep on the left, Load on the right, each a name, a number and a bar.
    docs/widget-cells.md has the layout with three cells that replaces it."""
    with place(card()['dark']): mid = tor(str(r), band, 124, 'violet', arms=aim[0] <= ld <= aim[1] and band == 'go')
    return ('<div class="wg M" style="%s">%s%s<div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 128px minmax(0,1fr);gap:10px;align-items:center">%s<div style="display:flex;justify-content:center">%s</div>%s</div></div>'
            % (ground(), insides(360, 166), MEM(), reading('Sleep', '%d:%02d' % slept, 'h', sleepbar(sv, slept)), mid, reading('Load', '%.1f' % ld, '', loadbar(ld, aim), True)))
def small(ld=12.6, r=72, band='go', aim=AIM):
    """The small ATP widget as built, on the chosen card: Tor 100 wide, then Load, its number and its bar. It has no Sleep."""
    with place(card()['dark']): t = tor(str(r), band, 100, 'violet', arms=aim[0] <= ld <= aim[1] and band == 'go')
    return ('<div class="wg S" style="%s">%s%s<div style="position:absolute;left:0;right:0;top:11px;display:flex;justify-content:center">%s</div>'
            '<div style="position:absolute;left:16px;right:16px;bottom:15px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14px">Load</b><span class="d" style="font-size:22px;line-height:24px">%.1f</span></div>%s</div></div>'
            % (ground(), insides(166, 166), MEM(), t, ld, loadbar(ld, aim).replace('margin-top:5px', 'margin-top:3px')))
row = lambda *x: '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px">%s</div>' % ''.join(x)
def oncard(k, f):
    was = NOW['card']; use(NOW['load'], k)
    try: return f()
    finally: use(NOW['load'], was)
def phone():
    name = LOADS[NOW['load']][0]
    out = sec('iPhone Today', 'Inside the aim, on Night blue. The bar under Sleep is blue, and Load&rsquo;s aim on its bar has Load&rsquo;s colour', today())
    out += sec('Under the aim, in the morning', '', today(4.2)) + sec('Over the aim, after a medium night', 'The bar under Sleep is blue, and shorter', today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None))
    out += sec('The card on Soft light', 'Ink text, and the cells have an ink line', today(look='soft') + '<div style="height:10px"></div>' + today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None, look='soft'))
    out += sec('The card on Sunshine', '', today(look='sunshine') + '<div style="height:10px"></div>' + today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None, look='sunshine'))
    out += sec('With no aim yet', 'Lilac, with collars only', tiles([(grounded(NOW['card'], lambda g: Sl(84, 96, g) + atp(72, 96, g) + Ld(6.3, 96, g, None)), NOW['card'], 'Under 7 days of Load')], 132))
    out += sec('Large widget', 'The widgets take the chosen card, here Night blue, in place of violet. The names on top, and a bar under Sleep and under Load. Tor has his arms', large())
    out += sec('Large widget, in the morning', 'Load 4.2, under its aim', large(ld=4.2))
    out += sec('Large widget, a hard day', 'A medium night, and Load over its aim', large(48, 17.3, 48, 'ease', (3, 2)))
    out += sec('Large widget, on Soft light and on Sunshine', '', oncard('soft', large) + '<div style="height:10px"></div>' + oncard('sunshine', large))
    out += sec('Medium widget, Body', 'As built today, on the chosen card: a name, a number and a bar for Sleep and Load. The layout with three cells that replaces it is in the wide widget&rsquo;s own sheets. Inside the aim, then a medium night with Load over it',
               medium() + '<div style="height:10px"></div>' + medium(48, 17.3, 48, 'ease', (3, 2)) + '<div style="height:10px"></div>' + oncard('soft', medium) + '<div style="height:10px"></div>' + oncard('sunshine', medium))
    out += sec('Small widget, ATP', 'Tor with his arms, then Load with its bar. It has no Sleep. Under the aim, inside, over. Then on Soft light and on Sunshine', row(small(4.2), small(), small(17.3, 48, 'ease')) + row(oncard('soft', small), oncard('sunshine', small)))
    out += sec('Lock Screen', 'One colour. Inside the aim', G.lockrow(F)) + sec('Under the aim', 'The brighter part is the fill', G.lockrow(F, 4.2)) + sec('Over the aim', 'Red cannot show. The bar bends, a plate is added, the eyes shut tight', G.lockrow(F, 17.3))
    out += sec('Every circle', '', dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Sl(84, 60, 'tint'), 'Sleep'), (Sl(48, 60, 'tint'), 'Sleep, medium'), (Sl(None, 60, 'tint'), 'No number'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
T.page('4-on-the-iphone', 'On the iPhone', 'Today and the three widgets on Night blue, with Load in Grape: what a new install has. Then on Soft light and on Sunshine, and the Lock Screen. Made-up numbers.', phone())

# 5. The colours
CELLS = (('sleep', 'Sleep blue', 'Sleep from 67', 'commit edf6d55, on main in 1d1b707'), ('tor', 'Lime', 'Tor on Go', 'the app&rsquo;s lime, commit 50bf050'),
         ('red', 'Red', 'bad: Sleep at 33 and under, Tor on Rest, Load over its aim', 'commit bf52521, flat here'),
         ('lilac', 'Lilac', 'Load with no aim', 'commit edf6d55'))
def tables():
    """The three tables of docs/three-cells.md, "Every colour, in one place"."""
    num = lambda r: '%s, %.1f to 1' % ('white' if r['white'] else 'ink', r['reads'])
    a = ['| Name | Colour | Number on it | Used for | From |', '| --- | --- | --- | --- | --- |']
    a += ['| %s | `%s` | %s | %s | %s |' % (n, ROWS[k]['a'], num(ROWS[k]), u, f.replace('&rsquo;', "'")) for k, n, u, f in CELLS]
    b = ['| Choice | Name | Colour: inside the aim, the fill, and the aim on its bar | Pale: not filled yet, under the aim | Number on it | Cards where only the line holds it apart |', '| --- | --- | --- | --- | --- | --- |']
    for k, (n, c) in LOADS.items():
        r = flat(c); b.append('| `%s` | %s | `%s` | `%s` | %s | %s |' % (k, n, c, r['pale'], num(r), ', '.join(CARDS[x]['name'] for y, x in SINKS if y == k) or 'none'))
    c = ['| Choice | Name | Ground | Text | Card&rsquo;s edge | Line of a cell, of Tor&rsquo;s arms and of a bar | Empty part of a bar | Line at the ends of the aim on Load&rsquo;s bar, and where Sleep&rsquo;s fill ends |'.replace('&rsquo;', "'"), '| --- | --- | --- | --- | --- | --- | --- | --- |']
    c += ['| `%s` | %s | `%s` | `%s` | `%s` | `%s` | %s | %s |' % (k, v['name'], v['bg'], v['text'], v['edge'], v['line'], 'none' if v['track'] == 'transparent' else '`%s`' % v['track'], '`%s`, %d px' % (v['aimedge'], AIMEDGE) if v['aimedge'] else 'none') for k, v in CARDS.items()]
    c += ['', 'On Violet, a light edge `%s`, %d px wide, round: %s' % (CARDS['violet']['halo'], HALO_WIDE, ', '.join('%s (%.0f apart)' % (n, apart(x, VIOLET)) for n, x in
          [(n, ROWS[k]['a']) for k, n, *_ in CELLS] + list(LOADS.values()) if apart(x, VIOLET) < HALO_NEAR))]
    return '\n\n'.join('\n'.join(x) for x in (a, b, c))
print(tables())
print('Sleep blue on the old violet: %.1f to 1, %.0f apart' % (contrast(BLUE, VIOLET), apart(BLUE, VIOLET)))
print('Load nearest its card:', ', '.join('%s on %s %.0f' % (LOADS[a][0], CARDS[b]['name'], apart(LOADS[a][1], CARDS[b]['bg'])) for a, b in SINKS) or 'none under %d' % FAR)
def colours():
    sq = lambda c: '<i style="flex:none;width:30px;height:30px;border:2px solid #14102B;border-radius:9px;box-sizing:border-box;background:%s"></i>' % c
    line = lambda sqs, head, small: '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">%s<div><b>%s</b><div style="font-size:14px;color:#4A4563">%s</div></div></div>' % (sqs, head, small)
    cell = {'sleep': lambda g: Sl(84, 62, g), 'tor': lambda g: atp(72, 62, g), 'red': lambda g: Ld(17.3, 62, g), 'lilac': lambda g: Ld(6.3, 62, g, None)}
    out = sec('The cells', 'One flat colour each. No gradient', ''.join(line(sq(ROWS[k]['a']), '%s %s: %s' % (n, ROWS[k]['a'], u), f) for k, n, u, f in CELLS))
    out += sec('Load&rsquo;s five colours', 'A choice in Settings. The second square is its pale tint, under the aim. A new install has Grape',
               ''.join(line(sq(c) + sq(flat(c)['pale']), '%s %s' % (n, c), 'pale %s' % flat(c)['pale']) for n, c in LOADS.values()))
    out += sec('The four cards', 'A choice in Settings, for Today&rsquo;s scores card and the iPhone widgets. A new install has Night blue. Violet came last: the sheet of all the pairs has its row',
               ''.join(line(sq(v['bg']) + sq(v['line']), '%s %s' % (v['name'], v['bg']), 'text %s &middot; line of a cell %s' % (v['text'], v['line'])) for v in CARDS.values()))
    out += sec('Each with its number on it', 'Sleep, Tor, red, lilac. On Light, on Night blue, Soft light and Sunshine, and on Black',
               ''.join(tiles([(grounded(g, lambda q: ''.join(cell[k](q) for k, *_ in CELLS)), g, t)], 88) for g, t in GROUNDS))
    each = choices(lambda: [grounded(g, lambda q: Ld(12.6, 62, q) + Ld(4.2, 62, q)) for g, _ in GROUNDS])
    out += sec('Load&rsquo;s colours, each with its number on it', 'Inside the aim and under it. On Light, on Night blue, Soft light and Sunshine, and on Black',
               ''.join(tiles([(x, g, LOADS[k][0] if g == 'light' else '') for x, (g, _) in zip(xs, GROUNDS)], 88) for k, xs in each))
    def blue(c):
        was = ROWS['sleep']; ROWS['sleep'] = flat(c)
        try: return Sl(84, 76, 'light')
        finally: ROWS['sleep'] = was
    out += sec('The blues that were drawn', 'Sleep has the first. It is the only one that was ever on main. The other two were on one sheet of pull request 290 and were never picked',
               tiles([(blue(BLUE), 'light', 'Sleep blue %s: the one in use' % BLUE)] + [(blue(c), 'light', 'Not used: %s, %s' % (c, t)) for c, t in OTHERBLUES], 104))
    return out
OTHERBLUES = (('#7FA6FF', 'S2, commit d7c1a64'), ('#57A2FF', 'S7, the strong blue, commit d7c1a64'))
wide('5-the-colours', 'The colours', 'Every colour of the three cells, as settled on Dec 30, 2026: plain, with five choices for Load and four for the card. Made-up numbers.', colours(), 860)

# 6. All 15 pairs
HARD = dict(band='ease', r='41', sv=48, slept=(5, 6), btn=None)
def pairs():
    out = '<div style="display:flex;gap:14px;margin:0 0 4px;font-weight:700;font-size:18px">%s</div>' % ''.join('<span style="width:394px;text-align:center">%s</span>' % CARDS[k]['name'] for k in DRAWN)
    for k, (n, c) in LOADS.items():
        sink = [CARDS[x]['name'] for y, x in SINKS if y == k]
        out += '<h3 style="margin:18px 0 2px">%s <span style="font:500 16px \'DM Sans\';color:#4A4563">%s%s</span></h3>' % (n, c, ' &middot; on %s only the ink line holds Load apart from the card' % ' and '.join(sink) if sink else '')
        for day, kw, ld in (('A good day', {}, 12.6), ('A hard day', HARD, 17.3)):
            cards = []
            for ck in DRAWN: use(k, ck); cards.append('<div style="flex:none;width:394px">%s</div>' % today(ld, btn=None, **{x: y for x, y in kw.items() if x != 'btn'}))
            out += '<div style="font-size:14px;color:#4A4563;margin:6px 0 3px">%s</div><div style="display:flex;gap:14px">%s</div>' % (day, ''.join(cards))
    # Violet, the fourth card: one row, the three cells with each of Load's five colours
    def cells3(k):
        use(k, 'violet'); HALO[0] = CARDS['violet']
        try:
            gap = '<i style="flex:none;width:4px"></i>'       # room for Tor's fists
            with place(): return Sl(84, 58, G_) + gap + tor('72', 'go', 58, 'violet', arms=True) + gap + Ld(12.6, 58, G_)
        finally: HALO[0] = None
    edged = [n for n, x in [('the blue Sleep', BLUE), ('lilac', LILAC)] + [(n, c) for n, c in LOADS.values()] if apart(x, VIOLET) < HALO_NEAR]
    out += '<h3 style="margin:26px 0 2px">Violet <span style="font:500 16px \'DM Sans\';color:#4A4563">%s &middot; the card&rsquo;s first colour, with white text and an ink line round each cell</span></h3>' % VIOLET
    out += note('A cell near the card keeps its colour and gets a thin light edge, %s, 1 px wide, outside its ink line: %s. Smaller than on Today, to fit five in a row.' % (CARDS['violet']['halo'], ', '.join(edged)))
    out += tiles([(cells3(k), 'violet', n) for k, (n, _) in LOADS.items()], 96)
    use(); return out
wide('6-all-15-pairs', 'Load&rsquo;s five colours on the cards',
     'Settings offers every pair: 15 on Night blue, Soft light and Sunshine, and 5 more on Violet, in the last row. Each is drawn on Today&rsquo;s scores card at real size, on a good day (Sleep 84, ATP 72, Load 12.6 inside its aim) and on a hard day (Sleep 48 after 5:06, ATP 41, Load 17.3 over its aim). '
     'On a hard day Load is red whatever the choice: the choice still shows as the aim on its bar. Made-up numbers.', pairs(), 1270)
