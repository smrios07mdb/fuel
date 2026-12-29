# Draws docs/tor-everywhere: Tor, as the round watch face part draws it, in place of the ATP circle. Made-up numbers only.
# From the repo root: python3 docs/tor-everywhere/source/gen.py . OUT_FOLDER
# then: node docs/tor-everywhere/source/shot.cjs OUT_FOLDER docs/tor-everywhere
# It reuses the approved look from the repo: docs/today-health/source/gen.py and docs/widgets/source/gen.py.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
sys.path.insert(0, os.path.join(REPO, 'docs', 'today-health', 'source'))
_cwd = os.getcwd(); os.chdir(tempfile.mkdtemp()); os.makedirs('pictures', exist_ok=True)
sys.argv = sys.argv[:1]  # the two sources read argv[1] as a fonts folder; without it they use the repo's fonts
import gen as G
_spec = importlib.util.spec_from_file_location('wgen', os.path.join(REPO, 'docs', 'widgets', 'source', 'gen.py'))
W = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(W)
os.chdir(_cwd)
from gen import ring, icon, row, rb, top, val, INK, VIOLET, LIME, PINK, SUN, CORAL, AQUA, VT, PT, CH, BACK, GEAR

BAND = {'go': (LIME, 'Go'), 'ease': (SUN, 'Ease off'), 'rest': (CORAL, 'Rest')}
DISP = "font-family:'Bricolage Grotesque';font-weight:800"

# ---------- Tor, in a box of 56, as apple/Widget/TorPart.swift draws it ----------
def blob(r=26.2, seed=0.6):
    pts = []
    for i in range(72):
        t = 2 * math.pi * i / 72
        rr = r + 1.1 * math.sin(3 * t + seed) + 0.6 * math.sin(5 * t + 2 * seed)
        pts.append('%.2f %.2f' % (28 + rr * math.cos(t), 28 + rr * math.sin(t)))
    return 'M' + 'L'.join(pts) + 'Z'
BLOB = blob()

def tor(n, band, px, mode='ink', arms=False, line=2, dark=False, old=False):
    """n: the number as text, '' for none inside, None for no score. band: go, ease, rest.
    mode: ink (ink line round it, for paper and violet), flat (no line, on black), tint (one colour: white only).
    old: a score from before today. It keeps its number, dim, in a solid dim line, asleep."""
    none = n is None
    col = BAND[band][0] if band else PINK
    ns = 'vector-effect="non-scaling-stroke"'
    if mode == 'tint':
        body = '<path d="%s" fill="#fff" opacity="%s"/>' % (BLOB, .22 if none or old else .36); ink = '#fff'
    elif old:
        body = '<path d="%s" fill="#1B1638" stroke="#8C84B8" stroke-width="%s" %s/>' % (BLOB, line, ns); ink = '#8C84B8'
    elif none:
        fill, edge = ('#1B1638', '#8C84B8') if (mode == 'flat' or dark) else ('#fff', INK)
        body = '<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-dasharray="4 4" %s/>' % (BLOB, fill, edge, line, ns)
        ink = '#C3BCE0' if (mode == 'flat' or dark) else INK
    else:
        st = 'stroke="%s" stroke-width="%s" %s' % (INK, line, ns) if mode == 'ink' else ''
        body = '<path d="%s" fill="%s" %s/>' % (BLOB, col, st); ink = INK
    a = ''
    if arms and not none and not old:
        st = 'stroke="%s" stroke-width="%s" stroke-linecap="round" %s' % (INK if mode != 'tint' else '#fff', line, ns)
        a = ('<path d="M5.500 36c-8 0-11-8-7.500-15M50.500 36c8 0 11-8 7.500-15" fill="none" %s/>' % st
             + ''.join('<circle cx="%s" cy="19" r="4.200" fill="%s" %s/>' % (x, col if mode != 'tint' else 'none', st) for x in (-2.5, 58.5)))
    kind = 'shut' if none or old or band == 'rest' else 'happy' if arms else 'half' if band == 'ease' else 'open'
    y = 14.5; e = ''
    for x in (21.5, 34.5):
        if kind == 'open': e += '<circle cx="%s" cy="%s" r="2.500" fill="%s"/><circle cx="%s" cy="%s" r=".800" fill="#fff"/>' % (x, y, ink, x + .9, y - .9)
        elif kind == 'half': e += '<path d="M%s %sa2.600 2.600 0 0 0 5.200 0z" fill="%s"/>' % (x - 2.6, y, ink)
        elif kind == 'happy': e += '<path d="M%s %sq2.600 -3.400 5.200 0" fill="none" stroke="%s" stroke-width="1.600" stroke-linecap="round"/>' % (x - 2.6, y + 1, ink)
        else: e += '<path d="M%s %sq2.600 2.800 5.200 0" fill="none" stroke="%s" stroke-width="1.500" stroke-linecap="round"/>' % (x - 2.6, y - .4, ink)
    if none or old: e += '<text x="40.500" y="12.500" style="font-family:\'DM Mono\';font-weight:500;font-size:6px" fill="%s">z</text>' % ink
    if n == '':
        t = '<path d="M22.500 26q5.500 5.500 11 0" fill="none" stroke="%s" stroke-width="1.800" stroke-linecap="round"/>' % ink
    else:
        txt = '--' if none else n
        t = '<text x="28" y="40" text-anchor="middle" style="%s;font-size:%spx" fill="%s">%s</text>' % (DISP, 22 * (.8 if len(txt) > 2 else 1), ink, txt)
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 56 56" style="display:block;flex:none;overflow:visible">%s%s%s%s</svg>' % (px, px, a, body, e, t)

