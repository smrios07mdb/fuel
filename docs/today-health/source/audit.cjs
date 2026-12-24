// lists every text size, colour and contrast in the new screens (skips the "before" pictures and the captions)
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:2700,height:1500}});const all={};
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){await p.goto('file://'+process.cwd()+'/'+f);
const r=await p.evaluate(()=>{const L=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const P=s=>s.match(/[\d.]+/g).map(Number);const o=[];
for(const s of document.querySelectorAll('.scr,.w')){const w=document.createTreeWalker(s,4);while(w.nextNode()){const t=w.currentNode;if(!t.data.trim())continue;const e=t.parentElement,c=getComputedStyle(e);let g=e,bg;while(g){const q=P(getComputedStyle(g).backgroundColor);if(q.length<4||q[3]>0){bg=q;break}g=g.parentElement}
const a=L(P(c.color)),d=L(bg);const k=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);o.push([s.className.startsWith('w')?'watch':'app',parseFloat(c.fontSize),c.fontFamily.split(',')[0].replace(/"/g,''),k.toFixed(1),t.data.trim().slice(0,22)])}}return o});
for(const [a,s,fam,k,t] of r){const key=a+' '+s+'px '+fam+' '+k+':1';(all[key]??=[new Set(),0])[0].add(t);all[key][1]++}}
for(const k of Object.keys(all).sort())console.log(k,'x'+all[k][1],[...all[k][0]].slice(0,6).join(' | '));await b.close()})()
