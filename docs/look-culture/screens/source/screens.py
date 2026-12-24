# mTOR: the screens the Riptide Culture look had not drawn yet (phone and watch).
# Shapes come from docs/look-culture/source/gen.py. Run it from an empty folder: python3 -I path/to/screens.py
# Writes project/*.dc.html + canvas.json (Design canvas) and preview/*.html (plain, for local pictures).
import json, os, re, sys, tempfile, math
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,'..','..','source'))
_o=os.getcwd(); _t=tempfile.mkdtemp(); os.chdir(_t); import gen as B; os.chdir(_o)
os.makedirs('project',exist_ok=True); os.makedirs('preview',exist_ok=True)
INK,MUTED,VIOLET,LIME,AQUA,PINK,BLUSH,CORAL,SUN,LILAC,GROUND=B.INK,B.MUTED,B.VIOLET,B.LIME,B.AQUA,B.PINK,B.BLUSH,B.CORAL,B.SUN,B.LILAC,B.GROUND
DISP,MONO,LABEL,CARD,PILL,PILLS,FIELD,TICK=B.DISP,B.MONO,B.LABEL,B.CARD,B.PILL,B.PILLS,B.FIELD,B.TICK
cell,tor,molecule,fibre,sticker,dish,icon,wordmark=B.cell,B.tor,B.molecule,B.fibre,B.sticker,B.dish,B.icon,B.wordmark
DASH='border-top: 2px dashed #14102B'
LINKS={'Today':'Main.dc.html','Foods':'Foods.dc.html','Train':'Train.dc.html','Progress':'Charts.dc.html'}
def nav(cur):
    out=[]
    for n in ['Today','Foods','+','Train','Progress']:
        if n=='+':
            out.append('<a aria-label="Log a meal" href="Foods.dc.html" class="btn" style="flex: none; width: 58px; height: 58px; margin-top: -24px; border-radius: 999px; background: #C6F432; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: center; box-sizing: border-box; position: relative"><svg aria-hidden="true" width="54" height="54" viewBox="0 0 54 54" style="position: absolute; left: 0; top: 0"><circle cx="27" cy="27" r="21.5" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 7.5"></circle></svg><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg></a>'); continue
        on=n==cur
        out.append('<a href="%s" style="%s"%s><span style="width: 44px; height: 28px; border-radius: 999px; background: %s; display: flex; align-items: center; justify-content: center">%s</span><span style="font-weight: %s">%s</span></a>'%(LINKS[n],B.TABSTYLE,' aria-current="page"' if on else '',INK if on else 'transparent',icon(n,'#FFFFFF' if on else INK),'500' if on else '400',n))
    return '<nav aria-label="Tabs" style="flex: none; display: flex; align-items: flex-start; background: #FFFFFF; border-top: 2px solid #14102B; padding: 0 4px 12px">%s</nav>'%''.join(out)
files={}
def page(name,title,body,cur,h,gap=18):
    inner='<div style="flex: 1; overflow: hidden; padding: 18px 16px 24px; display: flex; flex-direction: column; gap: %dpx">%s</div>'%(gap,body)
    files[name]=(B.HEAD.replace('@@TITLE@@',title)+B.root(390,h,inner+(nav(cur) if cur else ''))+B.tail(390,h),390,h)
CLOSE='<a aria-label="Close" href="Main.dc.html" class="btn" style="flex: none; width: 44px; height: 44px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg></a>'
def sheet(name,micro,title,body,h=844,top=64):
    """A sheet: the page behind is dimmed, the sheet rises from the bottom."""
    s='<div aria-hidden="true" style="flex: none; height: %dpx; background: #14102B; opacity: 0.62"></div>'%top
    s+='<div style="flex: 1; margin-top: -26px; position: relative; background-color: #FBF7FF; background-image: radial-gradient(#D5C8F5 1.2px, transparent 1.4px); background-size: 16px 16px; border-top: 2px solid #14102B; border-radius: 28px 28px 0 0; padding: 20px 16px 34px; display: flex; flex-direction: column; gap: 16px; overflow: hidden">'
    s+='<div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px"><div><div style="%s; color: #4A4563">%s</div><h1 style="margin: 2px 0 0; %s; font-size: 28px; line-height: 1.1">%s</h1></div>%s</div>%s</div>'%(LABEL,micro,DISP,title,CLOSE,body)
    files[name]=(B.HEAD.replace('@@TITLE@@',title)+B.root(390,h,s)+B.tail(390,h),390,h)
def h1(t,micro='',right=''):
    return '<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 8px"><div>%s<h1 style="margin: %s; %s; font-size: 40px; line-height: 1">%s</h1></div>%s</div>'%('<div style="%s; color: #4A4563">%s</div>'%(LABEL,micro) if micro else '','4px 0 0' if micro else '0',DISP,t,right)
def btn(t,pri=False,full=False,small=False,extra=''):
    return '<button class="btn" style="%s; %s%s%s">%s</button>'%(PILLS if small else PILL,'background: #C6F432; ' if pri else 'background: #FFFFFF; ','width: 100%; ' if full else '',extra,t)
def lead(text,*btns,mascot=''):
    b=''.join(btn(t,i==0) for i,t in enumerate(btns))
    return '<div style="display: flex; gap: 12px; align-items: flex-start">%s<div style="flex: 1; display: flex; flex-direction: column; gap: 12px"><p style="margin: 0; font-size: 20px; font-weight: 700; line-height: 1.25">%s</p>%s</div></div>'%(mascot,text,'<div style="display: flex; gap: 10px; flex-wrap: wrap">%s</div>'%b if b else '')
def segc(parts,cur):
    return '<div role="group" style="display: flex; border: 2px solid #14102B; border-radius: 999px; overflow: hidden; background: #FFFFFF">%s</div>'%''.join('<button aria-pressed="%s" style="flex: 1; height: 44px; padding: 0 12px; border: none; font-size: 14px; font-weight: 700; background: %s; color: %s">%s</button>'%('true' if p==cur else 'false',INK if p==cur else '#FFFFFF','#FFFFFF' if p==cur else INK,p) for p in parts)
def field(label,val='',ph='',solo=False):
    return '<label style="flex: %s; min-width: 0; display: flex; flex-direction: column; gap: 6px; %s; color: #4A4563">%s<input value="%s" placeholder="%s" style="%s; font-family: \'DM Sans\', sans-serif; letter-spacing: 0"></label>'%('none' if solo else '1',LABEL,label,val,ph,FIELD)
def card(body,label='',stk='',pad='',extra=''):
    return '<section style="%s; display: flex; flex-direction: column; gap: 10px; %s%s">%s%s%s</section>'%(CARD,pad,extra,'<div style="position: absolute; right: 12px; top: -13px">%s</div>'%stk if stk else '','<div style="%s; color: #4A4563">%s</div>'%(LABEL,label) if label else '',body)
CHEV='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="flex: none"><path d="M9 5l7 7-7 7"></path></svg>'
def row(nm,sub,first=False,left='',right=CHEV,chip=''):
    s='<span style="font-size: 14px; color: #4A4563">%s</span>'%sub if sub else ''
    if chip: s='<span style="%s; align-self: flex-start; background: #FFC736; border: 2px solid #14102B; border-radius: 999px; padding: 1px 9px">%s</span>'%(LABEL,chip)
    return '<button style="display: flex; align-items: center; gap: 10px; width: 100%%; min-height: 60px; padding: 8px 0; border: none; background: none; text-align: left; color: #14102B; %s">%s<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 500">%s</span>%s</span>%s</button>'%('' if first else DASH,left,nm,s,right)
def switch(label,on):
    return '<button role="switch" aria-checked="%s" style="display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%%; min-height: 48px; border: none; background: none; padding: 0; text-align: left; color: #14102B; font-weight: 500">%s<span aria-hidden="true" style="flex: none; width: 60px; height: 32px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: %s; display: flex; align-items: center; justify-content: %s; padding: 0 3px"><span style="width: 22px; height: 22px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2px solid #14102B"></span></span></button>'%('true' if on else 'false',label,LIME if on else LILAC,'flex-end' if on else 'flex-start')
def note(t): return '<p style="margin: 0; font-size: 14px; color: #4A4563">%s</p>'%t
def num(v,u): return '<div style="text-align: right; flex: none"><div style="%s; font-size: 20px; line-height: 1.1; font-variant-numeric: tabular-nums">%s</div><div style="%s; color: #4A4563">%s</div></div>'%(DISP,v,LABEL,u)
def lamp(on,word,rest):
    return '<div style="display: flex; align-items: center; gap: 8px; min-height: 26px"><span aria-hidden="true" style="flex: none; width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; background: %s; border: 2px %s #14102B; box-shadow: %s"></span><span style="font-size: 14px"><b>%s</b> %s</span></div>'%(LIME if on else '#FFFFFF','solid' if on else 'dashed','0 0 0 3px #E9FBA6' if on else 'none',word,rest)
def swi(on): return '<div role="img" aria-label="mTOR switch is %s" style="width: 84px; height: 36px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: %s; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: %s; padding: 0 3px">%s<span style="width: 26px; height: 26px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2px solid #14102B"></span>%s</div>'%('on' if on else 'off',LIME if on else LILAC,'space-between' if on else 'flex-start','<span style="%s; padding-left: 8px">ON</span>'%LABEL if on else '','' if on else '<span style="%s; padding-left: 8px">OFF</span>'%LABEL)
GEAR='<a aria-label="Settings" href="Settings.dc.html" class="btn" style="flex: none; width: 44px; height: 44px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; background: #FFFFFF; display: flex; align-items: center; justify-content: center">%s</a>'%icon('Settings',INK,22)
BLOBR='border-radius: 30px 38px 32px 42px / 36px 30px 42px 32px'

