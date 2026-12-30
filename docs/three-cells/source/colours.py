# Draws docs/three-cells/colours: four finishes for the three cells, then ten colours for Sleep on a good night (S1 to S10) and ten for
# Load on a good day (L1 to L10) in the favourite finish, for Sergio to pick from (asked on Dec 29, 2026).
# Medium is always orange and bad is always red. Only colour and finish change: the shapes, faces, nightcap, barbell and outline are
# those of barbell.py. Made-up numbers only.
# It needs barbell.py as settled in pull request 286 ("settle the three cells"), so run it once that is on main.
# The pictures were drawn from commit e1e91c6 of that pull request's branch.
# From the repo root: python3 -B docs/three-cells/source/colours.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/colours   (needs Playwright)
# It stops if a number is hard to read on its body, if a colour can be taken for the orange, the red or Tor's lime, if two of a ten
# are near twins, or if orange and red are alike, also to a colour-blind eye.
import colorsys, importlib.util, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(B); sys.argv = _keep
S, T = B.S, B.T
INK, LIME, AQUA, BLUE = B.INK, B.LIME, B.AQUA, B.BLUE
ORANGE, RED = '#FF8A1F', '#FF3B52'  # the same for all ten: a medium night; a bad night, and Load over its aim
FIXED = (LIME, ORANGE, RED)

# ---------- the ten of each: its number, its name, its colour ----------
SLEEP = (('S1', 'Blue, picked now', BLUE), ('S2', 'Electric violet', '#A77BFF'), ('S3', 'Hot pink', '#FF4FB8'), ('S4', 'Cyan', '#19C8FF'), ('S5', 'Cobalt', '#1F4FE6'),
         ('S6', 'Turquoise', '#12D6C0'), ('S7', 'Orchid', '#D24DFF'), ('S8', 'Moon gold', '#FFD91F'), ('S9', 'Emerald', '#2BE08A'), ('S10', 'Midnight', '#241C7A'))
LOAD = (('L1', 'Aqua, picked now', AQUA), ('L2', 'Electric blue', '#1F5AF2'), ('L3', 'Magenta', '#FF3FA4'), ('L4', 'Violet', '#A77BFF'), ('L5', 'Cyan', '#12C4FF'),
        ('L6', 'Emerald', '#2BE08A'), ('L7', 'Yellow', '#FFD91F'), ('L8', 'Berry', '#B414C8'), ('L9', 'Midnight', '#241C7A'), ('L10', 'Deep teal', '#087A84'))
ALIKE, TAKEN = 25, 30               # under 25 two colours are near twins; under 30 one can be taken for a fixed colour

# ---------- colour sums ----------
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
def hls(c, turn=0, light=0, sat=0, scale=1):
    """The colour with its hue turned by degrees, and lighter or stronger by a part of 1. scale multiplies its lightness."""
    h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    rgb = colorsys.hls_to_rgb((h + turn / 360) % 1, min(.97, max(.03, l * scale + light)), min(1, max(0, s + sat)))
    return '#' + ''.join('%02X' % round(v * 255) for v in rgb)
