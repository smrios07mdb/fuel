# Draws docs/three-cells/settled: the set Sergio picked on Dec 29 and 30, 2026. Sleep runs from royal purple to electric blue on a
# good night, ATP is Tor with his arms, and Load is orchid pink with barbell C, a fill under its aim and two aim lines a side.
# All three have the Candy finish. Today's card is soft light. Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/settled   (needs Playwright)
# It reuses set.py beside it (round two: the bean, the cap, the eyes, the number) and what that loads.
# Round three's sheets in docs/three-cells/barbell (four colour sets, three barbells) were drawn by this file as it was in commit 1d1b707.
import colorsys, importlib.util, math, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('roundtwo', os.path.join(REPO, 'docs', 'three-cells', 'source', 'set.py'))
S = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['set.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(S); sys.argv = _keep
G, T, C, H = S.G, S.T, S.C, S.H
INK, LIME, CORAL, SUN, AQUA, PINK = T.INK, T.LIME, T.CORAL, T.SUN, T.AQUA, T.PINK

# ---------- every cell colour, in one place ----------
# A row is the body's two colours, from its top to its foot. The rest of a row follows by `row` below.
# Sleep, Load and Tor are set 3 of pull request 290 (three-cells/source/colours.py at commit 7f32821), which Sergio picked on Dec 30, 2026.
PAIRS = {'sleep': ('#4A2FE0', '#1F6FEC'),      # royal purple to electric blue: Sleep on a good night
         'load': ('#FF74D6', '#F08CF5'),       # orchid pink: Load inside its aim, and its fill under it
         'tor': ('#D2FA3C', '#B2EC1C'),        # Tor's lime, on Go
         'orange': ('#FF8A1F', '#E6A300'),     # medium, on every cell
         'red': ('#FF3B52', '#FF2003'),        # bad, on every cell, and Load over its aim
         'lilac': ('#B5A1FF', '#AC69FF')}      # Load with no aim to go by
CARD = {'light': ('#F3EEFF', '#14102B', '#14102B'), 'dark': ('#14102B', '#FFFFFF', '#4B4180')}   # Today's card: its ground, its text, its edge
LIGHTLINE = '#F1ECFF'               # the outline of a cell on the dark card, where an ink line would be lost
def hls(c, turn=0, light=0, sat=0):
    """The colour with its hue turned by degrees, and lighter or stronger by a part of 1."""
    h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    return '#' + ''.join('%02X' % round(v * 255) for v in colorsys.hls_to_rgb((h + turn / 360) % 1, min(.97, max(.03, l + light)), min(1, max(0, s + sat))))
def blend(a, b, t):
    """The colour t of the way from a to b: what a gradient shows there."""
    return '#' + ''.join('%02X' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def contrast(a, b):
    lum = lambda c: sum(k * (v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))))
    x, y = sorted((lum(a), lum(b))); return (y + .05) / (x + .05)
def row(a, z):
    """One row of the table. top: the light top of the body. shade: the shade at its foot. bar: the flat colour of its bar.
    pale: what is not filled of Load under its aim. The number stands between a fifth and three quarters of the way from the first
    colour to the second: it is white where white reads better there than ink."""
    under = (blend(a, z, .2), blend(a, z, .75)); ink, white = (min(contrast(c, u) for u in under) for c in (INK, '#FFFFFF'))
    assert max(ink, white) >= 4.5, 'the number is hard to read on %s' % a
    return dict(a=a, z=z, top=hls(a, 0, .13, .1), shade=hls(z, 8, -.12, .1), bar=blend(a, z, .45), pale=blend('#FFFFFF', a, .34), white=white > ink, reads=max(ink, white))
