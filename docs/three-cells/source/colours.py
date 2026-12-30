# Draws docs/three-cells/colours: ten good-day trios over the whole colour wheel in the Candy finish, each in the scores card of
# Today, for Sergio to pick from (asked on Dec 29, 2026). Each body runs from one hue to a neighbouring one. Tor stays lime.
# Only colour, finish and the card's background change: the shapes, faces, nightcap, barbell and outline are those of barbell.py.
# Made-up numbers only.
# It needs barbell.py as settled in pull request 286 ("settle the three cells"), so run it once that is on main.
# The pictures were drawn from commit e1e91c6 of that pull request's branch.
# From the repo root: python3 -B docs/three-cells/source/colours.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/colours   (needs Playwright)
# It stops if a number is hard to read on its body, if Sleep, Tor and Load of one trio are not far apart, if two of the ten Sleeps or
# two of the ten Loads are alike, or if more than two trios use a blue or an aqua.
import colorsys, importlib.util, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(B); sys.argv = _keep
S, T, G = B.S, B.T, B.G
INK, LIME = B.INK, B.LIME
ORANGE, RED = '#FF8A1F', '#FF3B52'  # a medium night; a bad night, and Load over its aim. Not drawn here: a good-day colour near one says so
TOR = ('#D2FA3C', '#B2EC1C')        # Tor's lime, from its top to its foot

# ---------- the colours, each from its top to its foot ----------
GRAPE, PEACH, ROYAL, EMERALD = ('#7A22C8', '#CC2A9E'), ('#FF5C7A', '#FFB070'), ('#4A2FE0', '#1F6FEC'), ('#12C46E', '#3FE6C0')
GOLD, WINE, RASPBERRY, COPPER = ('#FFC81A', '#FF981F'), ('#8A1240', '#E0245E'), ('#D11A6A', '#A63DE8'), ('#FFA24F', '#E8642E')
ORCHID, PLUM, JADE, COBALT = ('#FF74D6', '#F08CF5'), ('#5E1A86', '#D8407F'), ('#0FBF9A', '#3DE07A'), ('#4D8DFF', '#2FE0FF')
SUNSET, MIDNIGHT, FOREST = ('#FF8A2A', '#FF4F9A'), ('#2E1570', '#6A45E0'), ('#0B5D45', '#11875B')
NAME = {GRAPE: 'grape to magenta', PEACH: 'ruby pink to peach', ROYAL: 'royal purple to electric blue', EMERALD: 'emerald to lime teal', GOLD: 'gold to amber',
        WINE: 'wine to ruby', RASPBERRY: 'raspberry to violet', COPPER: 'copper', ORCHID: 'orchid pink', PLUM: 'deep plum to rose', JADE: 'jade to spring green',
        COBALT: 'cobalt to cyan', SUNSET: 'tangerine to hot pink', MIDNIGHT: 'midnight to violet', FOREST: 'forest to emerald'}
VIOLET, NIGHT, BLACK, LIGHT = (None, 'today&rsquo;s violet'), ('#0E1640', 'deep night'), ('#0B0A12', 'near black'), ('#F3EEFF', 'soft light')
# ---------- the ten trios: Sleep, Load, the card ----------
TRIOS = ((GRAPE, GOLD, NIGHT), (PEACH, JADE, VIOLET), (ROYAL, ORCHID, LIGHT), (EMERALD, RASPBERRY, BLACK), (GOLD, MIDNIGHT, LIGHT),
         (WINE, COBALT, NIGHT), (RASPBERRY, SUNSET, BLACK), (COPPER, GRAPE, NIGHT), (MIDNIGHT, COPPER, LIGHT), (ORCHID, FOREST, VIOLET))
BEST = 0                            # the favourite, counted from 0

# ---------- colour sums ----------
def lin(c): return [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))]
def lum(rgb): return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]
def contrast(a, b):
    x, y = sorted((lum(lin(a)), lum(lin(b)))); return (y + .05) / (x + .05)
def lab(c):
    rgb = lin(c); x, y, z = (.4124 * rgb[0] + .3576 * rgb[1] + .1805 * rgb[2]) / .9505, lum(rgb), (.0193 * rgb[0] + .1192 * rgb[1] + .9505 * rgb[2]) / 1.089
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))
def apart(a, b): return sum((x - y) ** 2 for x, y in zip(lab(a), lab(b))) ** .5
def hls(c, turn=0, light=0, sat=0):
    """The colour with its hue turned by degrees, and lighter or stronger by a part of 1."""
    h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    rgb = colorsys.hls_to_rgb((h + turn / 360) % 1, min(.97, max(.03, l + light)), min(1, max(0, s + sat)))
    return '#' + ''.join('%02X' % round(v * 255) for v in rgb)
def blend(a, b, t):
    """The colour t of the way from a to b: what a gradient shows there."""
    return '#' + ''.join('%02X' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def hue(c): return colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))[0] * 360
