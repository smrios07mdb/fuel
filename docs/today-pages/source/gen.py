# Draws docs/today-pages: the page behind each card on Today. Design only, made-up numbers only.
# From the repo root: python3 -B docs/today-pages/source/gen.py . OUT_FOLDER
# then: node docs/today-pages/source/shot.cjs OUT_FOLDER docs/today-pages
# It reuses the approved drawings: Tor (docs/tor-everywhere/source/gen.py), the Sleep bean (docs/cell-looks/source/gen.py),
# the Load heart (docs/cell-looks/source/heart.py) and the icons (docs/today-health/source/base.py).
# The made-up day: Tue, Jan 15, 2:10 PM. A walk at 7:30 AM, Push day done at 1:10 PM, an easy day yesterday.
import importlib.util, json, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
def load(name, path, *argv):
    keep = sys.argv; sys.argv = ['gen.py', *argv]
    spec = importlib.util.spec_from_file_location(name, os.path.join(REPO, 'docs', *path)); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); sys.argv = keep
    return m
H = load('heartgen', ('cell-looks', 'source', 'heart.py'), REPO, tempfile.mkdtemp())
C, T = H.C, H.T
G = T.G
INK, LIME, PINK, SUN, CORAL, VIOLET, AQUA, VT = T.INK, T.LIME, T.PINK, T.SUN, T.CORAL, T.VIOLET, T.AQUA, T.VT
F = 'file://' + os.path.join(REPO, 'fonts') + '/'
AIM = (11.5, 14.5)
DAYS = ['W 9', 'T 10', 'F 11', 'S 12', 'S 13', 'M 14', 'T 15']
# Load's own rule (scores.json): points of effort, put on 0 to 21 by a logarithm. So Loads do not add up, points do.
with open(os.path.join(REPO, 'apple', 'FuelCore', 'Sources', 'FuelCore', 'scores.json')) as f: RULE = json.load(f)['load']
def points(load): return (math.exp(load / RULE['curveScale']) - 1) * RULE['curvePoints']
def loadof(p): return min(round(RULE['curveScale'] * math.log(1 + p / RULE['curvePoints']), 1), RULE['top'])
# Push day: 70 minutes of lifting on top of what its heart rate gave.
PUSH_HEART = 4.9
DAY, PUSH, WALK = 12.6, loadof(points(PUSH_HEART) + 70 * RULE['pointsPerLiftingMinute']), 3.4
PUSH_SHARE, WALK_SHARE = (round(points(v) / points(DAY) * 100) for v in (PUSH, WALK))
EASY30 = loadof(points(DAY) + points(WALK) * 30 / 35) - DAY      # 30 more minutes of the 35 minute walk
# Sleep on time on each of the last 7 nights, last night at the end. The tile and its page show the mean.
ONTIME = [83, 80, 58, 68, 83, 82, 78]
ONTIME_MEAN, ONTIME_USUAL = round(sum(ONTIME) / len(ONTIME)), 81

# Six text sizes: 12 (tab names), 14 (units and chips), 16, 20, 28, 44. One lime button a screen.
CSS = '''
@font-face{font-family:'Bricolage Grotesque';font-weight:800;src:url(%sbricolage-grotesque-latin-800.woff2)}
@font-face{font-family:'DM Sans';font-weight:100 1000;src:url(%sdm-sans-latin-400.woff2)}
*{box-sizing:border-box}body{margin:0}
.scr{--page:#FBF7FF;--dots:#E1D6F8;--card:#fff;--edge:#14102B;--text:#14102B;--mu:#4A4563;--line:#E4DAFF;--sh:#14102B;--track:#fff;--bandfill:#FFE4F5;--white:#fff;--press:#F1EAFF;
 position:relative;overflow:hidden;width:390px;font-family:'DM Sans',system-ui,sans-serif;font-size:16px;line-height:1.35;color:var(--text);
 background:var(--page) radial-gradient(var(--dots) 1.2px,transparent 1.4px) 0 0/18px 18px;display:flex;flex-direction:column}
.scr.dk{--page:#14102B;--dots:#2B2547;--card:#221A47;--edge:#4B4180;--text:#fff;--mu:#C3BCE0;--line:#3A3166;--sh:transparent;--track:#14102B;--bandfill:#5A2F63;--white:#14102B;--press:#2E2560}
.pad{padding:10px 16px 26px;display:flex;flex-direction:column;gap:16px;flex:1}
.d{font-family:'Bricolage Grotesque',system-ui,sans-serif;font-weight:800;letter-spacing:-.02em;line-height:1.08}
.mu{color:var(--mu)}.nm{font-weight:700}.u{font-size:14px;font-weight:500;font-family:'DM Sans';letter-spacing:0}
h1,h2,p{margin:0}
.top{display:flex;align-items:center;gap:12px}
.top h1{font-family:'Bricolage Grotesque';font-weight:800;font-size:28px;letter-spacing:-.02em;line-height:1.08}
.card{position:relative;background:var(--card);border:2px solid var(--edge);border-radius:20px;box-shadow:4px 4px 0 var(--sh);padding:16px;min-width:0}
.card.rows{padding:6px 16px}
.k{color:var(--mu);margin-bottom:2px}
.f{font-family:'Bricolage Grotesque';font-weight:800;font-size:20px;letter-spacing:-.01em;line-height:1.15;margin-bottom:10px;text-wrap:balance}
.h{font-family:'Bricolage Grotesque';font-weight:800;font-size:20px;letter-spacing:-.01em;display:flex;align-items:center;justify-content:space-between;min-height:44px}
.h a{font-family:'DM Sans';font-size:16px;font-weight:700;text-decoration:underline;text-underline-offset:3px;letter-spacing:0}
.row{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 0;border-top:2px solid var(--line)}
.row:first-child,.row.first{border-top:0}
.row.todo{border-top:2px dashed var(--text)}
.row .g{flex:1;min-width:0}
.val{text-align:right;white-space:nowrap}.val .d{font-size:20px}
.chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:999px;border:2px solid var(--edge);font-size:14px;font-weight:700;background:var(--white);color:var(--text);white-space:nowrap}
.chip.lime{background:#C6F432;color:#14102B;border-color:#14102B}.chip.sun{background:#FFC736;color:#14102B;border-color:#14102B}.chip.coral{background:#FF6B5E;color:#14102B;border-color:#14102B}
.chip.new{border-style:dashed}
.pill{height:52px;width:100%%;border-radius:999px;border:2px solid #14102B;box-shadow:3px 3px 0 var(--sh);background:#C6F432;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;color:#14102B}
.rb{position:relative;width:44px;height:44px;border-radius:999px;border:2px solid var(--edge);box-shadow:3px 3px 0 var(--sh);background:var(--card);display:flex;align-items:center;justify-content:center;flex:none}
.badge{position:absolute;top:-8px;right:-8px;min-width:22px;height:22px;border-radius:11px;background:#FFC736;border:2px solid #14102B;color:#14102B;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center}
.cell{position:relative;background:#5B2EFF;color:#fff;border:2px solid var(--edge);border-radius:34px 28px 36px 30px/30px 36px 28px 34px;box-shadow:5px 5px 0 var(--sh);padding:22px 20px}
.cell:before{content:"";position:absolute;inset:6px;border:2.5px dotted rgba(255,255,255,.6);border-radius:28px 23px 30px 25px/25px 30px 23px 28px;pointer-events:none}
.cell .chip{border-color:#14102B}
.dials{display:flex;justify-content:space-between;text-align:center}
.dials .n{font-weight:700;margin-top:6px;display:flex;align-items:center;justify-content:center;gap:4px}
.msg{font-size:28px;text-wrap:balance}
.big{font-size:44px}
.tabs{display:flex;align-items:flex-start;justify-content:space-around;background:var(--card);border-top:2px solid var(--edge);padding:8px 6px 12px;flex:none}
.tab{display:flex;flex-direction:column;align-items:center;gap:3px;width:60px;font-size:12px;font-weight:500}
.tab .ic{width:48px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center}
.tab.on .ic{background:var(--text)}.tab.on{font-weight:700}
.plus{position:relative;width:58px;height:58px;margin-top:-24px;border-radius:50%%;background:#C6F432;border:2px solid #14102B;box-shadow:3px 3px 0 var(--sh);display:flex;align-items:center;justify-content:center;flex:none}
.plus:before{content:"";position:absolute;inset:5px;border-radius:50%%;border:2px dotted #14102B}
.cells{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mc{position:relative;background:var(--card);border:2px solid var(--edge);border-radius:20px;box-shadow:3px 3px 0 var(--sh);padding:12px;display:flex;flex-direction:column;gap:8px;min-width:0}
.mc .t{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700;line-height:1.2;padding-right:14px}
.mc .d{font-size:28px}
.mc .go{position:absolute;top:14px;right:10px}
.mc.down,.card.down{box-shadow:1px 1px 0 var(--sh);transform:translate(3px,3px);background:var(--press)}
.seg{display:flex;border:2px solid var(--edge);border-radius:999px;overflow:hidden;background:var(--card);margin:2px 0 12px}
.seg span{flex:1;height:44px;display:flex;align-items:center;justify-content:center;font-weight:700}
.seg .on{background:var(--text);color:var(--page)}
.rtrack{position:absolute;left:0;right:0;top:11px;height:14px;border:2px solid var(--edge);border-radius:999px;background:var(--track);overflow:hidden}
.rtrack i{position:absolute;top:0;bottom:0;background:#FF9BDD}
.ends{display:flex;justify-content:space-between;color:var(--mu)}
.leg{display:flex;flex-wrap:wrap;gap:4px 14px;color:var(--mu);margin:8px 0 0}
.leg span{display:inline-flex;align-items:center;gap:6px}
.sw{display:inline-block;width:18px;height:12px;border:2px solid var(--edge);border-radius:4px}
svg.ch text{font-family:'DM Sans';font-size:16px;fill:var(--text)}
svg.ch{max-width:100%%;height:auto}
svg.ch text.b{font-weight:700}svg.ch text.o{paint-order:stroke;stroke:var(--card);stroke-width:5px;stroke-linejoin:round}svg.ch text.m{fill:var(--mu)}
.sum{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:2px solid var(--line)}
.sum:last-child{padding-bottom:0}
.note{color:var(--mu);margin-top:10px}
.lbar{position:relative;height:18px;margin:4px 0;border:2px solid var(--edge);border-radius:999px;background:var(--track);overflow:hidden}
.lbar i{position:absolute;top:0;bottom:0}.lbar .sofar{left:0;background:#FF9BDD;border-right:2px solid var(--edge)}
.lbar .aim{border-left:2px dashed var(--text);border-right:2px dashed var(--text)}
.pts{position:relative;height:16px;border:2px solid var(--edge);border-radius:8px;background:var(--track);overflow:hidden;margin:6px 0 4px}
.pts i{position:absolute;left:0;top:0;bottom:0;background:#FF9BDD;border-right:2px solid var(--edge)}
.stage{display:flex;height:26px;border:2px solid var(--edge);border-radius:10px;overflow:hidden;margin:4px 0 10px}
.stage i{display:block;border-right:2px solid var(--edge)}.stage i:last-child{border-right:0}
.pin{position:absolute;z-index:3;width:28px;height:28px;border-radius:50%%;background:#14102B;color:#fff;border:2px solid #fff;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #14102B}
.pin.no{background:#fff;color:#14102B;border-color:#14102B;box-shadow:none;border-style:dashed}
.cols{display:grid;gap:20px;align-items:start}.col{display:flex;flex-direction:column;gap:16px;min-width:0}
/* boards */
.board{background:#EDE6FA;padding:44px 48px 56px;width:max-content;font-family:'DM Sans';color:#14102B}
.board h2{font-family:'Bricolage Grotesque';font-weight:800;font-size:40px;letter-spacing:-.02em;margin:0 0 6px}
.board>p{font-size:20px;margin:0 0 30px;max-width:1500px;color:#4A4563}
.bline{display:flex;gap:44px;align-items:flex-start}
.cap{font-size:18px;line-height:1.35;margin:0 0 12px;min-height:76px;max-width:390px;color:#14102B}.cap b{display:block;font-size:20px}
.ph{border:2px solid #14102B;border-radius:28px;overflow:hidden;width:max-content}
.list{width:560px;font-size:18px;line-height:1.35}
.list .it{display:flex;gap:12px;padding:10px 0;border-top:2px solid #D5C8F2;align-items:flex-start}
.list .it:first-child{border-top:0}
.list .pin{position:static;flex:none;margin-top:1px}
.list .chip{font-size:14px;margin-top:4px;background:#fff;color:#14102B;border-color:#14102B}
.list .chip.lime{background:#C6F432}
''' % (F, F)

