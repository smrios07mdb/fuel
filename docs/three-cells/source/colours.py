# Draws docs/three-cells/colours: eight moods of a blue Sleep and an aqua Load in the Candy finish, each in the scores card of Today,
# then the best one on four card backgrounds and on the watch's black, for Sergio to pick from (asked on Dec 29, 2026).
# A medium night is always orange, a bad night and Load over its aim always red, Tor lime. Only colour and finish change: the shapes,
# faces, nightcap, barbell and outline are those of barbell.py. Made-up numbers only.
# It needs barbell.py as settled in pull request 286 ("settle the three cells"), so run it once that is on main.
# The pictures were drawn from commit e1e91c6 of that pull request's branch.
# From the repo root: python3 -B docs/three-cells/source/colours.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/colours   (needs Playwright)
# It stops if a number is hard to read on its body, if two cells of one trio are alike, or if orange and red are alike,
# also to a colour-blind eye.
import colorsys, importlib.util, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_spec.loader.exec_module(B); sys.argv = _keep
S, T, G = B.S, B.T, B.G
INK, LIME = B.INK, B.LIME
TORCOL = {'go': LIME, 'ease': T.SUN, 'rest': T.CORAL}      # what Tor is drawn in, to find his body

# ---------- the eight trios: name, the mood, then Sleep's blue, Load's aqua, and the lime, orange and red tuned to them ----------
TRIOS = (
    ('Electric', 'Electric blue with bright turquoise', '#2458FF', '#00E5C8', '#C8FF2E', '#FF8A1F', '#FF3B52'),
    ('Ocean', 'Deep ocean with sea glass', '#0F3BB8', '#7CEBD3', '#C2F23A', '#FF9838', '#F5475A'),
    ('Ice', 'Ice with mint', '#8FD6FF', '#6FF5C2', '#D6FA52', '#FFA347', '#FF5F70'),
    ('Periwinkle', 'Periwinkle with lagoon', '#8C9BFF', '#00C6D6', '#C6F432', '#FF8A1F', '#FF4766'),
    ('Ink', 'Ink blue with neon cyan', '#1A2A94', '#1FE9FF', '#D4FF1F', '#FF7A0A', '#FF2E58'),
    ('Sky', 'Clear sky with aqua', '#4FA8FF', '#1FE3CC', '#C9F83A', '#FF8C24', '#FF4258'),
    ('Azure', 'Azure with spearmint', '#33ACFF', '#3FEFAE', '#D0FB3C', '#FF9330', '#FF4A5C'),
    ('Royal', 'Royal blue with pool', '#3348E8', '#35D6EE', '#CBF738', '#FF8418', '#FF3655'),
)
BEST = 5                            # the favourite, counted from 0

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
def hls(c, turn=0, light=0, sat=0):
    """The colour with its hue turned by degrees, and lighter or stronger by a part of 1."""
    h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    rgb = colorsys.hls_to_rgb((h + turn / 360) % 1, min(.97, max(.03, l + light)), min(1, max(0, s + sat)))
    return '#' + ''.join('%02X' % round(v * 255) for v in rgb)
def blend(a, b, t):
    """The colour t of the way from a to b: what a gradient shows there."""
    return '#' + ''.join('%02X' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
def hue(c): return colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))[0] * 360
for name, _, blue, aqua, lime, orange, red in TRIOS:
    print('%-11s blue from aqua %3.0f   aqua from lime %3.0f   orange from red %3.0f, colour blind %3.0f   blue from red, colour blind %3.0f'
          % (name, apart(blue, aqua), apart(aqua, lime), apart(orange, red), min(apart(orange, red, h) for h in BLIND), min(apart(blue, red, h) for h in BLIND)))
    assert apart(blue, aqua) >= 30 and apart(aqua, lime) >= 30, '%s: two of its cells are alike' % name
    assert apart(orange, red) >= 30 and min(apart(orange, red, h) for h in BLIND) >= 20, '%s: orange and red are alike' % name
    assert 195 <= hue(blue) <= 245 and 150 <= hue(aqua) <= 195, '%s: Sleep must be a blue and Load an aqua' % name