def toricon(sz=44, bg=VT):
    return '<span style="flex:none;width:%dpx;height:%dpx;border-radius:%dpx;border:2px solid #14102B;background:%s;display:inline-flex;align-items:center;justify-content:center">%s</span>' % (sz, sz, round(sz * .32), bg, tor('', 'go', round(sz * .68)))
def sticker(band, stack=False):
    t = BAND[band][1].upper(); two = stack and ' ' in t
    return '<span class="stk%s" style="background:%s">%s</span>' % (' two' if two else '', BAND[band][0], t.replace(' ', '<br>') if two else t)

# ---------- iPhone: Today ----------
def loadring(load, sz, ns, col='#fff', aim=(11.5, 14.5)):
    return ring(sz, load / 21, PINK, '%.1f' % load, ns, aim=(aim[0] / 2.1, aim[1] / 2.1), numcol=col)
def dials(r, band, load, arms=False, old=False, aim=(11.5, 14.5), under=None):
    one = lambda d, n, sub: '<div style="flex:1">%s<div class="n">%s</div><div>%s</div></div>' % (d, n, sub)
    mid = '<div style="height:108px;display:flex;align-items:center;justify-content:center">%s</div>' % tor(None if r is None else str(r), band, 96, arms=arms)
    return ('<div class="dials">' + one(ring(108, .84, PINK, '84', 28, '%'), 'Sleep', '7:42 h') + one(mid, 'ATP', under or BAND[band][1])
            + one(loadring(load, 108, 26), 'Load', 'aim %g&ndash;%g' % aim) + '</div>')
def olddials(load):
    one = lambda d, n, sub: '<div style="flex:1">%s<div class="n">%s</div><div>%s</div></div>' % (d, n, sub)
    return ('<div class="dials">' + one(ring(108, .84, PINK, '84', 28, '%'), 'Sleep', '7:42 h') + one(ring(108, .72, LIME, '72', 28, '%'), 'ATP', 'Go')
            + one(loadring(load, 108, 26), 'Load', 'aim 11.5&ndash;14.5') + '</div>')
def card(d, msg, sub, btn, mascot=''):
    b = '<div class="pill lime full" style="margin-top:16px">%s</div>' % btn if btn else ''
    m = '<div style="display:flex;align-items:center;gap:12px"><div style="flex:1"><div class="d msg">%s</div></div>%s</div>' % (msg, mascot)
    return '<div class="cell">%s<div style="margin-top:18px">%s<div style="margin-top:8px">%s</div>%s</div></div>' % (d, m, sub, b)
LINKS = '<div class="card">%s%s</div>' % (G.link(icon('week'), 'This week', 'Day by day'), G.link(toricon(), 'How ATP is worked out'))
TODAYTOP = top('Today', 'Tue, Jan 15', rb(BACK) + rb(GEAR, '2'))
TODAY = G.scr(TODAYTOP + card(dials(72, 'go', 4.2), 'ATP is 72.<br>Push day fits.', 'That is 9 above your usual.', 'Start workout') + G.myday('morning') + G.cells() + LINKS, 'Today')
NOW = card(olddials(4.2), 'ATP is 72.<br>Push day fits.', 'That is 9 above your usual.', 'Start workout', G.tor('awake', 60))
STATES = [
 ('After training', 'Tor flexes once Load is inside your aim', card(dials(72, 'go', 12.6, arms=True), 'Push day is done.<br>Load is on aim.', 'You have 40 g of protein to go.', 'Open Foods')),
 ('Ease off', 'Yellow, eyes half shut', card(dials(48, 'ease', 4.2, aim=(10.5, 12.5)), 'ATP is 48. Go easier on Push day.', 'That is 15 below your usual.', 'Start workout')),
 ('Rest', 'Coral, eyes shut', card(dials(30, 'rest', 2.4, aim=(0, 10.5)), 'ATP is 30.<br>Rest today.', 'That is 33 below your usual.', None)),
 ('No score yet', 'A dashed outline, asleep', card(dials(None, None, 4.2, under='Learning'), 'Learning your usual.', 'ATP needs 7 nights. 3 are in.', 'Start workout'))]

# ---------- iPhone: the other places ATP shows ----------
HERO = ('<div class="cell" style="display:flex;align-items:center;gap:18px;padding:24px 22px"><div style="padding:0 6px">%s</div><div><div style="margin-bottom:10px">%s</div><div style="font-size:18px;font-weight:500">9 above your usual of 63.</div></div></div>'
        % (tor('72', 'go', 124, line=2.5), sticker('go')))
