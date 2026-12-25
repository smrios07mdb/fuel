// node shot.cjs HTML_FOLDER PICTURES_FOLDER   (needs Playwright). Draws each board at 2x.
// It also lists: anything wider than its box, every text size under 16 with its words, and any contrast under 4.5 to 1.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [src,out]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:2700,height:1500},deviceScaleFactor:2});
for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.html')).sort()){await p.goto('file://'+src+'/'+f);await p.evaluate(()=>document.fonts.ready);
const wide=await p.evaluate(()=>[...document.querySelectorAll('.scr,.card,.cell,.mc,.row,.sum')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className+' '+e.scrollWidth+'/'+e.clientWidth+' '+e.innerText.slice(0,30)));
const text=await p.evaluate(()=>{const L=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const P=s=>s.match(/[\d.]+/g).map(Number);
const small={},low=new Set();
for(const s of document.querySelectorAll('.scr')){const w=document.createTreeWalker(s,4);while(w.nextNode()){const t=w.currentNode;if(!t.data.trim())continue;const e=t.parentElement,c=getComputedStyle(e);
const size=parseFloat(c.fontSize);if(size<16)(small[size]??=new Set()).add(t.data.trim().slice(0,18));
if(e.closest('svg'))continue;let g=e,bg;while(g){const q=P(getComputedStyle(g).backgroundColor);if(q.length<4||q[3]>0){bg=q;break}g=g.parentElement}
if(!bg)continue;const a=L(P(c.color)),d=L(bg),k=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(k<4.5)low.add(k.toFixed(1)+' '+t.data.trim().slice(0,18))}}
return {small:Object.fromEntries(Object.entries(small).map(([k,v])=>[k,[...v].slice(0,12)])),low:[...low]}});
console.log(f,JSON.stringify({wide,...text}));await p.locator('#b').screenshot({path:out+'/'+f.replace('.html','.png')})}await b.close()})()
