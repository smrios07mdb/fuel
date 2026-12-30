# Draws docs/widget-cells: the medium iPhone widget with Sleep, Tor and Load as three cells, in two layouts, for Sergio to pick from.
# Layout A: the three in a row, each with its number inside. Layout B: Tor on the left, Sleep and Load as two rows on the right.
# Made-up numbers only.
# From the repo root: python3 -B docs/widget-cells/source/wide.py . OUT_FOLDER
# then: node docs/widget-cells/source/shot.cjs OUT_FOLDER docs/widget-cells   (needs Playwright)
# The cells, their colours, the three cards and the plain finish come from docs/three-cells/source/barbell.py. The widget takes
# the card chosen in Settings as its ground, on a light and on a dark Home Screen alike. Load is drawn in Grape, what a new install has.
import contextlib, importlib.util, io, math, os, re, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('barbell', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
with contextlib.redirect_stdout(io.StringIO()): _spec.loader.exec_module(B)
sys.argv = _keep
T, S, W, INK = B.T, B.S, B.W, B.INK
os.makedirs(OUT, exist_ok=True)

# ---------- the days. Every number is made up ----------
AIM = (11.5, 14.5)
DAYS = {'good': dict(sv=84, slept=(7, 42), r=72, band='go', ld=12.6, aim=AIM),        # a good day: Load inside its aim
        'morning': dict(sv=84, slept=(7, 42), r=72, band='go', ld=1.8, aim=AIM),      # a morning with little Load
        'hard': dict(sv=48, slept=(5, 6), r=41, band='ease', ld=17.3, aim=AIM),       # a hard day: a medium night, Load over its aim
        'none': dict(sv=None, slept=None, r=None, band=None, ld=None, aim=None),      # no data yet
        'widest': dict(sv=100, slept=(10, 48), r=100, band='go', ld=20.0, aim=(16.5, 19.5)),
        'rest': dict(sv=20, slept=(2, 10), r=12, band='rest', ld=2.4, aim=(0, 5.5)),  # a bad night, Tor on Rest, a low aim that starts at 0
        'noaim': dict(sv=70, slept=(6, 31), r=66, band='go', ld=6.3, aim=None),       # under 7 days of Load: no aim yet
        # With no ATP score of today the app has no aim (WidgetFace: the aim needs Tor's colour), and keeps Sleep's hours and Load.
        'noatp': dict(sv=100, slept=(10, 48), r=None, band=None, ld=20.0, aim=None),
        'noload': dict(sv=84, slept=(7, 42), r=72, band='go', ld=None, aim=AIM),     # Load alone missing: the aim stays
        'nosleep': dict(sv=None, slept=None, r=72, band='go', ld=12.6, aim=AIM),
        # An old score: only Tor keeps his number, dim. Yesterday's Sleep and Load would be read as today's, so they are missing.
        'old': dict(sv=None, slept=None, r=72, band='go', ld=None, aim=None, old=True)}
DAYNAME = {'good': 'A good day', 'morning': 'A morning with little Load', 'hard': 'A hard day', 'none': 'No data yet', 'widest': 'The widest numbers',
           'rest': 'A bad night, on Rest, with a low aim', 'noaim': 'No aim yet', 'old': 'An old score: only Tor keeps his number',
           'noatp': 'ATP alone missing, with the widest numbers', 'noload': 'Load alone missing: the aim stays', 'nosleep': 'Sleep alone missing'}

# ---------- the four Home Screens ----------
TINT = '#FFB23E'                    # the colour picked for a tinted Home Screen. Any colour can be picked there: this one is made up
WALL = {True: 'linear-gradient(160deg,#06060C,#1C1232)', False: 'linear-gradient(160deg,#DCE8F6,#F6E3EE)'}   # a dark and a light Home Screen
LOOKS = {k: dict(name=c['name'], bg=c['bg'], fg=c['text'], edge=c['edge'], line=c['line'], track=c['track'], mem=c['faint'], ground='light', wall=WALL[c['dark']], mark=INK, dark=c['dark'])
         for k, c in B.CARDS.items() if k in B.DRAWN}
for _k in LOOKS: LOOKS[_k].update(aimedge=B.aimedge(B.CARDS[_k]), fillend=B.fillend(B.CARDS[_k]))
LOOKS.update({
    'tinted': dict(name='Tinted', bg='rgba(30,30,34,.8)', fg='#fff', edge='rgba(255,255,255,.14)', line='rgba(255,255,255,.92)', track='transparent', mem=None,
                        ground='tint', wall='linear-gradient(160deg,#040405,#17120B)', mark='rgba(0,0,0,.55)', accent=TINT),
    'clear': dict(name='Clear', bg='rgba(255,255,255,.16)', fg='#fff', edge='rgba(255,255,255,.55)', line='rgba(255,255,255,.92)', track='transparent', mem=None,
                       ground='tint', wall='linear-gradient(135deg,#2459C9,#6D43CF 42%,#D85F86 78%,#EFA950)', mark='rgba(0,0,0,.55)', accent='#FFFFFF',
                       more='backdrop-filter:blur(14px) saturate(1.5);-webkit-backdrop-filter:blur(14px) saturate(1.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.5)')})
CARDS, START = B.DRAWN, B.START['card']
def rgba(c, a): return 'rgba(%d,%d,%d,%s)' % (*(int(c[i:i + 2], 16) for i in (1, 3, 5)), a)
def accent(s, col):
    """On a tinted Home Screen iOS draws what is marked as accent in the picked colour and the rest in white, and keeps how
    see-through each is. The bodies and the fills are the accent: the eyes, the numbers, the lines and the barbell stay white."""
    for a in ('.36', '.16', '.22'): s = s.replace('rgba(255,255,255,%s)' % a, rgba(col, a))
    return re.sub(r'fill="#fff" opacity="(0?\.36|0?\.22)"', lambda m: 'fill="%s" opacity="%s"' % (col, m.group(1)), s)

# ---------- the three cells of one day ----------
def cells(d, look, sp, tp):
    """Sleep and Load sp wide and Tor tp wide. It also gives how far Tor's arms reach on each side."""
    L = LOOKS[look]; old = d.get('old', False); bare = d['r'] is None or old
    # A missing cell on Night blue: the dim body with its dashed line, as on Black
    dark = L.get('dark', False); g = lambda missing: 'black' if dark and missing else L['ground']
    inside = bool(d['aim']) and d['ld'] is not None and d['aim'][0] <= d['ld'] <= d['aim'][1]
    with B.place(dark):
        s, l = B.Sl(d['sv'], sp, g(d['sv'] is None)), B.Ld(d['ld'], sp, g(d['ld'] is None), d['aim'])
        t = B.tor(None if d['r'] is None else str(d['r']), d['band'], tp, g(d['r'] is None), old=old, arms=inside and d['band'] == 'go')
    if look == 'tinted': s, t, l = (accent(x, L['accent']) for x in (s, t, l))
    return s, t, l, 0 if bare else B.reach(d['band'], tp)

# ---------- the bars ----------
def bar(L, w, inner):
    return '<div style="position:relative;box-sizing:border-box;width:%dpx;height:10px;border:2px solid %s;border-radius:5px;background:%s">%s</div>' % (w, L['line'], L['track'], inner)
def sleepbar(d, L, w):
    """The part of the 8:00 needed that was slept, in the colour of the Sleep cell."""
    col = L.get('accent') or B.ROWS[B.SLEEPCOL[B.srng(d['sv'])]]['bar']
    return bar(L, w, '<i style="position:absolute;left:0;top:0;bottom:0;width:%.0f%%;border-radius:3px 0 0 3px;background:%s;%s"></i>' % (min(1, (d['slept'][0] * 60 + d['slept'][1]) / 480) * 100, col, L.get('fillend', '')))
def loadbar(d, L, w):
    """The whole scale of 0 to 21, with today's aim in Load's colour and a mark with a white middle at the Load so far.
    With no Load yet there is no mark. On a white bar the aim has an ink line at its two ends."""
    lo, hi = d['aim']; col = rgba(L['accent'], '.7') if L.get('accent') else B.ROWS['load']['bar']
    return bar(L, w, '<i style="position:absolute;left:%.1f%%;width:%.1f%%;top:0;bottom:0;background:%s;%s"></i>' % (lo / .21, (hi - lo) / .21, col, L.get('aimedge', ''))
               + ('' if d['ld'] is None else '<i style="position:absolute;box-sizing:border-box;left:calc(%.1f%% - 4px);top:-6px;width:8px;height:18px;border-radius:4px;background:#fff;border:2px solid %s"></i>' % (min(d['ld'], 21) / .21, L['mark'])))
hours = lambda d: '%d:%02d' % d['slept']
aimwords = lambda d: 'aim %g&ndash;%g' % d['aim']

# ---------- the widget ----------
def at(x, y, inner, cls='k', more=''):
    return '<div class="%s" style="position:absolute;left:%.1fpx;top:%.1fpx;%s">%s</div>' % (cls, x, y, more, inner)
def mid(x, y, inner, more=''):
    """Text with its middle at x."""
    return '<div class="k" style="position:absolute;left:%.1fpx;top:%.1fpx;transform:translateX(-50%%);white-space:nowrap;%s">%s</div>' % (x, y, more, inner)
def box(w, h, inner): return '<div style="width:%.1fpx;height:%.1fpx;display:flex;align-items:center;justify-content:center">%s</div>' % (w, h, inner)
def shell(look, size, inner, what):
    w, h = size; L = LOOKS[look]; small = w < 338
    mem = '<div class="mem" style="border-color:%s%s"></div>' % (L['mem'], ';inset:5px;border-radius:21px 18px 22px 18px/18px 22px 18px 21px' if small else '') if L['mem'] else ''
    return ('<div class="wg wc" data-what="%s" style="width:%dpx;height:%dpx;border-radius:%dpx;background:%s;color:%s;border-color:%s;%s">%s<div style="position:absolute;left:-2px;top:-2px;width:%dpx;height:%dpx">%s</div></div>'
            % (what, w, h, 23 if small else 26, L['bg'], L['fg'], L['edge'], L.get('more', ''), mem, w, h, inner))   # the parts are placed from the widget's outer edge
NAME = 'font-weight:700;font-size:16px;line-height:19px'
WORDS = 'font-size:14px;line-height:17px;font-weight:500'
OPEN = 'font-weight:700;font-size:14px;line-height:17px'
def lay_a(day, look, size=(364, 170)):
    """A. Three in a row. Sleep, Tor and Load stand side by side, Tor the largest, each with its number inside. The names are on
    top. Under Sleep is its bar with the hours slept of the hours needed, and under Load its bar with today's aim."""
    d, L = DAYS[day], LOOKS[look]; w, h = size; bare = d['r'] is None or d.get('old', False)   # Tor has no score of today
    sp, tp = round(h * .50), round(h * .68); pad = 16 if w >= 338 else 12
    room = B.reach('go', tp)                                    # the widest pose: the cells keep their place whatever Tor's colour
    col = (w - 2 * pad - tp - 2 * room) / 2; assert col >= sp, 'Sleep and Load do not fit beside Tor'
    top = (h - (19 + 1 + sp + 5 + 10 + 2 + 17)) / 2; cy = top + 20; under = cy + sp + 5
    assert cy + sp / 2 + tp / 2 <= under + 12, 'Tor reaches the words'
    xs = pad + (col - sp) / 2; xl = w - xs - sp
    s, t, l, reach = cells(d, look, sp, tp)
    out = mid(xs + sp / 2, top, 'Sleep', NAME) + mid(xl + sp / 2, top, 'Load', NAME)
    out += at(xs, cy, s) + at(xl, cy, l) + at(w / 2 - tp / 2 - reach, cy + sp / 2 - tp / 2, box(tp + 2 * reach, tp, t))
    if bare: out += mid(w / 2, under + 12, 'Open mTOR', OPEN)
    if d['sv'] is not None: out += at(xs, under, sleepbar(d, L, sp)) + at(xs, under + 12, '<b>%s</b> of 8:00' % hours(d), 'k', WORDS + ';white-space:nowrap')
    if d['aim']: out += at(xl, under, loadbar(d, L, sp), 'k', 'height:10px') + at(xl + sp, under + 12, aimwords(d), 'k', WORDS + ';white-space:nowrap;transform:translateX(-100%)')
    return shell(look, size, out, 'A %s %s' % (day, look))
def lay_b(day, look, size=(364, 170)):
    """B. Tor and two rows. Tor fills the left, as large as the widget lets him. On the right Sleep and Load are two rows:
    the cell with its number, then its name, the hours slept in large type or the aim, and its bar."""
    d, L = DAYS[day], LOOKS[look]; w, h = size; bare = d['r'] is None or d.get('old', False)
    pad, vpad, gap = (16, 12, 8) if w >= 338 else (12, 10, 6)
    tp = round(h * .70); room = B.reach('go', tp); tx = pad + room
    rh = (h - 2 * vpad - gap) / 2; sp = math.floor(rh) - 2
    x0 = tx + tp + room + 8; xt = x0 + sp + 8; tw = w - pad - xt
    tnow = tp - 20 if bare else tp                              # with no score of today Tor is a little smaller, over "Open mTOR"
    s, t, l, reach = cells(d, look, sp, tnow)
    out = at(tx + (tp - tnow) / 2 - reach, (h - tnow) / 2 - (9 if bare else 0), box(tnow + 2 * reach, tnow, t))
    if bare: out += mid(tx + tp / 2, (h + tnow) / 2 - 5, 'Open mTOR', OPEN)
    big = 'font-size:%dpx;line-height:%dpx' % (round(h * .153), round(h * .153) + 2)
    unit = ' <span style="font:500 14px \'DM Sans\'">h</span>'
    dash = '<div class="d" style="%s">--</div>' % big
    rows = (('Sleep', s, dash if d['sv'] is None else '<div class="d" style="%s;white-space:nowrap">%s%s</div><div style="margin-top:3px">%s</div>' % (big, hours(d), unit, sleepbar(d, L, tw))),
            ('Load', l, '<div style="margin:6px 0 4px">%s</div><div style="%s;white-space:nowrap">%s</div>' % (loadbar(d, L, tw), WORDS, aimwords(d)) if d['aim'] else dash if d['ld'] is None else ''))
    for i, (name, cell, rest) in enumerate(rows):
        y = vpad + i * (rh + gap)
        out += at(x0, y + (rh - sp) / 2, cell)
        out += at(xt, y, '<div style="%s">%s</div>%s' % (NAME, name, rest), 'k', 'width:%.1fpx;height:%.1fpx;display:flex;flex-direction:column;justify-content:center' % (tw, rh))
    return shell(look, size, out, 'B %s %s' % (day, look))
def now(day):
    """Today's widget, as built since Dec 29, 2026, on the card a new install has."""
    d = DAYS[day]
    if d['r'] is not None: return B.medium(d['sv'], d['ld'], d['r'], d['band'], d['slept'], d['aim'])
    with B.place(B.card()['dark']): tor = B.tor(None, None, 112, 'black' if B.card()['dark'] else 'violet')
    return ('<div class="wg M" style="%s">%s%s<div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 128px minmax(0,1fr);gap:10px;align-items:center">%s'
            '<div style="display:flex;flex-direction:column;align-items:center">%s<div style="font-weight:700;font-size:16px;margin-top:2px">Open mTOR</div></div>%s</div></div>'
            % (B.ground(), B.insides(360, 166), B.MEM(), B.reading('Sleep', '--', '', ''), tor, B.reading('Load', '--', '', '', True)))
LAY = {'A': lay_a, 'B': lay_b}
TITLE = {'A': 'A. Three in a row', 'B': 'B. Tor and two rows'}

# ---------- the sheets ----------
CSS = T.CSS + '''
@font-face{font-family:'DM Sans';font-weight:500;src:url(file://%(f)s/dm-sans-latin-500.woff2)}
@font-face{font-family:'DM Sans';font-weight:700;src:url(file://%(f)s/dm-sans-latin-700.woff2)}
#b{padding:28px 28px 20px;background:#EEE7FB;font-family:'DM Sans',system-ui,sans-serif;color:#14102B;font-size:16px;line-height:1.35}
#b h2{font-family:'Bricolage Grotesque';font-weight:800;font-size:30px;line-height:1.1;margin:0 0 6px;letter-spacing:-.01em}
#b h3{font-family:'Bricolage Grotesque';font-weight:800;font-size:20px;margin:22px 0 2px}
#b p{margin:0 0 6px;max-width:75ch}
.rw{display:flex;gap:14px;align-items:flex-start;margin-top:10px}
.hs{padding:15px 14px;border-radius:22px;width:max-content}
.cap{font-size:14px;color:#4A4563;margin:4px 0 0 4px}
.wc{border-width:2px;border-style:solid}
.wc b{font-weight:700}
''' % dict(f=os.path.join(REPO, 'fonts'))
assert '.wg{' in CSS and '.mem' in CSS, 'the widget styles are missing'
def tile(look, widget, cap):
    return '<div><div class="hs" style="background:%s">%s</div><div class="cap">%s</div></div>' % (LOOKS[look]['wall'], widget, cap)
def rw(*x): return '<div class="rw">%s</div>' % ''.join(x)
def sheet(name, title, lead, body, width):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (CSS, width, title, lead, body))
FOUR = ('good', 'morning', 'hard', 'none')
SAYS = {'good': 'Sleep 84 after 7:42, ATP 72, Load 12.6 inside its aim of 11.5 to 14.5',
        'morning': 'The same night and ATP. Load 1.8, far under its aim: the cell is pale and has only begun to fill',
        'hard': 'Sleep 48 after 5:06, ATP 41 on Ease off, Load 17.3 over its aim',
        'none': 'Nothing of today yet'}

