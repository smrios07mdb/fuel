# Draws docs/three-cells/barbell: round three. Load is a cell like Tor that lifts a barbell, and Sleep in four colour sets. Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/barbell.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/barbell   (needs Playwright)
# It reuses set.py beside it (round two: the bean, the cap, the eyes, the number) and what that loads.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('roundtwo', os.path.join(REPO, 'docs', 'three-cells', 'source', 'set.py'))
S = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['set.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(S); sys.argv = _keep
G, T, C, H = S.G, S.T, S.C, S.H
INK, LIME, CORAL, SUN, AQUA, PINK = T.INK, T.LIME, T.CORAL, T.SUN, T.AQUA, T.PINK
BLUE = '#8FB1FF'                    # new to the look: the blue of round two's b, for a good night
LILAC = '#B5A1FF'                   # new to the look: Load with no aim to go by. Violet, made lighter
S.PALE.update({c: S.mix(c) for c in (AQUA,)})
AIM, DIMLINE, NS = S.AIM, S.DIMLINE, S.NS
svg, sec, tiles, tile, ln = S.svg, S.sec, S.tiles, S.tile, S.ln

# ---------- the colour sets. In all of them colour follows the number ----------
ASTOR = {'Charged': LIME, 'Steady': LIME, 'Low': SUN, 'Empty': CORAL}
night = lambda c: {'Charged': c, 'Steady': c, 'Low': SUN, 'Empty': CORAL}
LOADCOL = {'under': SUN, 'inside': LIME, 'over': CORAL, None: LILAC}
SETS = {'1': ('As Tor', 'Sleep is lime on a good night, as Tor is. No new colour for Sleep', ASTOR, LOADCOL),
        '2': ('Blue night', 'Sleep is blue on a good night. Blue is new to the look', night(BLUE), LOADCOL),
        '3': ('Aqua night', 'Sleep is aqua on a good night. Aqua is in the look already', night(AQUA), LOADCOL),
        '4': ('Blue Load', 'Sleep as Tor. Load is blue inside its aim', ASTOR, dict(LOADCOL, inside=BLUE))}
BARS = {'o': ('A', 'Overhead'), 'l': ('B', 'Low, across the front'), 'c': ('C', 'On the chest')}
PICK = 'c'                          # the barbell the set sheets use

# ---------- Sleep: round two's bean in its nightcap, by a set's colours ----------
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
def sleep_cell(cols, v, ground='violet', old=False, line=2):
    state = 'none' if v is None else 'old' if old else None
    r = None if state else S.rng(v)
    p = S.paint(cols.get(r, LIME), ground, state)
    s = S.body(S.BEAN, p, [(-10, -10, 76, 76, p['strong'])], line) + cap(p, line) + S.eyes(S.SEYES[r] if r else 'shut', p)
    if r == 'Charged': s += S.sparks(p, ((43, 11.5, 3.6, 1), (49.5, 19.5, 2.4, .8)))
    return s + S.number('--' if v is None else str(v), p)

# ---------- Load: a cell like Tor, one solid colour, with a barbell ----------
CELL = T.blob(26.2, 2.1)            # Tor's outline with another start, so it is his sibling and not his copy
# where the bar is, the middle of its main plates, the hands, the sweat drop, and how much smaller the round watch part draws it
# end: where the bar ends. tall: the height of its large plates. bend: how far its ends drop over the aim. more: the height of the plate added then
BAR = {'o': dict(y=6.0, plate=7.0, end=1.6, tall=11.0, bend=2.0, more=7.2, hands=(18.5, 37.5), drop=(-1, 7), part=.78),
       'l': dict(y=47.0, plate=7.0, end=1.6, tall=11.0, bend=2.0, more=7.2, hands=(17.5, 38.5), drop=(-2.5, 2), part=.78),
       'c': dict(y=20.0, plate=6.2, end=3.4, tall=10.0, bend=1.2, more=6.0, hands=(14.5, 41.5), drop=(-2.5, 2), part=1)}
RX = 1.3                            # the round corner of a plate
def plates(kind, w, state=None):
    """Every plate of one side pair: (x of its middle, y of its middle, width, height, turn in degrees)."""
    b = BAR[kind]; y = b['y']; bend = b['bend'] if w == 'over' else 0; out = []
    size = (2.4, 5.2) if (state or w is None) else (3.6, 8.0) if w == 'under' else (4.4, b['tall'])
    at = lambda x: y + bend * (1 - 2 * (1 - abs(x - 28) / 26.4) ** 2) if bend else y      # on the bent bar
    for side, x in ((-1, b['plate']), (1, 56 - b['plate'])):
        out.append((x, at(x), *size, side * bend * 4))
        if w == 'over':                                                   # one more plate: outside, or inside where the box ends
            x2 = x + side * 3.9 if kind != 'c' else x - side * 4.3
            out.append((x2, at(x2), 2.6, b['more'], side * bend * 4))
    return out
def reach(kind, w):
    """How far from the middle of the box the barbell goes: the round corners of its plates, and the round ends of the bar."""
    far = 0
    for x, y, wd, h, turn in plates(kind, w):
        r = math.radians(turn)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cx, cy = sx * (wd / 2 - RX), sy * (h / 2 - RX)
                far = max(far, math.hypot(x + cx * math.cos(r) - cy * math.sin(r) - 28, y + cx * math.sin(r) + cy * math.cos(r) - 28) + RX)
    end = BAR[kind]['end']; bend = BAR[kind]['bend'] if w == 'over' else 0
    return max(far, math.hypot(end - 28, BAR[kind]['y'] + bend - 28) + 1)
for _k in BAR:                      # a barbell drawn whole in the round part must be inside its circle, with the dark line round it on Black
    if BAR[_k]['part'] == 1:
        for _w in ('under', 'inside', 'over', None): assert reach(_k, _w) + .4 <= 28, 'barbell %s leaves the circle of the round part: %s' % (_k, _w)
def barbell(kind, w, p, ground, state):
    """w: under, inside, over, or None with no aim. The plates say it too: collars only with no aim, small plates under,
    large inside, and over the aim one more plate a side and a bar that bends."""
    b = BAR[kind]; y = b['y']; flat, tint = ground == 'black', p['tint']
    col = '#fff' if flat and not state else 'rgba(255,255,255,.92)' if tint else p['ink']
    case = INK if flat and not state else 'rgba(0,0,0,.5)' if tint else None
    bend = b['bend'] if w == 'over' else 0; x0, x1 = b['end'], 56 - b['end']
    d = 'M%s %.2fQ28 %.2f %s %.2f' % (x0, y + bend, y - bend, x1, y + bend) if bend else 'M%s %sH%s' % (x0, y, x1)
    s = ''.join('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (d, c, k) for c, k in ((case, 3.6), (col, 2.0)) if c)
    edge = ' stroke="%s" stroke-width=".800"' % case if case else ''
    s += ''.join('<rect x="%.2f" y="%.2f" width="%s" height="%s" rx="%s" fill="%s"%s transform="rotate(%s %.2f %.2f)"/>' % (x - wd / 2, yy - h / 2, wd, h, RX, col, edge, turn, x, yy)
                 for x, yy, wd, h, turn in plates(kind, w, state))
    fist = dict(fill='#fff', stroke='rgba(0,0,0,.55)') if tint else dict(fill=p['strong'], stroke=p['edge'] or p['ink'])
    return s + ''.join('<circle cx="%s" cy="%.2f" r="2.100" fill="%s" stroke="%s" stroke-width="1.100"/>' % (x, y - bend * .55, fist['fill'], fist['stroke']) for x in b['hands'])
def load_cell(cols, kind, v, ground='violet', aim=AIM, old=False, line=2, small=False, part=False):
    state = 'none' if v is None else 'old' if old else None
    w = None if state or not aim else S.where(v, aim)
    p = S.paint(cols[w], ground, state)
    s = S.body(CELL, p, [(-10, -10, 76, 76, p['strong'])], line)
    s += S.eyes(S.LEYES[w] if w else 'shut' if state else 'open', p, halo=p['tint'] and w == 'over')
    s += barbell(kind, w, p, ground, state)
    if w == 'over' and not small: s += '<g transform="translate(%s %s)">%s</g>' % (*BAR[kind]['drop'], S.drop(p, line))
    s += S.number('--' if v is None else '%.1f' % v, p, S.LSIZE)
    k = BAR[kind]['part'] if part else 1
    return s if k == 1 else '<g transform="translate(28 28) scale(%s) translate(-28 -28)">%s</g>' % (k, s)

# ---------- the three, by a key of two letters: the set, then the barbell ----------
PART = 52                           # the round watch face part
def sleep(f, v, px, ground='violet', old=False): return svg(px, sleep_cell(SETS[f[0]][2], v, ground, old, ln(px)))
def loadp(f, v, px, ground='violet', aim=AIM, old=False, part=None):
    return svg(px, load_cell(SETS[f[0]][3], f[1], v, ground, aim, old, ln(px), px < S.SMALL, px == PART if part is None else part))
G.sleep, G.loadp = sleep, loadp     # so round one's watch, Today, face, widget and Lock Screen draw these
KEYS = [n + k for n in SETS for k in BARS]; G.FAM.update({f: (None, None) for f in KEYS})
atp, tor = S.atp, S.tor
trio = lambda f, px, g, ld=12.6, sv=84, r=72: sleep(f, sv, px, g) + atp(r, px, g) + loadp(f, ld, px, g)
def bluetor(v, px, g):
    keep = T.BAND['go']; T.BAND['go'] = (BLUE, keep[1])
    try: return atp(v, px, g)
    finally: T.BAND['go'] = keep
def today(f, *x, sv=84, **k):
    G.PINK = SETS[f[0]][2][S.rng(sv)]                                     # the bar under Sleep takes the cell's colour
    try: return G.today(f, *x, sv=sv, **k)
    finally: G.PINK = PINK
parts, dark, wb, wz, two = S.parts, G.dark, G.wbody, G.wz, G.two
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
GROUNDS = (('light', 'Light'), ('violet', 'on the iPhone&rsquo;s violet'), ('black', 'Black'))
head = lambda n: '%s. %s' % (n, SETS[n][0])
swatch = lambda c, t: '<span style="display:inline-flex;align-items:center;gap:6px;margin:0 12px 6px 0"><i style="width:22px;height:22px;border-radius:7px;border:2px solid #14102B;background:%s"></i>%s</span>' % (c, t)

def wide(name, title, lead, body, w):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (T.CSS, w, title, lead, body))

# 0. Only the sets
def sets():
    out = ''
    for n, (name, idea, *_) in SETS.items():
        f = n + PICK
        out += sec(head(n), idea, tiles([(trio(f, 108, 'light'), 'light', 'A good day: Sleep 84, ATP 72, Load 12.6 inside its aim')], 146)
                   + tiles([(trio(f, 76, 'light', 17.3, 31, 38), 'light', 'A hard day: Sleep 31, ATP 38, Load 17.3 over its aim')], 104)
                   + tiles([(trio(f, 57, 'light'), 'light', 'Watch, real size, Light'), (trio(f, 57, 'black'), 'black', 'Black')], 84))
    return out
T.page('0-the-sets', 'Four colour sets to pick from', 'Colour follows the number in all four. Sleep keeps its nightcap, ATP is Tor, Load lifts a barbell. Made-up numbers.', sets())

# 1. Load with a barbell: three ideas
def ideas():
    out = ''; L = lambda k, v, px=76, g='light', aim=AIM, old=False, part=None: loadp('1' + k, v, px, g, aim, old, part)
    four = ((4.2, 'Under'), (12.6, 'Inside'), (17.3, 'Over'))
    for k, (letter, name) in BARS.items():
        why = {'o': 'The bar is pressed over the eyes. The plates stand in the two top corners',
               'l': 'The bar hangs under the number. The plates stand in the two bottom corners',
               'c': 'The bar rests between the eyes and the number, and the plates are on the body, at its widest part'}[k]
        out += sec('%s. %s' % (letter, name), why, tiles([(L(k, 12.6, 150), 'light', 'Load 12.6, inside its aim of 11.5 to 14.5')], 190)
                   + tiles([(L(k, v), 'light', t) for v, t in four] + [(L(k, 6.3, aim=None), 'light', 'No aim')], 104)
                   + tiles([(''.join(L(k, v, 57, g) for v, _ in four), g, 'Watch, real size, ' + t) for g, t in (('light', 'Light'), ('black', 'Black'))], 78)
                   + parts([L(k, 4.2, 52, 'black'), L(k, 12.6, 52, 'black'), L(k, 17.3, 52, 'black'), L(k, 6.3, 52, 'black', None), L(k, None, 52, 'black')])
                   + '<div style="margin:4px 0 8px;font-size:14px;color:#4A4563">The round watch part, real size: under, inside, over, no aim, no number.%s</div>'
                   % (' Drawn at %d parts in 100, or the circle cuts the plates off' % round(BAR[k]['part'] * 100) if BAR[k]['part'] < 1 else ' Drawn whole: it fits the circle')
                   + dark([(L(k, v, 60, 'tint'), t) for v, t in four] + [(L(k, 6.3, 60, 'tint', None), 'No aim')])
                   + tiles([(L(k, 9.2, old=True), 'light', 'Old'), (L(k, None), 'light', 'No number'), (L(k, 9.2, 57, 'black', old=True), 'black', 'Old'), (L(k, None, 57, 'black'), 'black', 'No number')], 104))
    out += sec('What the round watch part does to each', 'The same Load at full size in the circle of 52, which cuts off what is outside it. A, B, C',
               parts([L(k, 12.6, 52, 'black', part=False) for k in BARS]) + '<div style="height:8px"></div>' + parts([L(k, 12.6, 52, 'light', part=False) for k in BARS], True))
    out += sec('The plates say it too', 'Collars only with no aim, small plates under it, large plates inside. Over it: one more plate a side, a bar that bends, eyes shut tight and a sweat drop', '')
    return out
T.page('1-load-with-a-barbell', 'Load lifts a barbell: three ideas', 'A cell like Tor, as tall and as wide as he is, in one solid colour. Sun under its aim, lime inside, red over, lilac with no aim. Made-up numbers.', ideas())

# 2. Sleep in every range, in three colour sets
def sleeps():
    out = ''; rows = ((91, 'Charged'), (62, 'Steady'), (31, 'Low'), (9, 'Empty'))
    for n in ('1', '2', '3'):
        f = n + PICK; cols = SETS[n][2]
        out += sec(head(n), SETS[n][1], tiles([(sleep(f, 91, 120, 'light') + sleep(f, 62, 120, 'light'), 'light', 'Charged 91, Steady 62: asleep')], 150)
                   + tiles([(sleep(f, 31, 120, 'light') + sleep(f, 9, 120, 'light'), 'light', 'Low 31: eyes half open. Empty 9: wide awake')], 150)
                   + ''.join(tiles([(sleep(f, v, 76 if g != 'black' else 57, g), g, t if g == 'violet' else '') for v, t in rows], 104 if g != 'black' else 78) for g in ('violet', 'black')))
    f = '2' + PICK
    out += sec('Old, and no number', 'The same in every set: Tor&rsquo;s dim body, and his dashed line', tiles([(sleep(f, 84, 76, g, True), g, 'Old') for g in ('light', 'black')] + [(sleep(f, None, 76, g), g, 'No number') for g in ('light', 'black')], 104))
    out += sec('The sleeper is never Tor Empty, old or dim', 'The sleeper, then Tor. A sleeper with shut eyes is never coral: a coral sleeper is wide awake. Only Tor has the z',
               tiles([(sleep(f, 84, 68, 'light'), 'light', 'Sleep 84'), (sleep(f, 9, 68, 'light'), 'light', 'Sleep 9'), (sleep(f, 84, 68, 'light', True), 'light', 'Sleep, old'), (sleep(f, None, 68, 'light'), 'light', 'Sleep, none')], 104)
               + tiles([(atp(72, 68, 'light'), 'light', 'Tor 72'), (atp(9, 68, 'light'), 'light', 'Tor, Empty'), (atp(64, 68, 'light', True), 'light', 'Tor, old'), (atp(None, 68, 'light'), 'light', 'Tor, none')], 104))
    out += sec('One colour', 'No colour can show, so every set looks the same. The eyes and the sparks say the range', dark([(sleep(f, v, 60, 'tint'), t) for v, t in rows]))
    return out
T.page('2-sleep-in-three-colours', 'Sleep in every range, in three colour sets', 'A low night is sun and an empty one coral in all three. Only the colour of a good night changes. The cut-offs are the live ATP&rsquo;s: 75, 45 and 15. Made-up numbers.', sleeps())

# 3. All three side by side, on a normal good day
def beside():
    out = ''
    for n in SETS:
        f = n + PICK
        out += sec(head(n), 'Sleep 84, ATP 72, Load 12.6 inside its aim', tiles([(trio(f, 104, 'light'), 'light', 'Enlarged, Light')], 140)
                   + tiles([(trio(f, 96, 'violet'), 'violet', 'iPhone Today, real size')], 132)
                   + tiles([(trio(f, 57, 'light'), 'light', 'Watch, Light'), (trio(f, 57, 'black'), 'black', 'Watch, Black')], 84))
    f = '1' + PICK
    out += sec('One colour', 'The same for every set: shape alone tells them apart', dark([(sleep(f, 84, 60, 'tint'), 'Sleep'), (atp(72, 66, 'tint'), 'ATP'), (loadp(f, 12.6, 60, 'tint'), 'Load')]))
    out += sec('Not a set: blue on Tor', 'Shown once, since ATP stays Tor. Lime is the colour of Go on every screen, so a blue Tor would no longer match its word',
               tiles([(sleep(f, 84, 96, 'light') + bluetor(72, 96, 'light') + loadp(f, 12.6, 96, 'light'), 'light', 'Sleep 84, a blue Tor at 72, Load 12.6')], 132))
    return out
T.page('3-side-by-side', 'On a good day: can you tell them apart at a glance?', 'In set 1 all three are lime, and only the shapes differ. In sets 2, 3 and 4 one of them has its own colour. Made-up numbers.', beside())

# 4 and 5. Every place, for each set
W = T.W
def large(f, sv=84, ld=12.6, r=72, band='go', slept=(7, 42), aim=AIM):
    """The large widget as apple/PhoneWidget/Views.swift builds it: the names over the drawings, 78 wide and Tor 76, a bar
    under Sleep with the hours slept of 8:00, a bar under Load with the aim in lime and a mark at the Load. The four health
    cells are those of docs/widgets. The bar under Sleep is drawn in the cell's colour: the built one is pink."""
    part = min(1, (slept[0] * 60 + slept[1]) / 480); inside = aim[0] <= ld <= aim[1]
    bar = lambda x: '<div style="position:relative;box-sizing:border-box;width:76px;height:8px;border:2px solid #fff;border-radius:4px;margin:4px 0 2px">%s</div>' % x
    sbar = bar('<i style="position:absolute;left:0;top:0;width:%.1fpx;height:4px;border-radius:2px;background:%s"></i>' % (72 * part, SETS[f[0]][2][S.rng(sv)]))
    lbar = bar('<i style="position:absolute;left:%.1fpx;top:0;width:%.1fpx;height:4px;background:%s"></i><i style="position:absolute;left:%.1fpx;top:-7px;width:4px;height:14px;border-radius:2px;background:%s"></i>'
               % (72 * aim[0] / 21, 72 * (aim[1] - aim[0]) / 21, LIME, 72 * min(ld, 21) / 21 - 2, INK))
    words = lambda t: '<div style="font-size:14px;line-height:17px;white-space:nowrap">%s</div>' % t
    one = lambda n, d, under: ('<div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="font-weight:700;font-size:16px;line-height:19px">%s</div>'
                               '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>%s</div>') % (n, d, under)
    three = (one('Sleep', sleep(f, sv, 78, 'violet'), sbar + words('%d:%02d of 8:00' % slept)) + one('ATP', tor(str(r), band, 76, 'violet', arms=inside and band == 'go'), '')
             + one('Load', loadp(f, ld, 78, 'violet', aim), lbar + words('aim %g&ndash;%g' % aim)))
    top = ('<div style="color:#fff;position:relative;box-sizing:border-box;background:#5B2EFF;border-bottom:2px solid #14102B;height:192px;padding:12px 16px">%s<div class="mem" style="inset:6px 6px 5px"></div>'
           '<div style="position:relative;display:flex;align-items:flex-start">%s</div></div>') % (W.organelles(360, 190), three)
    cells = ''.join([W.hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME), W.hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME),
                     W.hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff'), W.hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff')])
    return '<div class="wg L pg" style="color:#14102B">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 11px 0">%s</div></div>' % (top, cells)