# ---------- the Candy finish ----------
# What made the first Candy dull, and what this one does: its foot went dark and toward grey, so the foot now turns to the next hue and
# gets stronger, not darker; its top was only a little lighter, so the top is now much lighter; and the gloss is brighter. The middle of the body is the pure colour. The number stands from 24 to 40 in the box of 56: on the middle, and up
# to half way to the foot.
def candy(c, d, k):
    turn = 10 if 200 <= hue(c) <= 250 else 16             # the foot turns to the next hue: an aqua toward blue, a blue a little toward violet, orange toward gold
    if 40 <= hue(c) <= 110: turn = 0                      # lime and yellow stay as they are
    a, z = hls(c, -turn * .8, .17, .1), hls(c, turn, -.06, .12)
    grad = '<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="22" y1="0" x2="34" y2="56"><stop offset="0" stop-color="%s"/><stop offset=".42" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (k, a, c, z)
    over = ('<ellipse cx="31" cy="60" rx="32" ry="12" fill="%s" opacity=".5"/><ellipse cx="21" cy="8.6" rx="13.5" ry="5.2" transform="rotate(-17 21 8.6)" fill="#fff" opacity=".62"/>'
            '<path d="%s" fill="none" stroke="#fff" stroke-width="2.4" opacity=".3"/>') % (hls(z, turn / 3, -.1, .1), d)
    return grad, (c, blend(c, z, .5)), over
_n = [0]
HARD, READS = set(), []             # the numbers that are hard to read, and the contrast of every number drawn
def dress(svg, find, c, pale=None):
    """Gives one drawn cell the Candy finish. find: the colour its body was drawn in. c: its colour. pale: the tint of the part of Load not filled yet."""
    _n[0] += 1; k = 'f%d' % _n[0]
    tor = re.search(r'<path d="([^"]+)" fill="%s"( [^>]*?)?/>' % find, svg)
    d = tor.group(1) if tor else re.search(r'<clipPath id="k\d+"><path d="([^"]+)"/>', svg).group(1)
    grad, under, over = candy(c, d, k)
    if tor:                         # Tor is one path: its fill, then its line
        line = '<path d="%s" fill="none"%s/>' % (d, tor.group(2)) if tor.group(2) and tor.group(2).strip() else ''
        svg = svg.replace(tor.group(0), '<defs>%s<clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)"><rect x="-10" y="-10" width="76" height="76" fill="url(#%s)"/>%s</g>%s' % (grad, k, d, k, k, over, line))
        svg = svg.replace(find, c)  # his fists
    else:
        m = re.search(r'(<g clip-path="url\(#k\d+\)">)(.*?)</g>', svg)
        first, second = re.findall(r'<rect [^>]*/>', m.group(2))
        first = re.sub(r'fill="[^"]+"', 'fill="%s"' % (pale or 'url(#%s)' % k), first); second = re.sub(r'fill="[^"]+"', 'fill="url(#%s)"' % k, second)
        svg = svg.replace(m.group(0), '<defs>%s</defs>%s%s%s%s</g>' % (grad, m.group(1), first, second, over)).replace(find, c)
    if pale: under = (pale,)
    ink = min(contrast(INK, u) for u in under); white = min(contrast('#FFFFFF', u) for u in under)
    READS.append((max(ink, white), c))
    if max(ink, white) < 4.5: HARD.add('the number is hard to read on %s: ink %.1f, white %.1f' % (c, ink, white))
    if white > ink:                 # a white number, face, barbell and aim lines. The outlines stay ink
        svg = re.sub(r'<[^>]+>', lambda t: t.group(0) if 'non-scaling-stroke' in t.group(0) else t.group(0).replace(INK, '#fff'), svg)
    return svg
MARK = ('#0000A1', '#0000A2', '#0000A3')                   # what barbell.py draws a good, a medium and a bad body in, to find it
def tint(c):
    """The pale part of Load under its aim. A deep colour is lit first, so that its tint is not grey."""
    l = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))[1]
    return S.mix(hls(c, 0, max(0, .58 - l), .1), .6)
def Sl(tr, v, px, g='violet'):
    B.SLEEPCOL = {'Charged': MARK[0], 'Steady': MARK[0], 'Low': MARK[1], 'Empty': MARK[2]}
    for x in MARK: S.PALE[x] = x
    find = B.SLEEPCOL[B.srng(v)]
    return dress(B.Sl(v, px, g), find, tr[(2, 5, 6)[MARK.index(find)]])
def Ld(tr, v, px, g='violet'):
    B.LOADCOL = {'under': MARK[0], 'inside': MARK[0], 'over': MARK[2], None: B.LILAC}
    for x in MARK: S.PALE[x] = '#0000A9'
    w = S.where(v, B.AIM)
    return dress(B.Ld(v, px, g), MARK[2] if w == 'over' else MARK[0], tr[6] if w == 'over' else tr[3], tint(tr[3]) if w == 'under' else None)