def beside():
    out = ''
    for day in FOUR:
        out += '<h3>%s</h3><p>%s</p>' % (DAYNAME[day], SAYS[day]) + rw(tile(START, now(day), 'Today&rsquo;s widget'), tile(START, lay_a(day, START), TITLE['A']), tile(START, lay_b(day, START), TITLE['B']))
    return out
sheet('0-today-and-the-two', 'Today&rsquo;s wide widget, and two with three cells',
      'Real size, 364 by 170, on Night blue, the card a new install has. Left: today&rsquo;s widget, where Sleep and Load are words and a bar. Then the two layouts Sergio picked from: he took A. Made-up numbers.', beside(), 1300)

def layout(k):
    out = ''
    for pair, head in ((CARDS, 'On the three cards'), (('tinted', 'clear'), 'Tinted and clear Home Screens')):
        out += '<h3>%s</h3>' % head
        if pair[0] != 'tinted': out += '<p>The widget takes the card chosen in Settings, on a light and on a dark Home Screen alike. Load is Grape here.</p>'
        if pair[0] == 'tinted': out += '<p>iOS draws the widget in one colour here, so there is no card and no orange or red. The faces, the fill, the plates and the bent bar say it. The tint is the one picked on the phone: amber is an example.</p>'
        for day in FOUR: out += rw(*(tile(look, LAY[k](day, look), '%s &middot; %s' % (DAYNAME[day], LOOKS[look]['name'])) for look in pair))
    return out