def watch():
    out = ''; side = lambda *x: '<div style="display:flex;gap:10px;margin-bottom:6px">%s</div>' % ''.join(wz(i, 1) for i in x)
    for n in SETS:
        f = n + PICK
        out += sec(head(n) + ': Body, real size', 'Light, then Black. Inside the aim, and Tor is Charged, with his sparks', side(wb(f, now=88, spark=True), wb(f, False, now=88, spark=True)))
    f = '2' + PICK
    out += sec('Enlarged: set 2', 'At 1.7 times, Light then Black', wz(wb(f, now=88, spark=True)) + '<div style="height:10px"></div>' + wz(wb(f, False, now=88, spark=True)))
    f = '2' + PICK
    out += sec('Under, then over the aim', 'Set 2. Load is the same in sets 1, 2 and 3', two(wb(f, ld=4.2), wb(f, ld=17.3, band='ease', now=41)) + two(wb(f, False, ld=4.2), wb(f, False, ld=17.3, band='ease', now=41)))
    out += sec('An old score, then none', '', two(wb(f, old=True), wb(f, none=True)) + two(wb(f, False, old=True), wb(f, False, none=True)))
    face = lambda f, ld=12.6: '<div style="zoom:1.5;border:5px solid #2a2a2e;border-radius:55px;width:max-content;margin-bottom:8px">%s</div>' % G.face(f, ld)
    out += sec('Watch face, Black', 'The round Load part beside Tor, at 1.5 times. Sets 1, 2 and 3, since the face has no Sleep', face(f))
    out += sec('Watch face, set 4', 'Load is blue inside its aim', face('4' + PICK))
    out += sec('Watch face, over the aim', '', face(f, 17.3))
    out += sec('Watch face, real size', 'Inside the aim, then set 4', '<div style="display:flex;gap:10px">%s%s</div>' % (G.face(f), G.face('4' + PICK)))
    out += sec('Watch face, real size: barbells A and B', 'Drawn smaller, so that the circle does not cut their plates off', '<div style="display:flex;gap:10px">%s%s</div>' % (G.face('2o'), G.face('2l')))
    for g, light in (('black', False), ('light', True), ('tint', False)):
        out += sec('The round part, real size, ' + {'black': 'Black', 'light': 'Light', 'tint': 'one colour'}[g], 'Under, inside, over, no aim, no number',
                   parts([loadp(f, 4.2, 52, g), loadp(f, 12.6, 52, g), loadp(f, 17.3, 52, g), loadp(f, 6.3, 52, g, None), loadp(f, None, 52, g)], light))
    return out
