# mTOR iPhone widgets in the cell look (Fable, Dec 24). All numbers are made up.
# From this folder: python3 gen.py, then node shot.cjs 2 (needs Playwright). Pictures land in pictures/; copy them one folder up.
# The shapes it reuses (Tor, the score circle, the icons) come from docs/today-health/source/gen.py. That file writes its own
# pages when imported, so it is imported from a throwaway folder. An optional first argument is another fonts folder.
import os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'today-health', 'source'))
_cwd = os.getcwd(); os.chdir(tempfile.mkdtemp())
import gen as G
os.chdir(_cwd)
from gen import tor, ring, icon, svg, up, down, INK, VIOLET, LIME, PINK, SUN, CORAL, VT, PT

# Ready's bands: Rest under 38, Ease off 38 to 56, Go from 57.
def band(r): return ('Rest', CORAL) if r < 38 else ('Ease off', SUN) if r < 57 else ('Go', LIME)

# The shared CSS uses the 400 file for every weight, which draws no bold. Load the 500 and 700 files too.
FACES = ''.join("@font-face{font-family:'DM Sans';font-weight:%d;src:url(%sdm-sans-latin-%d.woff2)}" % (n, G.F, n) for n in (500, 700))
CSS = G.CSS.replace('font-weight:100 1000', 'font-weight:400') + FACES + '''
/* a widget: iOS cuts the rounded shape, so the wall is a plain ink line and the wobbly dotted membrane sits inside it */
.wg{position:relative;overflow:hidden;border-radius:26px;border:2px solid #14102B;font-family:'DM Sans',system-ui,sans-serif;font-size:16px;line-height:1.2;color:#fff;background:#5B2EFF;flex:none}
.wg.pg{background:#FBF7FF radial-gradient(#E1D6F8 1.2px,transparent 1.4px) 0 0/18px 18px;color:#14102B}
.wg .mem{position:absolute;inset:6px;border:2.5px dotted rgba(255,255,255,.6);border-radius:24px 19px 26px 20px/20px 26px 19px 24px;pointer-events:none}
.wg .org{position:absolute;inset:0;pointer-events:none}
.wg .in{position:absolute;inset:0;padding:15px 16px}
.S{width:170px;height:170px}.M{width:364px;height:170px}.L{width:364px;height:382px}
.st{display:flex;flex-direction:column;gap:3px}
.st .l{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14px;white-space:nowrap}
.st .v{white-space:nowrap}.st .v .d{font-size:24px}.st .v .u{font-size:14px;font-weight:500}
.st.r{align-items:flex-end}.st.r .l{flex-direction:row-reverse}
.st .a{font-size:14px;font-weight:500;line-height:17px;white-space:nowrap}
.M .st{gap:1px}
/* the smallest iPhone that runs iOS 18 (375 x 667): small 148 x 148, medium 321 x 148 */
.M.c{width:321px;height:148px}.S.c{width:148px;height:148px}
.M.c .in{padding:9px 12px}.c .mem{inset:5px;border-radius:21px 18px 22px 18px/18px 22px 18px 21px}
.S .stk{font-size:14px;padding:0 6px}
.S .stk.two{flex-direction:column;justify-content:center;height:auto;padding:3px 5px;line-height:1}
.stk{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:9px;border:2px solid #14102B;box-shadow:2px 2px 0 #14102B;font-family:'Bricolage Grotesque';font-weight:800;font-size:15px;color:#14102B;white-space:nowrap;transform:rotate(-7deg)}
.nuc{position:absolute;background:#6D45FF;border-radius:47% 53% 44% 56%/55% 46% 54% 45%}
.hc{background:#fff;border:2px solid #14102B;border-radius:16px;padding:6px 10px;color:#14102B;display:flex;flex-direction:column;gap:2px;min-width:0}
.hc .l{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14px;white-space:nowrap}
.hc .d{font-size:24px}.hc .u{font-size:14px;font-weight:500}
/* the two paper widgets in dark */
.wg.pg.dk{background:#14102B radial-gradient(#2B2547 1.2px,transparent 1.4px) 0 0/18px 18px;color:#fff;border-color:#4B4180}
.dk .hc{background:#221A47;border-color:#4B4180;color:#fff}
.dk .mito{background:#221A47;border-color:#4B4180}
.dk .beads:before{background:#8C84B8}.dk .beads i.no{background:#221A47;border-color:#8C84B8}
/* phones */
.phone{position:relative;width:402px;height:800px;border-radius:52px;border:8px solid #14102B;overflow:hidden;font-family:'DM Sans';color:#fff;flex:none}
.wall{position:absolute;inset:0;background:radial-gradient(circle at 20% 12%,#FFB8E8 0,transparent 42%),radial-gradient(circle at 92% 40%,#9CF0E6 0,transparent 40%),radial-gradient(circle at 30% 96%,#C6F432 0,transparent 38%),#B9A3FF}
.wall.dk{background:radial-gradient(circle at 80% 10%,#5B2EFF 0,transparent 50%),radial-gradient(circle at 10% 90%,#7A2A7C 0,transparent 46%),#14102B}
.sb{position:absolute;left:0;right:0;top:0;height:52px;display:flex;justify-content:space-between;align-items:center;padding:8px 34px 0;font-weight:700;font-size:16px;color:#14102B}
.grid{position:absolute;left:19px;right:19px;top:66px;display:grid;grid-template-columns:repeat(4,74px);gap:22px 22.600px}
.app{width:62px;height:62px;margin:0 6px;border-radius:15px;background:rgba(255,255,255,.55);border:2px solid rgba(20,16,43,.25)}
.lk{position:absolute;left:0;right:0;text-align:center;color:#fff}
.lw{background:rgba(255,255,255,.2);color:#fff;border-radius:16px}
.spec{font-size:16px;color:#4A4563;margin:10px 0 0;max-width:364px;line-height:1.35}
'''

