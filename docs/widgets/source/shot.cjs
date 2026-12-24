const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:2700,height:1500},deviceScaleFactor:+(process.argv[2]||1)});
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){await p.goto('file://'+process.cwd()+'/'+f);await p.evaluate(()=>document.fonts.ready);
const o=await p.evaluate(()=>[...document.querySelectorAll('.scr,.w,.card,.hero,.row')].filter(e=>e.scrollWidth>e.clientWidth+1||(e.matches('.scr,.w')&&e.scrollHeight>e.clientHeight+1)).map(e=>e.className+' '+e.scrollWidth+'/'+e.clientWidth+' '+e.scrollHeight+'/'+e.clientHeight+' '+e.innerText.slice(0,30)));
const s=await p.evaluate(()=>[...document.querySelectorAll('.scr')].map(e=>e.offsetWidth+'x'+e.offsetHeight));console.log(f,s.join(' '),o);
await p.locator('#b').screenshot({path:'pictures/'+f.replace('html','png')})}await b.close()})()