# ---------- small pieces ----------
def svg(body, sz=22, sw=2, fill='none', st='var(--text)'):
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 24 24" fill="%s" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round" style="flex:none">%s</svg>' % (sz, sz, fill, st, sw, body)
CH = svg('<path d="M9 5l7 7-7 7"/>', 18, 3)
CHS = svg('<path d="M9 5l7 7-7 7"/>', 14, 3.5)
CHW = svg('<path d="M9 5l7 7-7 7"/>', 14, 3.5, st='#fff')
BACK = svg('<path d="M15 5l-7 7 7 7"/>', 18, 3)
GEAR = svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>')
def arr(up, c='#14102B'):
    return '<svg aria-hidden="true" width="12" height="10" viewBox="0 0 12 10"><path d="%s" fill="%s"/></svg>' % ('M1 9L6 1l5 8z' if up else 'M1 1l5 8 5-8z', c)
def chip(words, tone='', d=None):
    a = '' if d is None else arr(d == 'up', 'currentColor')
    return '<span class="chip %s">%s%s</span>' % (tone, a, words)
icon = G.icon
def toricon(sz=44): return T.toricon(sz)
rb = lambda x, badge='': '<div class="rb">%s%s</div>' % (x, '<span class="badge">%s</span>' % badge if badge else '')
def pin(n, style, no=False): return '<span class="pin%s" style="%s">%s</span>' % (' no' if no else '', style, n)
def tabs():
    o = '<div class="tabs">'
    for n in ('Today', 'Foods', '+', 'Train', 'Progress'):
        if n == '+': o += '<div class="plus">%s</div>' % svg('<path d="M12 5v14M5 12h14"/>', 24, 3, st='#14102B'); continue
        on = n == 'Today'
        o += '<div class="tab%s"><div class="ic">%s</div>%s</div>' % (' on' if on else '', svg(G.TABIC[n], 22, st='var(--page)' if on else 'var(--text)'), n)
    return o + '</div>'
def scr(inner, dk=False, tab=True, style=''):
    return '<div class="scr%s" style="%s"><div class="pad">%s</div>%s</div>' % (' dk' if dk else '', style, inner, tabs() if tab else '')
def head(title, date='Tue, Jan 15'):
    """Every page starts the same: the round back button, the day, the page's name."""
    return '<div class="top">%s<div><div class="mu">%s</div><h1>%s</h1></div></div>' % (rb(BACK), date, title)
def card(k, f, body, cls=''):
    return '<div class="card %s">%s%s%s</div>' % (cls, '<div class="k">%s</div>' % k if k else '', '<div class="f">%s</div>' % f if f else '', body)
def row(ic, name, sub='', right='', cls=''):
    return '<div class="row %s">%s<div class="g"><div class="nm">%s</div>%s</div>%s</div>' % (cls, ic, name, '<div class="mu">%s</div>' % sub if sub else '', right)
def val(n, u): return '<div class="val"><span class="d">%s</span> <span class="u">%s</span></div>' % (n, u)
def seg(on=0, spans=('Week', 'Month', '6 months')): return '<div class="seg">%s</div>' % ''.join('<span%s>%s</span>' % (' class="on"' if i == on else '', t) for i, t in enumerate(spans))
def sums(*pairs): return ''.join('<div class="sum"><span>%s</span><span class="nm" style="text-align:right">%s</span></div>' % p for p in pairs)
def tri(up):
    return '<svg aria-hidden="true" width="12" height="8" viewBox="0 0 12 8"><path d="%s" fill="%s" stroke="var(--text)" stroke-width="1.500" stroke-linejoin="round"/></svg>' % ('M1 7L6 1L11 7Z' if up else 'M1 1L6 7L11 1Z', 'var(--card)' if up else 'var(--text)')
def rangebar(lo, hi, band, value, usual, flip=False, ends=None, when='last night', bandname='normal range'):
    """The bar of ATP opened: a pink band for the normal range, a full mark above for now, an open one below for usual."""
    at = lambda v: (1 - (v - lo) / (hi - lo) if flip else (v - lo) / (hi - lo)) * 100
    b = sorted((at(band[0]), at(band[1])))
    e = ends or ((hi, lo) if flip else (lo, hi))
    marks = '' if value is None else '<div style="position:absolute;top:0;left:calc(%.1f%% - 6px);line-height:0">%s</div>' % (at(value), tri(False))
    return ('<div class="leg" style="margin:0 0 6px"><span>%s %s</span><span>%s your usual</span><span><i class="sw" style="background:#FF9BDD"></i>%s</span></div>'
            '<div style="position:relative;height:38px"><div class="rtrack"><i style="left:%.1f%%;width:%.1f%%"></i></div>%s'
            '<div style="position:absolute;top:28px;left:calc(%.1f%% - 6px);line-height:0">%s</div></div><div class="ends"><span>%s</span><span>%s</span></div>'
            % (tri(False), when, tri(True), bandname, b[0], b[1] - b[0], marks, at(usual), tri(True), e[0], e[1]))

# ---------- charts: bars and lines, 322 wide, the card's inside ----------
W = 322
def linechart(vals, lo, hi, band=None, usual=None, fmt=lambda v: '%g' % v, labs=DAYS, h=160):
    n = len(vals); col = W / n; x = lambda i: col * i + col / 2; Tp, B = 24, h - 48
    y = lambda v: B - (v - lo) / (hi - lo) * (B - Tp)
    s = ''
    if band: s += '<rect x="0" y="%.1f" width="%d" height="%.1f" rx="6" fill="var(--bandfill)"/>' % (y(band[1]), W, y(band[0]) - y(band[1]))
    if usual is not None: s += '<path d="M0 %.1fH%d" stroke="var(--mu)" stroke-width="1.500"/>' % (y(usual), W)
    run = []
    for i, v in enumerate(list(vals) + [None]):
        if v is None:
            if len(run) > 1: s += '<polyline points="%s" fill="none" stroke="var(--text)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>' % ' '.join(run)
            run = []
        else: run.append('%.1f,%.1f' % (x(i), y(v)))
    for i, v in enumerate(vals):
        last = i == n - 1
        if v is None:
            s += '<text x="%.1f" y="%.1f" text-anchor="middle" class="m">&ndash;&ndash;</text>' % (x(i), (Tp + B) / 2)
        else:
            s += '<circle cx="%.1f" cy="%.1f" r="%s" fill="#FF9BDD" stroke="var(--text)" stroke-width="2"/>' % (x(i), y(v), 6 if last else 4.5)
            nb = [w for w in (vals[i - 1] if i else None, vals[i + 1] if i < n - 1 else None) if w is not None]
            under = bool(nb) and all(v < w for w in nb)      # a low point has its value under it, clear of the line
            s += '<text x="%.1f" y="%.1f" text-anchor="middle" class="b">%s</text>' % (x(i), y(v) + 23 if under else y(v) - 11, fmt(v))
        s += '<text x="%.1f" y="%d" text-anchor="middle" class="%s">%s</text>' % (x(i), h - 6, 'b' if last else 'm', labs[i])
    return '<svg class="ch" aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block;overflow:visible">%s</svg>' % (W, h, W, h, s)
