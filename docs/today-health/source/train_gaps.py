# mTOR Train, the pieces the approved picture left out (Fable, Dec 24). Same hand as docs/today-health/source/gen.py:
# every shape and class comes from it; the few new classes are in EXTRA below. All names and numbers are made up.
# Run: python3 train_gaps.py <fonts folder>, then node shot.cjs 2. Needs gen.py and base.py beside it.
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(here, 'scratch'), exist_ok=True); os.chdir(os.path.join(here, 'scratch'))  # gen.py writes its own pages on import
sys.path.insert(0, here)
from gen import *
os.chdir(here)
# the app ships DM Sans 400, 500 and 700; gen.py loads only 400, so its row names are not bold. Here they are, as built.
CSS = CSS.replace("@font-face{font-family:'DM Sans';font-weight:100 1000;src:url(%sdm-sans-latin-400.woff2)}" % F, ''.join("@font-face{font-family:'DM Sans';font-weight:%d;src:url(%sdm-sans-latin-%d.woff2)}" % (w, F, w) for w in (400, 500, 700)))

EXTRA = '''
.sub{font-weight:700;display:flex;align-items:center;justify-content:space-between;min-height:44px}
.say{margin:6px 0 0}.say b{font-weight:700}
.rb.off{border-style:dashed;box-shadow:none;background:#F1EAFF}
.pill.off{border-style:dashed;box-shadow:none;color:#4A4563}
.pill.sm{height:44px}
.lk{font-weight:700;text-decoration:underline;text-underline-offset:3px}
.kv{padding:12px 0;border-top:2px solid #E4DAFF}.kv:first-child{border-top:0}
.kv .nm{margin-bottom:2px}
.unf{padding:0 0 16px}
.radio{width:26px;height:26px;border-radius:50%;border:2px solid #14102B;background:#fff;flex:none;display:flex;align-items:center;justify-content:center}
.radio.on:after{content:"";width:12px;height:12px;border-radius:50%;background:#14102B}
.tk{width:44px;height:44px;border-radius:50%;border:2px solid #14102B;background:#C6F432;display:flex;align-items:center;justify-content:center;flex:none}
.tk.no{background:#fff;border-style:dashed}
.single{background:#EDE6FA;padding:28px 28px 36px;width:max-content;font-family:'DM Sans';color:#14102B}
.single .cap{max-width:390px;min-height:0;margin-bottom:14px}
'''
DOWN = svg('<path d="M5 9l7 7 7-7"/>', 18, sw=3)
UPA = svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 18, sw=3)
DNA = svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 18, sw=3)
MINUS = svg('<path d="M5 12h14"/>', 18, sw=3)
PLUSI = svg('<path d="M12 5v14M5 12h14"/>', 18, sw=3)
TK = '<span class="tk" aria-label="Done">%s</span>' % tick(16)
NO = '<span class="tk no" aria-label="Not done"></span>'
def chip(t, bg='#fff'): return '<span class="chip" style="background:%s">%s</span>' % (bg, t)
def sheet(title, sub, inner, dim=120):
    return ('<div class="scr"><div class="dim" style="height:%dpx"></div><div class="sheet" style="margin-top:-26px;position:relative"><div class="grab"></div>' % dim
      + '<div class="top"><div><div class="d" style="font-size:28px">%s</div>%s</div>%s</div>%s</div></div>' % (title, sub, rb(X), inner))
def say(label, text): return '<p class="say"><b>%s</b> %s</p>' % (label, text)
def setline(name, lb, reps, mark, cls='first', sub='', style=''):
    return ('<div class="row %s" style="%s"><div class="g"><div class="nm">%s</div>%s</div>' % (cls, style, name, '<div class="mu">%s</div>' % sub if sub else '')
      + (val(lb, 'lb') + '<span class="nm">&times;</span>' if lb else '') + val(reps, 'reps') + mark + '</div>')