def blend(a, b, t):
    """The colour t of the way from a to b: what a gradient shows there."""
    return '#' + ''.join('%02X' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def check():
    """Prints a line per colour, and stops on the first that fails."""
    print('orange and red: %.0f apart, %.0f to a colour-blind eye' % (apart(ORANGE, RED), min(apart(ORANGE, RED, h) for h in BLIND)))
    assert apart(ORANGE, RED) >= TAKEN and min(apart(ORANGE, RED, h) for h in BLIND) >= 20
    for rows in (SLEEP, LOAD):
        for code, name, c in rows:
            fixed = {n: apart(c, f) for n, f in (('orange', ORANGE), ('red', RED), ('lime', LIME))}
            near = min((apart(c, o[2]), o[0]) for o in rows if o[0] != code)
            blind = min(apart(c, RED, h) for h in BLIND)
            print('%-4s %-17s from orange %3.0f, red %3.0f, lime %3.0f   from red, colour blind %3.0f   nearest of the ten %s %2.0f' % (code, name, fixed['orange'], fixed['red'], fixed['lime'], blind, near[1], near[0]))
            assert min(fixed.values()) >= TAKEN, '%s can be taken for %s' % (code, min(fixed, key=fixed.get))
            assert blind >= 20, '%s: good and bad look alike to a colour-blind eye' % code
            assert near[0] >= ALIKE, '%s and %s are near twins' % (code, near[1])
check()

# ---------- the four finishes. Each gives the body its stops, what lies over it, and a glow round the whole cell ----------
# A finish gets the colour c and returns: the gradient, the colours under the number (to pick ink or white), what is drawn over the body, a glow.
# The number stands from 24 to 40 in the box of 56, so it is on the middle of a gradient and up to half way to its last stop.
def candy(c, d, k):
    turn = 0 if apart(c, '#FFD91F') < 30 else 1          # a yellow stays yellow: turned, its foot goes to Tor's green
    a, z = hls(c, -10 * turn, .11), hls(c, 14 * turn, -.11)
    grad = '<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="22" y1="0" x2="34" y2="56"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (k, a, c, z)
    over = ('<ellipse cx="31" cy="60" rx="32" ry="13" fill="%s" opacity=".5"/><ellipse cx="21" cy="8.6" rx="13.5" ry="5.2" transform="rotate(-17 21 8.6)" fill="#fff" opacity=".5"/>'
            '<path d="%s" fill="none" stroke="#fff" stroke-width="2.2" opacity=".28"/>') % (hls(c, 18 * turn, -.2), d)
    return grad, (c, blend(c, z, .5)), over, None
def neon(c, d, k):
    a, z = hls(c, 0, .15), hls(c, 10, -.13, .1)
    grad = '<radialGradient id="%s" gradientUnits="userSpaceOnUse" cx="28" cy="25" r="31"><stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>' % (k, a, c, z)
    return grad, (a, c), '<path d="%s" fill="none" stroke="%s" stroke-width="3.4" opacity=".95"/>' % (d, hls(c, 0, .27)), c
def jewel(c, d, k):
    for scale in ([.9] if c in (LIME, ORANGE) else []) + [.7 - .03 * i for i in range(16)]:     # lime and orange stay bright; the others go as deep as a white number needs
        j = hls(c, 0, 0, .12, scale); a, z = hls(j, -8, .09), hls(j, 12, -.11)
        if scale == .9 or contrast('#FFFFFF', blend(a, j, .5)) >= 5: break
    grad = '<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="8" y1="4" x2="48" y2="54"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (k, a, j, z)
    over = ('<polygon points="0,0 31,0 13,56 0,56" fill="#fff" opacity=".1"/><polygon points="0,0 15,0 0,31" fill="#fff" opacity=".15"/>'
            '<path d="%s" fill="none" stroke="%s" stroke-width="2.6" opacity=".7"/>') % (d, hls(j, 0, .3))
    return grad, (blend(a, j, .5), j, blend(j, z, .5)), over, None
def aurora(c, d, k):
    turn = 12 if c in FIXED else 38
    a, z = hls(c, -turn, .05), hls(c, turn, -.04)
    grad = ('<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="4" y1="6" x2="52" y2="52"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            '<radialGradient id="%sw" gradientUnits="userSpaceOnUse" cx="18" cy="11" r="27"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>') % (k, a, c, z, k)
    return grad, (blend(a, c, .5), c, blend(c, z, .5)), '<rect x="-10" y="-10" width="76" height="76" fill="url(#%sw)"/>' % k, None
FINISH = (('Candy', 'A top light, a gloss and a soft shade at the foot', candy), ('Neon', 'A bright core, a lit rim and a glow round it', neon),
          ('Jewel', 'Deep colours with cut faces and a white number', jewel), ('Aurora', 'Two neighbouring hues run into each other, with a soft light', aurora))
FAV = 0                             # the favourite finish, counted from 0
_n = [0]
HARD = set()
READS = []                          # the contrast of every number drawn, to print the lowest
def dress(svg, c, fin, pale=None):
    """Gives one drawn cell its finish. c: the colour of its body. pale: the tint of the part of Load not filled yet, where there is one."""
    _n[0] += 1; k = 'f%d' % _n[0]
    tor = re.search(r'<path d="([^"]+)" fill="%s"( [^>]*?)?/>' % c, svg)
    d = tor.group(1) if tor else re.search(r'<clipPath id="k\d+"><path d="([^"]+)"/>', svg).group(1)
    grad, under, over, glow = fin(c, d, k)
    if tor:                         # Tor is one path: its fill, then its line
        line = '<path d="%s" fill="none"%s/>' % (d, tor.group(2)) if tor.group(2) and tor.group(2).strip() else ''
        svg = svg.replace(tor.group(0), '<defs>%s<clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)"><rect x="-10" y="-10" width="76" height="76" fill="url(#%s)"/>%s</g>%s' % (grad, k, d, k, k, over, line))
    else:
        m = re.search(r'(<g clip-path="url\(#k\d+\)">)(.*?)</g>', svg)
        first, second = re.findall(r'<rect [^>]*/>', m.group(2))
        first = re.sub(r'fill="[^"]+"', 'fill="%s"' % (pale or 'url(#%s)' % k), first); second = re.sub(r'fill="[^"]+"', 'fill="url(#%s)"' % k, second)
        svg = svg.replace(m.group(0), '<defs>%s</defs>%s%s%s%s</g>' % (grad, m.group(1), first, second, over))
    if pale: under = (pale,)
    ink = min(contrast(INK, u) for u in under); white = min(contrast('#FFFFFF', u) for u in under)
    READS.append((max(ink, white), c, fin.__name__))
    if max(ink, white) < 4.5: HARD.add('the number is hard to read on %s in %s: ink %.1f, white %.1f' % (c, fin.__name__, ink, white))
    if white > ink:                 # a white number, face, barbell and aim lines. The outlines stay ink
        svg = re.sub(r'<[^>]+>', lambda t: t.group(0) if 'non-scaling-stroke' in t.group(0) else t.group(0).replace(INK, '#fff'), svg)
    if glow:
        px = int(re.search(r'width="(\d+)"', svg).group(1))
        svg = svg.replace('style="display:block', 'style="filter:drop-shadow(0 0 %.1fpx %s) drop-shadow(0 0 %.1fpx %s99);display:block' % (px * .045, glow, px * .13, glow), 1)
    return svg
def Sl(c, v, px, g, fin):
    B.SLEEPCOL = {'Charged': c, 'Steady': c, 'Low': ORANGE, 'Empty': RED}
    for x in (c, ORANGE, RED): S.PALE.setdefault(x, x)
    return dress(B.Sl(v, px, g), B.SLEEPCOL[B.srng(v)], fin)
def Ld(c, v, px, g, fin):
    B.LOADCOL = {'under': c, 'inside': c, 'over': RED, None: B.LILAC}
    for x in (c, RED): S.PALE[x] = '#000001'              # a mark: dress() puts the tint there
    w = S.where(v, B.AIM)
    return dress(B.Ld(v, px, g), RED if w == 'over' else c, fin, tint(c) if w == 'under' else None)
def tint(c):
    """The pale part of Load under its aim. A deep colour is lit first, so that its tint is not grey."""
    l = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))[1]
    return S.mix(hls(c, 0, max(0, .58 - l), .1), .6)