# ================= PHONE =================
# ---- 1. Today, first day: nothing logged, no program ----
def hero(kcal,prot,eaten,target,pct,filled,carbs,fat,lamps,on,head,nxt,day='REST DAY',over=False):
    beads=''.join('<span style="position: relative; width: 13px; height: 13px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; background: %s; top: %dpx"></span>'%(LIME if i<filled else VIOLET,3 if i%2 else -3) for i in range(19))
    bar='<div style="height: 100%%; width: %d%%; box-sizing: border-box; border-right: 2px solid #14102B; background: repeating-linear-gradient(115deg, %s 0 8px, #14102B 8px 9.5px)"></div>'%(pct,CORAL if over else AQUA) if pct else ''
    inner='<div style="display: flex; flex-direction: column; gap: 12px; color: #FFFFFF"><div style="display: flex; align-items: center; justify-content: space-between"><span style="%s">INSIDE THE CELL</span><span style="%s">%s</span></div>'%(LABEL,LABEL,day)
    inner+='<div style="display: flex; gap: 16px"><div style="flex: 1"><span style="%s; font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums">%s</span><div style="%s; margin-top: 4px">%s</div></div><div style="flex: 1"><span style="%s; font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums">%s</span><div style="%s; margin-top: 4px">g protein left</div></div></div>'%(DISP,kcal,LABEL,'kcal over' if over else 'kcal left',DISP,prot,LABEL)
    inner+='<div style="display: flex; flex-direction: column; gap: 5px"><div style="display: flex; justify-content: space-between; %s"><span>ENERGY</span><span>%s of %s kcal</span></div><div style="height: 22px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: #E4DAFF; overflow: hidden">%s</div></div>'%(LABEL,eaten,target,bar)
    inner+='<div style="display: flex; flex-direction: column; gap: 5px"><div style="display: flex; justify-content: space-between; %s"><span>PROTEIN CHAIN</span><span>1 bead = 10 g</span></div><div aria-hidden="true" style="position: relative; height: 22px; display: flex; align-items: center; justify-content: space-between"><span style="position: absolute; left: 4px; right: 4px; top: 10px; height: 2px; background: #14102B"></span>%s</div></div>'%(LABEL,beads)
    inner+='<div style="font-size: 14px">%s</div>'%('Carbs <b>%s g</b> left. Fat <b>%s g</b> left.'%(carbs,fat))
    inner+='<section aria-label="Growth switch" style="background: #FFFFFF; color: #14102B; border: 2px solid #14102B; %s; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; gap: 10px"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="%s; color: #4A4563; margin-bottom: 2px">3 SIGNALS</span>%s</div><div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 6px">%s%s<span style="%s; color: #4A4563">mTOR SWITCH</span></div></div><div style="%s; padding-top: 10px"><b>%s</b> %s</div></section></div>'%(BLOBR,LABEL,''.join(lamp(*l) for l in lamps),tor(on,60),swi(on),LABEL,DASH,head,nxt)
    return cell(358,520,VIOLET,inner,pad=24)
top=lambda date: '<div style="display: flex; align-items: center; justify-content: space-between">%s<div style="display: flex; align-items: center; gap: 10px"><span style="%s; color: #4A4563">%s</span>%s</div></div>'%(wordmark(26),LABEL,date,GEAR)
daysw='<div style="display: flex; border: 2px solid #14102B; border-radius: 999px; overflow: hidden; background: #FFFFFF; flex: none"><button aria-pressed="false" style="height: 44px; padding: 0 12px; border: none; font-size: 14px; font-weight: 700; background: #FFFFFF; color: #14102B">Training day</button><button aria-pressed="true" style="height: 44px; padding: 0 12px; border: none; font-size: 14px; font-weight: 700; background: #14102B; color: #FFFFFF">Rest day</button></div>'
b=top('MON, JAN 4')+'<div style="margin-top: -6px">%s</div>'%h1('Today',right=daysw)
b+=hero('2,600','190','0','2,600',0,0,'255','80',[(True,'Lift','is in, rest day'),(False,'Protein','190 g to go'),(False,'Energy','2,210 kcal to go')],False,'1 of 3 signals in.','Log your first meal to wake Tor up.')
b+=card('<div><h2 style="margin: 0; %s; font-size: 20px">No training program yet</h2><div style="font-size: 14px; color: #4A4563">Load a program file and your workout shows up here.</div></div>%s<div>%s</div>'%(DISP,fibre(0,5),btn('Load program file',small=True,extra='padding: 0 16px')),"TODAY'S WORKOUT")
b+='<section style="%s; display: flex; align-items: center; gap: 14px">%s<div style="flex: 1; display: flex; flex-direction: column; gap: 8px; align-items: flex-start"><div><div style="%s; color: #4A4563">WEIGHT</div><div style="font-size: 14px; color: #4A4563; margin-top: 2px">No weigh-in yet. The dish is empty.</div></div>%s</div></section>'%(CARD,dish(92,'<span style="%s; font-size: 20px; line-height: 1; color: #4A4563">?</span><span style="%s; color: #4A4563">lb</span>'%(DISP,LABEL),'#FFFFFF','border-style: dashed; box-shadow: none'),LABEL,btn('Log weight',small=True,extra='padding: 0 16px'))
b+=card('<div style="display: flex; align-items: center; gap: 12px">%s<div style="flex: 1"><h2 style="margin: 0; %s; font-size: 20px">Nothing eaten yet</h2><div style="font-size: 14px; color: #4A4563">Tap the plus to log a meal.</div></div></div>'%(molecule(0,0,0),DISP),'MEALS')
page('Main.dc.html','Today, first day',b,'Today',1290)

# ---- 2. Today, over target ----
b=top('SAT, JAN 9')+'<div style="margin-top: -6px">%s</div>'%h1('Today',right=daysw)
b+=hero('180','0','2,780','2,600',100,19,'0','0',[(True,'Lift','is in, rest day'),(True,'Protein','is in'),(True,'Energy','is in')],True,'3 of 3 signals in.','The switch is on. You are 180 kcal over for the day.',over=True)
b+='<div role="status" style="display: flex; align-items: center; gap: 10px; background: #FFE3DF; border: 2px solid #14102B; border-radius: 16px; padding: 10px 14px"><span aria-hidden="true" style="flex: none; width: 18px; height: 18px; border-radius: 99px; background: #FF6B5E; border: 2px solid #14102B"></span><span><b>Over by 180 kcal.</b> The energy bar is coral while you are over.</span></div>'
page('Over.dc.html','Today, over target',b,'Today',860)

# ---- 3. Foods ----
def frow(name,sub,kcal,p,c,f,first=False,chip=''):
    return row(name,sub,first,molecule(p,c,f),num(kcal,'kcal'),chip)
b=h1('Foods')+lead('12 ingredients saved. 2 use estimated macros.','Check them','Add ingredient')
b+=segc(['Ingredients · 12','Meals · 4'],'Ingredients · 12')
b+=field('SEARCH INGREDIENTS','','Try: rice',True)
b+='<div style="display: flex; gap: 8px">%s%s</div>'%(btn('+ Recipe',small=True,extra='padding: 0 14px'),btn('Search USDA',small=True,extra='padding: 0 14px'))
b+='<section style="%s; padding: 6px 16px">%s</section>'%(CARD,frow('Chicken breast, cooked','Per 100 g. P 31, C 0, F 4','165',31,0,4,True)+frow('Greek yogurt, plain','Per 170 g tub. P 17, C 6, F 0','100',17,6,0)+frow('Jasmine rice, cooked','Per 100 g. P 3, C 28, F 0','130',3,28,0)+frow('Olive oil','Per 1 tbsp. P 0, C 0, F 14','120',0,0,14)+frow('Salmon fillet, baked','','206',22,0,13,chip='ESTIMATE')+frow('Sourdough bread','Per slice. P 4, C 18, F 1','95',4,18,1))
b+=note('The molecule shows the mix: protein top left, carbs right, fat below.')
page('Foods.dc.html','Foods',b,'Foods',950,16)

# ---- 4. New ingredient (sheet) ----
b='<p style="margin: 0">Type the numbers from the label. The molecule grows as you type.</p>'
b+='<div style="display: flex; align-items: center; gap: 14px; background: #FFFFFF; border: 2px dashed #14102B; %s; padding: 12px 16px">%s<div><div style="%s; color: #4A4563">ITS MOLECULE</div><div style="font-weight: 700">Mostly protein, some fat.</div><div style="font-size: 14px; color: #4A4563">165 kcal per 100 g</div></div></div>'%(BLOBR,molecule(31,0,4,64),LABEL)
b+=field('NAME','Chicken breast, cooked',solo=True)
b+='<div style="display: flex; gap: 10px">%s%s</div>'%(field('SERVING','100'),field('UNIT','g'))
b+='<div style="display: flex; gap: 10px">%s%s</div>'%(field('KCAL','165'),field('PROTEIN G','31'))
b+='<div style="display: flex; gap: 10px">%s%s</div>'%(field('CARBS G','0'),field('FAT G','4'))
b+=note('Protein, carbs and fat add up to 160 kcal. The label says 165. That is close enough.')
b+='<div style="flex: 1"></div>'+btn('Save ingredient',True,True)
sheet('Ingredient.dc.html','FOODS','New ingredient',b)

# ---- 5. New meal (sheet) ----
def ing(name,g,kcal,p,c,f,first=False):
    return '<div style="display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 6px 0; %s">%s<div style="flex: 1; min-width: 0"><div style="font-weight: 500">%s</div><div style="font-size: 14px; color: #4A4563">%s kcal</div></div><input aria-label="Grams of %s" value="%s" inputMode="numeric" style="%s; width: 76px; text-align: right"><span style="%s; color: #4A4563">g</span></div>'%('' if first else DASH,molecule(p,c,f),name,kcal,name,g,FIELD,LABEL)