_tor = G.tor
def Tor(tr, n, band, *a, **k):
    """Round one's tor(n, band, px, ground, ...), dressed."""
    return dress(_tor(n, band, *a, **k), TORCOL[band], {'go': tr[4], 'ease': tr[5], 'rest': tr[6]}[band])
def atp(tr, v, px, g):
    return Tor(tr, str(v), S.BAND[S.rng(v)], px, g)
def card(tr, bg=None, text=None):
    """The scores card of Today as barbell.py builds it, with this trio in it. bg: another background for the card."""
    keep = G.sleep, G.loadp, G.tor
    G.sleep = lambda f, v, px, ground='violet', old=False: Sl(tr, v, px, ground)
    G.loadp = lambda f, v, px, ground='violet', aim=B.AIM, old=False: Ld(tr, v, px, ground)
    G.tor = lambda n, band, *a, **k: Tor(tr, n, band, *a, **k)
    try: out = today(tr)
    finally: G.sleep, G.loadp, G.tor = keep
    out = out.replace(LIME, tr[4])  # the button
    if bg: out = out.replace('class="cell"', 'class="cell" style="background:%s%s"' % (bg, ';color:' + text if text else ''), 1)
    return out
def today(tr):
    """barbell.py's today(), with the two bars in this trio's blue and aqua."""
    G.PINK, G.LIME = tr[2], tr[3]
    try: out = G.today(B.F)
    finally: G.PINK, G.LIME = B.PINK, LIME
    was, now = 'width:84%%;background:%s' % tr[2], 'width:%.0f%%;background:%s' % ((7 * 60 + 42) / 480 * 100, tr[2])
    assert was in out and '7:42 of 8:00' in out           # the bar is the hours slept of the hours needed, not the score
    return out.replace(was, now)

# ---------- the sheets ----------
sec = lambda t, s, x: '<h3>%s</h3><div class="s">%s</div>%s' % (t, s, x)
def box(x, g, h): return '<div style="flex:1;min-width:0;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:space-evenly">%s</div>' % (h, g, x)
def line(*x): return '<div style="display:flex;gap:8px;margin-bottom:8px">%s</div>' % ''.join(x)
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
T.page('1-eight-trios', 'Eight blues with eight aquas', 'A good day in the scores card of Today, at real size: Sleep 84, ATP 72, Load 12.6. All in the Candy finish, made brighter: '
       'the foot turns to the next hue and no longer goes dark, the top is much lighter, and the gloss is stronger. Made-up numbers.',
       ''.join(sec('%d. %s%s' % (i + 1, tr[0], ' &middot; the favourite' if i == BEST else ''), tr[1], card(tr) + '<div style="height:6px"></div>') for i, tr in enumerate(TRIOS)))
best = TRIOS[BEST]
DARK = 'The cells glow most here. The ink outline and Tor&rsquo;s arms are lost on it: a dark card would need a light line'
GROUNDS = (('Today&rsquo;s violet', None, None, 'As now. The blue is the cell nearest to the card'), ('A deep night blue', '#0E1640', None, DARK),
           ('A soft light card', '#F3EEFF', INK, 'The outline is strongest here, and the colours are calmer'), ('My own choice: ink, the dark of the outlines', '#14102B', None, DARK))
watch = lambda sv, r, ld: Sl(best, sv, 57, 'black') + atp(best, r, 57, 'black') + Ld(best, ld, 57, 'black')
T.page('2-best-trio-on-four-cards', 'Trio %d, %s, on four cards' % (BEST + 1, best[0]), 'The same trio on four card backgrounds, then on the watch&rsquo;s black with the medium and bad states. Made-up numbers.',
       ''.join(sec('%d. %s' % (i + 1, name), what, card(best, bg, text) + '<div style="height:6px"></div>') for i, (name, bg, text, what) in enumerate(GROUNDS))
       + sec('On the watch, Black', 'A good day. Then a medium night with Load over its aim, and a bad night with Load under it',
             line(box(watch(84, 72, 12.6), '#000', 84)) + line(box(watch(48, 38, 17.3), '#000', 84), box(watch(20, 12, 4.2), '#000', 84))))
assert not HARD, '\n'.join(sorted(HARD))
print('the number that is hardest to read: %.1f:1, on %s' % min(READS))