wide('4-on-the-watch', 'On the watch', 'The Body screen and the watch face, in Light and Black, at real size and enlarged. Load is barbell C. Made-up numbers.', watch(), 480)
def phone():
    out = ''
    for n in SETS:
        f = n + PICK
        out += sec(head(n) + ': iPhone Today', 'Inside the aim', today(f))
    f = '2' + PICK
    out += sec('Under the aim, in the morning', 'Set 2', today(f, 4.2)) + sec('Over the aim, after a low night', 'Set 2. The bar under Sleep takes the cell&rsquo;s colour', today(f, 17.3, band='ease', r='48', sv=38, btn=None).replace('7:42 of 8:00', '3:02 of 8:00'))
    out += sec('With no aim yet', 'Lilac, with collars only', tiles([(sleep(f, 84, 96, 'violet') + atp(72, 96, 'violet') + loadp(f, 6.3, 96, 'violet', None), 'violet', 'Under 7 days of Load')], 132))
    for n in SETS: out += sec('Large widget, set ' + n, 'As it is built: the names on top, and a bar under Sleep and under Load. The bar under Sleep takes the cell&rsquo;s colour' if n == '1' else '', large(n + PICK))
    out += sec('Large widget, a hard day', 'Set 2: a low night, and Load over its aim', large(f, 38, 17.3, 48, 'ease', (3, 2)))
    out += sec('Lock Screen', 'One colour, so every set looks the same. Inside the aim', G.lockrow(f)) + sec('Over the aim', 'Red cannot show. The bar bends, a plate is added, the eyes shut tight', G.lockrow(f, 17.3))
    out += sec('Every circle', '', dark([(loadp(f, 4.2, 60, 'tint'), 'Under'), (loadp(f, 12.6, 60, 'tint'), 'Inside'), (loadp(f, 17.3, 60, 'tint'), 'Over'), (loadp(f, 6.3, 60, 'tint', None), 'No aim')])
               + dark([(sleep(f, 84, 60, 'tint'), 'Sleep'), (sleep(f, 31, 60, 'tint'), 'Sleep, low'), (sleep(f, None, 60, 'tint'), 'No number'), (loadp(f, None, 60, 'tint'), 'No number')]))
    return out
