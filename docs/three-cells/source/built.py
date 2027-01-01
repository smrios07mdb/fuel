# Draws docs/three-cells/built: every state of the three cells as apple/FuelCore shapes and colours it, beside the same state as
# the settled sheets draw it (barbell.py). In each tile the sheet's drawing is on the left and the app's code on the right.
# Made-up numbers only. Run by built.sh beside it: python3 -B built.py REPO DRAWINGS.jsonl OUT_FOLDER
import contextlib, importlib.util, io, json, os, sys, tempfile
REPO, LINES, OUT = os.path.abspath(sys.argv[1]), sys.argv[2], os.path.abspath(sys.argv[3])
_spec = importlib.util.spec_from_file_location('settled', os.path.join(REPO, 'docs', 'three-cells', 'source', 'barbell.py'))
B = importlib.util.module_from_spec(_spec); _keep = sys.argv; sys.argv = ['barbell.py', REPO, tempfile.mkdtemp()]
with contextlib.redirect_stdout(io.StringIO()): _spec.loader.exec_module(B)
sys.argv = _keep
AIM, LOW, HIGH = B.AIM, B.LOW, B.HIGH
key = lambda d: (d['cell'], d.get('value'), d['ground'], d['px'], d.get('old', False), d.get('choice'), tuple(d['aim']) if d.get('aim') else None, d.get('band'), d.get('place'))
APP = {key(d): d['svg'] for d in map(json.loads, open(LINES))}
def app(px, **d):
    """The drawing made from the app's own code."""
    return B.svg(px, APP[key(dict(d, px=px))])
def on(g, f):
    """f(ground) as the sheets draw it on g: a card, Light, Black or one colour. On Violet with the light edge."""
    if g not in B.CARDS: return f(g)
    B.HALO[0] = B.CARDS[g] if 'halo' in B.CARDS[g] else None
    try:
        with B.place(B.CARDS[g]['dark']): return f('violet')
    finally: B.HALO[0] = None
def pair(a, b, gap=10): return '<div style="display:flex;gap:%dpx;align-items:center">%s%s</div>' % (gap, a, b)
def sleep(v, px, g, old=False):
    return pair(on(g, lambda q: B.Sl(v, px, q, old)), app(px, cell='sleep', value=v, ground=g, old=old))
def load(v, px, g, aim=AIM, old=False, choice='grape'):
    B.use(choice)
    try: sheet = on(g, lambda q: B.Ld(v, px, q, aim, old))
    finally: B.use()
    return pair(sheet, app(px, cell='load', value=v, ground=g, old=old, choice=choice, aim=aim if v is None else aim))
BAND = {'go': 'Go', 'ease': 'Ease off', 'rest': 'Rest'}
def tor(band, v, px, g, place='today'):
    arms = place in ('today', 'largeWidget')
    if g in B.CARDS:
        with B.place(B.CARDS[g]['dark'], arms): sheet = B.tor(str(v), band, px, 'violet')
    else:
        with B.place(False, arms): sheet = B.tor(str(v), band, px, g)
    return pair(sheet, app(px, cell='tor', value=v, band=BAND[band], ground=g, place=place), 2 * round(px / 4) if arms else 10)
tiles, sec, note = B.tiles, B.sec, B.note
NAME = dict({k: 'On ' + c['name'] for k, c in B.CARDS.items()}, light='Light', black='Black', tint='One colour')
HOW = 'In each tile the sheet is on the left and the app&rsquo;s own code on the right. '

# 1. Sleep
SLEEP = ((84, False, 'Good, 84'), (48, False, 'Medium, 48'), (20, False, 'Bad, 20'), (84, True, 'Old'), (None, False, 'None'))
def sleeps():
    out = sec('Every range, on Light', 'Good with two sparks from 75, good, medium, bad, an old score and none. At the size of Today',
              tiles([(sleep(v, 96, 'light', o), 'light', t) for v, o, t in ((100, False, 'Good, 100'), (84, False, 'Good, 84'), (70, False, 'Good, 70: no sparks'), (48, False, 'Medium, 48'))], 126)
              + tiles([(sleep(v, 96, 'light', o), 'light', t) for v, o, t in ((20, False, 'Bad, 20'), (84, True, 'Old'), (None, False, 'None'))], 126))
    for g in B.CARDS:
        out += sec(NAME[g], 'The line of the cell is the card&rsquo;s. The nightcap keeps its ink line' + ('. The blue Sleep is near this card, so it has the thin light edge' if g == 'violet' else ''),
                   tiles([(sleep(v, 76, g, o), g, t) for v, o, t in SLEEP], 104))
    for g in ('black', 'tint'):
        out += sec(NAME[g] + ', at the size of the watch', 'No line on Black. In one colour only how solid white is counts', tiles([(sleep(v, 57, g, o), g, t) for v, o, t in SLEEP], 84))
    return out