b='<p style="margin: 0">Name it, set the grams, then Save. It shows up on the meal sheet after that.</p>'+field('NAME','Chicken rice bowl',solo=True)
b+='<section style="%s; padding: 6px 16px">%s<div style="%s; padding: 8px 0">%s</div></section>'%(CARD,ing('Chicken breast, cooked','150','248',46,0,6,True)+ing('Jasmine rice, cooked','250','325',8,70,1)+ing('Olive oil','7','62',0,0,7),DASH,btn('+ Add ingredient',small=True,extra='padding: 0 14px'))
b+='<div style="display: flex; align-items: center; gap: 14px; background: #D8F8F4; border: 2px solid #14102B; %s; padding: 12px 16px">%s<div style="flex: 1"><div style="%s; color: #2B2547">THE WHOLE MEAL</div><div style="%s; font-size: 28px; line-height: 1.1">635 kcal</div><div style="font-size: 14px">P 54 g, C 70 g, F 14 g</div></div></div>'%(BLOBR,molecule(54,70,14,64),LABEL,DISP)
b+='<div style="flex: 1"></div>'+btn('Save meal',True,True)
sheet('NewMeal.dc.html','FOODS','New meal',b)

# ---- 6. Log weight (sheet) ----
big=dish(168,'<span style="%s; font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums">182.4</span><span style="%s">lb</span><span style="position: absolute; left: 30px; top: 30px; width: 9px; height: 9px; border-radius: 9px; background: #FF9BDD; border: 2px solid #14102B"></span><span style="position: absolute; right: 26px; bottom: 30px; width: 12px; height: 12px; border-radius: 12px; background: #FF9BDD; border: 2px solid #14102B"></span><span style="position: absolute; right: 44px; top: 24px; width: 6px; height: 6px; border-radius: 9px; background: #FF9BDD; border: 2px solid #14102B"></span>'%(DISP,LABEL))
b='<p style="margin: 0">Enter your weight, then tap Save.</p><div style="display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 6px 0">%s<div style="display: flex; align-items: center; gap: 8px; font-size: 14px"><span style="%s; background: #FF9BDD; border: 2px solid #14102B; border-radius: 999px; padding: 1px 9px">LAST</span>182.8 lb on Thursday</div></div>'%(big,LABEL)
b+='<div style="display: flex; gap: 10px">%s%s</div>'%(field('DATE','Fri, Jan 8'),field('WEIGHT (LB)','182.4'))
b+=field('BODY FAT %, OPTIONAL','','Leave empty to skip',True)
b+='<div style="flex: 1"></div>'+btn('Read now from Apple Health',full=True)+btn('Save',True,True)
sheet('Weight.dc.html','WEIGHT','Log weight',b,top=150)

# ---- 7. Train: the day, with cycle and day picker ----
def daypick(tag,name,state):
    bg={'on':INK,'full':LIME,'':'#FFFFFF'}[state]; fg='#FFFFFF' if state=='on' else INK
    return '<button aria-pressed="%s" style="flex: 1; min-width: 0; min-height: 56px; border: 2px solid #14102B; border-radius: 16px; background: %s; color: %s; padding: 6px 8px; text-align: left; display: flex; flex-direction: column; gap: 2px; %s"><span style="%s">%s</span><span style="font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">%s</span></button>'%('true' if state=='on' else 'false',bg,fg,'box-shadow: 3px 3px 0 #14102B' if state=='on' else '',LABEL,tag,name)
RB=lambda s,l: '<button aria-label="%s" style="flex: none; width: 44px; height: 44px; border-radius: 999px; border: 2px solid #14102B; background: #FFFFFF; font-size: 20px; font-weight: 700; color: #14102B; padding: 0">%s</button>'%(l,s)
def exmini(name,meta,done,total,chip=''):
    return '<section style="%s; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><h2 style="margin: 0; %s; font-size: 20px">%s</h2>%s</div><div style="font-size: 14px; color: #4A4563">%s</div>%s</section>'%(CARD,DISP,name,'<span style="%s; border: 2px solid #14102B; border-radius: 999px; padding: 2px 10px; flex: none; background: %s">%s</span>'%(LABEL,LIME if done==total else '#FFFFFF',chip) if chip else '',meta,fibre(done,total))
b='<div><div style="display: flex; align-items: center; justify-content: space-between; %s; color: #4A4563"><span>MADE-UP BLOCK A</span><a href="#guide" style="font-family: \'DM Sans\', sans-serif; font-size: 14px; font-weight: 700; letter-spacing: 0; min-height: 44px; display: flex; align-items: center">Program guide</a></div>%s</div>'%(LABEL,h1('Kitchen day'))
b+=lead('Next: Wobble press, set 2 of 3. 1 of 5 sets logged.','Go to next set','Focus')
b+='<div style="display: flex; align-items: center; gap: 12px">%s<div style="flex: 1; text-align: center"><div style="%s; color: #4A4563">BUILD · LOADS GO UP</div><div style="%s; font-size: 20px">Cycle 2 of 6</div></div>%s</div>'%(RB('‹','Previous cycle'),LABEL,DISP,RB('›','Next cycle'))
b+='<div style="display: flex; gap: 8px">%s%s%s%s</div>'%(daypick('DAY 1 ✓','Pantry','full'),daypick('DAY 2','Kitchen','on'),daypick('DAY 3','Garden',''),daypick('DAY 4','Attic',''))
b+='<section style="%s; padding: 4px 16px"><button aria-expanded="false" style="display: flex; align-items: center; justify-content: space-between; width: 100%%; min-height: 48px; border: none; background: none; padding: 0; color: #14102B; %s; font-size: 20px">General warm-up%s</button></section>'%(CARD,DISP,CHEV)
b+=exmini('Wobble press','Target 45 lb × 7. Rest 1:45.',1,3,'1 OF 3')+exmini('Teapot row','Target 60 lb, more reps than last time. Rest 1:30.',0,2,'0 OF 2')
page('Train.dc.html','Train, the day',b,'Train',860,16)

# ---- 8. Train: workout done ----
b=h1('Kitchen day','CYCLE 2 · MADE-UP BLOCK A')
b+='<div style="display: flex; flex-direction: column; gap: 6px; margin-top: -4px"><span style="font-size: 14px; color: #4A4563">5 of 5 sets done.</span>%s</div>'%fibre(5,5,22)
done='<div style="display: flex; align-items: center; gap: 14px; color: #14102B"><div style="flex: 1"><div style="%s; color: #2B2547">SIGNAL 1 IS IN</div><h2 style="margin: 2px 0 0; %s; font-size: 28px; line-height: 1.1">Workout done</h2><div style="margin-top: 4px">5 sets · 38 minutes</div></div>%s</div><div style="display: flex; gap: 10px; margin-top: 14px"><div style="flex: 1; background: #FFFFFF; border: 2px solid #14102B; border-radius: 14px; padding: 8px 12px"><div style="%s; font-size: 20px">2,450 lb</div><div style="%s; color: #4A4563">LIFTED IN ALL</div></div><div style="flex: 1; background: #FF9BDD; border: 2px solid #14102B; border-radius: 14px; padding: 8px 12px"><div style="%s; font-size: 20px">310 kcal</div><div style="%s; color: #2B2547">BURNED</div></div></div>'%(LABEL,DISP,'<div style="flex: none; width: 64px; height: 64px; border-radius: 999px; background: #FFFFFF; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: center"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></div>',DISP,LABEL,DISP,LABEL)
b+='<div style="margin: 6px 0 4px">%s</div>'%cell(358,196,LIME,done,pad=24,seed=11,beads='#FFFFFF')
b+='<div style="display: flex; align-items: center; gap: 12px; background: #FFFFFF; border: 2px dashed #14102B; %s; padding: 12px 16px">%s<div><b>2 signals to go.</b> Protein needs 40 g and Energy needs 525 kcal.</div></div>'%(BLOBR,tor(False,52))
b+=exmini('Wobble press','45 lb × 7, 7, 6. All sets logged.',3,3,'3 OF 3')+exmini('Teapot row','60 lb × 11, 10. Both sets logged.',2,2,'2 OF 2')
b+='<div style="display: flex; align-items: center; gap: 8px; font-size: 14px">%s Saved to Apple Health</div>'%TICK+btn('Open the next day',True,True)
page('Done.dc.html','Train, workout done',b,'Train',950,16)

# ---- 9. Train: no program ----
b=h1('Train')
empty='<div style="display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; padding: 30px 8px">%s<div><h2 style="margin: 0; %s; font-size: 20px">No training program yet.</h2><div style="color: #4A4563; margin-top: 4px">The dish is empty. Load a program file and your days grow here.</div></div>%s%s</div>'%(dish(132,tor(False,72),'#FFFFFF','border-style: dashed; box-shadow: none'),DISP,btn('Load program file',True),'')
b+='<section style="%s">%s</section>'%(CARD,empty)
b+=note('A program file is a .json file you export from your old tracker or write by hand. Settings, Training program explains the format.')
page('NoProgram.dc.html','Train, no program',b,'Train',844)