ROWS = {k: row(*v) for k, v in PAIRS.items()}
VIOLET = '#5B2EFF'                  # the ground of the widgets
# The bar under Sleep on the violet widgets. A good night's bar colour is lost on violet, so there it is a light tint of Sleep's
# second colour: 45 parts of it and 55 of white. Orange and red are far from violet in hue and keep their bar colour.
ROWS['sleep']['onviolet'] = blend('#FFFFFF', PAIRS['sleep'][1], .45)
assert contrast(ROWS['sleep']['onviolet'], VIOLET) >= 3, 'the bar under Sleep on a good night is lost on the widgets'
LILAC = PAIRS['lilac'][0]
def candy(d, r, k, pale=None, level=-10):
    """The Candy finish of set 3, cut to the outline d, in the box of 56. r: the row. level: with pale, the fill starts there."""
    grad = ('<linearGradient id="%sg" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="36" y2="56"><stop offset="0" stop-color="%s"/><stop offset=".3" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            % (k, r['top'], r['a'], r['z']))
    flat = '<rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % pale if pale else ''
    over = ('<ellipse cx="31" cy="60" rx="32" ry="12" fill="%s" opacity=".45"/><ellipse cx="21" cy="8.6" rx="13.5" ry="5.2" transform="rotate(-17 21 8.6)" fill="#fff" opacity=".6"/>'
            '<path d="%s" fill="none" stroke="#fff" stroke-width="2.4" opacity=".3"/>') % (r['shade'], d)
    return ('<defs>%s<clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)">%s<rect x="-10" y="%.2f" width="76" height="80" fill="url(#%sg)"/>%s</g>'
            % (grad, k, d, k, flat, level, k, over))
DARK = [False]                      # drawing on Today's dark card
def paint(name, ground, state=None):
    """Round two's paint, with the row of the table. An old score, no score and one colour have no Candy."""
    p = S.paint(LIME, ground, state)
    if state or ground == 'tint': return dict(p, row=None)
    r = ROWS[name]; p.update(row=r, strong=r['a'], ink='#fff' if r['white'] else INK)
    if DARK[0]: p['edge'] = p['capedge'] = LIGHTLINE
    return p
def body(d, p, line, level=None):
    """The body: flat for an old score, none and one colour, and Candy otherwise. level: Load under its aim, filled from there down."""
    if not p['row']: return S.body(d, p, [(-10, -10 if level is None else level, 76, 80, p['strong'])], line)
    s = candy(d, p['row'], S.key(), p['row']['pale'] if level is not None else None, -10 if level is None else level)
    if p['edge']: s += '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" %s/>' % (d, p['edge'], line, S.NS)
    return s
AIM, DIMLINE, NS, FOOT = S.AIM, S.DIMLINE, S.NS, S.FOOT
svg, sec, tiles, tile, ln = S.svg, S.sec, S.tiles, S.tile, S.ln

# ---------- the colours. Colour follows the number ----------
SLEEPCOL = {'Charged': 'sleep', 'Steady': 'sleep', 'Low': 'orange', 'Empty': 'red'}    # good from 67, medium 34 to 66, bad 33 and under. From 75 a good night adds the sparks
def srng(v):
    """Sleep's own steps, picked by Sergio on Dec 29, 2026. Not those of Tor's live ATP, which keeps 75, 45 and 15."""
    return 'Charged' if v >= 75 else 'Steady' if v >= 67 else 'Low' if v >= 34 else 'Empty'
LOADCOL = {'under': 'load', 'inside': 'load', 'over': 'red', None: 'lilac'}   # under the aim the cell is pale pink and fills with pink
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
    s = body(S.BEAN, p, line) + cap(p, line) + S.eyes(S.SEYES[r] if r else 'shut', p)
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

# ---------- Tor: his Candy finish, orange and red in place of sun and coral, and his arms ----------
TORROW = {'go': 'tor', 'ease': 'orange', 'rest': 'red'}
# The arms, one pose for each of Tor's colours. Each is the left arm in the box of 56: where it leaves the body, the two handles of
# its curve, where it ends, and the middle of the fist. The right arm is its mirror. They are drawn behind the body.
POSES = {'go': ((5.5, 36), (-2.5, 36), (-5.5, 28), (-2, 21), (-2.5, 19)),            # good: both arms up, flexing. As drawn in set 3
         'ease': ((5, 29.5), (-3.5, 29.5), (-6.5, 37), (.6, 41.2), (1.6, 43.2)),      # medium: hands on his hips, elbows out
         'rest': ((5.5, 36), (-1, 36), (-2.6, 41), (-1.9, 46.6), (-1.9, 48.8))}       # bad: both arms hanging down, limp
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
def tor_candy(n, band, px, mode='ink', arms_=False, line=2, dark=False, old=False, **k):
    """Round one's Tor, with the Candy finish. arms_ still gives him happy eyes: Load is inside its aim. Whether the arms are
    drawn is up to the place (ARMS), and their pose follows his colour."""
    arms_ = k.pop('arms', arms_); assert not k
    s = _tor(n, band, px, mode, arms_, line, dark, old)
    s = re.sub(r'<path d="M5\.500 36c[^>]*/>(?:<circle cx="(?:-2\.5|58\.5)" cy="19"[^>]*/>){2}', '', s)
    if n is None or old or not band: return s
    r = ROWS[TORROW[band]]; edge = LIGHTLINE if DARK[0] else INK
    if mode != 'tint':
        m = re.search(r'<path d="([^"]+)" fill="%s" ([^>]*)/>' % T.BAND[band][0], s); assert m and not r['white']
        outline = '<path d="%s" fill="none" %s/>' % (m.group(1), m.group(2).replace('stroke="%s"' % INK, 'stroke="%s"' % edge)) if m.group(2) else ''
        s = s.replace(m.group(0), candy(m.group(1), r, S.key()) + outline)
    if ARMS[0]:
        a = arms(band, 'none', '#fff', line) if mode == 'tint' else arms(band, r['a'], edge if mode == 'ink' else r['a'], line)
        s = s.replace('>', '>' + a, 1)
    return s
T.tor = tor_candy
class place:
    """with place(): the drawings in it have room for Tor's arms. dark: they stand on Today's dark card."""
    def __init__(self, dark=False): self.dark = dark
    def __enter__(self): self.was = ARMS[0], DARK[0]; ARMS[0], DARK[0] = True, self.dark
    def __exit__(self, *x): ARMS[0], DARK[0] = self.was

# ---------- the three. G's watch, Today, face and Lock Screen draw them by the key 's' ----------
F = 's'
def sleep(f, v, px, ground='violet', old=False): return svg(px, sleep_cell(v, ground, old, ln(px)))
def loadp(f, v, px, ground='violet', aim=AIM, old=False): return svg(px, load_cell(v, ground, aim, old, ln(px), px < S.SMALL))
G.sleep, G.loadp = sleep, loadp; G.FAM[F] = (None, None)
atp, tor = S.atp, S.tor
Sl = lambda v, px=76, g='light', old=False: sleep(F, v, px, g, old)
Ld = lambda v, px=76, g='light', aim=AIM, old=False: loadp(F, v, px, g, aim, old)
trio = lambda px, g, ld=12.6, sv=84, r=72: Sl(sv, px, g) + atp(r, px, g) + Ld(ld, px, g)
LOADBAR = ROWS['load']['bar']
def today(*x, sv=84, slept=(7, 42), look='light', **k):
    """Today's scores card, soft light, or in the dark look. Tor has his arms here."""
    col = ROWS[SLEEPCOL[srng(sv)]]['bar']; G.PINK, G.LIME = col, LOADBAR   # the bar under Sleep takes the cell's colour, and Load's aim on its bar is pink
    try:
        with place(look == 'dark'): out = G.today(F, *x, sv=sv, **k)
    finally: G.PINK, G.LIME = PINK, LIME
    was, now = 'width:%d%%;background:%s' % (sv, col), 'width:%.0f%%;background:%s' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, col)
    assert was in out and '7:42 of 8:00' in out and 'class="cell"' in out  # the bar is the hours slept of the hours needed, not the score
    out = out.replace('class="cell"', 'class="cell" style="background:%s;color:%s;border-color:%s"' % CARD[look], 1)
    return out.replace(was, now).replace('7:42 of 8:00', '%d:%02d of 8:00' % slept)