SOLID = 'border-top:2px solid #E4DAFF'
def fields(lb, reps): return ('<div style="display:flex;align-items:center;gap:8px"><div class="num" style="flex:1">%s</div><span class="u">lb</span><span class="nm" style="margin:0 2px">&times;</span><div class="num" style="flex:1">%s</div><span class="u">reps</span></div>' % (lb, reps))
def now(n, lb, reps): return ('<div style="%s;padding:14px 0 16px"><div class="nm" style="margin-bottom:10px">Set %d, now</div>%s<div class="pill lime full" style="margin-top:14px">Done, start rest</div></div>' % (SOLID, n, fields(lb, reps)))
def head(name): return '<div class="top"><div class="d" style="font-size:24px">%s</div>%s</div>' % (name, rb(MORE))
def card(inner): return '<div class="card p">%s</div>' % inner
def sec(title, inner, sub=''): return '<div><div class="h">%s</div>%s%s</div>' % (title, '<div class="mu" style="margin:-4px 0 10px">%s</div>' % sub if sub else '', inner)
def page(title, sub, body): return scr(top(title, sub, rb(MORE)) + body, 'Train')
LAST = '<div class="mu">Last time: 40 lb, 11, 11 and 12 reps</div>'

# ---------- 1. the day's three dots ----------
def dayrow(tag, name, sub, right, first=False): return '<div class="row%s"><div class="g"><div class="nm">%s</div><div class="mu">%s &middot; %s</div></div>%s</div>' % (' first' if first else '', name, tag, sub, right)
def cyc(n, name, prev=True, nxt=True):
    return ('<div style="display:flex;align-items:center;gap:12px"><div class="rb%s" aria-label="Cycle before">%s</div><div style="flex:1;text-align:center"><div class="nm">Cycle %s</div><div class="mu">%s</div></div><div class="rb%s" aria-label="Cycle after">%s</div></div>'
      % ('' if prev else ' off', BACK, n, name, '' if nxt else ' off', CH))
ACTS = '<div class="card">' + act('Focus', 'One exercise fills the screen') + act('Go to next set', 'Wobble press, set 2 of 3') + act('Program guide') + '</div>'
DAYS = '<div class="card">' + dayrow('Day 1', 'Push day', '1 of 9 sets done', chip('Open now', '#E4DAFF'), True) + dayrow('Day 2', 'Pull day', '9 sets', CH) + dayrow('Day 3', 'Leg day', '8 sets', CH) + '</div>'
CNOTE = '<p class="mu" style="margin:10px 0 0">Add reps before you add weight.</p>'
DAYSHEET = sheet('Push day', '<div class="mu">Attic block</div>', ACTS
  + sec('Cycle and day', cyc('1 of 2', 'Ladder weeks &middot; Build', prev=False) + CNOTE + '<div style="height:14px"></div>' + DAYS))
DAYS2 = '<div class="card">' + dayrow('Day 1', 'Stairs day', 'Done', TK.replace('class="tk"', 'class="tk" style="width:32px;height:32px"'), True) + dayrow('Day 2', 'Shelf day', '2 of 8 sets done', chip('Open now', '#E4DAFF')) + '</div>'
def pick(name, sub, on): return '<div class="row"><span class="radio%s"></span><div class="g"><div class="nm">%s</div>%s</div></div>' % (' on' if on else '', name, '<div class="mu">%s</div>' % sub if sub else '')
BLOCK = ('<div class="card"><div class="row first"><div class="g"><div class="nm">Training block</div></div><span class="mu">Cellar block</span>' + DOWN + '</div>'
  + pick('Attic block', 'Current', False) + pick('Cellar block', 'Finished Dec 2', True) + '</div>')
DAYSHEET2 = sheet('Shelf day', '<div class="mu" style="display:flex;gap:8px;align-items:center;margin-top:4px">Cellar block %s</div>' % chip('Not current'), ACTS.replace('Wobble press, set 2 of 3', 'Broom curl, set 3 of 3')
  + sec('Cycle and day', cyc('2 of 2', 'Easy week &middot; Loads stay', nxt=False) + '<div style="height:14px"></div>' + DAYS2)
  + BLOCK + '<div class="card">' + act('Reset order', 'Back to the program&rsquo;s order').replace('class="row "', 'class="row first"') + '</div>', dim=80)