ATPSCR = ('<div class="top"><div style="display:flex;align-items:center;gap:12px">' + rb(BACK) + '<div><div class="d" style="font-size:32px">ATP</div><div class="mu">Tue, Jan 15</div></div></div></div>' + HERO)
def weekchart():
    days = [('T', 58), ('F', 66), ('S', 44), ('S', 31), ('M', 64), ('T', 77), ('W', 72)]
    w, h = 322, 150; xs = [20 + i * (w - 40) / 6 for i in range(7)]
    ys = [h - 34 - (v - 25) / 60 * (h - 70) for _, v in days]
    s = '<polyline points="%s" fill="none" stroke="#14102B" stroke-width="2.500" stroke-linejoin="round"/>' % ' '.join('%.1f,%.1f' % p for p in zip(xs, ys))
    o = ''
    for (d, v), x, y in zip(days, xs, ys):
        b = 'rest' if v < 37 else 'ease' if v < 57 else 'go'
        o += '<div style="position:absolute;left:%.1fpx;top:%.1fpx">%s</div>' % (x - 13, y - 13, tor('', b, 26, line=1.8).replace('<path d="M22.500 26q5.500 5.500 11 0"', '<path d="M0 0"'))
        o += '<div class="d" style="position:absolute;left:%.1fpx;top:%.1fpx;width:40px;text-align:center;font-size:16px">%d</div>' % (x - 20, y - 36, v)
        o += '<div style="position:absolute;left:%.1fpx;top:%dpx;width:40px;text-align:center;font-size:14px;font-weight:%d">%s</div>' % (x - 20, h - 18, 700 if d == 'W' else 500, d)
    return '<div style="position:relative;width:%dpx;height:%dpx"><svg width="%d" height="%d" style="position:absolute;left:0;top:0">%s</svg>%s</div>' % (w, h, w, h, s, o)
WEEK = ('<div class="card p"><div class="d" style="font-size:22px;margin-bottom:8px">ATP dipped after two hard days and was back by Tuesday.</div>' + weekchart() + '</div>')
PROG = '<div class="card">%s%s%s</div>' % (
    G.trend('weight', 'Weight 182.5 lb', 'Down 2.1 lb', [185, 184.4, 184.1, 183.2, 183.3, 182.5], PINK),
    row(toricon(40), 'ATP 68', '3 above last month', G.spark([62, 66, 64, 70, 67, 68], LIME) + CH),
    G.trend('lift', 'Wobble press 45 lb', 'Up 10 lb', [35, 35, 40, 40, 45, 45], LIME))

# ---------- iPhone widgets ----------
WS = {'go': (72, 4.2, 11.5, 14.5, False), 'done': (72, 12.6, 11.5, 14.5, True), 'ease': (48, 4.2, 10.5, 12.5, False), 'rest': (31, 2.4, 0, 10.5, False)}
BK = {'go': 'go', 'done': 'go', 'ease': 'ease', 'rest': 'rest'}
def aim(s): return 'aim %g–%g' % WS[s][2:4]
def centre(s, size=112):
    r, load, lo, hi, arms = WS[s]
    return ('<div style="position:relative;width:%dpx;height:%dpx;margin:0 auto"><div class="nuc" style="inset:-9px -11px -7px -10px"></div>'
            '<div style="position:relative;display:flex;align-items:center;justify-content:center;height:100%%">%s</div>'
            '<div style="position:absolute;left:0;right:0;bottom:-15px;text-align:center">%s</div></div>') % (size, size, tor(str(r), BK[s], size - 6, arms=arms), sticker(BK[s]))
def medium(s, left, right):
    col = lambda x: '<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%%">%s</div>' % ''.join(x)
    return ('<div class="wg M">%s<div class="mem"></div><div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 112px minmax(0,1fr);gap:8px;align-items:center">%s<div style="margin-top:-14px">%s</div>%s</div></div>'
            % (W.organelles(364, 170), col(left), centre(s), col(right)))
def med_body(s='go'):
    return medium(s, [W.stat('sleep', 'Sleep', '7:42', 'h'), W.stat('hrv', 'HRV', '62', 'ms')],
                  [W.stat('load', 'Load', '%.1f' % WS[s][1], '', True, aim(s)), W.stat('burn', 'Burn', '2,710', 'kcal', True)])
def med_food(s='done'):
    return medium(s, [W.stat('sleep', 'Sleep', '7:42', 'h'), W.stat('load', 'Load', '%.1f' % WS[s][1], '', under=aim(s))],
                  [W.stat('cardio', 'Kcal', '960', 'left', True).replace('#FF9BDD', '#3DDBCB'), W.stat('eat', 'Protein', '40', 'g left', True)])
def small_atp(s='go'):
    r, load, lo, hi, arms = WS[s]
    return ('<div class="wg S">%s<div class="mem"></div>'
            '<div style="position:absolute;left:13px;top:13px;width:86px;height:86px"><div class="nuc" style="inset:-6px -7px -5px -6px"></div><div style="position:relative">%s</div></div>'
            '<div style="position:absolute;right:7px;top:34px;width:56px;display:flex;justify-content:center">%s</div>'
            '<div style="position:absolute;left:16px;right:8px;bottom:10px;line-height:16px;white-space:nowrap"><div class="d" style="font-size:22px;line-height:23px">ATP</div><div style="font-size:14px;font-weight:500">Load %.1f</div><div style="font-size:14px;font-weight:500">%s</div></div></div>'
            % (W.organelles(170, 170), tor(str(r), BK[s], 86, arms=False), sticker(BK[s], True), load, aim(s)))
