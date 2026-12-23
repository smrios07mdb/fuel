# mTOR logo ideas in the Riptide Culture look. Writes project/Logo.dc.html, preview/Logo.html and logos/*.svg
import re, os, sys
src=open('gen.py').read()
exec(src.split('# ---------- 1. Today')[0])   # shapes, colours, HEAD, root, tail
os.makedirs('logos',exist_ok=True)
def strip(svg): return re.sub(r'^<svg[^>]*>|</svg>$','',svg)
SQ='<rect x="0" y="0" width="120" height="120" rx="27" fill="%s"></rect>'
def ic_cell():
    return SQ%VIOLET+'<circle cx="64" cy="65" r="35" fill="#14102B"></circle><circle cx="60" cy="60" r="35" fill="#C6F432" stroke="#14102B" stroke-width="8"></circle><circle cx="60" cy="60" r="35" fill="none" stroke="#FBF7FF" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="0.1 9.9"></circle><circle cx="66" cy="55" r="13" fill="#5B2EFF" stroke="#14102B" stroke-width="6"></circle>'
def ic_tor():
    return SQ%VIOLET+'<g transform="translate(15 17) scale(1.4)">%s</g>'%strip(tor(True,64))
def ic_switch():
    return SQ%INK+'<rect x="14" y="36" width="92" height="48" rx="24" fill="#C6F432" stroke="#FBF7FF" stroke-width="5"></rect><circle cx="80" cy="60" r="17" fill="#FFFFFF" stroke="#14102B" stroke-width="5"></circle><circle cx="82" cy="58" r="6" fill="#5B2EFF"></circle><circle cx="34" cy="60" r="4" fill="#14102B"></circle><circle cx="48" cy="60" r="4" fill="#14102B"></circle>'
def ic_chain():
    pts=[(30,88),(30,74),(30,60),(34,47),(45,41),(56,47),(60,60),(60,74),(60,88),(64,47),(75,41),(86,47),(90,60),(90,74),(90,88)]
    s=SQ%AQUA+'<path d="M30 88V60Q30 41 45 41Q60 41 60 60V88M60 60Q60 41 75 41Q90 41 90 60V88" fill="none" stroke="#14102B" stroke-width="5" stroke-linecap="round"></path>'
    for i,(x,y) in enumerate(pts): s+='<circle cx="%d" cy="%d" r="6.8" fill="%s" stroke="#14102B" stroke-width="3.4"></circle>'%(x,y,LIME if i not in (4,10) else '#FFFFFF')
    return s
ICS=[('A','The cell',ic_cell(),'The O from the wordmark, alone. A lime cell with a violet nucleus. Still clear at the smallest size.'),
     ('B','Tor',ic_tor(),'The mascot flexing. The most fun on a home screen, and the face people will remember.'),
     ('C','The switch',ic_switch(),'The mTOR switch turned on. The knob is a cell. Says what the app is for.'),
     ('D','The chain',ic_chain(),'A lowercase m built from protein beads. Clever up close, busy when small.')]
def svg(inner,size,label=None):
    a='role="img" aria-label="%s"'%label if label else 'aria-hidden="true"'
    return '<svg %s width="%d" height="%d" viewBox="0 0 120 120" style="display: block; flex: none">%s</svg>'%(a,size,size,inner)
for k,n,inner,_ in ICS:
    open('logos/mtor-icon-%s.svg'%n.lower().replace(' ','-'),'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">%s</svg>'%inner.replace('></circle>','/>').replace('></rect>','/>').replace('></path>','/>'))
cols=''
for k,n,inner,note in ICS:
    cols+='<div style="display: flex; flex-direction: column; gap: 14px"><div style="display: flex; align-items: baseline; gap: 8px"><span style="%s; font-size: 28px">%s</span><span style="%s; font-size: 20px">%s</span></div><div style="filter: drop-shadow(6px 6px 0 #14102B)">%s</div><div style="display: flex; align-items: flex-end; gap: 14px">%s%s%s</div><div style="font-size: 14px; color: #4A4563">%s</div></div>'%(DISP,k,DISP,n,svg(inner,176,'Icon %s, %s'%(k,n)),svg(inner,60),svg(inner,40),svg(inner,29),note)
sheet='<div style="padding: 48px 56px; display: flex; flex-direction: column; gap: 36px">'
sheet+='<div><div style="%s; color: #4A4563">APP ICON, FOUR IDEAS</div><h1 style="margin: 6px 0 0; %s; font-size: 44px; line-height: 1.020">One cell, four ways to wear it.</h1><p style="margin: 10px 0 0; font-size: 18px; max-width: 620px">Each is shown big, then at 60, 40 and 29 points, the sizes iPhone and the watch use.</p></div>'%(LABEL,DISP)
sheet+='<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px">%s</div>'%cols
sheet+='<div style="border-top: 2px dashed #14102B; padding-top: 28px; display: flex; flex-direction: column; gap: 18px"><div style="%s; color: #4A4563">THE WORDMARK</div><div style="display: flex; gap: 28px; align-items: stretch">'%LABEL
sheet+='<div style="flex: 1; background: #FFFFFF; border: 2px solid #14102B; border-radius: 20px; box-shadow: 5px 5px 0 #14102B; padding: 26px 12px; min-width: 0; display: flex; align-items: center; justify-content: center">%s</div>'%wordmark(64)
sheet+='<div style="flex: 1; background: #5B2EFF; border: 2px solid #14102B; border-radius: 20px; box-shadow: 5px 5px 0 #14102B; padding: 26px 12px; min-width: 0; display: flex; align-items: center; justify-content: center">%s</div>'%wordmark(64,'#FFFFFF')
sheet+='<div style="flex: 1; background: #14102B; border: 2px solid #14102B; border-radius: 20px; box-shadow: 5px 5px 0 #5B2EFF; padding: 26px 12px; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 16px">%s%s</div>'%(svg(ICS[0][2],52),wordmark(40,'#FFFFFF'))
sheet+='</div><div style="font-size: 14px; color: #4A4563; max-width: 640px">The word is set in Bricolage Grotesque, the Riptide headline font. The O is the cell from icon A, so the icon and the name read as one thing.</div></div></div>'
W,H=1000,int(sys.argv[1]) if len(sys.argv)>1 else 1000
out=HEAD.replace('@@TITLE@@','Logo ideas')+root(W,H,sheet)+tail(W,H)
open('project/Logo.dc.html','w').write(out)
open('preview/Logo.html','w').write(out.replace('<script src="./support.js"></script>','').replace('<helmet>','').replace('</helmet>',''))
