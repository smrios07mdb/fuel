# Draws docs/three-cells/colours: ten colours for Sleep on a good night (S1 to S10) and ten for Load on a good day (L1 to L10),
# for Sergio to pick from (asked on Dec 29, 2026). Medium is always orange and bad is always red, the same for all ten.
# Only colour changes: the shapes, faces and numbers are those of barbell.py. Made-up numbers only.
# It needs barbell.py as settled in pull request 286 ("settle the three cells"), so run it once that is on main.
# The pictures were drawn from commit e1e91c6 of that pull request's branch.
# From the repo root: python3 -B docs/three-cells/source/colours.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/colours   (needs Playwright)
# It stops if the ink number is hard to read on a colour, if a colour can be taken for the orange, the red or Tor's lime,
# if two of the ten are alike, or if orange and red are alike, also to a colour-blind eye.
import importlib.util, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(B); sys.argv = _keep
S, T = B.S, B.T
INK, LIME, AQUA, BLUE, PALEAQUA, LILAC = B.INK, B.LIME, B.AQUA, B.BLUE, B.PALEAQUA, B.LILAC
ORANGE, RED = '#FF9A2E', '#F4525C'  # the same for all ten: a medium night; a bad night, and Load over its aim

# ---------- the ten of each: its number, its name, its colour ----------
SLEEP = (('S1', 'Blue, picked now', BLUE), ('S2', 'Lavender', '#C3A6FF'), ('S3', 'Violet', '#A07CFF'), ('S4', 'Sky', '#86D3FF'), ('S5', 'Teal', '#3FB8C8'),
         ('S6', 'Pink', '#FF9BD8'), ('S7', 'Moon cream', '#FFF0B3'), ('S8', 'Strong blue', '#3D9BFF'), ('S9', 'Silver', '#BCC4D6'), ('S10', 'Mauve', '#D88CE6'))
LOAD = (('L1', 'Aqua, picked now', AQUA), ('L2', 'Sky', '#6CC6FF'), ('L3', 'Indigo', '#9496FF'), ('L4', 'Pink', '#FF9BD8'), ('L5', 'Sand', '#E6CC9C'),
        ('L6', 'Green', '#5FD99A'), ('L7', 'Iron', '#AFBACF'), ('L8', 'Mint', '#B4EED9'), ('L9', 'Orchid', '#D88CE6'), ('L10', 'Cobalt', '#3D9BFF'))
PAIRS = (('S1', 'L1'), ('S2', 'L1'), ('S3', 'L2'), ('S1', 'L7'), ('S1', 'L5'))
BEST = 1                            # the favourite, counted from 0
BY = {r[0]: r for r in SLEEP + LOAD}
ALIKE, TAKEN = 15, 30               # under 15 two colours look the same side by side; under 30 one can be taken for a fixed colour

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
def twins(code):
    """The colours of the other cell that look the same beside this one."""
    return [o for o, _, c in (LOAD if code[0] == 'S' else SLEEP) if apart(BY[code][2], c) < ALIKE]
def check():
    """Prints a line per colour, and stops on the first that fails."""
    print('orange and red: %.0f apart, %.0f to a colour-blind eye. Ink on orange %.1f:1, on red %.1f:1'
          % (apart(ORANGE, RED), min(apart(ORANGE, RED, h) for h in BLIND), contrast(INK, ORANGE), contrast(INK, RED)))
    assert apart(ORANGE, RED) >= TAKEN and min(apart(ORANGE, RED, h) for h in BLIND) >= ALIKE and min(contrast(INK, c) for c in (ORANGE, RED)) >= 4.5
    for rows in (SLEEP, LOAD):
        for code, name, c in rows:
            fixed = {n: apart(c, f) for n, f in (('orange', ORANGE), ('red', RED), ('lime', LIME))}
            near = min((apart(c, o[2]), o[0]) for o in rows if o[0] != code)
            blind = min(apart(c, RED, h) for h in BLIND)
            print('%-4s %-17s ink %4.1f:1   from orange %3.0f, red %3.0f, lime %3.0f   from red, colour blind %3.0f   nearest of the ten %s %2.0f   %s'
                  % (code, name, contrast(INK, c), fixed['orange'], fixed['red'], fixed['lime'], blind, near[1], near[0], 'same as ' + ', '.join(twins(code)) if twins(code) else ''))
            assert contrast(INK, c) >= 4.5, '%s: the ink number is hard to read' % code
            assert min(fixed.values()) >= TAKEN, '%s can be taken for %s' % (code, min(fixed, key=fixed.get))
            assert blind >= ALIKE, '%s: good and bad look alike to a colour-blind eye' % code
            assert near[0] >= ALIKE, '%s and %s are alike' % (code, near[1])
    for s, l in PAIRS: assert apart(BY[s][2], BY[l][2]) >= TAKEN, 'the pair %s and %s is too alike' % (s, l)