mid = lambda p: blend(p[0], p[1], .45)
def far(p, q):
    """How far two bodies are apart: the nearest of their tops, middles and feet."""
    return min(apart(a, b) for a, b in zip((p[0], mid(p), p[1]), (q[0], mid(q), q[1])))
def mean(p, q): return sum(apart(a, b) for a, b in zip((p[0], mid(p), p[1]), (q[0], mid(q), q[1]))) / 3
def close(p):
    """The words under a good-day colour that comes near the medium orange or the bad red."""
    out = [w for w, f in (('close to the medium orange', ORANGE), ('close to the bad red', RED)) if min(apart(c, f) for c in (p[0], mid(p), p[1])) < 30]
    return ' (%s)' % ' and '.join(out) if out else ''
BAD = []
def check():
    for i, (s, l, _) in enumerate(TRIOS):
        print('%2d  Sleep from Load %3.0f   Sleep from Tor %3.0f   Load from Tor %3.0f   %s | %s' % (i + 1, far(s, l), far(s, TOR), far(l, TOR), NAME[s] + close(s), NAME[l] + close(l)))
        if min(far(s, l), far(s, TOR), far(l, TOR)) < 40: BAD.append('trio %d: two of its cells are not far apart' % (i + 1))
    for k, what in ((0, 'Sleep'), (1, 'Load')):
        cols = [t[k] for t in TRIOS]
        assert len(set(cols)) == 10, 'a hue family is twice in %s' % what
        for i, p in enumerate(cols):
            for j, q in enumerate(cols[i + 1:], i + 1):
                if far(p, q) < 12 or mean(p, q) < 30: BAD.append('%s of trios %d and %d are alike: nearest %.0f, mean %.0f' % (what, i + 1, j + 1, far(p, q), mean(p, q)))
    blue = [i + 1 for i, t in enumerate(TRIOS) if any(170 <= hue(c) <= 250 for p in t[:2] for c in p)]
    print('trios with a blue or an aqua:', blue); assert len(blue) <= 2
    assert not BAD, '\n'.join(BAD)
check()

# ---------- the Candy finish, from one hue to the next ----------
# The body runs from a light top through its first colour to its second at the foot. The number stands from 24 to 40 in the box
# of 56: between a fifth and three quarters of the way from the first colour to the second.
def candy(p, d, k):
    a, z = p
    grad = '<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="36" y2="56"><stop offset="0" stop-color="%s"/><stop offset=".3" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (k, hls(a, 0, .13, .1), a, z)
    over = ('<ellipse cx="31" cy="60" rx="32" ry="12" fill="%s" opacity=".45"/><ellipse cx="21" cy="8.6" rx="13.5" ry="5.2" transform="rotate(-17 21 8.6)" fill="#fff" opacity=".6"/>'
            '<path d="%s" fill="none" stroke="#fff" stroke-width="2.4" opacity=".3"/>') % (hls(z, 8, -.12, .1), d)
    return grad, (blend(a, z, .2), blend(a, z, .75)), over
_n = [0]
HARD, READS = set(), []             # the numbers that are hard to read, and the contrast of every number drawn
def dress(svg, find, p, dark):
    """Gives one drawn cell the Candy finish. find: the colour its body was drawn in. p: its two colours. dark: it stands on a dark card."""
    _n[0] += 1; k = 'f%d' % _n[0]
    tor = re.search(r'<path d="([^"]+)" fill="%s"( [^>]*?)?/>' % find, svg)
    d = tor.group(1) if tor else re.search(r'<clipPath id="k\d+"><path d="([^"]+)"/>', svg).group(1)
    grad, under, over = candy(p, d, k)
    if tor:                         # Tor is one path: its fill, then its line
        line = '<path d="%s" fill="none"%s/>' % (d, tor.group(2)) if tor.group(2) and tor.group(2).strip() else ''
        svg = svg.replace(tor.group(0), '<defs>%s<clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)"><rect x="-10" y="-10" width="76" height="76" fill="url(#%s)"/>%s</g>%s' % (grad, k, d, k, k, over, line))
    else:
        m = re.search(r'(<g clip-path="url\(#k\d+\)">)(.*?)</g>', svg)
        rects = [re.sub(r'fill="[^"]+"', 'fill="url(#%s)"' % k, r) for r in re.findall(r'<rect [^>]*/>', m.group(2))]
        svg = svg.replace(m.group(0), '<defs>%s</defs>%s%s%s</g>' % (grad, m.group(1), ''.join(rects), over))
    svg = svg.replace(find, p[0])   # Tor's fists, and the hands on the barbell
    ink = min(contrast(INK, u) for u in under); white = min(contrast('#FFFFFF', u) for u in under)
    READS.append((max(ink, white), p))
    if max(ink, white) < 4.5: HARD.add('the number is hard to read on %s: ink %.1f, white %.1f' % (NAME.get(p, p), ink, white))
    outline = lambda t: 'non-scaling-stroke' in t
    if white > ink:                 # a white number, face, barbell and aim lines. The outlines stay as they are
        svg = re.sub(r'<[^>]+>', lambda t: t.group(0) if outline(t.group(0)) else t.group(0).replace(INK, '#fff'), svg)
    if dark:                        # on a dark card the ink outline and Tor's arms would be lost: they are drawn light
        svg = re.sub(r'<[^>]+>', lambda t: t.group(0).replace('stroke="%s"' % INK, 'stroke="#F1ECFF"') if outline(t.group(0)) else t.group(0), svg)
    return svg