# ---- 10. Swap exercise (sheet) ----
b='<p style="margin: 0">Choose what to do instead of <b>Wobble press</b>, this workout only.</p>'
b+='<div role="status" style="display: flex; gap: 10px; background: #FFF3CF; border: 2px solid #14102B; border-radius: 16px; padding: 10px 14px; font-size: 14px"><span aria-hidden="true" style="flex: none; width: 18px; height: 18px; border-radius: 99px; background: #FFC736; border: 2px solid #14102B; margin-top: 1px"></span><span>The sets typed here are removed. Undo brings them back.</span></div>'
dumb='<span style="flex: none; width: 44px; height: 44px; box-sizing: border-box; border-radius: 99px; border: 2px solid #14102B; background: %s; display: flex; align-items: center; justify-content: center">'+icon('Train',INK,24)+'</span>'
b+='<section style="%s; padding: 6px 16px">%s<div style="%s; padding: 8px 0">%s</div></section>'%(CARD,row('Ladle press','Closest match · In the program',True,dumb%LIME,'')+row('Kettle push','Same muscles, lighter',False,dumb%'#FFFFFF','')+row('Whisk fly','Same muscles, cable',False,dumb%'#FFFFFF','')+row('Spatula dip','Uses body weight',False,dumb%'#FFFFFF',''),DASH,btn('Show all 14',small=True,extra='padding: 0 14px'))
sheet('Swap.dc.html','KITCHEN DAY','Swap exercise',b,top=190)

# ---- 11. Progress, charts ----
b=h1('Progress')+B.seg('Charts')
b+='<div style="display: flex; gap: 8px">%s%s%s%s</div>'%tuple('<button aria-pressed="%s" style="flex: 1; height: 44px; border: 2px solid #14102B; border-radius: 999px; background: %s; color: %s; font-size: 14px; font-weight: 700; padding: 0">%s</button>'%('true' if o else 'false',INK if o else '#FFFFFF','#FFFFFF' if o else INK,t) for t,o in [('30 days',False),('6 weeks',True),('6 months',False),('All',False)])
def bars(vals,target,labels,aria):
    W,H,L,Bm=322,160,34,22; hi=3200; y=lambda v: 10+(H-Bm-20)*(1-v/hi); bw=30; step=(W-L-20)/len(vals)
    s='<svg role="img" aria-label="%s" width="100%%" viewBox="0 0 %d %d" style="display: block">'%(aria,W,H)
    for gy in range(H-Bm-16,4,-16): s+='<path d="M%d %dH%d" stroke="#E4DAFF" stroke-width="1"></path>'%(L,gy,W)
    for i,(e,bu) in enumerate(vals):
        x=L+10+i*step
        s+='<rect x="%.1f" y="%.1f" width="%d" height="%.1f" rx="6" fill="#3DDBCB" stroke="#14102B" stroke-width="2"></rect>'%(x,y(e),bw,H-Bm-y(e))
        for k in range(1,int((H-Bm-y(e))/9)): s+='<path d="M%.1f %.1fl%d -5" stroke="#14102B" stroke-width="1.2"></path>'%(x+1,y(e)+k*9+3,bw-2)
        s+='<circle cx="%.1f" cy="%.1f" r="6" fill="#FF9BDD" stroke="#14102B" stroke-width="2"></circle>'%(x+bw/2,y(bu))
        s+='<text x="%.1f" y="%d" text-anchor="middle" font-family="DM Mono, monospace" font-size="12" fill="#4A4563">%s</text>'%(x+bw/2,H-5,labels[i])
    s+='<path d="M%d 4V%dH%d" fill="none" stroke="#14102B" stroke-width="2"></path><path d="M%d %.1fH%d" stroke="#14102B" stroke-width="2" stroke-dasharray="6 5"></path>'%(L,H-Bm,W,L,y(target),W)
    for v in (0,3000): s+='<text x="%d" y="%.1f" text-anchor="end" font-family="DM Mono, monospace" font-size="12" fill="#4A4563">%s</text>'%(L-6,y(v)+4,'3k' if v else '0')
    return s+'</svg>'
key=lambda col,t,shape='99px': '<span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; box-sizing: border-box; border-radius: %s; background: %s; border: 2px solid #14102B"></span>%s</span>'%(shape,col,t)
b+=B.chartcard('FIG. 3','FOOD AND BURN, WEEKLY AVERAGE','You ate 240 kcal under your burn','<span style="display: flex; gap: 14px">%s%s</span>The dashed line is your target, 2,700 kcal.'%(key(AQUA,'Eaten','4px'),key(PINK,'Burned')),bars([(2810,2960),(2740,3010),(2690,2980),(2760,2990),(2720,2950),(2763,3003)],2700,['Dec 7','14','21','28','Jan 4','11'],'Bar chart of weekly food against burn'))
chain=lambda n: '<div aria-hidden="true" style="position: relative; height: 22px; display: flex; align-items: center; justify-content: space-between"><span style="position: absolute; left: 4px; right: 4px; top: 10px; height: 2px; background: #14102B"></span>%s</div>'%''.join('<span style="position: relative; width: 15px; height: 15px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; background: %s; top: %dpx"></span>'%(LIME if i<n else '#FFFFFF',3 if i%2 else -3) for i in range(14))
b+=B.chartcard('FIG. 4','PROTEIN, LAST 14 DAYS','Protein hit target on 11 of 14 days',"One bead is one day. Lime means you reached that day's target.",chain(11))
b+=B.chartcard('FIG. 5','SWITCH, LAST 6 WEEKS','The switch was on 27 of 42 days','Days with all three signals in, by week. Best week: 6 of 7.','<div style="display: flex; gap: 8px; align-items: flex-end">%s</div>'%''.join('<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px">%s<span style="%s; color: #4A4563">%d</span></div>'%(''.join('<span style="width: 22px; height: 10px; box-sizing: border-box; border-radius: 4px; border: 2px %s #14102B; background: %s"></span>'%(('solid',LIME) if 7-j<=n else ('dashed','#FFFFFF')) for j in range(7)),LABEL,n) for n in [3,4,5,4,6,5]))
page('Charts.dc.html','Progress, charts',b,'Progress',1100)

# ---- 12. Settings ----
b='<div>%s%s</div>'%(btn('‹ Today',small=True,extra='padding: 0 14px; margin-bottom: 10px'),h1('Settings'))
b+=lead('Your last backup was Dec 28, 11 days ago.','Back up now')
def sec(t,rows): return '<div style="display: flex; flex-direction: column; gap: 10px"><h2 style="margin: 0; %s; font-size: 20px">%s</h2><section style="%s; padding: 4px 16px">%s</section></div>'%(DISP,t,CARD,rows)
ic=lambda svg,bg='#FFFFFF': '<span style="flex: none; width: 44px; height: 44px; box-sizing: border-box; border-radius: 99px; border: 2px solid #14102B; background: %s; display: flex; align-items: center; justify-content: center"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">%s</svg></span>'%(bg,svg)
I={'targets':'<circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="4.5"></circle><circle cx="12" cy="12" r="1"></circle>',
   'profile':'<path d="M12 3.5c4.5 0 7.5 2.8 7.500 7 0 4.500-3.200 8-7.600 8-4.400 0-7.400-3.400-7.400-7.800C4.500 6.500 7.500 3.500 12 3.500z"></path><path d="M9 10.500h.01M15 10.500h.01M9.500 14c1.500 1.200 3.500 1.200 5 0"></path>',
   'health':'<path d="M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"></path><path d="M6.500 12.500h3l1.500-3 2 5 1.500-2h3"></path>',
   'chat':'<path d="M4 5.500h16v10.500H10l-4 3.500V16H4z"></path><circle cx="9" cy="10.700" r="1.300"></circle><circle cx="15" cy="10.700" r="1.300"></circle><path d="M10.300 10.700h3.400"></path>',
   'usda':'<circle cx="10.500" cy="10.500" r="6"></circle><path d="M15 15l5.500 5.500"></path><circle cx="9" cy="9.500" r="1.400"></circle><circle cx="12.200" cy="11.800" r="1"></circle>',
   'program':B.ICONS['Train'],
   'backup':'<path d="M9.500 3.500h5M10 3.500v4l-3.500 3v8.500a1.500 1.500 0 0 0 1.500 1.500h8a1.500 1.500 0 0 0 1.500-1.500V10.500L14 7.500v-4"></path><path d="M6.500 14h11"></path>',
   'watch':'<rect x="6.500" y="6.500" width="11" height="11" rx="3.500"></rect><path d="M9 6.500l.700-3.500h4.600l.700 3.500M9 17.500l.700 3.500h4.600l.700-3.500"></path><circle cx="12" cy="12" r="2"></circle>'}
I={k:re.sub(r'(\d+\.\d)00\b',r'\1',v) for k,v in I.items()}
b+=sec('You',row('Daily targets','Lean gain · 2,600 kcal a day · 2,900 on training days · 190 g protein',True,ic(I['targets']))+row('Profile','Male, 41 · 180 cm · pounds',False,ic(I['profile'])))
b+=sec('Data in',row('Apple Health','Last read today at 6:42 AM',True,ic(I['health'],PINK))+row('Log by chat','Say what you ate to a Shortcut',False,ic(I['chat']))+row('USDA food search','',False,ic(I['usda']),chip='NO KEY YET')+row('Training program','Made-up block A · cycle 2 of 6',False,ic(I['program'])))
b+=sec('Keep it safe',row('Backup','',True,ic(I['backup']),chip='11 DAYS AGO')+row('Watch','3 entries wait for your iPhone',False,ic(I['watch'])))
b+='<div style="display: flex; align-items: center; justify-content: center; gap: 10px; color: #4A4563; font-size: 14px; padding-top: 4px">%s<span>Version 1.4. Made-up data.</span></div>'%wordmark(20)
page('Settings.dc.html','Settings',b,None,1040)

