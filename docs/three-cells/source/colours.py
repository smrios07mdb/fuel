# Draws docs/three-cells/colours: ten colour versions of Sleep (S1 to S10) and ten of Load (L1 to L10), for Sergio to pick from
# (asked on Dec 29, 2026). Only colour changes: the shapes, faces and numbers are those of barbell.py. Made-up numbers only.
# It needs barbell.py as settled in pull request 286 ("settle the three cells"), so run it once that is on main.
# The pictures were drawn from commit e1e91c6 of that pull request's branch.
# From the repo root: python3 -B docs/three-cells/source/colours.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/colours   (needs Playwright)
# It stops if the ink number is hard to read on a colour, if good and bad look alike to a colour-blind eye, if a cell comes near Tor's lime,
# or if two versions are alike. A version near the lilac of a Load with no aim says so in its row.
import importlib.util, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(B); sys.argv = _keep
S, T = B.S, B.T
INK, LIME, SUN, CORAL, AQUA, BLUE, PALEAQUA, LILAC = B.INK, B.LIME, B.SUN, B.CORAL, B.AQUA, B.BLUE, B.PALEAQUA, B.LILAC
MIST = '#D7D5E2'                    # a grey for a Load with no aim, where a version is too near the lilac it has now

# ---------- the versions ----------
# Sleep: name, what it is, then good, medium, bad
SLEEP = (
    ('S1', 'Picked now', 'Blue, sun, coral', BLUE, SUN, CORAL),
    ('S2', 'Fading blue', 'One deeper blue. It loses its colour as the night gets worse', '#6C8EFF', '#C7D6FA', '#A9A7B8'),
    ('S3', 'Lavender', 'Lavender, sun, coral', '#C3A6FF', SUN, CORAL),
    ('S4', 'Cool', 'Sky, grey lilac, plum. No warm colour', '#86D3FF', '#B7B0E8', '#E0709F'),
    ('S5', 'Sea', 'Teal, sand, clay', '#3FB8C8', '#F0D592', '#EE8760'),
    ('S6', 'Soft', 'Pastels: baby blue, butter, blush', '#BCD3FF', '#FFE9A6', '#FFB1B1'),
    ('S7', 'Bright', 'Strong blue, orange, hot red', '#3D9BFF', '#FFA245', '#FF5564'),
    ('S8', 'Pink', 'Pink, peach, red', '#FF9BD8', '#FFC78F', '#FF5E5E'),
    ('S9', 'Moon', 'Warm all through: cream, amber, red orange', '#FFF0B3', '#FFBA52', '#FF6F4E'),
    ('S10', 'Twilight', 'Night colours: violet, mauve, magenta', '#A07CFF', '#D896E4', '#FF6494'),
)
# Load: name, what it is, then the part under the aim not filled yet, inside the aim (and the fill), over it
LOAD = (
    ('L1', 'Picked now', 'Pale aqua, aqua, red', PALEAQUA, AQUA, CORAL),
    ('L2', 'Ember', 'Orange, and red over the aim', '#FFE2C4', '#FFA245', '#F2545B'),
    ('L3', 'Sky', 'Sky blue, and coral over', '#D3EEFF', '#6CC6FF', CORAL),
    ('L4', 'Deep water', 'One blue. It gets darker over the aim', '#D9E3FF', '#8CB0FF', '#5F7DEB'),
    ('L5', 'Pink', 'Pink, and red over', '#FFDDF1', '#FF9BD8', '#FF5E5E'),
    ('L6', 'Sand', 'Sand, and brick over', '#F6ECD9', '#E6CC9C', '#E8614A'),
    ('L7', 'Soft', 'Pastels: mint, and salmon over', '#E0F8F0', '#A5EAD4', '#FFA493'),
    ('L8', 'Green', 'Green, and red over. Bluer than Tor', '#D2F5E3', '#5FD99A', '#FF5E5E'),
    ('L9', 'Iron', 'Steel grey, and rust over. No colour until it is too much', '#E7EAF1', '#AFBACF', '#F0763F'),
    ('L10', 'Night', 'Indigo, and magenta over', '#DAD9FF', '#9496FF', '#FF6494'),
)
PAIRS = (('S1', 'L1', 'Picked now: blue with aqua'), ('S3', 'L1', 'Lavender with aqua'), ('S1', 'L9', 'Blue with iron'),
         ('S10', 'L3', 'Twilight with sky'), ('S2', 'L2', 'Fading blue with ember'))
