# mTOR Body: phone screens, watch screen, watch face parts, iPhone widgets and icons, in Riptide (docs/look.md).
# Writes project/*.dc.html + canvas.json (Design canvas) and preview/*.html (plain, for pictures). All numbers are made up.
import json, math, os, re
os.makedirs('project',exist_ok=True); os.makedirs('preview',exist_ok=True)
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
def inked(svg): # {k} is the ink line, {k:3} the same line at another width
    return re.sub(r'\{k(?::([\d.]+))?\}',lambda m:S.replace('stroke-width="2"','stroke-width="%s"'%(m[1] or 2)),svg)
TOR_BODY='M'+'L'.join('%.2f %.2f'%(28+r*math.cos(t),28+r*math.sin(t)) for t,r in ((2*math.pi*i/72,26.2+1.1*math.sin(3*2*math.pi*i/72+.6)+.6*math.sin(5*2*math.pi*i/72+1.2)) for i in range(72)))+'Z'
def torin(x,y,r): # Tor's outline in a health drawing, as torIn in page/today.js: r is half his width
    return '<path d="%s" transform="translate(%s %s) scale(%.4f) translate(-28 -28)" fill="#C6F432" %s></path>'%(TOR_BODY,x,y,r/26.2,S.replace('stroke-width="2"','stroke-width="%.4f"'%(2*26.2/r)))
