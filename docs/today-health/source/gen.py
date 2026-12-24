# mTOR, health-first redraw (Fable, Dec 24). Today is health only, food lives behind Foods, drawn with the cell shapes and icons.
# Light look. All numbers, meals and exercises are made up.
# From this folder: python3 gen.py, then mkdir -p pictures && node shot.cjs 2 (needs Playwright). Pictures land in pictures/; copy them one folder up.
# node audit.cjs lists every text size and contrast.
import math, os, sys
from base import ICONS, icon, INK, MUTED, VIOLET, LIME, AQUA, PINK, CORAL, SUN, VT, PT, ST, AT, PAGE, S

F = 'file://' + (sys.argv[1] if len(sys.argv) > 1 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'fonts'))) + '/'
LINE = '#E4DAFF'
CSS = '''
@font-face{font-family:'Bricolage Grotesque';font-weight:800;src:url(%sbricolage-grotesque-latin-800.woff2)}
@font-face{font-family:'DM Sans';font-weight:100 1000;src:url(%sdm-sans-latin-400.woff2)}
*{box-sizing:border-box}body{margin:0}
.scr{position:relative;overflow:hidden;width:390px;font-family:'DM Sans',system-ui,sans-serif;font-size:16px;line-height:1.35;color:#14102B;
 background:#FBF7FF radial-gradient(#E1D6F8 1.2px,transparent 1.4px) 0 0/18px 18px;display:flex;flex-direction:column}
.pad{padding:10px 16px 26px;display:flex;flex-direction:column;gap:16px;flex:1}
.d{font-family:'Bricolage Grotesque',system-ui,sans-serif;font-weight:800;letter-spacing:-.02em;line-height:1.05}
.mu{color:#4A4563}.nm{font-weight:700}.u{font-size:14px;font-weight:500;font-family:'DM Sans'}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px}
.top .d{font-size:40px}
.card{position:relative;background:#fff;border:2px solid #14102B;border-radius:20px;box-shadow:4px 4px 0 #14102B;padding:6px 16px}
.card.p{padding:16px}
.h{font-family:'Bricolage Grotesque';font-weight:800;font-size:20px;letter-spacing:-.01em;display:flex;align-items:center;justify-content:space-between;min-height:44px}
.h a{font-family:'DM Sans';font-size:16px;font-weight:700;text-decoration:underline;text-underline-offset:3px;letter-spacing:0}
.row{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 0;border-top:2px solid #E4DAFF}
.row:first-child,.row.first{border-top:0}
.row.todo{border-top:2px dashed #14102B}
.row .g{flex:1;min-width:0}
.val{text-align:right;white-space:nowrap}.val .d{font-size:22px}
.chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:999px;border:2px solid #14102B;font-size:14px;font-weight:700;background:#fff;white-space:nowrap}
.pill{height:44px;padding:0 18px;border-radius:999px;border:2px solid #14102B;box-shadow:3px 3px 0 #14102B;background:#fff;font-weight:700;font-size:16px;display:inline-flex;align-items:center;justify-content:center;gap:8px;flex:none;color:#14102B}
.pill.full{width:100%%;height:52px}
.lime{background:#C6F432 !important}
.rb{position:relative;width:44px;height:44px;border-radius:999px;border:2px solid #14102B;box-shadow:3px 3px 0 #14102B;background:#fff;display:flex;align-items:center;justify-content:center;flex:none}
.badge{position:absolute;top:-8px;right:-8px;min-width:22px;height:22px;border-radius:11px;background:#FFC736;border:2px solid #14102B;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center}
/* the cell: Today's violet card, with a dotted membrane just inside its wall */
.cell{position:relative;background:#5B2EFF;color:#fff;border:2px solid #14102B;border-radius:34px 28px 36px 30px/30px 36px 28px 34px;box-shadow:5px 5px 0 #14102B;padding:22px 20px 22px}
.cell:before{content:"";position:absolute;inset:6px;border:2.5px dotted rgba(255,255,255,.6);border-radius:28px 23px 30px 25px/25px 30px 23px 28px;pointer-events:none}
.dials{display:flex;justify-content:space-between;text-align:center}
.dials .n{font-weight:700;margin-top:6px}
.msg{font-size:28px;text-wrap:balance}
.tabs{display:flex;align-items:flex-start;justify-content:space-around;background:#fff;border-top:2px solid #14102B;padding:8px 6px 12px;flex:none}
.tab{display:flex;flex-direction:column;align-items:center;gap:3px;width:60px;font-size:12px;font-weight:500}
.tab .ic{width:48px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center}
.tab.on .ic{background:#14102B}.tab.on{font-weight:700}
.plus{position:relative;width:58px;height:58px;margin-top:-24px;border-radius:50%%;background:#C6F432;border:2px solid #14102B;box-shadow:3px 3px 0 #14102B;display:flex;align-items:center;justify-content:center;flex:none}
.plus:before{content:"";position:absolute;inset:5px;border-radius:50%%;border:2px dotted #14102B}
/* metric cells */
.cells{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mc{background:#fff;border:2px solid #14102B;border-radius:20px;box-shadow:3px 3px 0 #14102B;padding:12px;display:flex;flex-direction:column;gap:8px;min-width:0}
.mc .t{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700;line-height:1.2}
.mc .d{font-size:28px}
.seg{display:flex;border:2px solid #14102B;border-radius:999px;overflow:hidden;background:#fff}
.seg span{flex:1;height:44px;display:flex;align-items:center;justify-content:center;font-weight:700}
.seg .on{background:#14102B;color:#fff}
.field{height:48px;border:2px solid #14102B;border-radius:14px;background:#fff;display:flex;align-items:center;padding:0 14px;gap:10px;color:#4A4563}
.num{height:56px;min-width:84px;border:2px solid #14102B;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center;font-family:'Bricolage Grotesque';font-weight:800;font-size:28px}
.fib{display:flex;gap:5px}.fib i{flex:1;height:16px;border-radius:6px;border:2px solid #14102B;background:repeating-linear-gradient(105deg,#C6F432 0 5px,#14102B 5px 6.5px)}
.fib i.no{background:#fff;border-style:dashed}
.mito{height:20px;border:2px solid #14102B;border-radius:10px;background:#fff;overflow:hidden}.mito i{display:block;height:100%%;border-right:2px solid #14102B;background:repeating-linear-gradient(115deg,#3DDBCB 0 7px,#14102B 7px 8.5px)}
.beads{display:flex;justify-content:space-between;align-items:center;position:relative}
.beads:before{content:"";position:absolute;left:4px;right:4px;top:50%%;height:2px;background:#14102B;margin-top:-1px}
.beads i{position:relative;width:15px;height:15px;border-radius:50%%;border:2px solid #14102B;background:#C6F432}.beads i.no{background:#fff;border-style:dashed}
.dish{width:36px;height:36px;border-radius:50%%;border:2px solid #14102B;background:#fff;position:relative;overflow:hidden;margin:0 auto}
.dish i{position:absolute;left:0;right:0;bottom:0;background:#C6F432;border-top:2px solid #14102B}
.dish.no{border-style:dashed}
.days{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;gap:2px}
.bar{position:relative;height:20px;border:2px solid #14102B;border-radius:10px;background:#fff;margin:8px 0 6px}
.bar i{position:absolute;left:-2px;top:-2px;bottom:-2px;border:2px solid #14102B;border-radius:10px}
.bar b{position:absolute;top:-7px;bottom:-7px;border:2px dashed #14102B;border-radius:8px}
.sheet{background:#FBF7FF;border-top:2px solid #14102B;border-radius:28px 28px 0 0;padding:10px 16px 28px;display:flex;flex-direction:column;gap:14px;flex:1}
.grab{width:44px;height:5px;border-radius:3px;background:#14102B;opacity:.35;margin:0 auto 2px}
.dim{background:#14102B;opacity:.55;height:120px;flex:none}
/* boards */
.board{background:#EDE6FA;padding:44px 48px 56px;width:max-content;font-family:'DM Sans';color:#14102B}
.board h2{font-family:'Bricolage Grotesque';font-weight:800;font-size:40px;letter-spacing:-.02em;margin:0 0 6px}
.board>p{font-size:20px;margin:0 0 30px;max-width:1200px;color:#4A4563}
.line{display:flex;gap:44px;align-items:flex-start}
.cap{font-size:18px;line-height:1.35;margin:0 0 12px;min-height:52px;max-width:420px}.cap b{display:block;font-size:20px}
.ph{border:2px solid #14102B;border-radius:28px;overflow:hidden;width:max-content}
/* watch */
.w{width:211px;height:257px;border-radius:44px;background:#FBF7FF;position:relative;overflow:hidden;font-family:'DM Sans';font-size:16px;line-height:1.25;color:#14102B;padding:12px 14px 12px;display:flex;flex-direction:column;gap:6px}
.wz{zoom:1.7;border:6px solid #2a2a2e;border-radius:50px;width:max-content}
.wtop{display:flex;justify-content:space-between;font-size:14px;font-weight:500;padding:0 8px;color:#4A4563}.wtop b{color:#14102B;font-weight:700}
.wb{height:44px;border-radius:22px;border:2px solid #14102B;background:#fff;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;box-shadow:2px 2px 0 #14102B;flex:1}
/* wide */
.wide{width:auto}.wide .tabs{justify-content:center;gap:34px}
.cols{display:grid;gap:20px;align-items:start}.col{display:flex;flex-direction:column;gap:16px;min-width:0}
.nav{display:flex;align-items:center;gap:8px;background:#fff;border-bottom:2px solid #14102B;padding:10px 28px}
.nav .it{height:44px;padding:0 16px;border-radius:999px;display:flex;align-items:center;gap:8px;font-weight:700}
.nav .it.on{background:#14102B;color:#fff}
''' % (F, F)