BEST = 1                            # the favourite, counted from 0

# ---------- the checks ----------
def lin(c): return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))]
def lum(rgb): return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]
def contrast(a, b):
    x, y = sorted((lum(lin(a)), lum(lin(b)))); return (y + .05) / (x + .05)
def lab(rgb):
    x, y, z = (.4124 * rgb[0] + .3576 * rgb[1] + .1805 * rgb[2]) / .9505, lum(rgb), (.0193 * rgb[0] + .1192 * rgb[1] + .9505 * rgb[2]) / 1.089
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))
# How a colour looks with no red cones, and with no green ones (Machado, Oliveira and Fernandes, 2009, severity 1), on linear RGB
BLIND = {'no red cones': ((.152286, 1.052583, -.204868), (.114503, .786281, .099216), (-.003882, -.048116, 1.051998)),
         'no green cones': ((.367322, .860646, -.227968), (.280085, .672501, .047413), (-.011820, .042940, .968881))}
def seen(c, how=None):
    rgb = lin(c)
    return lab([min(1, max(0, sum(m * v for m, v in zip(row, rgb)))) for row in BLIND[how]] if how else rgb)
def apart(a, b, how=None): return sum((x - y) ** 2 for x, y in zip(seen(a, how), seen(b, how))) ** .5
def check():
    """Prints a line per version, and stops on the first that fails."""
    for code, name, _, *cols in SLEEP + LOAD:
        ink = min(contrast(INK, c) for c in cols)
        good, bad = (cols[0], cols[2]) if code[0] == 'S' else (cols[1], cols[2])
        blind = min(apart(good, bad, how) for how in BLIND)
        tor = apart(good, LIME)
        states = min(apart(a, b) for i, a in enumerate(cols) for b in cols[i + 1:])
        print('%-4s %-12s ink %4.1f:1   good from bad, colour blind %3.0f   from lime %3.0f   nearest two states %3.0f' % (code, name, ink, blind, tor, states))
        assert ink >= 4.5, '%s: the ink number is hard to read' % code
        assert blind >= 12, '%s: good and bad look alike to a colour-blind eye' % code
        assert tor >= 30, '%s: too near Tor' % code
        assert states >= 12, '%s: two states look alike' % code
    for rows, i in ((SLEEP, 3), (LOAD, 4)):        # a good night, and Load inside its aim: no two versions may share that colour
        for n, a in enumerate(rows):
            for b in rows[n + 1:]: assert apart(a[i], b[i]) >= 12, '%s and %s are alike' % (a[0], b[0])
    assert all(apart(MIST, c) >= 20 for c in (LILAC, LIME)), 'the grey for no aim is near lilac or lime'
def lilac(row):
    """True if a state of this version looks like the lilac of a Load with no aim, so that picking it needs another colour there."""
    return min(apart(c, LILAC) for c in row[3:]) < 12
check()

# ---------- the drawings ----------
def use(row):
    """Sets barbell.py's colours to one version."""
    code, _, _, a, b, c = row
    if code[0] == 'S':
        B.SLEEPCOL = {'Charged': a, 'Steady': a, 'Low': b, 'Empty': c}
        for col in (a, b, c): S.PALE.setdefault(col, col)
    else:
        B.LOADCOL = {'under': b, 'inside': b, 'over': c, None: LILAC}
        S.PALE[b] = a; S.PALE.setdefault(c, c)
BY = {r[0]: r for r in SLEEP + LOAD}
def Sl(code, v, px, g='light'): use(BY[code]); return B.Sl(v, px, g)
def Ld(code, v, px, g='light'): use(BY[code]); return B.Ld(v, px, g)
def noaim(code, px, col, g='light'):
    """Load with no aim yet, in this colour."""
    use(BY[code]); B.LOADCOL[None] = col; S.PALE.setdefault(col, col); return B.Ld(6.3, px, g, None)