def large(s='done'):
    r, load, lo, hi, arms = WS[s]
    one = lambda d, n, sub: '<div style="flex:1;text-align:center">%s<div style="font-weight:700;margin-top:2px">%s</div><div style="font-size:14px">%s</div></div>' % (d, n, sub)
    mid = '<div style="height:88px;display:flex;align-items:center;justify-content:center">%s</div>' % tor(str(r), BK[s], 76, arms=arms)
    rings = ('<div style="display:flex">' + one(ring(88, .84, PINK, '84', 24, '%'), 'Sleep', '7:42 h') + one(mid, 'ATP', BAND[BK[s]][1])
             + one(ring(88, load / 21, PINK, '%.1f' % load, 22, aim=(lo / 2.1, hi / 2.1)), 'Load', aim(s)) + '</div>')
    msg = {'go': 'Push day fits.', 'done': 'Load is on aim.', 'ease': 'Keep it light.', 'rest': 'Rest today.'}[s]
    topv = ('<div style="color:#fff;position:relative;background:#5B2EFF;border-bottom:2px solid #14102B;height:192px;padding:10px 14px 0">%s<div class="mem" style="inset:6px 6px 5px"></div>%s'
            '<div style="display:flex;align-items:center;gap:10px;margin-top:4px;position:relative"><div class="d" style="font-size:22px;flex:1;padding-left:6px">%s</div><div style="padding-right:8px">%s</div></div></div>'
            % (W.organelles(364, 192), rings, msg, sticker(BK[s])))
    cells = ''.join([W.hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME), W.hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME),
                     W.hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff'), W.hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff')])
    return '<div class="wg L pg" style="color:#14102B">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 9px 0">%s</div></div>' % (topv, cells)
def lock_rect(s='go'):
    r, load = WS[s][:2]
    return ('<div class="lw" style="width:172px;height:76px;padding:0 8px;display:flex;align-items:center;gap:9px;text-align:left"><div style="flex:none">%s</div>'
            '<div style="font-size:14px;font-weight:500;line-height:17px;white-space:nowrap"><div style="font-weight:700">ATP, %s</div><div>Load %.1f</div><div>%s</div></div></div>'
            % (tor(str(r), BK[s], 56, 'tint'), BAND[BK[s]][1], load, aim(s)))
def lock_circle(s='go'):
    return '<div class="lw" style="width:76px;height:76px;border-radius:50%%;display:flex;align-items:center;justify-content:center">%s</div>' % tor(str(WS[s][0]), BK[s], 66, 'tint')
def dark(x, row_=False): return '<div style="background:#14102B;border-radius:20px;padding:16px;display:flex;flex-direction:%s;gap:12px;color:#fff;font-family:\'DM Sans\';align-items:flex-start;flex-wrap:wrap">%s</div>' % ('row' if row_ else 'column', x)
def oldlock():
    return W.lock_circle(72)

# ---------- Watch ----------
def wdial(frac, col, n, light):
    C = 2 * math.pi * 22
    if light: s = '<circle cx="28" cy="28" r="22" fill="none" stroke="#14102B" stroke-width="10.600"/><circle cx="28" cy="28" r="22" fill="none" stroke="#E4DAFF" stroke-width="8"/>'; w, t = 8, INK
    else: s = '<circle cx="28" cy="28" r="22" fill="none" stroke="#221A47" stroke-width="10"/>'; w, t = 6, '#fff'
    s += '<circle cx="28" cy="28" r="22" fill="none" stroke="%s" stroke-width="%s" stroke-dasharray="%.1f %.1f" transform="rotate(-90 28 28)"/>' % (col, w, C * frac, C)
    s += '<text x="28" y="33.800" text-anchor="middle" style="%s;font-size:%spx" fill="%s">%s</text>' % (DISP, 17 * (.8 if len(n) > 2 else 1), t, n)
    return '<svg width="56" height="56" viewBox="0 0 56 56" style="display:block">%s</svg>' % s
OLDATP = '<div style="text-align:left;color:#14102B;line-height:1.2"><div style="font-size:14px;color:#4A4563">ATP</div><div><span class="d" style="font-size:22px">72</span><b style="font-size:14px">%</b></div></div>'
def wring(n, load, light, aim=None):
    """Sleep or Load in a box of 60. The room outside the ring is for the aim, on 0 to 21."""
    c = lambda rr, col, w, a=0, b=1, cap='': '<circle cx="30" cy="30" r="%s" fill="none" stroke="%s" stroke-width="%s" stroke-dasharray="%.2f %.2f" stroke-dashoffset="%.2f" transform="rotate(-90 30 30)"%s/>' % (rr, col, w, 2 * math.pi * rr * (b - a), 2 * math.pi * rr, -2 * math.pi * rr * a, cap)
    s = c(21.5, INK if light else '#4B4180', 9.5) + c(21.5, '#E4DAFF' if light else '#221A47', 6.5) + c(21.5, PINK, 6.5, 0, load)
    if aim:
        cap = ' stroke-linecap="round"'
        s += c(28.5, INK, 5, aim[0] / 21, aim[1] / 21, cap) + c(28.5, LIME, 2.5, aim[0] / 21, aim[1] / 21, cap)
    s += '<text x="30" y="35.500" text-anchor="middle" style="%s;font-size:%spx" fill="%s">%s</text>' % (DISP, 14.5 if len(n) > 3 else 16, INK if light else '#fff', n)
    return '<svg width="60" height="60" viewBox="0 0 60 60" style="display:block;overflow:visible">%s</svg>' % s