# ---------- small drawings ----------
def svg(body, sz=22, st=INK, sw=2, vb=24, fill='none'):
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" fill="%s" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round" style="flex:none">%s</svg>' % (sz, sz, vb, vb, fill, st, sw, body)
CH = svg('<path d="M9 5l7 7-7 7"/>', 18, sw=3)
BACK = svg('<path d="M15 5l-7 7 7 7"/>', 18, sw=3)
GEAR = svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>')
MORE = svg('<circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/>', fill=INK, sw=0)
PEN = svg('<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>', 18)
X = svg('<path d="M6 6l12 12M18 6L6 18"/>', 18, sw=3)
SEARCH = svg('<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>', 20)
def tick(sz=18): return svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', sz, sw=3.5)
def up(c): return '<svg aria-hidden="true" width="12" height="10" viewBox="0 0 12 10"><path d="M1 9L6 1l5 8z" fill="%s" stroke="#14102B" stroke-width="1.500" stroke-linejoin="round"/></svg>' % c
def down(c): return '<svg aria-hidden="true" width="12" height="10" viewBox="0 0 12 10"><path d="M1 1l5 8 5-8z" fill="%s" stroke="#14102B" stroke-width="1.500" stroke-linejoin="round"/></svg>' % c
rb = lambda x, badge='': '<div class="rb">%s%s</div>' % (x, '<span class="badge">%s</span>' % badge if badge else '')