check()

# ---------- the drawings ----------
def Sl(col, v, px, g='light'):
    B.SLEEPCOL = {'Charged': col, 'Steady': col, 'Low': ORANGE, 'Empty': RED}
    for c in (col, ORANGE, RED): S.PALE.setdefault(c, c)
    return B.Sl(v, px, g)
def Ld(col, v, px, g='light'):
    B.LOADCOL = {'under': col, 'inside': col, 'over': RED, None: LILAC}
    S.PALE[col] = PALEAQUA if col == AQUA else S.mix(col, .64); S.PALE.setdefault(RED, RED)
    return B.Ld(v, px, g)
BG = {'light': '#FBF7FF', 'violet': '#5B2EFF', 'black': '#000'}
def box(x, g, h, grow=1):
    return '<div style="flex:%s;min-width:0;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:space-evenly">%s</div>' % (grow, h, BG[g], x)
def line(*x): return '<div style="display:flex;gap:8px;margin-bottom:4px">%s</div>' % ''.join(x)
def under(*t): return '<div style="display:flex;gap:8px;font-size:14px;line-height:18px;color:#4A4563;margin-bottom:12px">%s</div>' % ''.join('<span style="flex:1;min-width:0">%s</span>' % x for x in t)
def label(code):
    _, name, c = BY[code]
    notes = ['Looks the same beside ' + ' and '.join(twins(code))] if twins(code) else []
    if apart(c, LILAC) < ALIKE: notes.append('Near the lilac of a Load with no aim: that would need a new colour')
    return '<b class="d" style="font-size:20px;color:#14102B">%s</b> <b style="color:#14102B">%s</b>%s' % (code, name, ''.join('<br>' + n for n in notes))
def grid(rows, draw, h):
    return ''.join(line(*[box(draw(c), 'light', h) for _, _, c in rows[i:i + 2]]) + under(*[label(r[0]) for r in rows[i:i + 2]]) for i in range(0, len(rows), 2))
sec = lambda t, s, x: '<h3>%s</h3><div class="s">%s</div>%s' % (t, s, x)
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
T.page('1-sleep-s1-to-s10', 'Sleep: ten colours for a good night', 'Only the colour of a good night changes. Made-up numbers.',
       sec('The same for all ten', 'A medium night (48) is always orange. A bad night (20) is always red', line(box(Sl(BLUE, 48, 104) + Sl(BLUE, 20, 104), 'light', 128)))
       + sec('A good night (84)', 'Pick one', grid(SLEEP, lambda c: Sl(c, 84, 132), 156)))
T.page('2-load-l1-to-l10', 'Load: ten colours for a good day', 'Only the colour of a good day changes. Made-up numbers.',
       sec('The same for all ten', 'Over the aim (17.3) is always red', line(box(Ld(AQUA, 17.3, 104), 'light', 128)))
       + sec('Inside the aim (12.6)', 'Pick one. Beside each, small: under the aim (4.2), a pale tint that fills with the colour from the foot',
             grid(LOAD, lambda c: Ld(c, 12.6, 108) + Ld(c, 4.2, 58), 132)))
def pairs():
    out = ''
    for i, (s, l) in enumerate(PAIRS):
        trio = lambda px, g: Sl(BY[s][2], 84, px, g) + B.atp(72, px, g) + Ld(BY[l][2], 12.6, px, g)
        notes = [n for c in (s, l) for n in label(c).split('<br>')[1:] if n.startswith('Near')]   # its twin is not in the pair
        out += sec('%d. %s %s + %s %s%s' % (i + 1, s, BY[s][1].split(',')[0], l, BY[l][1].split(',')[0], ' &middot; the favourite' if i == BEST else ''), '. '.join(notes),
                   line(box(trio(96, 'violet'), 'violet', 124)) + line(box(trio(57, 'light'), 'light', 78), box(trio(57, 'black'), 'black', 78)) + '<div style="height:8px"></div>')
    return out
T.page('3-five-pairs-with-tor', 'The five best pairs, with Tor between', 'A good day: Sleep 84, Tor 72, Load 12.6. On the iPhone&rsquo;s violet at real size, then the light watch and Black. Made-up numbers.', pairs())