# ---- 13. Daily targets ----
back='<div>%s%s</div>'
b=back%(btn('‹ Settings',small=True,extra='padding: 0 14px; margin-bottom: 10px'),h1('Daily targets'))
b+=lead('Lean gain: 2,600 kcal a day, 190 g protein.')
b+=segc(['Grams','Percent of calories'],'Grams')
b+='<div style="display: flex; gap: 8px">%s%s%s%s</div>'%(field('KCAL','2600'),field('PROTEIN G','190'),field('CARBS G','255'),field('FAT G','80'))
b+=note('190 g protein is 19 beads on the chain. Protein, carbs and fat add up to 2,500 kcal, 100 under your kcal target.')
b+='<section style="%s; display: flex; flex-direction: column; gap: 10px">%s<div style="display: flex; gap: 10px">%s%s</div>%s</section>'%(CARD,switch('Different targets on training days',True),field('TRAINING DAY KCAL','2900'),field('TRAINING DAY CARBS G','330'),note('A day counts as a training day once you tick a set, or mark it on Today.'))
sig='<div style="display: flex; align-items: center; gap: 12px"><div style="flex: 1; display: flex; flex-direction: column; gap: 4px">%s%s%s</div><div style="display: flex; flex-direction: column; align-items: center; gap: 6px">%s%s</div></div>%s'%(lamp(True,'Lift',"today's workout done, or a rest day"),lamp(True,'Protein','at 190 g'),lamp(True,'Energy','at 2,210 kcal, 85% of target'),tor(True,52),swi(True),note('These three turn the mTOR switch on. They follow the targets above.'))
b+=card(sig,'WHAT FLIPS THE SWITCH',sticker('3 SIGNALS',LIME,3))
page('Targets.dc.html','Settings, daily targets',b,None,920,16)

# ---- 14. Apple Health ----
b=back%(btn('‹ Settings',small=True,extra='padding: 0 14px; margin-bottom: 10px'),h1('Apple Health'))
b+=lead('Apple Health was last read today at 6:42 AM.','Read now','Enter burn')
def hrow(t,v,first=False): return '<div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; %s"><span style="font-weight: 500">%s</span><span style="font-size: 14px; color: #4A4563; text-align: right">%s</span></div>'%('' if first else DASH,t,v)
b+='<section style="%s; background: #FFE4F5; padding: 6px 16px">%s%s%s%s</section>'%(CARD,hrow('Weight','182.4 lb, today',True),hrow('Burn','3,003 kcal, yesterday'),hrow('Body fat','17.8%, today'),hrow('Workouts','1 read, yesterday'))
b+='<section style="%s; display: flex; flex-direction: column; gap: 8px">%s%s</section>'%(CARD,switch('Write to Apple Health',True),note('mTOR writes food, weights you type and workouts you finish here. It starts with Jan 4.'))
b+=note("mTOR reads weight, body fat, lean mass, burn and workouts. It reads each time you open the app. A day's burn comes in after the day ends.")
b+=note('A number you type stays, unless Apple Health has one for that day. A weigh-in you delete stays deleted.')
page('Health.dc.html','Settings, Apple Health',b,None,844,16)

# ---- 15. Backup ----
b=back%(btn('‹ Settings',small=True,extra='padding: 0 14px; margin-bottom: 10px'),h1('Backup'))
b+=lead('Your last backup was Dec 28, 11 days ago.','Back up now','Import backup')
b+=note('This file holds your food, weight and training, including your programs. Keep it private.')
snap=''.join('<span title="%s" style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 5px"><span style="width: 30px; height: 30px; box-sizing: border-box; border-radius: 99px; border: 2px %s #14102B; background: %s"></span><span style="%s; color: #4A4563">%s</span></span>'%(d,'solid' if on else 'dashed',AQUA if on else '#FFFFFF',LABEL,d) for d,on in [('SAT',True),('SUN',True),('MON',True),('TUE',False),('WED',True),('THU',True),('FRI',True)])
b+=card('<div style="display: flex">%s</div>%s%s'%(snap,note('6 snapshots on this phone, one for each day you used the app. Newest: today at 6:42 AM.'),btn('Restore a snapshot',full=True)),'SNAPSHOTS, LAST 7 DAYS')
b+=btn('Bring in old data',full=True)
b+=note('Your data lives only on this phone. Back up now opens the share sheet: choose Save to Files, then iCloud Drive.')
b+='<div style="display: flex; flex-direction: column; gap: 10px; margin-top: 6px"><h2 style="margin: 0; %s; font-size: 20px">Erase</h2>%s</div>'%(DISP,btn('Erase all data',full=True,extra='background: #FFE3DF; '))
page('Backup.dc.html','Settings, backup',b,None,844,16)

# ---- 16. Did not open ----
sad='<svg aria-hidden="true" width="96" height="96" viewBox="0 0 64 64" style="display: block; overflow: visible"><path d="M32 8c13 0 22 9 23 22 1 15-8 26-23 27C17 58 8 46 9 31 10 17 19 8 32 8z" fill="#FFE3DF" stroke="#14102B" stroke-width="2.5"></path><path d="M20 27l6 5M26 27l-6 5M38 27l6 5M44 27l-6 5" fill="none" stroke="#14102B" stroke-width="2.5" stroke-linecap="round"></path><path d="M26 44c3-3 9-3 12 0" fill="none" stroke="#14102B" stroke-width="2.5" stroke-linecap="round"></path><rect x="40" y="9" width="16" height="8" rx="3" transform="rotate(28 48 13)" fill="#FFFFFF" stroke="#14102B" stroke-width="2"></rect></svg>'
b='<div style="flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 20px">%s<div>%s</div><h1 style="margin: 0; %s; font-size: 40px; line-height: 1">mTOR did not open</h1><p style="margin: 0; font-size: 20px; font-weight: 700; line-height: 1.25">Your saved data could not be opened. It is kept, and nothing was changed.</p><div style="display: flex; gap: 10px">%s%s</div>%s</div>'%(wordmark(26),sad,DISP,btn('Try again',True),btn('Save the unreadable file',extra='font-size: 14px; '),note('If Try again does not work, restore a snapshot in Settings, Backup. Erase all data does not delete the unreadable file.'))
page('NotOpen.dc.html','mTOR did not open',b,None,844)

# ================= WATCH (Ultra, 211 x 257 pt) =================
TH={'black':dict(g='#000000',card='#221A47',tx='#FFFFFF',mu='#C3BCE0',line='#4B4180',cb='1px solid #4B4180',sh='none',dim='#8C84B8',trk='#221A47',edge='#000000'),
    'light':dict(g='#FBF7FF',card='#FFFFFF',tx=INK,mu=MUTED,line=INK,cb='2px solid #14102B',sh='2px 2px 0 #14102B',dim=INK,trk=LILAC,edge='#FBF7FF')}
WM=MONO+'; font-size: 10px; letter-spacing: 0.04em; white-space: nowrap'
def wroot(name,title,T,inner,h=257,bg=None,fg=None):
    r='<div style="position: relative; width: 211px; height: %dpx; overflow: hidden; box-sizing: border-box; background: %s; color: %s; font-family: \'DM Sans\', system-ui, sans-serif; font-size: 12px; line-height: 1.25; display: flex; flex-direction: column; padding: 13px 13px 10px">%s</div>\n'%(h,bg or T['g'],fg or T['tx'],inner)
    files[name]=(B.HEAD.replace('@@TITLE@@',title)+r+B.tail(211,h),211,h)
def wst(T,l,t='6:42',hr='',mu=None):
    chip='<span style="%s; font-size: 10px; font-weight: 500; background: #FF9BDD; color: #14102B; border-radius: 99px; padding: 0 6px; height: 14px; line-height: 14px">♥ %s</span>'%(MONO,hr) if hr else ''
    chip=chip.replace('♥','<svg aria-hidden="true" width="8" height="8" viewBox="0 0 24 24" fill="#14102B" style="vertical-align: -1px"><path d="M12 21s-9-5.500-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.500-9 12-9 12z"></path></svg>').replace('5.500','5.5').replace('6.500','6.5')
    return '<div style="display: flex; align-items: center; justify-content: space-between; height: 14px; flex: none; %s; color: %s; padding: 0 8px"><span>%s</span>%s<b style="font-weight: 500; color: inherit">%s</b></div>'%(WM,mu or T['mu'],l,chip,t)
def wbtn(T,t,kind=''):
    st={'go':'background: #C6F432; color: #14102B; border: %s'%('2px solid #14102B' if T is TH['light'] else 'none'),'ink':'background: #14102B; color: #FFFFFF; border: none','':'background: %s; color: %s; border: %s'%(T['card'],T['tx'],T['cb'])}[kind]
    return '<button style="flex: 1; min-width: 0; height: 44px; border-radius: 99px; font-weight: 700; font-size: 15px; white-space: nowrap; padding: 0; %s; box-shadow: %s">%s</button>'%(st,'none' if kind=='ink' else T['sh'],t)
def wh1(t,size=23): return '<h1 style="margin: 6px 0 0; %s; font-size: %dpx; line-height: 1.05; white-space: nowrap">%s</h1>'%(DISP,size,t)
def wfibre(T,done,cur,total,h=10):
    out=''
    for i in range(total):
        if i<done: st='border: 1.5px solid %s; background: repeating-linear-gradient(90deg, #C6F432 0 5px, #14102B 5px 6.5px)'%('#C6F432' if T is TH['black'] else INK)
        elif i==cur: st='border: 1.5px solid %s; background: %s'%(T['tx'],T['tx'])
        else: st='border: 1.5px dashed %s'%T['dim']
        out+='<span style="flex: 1; height: %dpx; box-sizing: border-box; border-radius: 4px; %s"></span>'%(h,st)
    return '<div aria-hidden="true" style="display: flex; gap: 3px; margin: 6px 4px 0">%s</div>'%out
def wtor(on,size,T):
    return tor(on,size) if T is TH['light'] else tor(on,size).replace('stroke="#14102B" stroke-width="2.5"></path><path d="M19','stroke="#14102B" stroke-width="2.5"></path><path d="M19')
