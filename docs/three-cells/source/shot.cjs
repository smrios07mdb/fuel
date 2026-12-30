// node shot.cjs HTML_FOLDER PICTURES_FOLDER   (needs Playwright). Each page is drawn at 2x, as wide as its #b. It lists what does not fit, and fails when a drawing is past the right edge of a sheet.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [src,out]=process.argv.slice(2).map(p=>path.resolve(p));fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900},deviceScaleFactor:2});
for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.html')).sort()){await p.goto('file://'+src+'/'+f);
await p.evaluate(()=>Promise.all([...document.fonts].map(x=>x.load())).then(()=>document.fonts.ready));
const o=await p.evaluate(()=>[...document.querySelectorAll('.scr,.wt,.card,.cell,.wg,.row,.st')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className+' '+e.scrollWidth+'/'+e.clientWidth+' '+e.innerText.slice(0,30)));
const w=await p.evaluate(()=>{const r=document.querySelector('#b').getBoundingClientRect().right;return [...document.querySelectorAll('#b svg,#b .wg,#b .scr,#b .wt')].filter(e=>e.getBoundingClientRect().right>r+1).length});
console.log(f,o,w?w+' drawings past the right edge of the sheet':'');if(w)process.exitCode=1;await p.locator('#b').screenshot({path:out+'/'+f.replace('.html','.png')})}await b.close()})()