NOTCUR = scr(top('Shelf day', '<span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">2 of 8 sets done %s</span>' % chip('Not current'), rb(MORE)) + fib(2, 8), None)

# ---------- 2. warm-ups ----------
def gen_row(t, s, mark, first=False): return '<div class="row%s" style="%s"><div class="g"><div class="nm">%s</div><div class="mu">%s</div></div>%s</div>' % ('', SOLID, t, s, mark)
GENERAL = ('<div class="card p" style="padding-bottom:6px"><div class="top"><div><div class="d" style="font-size:24px">General warm-up</div><div class="mu" style="margin:4px 0 10px">1 of 3 done</div></div>' + DOWN.replace('width="18" height="18"', 'width="22" height="22"') + '</div>'
  + gen_row('Walk to the kettle', '3 min', TK) + gen_row('Arm circles', '10 each way', NO) + gen_row('Wave at the fridge', 'Optional', NO) + '</div>')
GENERALDONE = '<div class="card">' + row('', 'General warm-up', '2 of 3 done, the rest is optional', TK.replace('class="tk"', 'class="tk" style="width:32px;height:32px"') + CH, 'first') + '</div>'
WARM = ('<div style="%s;margin-top:10px"><div class="sub"><span>Warm-up, 2 sets</span><span style="display:flex;gap:10px"><span class="rb" aria-label="Fewer warm-up sets">%s</span><span class="rb" aria-label="More warm-up sets">%s</span></span></div>' % (SOLID, MINUS, PLUSI)
  + setline('Warm-up 1', '30', '8', TK, sub='50% of 60 lb', style=SOLID) + setline('Warm-up 2', '45', '4', NO, sub='75% of 60 lb', style=SOLID) + '</div>')
TEAPOT = card(head('Teapot row') + '<div class="mu" style="margin-top:8px">Last time: 60 lb, 9, 9 and 9 reps</div>' + WARM + now(1, '60', '9')
  + setline('Set 2', '60', '9', NO, 'todo') + setline('Set 3', '60', '9', NO, 'todo'))
WARMUPS = page('Push day', '0 of 9 sets done', fib(0, 9) + GENERAL + TEAPOT + sec('Next', '<div class="card">%s%s</div>' % (link('', 'Wobble press', '3 sets of 7, 45 lb').replace('class="row "', 'class="row first"'), link('', 'Kettle raise', '3 sets of 12, 15 lb'))))
WARMFOLD = page('Push day', '0 of 9 sets done', fib(0, 9) + GENERALDONE + card(head('Teapot row') + '<div class="mu" style="margin-top:8px">Last time: none yet</div>'
  + '<div style="%s;margin-top:10px"><div class="sub"><span>Warm-up, 2 sets</span><span style="display:flex;gap:10px"><span class="rb">%s</span><span class="rb">%s</span></span></div>' % (SOLID, MINUS, PLUSI)
  + setline('Warm-up 1', '', '8', NO, sub='50% of your working weight', style=SOLID) + setline('Warm-up 2', '', '4', NO, sub='75% of your working weight', style=SOLID)
  + '<p class="mu" style="margin:4px 0 12px">Type a weight for set 1 to see the warm-up weights.</p></div>'
  + '<div style="%s;padding:14px 0 16px"><div class="nm" style="margin-bottom:10px">Set 1, now</div>%s<div class="pill lime full" style="margin-top:14px">Done, start rest</div></div>' % (SOLID, fields('<span style="color:#8D86A8">0</span>', '9'))
  + setline('Set 2', '', '9', NO, 'todo')))