# one more icon in the same hand: weight as a petri dish on a scale line
ICONS['weight'] = ('Weight', 'A petri dish, seen from above, with one colony', PT,
    '<circle cx="16" cy="15" r="11" fill="#fff" %s></circle><circle cx="16" cy="15" r="7.500" fill="#E4DAFF" %s></circle><circle cx="18.500" cy="13" r="2.200" fill="#FF9BDD" %s></circle><path d="M8 29.500h16" fill="none" %s></path>' % (S, S, S, S))
ICONS['paste'] = ('Paste a meal', 'A lab clipboard', AT,
    '<rect x="6" y="6" width="20" height="23" rx="4" fill="#fff" %s></rect><rect x="11" y="3" width="10" height="6" rx="3" fill="#3DDBCB" %s></rect><path d="M11 15h10M11 20h10M11 25h6" fill="none" %s></path>' % (S, S, S))
ICONS['copy'] = ('Copy last day', 'A cell dividing in two', AT,
    '<circle cx="11" cy="16" r="8" fill="#C6F432" %s></circle><circle cx="21" cy="16" r="8" fill="#C6F432" %s></circle><circle cx="10" cy="16" r="2" fill="#14102B"></circle><circle cx="22" cy="16" r="2" fill="#14102B"></circle>' % (S, S))
ICONS['week'] = ('This week', 'Seven dishes in a rack', VT,
    '<path d="M3 24h26" fill="none" %s></path><circle cx="8" cy="15" r="4" fill="#C6F432" %s></circle><circle cx="16" cy="15" r="4" fill="#C6F432" %s></circle><circle cx="24" cy="15" r="4" fill="#fff" %s></circle>' % (S, S, S, S))

def tor(mood, sz=64):
    """Tor, the cell. awake, proud (after training) or asleep."""
    fill = {'awake': LIME, 'proud': LIME, 'asleep': VT}[mood]
    st = 'stroke="#14102B" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"'
    arms = ''
    if mood == 'proud':
        arms = '<path d="M11 36c-7 1-9-6-5-11M53 36c7 1 9-6 5-11" fill="none" %s></path><circle cx="6" cy="23" r="3.500" fill="#C6F432" %s></circle><circle cx="58" cy="23" r="3.500" fill="#C6F432" %s></circle>' % (st, st, st)
    body = '<path d="M32 9c12 0 21 8 22 20s-6 24-21 24S10 45 10 31 20 9 32 9z" fill="%s" %s></path>' % (fill, st)
    nuc = '<circle cx="42" cy="21" r="3" fill="#fff" %s></circle>' % st
    if mood == 'asleep':
        face = '<path d="M21 31q3 3 6 0M35 31q3 3 6 0M29 39q2 1.500 4 0" fill="none" %s></path><path d="M47 4h7l-7 7h7" fill="none" %s></path>' % (st, st)
        nuc = ''
    elif mood == 'proud':
        face = '<path d="M21 31q3-4 6 0M35 31q3-4 6 0" fill="none" %s></path><path d="M25 38q6 7 12 0z" fill="#14102B" %s></path>' % (st, st)
    else:
        face = '<circle cx="24" cy="30" r="2.600" fill="#14102B"></circle><circle cx="38" cy="30" r="2.600" fill="#14102B"></circle><path d="M26 38q5 4 10 0" fill="none" %s></path>' % st
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 64 60" style="flex:none">%s%s%s%s</svg>' % (sz, round(sz * 60 / 64), arms, body, nuc, face)

def ring(size, frac, fill, num, ns, unit='', aim=None, numcol='#fff', track=VT, sw=10):
    """A score circle. aim=(lo,hi) on 0..10 draws today's aim as a lime bracket outside the ring."""
    r = size / 2 - sw / 2 - 10; c = 2 * math.pi * r; cx = size / 2
    s = '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="#14102B" stroke-width="%d"/>' % (cx, cx, r, sw + 4)
    s += '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d"/>' % (cx, cx, r, track, sw)
    s += '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d" stroke-dasharray="%.1f %.1f"/>' % (cx, cx, r, fill, sw, c * frac, c)
    if aim:
        R = r + sw / 2 + 6.5; C = 2 * math.pi * R; a, b = aim[0] / 10, aim[1] / 10
        for col, w in ((INK, 8), (LIME, 4)):
            s += '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d" stroke-linecap="round" stroke-dasharray="%.1f %.1f" stroke-dashoffset="%.1f"/>' % (cx, cx, R, col, w, C * (b - a), C, -C * a)
    u = '<span class="u" style="font-size:14px;font-weight:700;margin-left:1px">%s</span>' % unit if unit else ''
    return ('<div style="position:relative;width:%dpx;height:%dpx;flex:none;margin:0 auto"><svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block;transform:rotate(-90deg)">%s</svg>'
            '<div class="d" style="position:absolute;inset:0;display:flex;align-items:baseline;justify-content:center;padding-top:%dpx;font-size:%dpx;color:%s">%s%s</div></div>') % (size, size, size, size, size, size, s, round(size / 2 - ns * .62), ns, numcol, num, u)