parts, dark, wb, wz, two = S.parts, G.dark, G.wbody, G.wz, G.two
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
S.BG.update(card=CARD['light'][0], dark=CARD['dark'][0])
GROUNDS = (('light', 'Light'), ('violet', 'on the widgets&rsquo; violet'), ('black', 'Black'))
LOW, HIGH = (0, 5.5), (16.5, 19.5)  # a low aim, as on a Rest day, and a high one
swatch = lambda c, t: '<span style="display:inline-flex;align-items:center;gap:6px;margin:0 12px 6px 0"><i style="width:22px;height:22px;border-radius:7px;border:2px solid #14102B;background:%s"></i>%s</span>' % (c, t)
note = lambda t: '<div style="margin:4px 0 8px;font-size:14px;color:#4A4563">%s</div>' % t
def wide(name, title, lead, body, w):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (T.CSS, w, title, lead, body))

# 0. The three
def posed(band, v, px, g='light', inside=False):
    with place(g == 'dark'): return tor(str(v), band, px, 'violet' if g in ('card', 'dark') else g, arms=inside)
POSE = (('go', 72, 'Good: both arms up, flexing'), ('ease', 48, 'Medium: hands on his hips'), ('rest', 12, 'Bad: both arms hanging'))
def armrow(px, g, h, inside=True):
    return tiles([(posed(b, v, px, g, inside and b == 'go'), g, t if px > 90 else t.split(':')[0]) for b, v, t in POSE], h)