# ---------- 3. extra lines on the open card ----------
EXTRAS = card(head('Wobble press') + '<div style="margin:6px 0 2px">%s</div>' % chip('Mind the lamp', SUN) + NOTE
  + say('Swapped in', 'for Ladder press, this workout only. <span class="lk">Use original</span>')
  + say('Superset', 'with Teapot row. They take turns.')
  + say('Drop set.', 'After set 3, take 10 lb off and go again.')
  + '<div class="mu" style="margin-top:6px">Last time: 40 lb, 11, 11 and 12 reps</div>'
  + setline('Set 1', '45', '7', TK, style=SOLID + ';margin-top:8px') + now(2, '45', '7') + setline('Set 3', '45', '7', NO, 'todo'))
LINES = page('Push day', '1 of 9 sets done', fib(1, 9) + EXTRAS + sec('Next', '<div class="card">%s%s</div>' % (link('', 'Teapot row', 'Superset with Wobble press').replace('class="row "', 'class="row first"'), link('', 'Kettle raise', '3 sets of 12, 15 lb'))))

# ---------- 4 and 5. the exercise sheet, unfolded ----------
def kv(k, v): return '<div class="kv"><div class="nm">%s</div><div>%s</div></div>' % (k, v)
NOTEBOX = '<div><div class="h">Your note</div><div class="card p" style="box-shadow:none"><div>Elbows in. Seat at 4.</div></div><div class="mu" style="margin-top:8px">Stays with this exercise. Shows on your watch.</div></div>'
def openrow(n, right=''): return '<div class="row" style="border-bottom:0"><div class="g"><div class="nm">%s</div></div>%s%s</div>' % (n, right, DOWN)
HOW = ('<div class="unf">' + kv('The plan', '3 sets of 7 to 11 reps, effort 8 of 10, rest 1:45 min').replace('class="kv"', 'class="kv" style="border-top:0;padding-top:0"')
  + kv('Last time', 'Cycle 1, Tue, Jan 8: 40 lb &times; 11, 11 and 12 reps')
  + kv('Target', '45 lb &times; 7 reps. Every set reached 11, so add 5 lb.<div class="pill sm" style="margin-top:10px;display:flex;width:max-content">Use target</div>')
  + kv('Cue', 'Keep the broom level.')
  + kv('For this day', 'Slow on the way down.')
  + kv('How to progress', 'Add reps until every set reaches 11. Then add weight and start again at 7.')
  + kv('Load step', '<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><div class="num" style="width:96px">5</div><span class="u">lb</span><span class="mu" style="margin-left:8px">added each time</span></div>') + '</div>')
HOWSHEET = sheet('Wobble press', '', '<div class="card">' + act('Swap for another exercise').replace('class="row "', 'class="row first"') + act('Skip it today') + act('Add a set') + act('Remove a set') + act('Rest time', '', val('1:45', 'min') + CH) + act('Move up or down')
  + openrow('How to do it') + HOW + '</div>', dim=60)
RESTU = ('<div class="unf"><div style="display:flex;align-items:center;gap:12px"><span class="rb" aria-label="Shorter rest time">%s</span><div class="num" style="flex:1">1:45 <span class="u" style="margin-left:6px">min</span></div><span class="rb" aria-label="Longer rest time">%s</span></div>' % (MINUS, PLUSI)
  + '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px"><span class="mu">The program says 1:30 min.</span><span class="pill sm">Use program time</span></div></div>')
MOVEU = ('<div class="unf"><div style="display:flex;gap:10px"><span class="pill sm off" style="flex:1">%s Move up</span><span class="pill sm" style="flex:1">%s Move down</span></div><div class="mu" style="margin-top:10px">It is 1st of 3 today.</div></div>' % (UPA.replace('#14102B', '#4A4563'), DNA))
RESTSHEET = sheet('Wobble press', '', NOTEBOX + '<div class="card">' + act('Swap for another exercise').replace('class="row "', 'class="row first"') + act('Skip it today') + act('Add a set') + act('Remove a set')
  + openrow('Rest time') + RESTU + openrow('Move up or down') + MOVEU + act('How to do it') + '</div>')

