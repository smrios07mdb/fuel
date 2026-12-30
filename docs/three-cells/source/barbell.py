# Draws docs/three-cells/settled: the set Sergio picked on Dec 29, 2026. Sleep is blue on a good night, ATP is Tor, and Load is
# aqua with barbell C, a fill under its aim and two aim lines a side. Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/settled   (needs Playwright)
# It reuses set.py beside it (round two: the bean, the cap, the eyes, the number) and what that loads.
# Round three's sheets in docs/three-cells/barbell (four colour sets, three barbells) were drawn by this file as it was in commit 1d1b707.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('roundtwo', os.path.join(REPO, 'docs', 'three-cells', 'source', 'set.py'))
S = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['set.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(S); sys.argv = _keep
G, T, C, H = S.G, S.T, S.C, S.H
INK, LIME, CORAL, SUN, AQUA, PINK = T.INK, T.LIME, T.CORAL, T.SUN, T.AQUA, T.PINK
BLUE = '#8FB1FF'                    # new to the look: Sleep on a good night
LILAC = '#B5A1FF'                   # new to the look: Load with no aim to go by. Violet, made lighter
PALEAQUA = '#BDF3EC'                # new to the look: the part of Load under its aim that is not filled yet
S.PALE[AQUA] = PALEAQUA
AIM, DIMLINE, NS, FOOT = S.AIM, S.DIMLINE, S.NS, S.FOOT
svg, sec, tiles, tile, ln = S.svg, S.sec, S.tiles, S.tile, S.ln

# ---------- the colours. Colour follows the number ----------
SLEEPCOL = {'Charged': BLUE, 'Steady': BLUE, 'Low': SUN, 'Empty': CORAL}    # good from 67, medium 34 to 66, bad 33 and under. From 75 a good night adds the sparks
def srng(v):
    """Sleep's own steps, picked by Sergio on Dec 29, 2026. Not those of Tor's live ATP, which keeps 75, 45 and 15."""
    return 'Charged' if v >= 75 else 'Steady' if v >= 67 else 'Low' if v >= 34 else 'Empty'
LOADCOL = {'under': AQUA, 'inside': AQUA, 'over': CORAL, None: LILAC}        # under the aim the cell is pale aqua and fills with aqua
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
    p = S.paint(SLEEPCOL.get(r, BLUE), ground, state)
    s = S.body(S.BEAN, p, [(-10, -10, 76, 76, p['strong'])], line) + cap(p, line) + S.eyes(S.SEYES[r] if r else 'shut', p)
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

# The aim lines. Sergio's coordinator picked on Dec 29, 2026 that they are fixed marks (docs/three-cells.md): they do not show where today's aim is, and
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
    p = S.paint(LOADCOL[w], ground, state)
    s = S.body(CELL, p, [(-10, level(v, aim) if w == 'under' else -10, 76, 80, p['strong'])], line)
    if w: s += ''.join('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx=".5" fill="%s"/>' % (*r, 'rgba(255,255,255,.92)' if p['tint'] else INK) for r in lines())
    s += S.eyes(S.LEYES[w] if w else 'shut' if state else 'open', p, halo=p['tint'] and w == 'over')
    s += barbell(w, p, ground, state)
    if w == 'over' and not small: s += '<g transform="translate(-2.5 2)">%s</g>' % S.drop(p, line)
    return s + S.number('--' if v is None else '%.1f' % v, p, S.LSIZE)

# ---------- the three. G's watch, Today, face and Lock Screen draw them by the key 's' ----------
F = 's'
def sleep(f, v, px, ground='violet', old=False): return svg(px, sleep_cell(v, ground, old, ln(px)))
def loadp(f, v, px, ground='violet', aim=AIM, old=False): return svg(px, load_cell(v, ground, aim, old, ln(px), px < S.SMALL))
G.sleep, G.loadp = sleep, loadp; G.FAM[F] = (None, None)
atp, tor = S.atp, S.tor
Sl = lambda v, px=76, g='light', old=False: sleep(F, v, px, g, old)
Ld = lambda v, px=76, g='light', aim=AIM, old=False: loadp(F, v, px, g, aim, old)
trio = lambda px, g, ld=12.6, sv=84, r=72: Sl(sv, px, g) + atp(r, px, g) + Ld(ld, px, g)
def today(*x, sv=84, slept=(7, 42), **k):
    col = SLEEPCOL[srng(sv)]; G.PINK, G.LIME = col, AQUA                  # the bar under Sleep takes the cell's colour, and Load's aim on its bar is aqua
    try: out = G.today(F, *x, sv=sv, **k)
    finally: G.PINK, G.LIME = PINK, LIME
    was, now = 'width:%d%%;background:%s' % (sv, col), 'width:%.0f%%;background:%s' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, col)
    assert was in out and '7:42 of 8:00' in out                           # the bar is the hours slept of the hours needed, not the score
    return out.replace(was, now).replace('7:42 of 8:00', '%d:%02d of 8:00' % slept)