def wframe(inner, light):
    dots = ''.join('<i style="width:5px;height:5px;border-radius:50%%;background:%s"></i>' % ((INK if light else '#fff') if i == 0 else ('#D3C8F0' if light else '#4B4180')) for i in range(5))
    return ('<div class="wt" style="position:relative;background:%s;color:%s"><div style="display:flex;justify-content:space-between;padding:0 8px;font-size:14px;font-weight:700"><span>Body</span><span style="font-family:\'DM Mono\';font-weight:500;font-size:11px">9:41</span></div>%s<div style="position:absolute;left:0;right:0;bottom:0;height:20px;background:%s"></div><div style="position:absolute;left:0;right:0;bottom:7px;display:flex;gap:5px;justify-content:center">%s</div></div>'
            % ('#FBF7FF' if light else '#000', INK if light else '#fff', inner, '#FBF7FF' if light else '#000', dots))
def wrest(band, load, aimtxt, line, light):
    col, word = BAND[band]; mu = '#4A4563' if light else '#C3BCE0'
    tile = lambda n, v: '<div style="flex:1;background:%s;border:%s;border-radius:12px;padding:5px 9px;font-size:14px;line-height:1.2"><b style="color:%s">%s</b><div class="d" style="font-size:17px">%s</div></div>' % ('#fff' if light else '#221A47', '2px solid #14102B' if light else '1px solid #4B4180', mu, n, v)
    return ('<div style="font-size:16px;line-height:1.2;margin-top:7px"><b>Load %.1f.</b> %s</div>' % (load, aimtxt)
            + '<div style="background:%s;color:#14102B;border-radius:14px;%spadding:6px 11px;margin-top:7px;line-height:1.25"><div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;column-gap:6px;white-space:nowrap"><span class="d" style="font-size:17px">%s</span><b style="font-size:14px;color:#2B2547">7-day HRV up</b></div>%s</div>'
              % (col, 'border:2px solid #14102B;' if light else '', word, '<b style="font-size:14px">%s</b>' % line if line else '')
            + '<div style="display:flex;gap:6px;margin-top:7px">%s%s</div>' % (tile('HRV', 62), tile('Rest HR', 51)))
def wbody(band, morning, now, load, aim, aimtxt, light=True):
    """Tor has the live number and its band; so has the block. The morning number is the line in the block."""
    mu = '#4A4563' if light else '#C3BCE0'
    mid = '<div style="height:60px;display:flex;align-items:center">%s</div>' % tor(str(now), band, 59, 'ink' if light else 'flat', line=1.8)
    d = ''.join('<div style="width:61px;display:flex;flex-direction:column;align-items:center">%s<div style="font-size:14px;line-height:1.2;color:%s;margin-top:2px">%s</div></div>' % (x, mu, n) for x, n in
                ((wring('84', .84, light), 'Sleep'), (mid, 'ATP'), (wring('%.1f' % load, load / 21, light, aim), 'Load')))
    return wframe('<div style="display:flex;justify-content:space-between;margin-top:7px">%s</div>' % d + wrest(band, load, aimtxt, 'This morning %d' % morning, light), light)
def wbody_now(morning, now, load, aim, aimtxt):
    """As built on main on Dec 25, 2026: docs/today-health/built/watch.png."""
    big = wring('%.1f' % load, load / 21, True, aim).replace('width="60" height="60"', 'width="112" height="112"')
    two = '<div style="line-height:1.2"><div style="font-size:14px;color:#4A4563">Sleep</div><div><span class="d" style="font-size:22px">84</span><b style="font-size:14px">%</b></div></div>' + OLDATP
    return wframe('<div style="display:flex;gap:8px;align-items:center;margin-top:6px">%s<div style="display:flex;flex-direction:column;gap:6px">%s</div></div>' % (big, two) + wrest('go', load, aimtxt, 'This morning %d, now %d' % (morning, now), True), True)
def wz(x, z=1.7): return '<div class="wzz" style="zoom:%s">%s</div>' % (z, x)
def rect(band, now, aimtxt, load, light=False, old=False, w=184):
    col, word = BAND[band]
    lead = wdial(now / 100, col, str(now), light).replace('width="56" height="56"', 'width="44" height="44" style="flex:none"') if old else tor(str(now), band, 44, 'ink' if light else 'flat', line=1.5)
    return ('<div style="width:%dpx;height:66px;border-radius:14px;background:%s;color:%s;display:flex;align-items:center;gap:8px;padding:0 8px;font-family:\'DM Sans\';line-height:1.25">%s<div style="white-space:nowrap"><div class="d" style="font-size:15px;color:%s">%s</div><div style="font-size:10px;font-weight:500">%s</div><div class="wm" style="font-size:8px;color:%s">SLEEP 84 &middot; LOAD %s</div></div></div>'
            % (w, '#fff' if light else '#100C24', INK if light else '#fff', lead, INK if light else col, word, aimtxt, '#4A4563' if light else '#C3BCE0', load))