def dials(load, sz=108, ns=28, col='#fff'):
    one = lambda d, n, sub: '<div style="flex:1">%s<div class="n">%s</div><div>%s</div></div>' % (d, n, sub)
    return ('<div class="dials" style="color:%s">' % col + one(ring(sz, .84, PINK, '84', ns, '%', numcol=col), 'Sleep', '7:42 h')
            + one(ring(sz, .72, LIME, '72', ns, '%', numcol=col), 'Ready', 'Go')
            + one(ring(sz, load / 10, PINK, '%.1f' % load, ns, aim=(6, 8), numcol=col), 'Load', 'aim 6 to 8') + '</div>')

TABIC = {
 'Today': '<circle cx="12" cy="12" r="8.500"/><circle cx="10.500" cy="11" r="2.600"/><circle cx="16" cy="15.500" r=".600"/>',
 'Foods': '<path d="M9 3h6M10 3v6l-5 9.500A1.700 1.700 0 0 0 6.500 21h11a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.500 15h9"/>',
 'Train': '<circle cx="5.500" cy="12" r="3.500"/><circle cx="18.500" cy="12" r="3.500"/><path d="M9 12h6"/>',
 'Progress': '<path d="M9 3c0 4.500 6 4.500 6 9s-6 4.500-6 9M15 3c0 4.500-6 4.500-6 9s6 4.500 6 9M10.500 7.500h3M10.500 16.500h3"/>'}
PLUS = '<div class="plus" aria-label="Add">%s</div>' % svg('<path d="M12 5v14M5 12h14"/>', 24, sw=3)
def tabs(cur, names=('Today', 'Foods', '+', 'Train', 'Progress')):
    o = '<div class="tabs">'
    for n in names:
        if n == '+': o += PLUS; continue
        on = n == cur
        o += '<div class="tab%s"><div class="ic">%s</div>%s</div>' % (' on' if on else '', svg(TABIC[n], 22, st='#fff' if on else INK), n)
    return o + '</div>'

def top(title, sub, right=''):
    return '<div class="top"><div><div class="d">%s</div><div class="mu">%s</div></div><div style="display:flex;gap:10px">%s</div></div>' % (title, sub, right)
def row(ic, name, sub, right='', cls=''):
    return '<div class="row %s">%s<div class="g"><div class="nm">%s</div>%s</div>%s</div>' % (cls, ic, name, '<div class="mu">%s</div>' % sub if sub else '', right)
def val(n, u): return '<div class="val"><span class="d">%s</span> <span class="u">%s</span></div>' % (n, u)
def link(ic, name, sub=''): return row(ic, name, sub, CH)
def scr(inner, tab=None, cls='', style=''): return '<div class="scr %s" style="%s"><div class="pad">%s</div>%s</div>' % (cls, style, inner, tabs(tab) if tab else '')

# ---------- Today: health only ----------
def cellcard(load, mood, msg, sub, btn, wide=False):
    b = '<div class="pill lime full" style="margin-top:16px">%s</div>' % btn if btn else ''
    m = '<div style="display:flex;align-items:center;gap:12px"><div class="g" style="flex:1"><div class="d msg">%s</div></div>%s</div><div style="margin-top:8px">%s</div>%s' % (msg, tor(mood, 60), sub, b)
    if wide: return '<div class="cell" style="display:grid;grid-template-columns:300px 1fr;gap:28px;align-items:center;padding:26px 28px">%s<div>%s</div></div>' % (dials(load, 100, 26), m.replace('class="d msg"', 'class="d msg" style="font-size:26px"'))
    return '<div class="cell">%s<div style="margin-top:18px">%s</div></div>' % (dials(load), m)

def myday(state):
    r = row(icon('sleep'), 'Sleep', '11:05 PM to 6:47 AM', val('7:42', 'h'))
    r += row(icon('walk'), 'Walk', '7:30 to 8:05 AM', val('1.2', 'Load'))
    if state == 'morning': r += row(icon('lift', bg='#fff'), 'Push day', 'Planned, 9 sets', '<span class="chip">Not done yet</span>', 'todo')
    else: r += row(icon('lift'), 'Push day', '9 sets, 70 minutes', val('5.1', 'Load'))
    return '<div><div class="h">My day</div><div class="card">%s</div></div>' % r

METRICS = [('hrv', 'Heart rate variability', '62', 'ms', 'up', '4 above usual', LIME), ('rhr', 'Resting heart rate', '51', 'bpm', 'down', '1 below usual', LIME),
           ('breath', 'Breathing rate', '14.1', 'a minute', '', 'Same as usual', '#fff'), ('ontime', 'Sleep on time', '78', '%', 'down', '3 below usual', SUN),
           ('steps', 'Steps', '8,420', 'so far', 'down', '680 below usual', SUN), ('burn', 'Burn', '2,710', 'kcal', 'up', '70 above usual', '#fff')]
def mcell(k, name, n, u, d, words, bg):
    a = up(INK) if d == 'up' else down(INK) if d == 'down' else ''
    return '<div class="mc"><div class="t">%s<span>%s</span></div><div><span class="d">%s</span> <span class="u">%s</span></div><div><span class="chip" style="background:%s">%s%s</span></div></div>' % (icon(k, 40), name, n, u, bg, a, words)