parts, dark, wb, wz, two = S.parts, G.dark, G.wbody, G.wz, G.two
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
GROUNDS = (('light', 'Light'), ('violet', 'on the iPhone&rsquo;s violet'), ('black', 'Black'))
LOW, HIGH = (0, 5.5), (16.5, 19.5)  # a low aim, as on a Rest day, and a high one
swatch = lambda c, t: '<span style="display:inline-flex;align-items:center;gap:6px;margin:0 12px 6px 0"><i style="width:22px;height:22px;border-radius:7px;border:2px solid #14102B;background:%s"></i>%s</span>' % (c, t)
note = lambda t: '<div style="margin:4px 0 8px;font-size:14px;color:#4A4563">%s</div>' % t
def wide(name, title, lead, body, w):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (T.CSS, w, title, lead, body))

# 0. The three
def three():
    out = sec('A good day', 'Sleep 84, ATP 72, Load 12.6 inside its aim of 11.5 to 14.5', tiles([(trio(108, 'light'), 'light', 'Enlarged, Light')], 146)
              + tiles([(trio(96, 'violet'), 'violet', 'iPhone Today, real size')], 132) + tiles([(trio(57, 'light'), 'light', 'Watch, real size, Light'), (trio(57, 'black'), 'black', 'Black')], 84))
    out += sec('In the morning', 'Sleep 84, ATP 72, Load 4.2: the cell has begun to fill', tiles([(trio(108, 'light', 4.2), 'light', 'Enlarged, Light')], 146)
               + tiles([(trio(96, 'violet', 4.2), 'violet', 'iPhone Today')], 132) + tiles([(trio(57, 'light', 4.2), 'light', 'Watch, Light'), (trio(57, 'black', 4.2), 'black', 'Black')], 84))
    out += sec('A medium night, and Load over its aim', 'Sleep 48, ATP 38, Load 17.3', tiles([(trio(108, 'light', 17.3, 48, 38), 'light', 'Enlarged, Light')], 146)
               + tiles([(trio(57, 'light', 17.3, 48, 38), 'light', 'Watch, Light'), (trio(57, 'black', 17.3, 48, 38), 'black', 'Black')], 84))
    out += sec('A bad night', 'Sleep 20: coral, and wide awake', tiles([(trio(76, 'light', 4.2, 20, 12), 'light', 'Sleep 20, ATP 12, Load 4.2')], 104))
    out += sec('One colour', 'The Lock Screen and a tinted watch face. Shape alone tells them apart', dark([(Sl(84, 60, 'tint'), 'Sleep'), (atp(72, 66, 'tint'), 'ATP'), (Ld(12.6, 60, 'tint'), 'Load')]))
    return out
T.page('0-the-three', 'The three cells, as picked', 'Sleep is blue on a good night and wears its nightcap. ATP is Tor, as he was. Load is aqua and lifts a barbell across its chest. Made-up numbers.', three())