def three():
    out = sec('A good day, on Today', 'Sleep 84, ATP 72, Load 12.6 inside its aim of 11.5 to 14.5. The card is soft light, with ink text. Real size', today())
    out += sec('The three, without the card', 'Enlarged, then at the size of Today, then at the size of the watch', tiles([(trio(108, 'light'), 'light', 'Enlarged, Light')], 146)
               + tiles([(trio(96, 'violet'), 'card', 'iPhone Today, real size')], 132) + tiles([(trio(57, 'light'), 'light', 'Watch, real size, Light'), (trio(57, 'black'), 'black', 'Black')], 84))
    out += sec('In the morning', 'Sleep 84, ATP 72, Load 4.2: the cell has begun to fill', today(4.2)
               + '<div style="height:10px"></div>' + tiles([(trio(57, 'light', 4.2), 'light', 'Watch, Light'), (trio(57, 'black', 4.2), 'black', 'Black')], 84))
    out += sec('A medium night, and Load over its aim', 'Sleep 48, ATP 48, Load 17.3. Orange is medium on every cell, and Tor has his hands on his hips', today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None)
               + '<div style="height:10px"></div>' + tiles([(trio(57, 'light', 17.3, 48, 38), 'light', 'Watch, Light'), (trio(57, 'black', 17.3, 48, 38), 'black', 'Black')], 84))
    out += sec('A bad night', 'Sleep 20, ATP 12, Load 4.2. Red is bad on every cell: Sleep is wide awake, and Tor&rsquo;s arms hang', today(4.2, band='rest', r='12', sv=20, slept=(2, 10), btn=None))
    out += sec('Tor&rsquo;s arms', 'One pose for each of his colours. Enlarged, then at the size of Today and of the large widget', armrow(104, 'light', 140) + armrow(96, 'card', 126) + armrow(76, 'violet', 104))
    out += sec('Pink inside the aim, red over it', 'The two are near in colour, so the face and the bar say it too: over the aim the eyes shut tight, a sweat drop falls, a plate is added a side and the bar bends',
               tiles([(Ld(12.6, 96, 'violet'), 'card', 'Inside, 12.6'), (Ld(17.3, 96, 'violet'), 'card', 'Over, 17.3')], 126)
               + tiles([(Ld(12.6, 57, 'light') + Ld(17.3, 57, 'light'), 'light', 'Watch, real size, Light'), (Ld(12.6, 57, 'black') + Ld(17.3, 57, 'black'), 'black', 'Black')], 84))
    out += sec('One colour', 'The Lock Screen and a tinted watch face. Shape alone tells them apart. No Candy here', dark([(Sl(84, 60, 'tint'), 'Sleep'), (atp(72, 66, 'tint'), 'ATP'), (Ld(12.6, 60, 'tint'), 'Load')]))
    return out