LEAD = {'A': 'Sleep, Tor and Load stand side by side, Tor the largest, each with its number inside. Names on top. Under Sleep: its bar and the hours slept. Under Load: its bar with today&rsquo;s aim, and the aim in numbers.',
        'B': 'Tor fills the left, as large as he fits. Sleep and Load are two rows on the right: the cell with its number, then the hours slept in large type, or Load&rsquo;s bar and its aim.'}
for _k, _n in (('A', '1-layout-a'), ('B', '2-layout-b')):
    sheet(_n, TITLE[_k], LEAD[_k] + ' Real size, 364 by 170. Made-up numbers.', layout(_k), 1262)

SMALL = (321, 148)
def smallest():
    out = ''; soft, sun = 'soft', 'sunshine'
    for k in 'AB':
        out += '<h3>%s</h3>' % TITLE[k]
        for a, b in (('good', 'widest'), ('morning', 'hard'), ('rest', 'noaim')):
            out += rw(*(tile(START, LAY[k](x, START, SMALL), DAYNAME[x]) for x in (a, b)))
        out += rw(*(tile(START, LAY[k](x, START, SMALL), DAYNAME[x]) for x in ('noatp', 'noload')))
        out += rw(*(tile(START, LAY[k](x, START, SMALL), DAYNAME[x]) for x in ('nosleep', 'old')))
        out += rw(tile(START, LAY[k]('none', START, SMALL), DAYNAME['none']), tile(soft, LAY[k]('noatp', soft, SMALL), 'ATP alone missing &middot; Soft light'))
        out += rw(tile(soft, LAY[k]('widest', soft, SMALL), 'The widest numbers &middot; Soft light'), tile(sun, LAY[k]('rest', sun, SMALL), 'On Rest &middot; Sunshine'))
        out += rw(tile(sun, LAY[k]('old', sun, SMALL), 'An old score &middot; Sunshine'), tile(soft, LAY[k]('none', soft, SMALL), 'No data yet &middot; Soft light'))
        out += rw(tile('tinted', LAY[k]('widest', 'tinted', SMALL), 'The widest numbers &middot; Tinted'), tile('clear', LAY[k]('rest', 'clear', SMALL), 'On Rest &middot; Clear'))
    return out
sheet('3-smallest-iphone', 'On the smallest iPhone, with the widest numbers',
      'Real size, 321 by 148, on Night blue, then on Soft light and Sunshine. Sleep 100 after 10:48, ATP 100 and Load 20.0 are the widest each can be. Then a bad night on Rest with an aim that starts at 0, no aim yet, each of the three alone missing, an old score and none. Made-up numbers.', smallest(), 766)

# ---------- the sizes, for docs/widget-cells.md ----------
for _w, _h in ((364, 170), (338, 158), SMALL):
    _sp, _tp = round(_h * .50), round(_h * .68); _bt = round(_h * .70); _bs = math.floor((_h - (24 if _w >= 338 else 20) - (8 if _w >= 338 else 6)) / 2) - 2
    print('%d by %d | A: Tor %d, Sleep and Load %d, numbers %.0f, %.0f and %.0f | B: Tor %d, Sleep and Load %d, numbers %.0f, %.0f and %.0f, hours %d'
          % (_w, _h, _tp, _sp, 22 * _sp / 56, 22 * _tp / 56, 19 * _sp / 56, _bt, _bs, 22 * _bs / 56, 22 * _bt / 56, 19 * _bs / 56, round(_h * .153)))
