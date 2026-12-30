// node shot.cjs HTML_FOLDER PICTURES_FOLDER   (needs Playwright 1.66.1). Each page is drawn at 2x, as wide as its #b.
// It fails when, in a widget drawn by wide.py, two parts meet, a part reaches the dotted line inside the widget's edge or words are under 14.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [src,out]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900},deviceScaleFactor:2});
for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.html')).sort()){await p.goto('file://'+src+'/'+f);
await p.evaluate(()=>Promise.all([...document.fonts].map(x=>x.load())).then(()=>document.fonts.ready));
const bad=await p.evaluate(()=>{const out=[];for(const wg of document.querySelectorAll('.wc')){const W=wg.getBoundingClientRect(),n=wg.dataset.what,m=W.width<338?9.5:10.5;
const ks=[...wg.querySelectorAll('.k')].map(e=>[e.innerText.trim().slice(0,14)||'drawing',e.getBoundingClientRect()]);
for(const [t,r] of ks)if(r.left<W.left+m||r.right>W.right-m||r.top<W.top+m||r.bottom>W.bottom-m)out.push(n+': '+t+' is at the edge');
ks.forEach(([t,r],i)=>ks.slice(i+1).forEach(([u,q])=>{if(r.left<q.right-.5&&q.left<r.right-.5&&r.top<q.bottom-.5&&q.top<r.bottom-.5)out.push(n+': '+t+' meets '+u)}));
for(const e of wg.querySelectorAll('div,span,b'))if([...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<14)out.push(n+': words under 14: '+e.innerText)}
return out});
console.log(f,bad);if(bad.length)process.exitCode=1;await p.locator('#b').screenshot({path:out+'/'+f.replace('.html','.png')})}await b.close()})()