T.page('0-the-three', 'The three cells, as picked', 'Sleep runs from royal purple to electric blue on a good night and wears its nightcap. ATP is Tor, in lime, with his arms. Load is orchid pink and lifts a barbell across its chest. All three have the Candy finish. Made-up numbers.', three())

# 1. Load in every state
def loads():
    rise = ((0.4, 'Load 0.4'), (4.2, '4.2'), (8.0, '8.0'), (11.2, '11.2, nearly there'))
    out = sec('Under the aim: the cell fills from the foot', 'Pale pink, and pink up to where Load is. The fill reaches the lower lines as Load reaches the aim, here 11.5',
              tiles([(Ld(v, 76), 'light', t) for v, t in rise], 104) + ''.join(tiles([(''.join(Ld(v, 57, g) for v, _ in rise), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black'))))
    out += sec('Inside the aim, and over it', 'Pink inside, with happy eyes and large plates. Red over it: eyes shut tight, a sweat drop, one more plate a side and a bar that bends',
               tiles([(Ld(11.5, 76), 'light', '11.5, just inside'), (Ld(12.6, 76), 'light', '12.6'), (Ld(14.6, 76), 'light', '14.6, just over'), (Ld(20.0, 76), 'light', '20.0, the widest number')], 104))
    out += sec('The two lines a side', 'Ink, 2.2 thick, across the wall of the cell. They are fixed marks: the fill runs up to the lower pair, and they do not show where today&rsquo;s aim is. Enlarged 3 times',
               tiles([(Ld(4.2, 168), 'light', 'Under'), (Ld(20.0, 168), 'light', 'Over, with the widest number')], 196)
               + note('The lines stand under the plates and beside the number, at least 1 away from both in the box of 56. They are in the same place at every aim. The bar under Load shows where today&rsquo;s aim is.'))
    for g, name in GROUNDS:
        px = 57 if g == 'black' else 76
        out += sec('Every state, ' + name, '', tiles([(Ld(4.2, px, g), g, 'Under'), (Ld(12.6, px, g), g, 'Inside'), (Ld(17.3, px, g), g, 'Over'), (Ld(6.3, px, g, None), g, 'No aim')], 104)
                   + tiles([(Ld(9.2, px, g, old=True), g, 'Old'), (Ld(None, px, g), g, 'No number')], 104))
    out += sec('No aim', 'With under 7 days of Load there is no aim. Lilac, with collars only: no lines and no fill', tiles([(Ld(v, 76, 'light', None), 'light', 'Load %.1f' % v) for v in (2.1, 6.3, 13.0)], 104))
    for aim, name in ((LOW, 'A low aim, 0 to 5.5, as on a Rest day'), (AIM, 'The aim of 11.5 to 14.5'), (HIGH, 'A high aim, 16.5 to 19.5')):
        vs = [v for v in (aim[0] * .35, aim[0] * .85, (aim[0] + aim[1]) / 2, aim[1] + 1.4) if v > 0]
        out += sec(name, 'The lines stay where they are. ' + ('An aim that starts at 0 has no under: the cell is pink from the first minute' if not aim[0] else 'Under, nearly there, inside, over'),
                   tiles([(''.join(Ld(v, 76, 'light', aim) for v in vs), 'light', 'Light')], 104)
                   + ''.join(tiles([(''.join(Ld(v, 57, g, aim) for v in vs), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black')))
                   + parts([Ld(v, 52, 'black', aim) for v in vs]) + note('The round watch part, real size'))
    out += sec('One colour', 'Under: the fill is the brighter part. Inside and over are one tone: the plates, the bar and the eyes tell them apart',
               dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Ld(9.2, 60, 'tint', old=True), 'Old'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
T.page('1-load', 'Load in every state', 'Orchid pink inside its aim, red over it. Under it the cell is pale pink and fills from the foot. The fill runs to the lower of the two ink lines a side. Lilac with no aim. Made-up numbers.', loads())

# 2. Sleep in every range
def sleeps():
    rows = ((91, 'Good, 75 and up: sparks'), (70, 'Good, 67 to 74'), (48, 'Medium, 34 to 66'), (20, 'Bad, 33 and under'))
    out = sec('The ranges', 'Royal purple to electric blue on a good night, orange on a medium one, red on a bad one', tiles([(Sl(91, 120) + Sl(70, 120), 'light', 'Good: 91, with two sparks, and 70. Asleep')], 150)
              + tiles([(Sl(48, 120) + Sl(20, 120), 'light', 'Medium 48: eyes half open. Bad 20: wide awake')], 150))
    for g, name in GROUNDS:
        px = 57 if g == 'black' else 76
        out += sec('Every range, ' + name, '', tiles([(Sl(v, px, g), g, t) for v, t in rows], 104))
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
wide('3-on-the-watch', 'On the watch', 'The Body screen and the watch face, in Light and Black, at real size and enlarged. Tor has no arms on the watch. Made-up numbers.', watch(), 480)

# 4. On the iPhone
W = T.W
def wbar(inner, w='100%'): return '<div style="position:relative;box-sizing:border-box;width:%s;height:10px;border:2px solid #fff;border-radius:5px;margin-top:5px">%s</div>' % (w, inner)
def sleepbar(sv, slept, w='100%'):
    return wbar('<i style="position:absolute;left:0;top:0;bottom:0;width:%.0f%%;border-radius:3px;background:%s"></i>' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, (lambda r: r.get('onviolet', r['bar']))(ROWS[SLEEPCOL[srng(sv)]])), w)
def loadbar(ld, aim, w='100%'):
    """The whole scale of 0 to 21, with the aim in Load's pink and a mark with a white middle at the Load so far."""
    return wbar('<i style="position:absolute;left:%.1f%%;width:%.1f%%;top:0;bottom:0;background:%s"></i><i style="position:absolute;box-sizing:border-box;left:calc(%.1f%% - 4px);top:-6px;width:8px;height:18px;border-radius:4px;background:#fff;border:2px solid %s"></i>'
                % (aim[0] / .21, (aim[1] - aim[0]) / .21, LOADBAR, min(ld, 21) / .21, INK), w)
def large(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The large widget as apple/PhoneWidget/Views.swift builds it: the names over the drawings, 78 wide and Tor 76, a bar
    under Sleep with the hours slept of 8:00, and a bar under Load with the aim and a mark at the Load. The four health cells are those of docs/widgets."""
    inside = aim[0] <= ld <= aim[1]; ARMS[0] = True
    words = lambda t: '<div style="font-size:14px;line-height:17px;margin-top:2px;white-space:nowrap">%s</div>' % t
    one = lambda n, d, under: ('<div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div>'
                               '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>%s</div>') % (n, d, under)
    cells3 = (one('Sleep', Sl(sv, 78, 'violet'), sleepbar(sv, slept, '76px') + words('%d:%02d of 8:00' % slept)) + one('ATP', tor(str(r), band, 76, 'violet', arms=inside and band == 'go'), '')
              + one('Load', Ld(ld, 78, 'violet', aim), loadbar(ld, aim, '76px') + words('aim %g&ndash;%g' % aim)))
    top = ('<div style="color:#fff;position:relative;box-sizing:border-box;background:#5B2EFF;border-bottom:2px solid #14102B;height:192px;padding:12px 16px">%s<div class="mem" style="inset:6px 6px 5px"></div>'
           '<div style="position:relative;display:flex;align-items:flex-start">%s</div></div>') % (W.organelles(360, 190), cells3)
    cells = ''.join([W.hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME), W.hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME),
                     W.hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff'), W.hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff')]); ARMS[0] = False
    return '<div class="wg L pg" style="color:#14102B">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 11px 0">%s</div></div>' % (top, cells)
def reading(name, n, unit, bar, right=False):
    return ('<div style="text-align:%s"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div><div class="d" style="font-size:30px;line-height:34px;white-space:nowrap">%s%s</div>%s</div>'
            % ('right' if right else 'left', name, n, ' <span style="font:500 14px \'DM Sans\'">%s</span>' % unit if unit else '', bar))
def medium(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The medium Body widget as built since Dec 29, 2026: Tor 124 wide, Sleep on the left, Load on the right, each a name, a number and a bar."""
    with place(): mid = tor(str(r), band, 124, 'violet', arms=aim[0] <= ld <= aim[1] and band == 'go')
    return ('<div class="wg M">%s<div class="mem"></div><div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 128px minmax(0,1fr);gap:10px;align-items:center">%s<div style="display:flex;justify-content:center">%s</div>%s</div></div>'
            % (W.organelles(360, 166), reading('Sleep', '%d:%02d' % slept, 'h', sleepbar(sv, slept)), mid, reading('Load', '%.1f' % ld, '', loadbar(ld, aim), True)))
def small(ld=12.6, r=72, band='go', aim=AIM):
    """The small ATP widget as built: Tor 100 wide, then Load, its number and its bar. It has no Sleep."""
    with place(): t = tor(str(r), band, 100, 'violet', arms=aim[0] <= ld <= aim[1] and band == 'go')
    return ('<div class="wg S">%s<div class="mem"></div><div style="position:absolute;left:0;right:0;top:11px;display:flex;justify-content:center">%s</div>'
            '<div style="position:absolute;left:16px;right:16px;bottom:15px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14px">Load</b><span class="d" style="font-size:22px;line-height:24px">%.1f</span></div>%s</div></div>'
            % (W.organelles(166, 166), t, ld, loadbar(ld, aim).replace('margin-top:5px', 'margin-top:3px')))
row = lambda *x: '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px">%s</div>' % ''.join(x)
def phone():
    out = sec('iPhone Today', 'Inside the aim, on the soft light card. The bar under Sleep is blue, and Load&rsquo;s aim on its bar is pink', today())
    out += sec('Under the aim, in the morning', '', today(4.2)) + sec('Over the aim, after a medium night', 'The bar under Sleep is orange, as the cell is', today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None))
    out += sec('The card in the dark look', 'The ground is the ink of the dark widgets, with white text. The cells keep their colours, and their outline and Tor&rsquo;s arms are drawn light', today(look='dark')
               + '<div style="height:10px"></div>' + today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None, look='dark'))
    out += sec('With no aim yet', 'Lilac, with collars only', tiles([(Sl(84, 96, 'violet') + atp(72, 96, 'violet') + Ld(6.3, 96, 'violet', None), 'card', 'Under 7 days of Load')], 132))
    out += sec('Large widget', 'The names on top, and a bar under Sleep and under Load. On violet the bar of a good night is light blue, so that it stands out. Tor has his arms', large())
    out += sec('Large widget, in the morning', 'Load 4.2, under its aim', large(ld=4.2))
    out += sec('Large widget, a hard day', 'A medium night, and Load over its aim', large(48, 17.3, 48, 'ease', (3, 2)))
    out += sec('Medium widget, Body', 'It draws no Sleep or Load cell: a name, a number and a bar each. Inside the aim, then a medium night with Load over it', medium() + '<div style="height:10px"></div>' + medium(48, 17.3, 48, 'ease', (3, 2)))
    out += sec('Small widget, ATP', 'Tor with his arms, then Load with its bar. It has no Sleep. Under the aim, inside, over', row(small(4.2), small(), small(17.3, 48, 'ease')))
    out += sec('Lock Screen', 'One colour. Inside the aim', G.lockrow(F)) + sec('Under the aim', 'The brighter part is the fill', G.lockrow(F, 4.2)) + sec('Over the aim', 'Red cannot show. The bar bends, a plate is added, the eyes shut tight', G.lockrow(F, 17.3))
    out += sec('Every circle', '', dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Sl(84, 60, 'tint'), 'Sleep'), (Sl(48, 60, 'tint'), 'Sleep, medium'), (Sl(None, 60, 'tint'), 'No number'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
T.page('4-on-the-iphone', 'On the iPhone', 'Today on its soft light card and in the dark look, the three widgets on their violet, and the Lock Screen. Made-up numbers.', phone())

# 5. The colours
NAMES = (('sleep', 'Sleep, good', 'Sleep from 67'), ('load', 'Load, good', 'Load inside its aim, and its fill under it'), ('tor', 'Lime', 'Tor on Go'),
         ('orange', 'Orange', 'medium: Sleep from 34 to 66, Tor on Ease off'), ('red', 'Red', 'bad: Sleep at 33 and under, Tor on Rest, Load over its aim'), ('lilac', 'Lilac', 'Load with no aim'))
def table():
    """The table of docs/three-cells.md, "Every cell colour, in one place"."""
    out = ['| Row | Light top | First | Second | Shade | Bar | Bar on violet | Pale | Number | Used for |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    for k, name, use in NAMES:
        r = ROWS[k]; out.append('| %s | `%s` | `%s` | `%s` | `%s` | `%s` | %s | %s | %s, %.1f to 1 | %s |' % (name, r['top'], r['a'], r['z'], r['shade'], r['bar'], '`%s`' % r['onviolet'] if 'onviolet' in r else '', '`%s`' % r['pale'] if k == 'load' else '', 'white' if r['white'] else 'ink', r['reads'], use))
    return '\n'.join(out)
print(table())
def colours():
    chip = lambda r: ''.join('<i style="flex:1;background:%s"></i>' % r[k] for k in ('top', 'a', 'z', 'shade'))
    line = lambda k, name, use: ('<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><div style="flex:none;display:flex;width:132px;height:30px;border:2px solid #14102B;border-radius:9px;overflow:hidden">%s</div>'
                                 '<i style="flex:none;width:30px;height:30px;border:2px solid #14102B;border-radius:9px;box-sizing:border-box;background:%s"></i><div><b>%s</b>: %s<div style="font-size:14px;color:#4A4563">%s &middot; bar %s</div></div></div>'
                                 % (chip(ROWS[k]), ROWS[k]['bar'], name, use, ' &rarr; '.join(ROWS[k][x] for x in ('top', 'a', 'z', 'shade')), ROWS[k]['bar']))
    cell = {'sleep': lambda g: Sl(84, 62, g), 'load': lambda g: Ld(12.6, 62, g), 'tor': lambda g: atp(72, 62, g), 'orange': lambda g: Sl(48, 62, g), 'red': lambda g: Ld(17.3, 62, g), 'lilac': lambda g: Ld(6.3, 62, g, None)}
    return (sec('Every cell colour', 'Each body runs from its light top through its first colour to its second, with a shade at the foot. The square is the flat colour of its bar', ''.join(line(*n) for n in NAMES))
            + sec('Two more', '', '<div>%s%s%s</div>' % (swatch(ROWS['load']['pale'], 'Pale pink %s: Load under its aim, the part not filled' % ROWS['load']['pale']), swatch(CARD['light'][0], 'Soft light %s: Today&rsquo;s card' % CARD['light'][0]), swatch(CARD['dark'][0], 'Ink %s: the card in the dark look' % CARD['dark'][0])))
            + sec('Each with its number on it', 'White on Sleep&rsquo;s blue, ink on the others. Light, the widgets&rsquo; violet, Black, then the dark card',
                  ''.join(tiles([(''.join(cell[k](g) for k, *_ in NAMES[:3]), g, 'Sleep, Tor, Load')], 88) + tiles([(''.join(cell[k](g) for k, *_ in NAMES[3:]) + Ld(4.2, 62, g), g, 'Orange, red, lilac, pale pink')], 88) for g in ('light', 'violet', 'black'))
                  + dk(lambda: tiles([(''.join(cell[k]('violet') for k, *_ in NAMES[:3]), 'dark', 'Sleep, Tor, Load, on the dark card')], 88) + tiles([(''.join(cell[k]('violet') for k, *_ in NAMES[3:]) + Ld(4.2, 62, 'violet'), 'dark', 'Orange, red, lilac, pale pink')], 88))))
def dk(f):
    DARK[0] = True
    try: return f()
    finally: DARK[0] = False
T.page('5-the-colours', 'The colours', 'Every colour of the three cells, as picked on Dec 30, 2026: set 3, in the Candy finish. Made-up numbers.', colours())
