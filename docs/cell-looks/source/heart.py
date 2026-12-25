# Draws pictures 6, 7 and 8 of docs/cell-looks: Load as a heart with its number inside. Made-up numbers only.
# From the repo root: python3 -B docs/cell-looks/source/heart.py . OUT_FOLDER
# then: node docs/tor-everywhere/source/shot.cjs OUT_FOLDER docs/cell-looks
# It reuses gen.py beside it (the Sleep bean, the tiles, the watch and the large widget) and what that loads (Tor, the pages).
import importlib.util, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
def load(name, path, *argv):
    keep = sys.argv; sys.argv = ['gen.py', *argv]
    spec = importlib.util.spec_from_file_location(name, os.path.join(REPO, 'docs', *path)); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); sys.argv = keep
    return m
C = load('cellgen', ('cell-looks', 'source', 'gen.py'), REPO, tempfile.mkdtemp())
T = C.T
INK, PINK, LIME, CORAL, DISP, DIM = T.INK, T.PINK, T.LIME, T.CORAL, T.DISP, C.DIM

# ---------- the heart, in a box of 56 ----------
AIM, TOP = (11.5, 14.5), 21.0       # the made-up aim of the pictures, and the end of the Load scale
HIGH, FOOT = 11.0, 53.0             # where a Load of 21 and a Load of 0 stand
TILT = 'rotate(8 28 28)'            # it turns the shapes. The fill and the aim stay level
BODY = 'M27 53C12 45 2.500 33 4.500 22C6 13.500 14 9.500 21 12.500C24 13.500 26 15 28 17.500C31 12.500 38 10.500 44 12.500C52 15.500 53.500 25.500 49.500 33.500C45.500 42.500 36 50 27 53Z'
VESSELS = ('M17.500 14.500L15.500 4.500Q15.200 2 17.700 1.700L22 1.200Q24.500 1 24.800 3.500L26 16Z',
           'M30 16.500L32.500 5Q33 2.600 35.400 3.100L39 3.900Q41.400 4.500 40.800 6.900L38.500 14.500Z')
CREASE = 'M36 14.500C40 15 44.500 18 45.500 23'
# lit: Load so far. un: the rest. over: Load past the aim. aim: its marks. ink: the crease. edge: the line round it, and round the marks.
GROUND = {
    'violet': dict(lit=PINK, un='#4520D6', over=CORAL, aim=LIME, ink=INK, edge=INK, num='#fff', out=INK),
    'light': dict(lit=PINK, un='#E4DAFF', over=CORAL, aim=LIME, ink=INK, edge=INK, num='#fff', out=INK),
    'black': dict(lit=PINK, un='#3B3170', over=CORAL, aim=LIME, ink='#000', edge=None, num='#fff', out=INK),
    'tint': dict(lit='rgba(255,255,255,.85)', un='rgba(255,255,255,.22)', over='#fff', aim='#fff', ink='rgba(0,0,0,.6)', edge=None, num='#fff', out='#000')}
OLD = C.OLD                         # an old score is as dim as the Sleep bean's, and has no aim marks
_n = [0]
def key():
    _n[0] += 1; return 'h%d' % _n[0]