def cells(cols=2, n=6):
    return '<div><div class="h">Health today<a>Edit</a></div><div class="cells" style="grid-template-columns:repeat(%d,1fr)">%s</div></div>' % (cols, ''.join(mcell(*m) for m in METRICS[:n]))
MORELINKS = '<div class="card">%s%s</div>' % (link(icon('week'), 'This week', 'Day by day'), link(icon('ready', bg=VT), 'How Ready is worked out'))

STATES = {
 'morning': (1.2, 'awake', 'Ready is 72.<br>Push day fits.', 'That is 9 above your usual.', 'Start workout'),
 'after': (6.3, 'proud', 'Push day is done.<br>Load is on aim.', 'You have 40 g of protein to go.', 'Open Foods'),
 'evening': (6.6, 'asleep', 'Asleep by 10:50<br>gets you 7:45.', 'Training and food are done for today.', None)}
TODAYTOP = top('Today', 'Tue, Jan 15', rb(BACK) + rb(GEAR, '2'))
def today(state):
    return scr(TODAYTOP + cellcard(*STATES[state]) + myday(state) + cells() + MORELINKS, 'Today')

# ---------- Foods: everything about food ----------
def beads(done, total=16): return '<div class="beads">%s</div>' % ''.join('<i%s></i>' % ('' if i < done else ' class="no"') for i in range(total))
LEFT = ('<div class="card p"><div><span class="d" style="font-size:40px">1,172</span> <span class="nm">kcal left</span></div><div class="mito" style="margin:10px 0 6px"><i style="width:55%"></i></div><div class="mu">1,428 of 2,600 kcal eaten</div>'
        '<div style="border-top:2px solid #E4DAFF;margin:14px 0 12px"></div>'
        '<div><span class="d" style="font-size:40px">40</span> <span class="nm">g protein left</span></div><div style="margin:12px 0 8px">' + beads(12) + '</div><div class="mu">120 of 160 g eaten. One bead is 10 g.</div>'
        '<div class="row" style="margin-top:12px;min-height:48px;padding:6px 0 0"><div class="g nm">Carbs and fat</div>' + CH + '</div></div>')
def meal(name, sub, kcal=None, add=False):
    return row(icon('eat', 40), name, sub, ('<div class="pill lime">Add</div>' if add else val(kcal, 'kcal') + CH))
MEALS = '<div><div class="h">Today&rsquo;s meals</div><div class="card">%s</div></div>' % (meal('Breakfast', 'Oats bowl', '399') + meal('Lunch', 'Chicken and rice', '651') + meal('Snacks', 'Yogurt', '378') + meal('Dinner', 'Usually beef and pasta', add=True))
def fit(n, s): return row('', n, s, '<div class="pill">Add</div>')
FITS = '<div><div class="h">Fits what is left</div><div class="card">%s</div></div>' % (fit('Beef and pasta', '1,125 kcal, 40 g protein') + fit('Chicken and rice', '651 kcal, 76 g protein') + fit('Yogurt', '378 kcal, 41 g protein'))
QUICK = '<div class="card">%s%s</div>' % (link(icon('paste', 40), 'Paste a meal'), link(icon('copy', 40), 'Copy last day'))
SEG = '<div class="seg"><span class="on">Today</span><span>Saved foods</span></div>'
FOODS = scr(top('Foods', 'Tue, Jan 15', rb(BACK)) + SEG + LEFT + MEALS + FITS + QUICK, 'Foods')
PLUSSHEET = ('<div class="scr"><div class="dim"></div><div class="sheet" style="margin-top:-26px;position:relative"><div class="grab"></div>'
  + '<div class="top"><div><div class="d" style="font-size:28px">Add</div></div>' + rb(X) + '</div>'
  + '<div class="field">' + SEARCH + 'Search your foods</div>'
  + '<div class="card">%s%s%s%s</div>' % (link(icon('eat', 40), 'Food for dinner', '1,172 kcal and 40 g protein left'), link(icon('paste', 40), 'Paste a meal'), link(icon('copy', 40), 'Copy last day'), link(icon('weight', 40), 'Weight', 'Last: 182.4 lb, yesterday'))
  + '</div></div>')

# ---------- Train ----------
def fib(done, total): return '<div class="fib">%s</div>' % ''.join('<i%s></i>' % ('' if i < done else ' class="no"') for i in range(total))
NOTE = '<div style="display:flex;gap:8px;align-items:flex-start;margin:10px 0 4px">%s<div><span class="nm">Your note.</span> Elbows in. Seat at 4.</div></div>' % PEN
OPEN = ('<div class="card p"><div class="top"><div class="d" style="font-size:24px">Wobble press</div>' + rb(MORE) + '</div>' + NOTE
  + '<div class="mu">Last time: 40 lb, 11, 11 and 12 reps</div>'
  + '<div class="row first" style="margin-top:8px;border-top:2px solid #E4DAFF"><div class="g"><div class="nm">Set 1</div></div>' + val('45', 'lb') + '<span class="nm">&times;</span>' + val('7', 'reps')
  + '<span class="rb lime" style="width:32px;height:32px;box-shadow:none" aria-label="Done">' + tick(16) + '</span></div>'
  + '<div style="border-top:2px solid #E4DAFF;padding:14px 0 16px"><div class="nm" style="margin-bottom:10px">Set 2, now</div><div style="display:flex;align-items:center;gap:8px"><div class="num" style="flex:1">45</div><span class="u">lb</span><span class="nm" style="margin:0 2px">&times;</span><div class="num" style="flex:1">7</div><span class="u">reps</span></div>'
  + '<div class="pill lime full" style="margin-top:14px">Done, start rest</div></div>'
  + '<div class="row todo"><div class="g"><div class="nm">Set 3</div></div>' + val('45', 'lb') + '<span class="nm">&times;</span>' + val('7', 'reps') + '<span class="rb" style="width:32px;height:32px;box-shadow:none;border-style:dashed"></span></div></div>')