MARK = '#0000A1'                    # what barbell.py draws a good body in, to find it
def Sl(p, px, dark=False):
    B.SLEEPCOL = {'Charged': MARK, 'Steady': MARK, 'Low': MARK, 'Empty': MARK}; S.PALE[MARK] = MARK
    return dress(B.Sl(84, px, 'violet'), MARK, p, dark)
def Ld(p, px, dark=False):
    B.LOADCOL = {'under': MARK, 'inside': MARK, 'over': MARK, None: B.LILAC}; S.PALE[MARK] = MARK
    return dress(B.Ld(12.6, px, 'violet'), MARK, p, dark)
_tor = G.tor
def Tor(dark, n, band, *a, **k):
    """Round one's tor(n, band, px, ground, ...), dressed."""
    return dress(_tor(n, band, *a, **k), LIME, TOR, dark)
def card(tr):
    """The scores card of Today as barbell.py builds it, with this trio in it, on its background."""
    s, l, (bg, _) = tr; dark = bg not in (None, LIGHT[0])
    keep = G.sleep, G.loadp, G.tor, G.PINK, G.LIME
    G.sleep = lambda f, v, px, ground='violet', old=False: Sl(s, px, dark)
    G.loadp = lambda f, v, px, ground='violet', aim=B.AIM, old=False: Ld(l, px, dark)
    G.tor = lambda n, band, *a, **k: Tor(dark, n, band, *a, **k)
    G.PINK, G.LIME = mid(s), mid(l)                        # the two bars under the cells
    try: out = G.today(B.F)
    finally: G.sleep, G.loadp, G.tor, G.PINK, G.LIME = keep
    was, now = 'width:84%%;background:%s' % mid(s), 'width:%.0f%%;background:%s' % ((7 * 60 + 42) / 480 * 100, mid(s))
    assert was in out and '7:42 of 8:00' in out           # the bar is the hours slept of the hours needed, not the score
    out = out.replace(was, now)
    if bg: out = out.replace('class="cell"', 'class="cell" style="background:%s%s"' % (bg, ';color:' + INK if bg == LIGHT[0] else ''), 1)
    return out

# ---------- the sheet ----------
sec = lambda t, s, x: '<h3>%s</h3><div class="s">%s</div>%s' % (t, s, x)
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
def small(i, tr):
    s, l, (bg, _) = tr; dark = bg not in (None, LIGHT[0])
    trio = Sl(s, 50, dark) + dress(_tor('72', 'go', 50, 'violet'), LIME, TOR, dark) + Ld(l, 50, dark)
    return ('<div style="flex:1;min-width:0;height:70px;background:%s;border:2px solid #14102B;border-radius:16px;display:flex;align-items:center;justify-content:space-evenly;position:relative">'
            '<b class="d" style="position:absolute;left:7px;top:2px;font-size:13px;color:%s">%d</b>%s</div>') % (bg or '#5B2EFF', INK if bg == LIGHT[0] else '#fff', i + 1, trio)
over = ''.join('<div style="display:flex;gap:8px;margin-bottom:8px">%s</div>' % ''.join(small(i + j, TRIOS[i + j]) for j in (0, 1)) for i in range(0, 10, 2))
body = sec('All ten', 'Small, to compare. Each is drawn large below', over)
for i, tr in enumerate(TRIOS):
    s, l, (_, ground) = tr
    body += sec('%d.%s' % (i + 1, ' The favourite' if i == BEST else ''), 'Sleep: %s%s. Load: %s%s. Card: %s' % (NAME[s], close(s), NAME[l], close(l), ground), card(tr) + '<div style="height:6px"></div>')
T.page('1-ten-trios', 'Ten trios over the colour wheel', 'A good day in the scores card of Today, at real size: Sleep 84, ATP 72, Load 12.6. Candy finish; each body runs from one hue to the next. '
       'On a dark card the outline is drawn light. Made-up numbers.', body)
assert not HARD, '\n'.join(sorted(HARD))
print('the number that is hardest to read: %.1f:1, on %s' % (min(READS)[0], NAME.get(min(READS)[1], 'Tor')))