def organelles(w, h, seed=0):
    """Faint cell insides behind the numbers: a mitochondrion, vesicles, a strand. Darker violet, so text keeps its contrast."""
    a = 'fill="none" stroke="#4A22E0" stroke-width="3" stroke-linecap="round"'
    b = 'fill="#4F27EA" stroke="#4A22E0" stroke-width="2"'
    if w > 200:
        s = ('<g transform="translate(%d %d) rotate(-22)"><rect x="-26" y="-12" width="52" height="24" rx="12" %s/><path d="M-16 0c3-8 5 8 8 0s5 8 8 0 5 8 8 0 5 8 8 0" %s/></g>' % (w - 44, h - 30, b, a)
             + '<circle cx="34" cy="%d" r="9" %s/><circle cx="52" cy="%d" r="4.500" %s/>' % (h - 26, b, h - 14, b)
             + '<circle cx="%d" cy="24" r="6" %s/><circle cx="%d" cy="34" r="3" %s/>' % (w - 30, b, w - 46, b)
             + '<path d="M22 30c8-10 14 6 22-4" %s/>' % a)
    else:
        s = ('<g transform="translate(%d %d) rotate(-22)"><rect x="-22" y="-10" width="44" height="20" rx="10" %s/><path d="M-13 0c3-7 4 7 7 0s4 7 7 0 4 7 7 0" %s/></g>' % (w - 36, h - 62, b, a)
             + '<circle cx="26" cy="%d" r="5" %s/>' % (h - 62, b))
    return '<svg class="org" aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (w, h, w, h, s)

def stat(ik, name, n, u, right=False, under='', sz=30):
    a = '<div class="a">%s</div>' % under if under else ''
    return '<div class="st%s"><div class="l">%s<span>%s</span></div><div class="v"><span class="d">%s</span> <span class="u">%s</span></div>%s</div>' % (' r' if right else '', icon(ik, sz), name, n, u, a)
def sticker(r, extra='', stack=False):
    w, c = band(r); t = w.upper()
    two = stack and ' ' in t
    return '<span class="stk%s" style="background:%s;%s">%s</span>' % (' two' if two else '', c, extra, t.replace(' ', '<br>') if two else t)

def centre(r, mood, size=112, ns=34):
    """The big Ready circle: sits in a lighter nucleus blob, Tor peeks over it, the band is a lab sticker."""
    w, c = band(r)
    return ('<div style="position:relative;width:%dpx;height:%dpx;margin:0 auto"><div class="nuc" style="inset:-7px -9px -5px -8px"></div>'
            '<div style="position:absolute;left:-12px;top:-12px;transform:rotate(-14deg)">%s</div>'
            '<div style="position:relative">%s</div>'
            '<div style="position:absolute;left:0;right:0;bottom:-13px;text-align:center">%s</div></div>') % (size, size, tor(mood, 44), ring(size, r / 100, c, str(r), ns, '%', sw=11), sticker(r))

# state: (ready, mood, load, aim from, aim to). Load runs 0 to 21; the aims are the longest real ones.
STATES = {
 'go': (72, 'awake', 4.2, 11.5, 14.5), 'done': (72, 'proud', 12.6, 11.5, 14.5),
 'ease': (48, 'awake', 4.2, 10.5, 12.5), 'rest': (31, 'asleep', 2.4, 0, 10.5)}