NEEDS = 'Needs a new colour for a Load with no aim: it is too near the lilac used there now'
SV, LV = (84, 48, 20), (4.2, 12.6, 17.3)
BG = {'light': '#FBF7FF', 'violet': '#5B2EFF', 'black': '#000'}
def box(x, g, h, grow=1):
    return '<div style="flex:%s;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:space-evenly">%s</div>' % (grow, h, BG[g], x)
def line(*x): return '<div style="display:flex;gap:8px;margin-bottom:8px">%s</div>' % ''.join(x)
def head(code, name, what, cols):
    dots = ''.join('<i style="width:16px;height:16px;border-radius:5px;border:2px solid #14102B;background:%s"></i>' % c for c in cols)
    return ('<div style="display:flex;align-items:center;gap:8px;margin:18px 0 2px"><b class="d" style="font-size:24px;line-height:28px">%s</b><b style="font-size:17px">%s</b>'
            '<span style="margin-left:auto;display:flex;gap:4px">%s</span></div><div style="font-size:14px;color:#4A4563;margin-bottom:6px">%s</div>') % (code, name, dots, what)
under = lambda *t: '<div style="display:flex;font-size:13px;color:#4A4563;margin:-4px 0 4px;text-align:center">%s</div>' % ''.join('<span style="flex:1">%s</span>' % x for x in t)
def sheet(rows, draw, vals, words):
    out = ''
    for code, name, what, *cols in rows:
        out += head(code, name, what + ('. ' + NEEDS if lilac(BY[code]) else ''), cols) + line(box(''.join(draw(code, v, 100) for v in vals), 'light', 124)) + under(*words)
        out += line(box(''.join(draw(code, v, 50, 'violet') for v in vals), 'violet', 68), box(''.join(draw(code, v, 50, 'black') for v in vals), 'black', 68))
    return out
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
T.page('1-sleep-s1-to-s10', 'Sleep in ten colour versions', 'Each row is one version: a good night (84), a medium one (48), a bad one (20). Large on Light, then small on the iPhone&rsquo;s violet and on Black. Made-up numbers.',
       sheet(SLEEP, Sl, SV, ('Good', 'Medium', 'Bad')))
T.page('2-load-l1-to-l10', 'Load in ten colour versions', 'Each row is one version: under the aim and filling from the foot (4.2), inside the aim (12.6), over it (17.3). Large on Light, then small on the iPhone&rsquo;s violet and on Black. Made-up numbers.',
       sheet(LOAD, Ld, LV, ('Under', 'Inside', 'Over')))
def pairs():
    out = ''
    for i, (s, l, name) in enumerate(PAIRS):
        trio = lambda px, g, n=0: Sl(s, SV[n], px, g) + B.atp((72, 38, 12)[n], px, g) + Ld(l, (12.6, 17.3, 4.2)[n], px, g)
        out += head('%d' % (i + 1), '%s + %s%s' % (s, l, ' &middot; the favourite' if i == BEST else ''), name, BY[s][3:4] + (LIME,) + BY[l][4:5])
        out += line(box(trio(96, 'violet'), 'violet', 124)) + line(box(trio(57, 'light'), 'light', 78), box(trio(57, 'black'), 'black', 78))
        out += line(box(trio(57, 'light', 1), 'light', 78), box(trio(57, 'light', 2), 'light', 78)) + under('A medium night, Load over', 'A bad night, Load under')
        if lilac(BY[s]) or lilac(BY[l]):
            row = lambda col: box(Sl(s, 84, 57) + B.atp(72, 57, 'light') + noaim(l, 57, col), 'light', 78)
            for a, b in ((s, 'S'), (l, 'L')): assert all(apart(MIST, c) >= 20 for c in BY[a][3:]), 'the grey for no aim is near %s' % a
            out += line(row(LILAC), row(MIST)) + under('Load with no aim, lilac as now: too near', 'The same in grey instead')
    return out
T.page('3-five-pairs-with-tor', 'The five best pairs, with Tor between', 'Sleep, Tor and Load side by side: on the iPhone&rsquo;s violet at real size, then on the light watch and on Black, then the other states. Made-up numbers.', pairs())