def face(old=False):
    rounds = ''.join('<div style="width:54px;height:54px;display:flex;align-items:center;justify-content:center">%s</div>' % x for x in (
        tor('58', 'go', 54, 'flat'), wdial(11.3 / 21, PINK, '11.3', False).replace('width="56" height="56"', 'width="52" height="52"'),
        wdial(.6, AQUA, '960', False).replace('width="56" height="56"', 'width="52" height="52"').replace('#221A47', '#2A2A2E')))
    return ('<div style="width:205px;height:251px;border-radius:50px;background:#000;color:#fff;position:relative;font-family:\'DM Sans\';overflow:hidden">'
            '<div class="wm" style="position:absolute;left:16px;top:17px;font-size:10px">ATP 58 &middot; LOAD 11.3</div>'
            '<div class="d" style="position:absolute;right:14px;top:32px;font-size:50px">9:41</div>'
            '<div style="position:absolute;left:12px;top:98px">%s</div>'
            '<div style="position:absolute;left:14px;right:14px;top:178px;display:flex;justify-content:space-between">%s</div></div>'
            % (rect('go', 58, 'Aim for Load 11.5 to 14.5', '11.3', old=old, w=181), rounds))

# ---------- the idea: now and with Tor, at each size ----------
def pair(name, note, a, b, bg='#5B2EFF'):
    box = lambda x, t: '<div style="flex:1;text-align:center"><div style="background:%s;border:2px solid #14102B;border-radius:18px;height:132px;display:flex;align-items:center;justify-content:center;color:#fff">%s</div><div style="font-size:14px;font-weight:700;margin-top:4px">%s</div></div>' % (bg, x, t)
    return '<div style="margin-bottom:22px"><div style="font-weight:700;font-size:18px">%s</div><div class="mu" style="margin-bottom:8px">%s</div><div style="display:flex;gap:12px">%s%s</div></div>' % (name, note, box(a, 'Now'), box(b, 'With Tor'))
zm = lambda x: '<div style="zoom:1.7">%s</div>' % x
olddot = lambda c: '<div style="text-align:center;color:#14102B"><div class="d" style="font-size:16px;margin-bottom:3px">72</div><i style="display:inline-block;width:18px;height:18px;border-radius:50%%;background:%s;border:2.500px solid #14102B"></i></div>' % c
newdot = '<div style="text-align:center;color:#14102B"><div class="d" style="font-size:16px;margin-bottom:1px">72</div><div style="display:inline-block">%s</div></div>' % tor('', 'go', 26, line=1.8).replace('<path d="M22.500 26q5.500 5.500 11 0"', '<path d="M0 0"')
IDEA = (pair('Today on the iPhone', 'The number is larger than it was inside the ring.', ring(108, .72, LIME, '72', 28, '%'), tor('72', 'go', 96))
        + pair('Widgets', 'Tor used to peek over the circle. Now Tor is the score.', '<div style="position:relative;width:100px;height:100px"><div style="position:absolute;left:-12px;top:-12px;transform:rotate(-14deg);z-index:1">%s</div>%s</div>' % (G.tor('awake', 40), ring(100, .72, LIME, '72', 30, '%', sw=11)), tor('72', 'go', 100))
        + pair('Watch, Body screen', 'The number moves through the day, as on the watch face.', zm(OLDATP), zm(tor('58', 'go', 58, line=1.6)), '#FBF7FF')
        + pair('Lock screen, one colour', 'No band colour here, so the eyes show Go, Ease off or Rest.', oldlock(), lock_circle('go'), '#14102B')
        + pair('Week chart, the smallest', 'Under about 30 px the number sits above Tor, as it does above the dot now.', olddot(LIME), newdot, '#fff'))
LOST = ('<div class="card p" style="box-shadow:none"><div class="d" style="font-size:20px;margin-bottom:6px">What the circle showed that Tor does not</div>'
        '<div>How full the ring is, and the %% sign. The score still reads three ways: the number, the colour and the eyes.</div>'
        '<div style="display:flex;justify-content:space-around;margin-top:14px;text-align:center">%s</div></div>'
        % ''.join('<div>%s<div style="font-weight:700;margin-top:6px">%s</div><div class="mu" style="font-size:14px">%s</div></div>' % (tor(n, b, 72), BAND[b][1], s) for n, b, s in (('72', 'go', '57 and up'), ('48', 'ease', '37 to 56'), ('30', 'rest', 'under 37'))))