def heart(v, ground='violet', aim=AIM, old=False):
    """v: Load, 0 to 21, or None for no score. aim: (from, to), or None."""
    p = dict(GROUND[ground], **(OLD[ground] if old else {})); aim = None if old or v is None else aim
    y = lambda x: FOOT - (FOOT - HIGH) * min(x, TOP) / TOP
    s = ''
    for d in (*VESSELS, BODY):
        k = key(); path = '<path d="%s" transform="%s"' % (d, TILT)
        s += '<defs><clipPath id="%s">%s/></clipPath></defs><g clip-path="url(#%s)"><rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % (k, path, k, p['un'])
        if v: s += '<rect x="-10" y="%.2f" width="76" height="80" fill="%s"/>' % (y(v), p['lit'])
        if v and aim and v > aim[1]:
            s += '<rect x="-10" y="%.2f" width="76" height="%.2f" fill="%s"/>' % (y(v), y(aim[1]) - y(v), p['over'])
            if ground == 'tint': s += '<rect x="-10" y="%.2f" width="76" height="1.600" fill="rgba(0,0,0,.55)"/>' % (y(aim[1]) - .8)   # in one colour a gap marks the top of the aim
        s += '</g>'
        if p['edge']: s += '%s fill="none" stroke="%s" stroke-width="1.500" stroke-linejoin="round"/>' % (path, p['edge'])
    s += '<path d="%s" transform="%s" fill="none" stroke="%s" stroke-width="1.300" stroke-linecap="round"/>' % (CREASE, TILT, p['ink'])
    if aim:                         # the stretch of the heart's wall beside today's aim
        k = key(); path = '<path d="%s" transform="%s" fill="none" stroke-linejoin="round"' % (BODY, TILT)
        s += '<defs><clipPath id="%s"><rect x="-10" y="%.2f" width="76" height="%.2f"/></clipPath></defs><g clip-path="url(#%s)">' % (k, y(aim[1]), y(aim[0]) - y(aim[1]), k)
        if p['edge']: s += '%s stroke="%s" stroke-width="5.600"/>' % (path, p['edge'])
        s += '%s stroke="%s" stroke-width="3"/></g>' % (path, p['aim'])
    t = '--' if v is None else '%.1f' % v
    return s + '<text x="27.500" y="36" text-anchor="middle" style="%s;font-size:%spx;letter-spacing:-.03em" fill="%s" stroke="%s" stroke-width="4.600" stroke-linejoin="round" paint-order="stroke">%s</text>' % (DISP, 18 if len(t) > 3 else 19, p['num'], p['out'], t)
hp = lambda v, px, ground='violet', aim=AIM, old=False: C.svg(px, heart(v, ground, aim, old))
C.loadp = lambda look, v, px, ground='violet', aim=AIM, old=False: hp(v, px, ground, aim, old)   # so gen.py's watch and large widget show the heart

# ---------- in place ----------
sec, frag, tiles, sleep = T.sec, T.frag, C.tiles, C.sleep
T.OUT = OUT; os.makedirs(OUT, exist_ok=True)
def card(ld, msg, sub, btn, aim=AIM, tor=None, word='Go', v=84):
    return frag(T.card(C.trio(v, tor or T.tor('72', 'go', 96), 'heart', ld, word, aim), msg, sub, btn))