def barchart(vals, hi, line=None, fmt=lambda v: '%g' % v, labs=DAYS, h=176, sofar=False, band=None, cols=None):
    n = len(vals); col = W / n; x = lambda i: col * i + col / 2; Tp, B = 26, h - 30; half = min(15, col * .36)
    y = lambda v: B - v / hi * (B - Tp)
    s = ''
    if band: s += '<rect x="0" y="%.1f" width="%d" height="%.1f" rx="4" fill="#C6F432" opacity=".55"/>' % (y(band[1]), W, y(band[0]) - y(band[1]))
    for i, v in enumerate(vals):
        last = i == n - 1
        if v is None: s += '<text x="%.1f" y="%.1f" text-anchor="middle" class="m">&ndash;&ndash;</text>' % (x(i), B - 8)
        else:
            dash = ' stroke-dasharray="5 4"' if sofar and last else ''
            s += '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="var(--text)" stroke-width="2"%s/>' % (x(i) - half, y(v), half * 2, B - y(v), (cols[i] if cols else '#FF9BDD'), dash)
            s += '<text x="%.1f" y="%.1f" text-anchor="middle" class="b o">%s</text>' % (x(i), y(v) - 7, fmt(v))
        s += '<text x="%.1f" y="%d" text-anchor="middle" class="%s">%s</text>' % (x(i), h - 6, 'b' if last else 'm', labs[i])
    s += '<path d="M0 %dH%d" stroke="var(--text)" stroke-width="2"/>' % (B, W)
    if line is not None: s = '<path d="M0 %.1fH%d" stroke="var(--mu)" stroke-width="1.500"/>' % (y(line), W) + s   # under the bars and their values
    return '<svg class="ch" aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block;overflow:visible">%s</svg>' % (W, h, W, h, s)
def daycurve(today, usual, hi, now, nowtxt, usualtxt, band=None, h=170):
    """A day from 6 AM to midnight. today: (hour, value) up to now. usual: the same for a usual day, to midnight."""
    Tp, B = 26, h - 28; x = lambda t: (t - 6) / 18 * W; y = lambda v: B - v / hi * (B - Tp)
    pts = lambda p: ' '.join('%.1f,%.1f' % (x(t), y(v)) for t, v in p)
    s = ''
    if band: s += '<rect x="0" y="%.1f" width="%d" height="%.1f" rx="4" fill="#C6F432" opacity=".55"/>' % (y(band[1]), W, y(band[0]) - y(band[1]))
    s += '<polyline points="%s" fill="none" stroke="var(--mu)" stroke-width="1.500"/>' % pts(usual)
    s += '<polygon points="%s %.1f,%d %.1f,%d" fill="var(--bandfill)"/>' % (pts(today), x(now), B, x(today[0][0]), B)
    s += '<polyline points="%s" fill="none" stroke="var(--text)" stroke-width="2.500" stroke-linejoin="round"/>' % pts(today)
    s += '<path d="M0 %dH%d" stroke="var(--text)" stroke-width="2"/>' % (B, W)
    lx, lv = today[-1]
    s += '<circle cx="%.1f" cy="%.1f" r="6" fill="#FF9BDD" stroke="var(--text)" stroke-width="2"/>' % (x(lx), y(lv))
    s += '<text x="%.1f" y="%.1f" text-anchor="end" class="b">%s</text>' % (x(lx) - 10, y(lv) - 8, nowtxt)
    ux, uv = usual[-1]
    s += '<text x="%d" y="%.1f" text-anchor="end" class="m">%s</text>' % (W, y(uv) + 20, usualtxt)
    for t, lab, anc in ((6, '6 AM', 'start'), (12, '12 PM', 'middle'), (18, '6 PM', 'middle'), (24, '12 AM', 'end')):
        s += '<text x="%.1f" y="%d" text-anchor="%s" class="m">%s</text>' % (x(t), h - 6, anc, lab)
    return '<svg class="ch" aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block;overflow:visible">%s</svg>' % (W, h, W, h, s)
LEG = '<div class="leg"><span><i class="sw" style="background:var(--bandfill)"></i>normal range</span><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>your usual</span></div>'

# ---------- Today, with what can be tapped ----------
def trio(dk=False, pins=False, go=True, sleepv=84):
    ch = CHW if go else ''
    def one(d, n, sub, p=''):
        return '<div style="flex:1;position:relative">%s<div style="height:104px;display:flex;align-items:center;justify-content:center">%s</div><div class="n">%s%s</div><div>%s</div></div>' % (p, d, n, ch if go or n == 'ATP' and False else '', sub)
    P = (lambda n, no=False: pin(n, 'top:-10px;left:2px', no)) if pins else (lambda n, no=False: '')
    return ('<div class="dials">' + one(C.sleep(sleepv, 96), 'Sleep', '6:48 h' if sleepv is not None else '&ndash;', P(3, True))
            + one(T.tor('72', 'go', 96, arms=True) if sleepv is not None else T.tor(None, None, 96), 'ATP', 'Go' if sleepv is not None else '&ndash;', P(4)) + one(H.hp(12.6, 96, aim=AIM if sleepv is not None else None), 'Load', 'aim 11.5&ndash;14.5' if sleepv is not None else '', P(5, True)) + '</div>')
def cellcard(dk=False, pins=False, go=True, sleepv=84):
    p = pin(6, 'top:-12px;right:24px') if pins else ''
    return ('<div class="cell">%s<div style="margin-top:18px"><div class="d msg">Push day is done.%s</div><div style="margin-top:8px">You have 40 g of protein to go.</div>'
            '<div style="position:relative;margin-top:16px">%s<div class="pill">Open Foods</div></div></div></div>') % (trio(dk, pins, go, sleepv), '<br>Load is on aim.' if sleepv is not None else '', p)
def myday(pins=False, go=True, nosleep=False):
    P = (lambda n, no=False: pin(n, 'top:8px;left:-12px', no)) if pins else (lambda n, no=False: '')
    c = CH if go else ''
    r = '<div style="position:relative">%s%s</div>' % (P(7, True), row(icon('sleep'), 'Sleep', 'No sleep recorded' if nosleep else '11:20 PM to 7:09 AM', (val('&ndash;&ndash;', '') if nosleep else val('6:48', 'h')) + c, 'first'))
    r += '<div style="position:relative">%s%s</div>' % (P(8, True), row(icon('walk'), 'Walk', '7:30 to 8:05 AM', val('3.4', 'Load') + c))
    r += '<div style="position:relative">%s%s</div>' % (P(9, True), row(icon('lift'), 'Push day', '9 sets, 70 minutes', val('%.1f' % PUSH, 'Load') + c))
    return '<div><div class="h">My day</div><div class="card rows">%s</div></div>' % r
METRICS = [('hrv', 'Heart rate variability', '62', 'ms', 'up', '4 above usual', 'lime'), ('rhr', 'Resting heart rate', '51', 'bpm', 'down', '1 below usual', 'lime'),
           ('breath', 'Breathing rate', '14.1', 'a minute', None, 'Same as usual', ''), ('ontime', 'Sleep on time', '%d' % ONTIME_MEAN, '%', 'down', '%d below usual' % (ONTIME_USUAL - ONTIME_MEAN), 'sun'),
           ('steps', 'Steps', '8,420', 'so far', 'down', '680 below usual', 'sun'), ('burn', 'Burn', '1,640', 'kcal so far', 'up', '70 above usual', '')]
def mcell(k, name, n, u, d, words, tone, go=True, cls='', empty=False):
    body = ('<div><span class="d">&ndash;&ndash;</span></div>' if empty else '<div><span class="d">%s</span> <span class="u">%s</span></div><div>%s</div>' % (n, u, chip(words, tone, d)))
    return '<div class="mc %s"><div class="t">%s<span>%s</span></div>%s%s</div>' % (cls, icon(k, 40), name, body, '<span class="go">%s</span>' % CHS if go else '')
def cells(pins=False, go=True, empty=()):
    p = pin(10, 'top:40px;left:-12px', True) if pins else ''
    e = pin(11, 'top:6px;right:44px') if pins else ''
    return ('<div style="position:relative"><div class="h">Health today<a>Edit</a></div>%s%s<div class="cells">%s</div></div>'
            % (e, p, ''.join(mcell(*m, go=go, empty=m[0] in empty) for m in METRICS)))
def links(pins=False):
    P = (lambda n: pin(n, 'top:16px;left:-12px')) if pins else (lambda n: '')
    return ('<div class="card rows"><div style="position:relative">%s%s</div><div style="position:relative">%s%s</div></div>'
            % (P(12), row(icon('week'), 'This week', 'Day by day', CH, 'first'), P(13), row(toricon(), 'How ATP is worked out', '', CH)))
def todaytop(pins=False):
    a = pin(1, 'top:-12px;left:-10px') if pins else ''; b = pin(2, 'top:-12px;left:-10px') if pins else ''
    return ('<div class="top" style="justify-content:space-between"><div><h1 style="font-size:44px">Today</h1><div class="mu">Tue, Jan 15</div></div>'
            '<div style="display:flex;gap:10px"><div style="position:relative">%s%s</div><div style="position:relative">%s%s</div></div></div>') % (a, rb(BACK), b, rb(GEAR, '1'))
def today(dk=False, pins=False, go=True, empty=(), nosleep=False):
    return scr(todaytop(pins) + cellcard(dk, pins, go, None if nosleep else 84) + myday(pins, go, nosleep) + cells(pins, go, empty) + links(pins), dk)

# ---------- one layout for every reading ----------
def moved(rows, note):
    out = ''.join(row(icon(k, 40), n, s, r, 'first' if i == 0 else '') for i, (k, n, s, r) in enumerate(rows))
    return out + '<p class="note">%s</p>' % note
