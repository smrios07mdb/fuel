# Shared pieces for gen.py: colours, the 16 Body icons and their frame. Copied from the head of docs/body/source/gen.py.
# Only the names gen.py imports are used; the rest is kept so the two files stay easy to compare.
import json, math, os, re

INK='#14102B'; MUTED='#4A4563'; VIOLET='#5B2EFF'; LIME='#C6F432'; AQUA='#3DDBCB'; PINK='#FF9BDD'; CORAL='#FF6B5E'; SUN='#FFC736'
VT='#E4DAFF'; PT='#FFE4F5'; ST='#FFF3CF'; AT='#D8F8F4'; PAGE='#FBF7FF'
STYLE='''
*{box-sizing:border-box}
body{margin:0}
.scr{position:relative;overflow:hidden;font-family:'DM Sans',system-ui,sans-serif;font-size:16px;line-height:1.35;color:#14102B;background:#FBF7FF;display:flex;flex-direction:column}
.scr.dk{background:#14102B;color:#fff}
.pad{padding:16px;display:flex;flex-direction:column;gap:16px;flex:1}
.d{font-family:'Bricolage Grotesque',system-ui,sans-serif;font-weight:800;letter-spacing:-.02em;line-height:1}
.m{font-family:'DM Mono',ui-monospace,monospace;font-size:12px;font-weight:500;letter-spacing:.04em}
.mu{color:#4A4563}.dk .mu{color:#C3BCE0}
.card{position:relative;background:#fff;border:2px solid #14102B;border-radius:20px;box-shadow:5px 5px 0 #14102B;padding:16px}
.dk .card{background:#221A47;border-color:#4B4180;box-shadow:none}
.hero{position:relative;background:#5B2EFF;color:#fff;border:2px solid #14102B;border-radius:20px;box-shadow:5px 5px 0 #14102B;padding:16px}
.dk .hero{box-shadow:none}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 0;border-top:2px dashed #14102B}
.dk .row{border-top-color:#4B4180}
.row.first{border-top:0}
.chip{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;border:2px solid #14102B;font-family:'DM Mono',ui-monospace,monospace;font-size:12px;font-weight:500;letter-spacing:.02em;color:#14102B;background:#fff;white-space:nowrap}
.rb{width:44px;height:44px;border-radius:999px;border:2px solid #14102B;box-shadow:3px 3px 0 #14102B;background:#fff;display:flex;align-items:center;justify-content:center;flex:none}
.pill{height:44px;padding:0 16px;border-radius:999px;border:2px solid #14102B;box-shadow:3px 3px 0 #14102B;background:#fff;font-weight:700;font-size:14px;display:inline-flex;align-items:center;color:#14102B}
.n20{font-size:20px}.s14{font-size:14px}
.tabs{display:flex;align-items:flex-start;justify-content:space-around;background:#fff;border-top:2px solid #14102B;padding:8px 4px 10px;flex:none}
.dk .tabs{background:#221A47;border-top-color:#4B4180}
.tab{display:flex;flex-direction:column;align-items:center;gap:3px;width:56px}
.tab .ic{width:44px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center}
.tab.on .ic{background:#14102B}
.dk .tab.on .ic{background:#fff}
.seg{display:inline-flex;border:2px solid #14102B;border-radius:999px;overflow:hidden;background:#fff}
.seg span{height:40px;padding:0 16px;display:flex;align-items:center;font-size:14px;font-weight:700}
.seg .on{background:#14102B;color:#fff}
.wt{position:relative;overflow:hidden;width:211px;height:257px;padding:13px 13px 10px;display:flex;flex-direction:column;font-family:'DM Sans',system-ui,sans-serif;font-size:12px;line-height:1.25}
.wt.black{background:#000;color:#fff;--mu:#C3BCE0;--card:#221A47;--cb:1px solid #4B4180}
.wt.light{background:#FBF7FF;color:#14102B;--mu:#4A4563;--card:#fff;--cb:2px solid #14102B}
.wm{font-family:'DM Mono',ui-monospace,monospace;font-size:10px;letter-spacing:.04em;white-space:nowrap}
'''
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
<style>'''+STYLE+'''</style>
</helmet>
'''
def tail(w,h):
    return '</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{"$preview":{"width":%d,"height":%d}}\'>\nclass Component extends DCLogic {\nrenderVals() { return {}; }\n}\n</script>\n</body>\n</html>\n'%(w,h)

# ---------- pieces ----------
def dial(size,frac,fill,num,numsize,track=VT,edge=INK,numcol=None,sw=10,unit=''):
    r=size/2-sw/2-3; c=2*math.pi*r; cx=size/2
    nc='color:%s;'%numcol if numcol else ''
    u='<span style="font-size:%dpx">%s</span>'%(round(numsize*.5),unit) if unit else ''
    return ('<div style="position:relative;width:%dpx;height:%dpx;flex:none"><svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 %s %s" style="display:block;transform:rotate(-90deg)">'
      '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d"></circle>'
      '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d"></circle>'
      '<circle cx="%s" cy="%s" r="%.1f" fill="none" stroke="%s" stroke-width="%d" stroke-dasharray="%.1f %.1f"></circle></svg>'
      '<div class="d" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:%dpx;%s">%s%s</div></div>')%(
      size,size,size,size,size,size, cx,cx,r,edge,sw+4, cx,cx,r,track,sw, cx,cx,r,fill,sw,c*frac,c, numsize,nc,num,u)
def chip(t,bg='#fff'): return '<span class="chip" style="background:%s">%s</span>'%(bg,t)
def tri(up,col):
    p='M1 7L6 1L11 7Z' if up else 'M1 1L6 7L11 1Z'
    return '<svg aria-hidden="true" width="12" height="8" viewBox="0 0 12 8"><path d="%s" fill="%s" stroke="#14102B" stroke-width="1.5" stroke-linejoin="round"></path></svg>'%(p,col)
def rbar(lo,hi,band,a,b):
    """Range bar: pink tint band = your usual range; marker a sits above, marker b below (fractions 0..1)."""
    return ('<div style="position:relative;height:38px;margin-top:4px"><div style="position:absolute;left:0;right:0;top:11px;height:14px;border:2px solid #14102B;border-radius:999px;background:#fff;overflow:hidden"><div style="position:absolute;top:0;bottom:0;left:%d%%;width:%d%%;background:#FF9BDD"></div></div>'
      '<div style="position:absolute;top:0;left:calc(%d%% - 6px);line-height:0">%s</div><div style="position:absolute;top:28px;left:calc(%d%% - 6px);line-height:0">%s</div>'
      '</div><div class="m mu" style="display:flex;justify-content:space-between"><span>%s</span><span>%s</span></div>')%(band[0]*100,(band[1]-band[0])*100,a*100,tri(False,INK),b*100,tri(True,'#fff'),lo,hi)

# ---------- icons: small cell-biology drawings, 32 box, 2px ink line ----------
S='stroke="#14102B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
HEART='M16 27C6 20 4 14.500 4 11.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3-2 8.500-12 15.500z'
ICONS={
 'sleep':('Sleep','Tor, the cell, dozing',PT,'<path d="M16 7c5 0 9 3.500 9.500 8.500S23 26 16.500 26 6.500 22.500 6.500 16 11 7 16 7z" fill="#E4DAFF" %s></path><path d="M11.500 16.500q1.500 1.500 3 0M17.500 16.500q1.500 1.500 3 0M15 20.500q1 .800 2 0" fill="none" %s></path><path d="M23 3h4l-4 4h4" fill="none" stroke="#14102B" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"></path>'%(S,S)),
 'walk':('Walk','Kinesin, the protein that walks cargo along a track',PT,'<path d="M16 12v4M16 16l-5 8M16 16l5 8" fill="none" %s></path><circle cx="16" cy="7.500" r="5" fill="#FF9BDD" %s></circle><ellipse cx="10" cy="25" rx="3.500" ry="2" fill="#C6F432" %s></ellipse><ellipse cx="22" cy="25" rx="3.500" ry="2" fill="#C6F432" %s></ellipse><path d="M3 29.500h26" fill="none" stroke="#14102B" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.100 4.300"></path>'%(S,S,S,S)),
 'lift':('Lifting','Two atoms on a bond, as a dumbbell',LIME,'<path d="M11 17h10" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round"></path><circle cx="7.500" cy="17" r="5" fill="#fff" %s></circle><circle cx="24.500" cy="17" r="5" fill="#fff" %s></circle><path d="M12.500 8.500l-1.500-3M16 7.500V4M19.500 8.500l1.500-3" fill="none" %s></path>'%(S,S,S)),
 'eat':('Eaten','A meal as a molecule: protein, carbs, fat',AT,'<path d="M11 11l11 4.500M11 11l2.500 12" fill="none" %s></path><circle cx="11" cy="11" r="6" fill="#C6F432" %s></circle><circle cx="22.500" cy="15.500" r="5" fill="#3DDBCB" %s></circle><circle cx="13.500" cy="24" r="4" fill="#FFC736" %s></circle>'%(S,S,S,S)),
 'cardio':('Cardio','A mitochondrion, where the energy is made',PT,'<rect x="3" y="9" width="26" height="14" rx="7" fill="#FF9BDD" %s></rect><path d="M8 16c1.500-4 2.500 4 4 0s2.500 4 4 0 2.500 4 4 0 2.500 4 4 0" fill="none" %s></path>'%(S,S)),
 'hrv':('Heart rate variability','A heart with its beat running through',PT,'<path d="%s" fill="#FF9BDD" %s></path><path d="M7.500 15h4l2-4 3 8 2-4h6" fill="none" %s></path>'%(HEART,S,S)),
 'rhr':('Resting heart rate','The same heart, asleep',PT,'<path d="%s" fill="#FF9BDD" %s></path><path d="M9.500 13.500q1.500 1.500 3 0M19.500 13.500q1.500 1.500 3 0M15 18q1 .800 2 0" fill="none" %s></path>'%(HEART,S,S)),
 'breath':('Breathing rate','O2: two oxygen atoms on a double bond',PT,'<path d="M13 13.500h6M13 18.500h6" fill="none" %s></path><circle cx="9" cy="16" r="6" fill="#E4DAFF" %s></circle><circle cx="23" cy="16" r="6" fill="#E4DAFF" %s></circle>'%(S,S,S)),
 'steps':('Steps','Kinesin footprints',PT,'<ellipse cx="11" cy="21" rx="3.500" ry="6" transform="rotate(-14 11 21)" fill="#C6F432" %s></ellipse><ellipse cx="21" cy="11" rx="3.500" ry="6" transform="rotate(14 21 11)" fill="#C6F432" %s></ellipse>'%(S,S)),
 'ontime':('Sleep on time','A petri dish with clock hands',PT,'<circle cx="16" cy="16" r="12" fill="#fff" %s></circle><circle cx="16" cy="16" r="8.500" fill="#E4DAFF" %s></circle><path d="M16 16v-5M16 16l3.500 2.500" fill="none" %s></path>'%(S,S,S)),
 'burn':('Burn','An ATP spark, the cell&#39;s unit of energy',PT,'<path d="M18.500 3L8 18h6.500L12 29l12-16h-7z" fill="#FFC736" %s></path>'%S),
 'ready':('Ready','The mTOR switch, on',LIME,'<rect x="3" y="9" width="26" height="14" rx="7" fill="#fff" %s></rect><circle cx="22" cy="16" r="4.500" fill="#14102B"></circle>'%S),
 'load':('Load','A muscle fibre, striped',PT,'<rect x="4" y="8" width="24" height="16" rx="5" fill="#FF9BDD" %s></rect><path d="M11.500 8.500l-2.500 15M17.500 8.500l-2.500 15M23.500 8.500l-2.500 15" fill="none" %s></path>'%(S,S)),
 'age':('Body age','DNA with bright end caps, the telomeres',PT,'<path d="M12.500 5C12.500 8.500 19.500 8.500 19.500 12S12.500 16.500 12.500 20S19.500 23.500 19.500 27M19.500 5C19.500 8.500 12.500 8.500 12.500 12S19.500 16.500 19.500 20S12.500 23.500 12.500 27M14.500 12h3M14.500 20h3" fill="none" %s></path><circle cx="12.500" cy="4.500" r="1.900" fill="#C6F432" %s></circle><circle cx="19.500" cy="4.500" r="1.900" fill="#C6F432" %s></circle><circle cx="12.500" cy="27.500" r="1.900" fill="#C6F432" %s></circle><circle cx="19.500" cy="27.500" r="1.900" fill="#C6F432" %s></circle>'%(S,S,S,S,S)),
 'temp':('Wrist temperature','A test tube as a thermometer',PT,'<path d="M13 4h6v14.500a5.500 5.500 0 1 1-6 0z" fill="#fff" %s></path><path d="M16 12v9" fill="none" %s></path><circle cx="16" cy="23" r="2.500" fill="#FF9BDD" %s></circle><path d="M11.500 4h9" fill="none" %s></path>'%(S,S,S,S)),
 'vo2':('VO2 max','Air sacs in the lung, as bubbles on a branch',PT,'<path d="M16 3v8M16 11l-6 6M16 11l6 6M12 15l1.500 7M20 15l-1.500 7" fill="none" %s></path><circle cx="8" cy="19.500" r="4" fill="#E4DAFF" %s></circle><circle cx="24" cy="19.500" r="4" fill="#E4DAFF" %s></circle><circle cx="13.500" cy="25" r="3.200" fill="#E4DAFF" %s></circle><circle cx="18.500" cy="25" r="3.200" fill="#E4DAFF" %s></circle>'%(S,S,S,S,S)),
}
def icon(k,sz=44,bg=None):
    n,_,b,svg=ICONS[k]
    return '<span style="flex:none;width:%dpx;height:%dpx;border-radius:%dpx;border:2px solid #14102B;background:%s;display:inline-flex;align-items:center;justify-content:center"><svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 32 32">%s</svg></span>'%(sz,sz,round(sz*.32),bg or b,round(sz*.72),round(sz*.72),svg)
IC={'Today':'<circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2"></circle>','Foods':'<path d="M4 11h16a8 8 0 0 1-16 0zM9 4v3M13 3v4"></path>','Train':'<path d="M7 7v10M17 7v10M3 10v4M21 10v4M7 12h10"></path>','Body':'<path d="M2 12h5l2-6 4 12 2-6h7"></path>','Progress':'<path d="M5 19V11M12 19V5M19 19v-6"></path>'}
def tabs(cur,dk=False):
    out='<div class="tabs">'
    for n in ['Today','Foods','+','Train','Body','Progress']:
        if n=='+':
            out+='<div class="rb" style="width:56px;height:56px;margin-top:-22px;background:#C6F432" aria-label="Add"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg></div>'; continue
        on=n==cur; st=('#14102B' if dk else '#fff') if on else ('#fff' if dk else '#14102B')
        out+='<div class="tab%s"><div class="ic"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">%s</svg></div><span class="m" style="font-weight:%d">%s</span></div>'%(' on' if on else '',st,IC[n],500 if on else 400,n)
    return out+'</div>'
ARROW=lambda d:'<div class="rb"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="%s"></path></svg></div>'%('M15 5l-7 7 7 7' if d<0 else 'M9 5l7 7-7 7')
def scr(w,h,inner,cls=''): return '<div class="scr %s" style="width:%dpx;height:%dpx">%s</div>\n'%(cls,w,h,inner)
def dials3(sz=96,ns=28,lab='#fff'):
    def one(d,name,extra=''): return '<div style="display:flex;flex-direction:column;align-items:center;gap:6px">%s<span class="m" style="color:%s">%s</span>%s</div>'%(d,lab,name,extra)
    return ('<div style="display:flex;justify-content:space-between">'+one(dial(sz,.84,PINK,'84',ns,numcol='#fff',unit='%'),'SLEEP',chip('7:42 h'))
      +one(dial(sz,.72,LIME,'72',ns,numcol='#fff',unit='%'),'READY',chip('GO',LIME))+one(dial(sz,.63,PINK,'6.3',ns,numcol='#fff'),'LOAD',chip('of 10'))+'</div>')
def numrow(ik,name,usual,val,unit,ch,bg='#fff',first=False):
    return ('<div class="row%s"><div style="display:flex;align-items:center;gap:10px;min-width:0">@@IC@@<div><div style="font-weight:500;line-height:1.2">%s</div><div class="s14 mu">usual %s</div></div></div><div style="display:flex;align-items:center;gap:10px">%s<div style="text-align:right;min-width:64px"><div class="d n20">%s</div><div class="m mu">%s</div></div></div></div>'%(' first' if first else '',name,usual,chip(ch,bg),val,unit)).replace('@@IC@@',icon(ik,40))
def dayrow(ik,name,sub,val,unit,bg,first=False):
    return ('<div class="row%s"><div style="display:flex;align-items:center;gap:12px">@@IC@@<div><div style="font-weight:500">%s</div><div class="s14 mu">%s</div></div></div><div style="display:flex;align-items:center;gap:8px"><div style="text-align:right;background:%s;border:2px solid #14102B;border-radius:14px;padding:4px 10px;min-width:76px"><div class="d n20" style="color:#14102B">%s</div><div class="m" style="color:#2B2547">%s</div></div></div></div>'%(' first' if first else '',name,sub,bg,val,unit)).replace('@@IC@@',icon(ik))