# 2. Load
STATES = ((4.2, AIM, False, 'Under, 4.2'), (12.6, AIM, False, 'Inside, 12.6'), (17.3, AIM, False, 'Over, 17.3'), (6.3, None, False, 'No aim'), (9.2, AIM, True, 'Old'), (None, AIM, False, 'None'))
def loads():
    out = sec('Every state, on Light', 'Grape, with the aim of 11.5 to 14.5. Under it the cell is pale and fills from the foot to the lower lines. At the size of Today',
              tiles([(load(v, 96, 'light', a, o), 'light', t) for v, a, o, t in ((0.4, AIM, False, 'Under, 0.4'), (4.2, AIM, False, 'Under, 4.2'), (11.2, AIM, False, 'Under, 11.2: nearly there'), (12.6, AIM, False, 'Inside, 12.6'))], 126)
              + tiles([(load(v, 96, 'light', a, o), 'light', t) for v, a, o, t in ((17.3, AIM, False, 'Over, 17.3'), (20.0, AIM, False, 'Over, 20.0: the widest number'), (6.3, None, False, 'No aim'), (9.2, AIM, True, 'Old'))], 126)
              + tiles([(load(None, 96, 'light'), 'light', 'None')], 126))
    out += sec('An aim near the bottom of the scale', 'An aim of 0 to 5.5, as on a Rest day, has no under: the cell has its colour from the first minute. The lines stay where they are',
               tiles([(load(v, 76, 'light', LOW), 'light', t) for v, t in ((0.4, 'Inside, 0.4'), (2.7, 'Inside, 2.7'), (6.9, 'Over, 6.9'))], 104))
    out += sec('An aim near the top of the scale', 'An aim of 16.5 to 19.5. The fill is measured against the aim&rsquo;s low end',
               tiles([(load(v, 76, 'light', HIGH), 'light', t) for v, t in ((5.8, 'Under, 5.8'), (14.0, 'Under, 14.0'), (18.0, 'Inside, 18.0'), (20.9, 'Over, 20.9'))], 104))
    for g in B.CARDS:
        out += sec('The five colours, ' + NAME[g].lower(), 'Inside the aim. Every one of the 20 pairs has its line' + ('. Grape is near this card, so it has the thin light edge' if g == 'violet' else ''),
                   tiles([(load(12.6, 76, g, choice=k), g, c[0]) for k, c in B.LOADS.items()], 104)
                   + tiles([(load(4.2, 76, g, choice=k), g, c[0] + ', under') for k, c in B.LOADS.items()], 104)
                   + tiles([(load(v, 76, g, a, o), g, t) for v, a, o, t in STATES[2:]], 104))
    for g in ('black', 'tint'):
        out += sec(NAME[g] + ', at the size of the watch', 'The bar is white, with a dark line where it crosses the body', tiles([(load(v, 57, g, a, o), g, t) for v, a, o, t in STATES], 84))
    out += sec('Under 44 wide the sweat drop is left out', 'Over the aim, 43 wide', tiles([(load(17.3, 43, g), g, NAME[g]) for g in ('light', 'black', 'tint')], 70))
    return out
# 0. Tor's arms
POSE = (('go', 72, 'Go: both arms up, flexing'), ('ease', 48, 'Ease off: hands on his hips'), ('rest', 12, 'Rest: melted, arms on the ground'))
def arms():
    out = sec('The three poses, on Light', 'The pose follows his level: lime, half full, melted. Enlarged', tiles([(tor(b, v, 104, 'light'), 'light', t) for b, v, t in POSE], 140))
    for g in B.CARDS:
        out += sec(NAME[g] + ', at the size of Today', 'The arms and the fists have the card&rsquo;s line', tiles([(tor(b, v, 96, g), g, t) for b, v, t in POSE], 126))
    out += sec('The large widget', '76 wide', tiles([(tor(b, v, 76, 'night', 'largeWidget'), 'night', t) for b, v, t in POSE], 104))
    out += sec('Where the arms are left off', 'The watch&rsquo;s Body screen, 57 wide, and the Lock Screen: no arms, in every band',
               tiles([(tor(b, v, 57, 'light', 'watchBody'), 'light', 'Watch: ' + t.split(':')[0]) for b, v, t in POSE] + [(tor('go', 72, 57, 'soft', 'lockScreen'), 'soft', 'Lock Screen: Go')], 84))
    return out
os.makedirs(OUT, exist_ok=True)
def page(name, title, lead, body, w=1180):
    open(os.path.join(OUT, name + '.html'), 'w').write('<!doctype html><meta charset="utf-8"><style>%s</style><body><div id="b" style="width:%dpx"><h2>%s</h2><p>%s</p>%s</div></body>' % (B.T.CSS, w, title, lead, body))
page('0-tor-arms', 'Tor&rsquo;s arms, from the app&rsquo;s code', HOW + 'Tor&rsquo;s body is as it was. Only the shared code is built: no screen draws the arms yet. Made-up numbers.', arms())
page('1-sleep', 'Sleep, from the app&rsquo;s code', HOW + 'Only the shared code is built: no screen draws this cell yet. Made-up numbers.', sleeps())
page('2-load', 'Load, from the app&rsquo;s code', HOW + 'Only the shared code is built: no screen draws this cell yet. Made-up numbers.', loads())