T.page('5-on-the-iphone', 'On the iPhone', 'Today, the large widget as it is built, and the Lock Screen. The iPhone has one look, Light. Load is barbell C. Made-up numbers.', phone())

# 6. The colours
def colours():
    return (sec('New to the look', 'Two colours the look does not have yet', '<div>%s%s</div>' % (swatch(BLUE, 'Blue %s: a good night in set 2, Load inside its aim in set 4' % BLUE), swatch(LILAC, 'Lilac %s: Load with no aim, in every set' % LILAC)))
            + sec('In the look already', '', '<div>%s%s%s%s</div>' % (swatch(LIME, 'Lime'), swatch(SUN, 'Sun'), swatch(CORAL, 'Coral'), swatch(AQUA, 'Aqua, a good night in set 3')))
            + sec('Each with the ink number on it', 'Light, then Black', ''.join(tiles([(sleep('2' + PICK, 84, 62, g), g, 'Blue'), (sleep('3' + PICK, 84, 62, g), g, 'Aqua'), (loadp('1' + PICK, 6.3, 62, g, None), g, 'Lilac')], 88) for g in ('light', 'black'))))
T.page('6-the-colours', 'The colours', 'Sets 1 and 3 need lilac only. Sets 2 and 4 need blue too. Made-up numbers.', colours())