# ---------- pages, each 430 wide so an iPhone shows them at about true size ----------
CSS = W.CSS + '''
@font-face{font-family:'DM Mono';font-weight:500;src:url(%sdm-mono-latin-500.woff2)}
body{background:#EDE6FA}
#b{width:430px;padding:22px 20px 30px;font-family:'DM Sans';color:#14102B;font-size:16px;line-height:1.35}
#b>h2{font-family:'Bricolage Grotesque';font-weight:800;font-size:30px;letter-spacing:-.02em;line-height:1.05;margin:0 0 6px}
#b>p{margin:0 0 18px;color:#4A4563}
h3{font-size:18px;margin:22px 0 2px}h3+.s{color:#4A4563;margin:0 0 10px}
.ph{border:2px solid #14102B;border-radius:28px;overflow:hidden;width:390px}
.frag{font-family:'DM Sans';font-size:16px;line-height:1.35;display:flex;flex-direction:column;gap:14px}
.wm{font-family:'DM Mono';font-weight:500;font-size:10px;letter-spacing:.04em;white-space:nowrap;line-height:1.2}
.wt{width:211px;height:257px;padding:14px 13px 9px;display:flex;flex-direction:column;font-family:'DM Sans';font-size:12px;border-radius:44px;overflow:hidden}
.wzz{border:5px solid #2a2a2e;border-radius:49px;width:max-content}
.S .stk{font-size:14px;padding:0 6px}
''' % G.F
def sec(t, s, x): return '<h3>%s</h3><div class="s">%s</div>%s' % (t, s, x)
def page(name, title, lead, body):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b"><h2>%s</h2><p>%s</p>%s</div></body>' % (CSS, title, lead, body))
frag = lambda x: '<div class="frag">%s</div>' % x
os.makedirs(OUT, exist_ok=True)
page('1-the-idea', 'Tor in place of the ATP circle', 'Made-up numbers. Tor is drawn as on your watch face: the band colour, the eyes, the number inside.', IDEA + LOST)
page('2-iphone-today', 'iPhone: Today', 'Tor sits between Sleep and Load. The small Tor beside the message goes, so Tor is on the screen once.',
     sec('Now', 'The cell as it is today', frag(NOW)) + sec('With Tor', 'The whole screen, in the morning', '<div class="ph">%s</div>' % TODAY))
page('3-iphone-states', 'iPhone: how Tor changes', 'The same face rules as the watch.', ''.join(sec(t, s, frag(x)) for t, s, x in STATES))
page('4-iphone-more', 'iPhone: the other places', 'Every other spot that draws ATP.',
     sec('ATP, opened', 'The top of &ldquo;How ATP is worked out&rdquo;', frag(ATPSCR)) + sec('This week', 'Each day is a small Tor in its band colour', frag(WEEK))
     + sec('Progress and the link on Today', 'Tor is the ATP icon', frag(PROG + LINKS)))
page('5-widgets', 'iPhone widgets', 'Real size on your iPhone when this picture fills the width.',
     sec('A. Body', 'Tor in the middle, on the nucleus', med_body('go')) + sec('B. Body and food', 'After training, Tor flexes', med_food('done'))
     + sec('Small: ATP, and food left', 'Food left does not change', '<div style="display:flex;gap:24px">%s%s</div>' % (small_atp('go'), W.small_food()))
     + sec('Large', 'Tor between the Sleep and Load circles', large('done'))
     + sec('Lock screen', 'One colour. The box loses a line, since the number is in Tor', dark('<div style="font-weight:700">ATP 72, Go &middot; Load 4.2</div><div style="display:flex;gap:14px">%s%s</div>' % (lock_rect('go'), lock_circle('go')))))
page('6-widget-states', 'Widgets: Ease off and Rest', 'Tor, the sticker and the colour change together.',
     sec('Ease off', '', med_body('ease')) + sec('Rest', '', med_body('rest'))
     + sec('Small', '', '<div style="display:flex;gap:24px">%s%s</div>' % (small_atp('ease'), small_atp('rest')))
     + sec('Lock screen', 'The eyes carry the band', dark('<div style="display:flex;gap:14px">%s%s</div><div style="display:flex;gap:14px">%s%s</div>' % (lock_rect('ease'), lock_circle('ease'), lock_rect('rest'), lock_circle('rest')))))
# ---------- iPhone widgets on the smallest iPhone that runs iOS 18 ----------
# Tor's width in each, as drawn then. The medium and small widgets are larger now (docs/widgets.md).
SMALLEST = {'lock': 46, 'small': 68, 'medium': 90}
def small_lock(s, old=False):
    r, load = WS[s][:2]
    words = ['Open mTOR'] if old else ['ATP, %s' % BAND[BK[s]][1], 'Load %.1f' % load, aim(s)]
    return ('<div class="lw" style="width:153px;height:68px;padding:0 6px;display:flex;align-items:center;gap:5px;text-align:left"><div style="flex:none">%s</div>'
            '<div style="font-size:14px;font-weight:500;line-height:16px;white-space:nowrap"><div style="font-weight:700">%s</div>%s</div></div>'
            % (tor(str(r), BK[s], SMALLEST['lock'], 'tint', old=old), words[0], ''.join('<div>%s</div>' % w for w in words[1:])))
def small_small(s, old=False):
    r, load = WS[s][:2]; px = SMALLEST['small']
    title, lines = ('Open mTOR', ['Old score']) if old else ('ATP', ['Load %.1f' % load, aim(s)])
    return ('<div class="wg S c">%s<div class="mem"></div>'
            '<div style="position:absolute;left:12px;top:10px;width:%dpx;height:%dpx"><div class="nuc" style="inset:-3px -5px -2px -4px"></div><div style="position:relative">%s</div></div>'
            '<div style="position:absolute;right:7px;top:28px;width:56px;display:flex;justify-content:center">%s</div>'
            '<div style="position:absolute;left:14px;right:8px;bottom:10px;line-height:16px;white-space:nowrap"><div class="d" style="font-size:22px;line-height:23px">%s</div>%s</div></div>'
            % (W.organelles(148, 148), px, px, tor(str(r), BK[s], px, old=old), '' if old else sticker(BK[s], True),
               title, ''.join('<div style="font-size:14px;font-weight:500">%s</div>' % x for x in lines)))