# 1. Load in every state
def loads():
    rise = ((0.4, 'Load 0.4'), (4.2, '4.2'), (8.0, '8.0'), (11.2, '11.2, nearly there'))
    out = sec('Under the aim: the cell fills from the foot', 'Pale aqua, and aqua up to where Load is. The fill reaches the lower lines as Load reaches the aim, here 11.5',
              tiles([(Ld(v, 76), 'light', t) for v, t in rise], 104) + ''.join(tiles([(''.join(Ld(v, 57, g) for v, _ in rise), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black'))))
    out += sec('Inside the aim, and over it', 'Aqua inside, with happy eyes and large plates. Red over it: eyes shut tight, a sweat drop, one more plate a side and a bar that bends',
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
        out += sec(name, 'The lines stay where they are. ' + ('An aim that starts at 0 has no under: the cell is aqua from the first minute' if not aim[0] else 'Under, nearly there, inside, over'),
                   tiles([(''.join(Ld(v, 76, 'light', aim) for v in vs), 'light', 'Light')], 104)
                   + ''.join(tiles([(''.join(Ld(v, 57, g, aim) for v in vs), g, 'Watch, real size, ' + t)], 78) for g, t in (('light', 'Light'), ('black', 'Black')))
                   + parts([Ld(v, 52, 'black', aim) for v in vs]) + note('The round watch part, real size'))
    out += sec('One colour', 'Under: the fill is the brighter part. Inside and over are one tone: the plates, the bar and the eyes tell them apart',
               dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Ld(9.2, 60, 'tint', old=True), 'Old'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
T.page('1-load', 'Load in every state', 'Aqua inside its aim, red over it. Under it the cell is pale aqua and fills from the foot. Two ink lines a side are the marks it fills to. Lilac with no aim. Made-up numbers.', loads())

# 2. Sleep in every range
def sleeps():
    rows = ((91, 'Good, 75 and up: sparks'), (70, 'Good, 67 to 74'), (48, 'Medium, 34 to 66'), (20, 'Bad, 33 and under'))
    out = sec('The ranges', 'Blue on a good night, sun on a medium one, coral on a bad one', tiles([(Sl(91, 120) + Sl(70, 120), 'light', 'Good: 91, with two sparks, and 70. Asleep')], 150)
              + tiles([(Sl(48, 120) + Sl(20, 120), 'light', 'Medium 48: eyes half open. Bad 20: wide awake')], 150))
    for g, name in GROUNDS:
        px = 57 if g == 'black' else 76
        out += sec('Every range, ' + name, '', tiles([(Sl(v, px, g), g, t) for v, t in rows], 104))
    out += sec('At the cut-offs', 'Good from 67, medium from 34. The sparks come at 75', ''.join(tiles([(Sl(v, 68), 'light', str(v)) for v in vs], 104) for vs in ((75, 74, 67), (66, 34, 33))))
    out += sec('Old, and no number', 'Tor&rsquo;s dim body, and his dashed line', tiles([(Sl(84, 76, g, True), g, 'Old') for g in ('light', 'black')] + [(Sl(None, 76, g), g, 'No number') for g in ('light', 'black')], 104))
    out += sec('The sleeper is never Tor Empty, old or dim', 'The sleeper, then Tor. A sleeper with shut eyes is never coral: a coral sleeper is wide awake. Only Tor has the z',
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
    for g, light in (('black', False), ('light', True), ('tint', False)):
        out += sec('The round part, real size, ' + {'black': 'Black', 'light': 'Light', 'tint': 'one colour'}[g], 'Under at 4.2 and at 10.9, inside, over, no aim, no number',
                   parts([Ld(4.2, 52, g), Ld(10.9, 52, g), Ld(12.6, 52, g), Ld(17.3, 52, g), Ld(6.3, 52, g, None), Ld(None, 52, g)], light))
    return out
wide('3-on-the-watch', 'On the watch', 'The Body screen and the watch face, in Light and Black, at real size and enlarged. Made-up numbers.', watch(), 480)

# 4. On the iPhone
W = T.W
def wbar(inner, w='100%'): return '<div style="position:relative;box-sizing:border-box;width:%s;height:10px;border:2px solid #fff;border-radius:5px;margin-top:5px">%s</div>' % (w, inner)
def sleepbar(sv, slept, w='100%'):
    return wbar('<i style="position:absolute;left:0;top:0;bottom:0;width:%.0f%%;border-radius:3px;background:%s"></i>' % (min(1, (slept[0] * 60 + slept[1]) / 480) * 100, SLEEPCOL[srng(sv)]), w)
def loadbar(ld, aim, w='100%'):
    """The whole scale of 0 to 21, with the aim in aqua and a mark with a white middle at the Load so far."""
    return wbar('<i style="position:absolute;left:%.1f%%;width:%.1f%%;top:0;bottom:0;background:%s"></i><i style="position:absolute;box-sizing:border-box;left:calc(%.1f%% - 4px);top:-6px;width:8px;height:18px;border-radius:4px;background:#fff;border:2px solid %s"></i>'
                % (aim[0] / .21, (aim[1] - aim[0]) / .21, AQUA, min(ld, 21) / .21, INK), w)
def large(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The large widget as apple/PhoneWidget/Views.swift builds it: the names over the drawings, 78 wide and Tor 76, a bar
    under Sleep with the hours slept of 8:00, and a bar under Load with the aim and a mark at the Load. The four health cells are those of docs/widgets."""
    inside = aim[0] <= ld <= aim[1]
    words = lambda t: '<div style="font-size:14px;line-height:17px;margin-top:2px;white-space:nowrap">%s</div>' % t
    one = lambda n, d, under: ('<div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div>'
                               '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>%s</div>') % (n, d, under)
    cells3 = (one('Sleep', Sl(sv, 78, 'violet'), sleepbar(sv, slept, '76px') + words('%d:%02d of 8:00' % slept)) + one('ATP', tor(str(r), band, 76, 'violet', arms=inside and band == 'go'), '')
              + one('Load', Ld(ld, 78, 'violet', aim), loadbar(ld, aim, '76px') + words('aim %g&ndash;%g' % aim)))
    top = ('<div style="color:#fff;position:relative;box-sizing:border-box;background:#5B2EFF;border-bottom:2px solid #14102B;height:192px;padding:12px 16px">%s<div class="mem" style="inset:6px 6px 5px"></div>'
           '<div style="position:relative;display:flex;align-items:flex-start">%s</div></div>') % (W.organelles(360, 190), cells3)
    cells = ''.join([W.hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME), W.hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME),
                     W.hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff'), W.hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff')])
    return '<div class="wg L pg" style="color:#14102B">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 11px 0">%s</div></div>' % (top, cells)
def reading(name, n, unit, bar, right=False):
    return ('<div style="text-align:%s"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div><div class="d" style="font-size:30px;line-height:34px;white-space:nowrap">%s%s</div>%s</div>'
            % ('right' if right else 'left', name, n, ' <span style="font:500 14px \'DM Sans\'">%s</span>' % unit if unit else '', bar))
def medium(sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The medium Body widget as built since Dec 29, 2026: Tor 124 wide, Sleep on the left, Load on the right, each a name, a number and a bar."""
    mid = tor(str(r), band, 124, 'violet', arms=aim[0] <= ld <= aim[1] and band == 'go')
    return ('<div class="wg M">%s<div class="mem"></div><div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 128px minmax(0,1fr);gap:10px;align-items:center">%s<div style="display:flex;justify-content:center">%s</div>%s</div></div>'
            % (W.organelles(360, 166), reading('Sleep', '%d:%02d' % slept, 'h', sleepbar(sv, slept)), mid, reading('Load', '%.1f' % ld, '', loadbar(ld, aim), True)))
def small(ld=12.6, r=72, band='go', aim=AIM):
    """The small ATP widget as built: Tor 100 wide, then Load, its number and its bar. It has no Sleep."""
    return ('<div class="wg S">%s<div class="mem"></div><div style="position:absolute;left:0;right:0;top:11px;display:flex;justify-content:center">%s</div>'
            '<div style="position:absolute;left:16px;right:16px;bottom:15px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14px">Load</b><span class="d" style="font-size:22px;line-height:24px">%.1f</span></div>%s</div></div>'
            % (W.organelles(166, 166), tor(str(r), band, 100, 'violet'), ld, loadbar(ld, aim).replace('margin-top:5px', 'margin-top:3px')))
row = lambda *x: '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px">%s</div>' % ''.join(x)
def phone():
    out = sec('iPhone Today', 'Inside the aim. The bar under Sleep is blue, and Load&rsquo;s aim on its bar is aqua', today())
    out += sec('Under the aim, in the morning', '', today(4.2)) + sec('Over the aim, after a medium night', 'The bar under Sleep is sun, as the cell is', today(17.3, band='ease', r='48', sv=48, slept=(3, 2), btn=None))
    out += sec('With no aim yet', 'Lilac, with collars only', tiles([(Sl(84, 96, 'violet') + atp(72, 96, 'violet') + Ld(6.3, 96, 'violet', None), 'violet', 'Under 7 days of Load')], 132))
    out += sec('Large widget', 'The names on top, and a bar under Sleep and under Load', large())
    out += sec('Large widget, in the morning', 'Load 4.2, under its aim', large(ld=4.2))
    out += sec('Large widget, a hard day', 'A medium night, and Load over its aim', large(48, 17.3, 48, 'ease', (3, 2)))
    out += sec('Medium widget, Body', 'It draws no Sleep or Load cell: a name, a number and a bar each. Inside the aim, then a medium night with Load over it', medium() + '<div style="height:10px"></div>' + medium(48, 17.3, 48, 'ease', (3, 2)))
    out += sec('Small widget, ATP', 'Tor, then Load with its bar. It has no Sleep. Under the aim, inside, over', row(small(4.2), small(), small(17.3, 48, 'ease')))
    out += sec('Lock Screen', 'One colour. Inside the aim', G.lockrow(F)) + sec('Under the aim', 'The brighter part is the fill', G.lockrow(F, 4.2)) + sec('Over the aim', 'Red cannot show. The bar bends, a plate is added, the eyes shut tight', G.lockrow(F, 17.3))
    out += sec('Every circle', '', dark([(Ld(4.2, 60, 'tint'), 'Under'), (Ld(12.6, 60, 'tint'), 'Inside'), (Ld(17.3, 60, 'tint'), 'Over'), (Ld(6.3, 60, 'tint', None), 'No aim')])
               + dark([(Sl(84, 60, 'tint'), 'Sleep'), (Sl(48, 60, 'tint'), 'Sleep, medium'), (Sl(None, 60, 'tint'), 'No number'), (Ld(None, 60, 'tint'), 'No number')]))
    return out
T.page('4-on-the-iphone', 'On the iPhone', 'Today, the three widgets and the Lock Screen. The iPhone has one look, Light. Made-up numbers.', phone())

# 5. The colours
def colours():
    return (sec('New to the look', 'Three colours the look does not have yet', '<div>%s%s%s</div>' % (swatch(BLUE, 'Blue %s: Sleep on a good night' % BLUE), swatch(PALEAQUA, 'Pale aqua %s: Load under its aim, the part not filled' % PALEAQUA), swatch(LILAC, 'Lilac %s: Load with no aim' % LILAC)))
            + sec('In the look already', '', '<div>%s%s%s%s</div>' % (swatch(AQUA, 'Aqua %s: Load inside its aim, and its fill' % AQUA), swatch(LIME, 'Lime: Tor on Go'), swatch(SUN, 'Sun: a medium night'), swatch(CORAL, 'Coral: a bad night, Load over its aim')))
            + sec('Each with the ink number on it', 'Light, then Black', ''.join(tiles([(Sl(84, 62, g), g, 'Blue'), (Ld(12.6, 62, g), g, 'Aqua'), (Ld(4.2, 62, g), g, 'Pale aqua'), (Ld(6.3, 62, g, None), g, 'Lilac')], 88) for g in ('light', 'black'))))
T.page('5-the-colours', 'The colours', 'Blue, pale aqua and lilac are new. Made-up numbers.', colours())
