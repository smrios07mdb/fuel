# Draws docs/three-cells/original: the cells back in their first colours and their plain finish, with eight colours for Load to pick from.
# Sergio, Dec 30, 2026: "I liked the original lime green for tor atp and color for blue sleep cell. Original orange and red for
# medium and bad I liked. I don't love the pink load". Made-up numbers only.
# From the repo root: python3 -B docs/three-cells/source/original.py . OUT_FOLDER
# then: node docs/three-cells/source/shot.cjs OUT_FOLDER docs/three-cells/original   (needs Playwright)
# It reuses barbell.py beside it for the shapes, the arms, the fill and the lines, and takes its Candy finish out.
import importlib.util, math, os, sys, tempfile
REPO, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
_out = sys.stdout; sys.stdout = open(os.devnull, 'w')
try: _spec.loader.exec_module(B)
finally: sys.stdout = _out; sys.argv = _keep
S, T = B.S, B.T
B.OUT = T.OUT = OUT; os.makedirs(OUT, exist_ok=True)

# ---------- the first colours, each with the commit it comes from ----------
LIME = '#C6F432'     # Tor on Go. The app's lime, --lime in page/style.css, since commit 50bf050 (pull request 9)
BLUE = '#8FB1FF'     # Sleep on a good night. First drawn in commit edf6d55 (round two), on main in 1d1b707 (pull request 281)
SUN = '#FFC736'      # medium. The app's sun, --sun, since 50bf050. Tor on Ease off has it in the app today
CORAL = '#FF6B5E'    # bad. The app's coral, --coral, since 50bf050. Tor on Rest has it in the app today
LILAC = '#B5A1FF'    # Load with no aim. Since edf6d55
assert (LIME, SUN, CORAL) == (T.LIME, T.SUN, T.CORAL)
OTHERBLUES = (('#7FA6FF', 'S2 of pull request 290, commit d7c1a64. Never on main'), ('#57A2FF', 'S7, the strong blue, of the same sheet'))

# ---------- eight colours for Load ----------
LOADS = (('Aqua', '#3DDBCB', 'The app&rsquo;s own aqua'), ('Green', '#4CCB5F', 'Bluer and darker than Tor&rsquo;s lime'),
         ('Petrol', '#0F6F86', 'Deep sea blue-green, with a white number'), ('Grape', '#A56BFF', 'Purple'),
         ('Bone', '#FFF3D6', 'Warm white'), ('Steel', '#9C9AA0', 'Grey, as iron'),
         ('Graphite', '#3A3550', 'Near black, with a white number'), ('Cocoa', '#9A6038', 'Brown, with a white number'))

def lab(c):
    r, g, b = ((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    x, y, z = (.4124 * r + .3576 * g + .1805 * b) / .9505, .2126 * r + .7152 * g + .0722 * b, (.0193 * r + .1192 * g + .9505 * b) / 1.089
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))
def apart(a, b): return math.dist(lab(a), lab(b))
FIXED = (('Sleep', BLUE), ('Tor', LIME), ('medium', SUN), ('bad', CORAL))
APART = 30           # how far two colours must be from each other, in CIE Lab. Lime and sun, which nobody mixes up, are 44 apart
for _i, (_n, _c, _) in enumerate(LOADS):
    for _m, _d in FIXED + tuple((n, c) for n, c, _ in LOADS[_i + 1:]):
        assert apart(_c, _d) >= APART, '%s is too near %s: %.0f' % (_n, _m, apart(_c, _d))

# ---------- the plain finish: one flat colour inside the ink line, as before pull request 286 ----------
def plain(d, r, k, pale=None, level=-10):
    under = '<rect x="-10" y="-10" width="76" height="76" fill="%s"/>' % pale if pale else ''
    return '<defs><clipPath id="%sc"><path d="%s"/></clipPath></defs><g clip-path="url(#%sc)">%s<rect x="-10" y="%.2f" width="76" height="80" fill="%s"/></g>' % (k, d, k, under, level, r['a'])
B.candy = plain
def flat(c):
    """A row of barbell.py's table with one colour all through. The number is white where white reads better than ink."""
    ink, white = B.contrast(c, B.INK), B.contrast(c, '#FFFFFF'); assert max(ink, white) >= 4.5, 'the number is hard to read on %s' % c
    return dict(a=c, z=c, top=c, shade=c, bar=c, pale=B.blend('#FFFFFF', c, .34), white=white > ink, reads=max(ink, white))
B.ROWS.update(sleep=flat(BLUE), tor=flat(LIME), orange=flat(SUN), red=flat(CORAL), lilac=flat(LILAC))
def use(c):
    """Load takes this colour: inside its aim, as its fill under it, and as the aim on its bar."""
    B.ROWS['load'] = flat(c); B.LOADBAR = c

# ---------- 0. The eight sets, a good day each ----------
def trio(px, g='violet'): return B.Sl(84, px, g) + B.posed('go', 72, px, g, True) + B.Ld(12.6, px, g)
def ground(x, bg, w, h, gap):
    return '<div style="flex:none;width:%dpx;height:%dpx;background:%s;border:2px solid #14102B;border-radius:18px;display:flex;align-items:center;justify-content:center;gap:%dpx">%s</div>' % (w, h, bg, gap, x)
def eight():
    out = ''
    for i, (name, c, what) in enumerate(LOADS, 1):
        use(c)
        out += ('<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><div style="flex:none;width:118px"><div class="d" style="font-size:40px;line-height:1">%d</div>'
                '<b style="font-size:18px">%s</b><div style="font-size:14px;color:#4A4563;line-height:1.25">%s</div></div>%s%s</div>'
                % (i, name, what, ground(trio(88), '#5B2EFF', 340, 116, 26), ground(trio(88), '#F3EEFF', 340, 116, 26)))
    head = '<div style="display:flex;gap:12px;margin:0 0 6px 130px;font-weight:700"><span style="width:344px;text-align:center">On the violet card</span><span style="width:344px;text-align:center">On the soft light card</span></div>'
    return head + out
if __name__ == '__main__':
    B.wide('0-eight-for-load', 'Eight colours for Load',
           'Sleep is back in its blue and Tor in his lime, plain, with no Candy. Only Load changes from set to set. A good day each: Sleep 84, ATP 72, Load 12.6. Made-up numbers.', eight(), 860)