def wring(T,size,frac,inner,track=VIOLET,fill=AQUA,sw=10):
    r=size/2-sw/2-1; C=2*math.pi*r
    s='<div style="position: relative; width: %dpx; height: %dpx; flex: none; align-self: center"><svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="position: absolute; left: 0; top: 0"><circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="%s" stroke-width="%d"></circle><circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="%s" stroke-width="%d" stroke-linecap="round" stroke-dasharray="%.1f %.1f" transform="rotate(-90 %.1f %.1f)"></circle><circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="%s" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 %.2f"></circle></svg>'%(size,size,size,size,size,size,size/2,size/2,r,'#14102B' if T is TH['black'] else '#FFFFFF',track,sw,size/2,size/2,r,fill,sw,C*frac,C,size/2,size/2,size/2,size/2,r,T['edge'],C/round(C/8.2))
    return s+'<div style="position: relative; height: %dpx; display: flex; flex-direction: column; align-items: center; justify-content: center">%s</div></div>'%(size,inner)
def wmol(p,c,f,T): return molecule(p,c,f,26)
def wrowm(T,name,sub,kcal,p,c,f):
    return '<button style="display: flex; align-items: center; gap: 6px; width: 100%%; height: 44px; flex: none; border: none; border-top: 1px dashed %s; background: none; padding: 0; text-align: left; color: %s">%s<span style="flex: 1; min-width: 0"><span style="display: block; font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">%s</span><span style="display: block; font-size: 10px; color: %s">%s</span></span><span style="text-align: right; flex: none"><span style="display: block; %s; font-size: 16px; line-height: 1">%s</span><span style="display: block; %s; font-size: 8px; color: %s">KCAL</span></span></button>'%(T['line'],T['tx'],wmol(p,c,f,T),name,T['mu'],sub,DISP,kcal,MONO,T['mu'])