REST = '<div class="card">%s%s</div>' % (link('', 'Teapot row', '3 sets of 10, 60 lb'), link('', 'Kettle raise', '3 sets of 12, 15 lb'))
TRAIN = scr(top('Push day', '1 of 9 sets done', rb(MORE)) + fib(1, 9) + OPEN + '<div><div class="h">Next</div>' + REST + '</div>', 'Train')
def act(n, s='', r=None): return row('', n, s, r if r is not None else CH)
EXSHEET = ('<div class="scr"><div class="dim"></div><div class="sheet" style="margin-top:-26px;position:relative"><div class="grab"></div>'
  + '<div class="top"><div><div class="d" style="font-size:28px">Wobble press</div></div>' + rb(X) + '</div>'
  + '<div><div class="h">Your note</div><div class="card p" style="box-shadow:none"><div>Elbows in. Seat at 4.</div></div><div class="mu" style="margin-top:8px">Stays with this exercise. Shows on your watch.</div></div>'
  + '<div class="card">' + act('Swap for another exercise') + act('Skip it today') + act('Add a set') + act('Remove a set') + act('Rest time', '', val('1:45', 'min') + CH) + act('Move up or down') + act('How to do it') + '</div></div></div>')

# ---------- Progress ----------
def dish(pct, lab, no=False):
    return '<div><div class="dish%s">%s</div><div class="u" style="margin-top:4px">%s</div></div>' % (' no' if no else '', '<i style="height:%d%%"></i>' % pct if pct else '', lab)
WEEK = ('<div class="card p"><div class="d" style="font-size:24px">4 full days out of 4</div><div class="mu" style="margin:4px 0 14px">A dish fills as you eat toward the day&rsquo;s target.</div><div class="days">'
  + dish(100, 'Mon') + dish(100, 'Tue') + dish(100, 'Wed') + dish(100, 'Thu') + dish(55, 'Fri') + dish(0, 'Sat', True) + dish(0, 'Sun', True) + '</div></div>')
MUS = [('Chest', 8, 10, 16, 'Mon'), ('Back', 12, 10, 16, 'Tue'), ('Shoulders', 6, 8, 14, 'Mon'), ('Legs', 14, 10, 16, 'Wed'), ('Arms', 17, 8, 14, 'Tue'), ('Calves', 6, 6, 10, 'Wed'), ('Core', 8, 6, 12, 'Thu')]
def mrow(n, sets, lo, hi, last, full=True, first=False):
    st, col, words = ('Short', SUN, 'Short by %d.' % (lo - sets)) if sets < lo else ('High', CORAL, '%d over.' % (sets - hi)) if sets > hi else ('On target', LIME, '')
    sc = 100 / 20
    chipc = '<span class="chip" style="background:%s">%s</span>' % (col, st)
    under = '<div class="mu">%s Last trained %s.</div>' % (words, last) if full else ''
    return ('<div style="padding:12px 0;border-top:%s"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><div><span class="nm">%s</span>&ensp;%d sets, aim %d to %d</div>%s</div>'
            '<div class="bar"><b style="left:%.0f%%;width:%.0f%%"></b><i style="width:calc(%.0f%% + 2px);background:%s"></i></div>%s</div>') % ('0' if first else '2px solid #E4DAFF', n, sets, lo, hi, chipc, lo * sc, (hi - lo) * sc, sets * sc, col, under)
MUSCARD = ('<div class="card p" style="padding-bottom:6px"><div class="d" style="font-size:24px">2 muscles are short</div><div class="mu" style="margin:4px 0 4px">Sets this week. The dashed box is your aim.</div>'
  + ''.join(mrow(*m, full=False, first=i == 0) for i, m in enumerate(MUS[:3])) + '<div class="row" style="min-height:48px;padding:6px 0"><div class="g nm">All 7 muscles</div>' + CH + '</div></div>')
def spark(pts, col):
    w, h = 76, 30; lo, hi = min(pts), max(pts)
    xy = ' '.join('%.1f,%.1f' % (3 + i * (w - 10) / (len(pts) - 1), h - 4 - (p - lo) / (hi - lo or 1) * (h - 8)) for i, p in enumerate(pts))
    lx, ly = xy.split(' ')[-1].split(',')
    return '<svg aria-hidden="true" width="%d" height="%d" style="flex:none"><polyline points="%s" fill="none" stroke="#14102B" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="%s" cy="%s" r="4" fill="%s" stroke="#14102B" stroke-width="2"/></svg>' % (w, h, xy, lx, ly, col)