PATTERN = 'A pattern from your last 30 days, not proof.'
def reading(r, dk=False, state='ok', new=False):
    """The five answers, in order: now, normal for me, how it moved, what moved it, what to do."""
    ic = icon(r['icon'], 44)
    if state == 'none':
        now = card('', '', '<div style="display:flex;align-items:center;gap:12px">%s<div><span class="d big">&ndash;&ndash;</span></div></div>'
                   '<p class="nm" style="margin-top:10px">%s</p><p style="margin-top:4px">%s</p><p class="mu" style="margin-top:10px">%s</p>' % (ic, r['none'][0], r['none'][1], r['what']))
        usual = card('Your usual', r['usualline'], rangebar(*r['bar'][:3], None, r['bar'][4], r.get('flip', False), r.get('ends')) + '<p class="note">%s</p>' % r['normal'][1])
        vals = list(r['week'][:-1]) + [None]
        trend = card('How it has moved', 'No reading today. The six days before are below.', seg() + r['chart'](vals) + LEG + '<div style="margin-top:10px">%s</div>' % sums(*r['sums']))
        do = card('What you can do', r['nonedo'][0], ''.join('<p style="margin-top:8px">%s</p>' % t for t in r['nonedo'][1]))
        return scr(head(r['name']) + now + usual + trend + do, dk)
    if state == 'learning':
        now = card('', '', '<div style="display:flex;align-items:center;gap:12px">%s<div><span class="d big">%s</span> <span class="u">%s</span></div></div>'
                   '<div style="margin-top:8px">%s</div><p class="mu" style="margin-top:10px">%s</p>' % (ic, r['val'], r['unit'], chip('No usual yet'), r['what']))
        usual = card('Against your usual', 'Learning your usual. 3 of 7 nights are in.', '<p>From the 7th night this page says whether a reading is normal for you.</p>')
        vals = [None] * 4 + list(r['week'][-3:])
        trend = card('How it has moved', 'Three nights so far.', r['chart'](vals, band=False))
        return scr(head(r['name']) + now + usual + trend, dk)
    now = card('', '', '<div style="display:flex;align-items:center;gap:12px">%s<div><span class="d big">%s</span> <span class="u">%s</span></div></div>'
               '<div style="margin-top:8px">%s</div><p class="mu" style="margin-top:10px">%s</p>%s' % (ic, r['val'], r['unit'], chip(*r['chip']), r['what'], r.get('nowextra', '')))
    usual = card('Against your usual', r['normal'][0], r.get('daychart', '') + (rangebar(*r['bar'], r.get('flip', False), r.get('ends'), r.get('when', 'last night'), r.get('bandname', 'normal range')) if r.get('bar') else '') + '<p class="note">%s</p>' % r['normal'][1])
    body = r.get('trendbody') or (seg(*r.get('seg', ())) + r['chart'](r['week']) + (LEG if r.get('leg', True) else r.get('legend', '')) + '<div style="margin-top:10px">%s</div>' % sums(*r['sums']))
    trend = card('How it has moved', r['finding'], body)
    mv = moved(list(r.get('moved', ())), r.get('movednote', PATTERN))
    if new:
        mv += ('<div style="margin-top:12px;border:2px dashed var(--text);border-radius:14px;padding:10px 12px"><div>%s</div><p style="margin-top:6px"><span class="nm">Alcohol, caffeine, illness, stress.</span> mTOR does not know these. It would need a daily note from you.</p></div>'
               % chip('Needs new data', 'new'))
    why = card('What moved it', r['movedtitle'], mv) if r.get('moved') else ''
    do = card('What you can do', r['do'][0], ''.join('<p style="margin-top:8px">%s</p>' % t for t in r['do'][1]) + (('<div style="margin-top:12px">%s</div>' % row('', r['do'][2], '', CH, 'first')).replace('class="row first"', 'class="row first" style="border-top:2px solid var(--line);min-height:48px;padding:8px 0 0"') if len(r['do']) > 2 else ''))
    return [head(r['name']), now, usual, trend, why, do] if dk == 'parts' else scr(head(r['name']) + now + usual + trend + why + do, dk)

def lc(lo, hi, band, usual, fmt=lambda v: '%g' % v):
    return lambda vals, band_=band, **k: linechart(vals, lo, hi, band_ if k.get('band', True) else None, usual if k.get('band', True) else None, fmt)