# one wording in every widget; a Rest aim starts at 0
def aim(state): return 'aim %g–%g' % STATES[state][3:]

def medium(state, small, left, right):
    r, mood = STATES[state][:2]
    col = lambda x: '<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%%">%s</div>' % ''.join(x)
    mid, gap, circle = (100, 6, centre(r, mood, 100, 30)) if small else (112, 8, centre(r, mood))
    return ('<div class="wg M%s">%s<div class="mem"></div><div class="in" style="display:grid;grid-template-columns:minmax(0,1fr) %dpx minmax(0,1fr);gap:%dpx;align-items:center">%s<div style="margin-top:%dpx">%s</div>%s</div></div>'
            % (' c' if small else '', organelles(*((321, 148) if small else (364, 170))), mid, gap, col(left), -6 if small else -12, circle, col(right)))

def med_body(state='go', small=False):
    z = 28 if small else 30
    return medium(state, small, [stat('sleep', 'Sleep', '7:42', 'h', sz=z), stat('hrv', 'HRV', '62', 'ms', sz=z)],
                  [stat('load', 'Load', '%.1f' % STATES[state][2], '', True, aim(state), z), stat('burn', 'Burn', '2,710', 'kcal', True, sz=z)])

def med_food(state='done', small=False):
    z = 28 if small else 30
    return medium(state, small, [stat('sleep', 'Sleep', '7:42', 'h', sz=z), stat('load', 'Load', '%.1f' % STATES[state][2], '', under=aim(state), sz=z)],
                  [stat('cardio', 'Kcal', '960', 'left', True, sz=z).replace('#FF9BDD', '#3DDBCB'), stat('eat', 'Protein', '40', 'g left', True, sz=z)])

def small_ready(state='go', small=False):
    r, mood, load = STATES[state][:3]; w, c = band(r)
    # the circle sits top left; Tor and the sticker share the column beside it, so neither covers it
    side, box, x, y, ns, tz, col = (148, 84, 5, 0, 24, 38, 50) if small else (170, 96, 8, 4, 30, 46, 56)
    return ('<div class="wg S%s">%s<div class="mem"></div>'
            '<div style="position:absolute;left:%dpx;top:%dpx;width:%dpx;height:%dpx"><div class="nuc" style="inset:2px 1px 3px 2px"></div><div style="position:relative">%s</div></div>'
            '<div style="position:absolute;right:%dpx;top:%dpx;width:%dpx;display:flex;flex-direction:column;align-items:center;gap:%dpx">%s%s</div>'
            '<div style="position:absolute;left:%dpx;right:8px;bottom:%dpx;line-height:16px;white-space:nowrap"><div class="d" style="font-size:22px;line-height:23px">Ready</div><div style="font-size:14px;font-weight:500">Load %.1f</div><div style="font-size:14px;font-weight:500">%s</div></div></div>'
            % (' c' if small else '', organelles(side, side), x, y, box, box, ring(box, r / 100, c, str(r), ns, '%', sw=10),
               7 if small else 9, 10 if small else 12, col, 4 if small else 6, tor(mood, tz), sticker(r, stack=True),
               14 if small else 16, 10, load, aim(state)))

def small_food(dk=False):
    beads = ''.join('<i%s></i>' % ('' if i < 9 else ' class="no"') for i in range(12))
    return ('<div class="wg S pg%s"><div class="in" style="padding:14px 14px;display:flex;flex-direction:column;justify-content:space-between">'
            '<div><div><span class="d" style="font-size:30px">960</span> <span style="font-size:14px;font-weight:700">kcal left</span></div><div class="mito" style="height:16px;margin-top:6px"><i style="width:62%%"></i></div></div>'
            '<div><div><span class="d" style="font-size:30px">40</span> <span style="font-size:14px;font-weight:700">g protein left</span></div><div class="beads" style="margin-top:6px">%s</div></div></div></div>' % (' dk' if dk else '', beads)).replace('class="beads"', 'class="beads sm"')

def hcell(k, name, n, u, d, words, bg, dk=False):
    plain = dk and bg == '#fff'
    ink = '#fff' if plain else INK
    if plain: bg = '#14102B;border-color:#4B4180'
    a = up(ink) if d == 'up' else down(ink) if d == 'down' else ''
    return '<div class="hc"><div class="l">%s<span>%s</span></div><div style="display:flex;align-items:baseline;justify-content:space-between;gap:4px"><span><span class="d">%s</span> <span class="u">%s</span></span><span class="chip" style="background:%s;color:%s;height:24px;padding:0 7px;gap:4px">%s%s</span></div></div>' % (icon(k, 28), name, n, u, bg, ink, a, words)