ICONS={
 'sleep':('Sleep','Tor, the cell, dozing',PT,'<path d="M16 7c5 0 9 3.500 9.500 8.500S23 26 16.500 26 6.500 22.500 6.500 16 11 7 16 7z" fill="#E4DAFF" %s></path><path d="M11.500 16.500q1.500 1.500 3 0M17.500 16.500q1.500 1.500 3 0M15 20.500q1 .800 2 0" fill="none" %s></path><path d="M23 3h4l-4 4h4" fill="none" stroke="#14102B" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"></path>'%(S,S)),
 'walk':('Walk','Kinesin, the protein that walks cargo along a track',PT,'<path d="M16 12v4M16 16l-5 8M16 16l5 8" fill="none" %s></path><circle cx="16" cy="7.500" r="5" fill="#FF9BDD" %s></circle><ellipse cx="10" cy="25" rx="3.500" ry="2" fill="#C6F432" %s></ellipse><ellipse cx="22" cy="25" rx="3.500" ry="2" fill="#C6F432" %s></ellipse><path d="M3 29.500h26" fill="none" stroke="#14102B" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.100 4.300"></path>'%(S,S,S,S)),
 'lift':('Lifting','Two atoms on a bond, as a dumbbell',LIME,'<path d="M11 17h10" fill="none" stroke="#14102B" stroke-width="3" stroke-linecap="round"></path><circle cx="7.500" cy="17" r="5" fill="#fff" %s></circle><circle cx="24.500" cy="17" r="5" fill="#fff" %s></circle><path d="M12.500 8.500l-1.500-3M16 7.500V4M19.500 8.500l1.500-3" fill="none" %s></path>'%(S,S,S)),
 'eat':('Eaten','A meal as a molecule: protein, carbs, fat',AT,'<path d="M11 11l11 4.500M11 11l2.500 12" fill="none" %s></path><circle cx="11" cy="11" r="6" fill="#C6F432" %s></circle><circle cx="22.500" cy="15.500" r="5" fill="#3DDBCB" %s></circle><circle cx="13.500" cy="24" r="4" fill="#FFC736" %s></circle>'%(S,S,S,S)),
 'cardio':('Cardio','A mitochondrion, where the energy is made',PT,'<rect x="3" y="9" width="26" height="14" rx="7" fill="#FF9BDD" %s></rect><path d="M8 16c1.500-4 2.500 4 4 0s2.500 4 4 0 2.500 4 4 0 2.500 4 4 0" fill="none" %s></path>'%(S,S)),
 'hrv':('Heart rate variability','A nerve cell, as a star',PT,inked('<path d="M16.500 16.500q7 2.500 8 8" fill="none" {k}/><circle cx="25" cy="26" r="3.300" fill="#B5A1FF" {k}/><path d="M12.500 2l2.700 5.400 5.800-2.200-2.200 5.800 5.200 3.200-5.800 2 .800 6.300-5.500-3.500-5 4.500.500-6.700-6-1.300 4.800-3.800-2.800-5.900 6 2.200z" fill="#B5A1FF" {k}/><circle cx="12.800" cy="12.800" r="2.300" fill="#14102B"/>')),
 'rhr':('Resting heart rate','The heart, with its two great vessels',PT,inked('<rect x="9" y="1.800" width="5.600" height="10" rx="1.800" transform="rotate(-8 12 7)" fill="#fff" {k}/><path d="M18 11.500V7.500a3.600 3.600 0 0 1 7.200 0V9.500" fill="none" {k:6.6}/><path d="M18 11.500V7.500a3.600 3.600 0 0 1 7.200 0V9.500" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 30C8 25.500 4.500 20.500 4.500 15.500c0-4 3-7 6.300-7 2 0 4 1 5.200 2.700 1.200-1.700 3.200-2.700 5.200-2.700 3.300 0 6.300 3 6.300 7 0 5-3.500 10-11.500 14.500z" fill="#FF9BDD" {k}/><path d="M12 14.500q5.500 3.500 5 10" fill="none" {k}/>')),
 'breath':('Breathing rate','The lungs',PT,inked('<path d="M13.200 10C8 10.500 3 16 3 23.500c0 3 1.800 5 5 5 3.500 0 5.200-2 5.200-5z" fill="#3DDBCB" {k}/><path d="M18.800 10c5.200.500 10.200 6 10.200 13.500 0 3-1.800 5-5 5-3.500 0-5.200-2-5.200-5z" fill="#3DDBCB" {k}/><path d="M16 2.500v9.500M16 12l-2.800 3.800M16 12l2.800 3.800" fill="none" {k:3}/>')),
 'steps':('Steps','Tor, walking',PT,inked('<path d="M8 12.500L3.800 16.500" fill="none" {k}/><circle cx="3.800" cy="16.500" r="2.200" fill="#C6F432" {k:1.800}/><path d="M13 19.500L8 26.500" fill="none" {k}/><ellipse cx="8" cy="27" rx="2.900" ry="1.900" transform="rotate(-18 8 26.500)" fill="#C6F432" {k:1.800}/><path d="M19 19.500L23.500 26.500" fill="none" {k}/><ellipse cx="23.500" cy="27" rx="2.900" ry="1.900" transform="rotate(14 23.500 26.500)" fill="#C6F432" {k:1.800}/><path d="M24 12.500L28.200 9.500" fill="none" {k}/><circle cx="28.200" cy="9.500" r="2.200" fill="#C6F432" {k:1.800}/>')+torin(16,12,8.6)+inked('<circle cx="13.900" cy="10.300" r="1.460" fill="#14102B"/><circle cx="20.100" cy="10.300" r="1.460" fill="#14102B"/><path d="M14.680 14.060q2.320 2.750 4.640 0" fill="none" {k:1.600}/>')),
 'ontime':('Sleep on time','A petri dish with clock hands',PT,'<circle cx="16" cy="16" r="12" fill="#fff" %s></circle><circle cx="16" cy="16" r="8.500" fill="#E4DAFF" %s></circle><path d="M16 16v-5M16 16l3.500 2.500" fill="none" %s></path>'%(S,S,S)),
 'burn':('Burn','A mitochondrion at work, cut open',PT,inked('<g transform="rotate(-20 16 18)"><rect x="3" y="11.500" width="26" height="14.500" rx="7.250" fill="#FF9BDD" {k}/><path d="M9.500 12.500v6.500M14 25v-6.500M18.500 12.500v6.500M23 25v-6.500" fill="none" {k}/></g><path d="M4.500 4.500l2 2.800M10.500 2v3.300M2 10.200l3.200 1" fill="none" {k}/>')),
 'ready':('Ready','The mTOR switch, on',LIME,'<rect x="3" y="9" width="26" height="14" rx="7" fill="#fff" %s></rect><circle cx="22" cy="16" r="4.500" fill="#14102B"></circle>'%S),
 'load':('Load','A muscle fibre, striped',PT,'<rect x="4" y="8" width="24" height="16" rx="5" fill="#FF9BDD" %s></rect><path d="M11.500 8.500l-2.500 15M17.500 8.500l-2.500 15M23.500 8.500l-2.500 15" fill="none" %s></path>'%(S,S)),
 'age':('Body age','A slim DNA twist',PT,'<path d="M8.800 26.800h14.400M8.900 18.300h14.200M8.900 13.700h14.200M8.800 5.200h14.400" fill="none" %s style="stroke-width:1.800"/><path d="M7.600 3C7.600 7.700 24.400 11.300 24.400 16S7.600 24.300 7.600 29" fill="none" %s style="stroke-width:calc(2.200px + var(--lw,2) * 1.400px)"/><path d="M7.600 3C7.600 7.700 24.400 11.300 24.400 16S7.600 24.300 7.600 29" fill="none" style="stroke:#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M24.400 3C24.400 7.700 7.600 11.300 7.600 16S24.400 24.300 24.400 29" fill="none" %s style="stroke-width:calc(2.200px + var(--lw,2) * 1.400px)"/><path d="M24.400 3C24.400 7.700 7.600 11.300 7.600 16S24.400 24.300 24.400 29" fill="none" style="stroke:#B5A1FF" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M21.800 19.350C18.650 21.500 13.350 23.500 10.200 25.650" fill="none" %s style="stroke-width:calc(2.200px + var(--lw,2) * 1.400px);stroke-linecap:butt"/><path d="M21.800 19.350C18.650 21.500 13.350 23.500 10.200 25.650" fill="none" style="stroke:#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>'%(S,S,S,S,)),
 'sarcomere':('Lifting, on Body age','A sarcomere, the unit that shortens when a muscle pulls',PT,'<path d="M8.500 8.500H4M8.500 16H4M8.500 23.500H4M23.500 8.500H28M23.500 16H28M23.500 23.500H28" fill="none" %s/><rect x="7.500" y="9.800" width="17" height="4.900" rx="2.400" fill="#B5A1FF" %s/><rect x="7.500" y="17.300" width="17" height="4.900" rx="2.400" fill="#B5A1FF" %s/><path d="M4 4.500v23M28 4.500v23" fill="none" %s style="stroke-width:3"/>'%(S,S,S,S,)),
 'vessels':('Easy cardio','Small blood vessels, which easy cardio grows',PT,'<path d="M16 29.500V20M16 20L8.500 13.500M16 20l7.500-6.500M8.500 13.500L4 6.500M8.500 13.500L12 4.500M23.500 13.500L20 4.500M23.500 13.500L28 6.500" fill="none" %s style="stroke-width:calc(2.800px + var(--lw,2) * 1.800px)"/><path d="M16 29.500V20M16 20L8.500 13.500M16 20l7.500-6.500M8.500 13.500L4 6.500M8.500 13.500L12 4.500M23.500 13.500L20 4.500M23.500 13.500L28 6.500" fill="none" style="stroke:#FF9BDD" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>'%(S,)),
 'lactate':('Hard cardio','Lactate, which hard efforts make',PT,'<path d="M6 20.500l8-7 8 7M14 13.500V5M22 20.500l6.500-5" fill="none" %s/><path d="M20.600 21.700l2.600 6.300M23.400 20.500l2.600 6.300" fill="none" %s style="stroke-width:1.600"/><circle cx="6" cy="20.500" r="3.800" fill="#3DDBCB" %s/><circle cx="14" cy="13.500" r="3.800" fill="#3DDBCB" %s/><circle cx="22" cy="20.500" r="3.800" fill="#3DDBCB" %s/><circle cx="14" cy="5" r="3" fill="#fff" %s/><circle cx="28" cy="15.500" r="3" fill="#fff" %s/><circle cx="24.700" cy="27.800" r="3" fill="#fff" %s/>'%(S,S,S,S,S,S,S,S,)),
 'lean':('Lean mass','A muscle cut across, bundles of fibres in one sheath',PT,'<circle cx="16" cy="16" r="13" fill="#fff" %s/><circle cx="22.670" cy="19.850" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="16" cy="23.700" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="9.330" cy="19.850" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="9.330" cy="12.150" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="16" cy="8.300" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="22.670" cy="12.150" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/><circle cx="16" cy="16" r="3.350" fill="#FF9BDD" %s stroke-width="1.6"/>'%(S,S,S,S,S,S,S,S,)),
 'temp':('Wrist temperature','Tor, warm',PT,inked('<path d="M11.500 1.800q-3.200 2.300 0 4.600t0 4.600M20.500 1.800q-3.200 2.300 0 4.600t0 4.600" fill="none" {k:2.6}/><path d="M7.700 22.800L3.800 26.200" fill="none" {k}/><circle cx="3.800" cy="26.200" r="2.200" fill="#C6F432" {k:1.800}/><path d="M24.300 22.800L28.200 26.200" fill="none" {k}/><circle cx="28.200" cy="26.200" r="2.200" fill="#C6F432" {k:1.800}/>')+torin(16,21.8,9)+inked('<circle cx="12.760" cy="20" r="1.530" fill="#14102B"/><circle cx="19.240" cy="20" r="1.530" fill="#14102B"/><path d="M13.570 23.960q2.430 2.880 4.860 0" fill="none" {k:1.600}/>')),
 'vo2':('VO2 max','A red blood cell with oxygen',PT,inked('<g transform="rotate(-18 14.500 18.500)"><ellipse cx="14.500" cy="18.500" rx="11.800" ry="9.200" fill="#FF9BDD" {k}/><ellipse cx="14.500" cy="18.500" rx="5.800" ry="3.700" fill="#FFE4F5" {k}/></g><circle cx="26" cy="4.800" r="3" fill="#3DDBCB" {k:2}/><circle cx="28.800" cy="11.500" r="1.600" fill="#3DDBCB" {k:2}/>')),
 'torclock':('Sleep on time','Tor asleep by a clock',PT,inked('<circle cx="22.500" cy="9.500" r="8" fill="#fff" {k}/><path d="M22.500 9.500V4.800M22.500 9.500h4.200" fill="none" {k:2.3}/>')+torin(12,20,10)+inked('<g transform="translate(12 20) rotate(-6)"><path d="M-5.800-2q2.200 3 4.400 0M1.400-2q2.200 3 4.400 0" fill="none" {k:1.600}/><path d="M-2.700 2.400q2.700 3.200 5.400 0" fill="none" {k:1.600}/></g>')),
 'torsleep':('Hours of sleep','Tor asleep on a pillow',PT,inked('<rect x="1.800" y="19" width="28.400" height="10.500" rx="5" fill="#fff" {k}/>')+torin(14.5,15,9.4)+inked('<g transform="translate(14.500 15) rotate(-6)"><path d="M-5.460-1.880q2.080 2.880 4.150 0M1.310-1.880q2.080 2.880 4.150 0" fill="none" {k:1.600}/><path d="M-2.540 2.260q2.540 3.010 5.080 0" fill="none" {k:1.600}/></g><path d="M24.500 2.500h4.500l-4.500 5h4.500" fill="none" {k:2}/>')),
 'torscale':('Weight','Tor on the scale',PT,inked('<rect x="4.500" y="24.200" width="23" height="6" rx="2.600" fill="#fff" {k}/><circle cx="16" cy="27.200" r="1.300" fill="#14102B"/><path d="M8 13.500L5.200 17.800" fill="none" {k}/><circle cx="5.200" cy="17.800" r="2.200" fill="#C6F432" {k:1.800}/><path d="M24 13.500L26.800 17.800" fill="none" {k}/><circle cx="26.800" cy="17.800" r="2.200" fill="#C6F432" {k:1.800}/><ellipse cx="12.600" cy="22.200" rx="3" ry="1.900" fill="#C6F432" {k:1.800}/><ellipse cx="19.400" cy="22.200" rx="3" ry="1.900" fill="#C6F432" {k:1.800}/>')+torin(16,12,8.8)+inked('<circle cx="12.830" cy="10.240" r="1.500" fill="#14102B"/><circle cx="19.170" cy="10.240" r="1.500" fill="#14102B"/><path d="M13.620 14.110q2.380 2.820 4.750 0" fill="none" {k:1.600}/>')),
 'run':('Run','Kinesin in a hurry',PT,'<path d="M18.500 11.500L14 19l6 3.500-2 6.500M14 19l-3.500 5.500H5" fill="none" %s></path><path d="M17.500 13l-6-1-2 4M17.500 13l3.500 4 5-1" fill="none" %s></path><path d="M3.500 6.500h6M5 10.500h3" fill="none" %s></path><circle cx="21" cy="7" r="4" fill="#FF9BDD" %s></circle>'%(S,S,S,S)),
 'bike':('Bike','Two rotors, as on ATP synthase',PT,'<circle cx="7.500" cy="21.500" r="5.500" fill="#fff" %s></circle><circle cx="24.500" cy="21.500" r="5.500" fill="#fff" %s></circle><path d="M7.500 21.500l5-8h8.500l-5 8h-8.500M12.500 13.500l3.500 8M24.500 21.500L19.500 9h3.500M10 10.500h5" fill="none" %s></path><circle cx="16" cy="21.500" r="2.200" fill="#C6F432" %s></circle>'%(S,S,S,S)),
 'swim':('Swim','A cell with a flagellum, swimming',PT,'<path d="M5 16.500l8-7 5 7.500" fill="none" %s></path><circle cx="23" cy="12.500" r="4" fill="#FF9BDD" %s></circle><path d="M3 21.500q3.200-3 6.500 0t6.500 0t6.500 0t6.500 0M3 27q3.200-3 6.500 0t6.500 0t6.500 0t6.500 0" fill="none" %s></path>'%(S,S,S)),
 'rope':('Jump rope','Kinesin, skipping',PT,'<path d="M5.500 14.500C3 34 29 34 26.500 14.500" fill="none" %s></path><path d="M16 12v8M16 20l-4 4.500M16 20l4 4.500M16 14.500H6M16 14.500h10" fill="none" %s></path><circle cx="16" cy="7" r="4.500" fill="#FF9BDD" %s></circle><circle cx="5.500" cy="14.500" r="2.300" fill="#C6F432" %s></circle><circle cx="26.500" cy="14.500" r="2.300" fill="#C6F432" %s></circle>'%(S,S,S,S,S)),
 'yoga':('Yoga','Kinesin at rest',PT,'<ellipse cx="16" cy="27" rx="12.500" ry="2.800" fill="#C6F432" %s></ellipse><path d="M16 11.500v9M16 13.500L10.500 17.500 6 21M16 13.500l5.500 4 4.500 3.500M16 20.500L5.500 24.500l15.500.500M16 20.500l10.500 4-15.500.500" fill="none" %s></path><circle cx="16" cy="7" r="4.500" fill="#FF9BDD" %s></circle>'%(S,S,S)),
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

files={}
HT=json.load(open('heights.json')) if os.path.exists('heights.json') else {}
# ---------- 1. Body ----------
def body_top(dk=False):
    s='<div style="display:flex;align-items:flex-end;justify-content:space-between"><div><div class="m mu">WED, DEC 23</div><div class="d" style="font-size:40px;margin-top:2px">Body</div></div><div style="display:flex;gap:10px">%s%s</div></div>'%(ARROW(-1),ARROW(1))
    s+='<div class="hero">'+dials3()+'<div style="margin-top:14px;font-weight:500">Ready is 9 above your usual. A hard session fits today: aim for Load 6 to 8.</div></div>'
    s+='<div class="card"><div class="m mu">MY DAY</div>'
    s+=dayrow('sleep','Sleep','11:05 PM to 6:47 AM','7:42','HOURS',PT,True)+dayrow('walk','Walk','7:30 to 8:05 AM','1.2','LOAD',PT)+dayrow('lift','Push day','18 sets, 5:10 to 6:20 PM','5.4','LOAD',LIME)+dayrow('eat','Eaten','3 meals, 150 g protein','1,940','KCAL',AT)+'</div>'
    return s
b=body_top()
b+='<div class="card"><div style="display:flex;align-items:center;justify-content:space-between"><div class="m mu">NUMBERS</div><span class="pill">Edit</span></div>'
b+=numrow('hrv','Heart rate<br>variability','58','62','MS','4 above',LIME,True)+numrow('rhr','Resting heart rate','52','51','BPM','1 below',LIME)+numrow('breath','Breathing rate','14.0','14.1','A MINUTE','same')
b+=numrow('steps','Steps','9,100','8,420','SO FAR','680 below',SUN)+numrow('ontime','Sleep on time','81%','78%','7 NIGHTS','3 below',SUN)+numrow('burn','Burn','2,640','2,710','KCAL','70 above')+'</div>'
BH=HT.get('Main',1392)
files['Main.dc.html']=('1. Body',scr(390,BH,'<div class="pad">'+b+'</div>'+tabs('Body')),390,BH)

# ---------- 2. Ready ----------
def why(name,val,lo,hi,band,a,bb,eff,bg,first=False):
    return '<div style="padding:12px 0;%s"><div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:500">%s</div><div style="display:flex;align-items:center;gap:8px"><span class="d n20">%s</span>%s</div></div>%s</div>'%('' if first else 'border-top:2px dashed #14102B',name,val,chip(eff,bg),rbar(lo,hi,band,a,bb))
r='<div style="display:flex;align-items:center;gap:12px">%s<div><div class="m mu">WED, DEC 23</div><div class="d" style="font-size:40px;margin-top:2px">Ready</div></div></div>'%ARROW(-1)
r+='<div class="hero" style="display:flex;align-items:center;gap:16px">'+dial(120,.72,LIME,'72',40,numcol='#fff',unit='%')+'<div>'+chip('GO',LIME)+'<div style="margin-top:8px;font-weight:500">9 above your usual of 63.</div></div></div>'
r+='<div class="card"><div class="m mu">WHAT MADE IT</div><div class="s14 mu" style="display:flex;gap:14px;margin-top:6px;align-items:center"><span>%s last night</span><span>%s your usual</span><span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:10px;background:#FF9BDD;border:1.5px solid #14102B;display:inline-block"></i>normal range</span></div>'%(tri(False,INK),tri(True,'#fff'))
r+=why('Heart rate variability','62 ms','30','90',(.36,.58),.53,.47,'+3',LIME,True)+why('Resting heart rate','51 bpm','70','40',(.52,.72),.63,.6,'+1',LIME)+why('Sleep','84%','40%','100%',(.55,.8),.73,.68,'0','#fff')+why('Breathing rate','14.1 a minute','11','17',(.45,.55),.52,.5,'0','#fff')+'</div>'
r+='<div class="card"><div class="m mu">TODAY</div><div class="d n20" style="margin-top:6px">Aim for Load 6 to 8</div><div style="position:relative;height:18px;margin-top:10px;border:2px solid #14102B;border-radius:999px;background:#fff;overflow:hidden"><div style="position:absolute;top:0;bottom:0;left:0;width:63%;background:#FF9BDD;border-right:2px solid #14102B"></div><div style="position:absolute;top:0;bottom:0;left:60%;width:20%;border-left:2px dashed #14102B;border-right:2px dashed #14102B"></div></div><div class="m mu" style="display:flex;justify-content:space-between;margin-top:4px"><span>0</span><span>6.3 SO FAR</span><span>10</span></div><div class="s14 mu" style="margin-top:8px">Push day brought 5.4. You are inside the range, so anything more is a choice.</div></div>'
r+='<div class="card"><div class="m mu">TONIGHT</div><div class="d n20" style="margin-top:6px">Asleep by 10:50 PM</div><div class="s14 mu" style="margin-top:4px">For 7:45 of sleep before your usual 6:45 AM. Today&#39;s Load adds 10 minutes.</div></div>'
RH=HT.get('Ready',1218)
files['Ready.dc.html']=('2. Ready, opened',scr(390,RH,'<div class="pad">'+r+'</div>'+tabs('Body')),390,RH)

# ---------- 3. Week ----------
days=[('T','18',4.1,58,0),('F','19',7.8,66,1),('S','20',8.6,44,1),('S','21',2.0,31,0),('M','22',3.2,64,0),('T','23',5.5,77,1),('W','24',6.3,72,1)]
days=[(d,str(17+i),l,rd,lf) for i,(d,_,l,rd,lf) in enumerate(days)]
def band(v): return LIME if v>=70 else (SUN if v>=40 else CORAL)
CW=322; col=CW/7; RT,RHt=18,84; LT,LH=128,96
ch='<svg role="img" aria-label="Ready as dots and Load as bars for seven days" width="%d" height="%d" viewBox="0 0 %d %d" style="display:block;margin-top:12px;overflow:visible">'%(CW,LT+LH+44,CW,LT+LH+44)
ch+='<text x="0" y="8" font-family="DM Mono, monospace" font-size="12" fill="#4A4563">READY</text><text x="0" y="%d" font-family="DM Mono, monospace" font-size="12" fill="#4A4563">LOAD</text>'%(LT-2)
pts=[]
for i,(d,dt,l,rd,lf) in enumerate(days):
    x=i*col+col/2; bh=l/10*LH; y=RT+RHt-(rd/100*RHt)
    ch+='<rect x="%.1f" y="%.1f" width="24" height="%.1f" fill="#FF9BDD" stroke="#14102B" stroke-width="2"></rect>'%(x-12,LT+LH-bh,bh)
    ch+='<text x="%.1f" y="%.1f" text-anchor="middle" font-family="DM Mono, monospace" font-size="12" fill="#14102B">%s</text>'%(x,LT+LH-bh-5,l)
    pts.append((x,y,rd))
    ch+='<text x="%.1f" y="%d" text-anchor="middle" font-family="DM Mono, monospace" font-size="12" font-weight="%d" fill="%s">%s %s</text>'%(x,LT+LH+18,500 if i==6 else 400,INK if i==6 else MUTED,d,dt)
    if lf: ch+='<text x="%.1f" y="%d" text-anchor="middle" font-family="DM Mono, monospace" font-size="12" fill="#4A4563">LIFT</text>'%(x,LT+LH+36)
ch+='<path d="M0 %d H%d" stroke="#14102B" stroke-width="2"></path>'%(LT+LH,CW)
ch+='<polyline points="%s" fill="none" stroke="#14102B" stroke-width="2"></polyline>'%' '.join('%.1f,%.1f'%(x,y) for x,y,_ in pts)
for x,y,rd in pts:
    ch+='<circle cx="%.1f" cy="%.1f" r="7" fill="%s" stroke="#14102B" stroke-width="2"></circle><text x="%.1f" y="%.1f" text-anchor="middle" font-family="DM Mono, monospace" font-size="12" font-weight="500" fill="#14102B">%d</text>'%(x,y,band(rd),x,y-12,rd)
ch+='</svg>'
def ins(t,sub,val,bg,first=False): return '<div class="row%s"><div><div style="font-weight:500">%s</div><div class="s14 mu">%s</div></div>%s</div>'%(' first' if first else '',t,sub,chip(val,bg))
w='<div><div class="m mu">DEC 17 TO 23</div><div class="d" style="font-size:40px;margin-top:2px">Body, by week</div></div>'
w+='<div><span class="seg"><span class="on">Week</span><span>Month</span><span>6 months</span></span></div>'
w+='<div class="card"><div class="m mu">LOAD AND READY</div><div class="d n20" style="margin-top:6px;line-height:1.15">Ready dipped after two hard days and was back by Tuesday.</div>'+ch
w+='<div class="s14 mu" style="display:flex;gap:14px;margin-top:8px;align-items:center;flex-wrap:wrap"><span style="display:inline-flex;align-items:center;gap:4px"><i style="width:12px;height:12px;background:#FF9BDD;border:2px solid #14102B;display:inline-block"></i>Load</span><span style="display:inline-flex;align-items:center;gap:4px"><i style="width:12px;height:12px;border-radius:99px;background:#C6F432;border:2px solid #14102B;display:inline-block"></i>go</span><span style="display:inline-flex;align-items:center;gap:4px"><i style="width:12px;height:12px;border-radius:99px;background:#FFC736;border:2px solid #14102B;display:inline-block"></i>ease off</span><span style="display:inline-flex;align-items:center;gap:4px"><i style="width:12px;height:12px;border-radius:99px;background:#FF6B5E;border:2px solid #14102B;display:inline-block"></i>rest</span></div></div>'
w+='<div class="card"><div class="m mu">WHAT HELPS</div>'+ins('Protein target hit','Ready next morning, 22 days against 8','+9',LIME,True)+ins('Asleep before 11 PM','Ready next morning, 19 days against 11','+7',LIME)+ins('8,000 steps or more','Sleep that night, 17 days against 13','+4',LIME)+'</div>'
w+='<div class="card"><div class="m mu">WHAT HURTS</div>'+ins('Leg day with 20 or more sets','Ready next morning, 6 days against 24','-11',SUN,True)+ins('Last meal after 9 PM','Sleep that night, 9 days against 21','-6',SUN)+ins('Under 2,200 kcal','Ready next morning, 7 days against 23','-5',SUN)+'<div class="s14 mu" style="border-top:2px dashed #14102B;padding-top:10px;margin-top:2px">From your last 30 days of meals, workouts and nights. A line shows only with 5 days or more on each side.</div></div>'
WH=HT.get('Week',1340)
files['Week.dc.html']=('3. The week, and what helps or hurts',scr(390,WH,'<div class="pad">'+w+'</div>'+tabs('Body')),390,WH)

# ---------- 4. Body age ----------
def age(name,val,lo,hi,band_,a,bb,eff,bg,first=False): return why(name,val,lo,hi,band_,a,bb,eff,bg,first)
a='<div style="display:flex;align-items:center;gap:12px">%s<div><div class="m mu">UPDATED SUNDAY</div><div class="d" style="font-size:40px;margin-top:2px">Body age</div></div></div>'%ARROW(-1)
a+='<div class="hero"><div style="display:flex;align-items:flex-end;justify-content:space-between"><div><div class="d" style="font-size:64px">33.8</div><div class="m" style="margin-top:6px">BODY AGE</div></div><div style="text-align:right">'+chip('4.1 years younger',LIME)+'<div class="m" style="margin-top:8px">AGE 37.9</div></div></div>'
a+='<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center"><span class="m">PACE THIS MONTH</span><span class="d n20">0.6 x</span></div><div style="position:relative;height:16px;margin-top:6px;border:2px solid #14102B;border-radius:999px;background:#E4DAFF"><div style="position:absolute;top:-5px;left:calc(40% - 5px);width:10px;height:22px;background:#C6F432;border:2px solid #14102B;border-radius:4px"></div><div style="position:absolute;top:0;bottom:0;left:50%;border-left:2px dashed #14102B"></div></div><div class="m" style="display:flex;justify-content:space-between;margin-top:4px"><span>SLOWER</span><span>1.0 x</span><span>FASTER</span></div></div>'
a+='<div class="card"><div class="m mu">WHAT MOVES IT</div><div class="s14 mu" style="display:flex;gap:14px;margin-top:6px;align-items:center"><span>%s 6 months</span><span>%s 30 days</span><span>chip: years</span></div>'%(tri(False,INK),tri(True,'#fff'))
a+=age('Lifting a week','4:20 h','0 h','6 h',(.0,.0),.72,.78,'-1.2',LIME,True)+age('Easy cardio a week','3:10 h','0 h','6 h',(.0,.0),.53,.44,'-0.9',LIME)+age('Hard cardio a week','0:14 h','0 h','1 h',(.0,.0),.23,.2,'+0.3',SUN)+age('Sleep','7:24 h','5 h','9 h',(.0,.0),.6,.66,'-0.4',LIME)+age('Steps a day','8,900','0','16,000',(.0,.0),.56,.5,'-0.2',LIME)+age('VO2 max','46','15','70',(.0,.0),.56,.57,'-1.4',LIME)+age('Resting heart rate','52 bpm','80','40',(.0,.0),.7,.71,'-0.5',LIME)
a+='<div class="s14 mu" style="border-top:2px dashed #14102B;padding-top:10px">Lifting time comes from your mTOR workouts. An estimate from published studies, not a medical test.</div></div>'
AH=HT.get('Age',1330)
files['Age.dc.html']=('4. Body age (later)',scr(390,AH,'<div class="pad">'+a+'</div>'+tabs('Body')),390,AH)

# ---------- 5. Body, dark, for comparison ----------
DH=HT.get('BodyDark',760)
files['BodyDark.dc.html']=('1b. Body, dark, to compare',scr(390,DH,'<div class="pad">'+body_top(True)+'</div>'+tabs('Body',True),'dk'),390,DH)

# ---------- 6. Watch ----------
def wdial(sz,frac,fill,num,look,ns=17):
    return dial(sz,frac,fill,num,ns,track=('#221A47' if look=='black' else VT),edge=('#4B4180' if look=='black' else INK),sw=6)
def watch(look):
    mu='var(--mu)'
    s='<div class="wm" style="display:flex;justify-content:space-between;padding:0 8px;color:%s"><b style="font-weight:500;color:inherit">BODY</b><span>9:41</span></div>'%mu
    s+='<div style="display:flex;justify-content:space-between;margin-top:10px">'
    for f,c,n,l in [(.84,PINK,'84','SLEEP'),(.72,LIME,'72','READY'),(.63,PINK,'6.3','LOAD')]:
        s+='<div style="display:flex;flex-direction:column;align-items:center;gap:3px">%s<span class="wm" style="color:%s">%s</span></div>'%(wdial(60,f,c,n,look),mu,l)
    s+='</div>'
    s+='<div style="margin-top:12px;background:#C6F432;color:#14102B;border-radius:14px;padding:9px 10px;%s"><div class="d" style="font-size:17px">Go</div><div style="font-size:12px;font-weight:500;color:#2B2547">Aim for Load 6 to 8</div></div>'%('border:2px solid #14102B' if look=='light' else '')
    s+='<div style="margin-top:10px;display:flex;gap:6px">'
    for n,v in [('HRV','62'),('REST HR','51')]:
        s+='<div style="flex:1;background:var(--card);border:var(--cb);border-radius:12px;padding:7px 8px"><div class="wm" style="color:%s">%s</div><div class="d" style="font-size:17px;margin-top:1px">%s</div></div>'%(mu,n,v)
    return '<div class="wt %s">%s</div></div>\n'%(look,s)
files['WatchBlack.dc.html']=('5. Watch, Body, black',watch('black'),211,257)
files['WatchLight.dc.html']=('5. Watch, Body, light',watch('light'),211,257)

# ---------- 7. Watch face parts ----------
def tile(w,h,inner,label,r=18): return '<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div style="width:%dpx;height:%dpx;background:#000;border-radius:%dpx;display:flex;align-items:center;justify-content:center;color:#fff;position:relative;overflow:hidden">%s</div><span class="m mu">%s</span></div>'%(w,h,r,inner,label)
circ=dial(56,.72,LIME,'72',19,track='#221A47',edge='#221A47',sw=6,numcol='#fff')
circ2='<div style="position:relative">'+dial(56,.63,PINK,'6.3',17,track='#221A47',edge='#221A47',sw=6,numcol='#fff')+'</div>'
corner='<svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96" style="position:absolute;left:0;top:0"><path d="M10 78 A 70 70 0 0 1 78 10" fill="none" stroke="#221A47" stroke-width="7" stroke-linecap="round"></path><path d="M10 78 A 70 70 0 0 1 49 16" fill="none" stroke="#FF9BDD" stroke-width="7" stroke-linecap="round"></path></svg><div style="position:absolute;left:34px;top:34px;text-align:center"><div class="d" style="font-size:22px">6.3</div><div class="wm" style="color:#C3BCE0">LOAD</div></div>'
rect='<div style="display:flex;align-items:center;gap:10px;padding:0 10px;width:100%">'+dial(48,.72,LIME,'72',16,track='#221A47',edge='#221A47',sw=5,numcol='#fff')+'<div style="line-height:1.3"><div class="d" style="font-size:16px;color:#C6F432">Go</div><div style="font-size:12px;font-weight:500">Aim for Load 6 to 8</div><div class="wm" style="color:#C3BCE0">SLEEP 84 &middot; LOAD 6</div></div></div>'
inline='<div class="wm" style="font-size:12px;font-weight:500">READY 72 &middot; LOAD 6.3</div>'
face='<div style="position:absolute;inset:0;padding:14px"><div class="wm" style="font-size:11px">READY 72 &middot; LOAD 6.3</div><div class="d" style="font-size:54px;margin-top:6px;text-align:right">9:41</div><div style="margin-top:8px;background:#0E0A22;border-radius:14px;height:64px;display:flex;align-items:center">'+rect+'</div><div style="display:flex;justify-content:space-between;margin-top:10px;padding:0 6px">'+circ+circ2+'<div style="position:relative">'+dial(56,.67,AQUA,'960',14,track='#2A2A2E',edge='#2A2A2E',sw=6,numcol='#fff')+'</div></div></div>'
fp='<div style="padding:24px;display:flex;gap:28px;align-items:flex-start">'+tile(211,257,face,'ON A FACE',50)
fp+='<div style="display:grid;grid-template-columns:auto auto;gap:22px 24px;align-items:end">'+tile(84,84,circ,'CIRCLE: READY',42)+tile(84,84,circ2,'CIRCLE: LOAD',42)+tile(96,96,corner,'CORNER: LOAD',22)+tile(190,30,inline,'ONE LINE',10)+'<div style="grid-column:1 / span 2">'+tile(214,72,rect,'RECTANGLE, ALSO THE SMART STACK',16)+'</div></div></div>'
FW,FH=600,440
files['Face.dc.html']=('6. Watch face parts',scr(FW,FH,fp),FW,FH)

# ---------- 8. iPhone widgets ----------
def wsmall(dk):
    bg,fg,mu,bd=('#14102B','#fff','#C3BCE0','#4B4180') if dk else ('#fff',INK,MUTED,INK)
    return '<div style="width:170px;height:170px;border-radius:26px;background:%s;color:%s;border:2px solid %s;padding:14px;display:flex;flex-direction:column;justify-content:space-between"><div style="display:flex;justify-content:space-between;align-items:flex-start">%s%s</div><div><div class="d" style="font-size:20px">Ready</div><div style="font-size:14px;color:%s">Load 6.3, aim 6 to 8</div></div></div>'%(bg,fg,bd,dial(84,.72,LIME,'72',26,track=('#221A47' if dk else VT),edge=bd,sw=9,numcol=fg),chip('GO',LIME),mu)
def wmed(dk):
    bg,fg,mu,bd=('#14102B','#fff','#C3BCE0','#4B4180') if dk else ('#fff',INK,MUTED,INK)
    def st(lab,val,al): return '<div style="text-align:%s"><div class="m" style="color:%s">%s</div><div class="d" style="font-size:22px;margin-top:2px">%s</div></div>'%(al,mu,lab,val)
    return ('<div style="width:364px;height:170px;border-radius:26px;background:%s;color:%s;border:2px solid %s;padding:14px 18px;display:flex;align-items:center;justify-content:space-between">'
      '<div style="display:flex;flex-direction:column;gap:14px;width:96px">%s%s</div><div style="display:flex;flex-direction:column;align-items:center;gap:6px">%s%s</div><div style="display:flex;flex-direction:column;gap:14px;width:96px">%s%s</div></div>')%(
      bg,fg,bd,st('SLEEP','84%','left'),st('LOAD','6.3','left'),dial(104,.72,LIME,'72',32,track=('#221A47' if dk else VT),edge=bd,sw=10,numcol=fg,unit='%'),'<span class="m" style="color:%s">READY &middot; GO</span>'%mu,st('KCAL LEFT','960','right'),st('PROTEIN LEFT','40 g','right'))
lock='<div style="display:flex;gap:14px;align-items:center;color:#fff"><div style="width:66px;height:66px;border-radius:99px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center">'+dial(58,.72,'#fff','72',19,track='rgba(255,255,255,.25)',edge='rgba(255,255,255,0)',sw=5,numcol='#fff')+'</div><div style="width:172px;height:66px;border-radius:16px;background:rgba(255,255,255,.18);padding:8px 12px;line-height:1.3"><div style="font-weight:700;font-size:14px">Ready 72 &middot; Go</div><div style="font-size:12px">Load 6.3, aim 6 to 8</div><div style="font-size:12px">960 kcal left</div></div></div>'
def lab(t): return '<div class="m" style="color:#fff;margin:14px 0 8px">%s</div>'%t
wg='<div style="padding:22px 24px;background:linear-gradient(160deg,#3C2A8F,#1B1440);flex:1">'+lab('HOME SCREEN, MEDIUM').replace('margin:14px 0 8px','margin:0 0 8px')
wg+='<div style="display:flex;gap:16px">'+wmed(False)+wmed(True)+'</div>'+lab('HOME SCREEN, SMALL')+'<div style="display:flex;gap:16px;align-items:flex-end">'+wsmall(False)+wsmall(True)+'<div style="margin-left:14px">'+lab('LOCK SCREEN')+lock+'</div></div></div>'
GW,GH=792,480
files['Widgets.dc.html']=('7. iPhone widgets, light and dark',scr(GW,GH,wg),GW,GH)


# ---------- 8. Icon sheet ----------
cells=''.join('<div style="display:flex;align-items:center;gap:14px">%s<div><div style="font-weight:700">%s</div><div class="s14 mu">%s</div></div></div>'%(icon(k,64),ICONS[k][0],ICONS[k][1]) for k in ICONS)
ik='<div style="padding:28px"><div class="m mu">24 ICONS, EACH A PIECE OF CELL BIOLOGY</div><div class="d" style="font-size:40px;margin:2px 0 22px">Body icons</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 28px">'+cells+'</div></div>'
IW,IH=780,1240
files['Icons.dc.html']=('8. Body icons',scr(IW,IH,ik),IW,IH)

for k,(t,body,wd,h) in files.items():
    open('project/'+k,'w').write(HEAD.replace('@@TITLE@@',t)+body+tail(wd,h))
    open('preview/'+k.replace('.dc.html','.html'),'w').write('<!doctype html><meta charset="utf-8"><style>@@FONTS@@'+STYLE+'</style>'+body)
# sheets for pictures
def sheet(name,keys,gap=28,bg='#EDE6FA'):
    inner=''.join('<div><div class="m" style="margin-bottom:8px;color:#14102B">%s</div><div style="border-radius:%dpx;overflow:hidden;border:2px solid #14102B">%s</div></div>'%(files[k][0].upper(),28 if files[k][2]==390 else (50 if files[k][2]==211 else 20),files[k][1]) for k in keys)
    open('preview/'+name+'.html','w').write('<!doctype html><meta charset="utf-8"><style>@@FONTS@@'+STYLE+'</style><div id="sheet" style="display:inline-flex;gap:%dpx;padding:28px;background:%s;align-items:flex-start">%s</div>'%(gap,bg,inner))
sheet('sheet-phone-1',['Main.dc.html','Ready.dc.html'])
sheet('sheet-phone-2',['Week.dc.html','Age.dc.html'])
sheet('sheet-watch',['WatchBlack.dc.html','WatchLight.dc.html','Face.dc.html'])
sheet('sheet-widgets',['Widgets.dc.html'])
sheet('sheet-icons',['Icons.dc.html','Main.dc.html'])
sheet('sheet-dark',['Main.dc.html','BodyDark.dc.html'])
# canvas
boards={}; x=0; order=[]
for k in ['Main.dc.html','BodyDark.dc.html','Ready.dc.html','Week.dc.html','Age.dc.html']:
    t,_,wd,h=files[k]; boards[k]={'x':x,'y':0,'w':wd,'h':h,'title':t,'radius':28}; x+=wd+80; order.append(k)
x2=0
for k,rad in [('WatchBlack.dc.html',50),('WatchLight.dc.html',50),('Face.dc.html',20),('Widgets.dc.html',20),('Icons.dc.html',20)]:
    t,_,wd,h=files[k]; boards[k]={'x':x2,'y':1560,'w':wd,'h':h,'title':t,'radius':rad}; x2+=wd+80; order.append(k)
canvas={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-23T18:40:00Z"},"title":"mTOR Body insights","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,
 "notes":{"t1":{"x":0,"y":-300,"text":"mTOR Body: three numbers, your usual, and what helps","kind":"title1","maxW":x-80},
          "how":{"x":-600,"y":0,"w":520,"text":"Every number here is made up. Top row is the phone. Bottom row is the watch, the watch face parts and the iPhone widgets. Lime means go, sun means ease off, coral means rest, pink is a body reading.","size":"m","fill":"green"}},
 "designSystems":[]}
json.dump(canvas,open('project/canvas.json','w'),indent=1)
print({k:(v[2],v[3]) for k,v in files.items()})