kfmt = lambda v: ('%.1fk' % (v / 1000)).replace('.0k', 'k')
STEPS_T = [(6, 0), (7, 150), (7.5, 300), (8.1, 4200), (9, 4600), (10, 4900), (11, 5200), (12, 5700), (13.2, 7900), (14.17, 8420)]
STEPS_U = [(6, 0), (7, 400), (8, 2600), (9, 4300), (10, 5200), (11, 5900), (12, 6800), (13, 8100), (14.17, 9100), (16, 9800), (18, 10500), (20, 11000), (24, 11200)]
BURN_T = [(6, 420), (7.5, 540), (8.1, 760), (10, 900), (12, 1050), (13.2, 1540), (14.17, 1640)]
BURN_U = [(6, 420), (8, 640), (10, 880), (12, 1150), (14.17, 1570), (16, 1830), (18, 2180), (20, 2400), (24, 2640)]
R = {
 'hrv': dict(name='Heart rate variability', icon='hrv', val='62', unit='ms', chip=('4 above usual', 'lime', 'up'),
   what='The small changes in time between heartbeats, read while you sleep. Higher usually means your body has recovered.',
   normal=('Inside your normal range, near its top.', 'Your usual is 58 ms. Half of your last 30 nights were between 53 and 64 ms.'), bar=(30, 90, (53, 64), 62, 58),
   usualline='Your usual is 58 ms.',
   week=[58, 56, 50, 46, 55, 61, 62], chart=lc(38, 70, (53, 64), 58), finding='Back above your usual after a low of 46 ms on Saturday.',
   sums=[('Last 7 nights', '55 ms, 3 below usual'), ('Last 30 nights', '58 ms, 1 above the 30 before')],
   movedtitle='An easy day yesterday is the likely reason.',
   moved=[('load', 'Easy day yesterday', 'Load 6.8, usual 11.6. After days like it: 5 ms higher, 9 days against 21.', chip('5 ms', 'lime', 'up')),
          ('eat', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: 3 ms higher, 12 days against 14.', chip('3 ms', 'lime', 'up')),
          ('sleep', 'A short night', '6:48 asleep. After nights under 7 hours: 4 ms lower, 8 nights against 22.', chip('4 ms', 'sun', 'down'))],
   do=('Nothing to fix. A hard session fits today.', ['Aim for Load 11.5 to 14.5.', 'Be asleep by 10:45 PM to keep it up.'], 'How ATP uses this reading'),
   none=('No heart rate variability last night.', 'No sleep was recorded, and this is read while you sleep. Wear your watch to bed.'),
   nonedo=('Wear your watch tonight.', ['Charge it before bed, so it lasts the night.', 'Today has no ATP either. ATP needs this reading.'])),
 'rhr': dict(name='Resting heart rate', icon='rhr', val='51', unit='bpm', chip=('1 below usual', 'lime', 'down'),
   what='Your lowest steady heart rate while asleep. Lower usually means your body has recovered.',
   normal=('Inside your normal range.', 'Your usual is 52 bpm. Half of your last 30 nights were between 50 and 54 bpm.'), bar=(40, 70, (50, 54), 51, 52), flip=True,
   week=[52, 53, 55, 57, 54, 52, 51], chart=lc(46, 60, (50, 54), 52), finding='Back down to 51 bpm after a high of 57 on Saturday.',
   sums=[('Last 7 nights', '53 bpm, 1 above usual'), ('Last 30 nights', '52 bpm, same as the 30 before')],
   movedtitle='An easy day yesterday is the likely reason.',
   moved=[('load', 'Easy day yesterday', 'Load 6.8, usual 11.6. After days like it: 2 bpm lower, 9 days against 21.', chip('2 bpm', 'lime', 'down')),
          ('eat', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: 1 bpm lower, 12 days against 14.', chip('1 bpm', 'lime', 'down'))],
   do=('Nothing to fix.', ['A resting heart rate 5 bpm or more above your usual is a sign to go easier that day.'], 'How ATP uses this reading')),
 'breath': dict(name='Breathing rate', icon='breath', val='14.1', unit='breaths a minute', chip=('Same as usual', '', None),
   what='How many breaths you take a minute while asleep. It hardly moves, so ATP counts a change either way. Only a rise shows a notice on Today.',
   normal=('Right on your usual.', 'Your usual is 14.1 a minute. Half of your last 30 nights were between 13.8 and 14.5.'), bar=(11, 17, (13.8, 14.5), 14.1, 14.1),
   week=[14.0, 14.2, 14.3, 14.4, 14.2, 14.1, 14.1], chart=lc(13.2, 15, (13.8, 14.5), 14.1), finding='Level all week, between 14.0 and 14.4.',
   sums=[('Last 7 nights', '14.2 a minute, same as usual'), ('Last 30 nights', '14.1 a minute, same as the 30 before')],
   movedtitle='Nothing moved it.', movednote='mTOR shows a notice on Today when breathing is far above your usual.',
   moved=[('load', 'Hard days on Thursday and Friday', 'It rose to 14.4 on Saturday, still inside your normal range.', '')],
   do=('Nothing to do.', ['More than 1 breath a minute above your usual can show as an illness starts. Take that day easy.'], 'How ATP uses this reading')),
 'ontime': dict(name='Sleep on time', icon='ontime', val='%d' % ONTIME_MEAN, unit='%', chip=('%d below usual' % (ONTIME_USUAL - ONTIME_MEAN), 'sun', 'down'),
   what='How close your bedtime and wake time were to your usual, as the mean of your last 7 nights. 100% is right on both.',
   normal=('Inside your normal range, in its lower half.', 'Your usual is 81%. Half of your last 30 single nights were between 74 and 88%.'), bar=(40, 100, (74, 88), ONTIME_MEAN, ONTIME_USUAL), ends=('40%', '100%'), when='last 7 nights',
   week=ONTIME, chart=lc(52, 96, (74, 88), ONTIME_USUAL), finding='Furthest off on Friday, at 58%.', leg=False,
   legend=LEG + '<p class="note">Each dot is one night. The number at the top is the mean of these 7.</p>',
   sums=[('Last night', '78%, 3 below usual'), ('Last 30 nights', '81%, 2 above the 30 before')],
   movedtitle='Friday and Saturday pulled it down.', movednote='Each night is held against your usual times then, the mean of the 14 nights before.',
   moved=[('sleep', 'To Friday, Jan 11', 'Bed 11:48 PM, up 7:28 AM', chip('58%', 'sun')),
          ('sleep', 'To Saturday, Jan 12', 'Bed 11:35 PM, up 7:17 AM', chip('68%', 'sun')),
          ('ontime', 'Last night', 'Bed 11:20 PM, up 7:09 AM. One of the seven.', chip('78%'))],
   do=('Be in bed by 10:30 PM tonight.', ['That gets you asleep by 10:45 PM, for the 8:00 you need.', 'The same bedtime every night raises this number most.'], 'Open Sleep')),
 'steps': dict(name='Steps', icon='steps', val='8,420', unit='steps so far', chip=('680 below usual', 'sun', 'down'), when='today so far',
   what='Steps today, from your watch and iPhone. The usual is what you had reached by 2:10 PM on your last 30 days.',
   normal=('680 behind a usual day at 2:10 PM.', 'A usual full day is 11,200 steps. Half of your last 30 days ended between 9,300 and 12,600.'),
   daychart=daycurve(STEPS_T, STEPS_U, 12500, 14.17, '8,420 now', 'usual day 11,200') + '<div style="height:8px"></div>',
   week=[11600, 12300, 11800, 6200, 7900, 10400, 8420], chart=lambda v: barchart(v, 14000, 11200, kfmt, sofar=True), leg=False,
   legend='<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>usual day, 11,200</span><span><i class="sw" style="border-style:dashed;background:#FF9BDD"></i>today so far</span></div>',
   finding='Under your usual on 3 of the last 6 days.',
   sums=[('Last 6 full days', '10,000 a day, 1,200 below usual'), ('Last 30 days', '11,200 a day, 400 above the 30 before')],
   movedtitle='A quiet late morning.', movednote='Steps are kept as one total an hour. Push day adds few, so a lifting day often runs behind.',
   moved=[('walk', '7 to 9 AM', 'Your walk was in these hours. Your usual is 3,900.', val('4,450', 'steps')),
          ('steps', '9 AM to 12 PM', '370 steps an hour. Your usual is 830.', chip('1,400 fewer', 'sun', 'down'))],
   do=('A short walk gets you back to a usual day.', ['You are 680 steps behind a usual day at 2:10 PM.', 'Steps are in none of the three scores. A brisk walk can add to Load through heart rate.'], 'Open Load')),
 'burn': dict(name='Burn', icon='burn', val='1,640', unit='kcal so far', chip=('70 above usual', '', 'up'), when='today so far',
   what='What your body has used today, at rest and moving, as Apple Health holds it. More is not better or worse.',
   nowextra='<div style="margin-top:12px">%s</div>' % sums(('At rest', '950 kcal'), ('Moving', '690 kcal')),
   normal=('70 kcal ahead of a usual day at 2:10 PM.', 'A usual full day is 2,640 kcal. Half of your last 30 days ended between 2,480 and 2,820.'),
   daychart=daycurve(BURN_T, BURN_U, 3000, 14.17, '1,640 now', 'usual day 2,640') + '<div style="height:8px"></div>',
   week=[2610, 2930, 3050, 2280, 2390, 2760, 1640], chart=lambda v: barchart(v, 3400, 2640, kfmt, sofar=True), leg=False,
   legend='<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>usual day, 2,640</span><span><i class="sw" style="border-style:dashed;background:#FF9BDD"></i>today so far</span></div>',
   finding='Highest on Friday, at 3,050 kcal.',
   sums=[('Last 6 full days', '2,670 kcal a day, 30 above usual'), ('Last 30 days', '2,640 kcal a day, 20 below the 30 before')],
   movedtitle='The hours around Push day put you ahead.', movednote='Totals are by the hour, at rest included. A workout done in mTOR has no kcal of its own.',
   moved=[('lift', '12 to 2 PM', 'Push day was in these hours. Your usual is 390.', val('570', 'kcal')),
          ('burn', 'Midnight to 12 PM', 'Your walk was in these hours. Your usual is 1,150.', val('1,050', 'kcal')),
          ('walk', 'Walk, 7:30 to 8:05 AM', 'From its own workout on your watch', val('160', 'kcal'))],
   do=('Nothing to do here.', ['Your kcal target on Foods uses its own, corrected figure, so it can differ from this one.'], 'Open Foods')),
}

# ---------- the three readings without all five cards ----------
MONTHS = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan']
MORE = {
 'wrist': dict(name='Wrist temperature', icon='temp', val='36.4', unit='&deg;C', chip=('0.1 above usual', '', 'up'),
   what='The temperature of your wrist while you slept. A change from your usual says more than the number.',
   normal=('Close to your usual.', 'Your usual is 36.3 &deg;C. A notice on Today needs two things: more than 0.5 &deg;C above it, and far more than your nights usually differ. A night below it never shows one.'), bar=(35, 38, (35.8, 36.8), 36.4, 36.3), ends=('35 &deg;C', '38 &deg;C'), bandname='never a notice',
   week=[36.3, 36.2, 36.4, 36.5, 36.3, 36.2, 36.4], chart=lc(35.6, 37, (35.8, 36.8), 36.3, lambda v: '%.1f' % v), finding='Level all week, between 36.2 and 36.5 &deg;C.', leg=False,
   legend='<div class="leg"><span><i class="sw" style="background:var(--bandfill)"></i>never a notice</span><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>your usual</span></div>',
   sums=[('Last 7 nights', '36.3 &deg;C, same as usual'), ('Last 30 nights', '36.3 &deg;C, same as the 30 before')],
   do=('Nothing to do.', ['More than 0.5 &deg;C above your usual can show as an illness starts. Take that day easy.'])),
 'vo2': dict(name='VO2 max', icon='vo2', val='46.2', unit='ml/kg/min on Sat, Jan 12', chip=('0.8 above usual', 'lime', 'up'),
   what='Apple&rsquo;s estimate of how much oxygen your body can use in hard exercise. Higher means fitter.',
   normal=('Above your usual.', 'Your usual is 45.4, the mean of the readings before this one. It has no normal range.'),
   seg=(1, ('Month', '6 months')), week=[44.6, 45.0, 45.2, 45.6, 45.8, 46.2], chart=lambda v: linechart(v, 43.5, 47, None, 45.4, lambda n: '%.1f' % n, MONTHS), finding='Up 1.6 since August.', leg=False,
   legend='<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>your usual</span></div><p class="note">It is not taken every day, so there is no week.</p>',
   sums=[('Readings in 6 months', '14'), ('Latest before this', '45.8 on Dec 28')],
   do=('Nothing to do today.', ['Apple estimates it from an outdoor walk, run or hike with your watch.'])),
 'weight': dict(name='Weight', icon='weight', val='178.4', unit='lb', chip=('0.6 below usual', '', 'down'),
   what='Your weigh-in on this day.',
   normal=('A little below your usual.', 'Your usual is 179.0 lb, the mean of your weigh-ins in the 30 days before. Neither side is good or bad.'),
   finding='Progress already draws your weight.', trendbody=row(icon('weight', 40), 'Weight chart', 'On Progress', CH, 'first'),
   do=('Nothing to do.', ['Weigh at the same time each morning, so the days compare.'])),
}

# ---------- ATP: this morning and now ----------
def whybar(name, shown, pts, tone, lo, hi, band, v, u, flip=False, ends=None, first=False):
    return ('<div style="padding:12px 0 4px;border-top:%s"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="nm">%s</span><span style="display:flex;align-items:center;gap:8px"><b>%s</b>%s%s</span></div>%s</div>'
            % ('0' if first else '2px solid var(--line)', name, shown, chip(pts, tone), CH, rangebar(lo, hi, band, v, u, flip, ends).split('</div>', 1)[1]))
def weektors(dk, none_today=False):
    days = [58, 66, 44, 31, 64, 77, 72]; h = 132; col = W / 7
    if none_today: days[-1] = None
    ys = [None if v is None else h - 44 - (v - 25) / 60 * (h - 84) for v in days]; xs = [col * i + col / 2 for i in range(7)]
    s = '<polyline points="%s" fill="none" stroke="var(--text)" stroke-width="2.500" stroke-linejoin="round"/>' % ' '.join('%.1f,%.1f' % p for p in zip(xs, ys) if p[1] is not None)
    o = ''
    for i, (v, x, y) in enumerate(zip(days, xs, ys)):
        if v is None:
            o += '<div class="mu" style="position:absolute;left:%.1fpx;top:50px;width:40px;text-align:center">&ndash;&ndash;</div>' % (x - 20)
            o += '<div class="nm" style="position:absolute;left:%.1fpx;top:%dpx;width:46px;text-align:center">%s</div>' % (x - 23, h - 22, DAYS[i])
            continue
        b = 'rest' if v < 37 else 'ease' if v < 57 else 'go'
        o += '<div style="position:absolute;left:%.1fpx;top:%.1fpx">%s</div>' % (x - 13, y - 13, T.tor('', b, 26, 'flat' if dk else 'ink', line=1.8).replace('<path d="M22.500 26q5.500 5.500 11 0"', '<path d="M0 0"'))
        o += '<div class="nm" style="position:absolute;left:%.1fpx;top:%.1fpx;width:40px;text-align:center">%d</div>' % (x - 20, y - 38, v)
        o += '<div class="%s" style="position:absolute;left:%.1fpx;top:%dpx;width:46px;text-align:center">%s</div>' % ('nm' if i == 6 else 'mu', x - 23, h - 22, DAYS[i])
    return '<div style="position:relative;width:%dpx;height:%dpx"><svg width="%d" height="%d" style="position:absolute;left:0;top:0">%s</svg>%s</div>' % (W, h, W, h, s, o)
def mark(name, word, tone, d, why):
    return '<div class="sum" style="align-items:center"><span><span class="nm">%s.</span> %s</span>%s</div>' % (name, why, chip(word, tone, d))
def livecard(state):
    """A record is made only when the watch's number changes, and sent only while its app is awake. So the card says
    "Right now" only for a number under an hour old."""
    if state == 'now':
        return card('Right now', '', '<div style="display:flex;align-items:center;gap:12px"><span class="d big">50</span>%s</div><p class="mu" style="margin:4px 0 8px">Your watch had this at 2:10 PM. mTOR&rsquo;s own estimate.</p>' % chip('Ease off', 'sun')
                    + mark('Activity', 'Lowering', 'sun', 'down', 'Today&rsquo;s Load') + mark('Vitals', 'Neutral', '', None, 'Heart readings by day')
                    + mark('Sleep', 'Raising', 'lime', 'up', 'Last night and the week')
                    + '<p class="note">It fell when Push day was saved. That is expected. The morning number sets today&rsquo;s aim and does not move.</p>'
                    + '<p class="note">A change on your watch can show here an hour late, or later.</p>')
    k, f, lines = {
        'old': ('From your watch, earlier today', 'It was 60, Go, at 9:40 AM.', ['Your watch may show another number by now.', 'Open mTOR on the watch to see it.']),
        'day': ('From your watch', 'Nothing from today yet.', ['The last one was 60, on Mon, Jan 14 at 9:20 PM.', 'Open mTOR on the watch for today&rsquo;s.']),
        'none': ('From your watch', 'No live number yet.', ['It comes from your watch.', 'Open mTOR on the watch.']),
        'noscore': ('From your watch', 'No live number today.', ['The watch starts from this morning&rsquo;s ATP, and today has none.']),
    }[state]
    return card(k, f, ''.join('<p style="margin-top:8px">%s</p>' % t for t in lines))
def todayload(aim=True):
    """Today's Load card, as ATP opened has it now."""
    at = lambda v: v / 21 * 100
    mark_ = '<i class="aim" style="left:%.1f%%;width:%.1f%%"></i>' % (at(AIM[0]), at(AIM[1] - AIM[0])) if aim else ''
    return card('Today', 'Aim for Load 11.5 to 14.5' if aim else 'Load 12.6', '<div class="lbar"><i class="sofar" style="width:%.1f%%"></i>%s</div><div class="ends"><span>0</span><span>12.6 so far</span><span>21</span></div>' % (at(DAY), mark_)
                + '<p class="note">Push day brought %.1f.%s</p>' % (PUSH, ' You are inside the range, so anything more is a choice.' if aim else ''))
TONIGHT = card('Tonight', 'Asleep by 10:45 PM', '<p class="note">For 7:54 of sleep before your usual 6:45 AM. Today&rsquo;s Load adds 6 minutes.</p>')
def atp(dk=False, state='now'):
    none = state == 'noscore'
    hero = ('<div class="cell" style="display:flex;align-items:center;gap:16px;padding:22px 20px"><div style="padding:0 4px">%s</div><div>%s</div></div>'
            % ((T.tor(None, None, 112), '<div class="nm">No ATP today: no sleep was recorded last night. Wear your watch to bed.</div>') if none else
               (T.tor('72', 'go', 112, line=2.5), '<div class="nm">This morning</div><div style="margin:6px 0 8px">%s</div><div>9 above your usual of 63. Normal for you is 55 to 71.</div><div style="margin-top:6px">Heart rate variability over 7 nights: down.</div>' % chip('Go', 'lime'))))
    what = '<p>ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on.</p>'
    week = card('Last 7 days', 'No ATP today. The six days before are below.' if none else 'ATP dipped after two hard days and was back by Tuesday.',
                weektors(dk, none) + ('<div style="margin-top:8px">%s</div>' % row('', 'Week, month and 6 months', '', CH, 'first')).replace('class="row first"', 'class="row first" style="border-top:2px solid var(--line);min-height:48px;padding:8px 0 0"'))
    made = '' if none else card('What made this morning&rsquo;s 72', 'Heart rate variability added the most.',
                rangebar(30, 90, (53, 64), 62, 58).split('</div>', 1)[0] + '</div>'
                + whybar('Heart rate variability', '62 ms', '+3', 'lime', 30, 90, (53, 64), 62, 58, first=True)
                + whybar('Resting heart rate', '51 bpm', '+1', 'lime', 40, 70, (50, 54), 51, 52, flip=True)
                + whybar('Sleep', '84', '0', '', 40, 100, (76, 88), 84, 81)
                + whybar('Breathing rate', '14.1 a minute', '0', '', 11, 17, (13.8, 14.5), 14.1, 14.1)
                + '<p class="note">The chips are points against a usual night, which scores 68. 68 + 3 + 1 = 72.</p>')
    return scr(head('ATP') + what + hero + livecard(state) + week + made + todayload(not none) + TONIGHT, dk)
def livestates():
    return '<div class="scr" style="border:2px solid #14102B;border-radius:28px"><div class="pad">%s</div></div>' % ''.join(livecard(k) for k in ('old', 'day', 'none'))

# ---------- Sleep ----------
def part(name, share, got, of, line, first=False):
    return ('<div style="padding:12px 0 6px;border-top:%s"><div style="display:flex;justify-content:space-between;gap:8px"><span class="nm">%s</span><span><b>%d</b> of %d points</span></div><div class="pts"><i style="width:%.0f%%"></i></div><div class="mu">%s</div></div>'
            % ('0' if first else '2px solid var(--line)', name, got, of, got / of * 100, line))
STAGES = [('Deep', '1:02', 62, VIOLET), ('Core', '3:50', 230, PINK), ('REM', '1:56', 116, AQUA), ('Awake', '1:01', 61, '#fff')]
def sleep(dk=False, none=False):
    if none:
        hero = ('<div class="cell" style="display:flex;align-items:center;gap:16px;padding:22px 20px"><div>%s</div><div><div class="nm">No sleep was recorded last night.</div><div style="margin-top:6px">Wear your watch to bed.</div></div></div>' % C.sleep(None, 112))
        trend = card('How it has moved', 'No night to add. The six nights before are below.', seg() + barchart([7.4, 7.1, 6.3, 7 + 25 / 60, 7.5, 7 + 20 / 60, None], 9.5, 7.75, lambda v: '%d:%02d' % (int(v), round(v % 1 * 60)))
                     + '<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>7:45, where your need starts</span></div>')
        do = card('What you can do', 'Wear your watch tonight.', '<p>Charge it before bed, so it lasts the night.</p><p style="margin-top:8px">Today has no Sleep score and no ATP. Both need the night.</p><p style="margin-top:8px">Be asleep by 10:45 PM for the 8:00 you need.</p>')
        return scr(head('Sleep') + '<p>Sleep says how well last night covered what your body needed, 0 to 100.</p>' + hero + trend + do, dk)
    hero = ('<div class="cell" style="display:flex;align-items:center;gap:16px;padding:22px 20px"><div>%s</div><div><div class="nm">6:48 asleep. You needed 8:00.</div><div style="margin-top:6px">3 above your usual of 81. Normal for you is 76 to 88.</div></div></div>' % C.sleep(84, 112))
    parts = card('What made 84', 'Hours cost the most: 1:12 short.', part('Hours', 60, 51, 60, '6:48 asleep of the 8:00 you needed', True)
                 + part('On time', 20, 16, 20, 'Bed 11:20 PM and up 7:09 AM. Usual: 10:50 PM and 6:45 AM')
                 + part('Asleep in bed', 20, 17, 20, '6:48 asleep of 7:49 in bed') + '<p class="note">51 + 16 + 17 = 84.</p>')
    tot = sum(s[2] for s in STAGES)
    night = card('Last night', '11:20 PM to 7:09 AM, awake for 1:01 of it.', '<div class="stage">%s</div>' % ''.join('<i style="width:%.1f%%;background:%s"></i>' % (m / tot * 100, c) for _, _, m, c in STAGES)
                 + ''.join('<div class="sum" style="padding:8px 0"><span style="display:flex;align-items:center;gap:8px"><i class="sw" style="background:%s"></i>%s</span><span class="nm">%s h</span></div>' % (c, n, t) for n, t, _, c in STAGES)
                 + '<p class="note">Stages show when your watch recorded them. They are not in the score.</p>')
    need = card('Why you needed 8:00', 'Three short nights added 15 minutes.', sums(('Where it starts', '7:45'), ('Short nights, the last three', '+0:15'), ('Yesterday&rsquo;s Load, 6.8, under usual', '+0:00'), ('Needed last night', '8:00')))
    trend = card('How it has moved', 'Under 7:45 asleep on each of the last 7 nights.', seg() + barchart([7.4, 7.1, 6.3, 7 + 25 / 60, 7.5, 7 + 20 / 60, 6.8], 9.5, 7.75, lambda v: '%d:%02d' % (int(v), round(v % 1 * 60)))
                 + '<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>7:45, where your need starts</span></div>'
                 + '<div style="margin-top:10px">%s</div>' % sums(('Sleep, last 7 nights', '80, 1 below usual'), ('Sleep, last 30 nights', '81, 2 above the 30 before')))
    why = card('What moved it', 'A late bedtime cost you points.', moved([('sleep', 'Bedtime 11:20 PM', '30 minutes after your usual. It is part of the score, under On time.', chip('30 min late', 'sun')),
                                                                           ('eat', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: Sleep 4 higher, 12 nights against 14.', chip('4', 'lime', 'up'))],
                                                                          'The bedtime is part of the score. The meal is a pattern from your last 30 days, not proof.'))
    do = card('What you can do', 'Be asleep by 10:45 PM tonight.', '<p>That gives you 8:00 before your usual 6:45 AM.</p><p style="margin-top:8px">The same bedtime every night also lifts On time.</p>')
    return scr(head('Sleep') + '<p>Sleep says how well last night covered what your body needed, 0 to 100.</p>' + hero + parts + night + need + trend + why + do, dk)

# ---------- Load ----------
LOAD_T = [(6, 0), (7.5, .3), (8.1, 3.6), (10, 6.0), (12, 8.0), (12.6, 10.5), (13.2, 12.0), (14.17, 12.6)]
LOAD_U = [(6, 0), (8, 2.4), (10, 3.6), (12, 5.0), (14, 7.2), (16, 8.8), (18, 11.0), (20, 11.8), (24, 11.6)]
def split(parts):
    return ('<div class="stage" style="height:22px">%s</div>' % ''.join('<i style="width:%d%%;background:%s"></i>' % (p, c) for _, p, c, _ in parts)
            + ''.join('<div class="sum" style="padding:8px 0;align-items:center"><span style="display:flex;align-items:center;gap:8px"><i class="sw" style="background:%s"></i>%s</span><span class="nm">%s</span></div>' % (c, n, r) for n, _, c, r in parts))
def loadpage(dk=False):
    hero = ('<div class="cell" style="display:flex;align-items:center;gap:16px;padding:22px 20px"><div>%s</div><div><div style="margin-bottom:8px">%s</div><div class="nm">Aim 11.5 to 14.5</div><div style="margin-top:6px">Your usual full day is 11.6.</div></div></div>'
            % (H.hp(12.6, 112), chip('On aim', 'lime')))
    day = card('Today so far', 'You reached your aim at 12:58 PM, during Push day.', daycurve(LOAD_T, LOAD_U, 21, 14.17, '12.6 now', 'usual day 11.6', band=AIM)
               + '<div class="leg"><span><i class="sw" style="background:#C6F432"></i>today&rsquo;s aim</span><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>a usual day</span></div>')
    shares = [('Push day, 70 minutes', PUSH_SHARE, LIME), ('Walk, 35 minutes', WALK_SHARE, PINK), ('The rest of the day', 100 - PUSH_SHARE - WALK_SHARE, '#fff')]
    made = card('What made 12.6', 'Push day did most of the work.', split([(n, p, c, '%d%%' % p) for n, p, c in shares])
                + '<p class="note">Shares of the day&rsquo;s effort. Loads do not add up: Push day alone is %.1f and the walk alone is 3.4, because each extra hard minute moves the number less.</p>' % PUSH)
    aim = card('Why the aim is 11.5 to 14.5', 'ATP said Go this morning.', sums(('Your usual, last 30 days', '11.6'), ('One spread: how much your days differ', '2.9'), ('Go aims from your usual to one spread above', '11.5 to 14.5')) + '<p class="note">Ease off would aim under your usual. Rest keeps Load low.</p>')
    cols = [PINK, CORAL, CORAL, PINK, PINK, PINK, PINK]
    trend = card('How it has moved', 'Over your aim on 2 of the last 7 days.', seg() + barchart([8.6, 14.8, 16.2, 4.6, 11.1, 6.8, 12.6], 21, 11.6, lambda v: '%.1f' % v, sofar=True, cols=cols)
                 + '<div class="leg"><span><i class="sw" style="background:#FF6B5E"></i>over that day&rsquo;s aim</span><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>your usual, 11.6</span></div>'
                 + '<div style="margin-top:10px">%s</div>' % sums(('Last 7 days', '10.7 a day, 0.9 below usual'), ('Last 30 days', '11.6 a day, 0.6 above the 30 before')))
    do = card('What you can do', 'You are inside the aim. Anything more is a choice.', '<p>Up to 1.9 more still fits. An easy 30 minute walk adds about %.1f from here.</p><p style="margin-top:8px">Each point above your usual, 11.6, adds 6 minutes to tonight&rsquo;s sleep need.</p>' % EASY30)
    return scr(head('Load') + LOADWHAT + hero + day + made + aim + trend + do, dk)

LOADWHAT = '<p>Load is how hard your heart worked today, 0 to 21. Hard minutes count far more than easy ones, and lifting adds to it.</p>'
def loadempty(state, dk=False):
    """yet: under 7 days of Load, so no aim. none: nothing measured today, so no Load."""
    hero = lambda heart, inner: '<div class="cell" style="display:flex;align-items:center;gap:16px;padding:22px 20px"><div>%s</div><div>%s</div></div>' % (heart, inner)
    if state == 'yet':
        top = hero(H.hp(12.6, 112, aim=None), '<div style="margin-bottom:8px">%s</div><div class="nm">The aim starts after 7 days of Load.</div><div style="margin-top:6px">3 are in.</div>' % chip('No aim yet'))
        moved_ = card('How it has moved', 'Three days so far.', barchart([None] * 4 + [6.8, 11.1, 12.6], 21, fmt=lambda v: '%.1f' % v, sofar=True))
        do = card('What you can do', 'Go by how you feel today.', '<p>Wear your watch each day. From the 7th day this page has an aim and your usual.</p>')
    else:
        top = hero(H.hp(None, 112), '<div class="nm">No Load yet today.</div><div style="margin-top:6px">Aim 11.5 to 14.5.</div>')
        moved_ = card('How it has moved', 'No Load today. The six days before are below.', seg() + barchart([8.6, 14.8, 16.2, 4.6, 11.1, 6.8, None], 21, 11.6, lambda v: '%.1f' % v)
                      + '<div class="leg"><span><i style="display:inline-block;width:18px;height:2px;background:var(--mu)"></i>your usual, 11.6</span></div>')
        do = card('What you can do', 'Wear your watch.', '<p>Load needs heart rate, a workout&rsquo;s effort score or lifting time.</p>')
    return scr(head('Load') + LOADWHAT + top + moved_ + do, dk)

# ---------- a workout from My day ----------
def hrline(pts, lo=60, hi=180, h=150):
    Tp, B = 14, h - 28; n = len(pts); x = lambda i: i / (n - 1) * W; y = lambda v: B - (v - lo) / (hi - lo) * (B - Tp)
    s = ''
    for a, b, c in ((60, 95, 'transparent'), (95, 135, 'var(--bandfill)'), (135, 180, '#FF9BDD')):
        s += '<rect x="0" y="%.1f" width="%d" height="%.1f" fill="%s" opacity=".8"/>' % (y(b), W, y(a) - y(b), c)
    s += '<polyline points="%s" fill="none" stroke="var(--text)" stroke-width="2.500" stroke-linejoin="round"/>' % ' '.join('%.1f,%.1f' % (x(i), y(v)) for i, v in enumerate(pts))
    s += '<path d="M0 %dH%d" stroke="var(--text)" stroke-width="2"/>' % (B, W)
    return s, h, B
def workout(kind, dk=False):
    if kind == 'walk':
        name, ic, when, ld, usual = 'Walk', 'walk', '7:30 to 8:05 AM, 35 minutes', '3.4', '0.3 above your usual walk, 3.1'
        pts = [72, 88, 101, 106, 109, 104, 111, 108, 105, 110, 107, 98, 84]; ends = ('7:30', '8:05 AM')
        mins = [('Easy', '6 min', 17, '#fff', 'counts nothing'), ('Steady', '29 min', 83, 'var(--bandfill)', 'all of the Load'), ('Hard', '0 min', 0, PINK, '')]
        f = 'Mostly steady: mean 100 bpm, top 111.'
        made = 'Most minutes were steady. They make the 3.4, and the easy ones count nothing.'
        last = [('Mon, Jan 14', '3.1'), ('Sat, Jan 12', '3.6'), ('Thu, Jan 10', '2.8')]
        do = ('Nothing to change.', ['An easy walk like this fits every day, also on Rest.'], None)
        src = 'Load came from heart rate, which covered all 35 minutes.'
    else:
        name, ic, when, ld, usual = 'Push day', 'lift', '12:00 to 1:10 PM, 9 sets, 70 minutes', '%.1f' % PUSH, '0.4 above your usual Push day, %.1f' % (PUSH - .4)
        pts = [78, 96, 118, 104, 126, 108, 131, 112, 138, 115, 129, 110, 134, 113, 124, 102, 88]; ends = ('12:00', '1:10 PM')
        mins = [('Easy', '22 min', 31, '#fff', 'counts nothing'), ('Steady', '41 min', 59, 'var(--bandfill)', ''), ('Hard', '7 min', 10, PINK, 'counts the most')]
        f = 'Up and down with each set: mean 116 bpm, top 138.'
        made = 'Heart rate gave %.1f. Lifting added the rest, because heart rate undercounts lifting.' % PUSH_HEART
        last = [('Fri, Jan 11', '%.1f' % (PUSH - .3)), ('Tue, Jan 8', '%.1f' % (PUSH - .6)), ('Fri, Jan 4', '%.1f' % (PUSH - .3))]
        do = ('Food is what is left.', ['You have 40 g of protein to go today.'], 'Open the sets in Train')
        src = 'Load came from heart rate, which covered all 70 minutes, plus %g points for each minute of lifting.' % RULE['pointsPerLiftingMinute']
    s, h, B = hrline(pts)
    s += '<text x="0" y="%d" class="m">%s</text><text x="%d" y="%d" text-anchor="end" class="m">%s</text>' % (h - 6, ends[0], W, h - 6, ends[1])
    now = card('', '', '<div style="display:flex;align-items:center;gap:12px">%s<div><span class="d big">%s</span> <span class="u">Load</span></div></div><p class="nm" style="margin-top:10px">%s</p><p style="margin-top:4px">%s.</p>' % (icon(ic, 44, LIME if kind != 'walk' else None), ld, when, usual))
    heart = card('Heart rate', f, '<svg class="ch" aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block">%s</svg>' % (W, h, W, h, s)
                 + '<div class="leg"><span><i class="sw" style="background:var(--bandfill)"></i>steady</span><span><i class="sw" style="background:#FF9BDD"></i>hard</span></div>')
    how = card('What made %s' % ld, made, '<div class="stage" style="height:22px">%s</div>' % ''.join('<i style="width:%d%%;background:%s"></i>' % (p, c) for _, _, p, c, _ in mins if p)
               + ''.join('<div class="sum" style="padding:8px 0;align-items:center"><span style="display:flex;align-items:center;gap:8px"><i class="sw" style="background:%s"></i>%s%s</span><span class="nm">%s</span></div>' % (c, n, ', ' + w if w else '', t) for n, t, _, c, w in mins)
               + '<p class="note">%s</p>' % src)
    before = card('The last three', 'About the same each time.', sums(*[(d, v + ' Load') for d, v in last]))
    d = card('What you can do', do[0], ''.join('<p style="margin-top:8px">%s</p>' % t for t in do[1]) + (('<div style="margin-top:12px">%s</div>' % row('', do[2], '', CH, 'first')).replace('class="row first"', 'class="row first" style="border-top:2px solid var(--line);min-height:48px;padding:8px 0 0"') if do[2] else '')
             + '<p class="note">Today&rsquo;s Load is 12.6, inside your aim of 11.5 to 14.5.</p>')
    return scr(head(name) + now + heart + how + before + d, dk)

def gap(state, dk=False):
    """effort: no heart rate, so the effort score gives the Load. none: neither. unread: done in mTOR, not read yet."""
    name, ic = ('Push day', 'lift') if state == 'unread' else ('Walk', 'walk')
    ld, l1, l2 = {
        'effort': ('3.0', '7:30 to 8:05 AM, 35 minutes', '0.1 under your usual walk, 3.1.'),
        'none': ('&ndash;&ndash;', '7:30 to 8:05 AM, 35 minutes', 'No Load for this walk. That is not zero.'),
        'unread': ('&ndash;&ndash;', 'Done, 9 sets. Not read yet.', 'Its time and Load show once mTOR reads it from Apple Health.')}[state]
    now = card('', '', '<div style="display:flex;align-items:center;gap:12px">%s<div><span class="d big">%s</span> <span class="u">Load</span></div></div><p class="nm" style="margin-top:10px">%s</p><p style="margin-top:4px">%s</p>' % (icon(ic, 44, LIME if name != 'Walk' else None), ld, l1, l2))
    cards = ''
    if state == 'effort':
        cards = (card('Heart rate', 'No heart rate for this walk.', '<p>The watch may have been off.</p>')
                 + card('What made 3.0', 'Its effort score did.', '<p>3 of 10, for all 35 minutes.</p>')
                 + card('The last three', 'About the same each time.', sums(('Mon, Jan 14', '3.1 Load'), ('Sat, Jan 12', '3.6 Load'), ('Thu, Jan 10', '2.8 Load')))
                 + card('What you can do', 'Nothing to change.', '<p>Wear your watch on the walk, so heart rate can set its Load.</p>'))
    elif state == 'none':
        cards = (card('Heart rate', 'No heart rate and no effort score.', '<p>So there is nothing to work its Load out from.</p>')
                 + card('What you can do', 'Give it an effort score.', '<p>Set one in Apple&rsquo;s Fitness app. mTOR then gives the walk a Load.</p>'))
    else:
        cards = card('What you can do', 'See what you lifted.', row('', 'Open the sets in Train', '', CH, 'first'))
    return scr(head(name) + now + cards, dk)

# ---------- iPad mini, upright ----------
def ipad():
    p = reading(R['hrv'], 'parts')
    inner = p[0] + '<div class="cols" style="grid-template-columns:1fr 1fr"><div class="col">%s%s%s</div><div class="col">%s%s</div></div>' % (p[1], p[2], p[5], p[3], p[4])
    return '<div class="scr" style="width:744px;min-height:1133px"><div class="pad" style="padding:16px 28px 24px">%s</div>%s</div>' % (inner, tabs().replace('class="tabs"', 'class="tabs" style="justify-content:center;gap:34px"'))

# ---------- how a card says "tap me", and the way back ----------
def tapkit():
    tile = lambda cls, go: '<div style="width:171px">%s</div>' % mcell(*METRICS[0], go=go, cls=cls)
    one = lambda t, s, x: '<div><p class="cap" style="min-height:0"><b>%s</b>%s</p>%s</div>' % (t, s, x)
    fr = lambda x, dk=False: '<div class="scr%s" style="width:auto;padding:16px;border:2px solid #14102B;border-radius:22px">%s</div>' % (' dk' if dk else '', x)
    a = one('Opens a page', 'A small arrow in the corner.', fr(tile('', True)))
    b = one('While your finger is on it', 'It sinks into its shadow.', fr(tile('down', True)))
    c = one('In Dark', 'The same arrow. Pressed, it lightens.', fr('<div style="display:flex;gap:12px">%s%s</div>' % (tile('', True), tile('down', True)), True))
    d = one('Does not open anything', 'No arrow. Nothing on Today is left like this.', fr(tile('', False)))
    e = one('Rows', 'The arrow sits at the right end, as on &ldquo;This week&rdquo; today.', fr('<div class="card rows" style="width:358px">%s</div>' % row(icon('walk'), 'Walk', '7:30 to 8:05 AM', val('3.4', 'Load') + CH, 'first')))
    f = one('The three drawings', 'An arrow beside each name. The whole column is the button.', fr('<div class="cell" style="width:358px">%s</div>' % trio()))
    g = one('The way back', 'The round button at the top left, or a swipe from the left edge. The tab bar stays, with Today lit. Back returns to the same place on Today.',
            fr('<div style="width:358px">%s</div>' % head('Heart rate variability')))
    return '<div style="display:flex;flex-direction:column;gap:36px"><div class="bline">%s%s%s%s</div><div class="bline">%s%s%s</div></div>' % (a, b, c, d, e, f, g)

# ---------- what each number on the first board is ----------
LIST = [(1, 'Day arrows', 'Go one day back or forward.', 'Stays'), (2, 'Gear', 'Opens Settings.', 'Stays'),
        (3, 'Sleep', 'Nothing today.', 'New: Sleep'), (4, 'ATP', 'Opens ATP.', 'Stays, with the live number added'), (5, 'Load', 'Nothing today.', 'New: Load'),
        (6, 'The button in the message', 'Starts the workout, opens Foods, connects Apple Health or tries again. The words open nothing.', 'Stays'),
        (7, 'Sleep row', 'Nothing today.', 'New: Sleep, the same page as 3'), (8, 'A walk, or a workout from another app', 'Nothing today.', 'New: the workout page'),
        (9, 'A workout done in mTOR', 'Nothing today. While it is not done, the row opens it in Train.', 'New: the workout page, with a row to Train'),
        (10, 'Each health tile', 'Nothing today. That is the six in the picture and the four behind Edit.', 'New: one shared reading page'),
        (11, 'Edit', 'Chooses and orders the tiles.', 'Stays'), (12, 'This week', 'Opens the week, month and 6 months.', 'Stays'), (13, 'How ATP is worked out', 'Opens ATP, the same page as 4.', 'Stays')]
def tlist():
    return '<div class="list">%s</div>' % ''.join('<div class="it">%s<div><b>%s.</b> %s<br>%s</div></div>'
        % ('<span class="pin%s">%d</span>' % (' no' if lead.startswith('New') else '', n), name, now, '<span class="chip%s">%s</span>' % (' lime' if lead.startswith('New') else '', lead)) for n, name, now, lead in LIST)

# ---------- boards ----------
def cell(t, s, x, fr=True): return '<div><p class="cap"><b>%s</b>%s</p>%s</div>' % (t, s, '<div class="ph">%s</div>' % x if fr else x)
def board(t, s, cs): return '<div class="board"><h2>%s</h2><p>%s</p><div class="bline">%s</div></div>' % (t, s, ''.join(cs))
MADE = 'Made-up numbers.'
B = {
 '01-what-you-can-tap': board('Everything on Today you can tap', MADE + ' A solid number opens something today. A dashed number opens nothing today and gets a page.',
    [cell('Today, as it is now', 'Seven things open something. Six do not.', today(pins=True, go=False)), '<div><p class="cap"><b>What each one does</b>Lime marks a new page.</p>%s</div>' % tlist(),
     cell('Today, with the arrows', 'Everything with a number leads somewhere.', today()), cell('The same in Dark', 'The app is Light only today. Dark is a build of its own.', today(True))]),
 '02-tap-and-back': board('How a card says &ldquo;tap me&rdquo;, and the way back', MADE + ' One rule: a small arrow means it opens a page.', [tapkit()]),
 '03-reading': board('One page for every health tile', MADE + ' Five answers, always in this order: what it is now, is that normal for you, how it has moved, what moved it, what you can do.',
    [cell('Heart rate variability', 'The dashed box needs data mTOR does not have. It is not built.', reading(R['hrv'], new=True)), cell('The same in Dark', '', reading(R['hrv'], True))]),
 '04-six-readings': board('The other five tiles, in the same layout', MADE + ' Steps and Burn grow through the day, so they add a line for today against a usual day.',
    [cell(R[k]['name'], s, reading(R[k])) for k, s in (('rhr', 'Lower is the good side.'), ('breath', 'Near the usual is the good side.'), ('ontime', 'Below usual, so there is something to do.'), ('steps', 'A day total, so far.'), ('burn', 'Neither side is good.'))]),
 '05-atp': board('ATP: this morning and right now', MADE + ' The page that is built stays. New on it: the live number from the watch, the last 7 days, and arrows on the four bars.',
    [cell('ATP', 'Tor is the morning number. The live one is a plain number, so Tor is on the screen once.', atp()), cell('The same in Dark', '', atp(True)), cell('When it is not fresh', 'Over an hour old, from an earlier day, or none yet.', livestates())]),
 '06-sleep': board('Sleep: what made the number', MADE + ' Opens from the Sleep drawing and from the Sleep row in My day.',
    [cell('Sleep', 'Three parts add up to the score.', sleep()), cell('The same in Dark', '', sleep(True))]),
 '07-load': board('Load: what made the number', MADE + ' Opens from the Load heart.',
    [cell('Load', 'Today against the aim, then what made it.', loadpage()), cell('The same in Dark', '', loadpage(True))]),
 '08-workout': board('A row of My day', MADE + ' One page for a walk, a workout from another app and a workout done in mTOR.',
    [cell('A walk', '', workout('walk')), cell('A workout done in mTOR', 'One more row leads to its sets in Train.', workout('lift')), cell('The same in Dark', '', workout('lift', True))]),
 '09-no-reading': board('A day without a reading', MADE + ' The tile shows two dashes and still opens its page. The page says why, and what to do.',
    [cell('Today', 'No sleep was recorded, so ATP and four tiles are empty.', today(empty=('hrv', 'rhr', 'breath', 'ontime'), nosleep=True)), cell('The reading page', 'The usual and the days before still show.', reading(R['hrv'], state='none')),
     cell('The same in Dark', '', reading(R['hrv'], True, state='none')), cell('No usual yet', 'Fewer than 7 nights.', reading(R['hrv'], state='learning')), cell('Sleep, with no night', '', sleep(none=True))]),
 '10-ipad': board('iPad mini, upright', MADE + ' Two columns: now, normal and what to do on the left, the chart and what moved it on the right.', [cell("Heart rate variability", "744 wide. The page scrolls.", ipad())]),
 '11-three-more': board('Wrist temperature, VO2 max and weight', MADE + ' The same layout, without the cards a reading cannot fill. All three are behind Edit.',
    [cell('Wrist temperature', 'No &ldquo;What moved it&rdquo;. Inside the band Today never shows a notice.', reading(MORE['wrist'])), cell('VO2 max', 'No normal range, no week, no &ldquo;What moved it&rdquo;.', reading(MORE['vo2'])), cell('Weight', 'No range and no &ldquo;What moved it&rdquo;. The chart stays on Progress.', reading(MORE['weight']))]),
 '12-no-score': board('ATP, Load and a workout with something missing', MADE + ' Each page says what is missing and why, and keeps what it still knows.',
    [cell('ATP, no score', 'No bars. No live number.', atp(state='noscore')), cell('Load, no aim yet', 'Under 7 days of Load. With no ATP there is no aim either.', loadempty('yet')), cell('Load, no Load', 'Nothing measured today.', loadempty('none')),
     cell('No heart rate', 'The effort score sets the Load.', gap('effort')), cell('No Load', 'No heart rate and no effort score.', gap('none')), cell('Not read yet', 'Done in mTOR a moment ago.', gap('unread'))]),
}
os.makedirs(OUT, exist_ok=True)
for k, v in B.items():
    open(os.path.join(OUT, k + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:max-content">%s</div></body>' % (CSS, v))