def large(state='go', dk=False):
    r, mood, load, lo, hi = STATES[state]; w, c = band(r)
    one = lambda d, n, sub: '<div style="flex:1;text-align:center">%s<div style="font-weight:700;margin-top:2px">%s</div><div style="font-size:14px">%s</div></div>' % (d, n, sub)
    rings = ('<div style="display:flex">' + one(ring(88, .84, PINK, '84', 24, '%'), 'Sleep', '7:42 h') + one(ring(88, r / 100, c, str(r), 24, '%'), 'Ready', w)
             + one(ring(88, load / 21, PINK, '%.1f' % load, 22, aim=(lo / 2.1, hi / 2.1)), 'Load', aim(state)) + '</div>')  # ring() takes the aim on 0..10
    msg = {'go': 'Push day fits.', 'done': 'Load is on aim.', 'ease': 'Keep it light.', 'rest': 'Rest today.'}[state]
    top = ('<div style="position:relative;background:#5B2EFF;border-bottom:2px solid #14102B;height:192px;padding:10px 14px 0">%s<div class="mem" style="inset:6px 6px 5px"></div>%s'
           '<div style="display:flex;align-items:center;gap:10px;margin-top:4px;position:relative"><div class="d" style="font-size:22px;flex:1;padding-left:6px">%s</div>%s<div>%s</div></div></div>'
           % (organelles(364, 192), rings, msg, sticker(r), tor(mood, 40)))
    cells = ''.join([hcell('hrv', 'HRV', '62', 'ms', 'up', '4', LIME, dk), hcell('rhr', 'Resting', '51', 'bpm', 'down', '1', LIME, dk),
                     hcell('breath', 'Breathing', '14.1', '', '', 'Same', '#fff', dk), hcell('burn', 'Burn', '2,710', 'kcal', 'up', '70', '#fff', dk)])
    return ('<div class="wg L pg%s" style="color:%s">%s<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px 9px 0">%s</div></div>' % (' dk' if dk else '', '#fff' if dk else '#14102B', top.replace('color:#14102B', ''), cells)).replace('<div style="position:relative;background:#5B2EFF', '<div style="color:#fff;position:relative;background:#5B2EFF')

# ---------- lock screen: iOS draws these in one colour, so they are line drawings ----------
def tor_line(sz=40, asleep=False):
    st = 'fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'
    face = '<path d="M21 31q3 3 6 0M35 31q3 3 6 0M29 39q2 1.500 4 0" %s/>' % st if asleep else '<circle cx="24" cy="30" r="2.800" fill="#fff"/><circle cx="38" cy="30" r="2.800" fill="#fff"/><path d="M26 38q5 4 10 0" %s/>' % st
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 64 60"><path d="M32 9c12 0 21 8 22 20s-6 24-21 24S10 45 10 31 20 9 32 9z" %s/>%s</svg>' % (sz, round(sz * 60 / 64), st, face)
def lock_circle(r=72):
    R = 31; C = 2 * 3.14159 * R
    return ('<div class="lw" style="position:relative;width:76px;height:76px;border-radius:50%%"><svg aria-hidden="true" width="76" height="76" viewBox="0 0 76 76" style="transform:rotate(-90deg)"><circle cx="38" cy="38" r="31" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="7"/>'
            '<circle cx="38" cy="38" r="31" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="%.1f %.1f"/></svg><div class="d" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:26px">%d</div></div>' % (C * r / 100, C, r))
def lock_rect(state='go', w=172, h=76):
    r, mood, load = STATES[state][:3]
    return ('<div class="lw" style="width:%dpx;height:%dpx;padding:0 6px;display:flex;align-items:center;gap:5px;text-align:left"><div style="flex:none">%s</div>'
            '<div style="font-size:14px;font-weight:500;line-height:16px;white-space:nowrap"><div style="font-weight:700">Ready %d</div><div style="font-weight:700">%s</div><div>Load %.1f</div><div>%s</div></div></div>'
            % (w, h, tor_line(36, mood == 'asleep'), r, band(r)[0], load, aim(state)))

# ---------- phones ----------
def apps(n): return ''.join('<div class="app"></div>' for _ in range(n))
SB = '<div class="sb"><span>9:41</span><span></span></div>'
def home(items, dk=False):
    return '<div class="phone"><div class="wall%s"></div>%s<div class="grid">%s</div></div>' % (' dk' if dk else '', SB.replace('#14102B', '#fff') if dk else SB, items)