def small_medium(s, old=False):
    r, load, lo, hi, arms = WS[s]; px = SMALLEST['medium']
    foot = '<div style="font-size:14px;font-weight:700">Open mTOR</div>' if old else sticker(BK[s])
    mid = ('<div style="position:relative;width:100px;height:100px"><div class="nuc" style="inset:-4px -5px -2px -4px"></div>'
           '<div style="position:relative;display:flex;align-items:center;justify-content:center;height:100%%">%s</div>'
           '<div style="position:absolute;left:0;right:0;bottom:-13px;text-align:center;white-space:nowrap">%s</div></div>') % (tor(str(r), BK[s], px, arms=arms, old=old), foot)
    stat = lambda k, n, v, u, right=False, under='': W.stat(k, n, v, u, right, under, 28)
    col = lambda x: '<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%%">%s</div>' % ''.join(x)
    none = lambda v: '--' if old else v
    left = [stat('sleep', 'Sleep', none('7:42'), '' if old else 'h'), stat('hrv', 'HRV', none('62'), '' if old else 'ms')]
    right = [stat('load', 'Load', none('%.1f' % load), '', True, '' if old else aim(s)), stat('burn', 'Burn', none('2,710'), '' if old else 'kcal', True)]
    return ('<div class="wg M c">%s<div class="mem"></div><div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) 100px minmax(0,1fr);gap:6px;align-items:center">%s<div style="margin-top:-8px">%s</div>%s</div></div>'
            % (W.organelles(321, 148), col(left), mid, col(right)))
row_ = lambda *x: '<div style="display:flex;gap:14px">%s</div>' % ''.join(x)
page('9-widgets-smallest', 'Widgets: the smallest iPhone', 'Made-up numbers. Real size: lock box 153 by 68, small 148 by 148, medium 321 by 148.',
     sec('Lock box', 'Ease off, Go, then an old score', dark(row_(small_lock('ease'), small_lock('go')) + small_lock('go', old=True)))
     + sec('Small', 'Ease off, then an old score', '<div style="display:flex;gap:24px">%s%s</div>' % (small_small('ease'), small_small('go', old=True)))
     + sec('Medium', 'Ease off', small_medium('ease')) + sec('Medium, after training', 'Tor flexes', small_medium('done'))
     + sec('Medium, an old score', 'The number stays, dim. No sticker', small_medium('go', old=True)))
two = lambda a, b: '<div style="display:flex;gap:10px">%s%s</div>' % (wz(a, .86), wz(b, .86))
AIM = (11.5, 14.5)
page('7-watch', 'Watch', 'Light look first, as you use it. Food, Weight, Train and Settings show no ATP, so they stay as they are.',
     sec('Body, now', 'As built: a large Load circle, and ATP as text', wz(wbody_now(72, 58, 11.3, AIM, 'Aim 11.5 to 14.5.')))
     + sec('Body, with Tor', 'Tor shows ATP as it is now, 58, as on the watch face. This morning&rsquo;s 72 is in the block', wz(wbody('go', 72, 58, 11.3, AIM, 'Aim 11.5 to 14.5.')))
     + sec('Later in the day', 'ATP has fallen to 48, so Tor and the block are Ease off. The Load aim is still the morning&rsquo;s', wz(wbody('ease', 72, 48, 14.1, AIM, 'Morning aim 11.5 to 14.5.')))
     + sec('Ease off and Rest all day', '', two(wbody('ease', 48, 43, 6.0, (9, 11.5), 'Aim 9 to 11.5.'), wbody('rest', 31, 27, 5.0, (0, 6), 'Aim under 6.')))
     + sec('Black look', '', two(wbody('go', 72, 58, 11.3, AIM, 'Aim 11.5 to 14.5.', light=False), wbody('rest', 31, 27, 5.0, (0, 6), 'Aim under 6.', light=False))))
page('8-watch-face', 'Watch face', 'The round part is Tor already. The rectangle, which is also the Smart Stack card, is the one that still draws a circle.',
     sec('Rectangle, now and with Tor', '', '<div style="display:flex;flex-direction:column;gap:10px;zoom:2">%s%s</div>' % (rect('go', 58, 'Aim for Load 11.5 to 14.5', '11.3', old=True), rect('go', 58, 'Aim for Load 11.5 to 14.5', '11.3')))
     + sec('Ease off and Rest', '', '<div style="display:flex;flex-direction:column;gap:10px;zoom:2">%s%s</div>' % (rect('ease', 52, 'Morning aim 11.5 to 14.5', '14.1'), rect('rest', 27, 'Aim for Load under 6', '5.0')))
     + sec('On a light Smart Stack card', '', '<div style="zoom:2;border:1px solid #14102B;border-radius:15px;width:max-content">%s</div>' % rect('go', 58, 'Aim for Load 11.5 to 14.5', '11.3', light=True))
     + sec('On a face', 'Rectangle and round part together', '<div style="zoom:1.8;border:5px solid #2a2a2e;border-radius:55px;width:max-content">%s</div>' % face()))