def row3(g, px, ld=12.6):
    return '<div style="display:flex;gap:%dpx;align-items:center">%s%s%s</div>' % (px // 6, sleep(84, px, g), T.tor('72', 'go', px, 'tint' if g == 'tint' else 'flat' if g == 'black' else 'ink'), hp(ld, px, g))
circ = lambda x: '<div class="lw" style="width:76px;height:76px;border-radius:50%%;display:flex;align-items:center;justify-content:center">%s</div>' % x
lock = lambda v, aim=AIM: circ(hp(v, 60, 'tint', aim))
CLOCK = circ('<div style="text-align:center;line-height:1.05;font-weight:500"><div style="font-size:22px">3:00</div><div style="font-size:15px">PM</div></div>')
photo = lambda x: '<div style="background:linear-gradient(180deg,#5E8FC9 0%%,#4F7FA8 38%%,#3E8F86 70%%,#2F7F74 100%%);border:2px solid #14102B;border-radius:22px;padding:22px 0 26px;color:#fff;font-family:\'DM Sans\'"><div style="text-align:center;font-weight:700;font-size:17px;opacity:.9">Tue Jan 15</div><div class="d" style="text-align:center;font-size:76px;line-height:1;opacity:.75;margin-bottom:12px">9:41</div><div style="display:flex;justify-content:center;gap:26px">%s</div></div>' % x

# ---------- pages ----------
T.page('6-heart', 'Load is a heart', 'Pink rises from the foot as Load grows. The lime marks on the wall are today&rsquo;s aim, here 11.5 to 14.5. What is above the aim is red. Made-up numbers.',
       sec('Through a day', '', tiles([(hp(v, 68), 'violet', t) for v, t in ((4.2, 'Early'), (12.6, 'In your aim'), (15.4, 'Just over'), (20.9, 'Far over'))])
           + tiles([(hp(v, 68, aim=(0, 10.5)), 'violet', t) for v, t in ((2.4, 'Rest day, low'), (12.2, 'Rest day, over'), (None, 'No score'))]))
       + sec('In your aim', 'After training. Tor flexes', card(12.6, 'Push day is done.<br>Load is on aim.', 'You have 40 g of protein to go.', 'Open Foods', tor=T.tor('72', 'go', 96, arms=True)))
       + sec('Over your aim', '', card(17.3, 'Push day is done.<br>Load is over aim.', 'Food is done for today.', None))
       + sec('Over on a Rest day', 'Tor and the top of the heart are the same red', card(12.2, 'ATP is 30.<br>Rest today.', 'That is 33 below your usual.', None, aim=(0, 10.5), tor=T.tor('30', 'rest', 96), word='Rest', v=52)))
T.page('7-heart-small', 'The heart, small', 'On the watch, on the large widget and in one colour. In one colour the part over the aim is solid white.',
       sec('Watch size, 40 wide', 'In your aim, then over it', tiles([(row3(g, 40, v), g, t) for g, v, t in (('light', 12.6, 'Light'), ('light', 17.3, 'Light, over'))], 76)
           + tiles([(row3(g, 40, v), g, t) for g, v, t in (('black', 12.6, 'Black'), ('black', 17.3, 'Black, over'))], 76)
           + tiles([(row3('tint', 40, v), 'tint', t) for v, t in ((12.6, 'One colour'), (17.3, 'One colour, over'))], 76))
       + sec('An old score, and none', 'On the watch', tiles([(hp(v, 60, g, old=o), g, t) for g, v, o, t in (('light', 9.2, True, 'Old'), ('light', None, False, 'None'), ('black', 9.2, True, 'Old'), ('black', None, False, 'None'))]))
       + sec('Watch Body screen', 'In your aim, then over it', T.two(C.watch('heart', ld=12.6), C.watch('heart', ld=17.3)))
       + sec('Black look', '', T.two(C.watch('heart', False, ld=12.6), C.watch('heart', False, ld=17.3)))
       + sec('Large widget', 'In your aim', C.large('heart')))
T.page('8-heart-lock-screen', 'The heart on your Lock Screen', 'A circle beside Tor. The Lock Screen has one colour, so the heart is white: brighter up to your Load, with marks at your aim. Red cannot show here, so the part over your aim is solid white above a thin gap. Made-up numbers.',
       sec('Beside Tor', 'In your aim', photo(CLOCK + T.lock_circle('go') + lock(12.6)))
       + sec('Over your aim', '', photo(CLOCK + T.lock_circle('go') + lock(17.3)))
       + sec('Through a day', '', T.dark('<div style="display:flex;gap:10px">%s</div>' % ''.join(lock(v) for v in (4.2, 12.6, 17.3, None)))
             + '<div style="display:flex;gap:10px;font-size:14px;color:#4A4563;margin:4px 0 12px 16px">%s</div>' % ''.join('<span style="width:76px;text-align:center">%s</span>' % t for t in ('Early', 'In aim', 'Over', 'No score')))
       + sec('The longest number, and a Rest day', '20.9, then 2.4 with an aim of 0 to 10.5', T.dark('<div style="display:flex;gap:10px">%s%s</div>' % (lock(20.9), lock(2.4, (0, 10.5))))))
