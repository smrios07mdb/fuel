# mTOR "Riptide Culture" look: Riptide colours and hard shadows, drawn with cell biology shapes.
# Writes project/*.dc.html + canvas.json (for the Design canvas) and preview/*.html (plain, for local pictures).
import json, math, os, re, random
os.makedirs('project',exist_ok=True); os.makedirs('preview',exist_ok=True)
INK='#14102B'; MUTED='#4A4563'; VIOLET='#5B2EFF'; LIME='#C6F432'; AQUA='#3DDBCB'; PINK='#FF9BDD'; BLUSH='#FFE4F5'; CORAL='#FF6B5E'; SUN='#FFC736'; LILAC='#E4DAFF'; GROUND='#FBF7FF'
DISP="font-family: 'Bricolage Grotesque', system-ui, sans-serif; font-weight: 800; letter-spacing: -0.02em"
MONO="font-family: 'DM Mono', ui-monospace, monospace"
LABEL=MONO+"; font-size: 12px; font-weight: 500; letter-spacing: 0.04em"
CARD="position: relative; background: #FFFFFF; border: 2px solid #14102B; border-radius: 20px; box-shadow: 5px 5px 0 #14102B; padding: 16px"
PILL="height: 44px; padding: 0 18px; border-radius: 999px; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; font-weight: 700; font-size: 16px; color: #14102B"
PILLS="height: 44px; padding: 0 10px; border-radius: 999px; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; background: #FFFFFF; font-weight: 700; font-size: 14px; color: #14102B"
FIELD="width: 100%; height: 48px; box-sizing: border-box; background: #FFFFFF; border: 2px solid #14102B; border-radius: 14px; padding: 0 12px; font-size: 16px; color: #14102B"
DOTS="background-color: #FBF7FF; background-image: radial-gradient(#D5C8F5 1.2px, transparent 1.4px); background-size: 16px 16px"
HEAD='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>@@TITLE@@</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
<style>
body{margin:0}
button,input{font:inherit}
button{cursor:pointer}
a{color:#14102B}a:hover{color:#14102B}
.btn:active{transform:translate(3px,3px);box-shadow:none !important}
:focus-visible{outline:3px solid #5B2EFF;outline-offset:2px}
input::placeholder{color:#4A4563;opacity:1}
</style>
</helmet>
'''
def tail(w,h,logic='class Component extends DCLogic {\nrenderVals() { return {}; }\n}'):
    return '</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{"$preview":{"width":%d,"height":%d}}\'>\n%s\n</script>\n</body>\n</html>\n'%(w,h,logic)
def root(w,h,inner,bg=DOTS,fg=INK):
    return '<div style="position: relative; width: %dpx; height: %dpx; overflow: hidden; box-sizing: border-box; %s; color: %s; font-family: \'DM Sans\', system-ui, sans-serif; font-size: 16px; line-height: 1.35; display: flex; flex-direction: column">%s</div>\n'%(w,h,bg,fg,inner)

# ---------- shapes ----------
def blob_path(w,h,r=44,amp=5,seed=3,n=56):
    """A wobbly rounded rectangle as a smooth closed path."""
    rnd=random.Random(seed); ph=[rnd.uniform(0,6.28) for _ in range(3)]
    per=2*(w-2*r)+2*(h-2*r)+2*math.pi*r; pts=[]
    for i in range(n):
        d=per*i/n; segs=[(w-2*r,'t'),(math.pi*r/2,'tr'),(h-2*r,'r'),(math.pi*r/2,'br'),(w-2*r,'b'),(math.pi*r/2,'bl'),(h-2*r,'l'),(math.pi*r/2,'tl')]
        for L,k in segs:
            if d<=L: break
            d-=L
        f=d/L
        if k=='t': x,y,nx,ny=r+f*(w-2*r),0,0,-1
        elif k=='r': x,y,nx,ny=w,r+f*(h-2*r),1,0
        elif k=='b': x,y,nx,ny=w-r-f*(w-2*r),h,0,1
        elif k=='l': x,y,nx,ny=0,h-r-f*(h-2*r),-1,0
        else:
            cx,cy,a0={'tr':(w-r,r,-90),'br':(w-r,h-r,0),'bl':(r,h-r,90),'tl':(r,r,180)}[k]
            a=math.radians(a0+90*f); nx,ny=math.cos(a),math.sin(a); x,y=cx+r*nx,cy+r*ny
        t=6.283*i/n; o=amp*(0.6*math.sin(3*t+ph[0])+0.4*math.sin(5*t+ph[1])+0.3*math.sin(8*t+ph[2]))
        pts.append((x+nx*o,y+ny*o))
    d='M%.1f %.1f'%pts[0]
    for i in range(n):
        p0,p1,p2,p3=pts[i-1],pts[i],pts[(i+1)%n],pts[(i+2)%n]
        d+='C%.1f %.1f %.1f %.1f %.1f %.1f'%(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6,p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6,p2[0],p2[1])
    return d+'Z'
def cell(w,h,fill,inner,pad=26,seed=3,beads=LILAC,amp=5,r=44,shadow=True):
    """A cell: wobbly shape, ink membrane with lipid beads on it, hard shadow. HTML content sits inside."""
    d=blob_path(w,h,seed=seed,amp=amp,r=r)
    svg='<svg aria-hidden="true" width="%d" height="%d" viewBox="-12 -12 %d %d" style="position: absolute; left: -12px; top: -12px; display: block">'%(w+24,h+24,w+24,h+24)
    if shadow: svg+='<path d="%s" transform="translate(6 7)" fill="#14102B" stroke="#14102B" stroke-width="10" stroke-linejoin="round"></path>'%d
    svg+='<path d="%s" fill="%s" stroke="#14102B" stroke-width="10" stroke-linejoin="round"></path><path d="%s" fill="none" stroke="%s" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.1 9.4"></path></svg>'%(d,fill,d,beads)
    return '<div style="position: relative; width: %dpx; height: %dpx; flex: none">%s<div style="position: relative; box-sizing: border-box; width: %dpx; height: %dpx; padding: %dpx">%s</div></div>'%(w,h,svg,w,h,pad,inner)
def tor(on,size=64):
    """Tor, the cell mascot. Awake and flexing when the growth switch is on, dozing when it is off."""
    body='M32 8c13 0 22 9 23 22 1 15-8 26-23 27C17 58 8 46 9 31 10 17 19 8 32 8z'
    s='<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 64 64" style="display: block; flex: none; overflow: visible">'%(size,size)
    if on:
        s+='<path d="M10 34C3 32 1 24 5 19M54 34c7-2 9-10 5-15" fill="none" stroke="#14102B" stroke-width="2.5" stroke-linecap="round"></path><circle cx="5" cy="17" r="4.5" fill="#C6F432" stroke="#14102B" stroke-width="2.5"></circle><circle cx="59" cy="17" r="4.5" fill="#C6F432" stroke="#14102B" stroke-width="2.5"></circle>'
        s+='<path d="%s" fill="#C6F432" stroke="#14102B" stroke-width="2.5"></path><circle cx="24" cy="30" r="4" fill="#14102B"></circle><circle cx="40" cy="30" r="4" fill="#14102B"></circle><circle cx="25.3" cy="28.6" r="1.3" fill="#FFFFFF"></circle><circle cx="41.3" cy="28.6" r="1.3" fill="#FFFFFF"></circle><path d="M23 39c4 7 14 7 18 0z" fill="#14102B" stroke="#14102B" stroke-width="2" stroke-linejoin="round"></path><circle cx="17" cy="38" r="3" fill="#FF9BDD"></circle><circle cx="47" cy="38" r="3" fill="#FF9BDD"></circle>'%body
    else:
        s+='<path d="%s" fill="#E4DAFF" stroke="#14102B" stroke-width="2.5"></path><path d="M19 31c2 3 8 3 10 0M35 31c2 3 8 3 10 0" fill="none" stroke="#14102B" stroke-width="2.5" stroke-linecap="round"></path><path d="M29 42c2 1.5 4 1.5 6 0" fill="none" stroke="#14102B" stroke-width="2.5" stroke-linecap="round"></path><path d="M50 6h7l-7 8h7" fill="none" stroke="#14102B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>'%body
    return s+'</svg>'
def molecule(p,c,f,size=44):
    """A meal drawn as three bonded atoms. Bigger atom = more grams. P lime top left, C aqua right, F sun below.
    No letters inside: at 44 px they cannot be read. Its place says which is which; the grams are in text beside it."""
    rr=lambda g: max(6.5,min(12,4+math.sqrt(g)*1.05))
    A=[(15,15,rr(p),LIME),(33,22,rr(c),AQUA),(17,34,rr(f),SUN)]
    s='<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 46 46" style="display: block; flex: none"><path d="M15 15L33 22L17 34" fill="none" stroke="#14102B" stroke-width="3" stroke-linejoin="round"></path>'%(size,size)
    for x,y,r,col in A:
        s+='<circle cx="%d" cy="%d" r="%.1f" fill="%s" stroke="#14102B" stroke-width="2"></circle>'%(x,y,r,col)
    return s+'</svg>'
def fibre(done,total,h=18):
    """Sets as a muscle fibre: one striped segment per set."""
    out=''
    for i in range(total):
        if i<done: out+='<span style="flex: 1; height: %dpx; box-sizing: border-box; border: 2px solid #14102B; border-radius: 7px; background: repeating-linear-gradient(90deg, #C6F432 0 7px, #14102B 7px 9px)"></span>'%h
        else: out+='<span style="flex: 1; height: %dpx; box-sizing: border-box; border: 2px dashed #14102B; border-radius: 7px"></span>'%h
    return '<div aria-hidden="true" style="display: flex; gap: 3px">%s</div>'%out
def sticker(text,bg=SUN,rot=-3,extra=''):
    return '<span style="%s; display: inline-block; background: %s; color: #14102B; border: 2px solid #14102B; border-radius: 4px; padding: 3px 9px; transform: rotate(%ddeg); %s">%s</span>'%(LABEL,bg,rot,extra,text)
def dish(d,inner,fill=BLUSH,extra=''):
    """A petri dish: two rings."""
    return '<div style="flex: none; width: %dpx; height: %dpx; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; background: #FFFFFF; padding: 4px; box-shadow: 3px 3px 0 #14102B; %s"><div style="width: 100%%; height: 100%%; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; background: %s; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; position: relative">%s</div></div>'%(d,d,extra,fill,inner)
TICK='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>'
ICONS={
'Today':'<path d="M12 3.5c5 0 8.5 3.2 8.5 8.3 0 5-3.6 8.7-8.6 8.7-5 0-8.4-3.8-8.4-8.6C3.5 7 7 3.5 12 3.5z"></path><circle cx="13.5" cy="11" r="3"></circle><path d="M8 15.5h.01M8.5 8.5h.01"></path>',
'Foods':'<path d="M9.5 3.5h5M10 3.5v5.5l-5 8.6c-.8 1.4.2 2.9 1.7 2.9h10.6c1.500 0 2.5-1.5 1.700-2.900L14 9V3.5"></path><path d="M7.500 14.500h9"></path>',
'Train':'<circle cx="6.500" cy="12" r="3.500"></circle><circle cx="17.500" cy="12" r="3.500"></circle><path d="M10 11h4M10 13h4"></path>',
'Progress':'<path d="M7 3c0 6 10 6 10 12 0 2.500-1 4.500-1 6M17 3c0 6-10 6-10 12 0 2.500 1 4.500 1 6"></path><path d="M8.500 6.500h7M8.500 17.500h7M10.500 12h3"></path>',
'Settings':'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"></path><circle cx="16" cy="7" r="2"></circle><circle cx="8" cy="17" r="2"></circle>',
}
def icon(name,stroke,size=22):
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 24 24" fill="none" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">%s</svg>'%(size,size,stroke,ICONS[name])
TABSTYLE="flex: 1; height: 64px; border: none; background: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; "+MONO+"; font-size: 12px; color: #14102B; padding: 0; text-decoration: none"
LINKS={'Today':'Main.dc.html','Foods':'Meal.dc.html','Train':'Workout.dc.html','Progress':'Progress.dc.html','Settings':'Main.dc.html'}
def nav(cur):
    out=[]
    for n in ['Today','Foods','+','Train','Progress','Settings']:
        if n=='+':
            out.append('<a aria-label="Log a meal" href="Meal.dc.html" class="btn" style="flex: none; width: 58px; height: 58px; margin-top: -24px; border-radius: 999px; background: #C6F432; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: center; box-sizing: border-box; position: relative"><svg aria-hidden="true" width="54" height="54" viewBox="0 0 54 54" style="position: absolute; left: 0; top: 0"><circle cx="27" cy="27" r="21.500" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 7.500"></circle></svg><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3.500" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg></a>'); continue
        on=n==cur
        out.append('<a href="%s" style="%s"%s><span style="width: 44px; height: 28px; border-radius: 999px; background: %s; display: flex; align-items: center; justify-content: center">%s</span><span style="font-weight: %s">%s</span></a>'%(LINKS[n],TABSTYLE,' aria-current="page"' if on else '',INK if on else 'transparent',icon(n,'#FFFFFF' if on else INK),'500' if on else '400',n))
    return '<nav aria-label="Tabs" style="flex: none; display: flex; align-items: flex-start; background: #FFFFFF; border-top: 2px solid #14102B; padding: 0 4px 12px">%s</nav>'%''.join(out)
def wordmark(size=28,color=INK):
    o=size*0.74
    return '<span role="img" aria-label="mTOR" style="%s; font-size: %dpx; line-height: 1; color: %s; display: inline-flex; align-items: center"><span aria-hidden="true">mT</span><svg aria-hidden="true" width="%.0f" height="%.0f" viewBox="0 0 32 32" style="margin: 0 1px; position: relative; top: %.1fpx"><circle cx="16" cy="16" r="13" fill="#C6F432" stroke="#14102B" stroke-width="3.500"></circle><circle cx="16" cy="16" r="13" fill="none" stroke="#FBF7FF" stroke-width="1.800" stroke-linecap="round" stroke-dasharray="0.1 5.800"></circle><circle cx="18.500" cy="14.500" r="5" fill="#5B2EFF" stroke="#14102B" stroke-width="2.500"></circle></svg><span aria-hidden="true">R</span></span>'%(DISP,size,color,o,o,size*0.04)
def mealrow(name,sub,kcal,p,c,f,first=False,extra=''):
    return '<div style="display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 6px 0; %s">%s<div style="flex: 1; min-width: 0"><div style="font-weight: 500">%s</div><div style="font-size: 14px; color: #4A4563">%s</div></div>%s<div style="text-align: right; flex: none"><div style="%s; font-size: 20px; line-height: 1.1; font-variant-numeric: tabular-nums">%s</div><div style="%s; color: #4A4563">kcal</div></div></div>'%('' if first else 'border-top: 2px dashed #14102B',molecule(p,c,f),name,sub,extra,DISP,kcal,LABEL)

# ---------- 1. Today (works: add the bowl, undo) ----------
def lamp(key,word):
    return ('<div style="display: flex; align-items: center; gap: 8px; min-height: 26px"><span aria-hidden="true" style="flex: none; width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; background: {{ %sBg }}; border: {{ %sBorder }}; box-shadow: {{ %sGlow }}"></span><span style="font-size: 14px"><b>%s</b> {{ %sNote }}</span></div>'%(key,key,key,word,key))
HERO_IN='''<div style="display: flex; flex-direction: column; gap: 12px; color: #FFFFFF">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="@@LABEL@@">INSIDE THE CELL</span><span style="@@LABEL@@">{{ dayWord }}</span></div>
<div style="display: flex; gap: 16px">
<div style="flex: 1"><div style="display: flex; align-items: center; gap: 8px"><span style="@@DISP@@; font-size: 44px; line-height: 1; font-variant-numeric: tabular-nums">{{ kcalLeft }}</span></div><div style="@@LABEL@@; margin-top: 4px">kcal left</div></div>
<div style="flex: 1"><span style="@@DISP@@; font-size: 44px; line-height: 1; font-variant-numeric: tabular-nums">{{ protLeft }}</span><div style="@@LABEL@@; margin-top: 4px">g protein left</div></div>
</div>
<div style="display: flex; flex-direction: column; gap: 5px"><div style="display: flex; justify-content: space-between; @@LABEL@@"><span>ENERGY</span><span>{{ eatenLine }}</span></div><div style="height: 22px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: #E4DAFF; overflow: hidden"><div style="height: 100%; width: {{ kcalPct }}; box-sizing: border-box; border-right: 2px solid #14102B; background: repeating-linear-gradient(115deg, #3DDBCB 0 8px, #14102B 8px 9.500px)"></div></div></div>
<div style="display: flex; flex-direction: column; gap: 5px"><div style="display: flex; justify-content: space-between; @@LABEL@@"><span>PROTEIN CHAIN</span><span>1 bead = 10 g</span></div><div aria-hidden="true" style="position: relative; height: 22px; display: flex; align-items: center; justify-content: space-between"><span style="position: absolute; left: 4px; right: 4px; top: 10px; height: 2px; background: #14102B"></span><sc-for list="{{ beads }}" as="b" hint-placeholder-count="19"><span style="position: relative; width: 13px; height: 13px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; background: {{ b.bg }}; top: {{ b.top }}"></span></sc-for></div></div>
<div style="font-size: 14px">Carbs <b>{{ carbsLeft }} g</b> left. Fat <b>{{ fatLeft }} g</b> left.</div>
<section aria-label="Growth switch" style="background: #FFFFFF; color: #14102B; border: 2px solid #14102B; border-radius: 30px 38px 32px 42px / 36px 30px 42px 32px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px">
<div style="display: flex; align-items: center; gap: 10px">
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="@@LABEL@@; color: #4A4563; margin-bottom: 2px">3 SIGNALS</span>@@LAMPS@@</div>
<div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 6px">
<sc-if value="{{ on }}" hint-placeholder-val="{{ false }}">@@TORON@@</sc-if><sc-if value="{{ off }}" hint-placeholder-val="{{ true }}">@@TOROFF@@</sc-if>
<div role="img" aria-label="{{ switchLabel }}" style="width: 84px; height: 36px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: {{ swBg }}; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: {{ swJustify }}; padding: 0 3px; gap: 6px"><sc-if value="{{ on }}" hint-placeholder-val="{{ false }}"><span style="@@LABEL@@; font-weight: 500; padding-left: 8px">ON</span></sc-if><span style="width: 26px; height: 26px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2px solid #14102B"></span><sc-if value="{{ off }}" hint-placeholder-val="{{ true }}"><span style="@@LABEL@@; padding-right: 6px">OFF</span></sc-if></div>
<span style="@@LABEL@@; color: #4A4563">mTOR SWITCH</span>
</div>
</div>
<div style="border-top: 2px dashed #14102B; padding-top: 10px"><b>{{ signalHead }}</b> {{ signalNext }}</div>
</section>
</div>'''
HERO_H=520
TODAY='''<div style="flex: 1; overflow: hidden; padding: 18px 16px 24px; display: flex; flex-direction: column; gap: 18px">
<div style="display: flex; align-items: center; justify-content: space-between">@@WORD@@<span style="@@LABEL@@; color: #4A4563">FRI, DEC 25</span></div>
<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; margin-top: -6px">
<h1 style="margin: 0; @@DISP@@; font-size: 40px; line-height: 1">Today</h1>
<div role="group" aria-label="Kind of day" style="display: flex; border: 2px solid #14102B; border-radius: 999px; overflow: hidden; background: #FFFFFF; flex: none"><button onClick="{{ setTrain }}" aria-pressed="{{ train }}" style="height: 44px; padding: 0 12px; border: none; font-size: 14px; font-weight: 700; background: {{ segTrainBg }}; color: {{ segTrainFg }}">Training day</button><button onClick="{{ setRest }}" aria-pressed="{{ restDay }}" style="height: 44px; padding: 0 12px; border: none; font-size: 14px; font-weight: 700; background: {{ segRestBg }}; color: {{ segRestFg }}">Rest day</button></div>
</div>
@@HERO@@
<section aria-label="Today's workout" style="@@CARD@@; display: flex; flex-direction: column; gap: 10px; margin-top: 4px">
<div style="position: absolute; right: 12px; top: -13px">@@STK1@@</div>
<div style="@@LABEL@@; color: #4A4563">TODAY'S WORKOUT</div>
<div><h2 style="margin: 0; @@DISP@@; font-size: 20px">Kitchen day</h2><div style="font-size: 14px; color: #4A4563">2 exercises. 5 of 5 sets done.</div></div>
@@FIBRE@@
<div style="display: flex; align-items: center; gap: 10px"><span style="@@LABEL@@; background: #C6F432; border: 2px solid #14102B; border-radius: 999px; padding: 2px 10px">Workout done</span><a href="Workout.dc.html" style="font-weight: 700; min-height: 44px; display: flex; align-items: center">See workout</a></div>
</section>
<section aria-label="Weight" style="@@CARD@@; display: flex; align-items: center; gap: 14px">
@@DISH@@
<div style="flex: 1"><div style="@@LABEL@@; color: #4A4563">WEIGHT</div><div style="@@DISP@@; font-size: 20px; margin-top: 2px">0.600 lb under</div><div style="font-size: 14px; color: #4A4563">your 7-day average</div></div>
</section>
<section aria-label="Meals" style="@@CARD@@; padding-bottom: 8px">
<div style="display: flex; align-items: baseline; justify-content: space-between"><h2 style="margin: 0 0 4px; @@DISP@@; font-size: 20px">Meals</h2><span style="@@LABEL@@; color: #4A4563">BIGGER ATOM = MORE GRAMS</span></div>
@@ROW1@@
@@ROW2@@
@@ROW3@@
<sc-if value="{{ added }}" hint-placeholder-val="{{ false }}">@@ROWB@@</sc-if>
<sc-if value="{{ offer }}" hint-placeholder-val="{{ true }}"><div style="display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 6px 0; border-top: 2px dashed #14102B">@@MOLB@@<div style="flex: 1; min-width: 0"><div style="font-weight: 500">Chicken rice bowl</div><div style="font-size: 14px; color: #4A4563">Your usual dinner. 640 kcal, P 48, C 70, F 14</div></div><button class="btn" onClick="{{ addBowl }}" aria-label="Add Chicken rice bowl" style="@@PILLS@@; background: #C6F432; padding: 0 18px; font-size: 16px">Add</button></div></sc-if>
</section>
</div>
<sc-if value="{{ added }}" hint-placeholder-val="{{ false }}"><div role="status" style="flex: none; align-self: center; margin: 0 16px 10px; background: #14102B; color: #FFFFFF; border-radius: 999px; padding: 4px 8px 4px 18px; font-size: 14px; display: flex; align-items: center; gap: 6px"><span>Chicken rice bowl added</span><button onClick="{{ undo }}" style="height: 44px; padding: 0 12px; border: none; background: none; color: #FFFFFF; font-weight: 700; text-decoration: underline">Undo</button></div></sc-if>
'''
LOGIC=r'''class Component extends DCLogic {
constructor(props) { super(props); this.state = { added: false, train: true }; }
renderVals() {
const s = this.state, n = (x) => x.toLocaleString('en-US'), ink = '#14102B';
const target = s.train ? 2900 : 2600, eaten = 1940 + (s.added ? 640 : 0), left = target - eaten;
const prot = 150 + (s.added ? 48 : 0), protLeft = Math.max(0, 190 - prot);
const pOn = prot >= 190, eOn = eaten >= target * 0.85, lit = 1 + (pOn ? 1 : 0) + (eOn ? 1 : 0), on = lit === 3;
const lampOn = { bg: '#C6F432', border: '2px solid ' + ink, glow: '0 0 0 3px #E9FBA6' }, lampOff = { bg: '#FFFFFF', border: '2px dashed ' + ink, glow: 'none' };
const L = (k, v) => ({ [k + 'Bg']: v.bg, [k + 'Border']: v.border, [k + 'Glow']: v.glow });
const filled = Math.min(19, Math.floor(prot / 10));
return Object.assign({
added: s.added, offer: !s.added, addBowl: () => this.setState({ added: true }), undo: () => this.setState({ added: false }),
train: s.train, restDay: !s.train, setTrain: () => this.setState({ train: true }), setRest: () => this.setState({ train: false }),
segTrainBg: s.train ? ink : '#FFFFFF', segTrainFg: s.train ? '#FFFFFF' : ink, segRestBg: s.train ? '#FFFFFF' : ink, segRestFg: s.train ? ink : '#FFFFFF',
dayWord: s.train ? 'TRAINING DAY' : 'REST DAY',
kcalLeft: n(Math.max(0, left)), protLeft: protLeft, kcalPct: Math.min(100, Math.round(eaten / target * 100)) + '%',
eatenLine: n(eaten) + ' of ' + n(target) + ' kcal',
carbsLeft: (s.train ? 330 : 255) - 188 - (s.added ? 70 : 0), fatLeft: 80 - 49 - (s.added ? 14 : 0),
beads: Array.from({ length: 19 }, (_, i) => ({ bg: i < filled ? '#C6F432' : '#5B2EFF', top: (i % 2 ? 3 : -3) + 'px' })),
liftNote: 'is in', proteinNote: pOn ? 'is in' : protLeft + ' g to go', energyNote: eOn ? 'is in' : n(Math.round(target * 0.85) - eaten) + ' kcal to go',
on: on, off: !on, swBg: on ? '#C6F432' : '#E4DAFF', swJustify: on ? 'space-between' : 'flex-start', switchLabel: on ? 'mTOR switch is on' : 'mTOR switch is off',
signalHead: lit + ' of 3 signals in.', signalNext: on ? 'The switch is on. Tor is building.' : 'Add the chicken rice bowl to send the other two.'
}, L('lift', lampOn), L('protein', pOn ? lampOn : lampOff), L('energy', eOn ? lampOn : lampOff));
}
}'''
def sub(t,extra=()):
    for k,v in list(extra)+[('@@DISP@@',DISP),('@@LABEL@@',LABEL),('@@CARD@@',CARD),('@@PILL@@',PILL),('@@PILLS@@',PILLS),('@@FIELD@@',FIELD),('@@TICK@@',TICK)]:
        t=t.replace(k,v)
    return t
hero=cell(358,HERO_H,VIOLET,sub(HERO_IN,[('@@LAMPS@@',lamp('lift','Lift')+lamp('protein','Protein')+lamp('energy','Energy')),('@@TORON@@',tor(True,60)),('@@TOROFF@@',tor(False,60))]),pad=24)
wdish=dish(92,'<span style="%s; font-size: 22px; line-height: 1; font-variant-numeric: tabular-nums">182.400</span><span style="%s">lb</span><span style="position: absolute; left: 12px; top: 14px; width: 6px; height: 6px; border-radius: 9px; background: #FF9BDD; border: 1.500px solid #14102B"></span><span style="position: absolute; right: 13px; bottom: 12px; width: 8px; height: 8px; border-radius: 9px; background: #FF9BDD; border: 1.500px solid #14102B"></span>'%(DISP,LABEL))
today=sub(TODAY,[('@@WORD@@',wordmark(26)),('@@HERO@@',hero),('@@STK1@@',sticker('SIGNAL 1: LIFT',LIME,3)),('@@FIBRE@@',fibre(5,5)),('@@DISH@@',wdish),
 ('@@ROW1@@',mealrow('Oats, eggs and berries','Breakfast. P 38, C 52, F 16','520',38,52,16,True)),('@@ROW2@@',mealrow('Turkey sandwich and an apple','Lunch. P 58, C 66, F 16','720',58,66,16)),('@@ROW3@@',mealrow('Shake, yogurt and a bagel','Snack. P 54, C 70, F 17','700',54,70,17)),
 ('@@ROWB@@',mealrow('Chicken rice bowl','Dinner. P 48, C 70, F 14','640',48,70,14)),('@@MOLB@@',molecule(48,70,14))])
TH=1560
files={}
files['Main.dc.html']=(HEAD.replace('@@TITLE@@','Today')+root(390,TH,today+nav('Today'))+tail(390,TH,LOGIC),390,TH)

# ---------- 2. Workout with rest (static) ----------
def setrow(tag,w,r,pw,pr,done,name,i):
    btn='<button class="btn" aria-label="%s set %d done" aria-pressed="%s" style="position: relative; width: 46px; height: 46px; border-radius: 999px; padding: 0; display: flex; align-items: center; justify-content: center; background: %s; border: %s; box-shadow: %s">%s</button>'%(name,i,'true' if done else 'false',LIME if done else '#FFFFFF','2px solid #14102B' if done else '2px dashed #14102B','3px 3px 0 #14102B' if done else 'none',TICK if done else '<span aria-hidden="true" style="width: 14px; height: 14px; box-sizing: border-box; border-radius: 99px; border: 2px dashed #14102B"></span>')
    return '<div style="display: grid; grid-template-columns: 48px 1fr 1fr 46px; gap: 10px; align-items: center; border-top: 2px dashed #14102B; padding-top: 10px"><span style="%s">%s</span><input aria-label="Weight in lb, %s set %d" inputMode="decimal" value="%s" placeholder="%s" style="%s"><input aria-label="Reps, %s set %d" inputMode="numeric" value="%s" placeholder="%s" style="%s">%s</div>'%(LABEL,tag,name,i,w,pw,FIELD,name,i,r,pr,FIELD,btn)
def excard(name,rest,last,target,rows,stk=''):
    return '<section aria-label="%s" style="%s; display: flex; flex-direction: column; gap: 10px">%s<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><h2 style="margin: 0; %s; font-size: 20px">%s</h2><span style="%s; border: 2px solid #14102B; border-radius: 999px; padding: 2px 10px; flex: none">REST %s</span></div><div style="font-size: 14px; color: #4A4563">%s</div><div style="border: 2px dashed #14102B; border-radius: 22px 16px 20px 14px / 16px 22px 14px 20px; background: #FBF7FF; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px"><div>%s</div><button class="btn" style="align-self: flex-start; %s; padding: 0 16px">Use target</button></div><div style="display: grid; grid-template-columns: 48px 1fr 1fr 46px; gap: 10px; %s; color: #4A4563"><span></span><span>Weight (lb)</span><span>Reps</span><span></span></div>%s</section>'%(name,CARD,stk,DISP,name,LABEL,rest,last,target,PILLS,LABEL,rows)
wk='<div style="flex: 1; overflow: hidden; padding: 18px 16px 24px; display: flex; flex-direction: column; gap: 18px">'
wk+='<div><div style="%s; color: #4A4563">CYCLE 2 · MADE-UP BLOCK A</div><h1 style="margin: 4px 0 0; %s; font-size: 40px; line-height: 1">Kitchen day</h1></div>'%(LABEL,DISP)
wk+='<div style="display: flex; flex-direction: column; gap: 6px; margin-top: -6px"><span style="font-size: 14px; color: #4A4563">1 of 5 sets done. One striped block is one set.</span>%s</div>'%fibre(1,5,22)
wk+=excard('Wobble press','1:45','Last time, cycle 1 (Tue, Jan 15): 40 lb × 11, 11, 12','Target: 45 lb × 7 reps. Every set reached 11, so add 5 lb.',setrow('SET 1','45','7','40','7',True,'Wobble press',1)+setrow('SET 2','','','45','7',False,'Wobble press',2)+setrow('SET 3','','','45','7',False,'Wobble press',3))
wk+=excard('Teapot row','1:30','Last time, cycle 1 (Tue, Jan 15): 60 lb × 10, 9','Target: 60 lb, more reps than last time. Add 5 lb once every set reaches 11.',setrow('SET 1','','','60','10',False,'Teapot row',1)+setrow('SET 2','','','60','9',False,'Teapot row',2))
wk+='</div>'
# rest bar: the timer is a cell refilling
atp=''.join('<span style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 99px; border: 2px %s #14102B; background: %s"></span>'%(('solid',AQUA) if i<4 else ('dashed','#FFFFFF')) for i in range(7))
wk+='<section role="region" aria-label="Rest timer" style="flex: none; background: #FFFFFF; border-top: 2px solid #14102B; padding: 12px 16px 34px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; gap: 12px"><div style="flex: none"><div style="%s; color: #2B2547">REST</div><div style="%s; font-size: 32px; line-height: 1.050; font-variant-numeric: tabular-nums">1:12</div></div><div style="flex: 1; display: flex; flex-direction: column; align-items: flex-end; gap: 6px"><div aria-hidden="true" style="display: flex; gap: 4px; align-items: center">%s</div><div style="font-size: 14px; text-align: right">Recharging. Next: Wobble press, set 2</div></div></div><div style="display: flex; gap: 8px"><button class="btn" style="%s; flex: 1">−15 s</button><button class="btn" style="%s; flex: 1">+15 s</button><button class="btn" style="%s; flex: 1.400">Skip rest</button></div></section>'%(LABEL,DISP,atp,PILLS,PILLS,PILLS)
WKH=1352
files['Workout.dc.html']=(HEAD.replace('@@TITLE@@','Do a workout')+root(390,WKH,wk+nav('Train'))+tail(390,WKH),390,WKH)

# ---------- 3. Log a meal (static) ----------
def food(name,sub_,kcal,p,c,f,first=False,tag=''):
    return '<div style="position: relative; display: flex; align-items: center; gap: 10px; min-height: 68px; padding: %s 0 8px; %s">%s%s<div style="flex: 1; min-width: 0"><div style="font-weight: 500">%s</div><div style="font-size: 14px; color: #4A4563"><b style="color: #14102B">%s kcal.</b> %s</div></div><button class="btn" aria-label="Add %s" style="flex: none; %s; padding: 0 16px; font-size: 16px; background: %s">Add</button></div>'%('26px' if tag else '8px','' if first else 'border-top: 2px dashed #14102B','<div style="position: absolute; left: 0; top: 4px">%s</div>'%tag if tag else '',molecule(p,c,f),name,kcal,sub_,name,PILLS,LIME if tag else '#FFFFFF')
ml='<div style="flex: 1; overflow: hidden; padding: 18px 16px 24px; display: flex; flex-direction: column; gap: 16px">'
ml+='<div style="display: flex; align-items: flex-start; justify-content: space-between"><div><div style="%s; color: #4A4563">ADD TO TODAY</div><h1 style="margin: 2px 0 0; %s; font-size: 40px; line-height: 1">Log a meal</h1></div><a aria-label="Close" href="Main.dc.html" class="btn" style="width: 44px; height: 44px; box-sizing: border-box; border-radius: 999px; border: 2px solid #14102B; box-shadow: 3px 3px 0 #14102B; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg></a></div>'%(LABEL,DISP)
ml+='<div style="display: flex; align-items: center; gap: 12px; background: #D8F8F4; border: 2px solid #14102B; border-radius: 30px 38px 32px 42px / 36px 30px 42px 32px; padding: 12px 16px">%s<div>Tor still needs <b>%d kcal</b> and <b>40 g protein</b> today.</div></div>'%(tor(False,52),round(2900*0.85)-1940)
ml+='<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Search foods and meals<input placeholder="Try: bowl" style="%s"></label>'%FIELD
ml+='<section aria-label="What fits" style="%s; padding-bottom: 6px"><div style="%s; color: #4A4563; padding-bottom: 2px">WHAT FITS</div>%s%s%s%s</section>'%(CARD,LABEL,
  food('Chicken rice bowl','P 48, C 70, F 14','640',48,70,14,True,sticker('FLIPS THE SWITCH',LIME,-2)),
  food('Greek yogurt and honey','P 18, C 24, F 4','210',18,24,4),food('Protein shake','P 30, C 6, F 2','160',30,6,2),food('Banana','P 1, C 27, F 0','105',1,27,0))
ml+='<div style="display: flex; align-items: center; gap: 12px; font-size: 14px; color: #4A4563"><span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; border-radius: 99px; background: #C6F432; border: 2px solid #14102B"></span>P protein</span><span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; border-radius: 99px; background: #3DDBCB; border: 2px solid #14102B"></span>C carbs</span><span style="display: flex; align-items: center; gap: 6px"><span style="width: 14px; height: 14px; border-radius: 99px; background: #FFC736; border: 2px solid #14102B"></span>F fat</span></div>'
ml+='</div>'
MLH=844
files['Meal.dc.html']=(HEAD.replace('@@TITLE@@','Log a meal')+root(390,MLH,ml+nav('Foods'))+tail(390,MLH),390,MLH)

# ---------- 4. Progress (static) ----------
def daydish(d,pct,kind,lift,today=False):
    if kind=='ahead': inner=''; ring='dashed'
    else:
        ring='solid'; col={'ok':LIME,'open':AQUA,'over':LIME}[kind]
        inner='<span style="position: absolute; left: 0; right: 0; bottom: 0; height: %d%%; background: %s; border-top: 2px solid #14102B"></span>'%(min(pct,100),col)
        if kind=='over': inner+='<span style="position: absolute; left: 0; right: 0; top: 0; height: 9px; background: #FF6B5E; border-bottom: 2px solid #14102B"></span>'
    circ='<div style="width: 40px; height: 40px; box-sizing: border-box; border-radius: 99px; border: 2px %s #14102B; background: #FFFFFF; overflow: hidden; position: relative; %s">%s</div>'%(ring,'box-shadow: 0 0 0 3px #FBF7FF, 0 0 0 5px #14102B' if today else '',inner)
    dot='<span style="width: 16px; height: 11px; box-sizing: border-box; border-radius: 3px; %s"></span>'%('background: repeating-linear-gradient(90deg, #C6F432 0 3px, #14102B 3px 4.500px); border: 1.500px solid #14102B' if lift else '')
    return '<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 7px">%s<span style="%s; font-weight: %s">%s</span>%s</div>'%(circ,LABEL,'500',d,dot)
def stat(label,val,note):
    return '<div style="flex: 1; min-width: 0"><div style="%s; color: #4A4563">%s</div><div style="%s; font-size: 20px; font-variant-numeric: tabular-nums; margin-top: 2px">%s</div><div style="font-size: 14px; color: #4A4563">%s</div></div>'%(LABEL,label,DISP,val,note)
def linechart(vals,lo,hi,labels,dot,target=None,unit='',dy=-14,aria=''):
    W,H,L,B=322,160,34,22
    xs=[L+12+i*(W-L-26)/(len(vals)-1) for i in range(len(vals))]
    y=lambda v: 10+(H-B-20)*(1-(v-lo)/(hi-lo))
    s='<svg role="img" aria-label="%s" width="100%%" viewBox="0 0 %d %d" style="display: block">'%(aria,W,H)
    for gx in range(L+16,W,16): s+='<path d="M%d 4V%d" stroke="#E4DAFF" stroke-width="1"></path>'%(gx,H-B)
    for gy in range(H-B-16,4,-16): s+='<path d="M%d %dH%d" stroke="#E4DAFF" stroke-width="1"></path>'%(L,gy,W)
    s+='<path d="M%d 4V%dH%d" fill="none" stroke="#14102B" stroke-width="2"></path>'%(L,H-B,W)
    if target is not None: s+='<path d="M%d %.1fH%d" stroke="#14102B" stroke-width="2" stroke-dasharray="6 5"></path>'%(L,y(target),W)
    s+='<polyline points="%s" fill="none" stroke="#14102B" stroke-width="2.500" stroke-linejoin="round"></polyline>'%' '.join('%.1f,%.1f'%(x,y(v)) for x,v in zip(xs,vals))
    for x,v in zip(xs,vals): s+='<circle cx="%.1f" cy="%.1f" r="7" fill="%s" stroke="#14102B" stroke-width="2"></circle><circle cx="%.1f" cy="%.1f" r="2.200" fill="#14102B"></circle>'%(x,y(v),dot,x+1,y(v)-0.5)
    txt='font-family="DM Mono, monospace" font-size="12" fill="#4A4563"'
    for x,l in zip(xs,labels):
        if l: s+='<text x="%.1f" y="%d" text-anchor="middle" %s>%s</text>'%(x,H-5,txt,l)
    for v in (lo,hi): s+='<text x="%d" y="%.1f" text-anchor="end" %s>%s</text>'%(L-6,y(v)+4,txt,v)
    s+='<text x="%.1f" y="%.1f" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="700" font-size="14" fill="#14102B">%s%s</text>'%(xs[-1]+8,y(vals[-1])+dy,vals[-1],unit)
    return s+'</svg>'
def chartcard(fig,label,title,note,svg,extra=''):
    return '<section style="%s; display: flex; flex-direction: column; gap: 8px"><div style="position: absolute; left: 12px; top: -13px">%s</div><div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px"><span style="%s; color: #4A4563">%s</span>%s</div><h2 style="margin: 0; %s; font-size: 20px; line-height: 1.150">%s</h2>%s<div style="font-size: 14px; color: #4A4563">%s</div></section>'%(CARD,sticker(fig,SUN,-3),LABEL,label,extra,DISP,title,svg,note)
def seg(cur):
    def part(n):
        on=n==cur
        return '<a href="Progress.dc.html" %sstyle="height: 44px; padding: 0 20px; display: flex; align-items: center; font-size: 14px; font-weight: 700; text-decoration: none; background: %s; color: %s">%s</a>'%('aria-current="page" ' if on else '',INK if on else '#FFFFFF','#FFFFFF' if on else INK,n)
    return '<div role="group" aria-label="Progress view" style="display: flex; border: 2px solid #14102B; border-radius: 999px; overflow: hidden; background: #FFFFFF; align-self: flex-start; flex: none">%s%s</div>'%(part('Week'),part('Charts'))
pg='<div style="flex: 1; overflow: hidden; padding: 18px 16px 24px; display: flex; flex-direction: column; gap: 18px">'
pg+='<h1 style="margin: 0; %s; font-size: 40px; line-height: 1">Progress</h1>'%DISP+seg('Week')
dd=[('M',99,'ok',True),('T',98,'ok',False),('W',100,'over',True),('T',99,'ok',False),('F',67,'open',True,True),('S',0,'ahead',False),('S',0,'ahead',False)]
pg+='<section aria-label="This week" style="%s; display: flex; flex-direction: column; gap: 14px; margin-top: 6px"><div style="position: absolute; right: 12px; top: -13px">%s</div><div style="%s; color: #4A4563">THIS WEEK, DEC 21 TO 27</div><h2 style="margin: 0; %s; font-size: 20px; line-height: 1.150">On pace: 4 full dishes out of 4</h2><div style="display: flex">%s</div><div style="font-size: 14px; color: #4A4563">A dish fills as you eat toward that day\'s target. Coral on top means over. A stripe block under the day means you lifted.</div><div style="display: flex; gap: 12px; border-top: 2px dashed #14102B; padding-top: 12px">%s%s</div><div style="display: flex; gap: 12px">%s%s</div></section>'%(CARD,sticker('7 DISHES',AQUA,3),LABEL,DISP,''.join(daydish(*d) for d in dd),
   stat('AVERAGE FOOD','2,763 kcal','4 complete days'),stat('AVERAGE WEIGHT','182.500 lb','0.700 lb under last week'),stat('WORKOUTS','3','of 4 planned'),stat('SETS','41','ticked sets only'))
pg+=chartcard('FIG. 1','WEIGHT, 6 WEEKS','Weight is down 2.100 lb in 6 weeks','Each cell is a weekly average. The dashed line is your goal, 180 lb.',linechart([184.6,184.1,183.8,183.2,183.2,182.5],180,185,['Nov 16','','Nov 30','','Dec 14',''],PINK,target=180.4,unit=' lb',dy=26,aria='Line chart of weekly average weight, down from 184.600 to 182.500 lb'))
pick='<button class="btn" style="%s; padding: 0 14px; display: flex; align-items: center; gap: 6px; white-space: nowrap; flex: none">Wobble press<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"></path></svg></button>'%PILLS
pg+=chartcard('FIG. 2','GROWTH CURVE','Wobble press is up 15 lb in 6 cycles','Heaviest set of each cycle, in lb. Cycle 4 held your loads.',linechart([40,40,45,45,50,55],35,60,['C1','C2','C3','C4','C5','C6'],LIME,unit=' lb',aria='Line chart of the heaviest Wobble press set per cycle, up from 40 to 55 lb'),pick)
pg+='</div>'
PGH=1372
files['Progress.dc.html']=(HEAD.replace('@@TITLE@@','Progress')+root(390,PGH,pg+nav('Progress'))+tail(390,PGH),390,PGH)

# ---------- 5. Watch (static, black, Ultra size 211 x 257 pt) ----------
ring='<svg aria-hidden="true" width="150" height="150" viewBox="0 0 150 150" style="position: absolute; left: 0; top: 0"><circle cx="75" cy="75" r="68" fill="#14102B" stroke="#5B2EFF" stroke-width="10"></circle><circle cx="75" cy="75" r="68" fill="none" stroke="#3DDBCB" stroke-width="10" stroke-linecap="round" stroke-dasharray="286 428" transform="rotate(-90 75 75)"></circle><circle cx="75" cy="75" r="68" fill="none" stroke="#000000" stroke-width="3.500" stroke-linecap="round" stroke-dasharray="0.1 8.800"></circle></svg>'
wt='<div style="flex: 1; display: flex; flex-direction: column; align-items: center; padding: 30px 10px 8px; gap: 6px"><div style="position: relative; width: 150px; height: 150px; flex: none">%s<div style="position: relative; height: 150px; display: flex; flex-direction: column; align-items: center; justify-content: center"><span style="%s; font-size: 38px; line-height: 1; font-variant-numeric: tabular-nums">960</span><span style="%s; color: #D9D2F2">kcal left</span><span style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #C6F432">40 g protein</span></div></div><div style="display: flex; align-items: center; gap: 8px; width: 100%%; box-sizing: border-box; padding: 0 6px">%s<div style="flex: 1; font-size: 14px; line-height: 1.200"><b>1 of 3 signals in</b><br><span style="color: #D9D2F2">Switch is off</span></div></div></div>'%(ring,DISP,LABEL,tor(False,40))
files['Watch.dc.html']=(HEAD.replace('@@TITLE@@','Watch, Today')+root(211,257,wt,'background: #000000','#FFFFFF')+tail(211,257),211,257)

# ---------- 0. The look, on one sheet ----------
def piece(title,body,note,w='auto'):
    return '<div style="display: flex; flex-direction: column; gap: 10px; width: %s"><div style="%s; color: #4A4563">%s</div><div style="min-height: 76px; display: flex; align-items: center; gap: 14px">%s</div><div style="font-size: 14px; color: #4A4563; max-width: 250px">%s</div></div>'%(w,LABEL,title,body,note)
def sw(col,name,hexv): return '<div style="display: flex; flex-direction: column; align-items: center; gap: 6px">%s<span style="%s">%s</span><span style="%s; color: #4A4563">%s</span></div>'%(dish(64,'',col),LABEL,name,LABEL,hexv)
chain=''.join('<span style="position: relative; width: 15px; height: 15px; box-sizing: border-box; border-radius: 99px; border: 2px solid #14102B; background: %s; top: %dpx"></span>'%(LIME if i<8 else '#FFFFFF',3 if i%2 else -3) for i in range(12))
chain='<div style="position: relative; width: 230px; height: 26px; display: flex; align-items: center; justify-content: space-between"><span style="position: absolute; left: 4px; right: 4px; top: 12px; height: 2px; background: #14102B"></span>%s</div>'%chain
energy='<div style="width: 230px; height: 24px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: #E4DAFF; overflow: hidden"><div style="height: 100%; width: 66%; box-sizing: border-box; border-right: 2px solid #14102B; background: repeating-linear-gradient(115deg, #3DDBCB 0 8px, #14102B 8px 9.500px)"></div></div>'
def swi(on): return '<div style="width: 84px; height: 36px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 999px; background: %s; box-shadow: 3px 3px 0 #14102B; display: flex; align-items: center; justify-content: %s; padding: 0 3px">%s<span style="width: 26px; height: 26px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2px solid #14102B"></span>%s</div>'%(LIME if on else LILAC,'space-between' if on else 'flex-start','<span style="%s; padding-left: 8px">ON</span>'%LABEL if on else '','' if on else '<span style="%s; padding-left: 8px">OFF</span>'%LABEL)
icons=''.join('<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; width: 62px"><span style="width: 48px; height: 48px; box-sizing: border-box; border: 2px solid #14102B; border-radius: 99px; background: #FFFFFF; display: flex; align-items: center; justify-content: center">%s</span><span style="%s">%s</span></div>'%(icon(n,INK,24),LABEL,n) for n in ['Today','Foods','Train','Progress'])
sheet='<div style="padding: 48px 56px; display: flex; flex-direction: column; gap: 34px">'
sheet+='<div style="display: flex; gap: 40px; align-items: center">'+cell(380,250,VIOLET,'<div style="height: 100%%; display: flex; flex-direction: column; justify-content: center; gap: 10px; color: #FFFFFF"><span style="%s">RIPTIDE CULTURE</span>%s<span style="font-size: 16px">Riptide, grown in a dish.</span></div>'%(LABEL,wordmark(84,'#FFFFFF')),pad=34,seed=7)
sheet+='<div style="flex: 1; display: flex; flex-direction: column; gap: 14px"><h1 style="margin: 0; %s; font-size: 44px; line-height: 1.020">The app is a cell. You feed it, lift, and flip the mTOR switch.</h1><p style="margin: 0; font-size: 18px; max-width: 470px">Same Riptide ink, violet, lime and hard shadows. The shapes now come from a biology lab: membranes, protein chains, petri dishes, molecules and lab stickers.</p></div></div>'%DISP
sheet+='<div style="display: flex; gap: 22px; align-items: flex-start"><div style="display: flex; gap: 18px">%s</div></div>'%''.join(sw(c,n,h) for c,n,h in [(VIOLET,'Violet','5B2EFF'),(LIME,'Lime','C6F432'),(AQUA,'Aqua','3DDBCB'),(PINK,'Pink','FF9BDD'),(SUN,'Sun',SUN[1:]),(CORAL,'Coral','FF6B5E'),(LILAC,'Lilac','E4DAFF'),(INK,'Ink','14102B')])
sheet+='<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 34px 40px">'
sheet+=piece('TOR, THE MASCOT',tor(False,72)+tor(True,72),'Dozes while signals are missing. Wakes up and flexes when all three are in.')
sheet+=piece('mTOR SWITCH',swi(False)+swi(True),'Lift, protein and energy are the three signals. All three in turns it on.')
sheet+=piece('PROTEIN CHAIN',chain,'One bead for every 10 g of protein. The chain fills through the day.')
sheet+=piece('ENERGY',energy,'Calories eaten, drawn like the folds inside a mitochondrion.')
sheet+=piece('MUSCLE FIBRE','<div style="width: 230px">%s</div>'%fibre(3,5,22),'One striped block per set. Dashed blocks are sets still to do.')
sheet+=piece('MEAL MOLECULES',molecule(48,70,14,60)+molecule(30,6,2,60)+molecule(1,27,0,60),'Three atoms: protein on top, carbs on the right, fat below. A bigger atom means more grams.')
sheet+=piece('PETRI DISH',dish(76,'<span style="%s; font-size: 18px; line-height: 1">182.400</span><span style="%s">lb</span>'%(DISP,LABEL)),'Round numbers that stand alone sit in a dish: weight, and each day of the week.')
sheet+=piece('LAB STICKERS','<div style="display: flex; gap: 12px; flex-wrap: wrap">%s%s%s</div>'%(sticker('FIG. 1',SUN,-3),sticker('SIGNAL 1: LIFT',LIME,3),sticker('FLIPS THE SWITCH',LIME,-2)),'Small tilted labels name a card or point at the next best step.')
sheet+=piece('TAB ICONS',icons,'A cell, a flask, a two-atom dumbbell and a DNA twist.')
sheet+='</div></div>'
SW,SH=1000,1050
files['Look.dc.html']=(HEAD.replace('@@TITLE@@','The look')+root(SW,SH,sheet)+tail(SW,SH),SW,SH)

# fix accidental 3-decimal numbers (kept simple: write them plainly)
for k,(src,w,h) in list(files.items()):
    src=re.sub(r'(\d+\.\d)00\b',r'\1',src); files[k]=(src,w,h)
    open('project/'+k,'w').write(src)

# ---------- canvas ----------
boards={}; order=[]; x=0
for f,t,inter in [('Main.dc.html','1. Today',True),('Look.dc.html','The look on one sheet',False),('Meal.dc.html','2. Log a meal',False),('Workout.dc.html','3. Do a workout',False),('Progress.dc.html','4. Progress',False),('Watch.dc.html','5. Watch, Today',False)]:
    pass
lay=[('Look.dc.html','The look on one sheet',False,24),('Main.dc.html','1. Today',True,28),('Meal.dc.html','2. Log a meal',False,28),('Workout.dc.html','3. Do a workout',False,28),('Progress.dc.html','4. Progress',False,28),('Watch.dc.html','5. Watch, Today',False,44)]
for f,t,inter,rad in lay:
    _,w,h=files[f]; b={'x':x,'y':0,'w':w,'h':h,'title':t,'radius':rad}
    if inter: b['is_interactive']=True
    boards[f]=b; x+=w+80
order=['Main.dc.html']+[f for f,_,_,_ in lay if f!='Main.dc.html']
canvas={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-23T13:50:00Z"},"title":"mTOR biology look","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,
 "notes":{"t1":{"x":0,"y":-300,"text":"mTOR: Riptide, grown in a dish","kind":"title1","maxW":x-80},
          "how":{"x":-600,"y":0,"w":520,"text":"Press Play on phone 1 and tap Add on the chicken rice bowl. The protein chain fills, the last two signals come in, the mTOR switch turns on and Tor wakes up. Undo puts it back.","size":"m","fill":"green"}},
 "designSystems":[]}
json.dump(canvas,open('project/canvas.json','w'),indent=1)

# ---------- plain previews for local pictures ----------
def plain(src,vals):
    def iff(m): return m.group(2) if vals.get(m.group(1)) else ''
    src=re.sub(r'<sc-if value="\{\{ (\w+) \}\}"[^>]*>(.*?)</sc-if>',iff,src,flags=re.S)
    def forr(m):
        out=''
        for it in vals[m.group(1)]: out+=re.sub(r'\{\{ %s\.(\w+) \}\}'%m.group(2),lambda k: str(it[k.group(1)]),m.group(3))
        return out
    src=re.sub(r'<sc-for list="\{\{ (\w+) \}\}" as="(\w+)"[^>]*>(.*?)</sc-for>',forr,src,flags=re.S)
    src=re.sub(r'\{\{ (\w+) \}\}',lambda m: str(vals.get(m.group(1),'')),src)
    return src.replace('<script src="./support.js"></script>','').replace('<helmet>','').replace('</helmet>','')
def state(added):
    eaten=1940+(640 if added else 0); prot=150+(48 if added else 0); on=added
    lo=dict(bg='#C6F432',b='2px solid #14102B',g='0 0 0 3px #E9FBA6'); lf=dict(bg='#FFFFFF',b='2px dashed #14102B',g='none')
    v=dict(added=added,offer=not added,dayWord='TRAINING DAY',kcalLeft=format(2900-eaten,','),protLeft=max(0,190-prot),kcalPct='%d%%'%round(eaten/29),eatenLine='%s of 2,900 kcal'%format(eaten,','),carbsLeft=142-(70 if added else 0),fatLeft=31-(14 if added else 0),
      beads=[dict(bg='#C6F432' if i<min(19,prot//10) else '#5B2EFF',top='%dpx'%(3 if i%2 else -3)) for i in range(19)],liftNote='is in',proteinNote='is in' if on else '40 g to go',energyNote='is in' if on else '525 kcal to go',on=on,off=not on,swBg='#C6F432' if on else '#E4DAFF',swJustify='space-between' if on else 'flex-start',switchLabel='',
      signalHead='%d of 3 signals in.'%(3 if on else 1),signalNext='The switch is on. Tor is building.' if on else 'Add the chicken rice bowl to send the other two.',segTrainBg=INK,segTrainFg='#FFFFFF',segRestBg='#FFFFFF',segRestFg=INK,train='true',restDay='false')
    for k,l in [('lift',lo),('protein',lo if on else lf),('energy',lo if on else lf)]: v[k+'Bg']=l['bg']; v[k+'Border']=l['b']; v[k+'Glow']=l['g']
    return v
for k,(src,w,h) in files.items():
    open('preview/'+k.replace('.dc.html','.html'),'w').write(plain(src,state(False)))
open('preview/Main-on.html','w').write(plain(files['Main.dc.html'][0],state(True)))
print({k:(w,h) for k,(s,w,h) in files.items()})
# The logo sheet is made by logo.py (run it after this script); it adds board Logo.dc.html at x 0, y 1170 to canvas.json by hand.