def trend(k, n, s, pts, col): return row(icon(k, 40), n, s, spark(pts, col) + CH)
LINES = '<div><div class="h">Last 28 days</div><div class="card">%s</div></div>' % (
    trend('weight', 'Weight 182.5 lb', 'Down 2.1 lb', [185, 184.4, 184.1, 183.2, 183.3, 182.5], PINK) + trend('eat', 'Food 2,560 kcal', 'A day, on target', [2500, 2620, 2540, 2580, 2530, 2560], AQUA)
    + trend('ready', 'Ready 68%', '3 above last month', [62, 66, 64, 70, 67, 68], LIME) + trend('lift', 'Wobble press 45 lb', 'Up 10 lb', [35, 35, 40, 40, 45, 45], LIME))
PROG = scr(top('Progress', 'Week of Jan 14') + '<div><div class="h">This week</div>' + WEEK + '</div><div><div class="h">Sets per muscle</div>' + MUSCARD + '</div>' + LINES, 'Progress')
MUSCLES = scr('<div class="top"><div style="display:flex;align-items:center;gap:12px">' + rb(BACK) + '<div><div class="d" style="font-size:28px">Sets per muscle</div><div class="mu">This week, Mon to Sun</div></div></div></div>'
  + '<div class="card" style="padding:4px 16px">' + ''.join(mrow(*m, first=i == 0) for i, m in enumerate(MUS)) + '</div><div class="mu">Aims come from your program. A set counts once it is ticked.</div>', 'Progress')

# ---------- Watch (light) ----------
def w(inner): return '<div class="wz"><div class="w">%s</div></div>' % inner
WSET = w('<div class="wtop"><b>Set 2 of 3</b><span>5:24</span></div><div class="nm" style="font-size:17px">Wobble press</div>'
  '<div style="display:flex;gap:6px;align-items:flex-start">' + PEN + '<div>Elbows in. Seat at 4.</div></div>'
  '<div style="flex:1;display:flex;align-items:center;gap:6px"><span class="d" style="font-size:34px">45</span><span class="u">lb</span><span class="nm">&times;</span><span class="d" style="font-size:34px">7</span><span class="u">reps</span></div>'
  '<div style="display:flex;gap:8px"><div class="wb">Workout</div><div class="wb lime">Done</div></div>')
WNOTE = w('<div class="wtop"><b>Note</b><span>5:24</span></div><div class="nm" style="font-size:17px">Wobble press</div>'
  '<div style="flex:1">Elbows in. Seat at 4. Slow on the way down.</div><div class="mu" style="font-size:14px">Change it on the iPhone.</div>'
  '<div style="display:flex"><div class="wb">Back to set</div></div>')
WBODY = w('<div class="wtop"><b>Body</b><span>5:24</span></div>'
  '<div style="display:flex;align-items:center;gap:8px;flex:1">' + ring(112, .12, PINK, '1.2', 30, aim=(6, 8), numcol=INK)
  + '<div style="flex:1"><div class="mu" style="font-size:14px">Sleep</div><div><span class="d" style="font-size:22px">84</span><span class="u">%</span></div><div class="mu" style="font-size:14px;margin-top:6px">Ready</div><div><span class="d" style="font-size:22px">72</span><span class="u">%</span></div></div></div>'
  '<div><span class="nm">Load 1.2.</span> Aim 6 to 8.</div><div style="display:flex"><div class="wb lime">Start Push day</div></div>')

# ---------- Wide: iPad and computer ----------
def frame(inner, w_, h, tab=None, nav=None):
    head = ''
    if nav:
        items = ''.join('<div class="it%s">%s%s</div>' % (' on' if n == nav else '', svg(TABIC[n], 20, st='#fff' if n == nav else INK), n) for n in ('Foods', 'Train', 'Progress'))
        head = '<div class="nav"><div class="d" style="font-size:24px;margin-right:18px">mTOR</div>%s<div style="flex:1"></div><div class="pill lime">%s Add</div>%s</div>' % (items, svg('<path d="M12 5v14M5 12h14"/>', 18, sw=3), rb(GEAR))
    return '<div class="scr wide" style="width:%dpx;height:%dpx">%s<div class="pad" style="padding:%s">%s</div>%s</div>' % (w_, h, head, '16px 28px 24px', inner, tabs(tab) if tab else '')
ST = STATES['after']
IPAD = frame(TODAYTOP + cellcard(*ST, wide=True) + '<div class="cols" style="grid-template-columns:292px 1fr"><div class="col">' + myday('after') + MORELINKS + '</div><div class="col">' + cells(2) + '</div></div>', 744, 1133, 'Today')
IPADL = frame(TODAYTOP + '<div class="cols" style="grid-template-columns:380px 300px 1fr"><div class="col">' + cellcard(*ST) + '</div><div class="col">' + myday('after') + MORELINKS + '</div><div class="col">' + cells(2) + '</div></div>', 1133, 744, 'Today')
WEBFOODS = top('Foods', 'Tue, Jan 15', '<div style="width:300px">' + SEG + '</div>') + '<div class="cols" style="grid-template-columns:1fr 1fr 1fr"><div class="col"><div class="h">Left today</div>' + LEFT + '</div><div class="col">' + MEALS + '</div><div class="col">' + FITS + QUICK + '</div></div>'
PC = frame(WEBFOODS, 1280, 800, nav='Foods')
BIG = '<div class="scr wide" style="width:2560px;height:1440px"><div style="zoom:1.6;display:flex;flex-direction:column;flex:1">%s</div></div>' % frame('<div style="max-width:1240px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:16px">' + WEBFOODS + '</div>', 1600, 900, nav='Foods').replace('class="scr wide"', 'class="scr wide" data-in="1"')