# ---------- 6. below Next ----------
def done(n, s, right=CH, first=False): return row('', n, s, right, 'first' if first else '')
DONEL = '<div class="card">' + done('Wobble press', '3 sets: 45 lb &times; 7, 7 and 6 reps', TK.replace('class="tk"', 'class="tk" style="width:32px;height:32px"') + CH, True) + done('Kettle raise', 'Not done today', chip('Skipped') + CH) + '</div>'
WAS = '<div class="card">' + row('', 'Ladder press', '', val('40', 'lb') + '<span class="nm">&times;</span>' + val('11', 'reps'), 'first') + row('', 'Ladder press', '', val('40', 'lb') + '<span class="nm">&times;</span>' + val('10', 'reps')) + '</div>'
BELOW = page('Push day', '3 of 6 sets done', fib(3, 6) + card(head('Teapot row') + '<div class="mu" style="margin-top:8px">Last time: 60 lb, 9, 9 and 9 reps</div>' + '<div style="margin-top:8px"></div>' + now(1, '60', '9') + setline('Set 2', '60', '9', NO, 'todo') + setline('Set 3', '60', '9', NO, 'todo'))
  + sec('Next', '<div class="card">%s</div>' % link('', 'Spoon fly', '2 sets of 15, 10 lb').replace('class="row "', 'class="row first"'))
  + sec('Done', DONEL) + sec('Logged before the plan changed', WAS, 'The program changed. These sets keep their old name.'))
SKIPPED = page('Push day', '3 of 6 sets done', fib(3, 6) + card(head('Kettle raise') + '<p style="margin:8px 0 14px">Skipped today. Its sets do not count.</p><div class="pill full">Bring back</div>')
  + sec('Next', '<div class="card">%s%s</div>' % (link('', 'Teapot row', '3 sets of 10, 60 lb').replace('class="row "', 'class="row first"'), link('', 'Spoon fly', '2 sets of 15, 10 lb')))
  + sec('Done', '<div class="card">' + done('Wobble press', '3 sets: 45 lb &times; 7, 7 and 6 reps', TK.replace('class="tk"', 'class="tk" style="width:32px;height:32px"') + CH, True) + '</div>'))

# ---------- 7. day done ----------
SM = TK.replace('class="tk"', 'class="tk" style="width:32px;height:32px"')
DAYDONE = page('Push day', '9 of 9 sets done', fib(9, 9)
  + '<div class="card p"><div style="display:flex;gap:12px;align-items:flex-start"><div style="flex:1"><div class="d" style="font-size:28px">Push day is done.</div><div class="mu" style="margin-top:6px">9 sets logged in 48 min. Started Tue, Jan 15.</div></div>' + tor('proud', 64) + '</div>'
  + '<div class="pill lime full" style="margin-top:16px">Open the next day</div><div class="mu" style="margin-top:10px;text-align:center">Next is Day 2, Pull day.</div></div>'
  + '<div class="card p">' + '<div class="nm">Cycle 1 of 2, Ladder weeks</div><div style="margin-top:2px">Add reps before you add weight.</div></div>'
  + sec('Done', '<div class="card">' + done('General warm-up', '2 of 3 done', SM + CH, True) + done('Wobble press', '3 sets: 45 lb &times; 7, 7 and 6 reps', SM + CH) + done('Teapot row', '3 sets: 60 lb &times; 9, 9 and 8 reps', SM + CH) + done('Kettle raise', 'Not done today', chip('Skipped') + CH) + '</div>'))

# ---------- 8. correct a done set, and no note yet ----------
FIX = card(head('Wobble press') + NOTE + LAST
  + '<div style="%s;margin-top:8px;padding:14px 0 16px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px"><span class="nm">Set 1, done</span>%s</div>%s' % (SOLID, SM, fields('45', '6'))
  + '<div style="display:flex;gap:10px;margin-top:14px"><div class="pill sm" style="flex:1">Save</div><div class="pill sm" style="flex:1">Mark not done</div></div></div>'
  + setline('Set 2, next', '45', '7', NO, 'todo') + setline('Set 3', '45', '7', NO, 'todo'))