span = lambda x, c, r: '<div style="grid-column:span %d;grid-row:span %d;display:flex;justify-content:center">%s</div>' % (c, r, x)
HOME1 = home(span(med_body('go'), 4, 2) + span(small_ready('done'), 2, 2) + span(small_food(), 2, 2) + apps(8))
HOME2 = home(span(large('go'), 4, 4) + apps(4) + span(med_food('done'), 4, 2), dk=True)
LOCK = ('<div class="phone"><div class="wall dk"></div><div class="lk" style="top:74px;font-weight:700;font-size:18px">%s</div>'
        '<div class="lk d" style="top:100px;font-size:104px;font-family:\'Bricolage Grotesque\'">9:41</div>'
        '<div style="position:absolute;left:0;right:0;top:232px;display:flex;justify-content:center;gap:14px">%s%s</div></div>'
        % ('Ready 72, Go &middot; Load 4.2', lock_rect(), lock_circle()))

def cell(t, s, x, spec=''): return '<div><p class="cap"><b>%s</b>%s</p>%s%s</div>' % (t, s, x, '<p class="spec">%s</p>' % spec if spec else '')
def board(t, s, rows): return '<div class="board"><h2>%s</h2><p>%s</p>%s</div>' % (t, s, ''.join('<div class="line" style="margin-bottom:40px">%s</div>' % ''.join(r) for r in rows))
OLD = '<img src="old-medium.png" style="display:block;width:364px;border-radius:26px">'
def dark(x): return '<div style="background:#14102B;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:12px;color:#fff;font-family:\'DM Sans\'">%s</div>' % x
B = {
 '1-on-your-iphone': board('mTOR widgets, with the cells', 'Made-up numbers. Each widget is a cell: dotted membrane, faint cell insides, Tor, and the cell biology icons from the app.',
    [[cell('Home screen', 'The Body widget on top, two small ones under it', HOME1), cell('The large one', 'Dark wallpaper, to show it holds up', HOME2), cell('Lock screen', 'iOS allows one colour here, so Tor is a line drawing', LOCK)]]),
 '2-every-widget': board('Every widget, one by one', 'Made-up numbers. Load runs 0 to 21. Real size is half of this picture.',
    [[cell('Before', 'The plan you saw this morning', OLD), cell('A. Body', 'Ready in the middle. Sleep, HRV, Load and Burn around it. Smallest size', med_body('go', True)),
      cell('B. Body and food', 'The same, with kcal and protein left on the right. Smallest size', med_food('done', True))],
     [cell('Large', 'Three circles, one line from Tor, four health cells', large('done')), cell('Small, Ready', 'After training Tor flexes', small_ready('done')), cell('Small, food left', 'Mitochondrion bar, protein beads', small_food()),
      cell('Lock screen', 'Line under the date, a box and a circle', dark('<div style="font-weight:700">Ready 72, Go &middot; Load 4.2</div>%s%s' % (lock_rect(), lock_circle())))],
     [cell('Large, in dark', 'The violet half stays; the paper half turns to ink', large('done', True)), cell('Food left, in dark', 'Ink paper', small_food(True))]]),
 '3-how-it-changes': board('How the widget changes through the day', 'Made-up numbers. The circle, the sticker and Tor change together. Rest is under 38, Ease off is 38 to 56, Go is 57 and up. Smallest sizes unless said.',
    [[cell('Go', 'Lime. Tor is awake', med_body('go', True)), cell('Go, after training', 'Tor flexes once Load is in your aim', med_body('done', True))],
     [cell('Ease off', 'Yellow', med_body('ease', True)), cell('Rest', 'Coral. Tor sleeps, whatever the Load', med_body('rest', True))],
     [cell('Small, Ease off', 'Larger phones', small_ready('ease')), cell('Small, Rest', 'Larger phones', small_ready('rest')),
      cell('Small, Ease off', 'Smallest size', small_ready('ease', True)), cell('Small, Rest', 'Smallest size', small_ready('rest', True)),
      cell('Lock box', 'Ease off, then Rest', dark(lock_rect('ease', 153, 68) + lock_rect('rest', 153, 68)))]]),
}
os.makedirs('pictures', exist_ok=True)
for k, v in B.items():
    open(k + '.html', 'w').write('<!doctype html><meta charset="utf-8"><style>%s .beads.sm i{width:10px;height:10px}</style><body><div id="b" style="width:max-content">%s</div></body>' % (CSS, v))