# ---------- The kit: cells and icons ----------
def kit():
    tors = ''.join('<div style="text-align:center">%s<div class="nm" style="margin-top:6px">%s</div><div class="mu">%s</div></div>' % (tor(m, 84), n, s) for m, n, s in (('awake', 'Awake', 'Ready to train'), ('proud', 'Proud', 'Load is in your aim'), ('asleep', 'Asleep', 'Evening and rest')))
    mcs = '<div class="cells" style="grid-template-columns:repeat(3,174px)">%s</div>' % ''.join(mcell(*METRICS[i]) for i in (0, 3, 2))
    tb = ''.join('<div class="tab" style="width:76px;font-size:14px"><div class="ic" style="background:#14102B">%s</div>%s</div>' % (svg(TABIC[n], 22, st='#fff'), n) for n in TABIC)
    ic = ''.join('<div style="display:flex;align-items:center;gap:12px">%s<div><div class="nm">%s</div><div class="mu">%s</div></div></div>' % (icon(k, 56), ICONS[k][0], ICONS[k][1]) for k in ICONS)
    sec = lambda t, s, x: '<div><div class="d" style="font-size:24px">%s</div><div class="mu" style="margin:2px 0 14px">%s</div>%s</div>' % (t, s, x)
    left = ('<div style="display:flex;flex-direction:column;gap:34px;width:560px">'
      + sec('The cell', 'Today&rsquo;s card is a cell: a wobbly wall with a dotted membrane inside it.', '<div style="width:390px">' + cellcard(*STATES['morning']) + '</div>')
      + sec('Tor, the cell, in three moods', 'One per message. Tor never appears twice on a screen.', '<div style="display:flex;gap:36px">' + tors + '</div>')
      + sec('Health cells', 'Lime is better than your usual, yellow is worse, white is the same. The words say it too.', mcs)
      + sec('Tabs and the plus', 'Cell, flask, two atoms on a bond, DNA.', '<div style="display:flex;gap:8px;align-items:center">' + tb + '<div style="margin:24px 0 0 14px">' + PLUS + '</div></div>')
      + sec('Bars', 'Sets are muscle fibres, kcal is a mitochondrion, protein is a chain of beads. Dashed means not done yet.', '<div style="display:flex;flex-direction:column;gap:12px;width:358px">' + fib(4, 9) + '<div class="mito"><i style="width:55%"></i></div>' + beads(12) + '</div>')
      + '</div>')
    right = sec('20 icons', 'Each is a piece of cell biology. Four are new: weight, paste, copy and week.', '<div style="display:grid;grid-template-columns:repeat(2,360px);gap:18px 28px">' + ic + '</div>')
    return '<div class="scr" style="width:max-content;background:none;font-size:16px"><div style="display:flex;gap:64px;align-items:flex-start">' + left + right + '</div></div>'

# ---------- boards ----------
def cell(t, s, x, fr=True): return '<div><p class="cap"><b>%s</b>%s</p>%s</div>' % (t, s, '<div class="ph">%s</div>' % x if fr else x)
def board(t, s, cs): return '<div class="board"><h2>%s</h2><p>%s</p><div class="line">%s</div></div>' % (t, s, ''.join(cs))
B = {
 'today': board('Today is only your health', 'Made-up numbers. No kcal, protein or meals here any more: they live behind Foods. Today takes the place of the Body tab.',
    [cell('Morning', 'One message, one button', today('morning')), cell('After training', 'The button opens Foods', today('after')), cell('Evening', 'Nothing to press', today('evening'))]),
 'foods': board('Foods holds everything about food', 'Made-up numbers. What is left, today&rsquo;s meals, what fits, paste and copy. The plus button still adds from any screen.',
    [cell('Foods, on Today', 'Saved foods is the other half of the switch', FOODS), cell('The plus button', 'Four things you can add', PLUSSHEET)]),
 'train': board('Train, one exercise open at a time', 'Made-up numbers and exercise names.', [cell('Train', 'Your note sits under the name', TRAIN), cell('The three dots', 'The note, and everything you rarely press', EXSHEET)]),
 'progress': board('Progress, one page', 'Made-up numbers.', [cell('Progress', 'Tap a line to open its full chart', PROG), cell('Sets per muscle', 'Opened from the card', MUSCLES)]),
 'watch': board('Watch', 'Made-up numbers. Light look, to fit the workout screens you liked.', [cell('Set, with your note', 'Tap the note to open it', WSET, False), cell('Note, opened', 'Typed on the iPhone', WNOTE, False), cell('Body', 'The lime bracket is today&rsquo;s aim', WBODY, False)]),
 'ipad': board('iPad mini', 'Made-up numbers.', [cell('Today, upright', '', IPAD), cell('Today, sideways', '', IPADL)]),
 'website-laptop': board('Website, small laptop', 'Made-up numbers. The website has no sleep or heart readings, so it opens on Foods and has no Today.', [cell('Foods, 1280 wide', '', PC)]),
 'website-monitor': '<div>%s</div>' % BIG,
 'cells-and-icons': board('The cells and icons', 'Every piece used in these screens.', [kit()]),
}
for k, v in B.items():
    open(k + '.html', 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:max-content">%s</div></body>' % (CSS, v))