def Tor(px, g, fin): return dress(B.atp(72, px, g), LIME, fin)

# ---------- the sheets ----------
BG = {'light': '#FBF7FF', 'violet': '#5B2EFF', 'black': '#000'}
def box(x, g, h, grow=1):
    return '<div style="flex:%s;min-width:0;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:space-evenly">%s</div>' % (grow, h, BG[g], x)
def line(*x): return '<div style="display:flex;gap:8px;margin-bottom:8px">%s</div>' % ''.join(x)
sec = lambda t, s, x: '<h3>%s</h3><div class="s">%s</div>%s' % (t, s, x)
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
def finishes():
    out = ''
    for i, (name, what, fin) in enumerate(FINISH):
        trio = lambda px, g: Sl(BLUE, 84, px, g, fin) + Tor(px, g, fin) + Ld(AQUA, 12.6, px, g, fin)
        rest = lambda g: Sl(BLUE, 48, 54, g, fin) + Sl(BLUE, 20, 54, g, fin) + Ld(AQUA, 17.3, 54, g, fin)
        out += sec('%d. %s%s' % (i + 1, name, ' &middot; the favourite' if i == FAV else ''), what,
                   line(box(trio(100, 'violet'), 'violet', 130)) + line(box(trio(100, 'black'), 'black', 130)) + line(box(rest('violet'), 'violet', 76), box(rest('black'), 'black', 76)) + '<div style="height:10px"></div>')
    return out
T.page('1-four-finishes', 'Four finishes', 'A good day in each: Sleep 84, Tor 72, Load 12.6, on the iPhone&rsquo;s violet and on Black. Under them, small: the orange of a medium night, and the red of a bad night and of Load over its aim. Made-up numbers.', finishes())
FIN = FINISH[FAV][2]
def ten(rows, draw, same):
    out = sec('The same for all ten', same[0], line(box(same[1]('violet'), 'violet', 112), box(same[1]('black'), 'black', 112)))
    out += '<h3>%s</h3><div class="s">%s</div>' % (same[2], same[3])
    for code, name, c in rows:
        out += ('<div style="display:flex;align-items:baseline;gap:8px;margin:12px 0 4px"><b class="d" style="font-size:24px;line-height:28px">%s</b><b style="font-size:17px">%s</b></div>' % (code, name)
                + line(box(draw(c, 'violet'), 'violet', 136), box(draw(c, 'black'), 'black', 136)))
    return out
T.page('2-sleep-s1-to-s10', 'Sleep: ten colours for a good night', 'In the %s finish, on the iPhone&rsquo;s violet and on Black. Made-up numbers.' % FINISH[FAV][0],
       ten(SLEEP, lambda c, g: Sl(c, 84, 112, g, FIN), ('A medium night (48) is always orange. A bad night (20) is always red', lambda g: Sl(BLUE, 48, 78, g, FIN) + Sl(BLUE, 20, 78, g, FIN), 'A good night (84)', 'Pick one')))
T.page('3-load-l1-to-l10', 'Load: ten colours for a good day', 'In the %s finish, on the iPhone&rsquo;s violet and on Black. Made-up numbers.' % FINISH[FAV][0],
       ten(LOAD, lambda c, g: Ld(c, 12.6, 104, g, FIN) + Ld(c, 4.2, 58, g, FIN), ('Over the aim (17.3) is always red', lambda g: Ld(AQUA, 17.3, 78, g, FIN), 'Inside the aim (12.6)', 'Pick one. Beside each, small: under the aim (4.2), a pale tint that fills with the colour from the foot')))
assert not HARD, '\n'.join(sorted(HARD))
low = min(READS); print('the number that is hardest to read: %.1f:1, on %s in %s' % low)