def watch(look):
    T=TH[look]; S='-'+look
    L=look=='light'
    # W1 Food: the cell ring on top, the saved meals under it (scrolls)
    ring=wring(T,140,0.67,'<span style="%s; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums">960</span><span style="%s; color: %s">KCAL LEFT</span><span style="%s; font-size: 17px; line-height: 1; margin-top: 4px; color: %s">40</span><span style="%s; color: %s">G PROTEIN LEFT</span>'%(DISP,WM,T['mu'],DISP,'#C6F432' if not L else INK,WM,T['mu']))
    sig='<div style="display: flex; align-items: center; gap: 8px; padding: 6px 4px 8px">%s<div style="flex: 1; line-height: 1.2"><b>1 of 3 signals in</b><br><span style="color: %s">Switch is off</span></div></div>'%(tor(False,34),T['mu'])
    rows='<div style="%s; color: %s; padding: 0 8px 4px">SAVED</div>'%(WM,T['mu'])+wrowm(T,'Oat shake','24 g protein','310',24,38,7)+wrowm(T,'Chicken rice bowl','48 g protein','640',48,70,14)+wrowm(T,'Yogurt and berries','18 g protein','180',18,22,2)
    wroot('WFood%s.dc.html'%S,'Watch, food, %s'%look,T,wst(T,'FOOD')+'<div style="height: 6px; flex: none"></div>'+ring+sig+rows)
    wroot('WFoodList%s.dc.html'%S,'Watch, food after a turn of the crown, %s'%look,T,wst(T,'FOOD')+'<div style="height: 4px; flex: none"></div>'+sig+rows)
    # W2 Meal logged
    lampc='<div style="align-self: center; margin-top: 10px; width: 40px; height: 40px; box-sizing: border-box; border-radius: 99px; background: #C6F432; border: 2px solid %s; box-shadow: 0 0 0 4px %s; display: flex; align-items: center; justify-content: center">%s</div>'%(INK,'#4A5A12' if not L else '#E9FBA6',TICK)
    beads='<div aria-hidden="true" style="display: flex; gap: 2px; justify-content: center; margin-top: 8px">%s</div>'%''.join('<span style="width: 7px; height: 7px; box-sizing: border-box; border-radius: 9px; border: 1.5px solid %s; background: %s; position: relative; top: %dpx"></span>'%(INK if L else '#000000',LIME if i<19 else VIOLET,2 if i%2 else -2) for i in range(19))
    wroot('WLogged%s.dc.html'%S,'Watch, meal logged, %s'%look,T,wst(T,'LOGGED')+lampc+'<div style="text-align: center; margin-top: 8px"><div style="%s; font-size: 20px; line-height: 1.05">Chicken rice bowl</div><div style="color: %s; margin-top: 2px">640 kcal, 48 g protein</div><div style="font-weight: 700">320 kcal left today</div><div style="font-weight: 700">Protein signal is in</div></div>'%(DISP,T['mu'])+beads+'<div style="flex: 1"></div><div style="display: flex">%s</div>'%wbtn(T,'Undo'))
    # W3 Log weight: the number sits in a petri dish
    d='<div style="align-self: center; margin-top: 6px; position: relative; width: 122px; height: 122px; box-sizing: border-box; border-radius: 999px; border: 3px solid %s; padding: 4px; background: %s; box-shadow: %s"><div style="width: 100%%; height: 100%%; box-sizing: border-box; border-radius: 999px; border: %s; background: %s; display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative"><span style="%s; color: %s">LB</span><span style="%s; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums">181.4</span><span style="position: absolute; left: 16px; top: 22px; width: 6px; height: 6px; border-radius: 9px; background: #FF9BDD"></span><span style="position: absolute; right: 18px; bottom: 20px; width: 8px; height: 8px; border-radius: 9px; background: #FF9BDD"></span></div><span aria-hidden="true" style="position: absolute; right: -9px; top: 48px; width: 3px; height: 22px; border-radius: 3px; background: %s"></span></div>'%('#C6F432' if not L else INK,'#000000' if not L else '#FFFFFF',T['sh'],'1px solid #4B4180' if not L else '2px solid #14102B',T['card'] if not L else LIME,WM,T['mu'] if not L else '#2B2547',DISP,'#C6F432' if not L else INK)
    wroot('WWeight%s.dc.html'%S,'Watch, log weight, %s'%look,T,wst(T,'WEIGHT')+d+'<div style="display: flex; align-items: center; justify-content: center; gap: 5px; font-size: 11px; color: %s; margin-top: 6px; white-space: nowrap"><span style="%s; font-size: 9px; font-weight: 500; background: #FF9BDD; color: #14102B; border-radius: 99px; padding: 1px 6px">LAST</span>181.8 lb on Monday</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%(T['mu'],MONO,wbtn(T,'Save','go')))
    # W4 Today's workout
    wr=lambda n,m,last=False: '<div style="display: flex; justify-content: space-between; align-items: center; height: 22px; border-top: 1px dashed %s; %s font-weight: 500; white-space: nowrap">%s<span style="%s; color: %s">%s</span></div>'%(T['line'],'border-bottom: 1px dashed %s;'%T['line'] if last else '',n,WM,T['mu'],m)
    wroot('WToday%s.dc.html'%S,'Watch, workout today, %s'%look,T,wst(T,'TODAY')+wh1('Kitchen day',24)+'<div style="color: %s">2 exercises, about 25 min</div>'%T['mu']+wfibre(T,0,-1,5)+'<div style="margin-top: 8px">%s%s</div>'%(wr('Wobble press','3 × 7'),wr('Teapot row','2 × 10',True))+'<div style="display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 11px; color: %s"><span style="width: 10px; height: 10px; box-sizing: border-box; border-radius: 9px; border: 1.5px dashed %s"></span>Lift signal is not in yet</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%(T['mu'],T['dim'],wbtn(T,'Start','go')))
    # W5 Log a set
    box=lambda lab,n,f: '<div style="flex: 1; height: 75px; box-sizing: border-box; border-radius: 14px; background: %s; border: %s; box-shadow: %s; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; position: relative"><span style="%s; color: %s">%s</span><span style="%s; font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums">%s</span>%s</div>'%((LIME if L else T['card']) if f else T['card'],('2px solid #C6F432' if not L else '2px solid #14102B') if f else T['cb'],T['sh'] if (f and L) else 'none',WM,('#2B2547' if L else T['mu']) if f else T['mu'],lab,DISP,n,'<span aria-hidden="true" style="position: absolute; right: -2px; top: 26px; width: 3px; height: 22px; border-radius: 3px 0 0 3px; background: %s"></span>'%('#C6F432' if not L else INK) if f else '')
    wroot('WSet%s.dc.html'%S,'Watch, one exercise, %s'%look,T,wst(T,'SET 2 OF 3',hr='132')+wh1('Wobble press',20)+'<div style="color: %s; white-space: nowrap">Last 40 × 11. Aim 45 × 7</div>'%T['mu']+wfibre(T,1,1,3)+'<div style="display: flex; gap: 6px; margin-top: 8px">%s%s</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%(box('LB','45',True),box('REPS','7',False),wbtn(T,'✓ Done'.replace('✓','<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>'),'go')))
    # W6 Rest: seven dots recharge around the time
    n=7; got=4; R=49; dots=''
    for i in range(n):
        a=math.radians(-90+360*i/n); x=58+R*math.cos(a); y=58+R*math.sin(a)
        dots+='<circle cx="%.1f" cy="%.1f" r="7" fill="%s" stroke="%s" stroke-width="2" %s></circle>'%(x,y,AQUA if i<got else 'none',(INK if L else AQUA) if i<got else T['dim'],'' if i<got else 'stroke-dasharray="3 3"')
    rest='<div style="position: relative; width: 116px; height: 116px; align-self: center; margin-top: 9px; flex: none"><svg aria-hidden="true" width="116" height="116" viewBox="0 0 116 116" style="position: absolute; left: 0; top: 0">%s</svg><div style="position: relative; height: 116px; display: flex; flex-direction: column; align-items: center; justify-content: center"><span style="%s; font-size: 28px; line-height: 1; font-variant-numeric: tabular-nums">1:12</span><span style="%s; color: %s">OF 1:45</span></div></div>'%(dots,DISP,WM,T['mu'])
    wroot('WRest%s.dc.html'%S,'Watch, rest, %s'%look,T,wst(T,'REST',hr='118')+rest+'<div style="text-align: center; color: %s; margin-top: 5px; white-space: nowrap">Recharging. Next: set 3, <b style="color: %s">45 × 7</b></div><div style="flex: 1"></div><div style="display: flex; gap: 6px">%s%s</div>'%(T['mu'],T['tx'],wbtn(T,'+15 s'),wbtn(T,'Skip rest')))
    # W7 Workout done
    tile=lambda v,l,pk=False: '<div style="flex: 1; height: 40px; box-sizing: border-box; border-radius: 12px; background: %s; border: %s; color: %s; padding: 0 8px; display: flex; flex-direction: column; justify-content: center"><span style="%s; font-size: 18px; line-height: 1.05; white-space: nowrap">%s</span><span style="%s; font-size: 8px; color: %s">%s</span></div>'%(PINK if pk else T['card'],T['cb'],INK if pk else T['tx'],DISP,v,MONO,'#2B2547' if pk else T['mu'],l)
    wroot('WDone%s.dc.html'%S,'Watch, workout done, %s'%look,T,wst(T,'DONE','7:36')+wh1('Kitchen day',20)+wfibre(T,5,-1,5)+'<div style="display: flex; gap: 6px; margin-top: 6px">%s%s</div><div style="display: flex; gap: 6px; margin-top: 5px">%s%s</div>'%(tile('38 min','TIME'),tile('5 of 5','SETS'),tile('128','AVG BPM',True),tile('310','KCAL BURNED',True))+'<div style="display: flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 11px; color: %s; white-space: nowrap"><svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>Saved to Apple Health</div>'%(T['mu'],INK if L else '#C6F432')+'<div style="display: flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 11px; font-weight: 700; white-space: nowrap"><span style="width: 10px; height: 10px; box-sizing: border-box; border-radius: 9px; background: #C6F432; border: 1.5px solid %s"></span>Lift signal is in</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%(INK if L else '#C6F432',wbtn(T,'Close','go')))
    # W8 No program
    wroot('WNoProgram%s.dc.html'%S,'Watch, no program, %s'%look,T,wst(T,'mTOR')+'<div style="margin-top: 12px; display: flex; align-items: center; gap: 10px">%s<h1 style="margin: 0; %s; font-size: 20px; line-height: 1.05">No program yet</h1></div><div style="color: %s; margin-top: 8px; font-size: 13px; line-height: 1.3">Open mTOR on your iPhone once, near the watch. After that the watch works alone.</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%(tor(False,44),DISP,T['mu'],wbtn(T,'Try again')))
for look in ('black','light'): watch(look)
# W9 Rest over (lime in both looks) and W10 the watch face part
T=TH['light']
wroot('WGo.dc.html','Watch, rest over',T,wst(T,'REST OVER',mu='#2B2547')+'<div style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px; padding: 0 2px"><span style="%s; font-size: 54px; line-height: 0.9">Go</span>%s</div>'%(DISP,'<div aria-hidden="true" style="display: flex; gap: 4px">%s</div>'%''.join('<span style="width: 14px; height: 14px; box-sizing: border-box; border-radius: 9px; background: #3DDBCB; border: 2px solid #14102B"></span>' for _ in range(7)))+'<div style="font-weight: 700; font-size: 15px; margin-top: 8px; padding: 0 2px">Set 3 of 3</div><div style="color: #2B2547; padding: 0 2px">Wobble press, 45 lb × 7</div><div style="flex: 1"></div><div style="display: flex">%s</div>'%wbtn(T,'Start set','ink'),bg=LIME,fg=INK)
Tb=TH['black']
comp=wring(Tb,56,0.67,'<span style="%s; font-size: 15px; line-height: 1">960</span><span style="%s; font-size: 7px; color: #C3BCE0">KCAL</span>'%(DISP,MONO),sw=6)
corner='<div style="position: absolute; left: 12px; top: 12px; width: 62px; height: 62px"><svg aria-hidden="true" width="62" height="62" viewBox="0 0 62 62" style="position: absolute; left: 0; top: 0"><path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="#5B2EFF" stroke-width="7" stroke-linecap="round"></path><path d="M8 54A46 46 0 0 1 30 14.500" fill="none" stroke="#3DDBCB" stroke-width="7" stroke-linecap="round"></path><path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="#000000" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="0.1 7"></path></svg><div style="position: absolute; left: 27px; top: 30px; text-align: center"><div style="%s; font-size: 13px; line-height: 1">40 g</div><div style="%s; font-size: 7px; color: #C3BCE0">PROTEIN</div></div></div>'%(DISP,MONO)
corner=corner.replace('14.500','14.5').replace('2.500','2.5')
face='%s<div style="position: absolute; right: 14px; top: 14px; width: 40px; height: 40px; border-radius: 99px; background: #1A1A1A"></div><div style="position: absolute; left: 0; right: 0; top: 84px; text-align: center"><div style="font-family: \'DM Sans\', sans-serif; font-weight: 400; font-size: 54px; line-height: 1; letter-spacing: -0.02em">10:09</div><div style="%s; color: #C3BCE0; margin-top: 4px">WED 23</div></div><div style="position: absolute; left: 20px; bottom: 16px; width: 40px; height: 40px; border-radius: 99px; background: #14102B; display: flex; align-items: center; justify-content: center">%s</div><div style="position: absolute; left: 0; right: 0; bottom: 8px; display: flex; justify-content: center">%s</div><div style="position: absolute; right: 20px; bottom: 16px; width: 40px; height: 40px; border-radius: 99px; background: #1A1A1A"></div>'%(corner,WM,tor(False,30),comp)
files['WFace.dc.html']=(B.HEAD.replace('@@TITLE@@','Watch face parts')+'<div style="position: relative; width: 211px; height: 257px; overflow: hidden; background: #000000; color: #FFFFFF; font-family: \'DM Sans\', system-ui, sans-serif">%s</div>\n'%face+B.tail(211,257),211,257)


# ---- watch face parts: three more looks to compare with A (the cell) ----
def wface(name,title,cornerhtml,mid,left):
    body='%s<div style="position: absolute; right: 14px; top: 14px; width: 40px; height: 40px; border-radius: 99px; background: #1A1A1A"></div><div style="position: absolute; left: 0; right: 0; top: 84px; text-align: center"><div style="font-family: \'DM Sans\', sans-serif; font-weight: 400; font-size: 54px; line-height: 1; letter-spacing: -0.02em">10:09</div><div style="%s; color: #C3BCE0; margin-top: 4px">WED 23</div></div><div style="position: absolute; left: 20px; bottom: 16px; width: 40px; height: 40px; border-radius: 99px; background: %s; display: flex; align-items: center; justify-content: center">%s</div><div style="position: absolute; left: 0; right: 0; bottom: 8px; display: flex; justify-content: center">%s</div><div style="position: absolute; right: 20px; bottom: 16px; width: 40px; height: 40px; border-radius: 99px; background: #1A1A1A"></div>'%(cornerhtml,WM,'#14102B' if left else '#1A1A1A',left,mid)
    files[name]=(B.HEAD.replace('@@TITLE@@',title)+'<div style="position: relative; width: 211px; height: 257px; overflow: hidden; background: #000000; color: #FFFFFF; font-family: \'DM Sans\', system-ui, sans-serif">%s</div>\n'%body+B.tail(211,257),211,257)
def cornerarc(frac,label,val,dots=False,col=AQUA,track='#221A47'):
    L=72.3
    s='<div style="position: absolute; left: 12px; top: 12px; width: 62px; height: 62px"><svg aria-hidden="true" width="62" height="62" viewBox="0 0 62 62" style="position: absolute; left: 0; top: 0"><path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"></path><path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round" stroke-dasharray="%.1f 200"></path>%s</svg><div style="position: absolute; left: 27px; top: 30px; text-align: center"><div style="%s; font-size: 13px; line-height: 1">%s</div><div style="%s; font-size: 7px; color: #C3BCE0">%s</div></div></div>'%(track,col,L*frac,'<path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="#000000" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="0.1 7"></path>' if dots else '',DISP,val,MONO,label)
    return s
def disc(inner,size=56,ring=''):
    return '<div style="position: relative; width: %dpx; height: %dpx; border-radius: 99px; background: #14102B; display: flex; flex-direction: column; align-items: center; justify-content: center">%s<span style="position: relative; display: flex; flex-direction: column; align-items: center">%s</span></div>'%(size,size,ring,inner)
numk=lambda v,l: '<span style="%s; font-size: 15px; line-height: 1">%s</span><span style="%s; font-size: 7px; color: #C3BCE0">%s</span>'%(DISP,v,MONO,l)
# B. Plain: the approved face, aqua gauge, no cell shapes
plain='<svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" style="position: absolute; left: 0; top: 0"><circle cx="28" cy="28" r="24" fill="none" stroke="#221A47" stroke-width="5"></circle><circle cx="28" cy="28" r="24" fill="none" stroke="#3DDBCB" stroke-width="5" stroke-linecap="round" stroke-dasharray="101 151" transform="rotate(-90 28 28)"></circle></svg>'
wface('WFaceB.dc.html','Watch face, plain',cornerarc(0.79,'PROTEIN','40 g'),disc(numk('960','KCAL'),ring=plain),'')
# C. Signals: three lamps over the number
def lamps3(n,r=22,c=28):
    out=''
    for i,a in enumerate((-145,-90,-35)):
        x=c+r*math.cos(math.radians(a)); y=c+r*math.sin(math.radians(a))
        out+='<circle cx="%.1f" cy="%.1f" r="4" fill="%s" stroke="%s" stroke-width="1.5" %s></circle>'%(x,y,LIME if i<n else 'none',LIME if i<n else '#8C84B8','' if i<n else 'stroke-dasharray="2 2"')
    return '<svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" style="position: absolute; left: 0; top: 0"><circle cx="28" cy="28" r="27" fill="none" stroke="#4B4180" stroke-width="1"></circle>%s</svg>'%out
wface('WFaceC.dc.html','Watch face, signals',cornerarc(0.67,'KCAL','960'),disc('<span style="height: 9px"></span>'+numk('1 of 3','SIGNALS'),ring=lamps3(1)),tor(False,30))
# D. Beads: the protein chain runs round the number
def beadring(n,total=19,r=24,c=28):
    out=''
    for i in range(total):
        a=math.radians(-90+360*i/total); out+='<circle cx="%.1f" cy="%.1f" r="3" fill="%s" stroke="#000000" stroke-width="1"></circle>'%(c+r*math.cos(a),c+r*math.sin(a),LIME if i<n else VIOLET)
    return '<svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" style="position: absolute; left: 0; top: 0">%s</svg>'%out
wface('WFaceD.dc.html','Watch face, beads',cornerarc(0.67,'KCAL','960'),disc(numk('40 g','PROTEIN'),ring=beadring(15)),tor(False,30))


# ---- watch face: the current HRV reading (Sergio, Dec 23) ----
def hrvring(frac,size=56,dots=True):
    r=size/2-4; C=2*math.pi*r; c=size/2
    a=math.radians(-225+270*frac); mx=c+r*math.cos(a); my=c+r*math.sin(a)
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 %d %d" style="position: absolute; left: 0; top: 0"><circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#3A2A4A" stroke-width="6" stroke-linecap="round" stroke-dasharray="%.1f %.1f" transform="rotate(135 %.1f %.1f)"></circle><circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#FF9BDD" stroke-width="6" stroke-linecap="round" stroke-dasharray="%.1f %.1f" transform="rotate(135 %.1f %.1f)"></circle>%s<circle cx="%.1f" cy="%.1f" r="5" fill="#FFFFFF" stroke="#000000" stroke-width="2"></circle></svg>'%(size,size,size,size,c,c,r,C*0.75,C,c,c,c,c,r,C*0.75*frac,C,c,c,'<circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 6.3" transform="rotate(135 %.1f %.1f)"></circle>'%(c,c,r,c,c) if dots else '',mx,my)
hnum='<span style="%s; font-size: 17px; line-height: 1">62</span><span style="%s; font-size: 7px; color: #FF9BDD">HRV MS</span>'%(DISP,MONO)
HEART='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FF9BDD" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"></path><path d="M6.500 12.500h3l1.500-3 2 5 1.500-2h3" stroke="#FFFFFF"></path></svg>'
hcorner='<div style="position: absolute; left: 12px; top: 12px; width: 62px; height: 62px"><svg aria-hidden="true" width="62" height="62" viewBox="0 0 62 62" style="position: absolute; left: 0; top: 0"><path d="M8 54A46 46 0 0 1 54 8" fill="none" stroke="#3A2A4A" stroke-width="7" stroke-linecap="round"></path><path d="M8 54A46 46 0 0 1 36 12" fill="none" stroke="#FF9BDD" stroke-width="7" stroke-linecap="round"></path><circle cx="36" cy="12" r="5" fill="#FFFFFF" stroke="#000000" stroke-width="2"></circle></svg><div style="position: absolute; left: 26px; top: 30px; text-align: center"><div style="%s; font-size: 14px; line-height: 1">62</div><div style="%s; font-size: 7px; color: #FF9BDD">HRV MS</div></div></div>'%(DISP,MONO)
wface('WFaceHRV.dc.html','Watch face, HRV now',hcorner,disc(hnum,ring=hrvring(0.68)),HEART)
# the wide part: today's readings as a line, the newest on the right
pts=[(0,34),(1,30),(2,31),(3,26),(4,29),(5,22),(6,25),(7,18),(8,21),(9,16)]
X=lambda i: 6+i*13.2; Y=lambda v: v
line=' '.join('%.1f,%.1f'%(X(i),Y(v)) for i,v in pts)
wide='<div style="position: absolute; left: 13px; right: 13px; bottom: 14px; height: 74px; box-sizing: border-box; border-radius: 16px; background: #14102B; padding: 8px 10px; display: flex; gap: 8px; align-items: center"><div style="flex: none"><div style="%s; font-size: 8px; color: #FF9BDD">HRV NOW</div><div style="%s; font-size: 28px; line-height: 1">62<span style="font-size: 12px"> ms</span></div><div style="font-size: 10px; color: #C3BCE0; white-space: nowrap">8 above usual</div></div><div style="flex: 1; min-width: 0"><svg role="img" aria-label="HRV readings today, rising" width="100%%" viewBox="0 0 132 44" style="display: block"><path d="M0 27H132" stroke="#8C84B8" stroke-width="1" stroke-dasharray="3 3"></path><polyline points="%s" fill="none" stroke="#FF9BDD" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"></polyline>%s<circle cx="%.1f" cy="16" r="4.5" fill="#FFFFFF" stroke="#FF9BDD" stroke-width="2"></circle></svg><div style="%s; font-size: 7px; color: #C3BCE0; text-align: right">READ 5:40 AM</div></div></div>'%(MONO,DISP,line,''.join('<circle cx="%.1f" cy="%.1f" r="2" fill="#FF9BDD"></circle>'%(X(i),Y(v)) for i,v in pts[:-1]),X(9),MONO)
body='<div style="position: absolute; left: 0; right: 0; top: 46px; text-align: center"><div style="font-family: \'DM Sans\', sans-serif; font-weight: 400; font-size: 54px; line-height: 1; letter-spacing: -0.02em">10:09</div><div style="%s; color: #C3BCE0; margin-top: 4px">WED 23</div></div>%s'%(WM,wide)
files['WFaceHRVWide.dc.html']=(B.HEAD.replace('@@TITLE@@','Watch face, HRV today')+'<div style="position: relative; width: 211px; height: 257px; overflow: hidden; background: #000000; color: #FFFFFF; font-family: \'DM Sans\', system-ui, sans-serif">%s</div>\n'%body+B.tail(211,257),211,257)

# ---------- write ----------
for k,(src,w,h) in list(files.items()):
    src=re.sub(r'(\d+\.\d)00\b',r'\1',src); files[k]=(src,w,h); open('project/'+k,'w').write(src)
    open('preview/'+k.replace('.dc.html','.html'),'w').write(src.replace('<script src="./support.js"></script>','').replace('<helmet>','').replace('</helmet>',''))
PH=[('Main.dc.html','1. Today, first day'),('Over.dc.html','2. Today, over target'),('Foods.dc.html','3. Foods'),('Ingredient.dc.html','4. New ingredient'),('NewMeal.dc.html','5. New meal'),('Weight.dc.html','6. Log weight'),
    ('Train.dc.html','7. Train, the day'),('Done.dc.html','8. Workout done'),('NoProgram.dc.html','9. No program yet'),('Swap.dc.html','10. Swap exercise'),('Charts.dc.html','11. Progress, charts'),
    ('Settings.dc.html','12. Settings'),('Targets.dc.html','13. Daily targets'),('Health.dc.html','14. Apple Health'),('Backup.dc.html','15. Backup'),('NotOpen.dc.html','16. Did not open')]
WN=[('WFood','Food'),('WLogged','Meal logged'),('WWeight','Log weight'),('WToday',"Today's workout"),('WSet','One exercise'),('WRest','Rest'),('WDone','Workout done'),('WNoProgram','No program yet')]
boards={}; order=[]; notes={}
def place(f,t,x,y,rad):
    _,w,h=files[f]; boards[f]={'x':x,'y':y,'w':w,'h':h,'title':t,'radius':rad}; order.append(f); return w
x=0; y=0; rowh=0
for i,(f,t) in enumerate(PH):
    if i==8: x=0; y+=rowh+420; rowh=0
    w=place(f,t,x,y,28); x+=w+80; rowh=max(rowh,files[f][2])
WY=y+rowh+420
x=0
for stem,t in WN:
    place('%s-black.dc.html'%stem,'W. %s, black'%t,x,WY,44); place('%s-light.dc.html'%stem,'W. %s, light'%t,x,WY+390+120,44); x+=211+80
place('WFoodList-black.dc.html','W. Food, crown turned, black',-291,WY,44); place('WFoodList-light.dc.html','W. Food, crown turned, light',-291,WY+510,44)
place('WGo.dc.html','W. Rest over, both looks',x,WY,44); place('WFace.dc.html','W. Face A, the cell',x,WY+510,44)
place('WFaceHRV.dc.html','W. Face, HRV now',x+291,WY,44); place('WFaceHRVWide.dc.html','W. Face, HRV through the day',x+582,WY,44)
for k,(f,t) in enumerate([('WFaceB.dc.html','W. Face B, plain (approved Dec 23)'),('WFaceC.dc.html','W. Face C, signals'),('WFaceD.dc.html','W. Face D, protein beads')]): place(f,t,x+(k+1)*291,WY+510,44)
notes={'t1':{'x':0,'y':-300,'text':'mTOR phone: the screens not drawn before','kind':'title1','maxW':3680},
       't2':{'x':0,'y':boards['NoProgram.dc.html']['y']-300,'text':'Phone: Train, charts, Settings and when things go wrong','kind':'title1','maxW':3680},
       't3':{'x':0,'y':WY-300,'text':'mTOR watch in the same look, Black and Light','kind':'title1','maxW':2540}}
canvas={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-23T20:20:00Z"},"title":"mTOR remaining screens","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,"notes":notes,"designSystems":[]}
json.dump(canvas,open('project/canvas.json','w'),indent=1)
print(len(files),'files')