CORRECT = page('Push day', '1 of 9 sets done', fib(1, 9) + FIX + sec('Next', REST.replace('class="row "', 'class="row first"', 1)))
NONOTE = page('Push day', '1 of 9 sets done', fib(1, 9) + card(head('Wobble press') + '<div class="mu" style="margin-top:8px">Last time: 40 lb, 11, 11 and 12 reps</div>'
  + setline('Set 1', '45', '7', TK, style=SOLID + ';margin-top:8px') + now(2, '45', '7') + setline('Set 3', '45', '7', NO, 'todo')) + sec('Next', REST.replace('class="row "', 'class="row first"', 1)))
NONOTESHEET = sheet('Wobble press', '', '<div><div class="h">Your note</div><div class="card p" style="box-shadow:none"><div class="mu">Seat height, grip, a cue</div></div><div class="mu" style="margin-top:8px">Stays with this exercise. Shows on your watch.</div></div>'
  + '<div class="card">' + act('Swap for another exercise').replace('class="row "', 'class="row first"') + act('Skip it today') + act('Add a set') + act('Remove a set') + act('Rest time', '', val('1:45', 'min') + CH) + act('Move up or down') + act('How to do it') + '</div>')

SHOTS = [
 ('01-day-dots', 'The dots beside the day', 'Focus, next set, the guide, then cycle and day', DAYSHEET),
 ('02-day-dots-other-block', 'With two blocks, looking at an old one', 'Not current chip, block picker, Reset order', DAYSHEET2),
 ('03-warm-ups', 'Warm-ups', 'The day&rsquo;s warm-up on top, the exercise&rsquo;s own before set 1', WARMUPS),
 ('04-warm-ups-folded', 'Warm-up done, and no weight yet', 'The day&rsquo;s warm-up folds to one line', WARMFOLD),
 ('05-extra-lines', 'Extra lines on the open card', 'Shown only when the program has them', LINES),
 ('06-how-to-do-it', 'How to do it, unfolded', 'Plan, last time, target, cue, progress, load step', HOWSHEET),
 ('07-rest-and-move', 'Rest time and Move, unfolded', 'They open in place in the sheet', RESTSHEET),
 ('08-done-and-skipped', 'Below Next', 'Done, skipped, and sets from before a plan change', BELOW),
 ('09-skipped-open', 'A skipped exercise, opened', 'One button brings it back', SKIPPED),
 ('10-day-done', 'Day done', 'One lime button, then the cycle note', DAYDONE),
 ('11-correct-a-set', 'Tap a done set to correct it', 'Save, or mark it not done', CORRECT),
 ('12-no-note', 'No note yet', 'Nothing shows on the card', NONOTE),
 ('13-no-note-sheet', 'No note yet, the dots', 'The empty field says what to type', NONOTESHEET),
]
BOARDS = {
 'train-day-dots': ('The dots beside the day', [0, 1]),
 'train-warm-ups': ('Warm-ups', [2, 3]),
 'train-card-lines': ('Extra lines, and correcting a set', [4, 10, 11]),
 'train-exercise-dots': ('The exercise dots, unfolded', [5, 6, 12]),
 'train-done': ('Done, skipped and day done', [7, 8, 9]),
}
def write(name, body): open(name + '.html', 'w').write('<!doctype html><meta charset="utf-8"><style>%s%s</style><body><div id="b" style="width:max-content">%s</div></body>' % (CSS, EXTRA, body))
for k, t, s, x in SHOTS:
    write(k, '<div class="single">%s</div>' % cell(t, s, x))
for k, (t, ix) in BOARDS.items():
    write(k, board(t, 'Made-up numbers and exercise names.', [cell(SHOTS[i][1], SHOTS[i][2], SHOTS[i][3]) for i in ix]))
write('00-not-current-top', '<div class="single">%s</div>' % cell('Not current, with the sheet closed', 'The chip sits beside the count', NOTCUR))
