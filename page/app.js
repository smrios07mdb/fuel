'use strict';
/* What every screen shares (`render`, buttons, notices, charts, sheets, Undo), then the taps and the start. Loaded last:
   nothing before it may need more than the files above it while it loads. */

/* ---------- redraw ---------- */
/* draws the screen again. First the targets follow the goal, which saves them. other: for a change another window saved.
   That window has the targets right, and a field being typed in here stays as it is, until it is left */
let drawLate=false;
function render(other){
  const was=document.activeElement,wasInSheet=inSheet(was),field=other===true&&typingIn(was);
  drawLate=!!field;
  // typed and not saved yet, as its own Save button does that: it goes along to the new screen
  const typed=other===true?[...$('#app').querySelectorAll('input[id],textarea[id]')].filter(el=>!Object.keys(el.dataset).length&&el.value!==el.defaultValue).map(el=>[el.id,el.value]):[];
  if(unopened){if(!field)$('#app').innerHTML=vUnopened();return}
  if(other!==true)syncGoal();
  if(ui.tab==='today'&&!hasToday())ui.tab='foods';
  document.body.classList.toggle('web',!hasToday());
  const at=ui.tab==='settings'?(hasToday()?'today':'foods'):ui.tab; // Settings is reached from the gear there
  document.querySelectorAll('nav button[data-t]').forEach(b=>{const on=b.dataset.t===at;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  const html=({today:vToday,foods:vFoods,train:vTrain,progress:vProgress,settings:vSettings})[ui.tab]();
  if(!field)$('#app').innerHTML=html;
  else if(!drawAround(was,html))return;
  for(const[id,text]of typed){const el=$('#'+id);if(el&&el.value!==text)el.value=text}
  $('#navgear').innerHTML=hasToday()?'':gearBtn(); // on a wide website the gear is in the top bar
  document.body.classList.toggle('focusing',ui.tab==='train'&&!!ui.focus);
  if(ui.tab==='progress'||ui.tab==='today'&&(ui.span||ui.card))bindChart();
  if(ui.tab==='today')bindHold();
  restPaint();
  torSync();
  refocus(was,wasInSheet);
}
const typingIn=el=>!!el&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)&&$('#app').contains(el);
/* draws html in place of the screen, but for one field and what it is in. False when the new screen has no such field:
   then nothing is drawn */
function drawAround(field,html){
  const app=$('#app'),next=document.createElement('div');next.innerHTML=html;
  const mark=buttonMark(field),twin=[...next.querySelectorAll(field.tagName)].find(x=>buttonMark(x)===mark);if(!twin)return false;
  const upTo=(n,top)=>{const out=[];for(;n!==top;n=n.parentElement)out.push(n);return out};
  const olds=upTo(field,app),news=upTo(twin,next);
  if(olds.length!==news.length||olds.some((n,i)=>n.tagName!==news[i].tagName))return false;
  if(field.tagName!=='SELECT'&&field.value===field.defaultValue&&field.value!==twin.value)field.value=field.defaultValue=twin.value; // nothing typed yet
  olds.forEach((old,i)=>{
    const now=news[i],all=[...now.parentNode.childNodes],at=all.indexOf(now);
    for(const n of [...old.parentNode.childNodes])if(n!==old)n.remove();
    old.before(...all.slice(0,at));old.after(...all.slice(at+1));
    if(!i)return;
    for(const a of [...old.attributes])if(!now.hasAttribute(a.name))old.removeAttribute(a.name);
    for(const a of now.attributes)old.setAttribute(a.name,a.value);
  });
  return true;
}

/* ---------- views ---------- */
const vUnopened=()=>`<div class="unopen">${MARK}${tor('hurt')}<div class="top"><h1>mTOR did not open</h1></div>`+(newer // trying again cannot help newer data
  ?failBox('This data is from a newer mTOR. Update the app, then open it again.')
  :failBox('Your saved data could not be opened. It is kept, and nothing was changed.',tryAgain('reopen'))
    +'<p class="note">If it still does not open, close mTOR and open it again.</p>')+'</div>';
const btn=(b,pri,sm)=>`<button class="btn${pri?' pri':''}${sm?' sm':''}" ${b[1]}>${b[0]}</button>`;
/* every screen opens with one answer and one filled button for the next step. No main: nothing needs doing */
const leadBtns=(main,...alts)=>(main?btn(main,1):'')+alts.filter(Boolean).map(b=>btn(b)).join('');
const leadOf=(first,main,...alts)=>`<div class="lead">${first}<div class="btns" id="leadb">${leadBtns(main,...alts)}</div></div>`;
const lead=(text,main,...alts)=>leadOf(leadLine(text),main,...alts);
/* one look for waiting and one for what failed (docs/look.md). A wait row says what mTOR is doing. The notice says what
   did not work, with one button for the next step. again: that button, as `btn` takes it. No again: nothing to tap */
const waitRow=(text,id='')=>`<p class="wait"${id}>${text}</p>`;
const failBox=(text,again,id='')=>`<div class="fail"><span class="ft"${id}>${text}</span>${again?btn(again,0,1):''}</div>`;
const tryAgain=act=>['Try again',`data-a="${act}"`];
/* the row or the notice for where the reading of Apple Health stands (rereadLine in page/data.js). first: the words
   when that says none. act: what Try again does */
const readState=(got,first,act='bodyReread')=>{const line=rereadLine(got)||first;return got.nothing||got.waits==='failed'?failBox(line,tryAgain(act)):waitRow(line)};
/* the first line of a screen. state: 'wait', 'fail' or '' for plain words. Each holds the words in #leadp */
const leadLine=(text,state,again)=>!text?'':state==='wait'?waitRow(text,' id="leadp"'):state==='fail'?failBox(text,again,' id="leadp"'):`<p id="leadp">${text}</p>`;
const sech=(t,r)=>`<div class="sech"><h2 class="t">${t}</h2>${r?`<span class="r">${r}</span>`:''}</div>`;
const notice=(text,btns)=>`<div class="alert"><span class="at">${text}</span>${btns}</div>`;
/* what a day should have: Health paste (burn, weight, body fat) and the three meals */
const CUT={Breakfast:11,Lunch:15,Dinner:21}; // hour after which an empty slot counts as missing today
function checks(k){
  const isT=k===today(),bk=isT?addDays(k,-1):k,hr=new Date().getHours(),u=wUnit(),d=S.log[k]||{},skip=d.skip||[],out=[];
  const hb=healthTotal(bk),w=S.weights[k],bf=bodyFat(k),wd=parseD(bk).toLocaleDateString('en-US',{weekday:'short'});
  out.push({kind:'h',id:'burn',name:isT?wd+' burn':'burn',ok:hb>0,val:hb>0?fmt(hb)+' kcal burned '+shortDate(bk):'',due:Object.keys(S.health).length>0&&!noWatch(bk)});
  out.push({kind:'h',id:'weight',name:'weight',ok:w!=null,val:w!=null?r1(toDisp(w))+' '+u+' on '+shortDate(k):'',due:Object.keys(S.weights).length>0});
  if(hasBody())out.push({kind:'h',id:'fat',name:'body fat',ok:bf!=null,val:bf!=null?r1(bf)+'% body fat':'',due:true});
  for(const s of Object.keys(CUT))out.push({kind:'m',id:s,name:s.toLowerCase(),slot:s,ok:entries(k).some(e=>e.slot===s)||skip.includes(s)||!!d.complete,due:!isT||hr>=CUT[s]});
  return out;
}
/* a finished day that Apple Health was read for since, and has no burn of: asking for it again would not help */
const noWatch=k=>{const at=healthOn()&&S.healthRead&&!S.healthRead.none&&S.healthRead.at;return !!at&&healthTotal(k)===0&&ymd(new Date(at))>k};
const missing=k=>checks(k).filter(c=>!c.ok&&c.due);
const recoverText=()=>hasData()?'A snapshot from '+snapWhen(ui.recover)+' still exists. Restoring it replaces what is on this phone now.':'No data here yet. A snapshot from '+snapWhen(ui.recover)+' exists.';
const RECOVER_BTNS=[['Restore it','data-a="recover"'],['Dismiss','data-a="recoverNo"']];
/* a snapshot to bring back also shows on the screen the app opens on: that screen may have nothing else on it */
const recoverNote=()=>ui.recover?`<div class="status">${notice(recoverText(),RECOVER_BTNS.map(b=>btn(b,0,1)).join(''))}</div>`:'';
/* what needs a look today, most pressing first, each as its words and buttons */
function thingsToCheck(){
  const k=today(),y=addDays(k,-1),yd=S.log[y]||{},out=[],unlinked=inApp()&&!healthOn();
  const add=(text,...btns)=>out.push({text,btns});
  if(ui.recover)add(recoverText(),...RECOVER_BTNS);
  if(heldEntries.some(x=>x.why==='newer'))add('Update mTOR on your iPhone. Your watch sent entries this version cannot read. They are kept.');
  if(unlinked)add('Apple Health is not connected yet.',['Set up Health','data-a="sp" data-p="health"']);
  if(startingTargets())add(STARTING,['Daily targets','data-a="sp" data-p="targets"'],...startingProfile()?[['Profile','data-a="sp" data-p="profile"']]:[]);
  const days=daysLeftOut();
  if(days)add(days,['Daily targets','data-a="sp" data-p="targets"']);
  const mh=unlinked?[]:missing(k).filter(c=>c.kind==='h'); // a meal not eaten has its Add button on Foods
  if(mh.length){
    const read=healthBtn(undefined,'Paste');
    let main=[read[2]||read[0],read[1]],alt=['Enter',`data-a="${mh.some(c=>c.id!=='burn')?'weigh':'healthManual'}" data-k="${k}"`];
    if(inApp())[main,alt]=[alt,main]; // connected, mTOR reads by itself, so Read Apple Health is the spare one
    add('Missing from Health: '+andList(mh.map(c=>c.id==='burn'?c.name+' ('+shortDate(y)+')':c.name))+'.',main,alt);
  }
  const open=entries(y).length&&!yd.complete,none=!entries(y).length&&!(yd.skip||[]).length&&Object.keys(S.log).some(x=>x<y&&entries(x).length);
  if(open||none)add(open?shortDate(y)+' is not marked complete.':'Nothing is logged for '+shortDate(y)+'.',['Open',`data-a="goDay" data-k="${y}"`]);
  if(backupDue())add(backupNotice(),['Back up','data-a="export"'],['Later','data-a="snooze"']);
  return out;
}
function backupNotice(){
  if(!backupDue())return '';
  const a=backupAge();
  return cloudNewer()?'Newest copy in iCloud Drive: '+dayAgo(cloud.uploaded)+'.':a===null?'No backup yet.':'Last backup '+shortDate(ymd(new Date(S.meta.lastBackup)))+', '+plural(a,'day')+' ago.';
}
function gearBtn(){
  const n=thingsToCheck().length;
  return `<button class="btn round gear" data-a="tab" data-t="settings" aria-label="Settings${n?`, ${plural(n,'thing')} to check`:''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>${n?`<span class="badge" aria-hidden="true">${n}</span>`:''}</button>`;
}
const kv=(k,v)=>`<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`;
const ficon=(k,bg)=>bicon(k,bg,1);
/* gen.py's chevron, on the rows and the day arrows of Foods */
const CHEV='<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const BACK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const GO='<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'; // the small one, beside a name on the card
const opensWords=(page,stop='.')=>`<i class="sr">${stop} Open ${esc(page)}</i>`; // VoiceOver says what was there before, then this. stop: '' after a sentence
const NEXT=CHEV.replace(' class="chev"','');
/* the line under the title of Today and Foods, held between the arrows to the day before and, when there is one, the day
   after (docs/look.md). Back is the only arrow at the top of a screen */
function dayRow(act,line,after){
  const arrow=(n,label,sign)=>`<button class="dayarrow" data-a="${act}" data-n="${n}" aria-label="${label}">${sign}</button>`;
  return `<div class="dayrow">${arrow(-1,'Previous day',BACK)}<p>${line}</p>${after?arrow(1,'Next day',NEXT):''}</div>`;
}
/* The pieces of the biology look (docs/look.md). The wordmark: its O is the app icon's cell */
const MARK='<span class="mark" role="img" aria-label="mTOR"><span aria-hidden="true">mT</span><svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" style="fill:var(--lime);stroke:var(--ink)" stroke-width="3.500"/><circle cx="16" cy="16" r="13" fill="none" style="stroke:var(--page)" stroke-width="1.800" stroke-linecap="round" stroke-dasharray="0.1 5.800"/><circle cx="18.500" cy="14.500" r="5" style="fill:var(--violet);stroke:var(--ink)" stroke-width="2.500"/></svg><span aria-hidden="true">R</span></span>';
/* the lab sticker that names a chart card */
const fig=n=>`<span class="sticker">Fig. ${n}</span>`;
/* a faint line every 16 behind a chart */
const chartGrid=(x1,x2,top,base)=>{let h='';for(let y=base-16;y>top-4;y-=16)h+=`<line class="grid" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;return h};
/* a row that does or opens one thing */
const linkRow=(icon,name,act,sub)=>`<button class="row" ${act}>${icon}<span class="nm">${name}${sub?`<small>${sub}</small>`:''}</span>${CHEV}</button>`;

/* ---------- charts ---------- */
/* the charts on screen, by id: each one's points, as x, y and what a touch says */
let charts={},chartW=330;
/* a chart card's title states the finding, worked out from its data. With too little to say it is the plain name */
const chartTitle=t=>`<h3 class="ctitle">${t}</h3>`;
/* what VoiceOver hears of a chart after its title: numbers a finger reads off it. value: a point's number. say: the point in words */
function chartSaid(pts,value,say){
  if(pts.length===1)return `Only ${say(pts[0])}.`;
  const by=[...pts].sort((a,b)=>value(a)-value(b));
  return `First ${say(pts[0])}, last ${say(pts[pts.length-1])}, lowest ${say(by[0])}, highest ${say(by[by.length-1])}.`;
}
/* the weight chart and its kin: the change in the 7-day average from the first reading on screen to the last.
   It needs what the trend needs: 5 readings over 10 days */
function trendTitle(m,pts){
  const name=METRICS[m][0],first=pts[0],last=pts[pts.length-1],span=pts.length?dayDiff(first.k,last.k):0;
  if(pts.length<5||span<10)return name;
  const d=r1(r1(last.avg)-r1(first.avg)),time=span<14?plural(span,'day'):plural(Math.round(span/7),'week');
  const amount=m==='fat'?plural(Math.abs(d),'point'):Math.abs(d)+' '+wUnit();
  return (m==='lean'?'Lean mass':name)+(d===0?' is level over '+time:` is ${d<0?'down':'up'} ${amount} in ${time}`);
}
const chartWidth=()=>Math.min(520,window.innerWidth||390)-60; // the screen less the page edges and the card's padding and border
/* the same on a page opened from Today: its cards have 16 of padding, and from 700 wide it has two columns (.pcols) */
const pageChartWidth=()=>{const w=window.innerWidth||390;return w<700?chartWidth()-8:(Math.min(1040,w-56)-20)/2-36};
function chart(){
  const m=ui.metric||'weight',M=METRICS[m],pts=weightSeries(m),unit=M[2]();
  if(pts.length<2)return `<div class="card ahead chartcard">${fig(1)}${chartTitle(M[0])}<div class="empty">${tor('asleep')}${m==='weight'?'Log weight on two or more days to see the trend.':'Needs two or more days with body fat from your scale.'+(inApp()?' It comes from Apple Health.':' Add fat= to the Health Shortcut (Settings → Apple Health).')}</div></div>`;
  const W=chartW,H=200,L=44*chartGrow(),R=58*chartGrow(),T=12,B=30;
  const x0=pts[0].k,span=Math.max(1,dayDiff(x0,pts[pts.length-1].k));
  const vs=pts.flatMap(p=>[p.v,p.avg]);let lo=Math.min(...vs),hi=Math.max(...vs);const pad=Math.max(m==='fat'?0.3:0.5,(hi-lo)*0.15);lo-=pad;hi+=pad;
  const X=k=>L+(W-L-R)*dayDiff(x0,k)/span,Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  charts.chart=pts.map(p=>({x:X(p.k),y:Y(p.avg),tip:`${shortDate(p.k)} · ${r1(p.v)}${unit==='%'?'%':' '+unit}<br><span>7-day avg ${r1(p.avg)}</span>`}));
  const ticks=[lo+(hi-lo)*0.1,(lo+hi)/2,hi-(hi-lo)*0.1];
  const last=pts[pts.length-1],title=trendTitle(m,pts),amt=v=>r1(v)+(unit==='%'?'%':' '+unit);
  const said=`By day. ${chartSaid(pts,p=>p.v,p=>`${amt(p.v)} on ${shortDate(p.k)}`)} Latest 7-day average ${amt(last.avg)}.`;
  return `<div class="card chartcard">${fig(1)}${chartTitle(title)}<div class="chart" id="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}. ${said}">
  ${chartGrid(L,W-R,T,H-B)}${ticks.map(t=>`<text x="${L-6}" y="${Y(t)+4}" text-anchor="end">${r0(t)}</text>`).join('')}
  <line class="base" x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}"/>
  ${pts.map(p=>`<circle class="read" cx="${X(p.k)}" cy="${Y(p.v)}" r="3"/>`).join('')}
  <polyline class="trend" points="${pts.map(p=>X(p.k)+','+Y(p.avg)).join(' ')}"/>
  <circle class="mark" cx="${X(last.k)}" cy="${Y(last.avg)}" r="5"/>
  <text class="val" x="${X(last.k)+9}" y="${Y(last.avg)+4}">${r1(last.avg)}</text>
  <text x="${oldDay(x0)?0:L}" y="${H-8}">${shortDate(x0)}</text>
  <text x="${W-R}" y="${H-8}" text-anchor="end">${shortDate(last.k)}</text>
  <line class="cross" y1="${T}" y2="${H-B}" style="display:none"/>
  <circle class="mark crossdot" r="5" style="display:none"/>
  </svg><div class="tip"></div></div>
  <p class="note under">Dots: each day. Line: 7-day average.</p></div>`;
}
function bindChart(){
  for(const[id,pts]of Object.entries(charts)){
    const el=$('#'+id);if(!el)continue;
    const svg=el.querySelector('svg'),tip=el.querySelector('.tip'),cr=el.querySelector('.cross'),dot=el.querySelector('.crossdot');
    const move=ev=>{const b=svg.getBoundingClientRect(),x=(ev.clientX-b.left)/b.width*chartW;let best=pts[0];for(const p of pts)if(Math.abs(p.x-x)<Math.abs(best.x-x))best=p;
      cr.setAttribute('x1',best.x);cr.setAttribute('x2',best.x);cr.style.display='';dot.setAttribute('cx',best.x);dot.setAttribute('cy',best.y);dot.style.display=best.none?'none':'';
      tip.innerHTML=best.tip;tip.style.display='block';
      const px=best.x/chartW*b.width;tip.style.left=clamp(px-tip.offsetWidth/2,0,b.width-tip.offsetWidth)+'px'};
    const hide=()=>{tip.style.display='none';cr.style.display='none';dot.style.display='none'};
    el.addEventListener('pointermove',move);el.addEventListener('pointerdown',move);el.addEventListener('pointerleave',hide);
  }
}

/* ---------- the place ---------- */
/* VoiceOver and a keyboard stay where they were: a redraw replaces buttons, so the new copy of one is focused again, and a
   sheet starts at its title. The focus outline shows only when the last input was a keyboard */
let keys=false,lastTap=null,opener=null,sheetTitle=''; // opener: the button that the open sheet came from
function focusOn(el){
  if(!keys){el.dataset.quiet='1';el.addEventListener('blur',()=>delete el.dataset.quiet,{once:true})}
  el.focus({preventScroll:true});
}
const buttonMark=b=>b.tagName+'|'+b.id+'|'+JSON.stringify({...b.dataset,armed:undefined,orig:undefined,quiet:undefined});
const buttonSays=b=>b.getAttribute('aria-label')||b.textContent;
/* the new copy of a button or list that a redraw replaced, looked for in root. Of two alike, the one that reads the same */
function twin(old,root){
  if(!/^(BUTTON|SELECT)$/.test(old.tagName)||!(old.id||old.dataset.a))return null;
  const all=[...root.querySelectorAll(old.tagName)].filter(b=>buttonMark(b)===buttonMark(old));
  return all.find(b=>buttonSays(b)===buttonSays(old))||all[0]||null;
}
const inSheet=el=>!!el?.closest?.('#sheet'); // asked before a redraw takes the button out
/* where the focus goes when a redraw took old away. A button from a sheet stays in it: the screen behind can hold its like.
   A disabled copy cannot take the focus: a sheet then starts at its title, and a screen takes the nearest button that
   works, such as the other arrow */
function placeFor(old,sheet){
  const copy=twin(old,sheet?$('#sheet'):document);
  if(copy&&!copy.disabled)return copy;
  if(sheet)return old.tagName==='BUTTON'&&$('#shttl');
  for(let n=copy&&copy.parentElement;n;n=n.parentElement){const b=n.querySelector('button:not(:disabled)');if(b)return b}
}
function refocus(old,fromSheet){ // only after a redraw dropped the focus, so it is never taken from a field that has it
  if(!old||old.isConnected!==false||document.activeElement&&document.activeElement!==document.body)return;
  const now=placeFor(old,fromSheet&&sheetOpen());
  if(now)focusOn(now);
}
function backTo(old){ // after a sheet closed
  const now=old.isConnected===false?placeFor(old,false):old.isConnected&&old;
  if(now)focusOn(now);
}
/* the open sheet's own status: VoiceOver reads nothing behind a sheet, so a message is said from inside it too */
const sheetSays=m=>{const s=$('#shsaid');if(s)s.textContent=m};
document.addEventListener('keydown',ev=>{ // typing in a field is not moving with a keyboard
  keys=ev.key==='Tab'||!/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName);
  if(keys)delete document.activeElement?.dataset?.quiet;
},true);
document.addEventListener('pointerdown',()=>{keys=false},true);

/* ---------- sheets ---------- */
let ctx={};
function sheet(title,body,micro,plain){ // plain: a sheet of Today or Train, or the plus sheet, with no graph paper
  const redraw=sheetOpen()&&title===sheetTitle,was=document.activeElement,wasInSheet=inSheet(was);
  if(!sheetOpen())opener=was&&was.tagName==='BUTTON'?was:lastTap;
  sheetTitle=title;
  dropReplace();ui.redate=null;$('#sheet').classList.toggle('paper',!plain);
  $('#shin').innerHTML=`<div class="shh"><div><div class="micro" id="shmicro">${micro||''}</div><h2 class="ttl" id="shttl">${esc(title)}</h2></div><button class="btn round" data-a="close" aria-label="Close">✕</button></div><div class="shb">${body}</div>`;
  document.body.classList.add('sheet');
  const h=$('#shttl');h.tabIndex=-1; // so it can take the focus
  if(redraw)refocus(was,wasInSheet);else focusOn(h);
}
/* for 0.4 seconds after a sheet closes, a cover over the screen takes the taps (page/style-last.css): the second tap of a
   double tap would else press what was behind the sheet. Taken off and put back, so that it starts again */
function coverTaps(){const b=document.body;b.classList.remove('shut');void b.offsetWidth;b.classList.add('shut')}
function closeSheet(){if(sheetOpen())coverTaps();dropReplace();if(late)setTimeout(otherSaved);if(deferred){deferred=false;setTimeout(addWaiting)}ui.redate=null;ui.crossed=false;document.body.classList.remove('sheet');$('#shin').innerHTML='';sheetSays('');const back=opener;opener=null;if(back)backTo(back)}
function toast(m,undo){const t=$('#toast');t.innerHTML='<span>'+esc(m)+'</span>'+(undo?'<button data-a="undo">Undo</button>':'');toast.undo=undo||null;t.classList.toggle('act',!!undo);t.classList.add('on');if(sheetOpen())sheetSays(m);clearTimeout(toast.t);toast.t=setTimeout(()=>{t.classList.remove('on');toast.undo=null;sheetSays('')},undo?6000:Math.max(2200,m.length*70))}
async function copyText(text,msg,title){
  try{await navigator.clipboard.writeText(text);toast(msg)}
  catch(e){sheet(title,`<div class="stack"><label class="field"><span class="micro">Select all, then copy</span><textarea id="cp" readonly style="height:300px">${esc(text)}</textarea></label><button class="btn pri full" data-a="close">Done</button></div>`,'Copy');const a=$('#cp');a.focus();a.select()}
}
let armed=null,armT=0; // armT: the timer of the newest arming, so an older one cannot disarm it
const weightRange=()=>`Enter a weight from ${Math.ceil(toDisp(25))} to ${Math.floor(toDisp(320))} ${wUnit()}.`;
function twoTap(el,key,label){clearTimeout(armT);if(armed===key){armed=null;return true}armed=key;el.dataset.orig=el.textContent;el.dataset.armed='1';el.textContent=label;armT=setTimeout(()=>{if(armed===key){armed=null;if(el.isConnected){delete el.dataset.armed;el.textContent=el.dataset.orig}}},3000);return false}

/* share sheet on the phone, a download elsewhere. 'shared' once a share really finished, 'download' when a download
   was only started (it can still be cancelled), false if the sheet was dismissed */
async function shareFile(name,text,type){
  const blob=new Blob([text],{type});
  try{const file=new File([blob],name,{type});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file]});return 'shared'}}catch(e){if(e&&e.name==='AbortError')return false}
  if(window.fuelFiles){toast('The share sheet did not open. Try again.');return false} // the app's web view has no download
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();return 'download';
}

/* ---------- actions ---------- */
const sheetOpen=()=>document.body.classList.contains('sheet');
/* a page opened from Today starts at its top. Its way back returns to the same place on Today */
let todayAt=0;
function leaveToday(){folds.clear();todayAt=window.scrollY||0;window.scrollTo(0,0)}
function backToToday(){render();window.scrollTo(0,todayAt)}
Object.assign(A,{
  tab(d){if(d.t==='today'||d.t==='foods'||d.t==='settings')ui.date=today();if(d.t==='foods'){ui.fv='today';ui.meal=null;ui.cf=false}if(d.t==='train')ui.tr=ui.focus=ui.ex=ui.set=null;if(d.t==='today'){ui.bodyDay=null;ui.ready=false;ui.card=null}ui.tab=d.t;ui.q='';ui.sp=ui.pg=ui.span=null;window.scrollTo(0,0);render();if(d.t==='today')askBody();if(d.t==='progress')askProgress()},
  close(){closeSheet();render()},
  go(d){ui.tab=d.t;ui.pg=d.v;ui.sp=ui.span=null;ui.metric=d.m||'weight';window.scrollTo(0,0);render();if(d.at)$('#'+d.at).scrollIntoView()},
  focus(d){$('#'+d.id).focus()},
  home(){ui.tab=hasToday()?'today':'foods';ui.sp=ui.span=null;window.scrollTo(0,0);render();if(ui.tab==='today')askBody()},
  undo(){const f=toast.undo;toast.undo=null;clearTimeout(toast.t);$('#toast').classList.remove('on');sheetSays('');redone=taken;taken=[];try{if(f)f()}finally{redone=[]}},
});
document.addEventListener('touchstart',()=>{},{passive:true}); // iOS shows a press (:active) only with this
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el||el.disabled)return;if(!toast.undo)taken=[];const fromSheet=inSheet(el);if(rest)unlockAudio();rollDay();const fn=A[el.dataset.a]; // a tap just after midnight saves to the new day
  if(!fn)return;
  lastTap=el;const done=fn(el.dataset,el);refocus(el,fromSheet);if(done&&done.then)done.then(()=>refocus(el,fromSheet));
});
document.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.id==='ukey'){S.settings.usdaKey=t.value.trim();save();refreshLead()}
  else if(t.id==='fq'){ui.q=t.value;$('#flist').innerHTML=foodsList()}
  else if(t.id==='aq')addSearch(t.value);
  else if(t.id==='pq'){ctx.pick.q=t.value;if(ctx.pick.tab!=='usda'){const l=pickerList();$('#plist').innerHTML=l;$('#pfoot').innerHTML=pickerFoot(l)}}
  else if(t.id==='pl'){textDay(ctx.paste,t.value,ev);drawPaste()}
  else if(t.id==='hp')textDay(ctx.burn,t.value,ev);
  else if(t.dataset.tw){ // a load or a rep count: kept as typed, without redrawing the field
    const x=trSet(+t.dataset.s,+t.dataset.i),n=/\d/.test(t.value)?num(t.value):null;
    x[t.dataset.tw]=n===null||t.dataset.tw==='reps'?n:Math.round(fromDisp(n)*1000)/1000;byHand(x);typedOver(x,t.dataset.tw);
    if(x.done)x.typed=Date.now(); // a correction: an older tick from the watch does not put the numbers back
    saveSoon();
    if(t.dataset.tw==='weight')trRefresh();
  }
  else if(t.dataset.ww){ // the same for a warm-up set. Blank follows the suggestion again
    const x=warmHere(t.dataset),n=/\d/.test(t.value)?num(t.value):null;
    warmPut(x,t.dataset.ww,n===null||t.dataset.ww==='reps'?n:Math.round(fromDisp(n)*1000)/1000,Date.now());
    saveSoon();
    const back=$(`#wb-${t.dataset.s}-${t.dataset.i}`);if(back)back.hidden=!warmOwn(x);
  }
  else if(t.dataset.note!==undefined){setNote(t.dataset.note,t.value);save();render()} // the sheet stays as it is typed in
  else if(t.dataset.step){ // the load step belongs to the exercise, in kg like every load. Blank goes back to the program's
    const v=ui.tr,b=blocks()[v.b],{id}=trSlot(b,v.c,v.d,+t.dataset.step),n=num(t.value);
    if(n>0)b.steps[id]=Math.round(fromDisp(n)*1000)/1000;else delete b.steps[id];
    save();trRefresh();
  }
  else if(t.id==='amt'){ctx.amt.val=t.value;$('#aout').innerHTML=amtOut()}
  else if(t.dataset.ml!=null){const i=ctx.ml.items[+t.dataset.ml];i.g=num(t.value);paintItem(t,i);$('#mlout').innerHTML=mlOut()}
  else if(t.dataset.mi!=null||t.id==='ry'||t.id==='rp'){syncMeal();if(t.dataset.mi!=null)paintItem(t,ctx.meal.items[+t.dataset.mi]);$('#mout').innerHTML=mealOut()} // totals update in place: a redraw here would swallow the tap on Save
  else if(['fk','fp','fc','ff'].includes(t.id))$('#fcheck').textContent=macroCheck(...['fk','fp','fc','ff'].map(id=>$('#'+id).value));
  else if(t.id==='wv')$('#wdish').innerHTML=petri(t.value);
  else if(t.id==='wd')$('#wlast').innerHTML=lastWeighed(t.value||today());
});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='pq'&&ctx.pick&&ctx.pick.tab==='usda'){ev.preventDefault();usdaSearch()}});
document.addEventListener('keydown',ev=>{ // focus mode with a keyboard. In a field the arrows move the cursor
  if(!ui.focus||ui.tab!=='train'||document.body.classList.contains('sheet'))return;
  if(ev.key==='Escape')A.focusOff();
  else if(!/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight'))focusStep(ev.key==='ArrowRight'?1:-1);
});
/* a swipe across focus mode changes the exercise: left for the next, right for the one before. One that starts on a
   field or a button does not, nor one on the rest bar, a sheet or a notice */
const SWIPE_MIN=60,SWIPE_DRIFT=55;
let swipe=null;
document.addEventListener('touchstart',ev=>{
  const t=ev.touches.length===1&&ev.touches[0];
  swipe=t&&ui.focus&&ui.tab==='train'&&!ev.target.closest('input,select,textarea,button,label,#rest,#sheet,#scrim,#toast,#bar')?{x:t.clientX,y:t.clientY}:null;
},{passive:true});
document.addEventListener('touchend',ev=>{
  if(!swipe)return;
  const t=ev.changedTouches[0],dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;swipe=null;
  if(ui.focus&&Math.abs(dx)>SWIPE_MIN&&Math.abs(dy)<SWIPE_DRIFT)focusStep(dx<0?1:-1);
},{passive:true});
document.addEventListener('touchcancel',()=>{swipe=null});
/* a swipe from the left edge goes back from a page opened from Today, as its back button does */
const EDGE=24;
let edge=null;
document.addEventListener('touchstart',ev=>{
  const t=ev.touches.length===1&&ev.touches[0];
  edge=t&&t.clientX<=EDGE&&ui.tab==='today'&&!sheetOpen()?{x:t.clientX,y:t.clientY}:null;
},{passive:true});
document.addEventListener('touchend',ev=>{
  if(!edge)return;
  const t=ev.changedTouches[0],dx=t.clientX-edge.x,dy=t.clientY-edge.y;edge=null;
  const back=$('#app [data-back]');
  if(back&&dx>SWIPE_MIN&&Math.abs(dy)<SWIPE_DRIFT)back.click();
},{passive:true});
document.addEventListener('touchcancel',()=>{edge=null});
/* the profile and target numbers that are typed: the lowest and highest each takes, and how the notice names it */
const LIMITS={'profile.age':[10,100,'an age',' years'],'profile.heightCm':[100,250,'a height',' cm'],
  'targets.kcal':[800,10000,'calories',' kcal'],'targets.p':[0,500,'protein',' g'],'targets.c':[0,1500,'carbs',' g'],'targets.f':[0,500,'fat',' g'],
  'targets.pp':[0,100,'a protein share','%'],'targets.pc':[0,100,'a carbs share','%'],'targets.pf':[0,100,'a fat share','%']};
document.addEventListener('change',ev=>{
  const t=ev.target;
  if(t.id==='imp'&&t.files[0]){const file=t.files[0],rd=new FileReader();rd.onload=()=>openFile(rd.result,file);
    rd.readAsText(file);t.value='';return}
  if(t.id==='progfile'&&t.files[0]){const rd=new FileReader();rd.onload=()=>{
    const p=readProgram(rd.result);if(!p)return toast(BAD_PROGRAM);
    ui.lost=null;addProgram(p);
  };rd.readAsText(t.files[0]);t.value='';return}
  if(t.id==='oldfiles'&&t.files.length){const files=[...t.files];t.value='';bringIn(files);return}
  if(t.id==='liftpick'){ui.lift=t.value;render();return}
  if(t.dataset.mi!=null)return;
  if(t.dataset.train)return setTrain(t.dataset.train,t.value);
  if(t.dataset.atgoal!==undefined){setAtGoal(t.value);save();render();return}
  if(!t.dataset.set)return;
  const[a,b]=t.dataset.set.split('.');
  const limit=LIMITS[t.dataset.set];
  if(limit){ // an empty field or a slip is not saved: the old number comes back
    const[low,high,name,unit]=limit,n=num(t.value);
    if(!/\d/.test(t.value)||n<low||n>high){t.value=S[a][b];return toast(`Enter ${name} from ${fmt(low)} to ${fmt(high)}${unit}.`)}
    // Kcal is the weekly average when rest days pay: what they are left with has the same lowest number
    if(t.dataset.set==='targets.kcal'&&restTooLow(S.targets.trainFrom,daysShared(),trainExtra(),n)){t.value=S[a][b];return toast(REST_LOW_KCAL)}
  }
  const was=S[a][b];
  S[a][b]=t.dataset.bool?t.value==='1':t.dataset.str?t.value.trim():num(t.value);
  const T=S.targets,typedKcal=a==='targets'&&b==='kcal';
  if(typedKcal&&T.trainKcal)T.trainKcal=Math.max(0,T.trainKcal+T.kcal-was); // training days keep their gap
  // typed calories: carbs make up the rest. The same for protein or fat typed with a goal
  const fill=a==='targets'&&T.mode!=='pct'&&(typedKcal||(b==='p'||b==='f')&&T.goal!=='custom');
  if(fill)T.c=Math.max(0,r0((T.kcal-T.p*4-T.f*9)/4));
  save();
  if(typedKcal&&T.goal!=='custom'){setGoal('custom');if(T.mode==='pct')applyPct();save();render();return}
  if(a==='targets'){
    if(T.mode==='pct'){applyPct();save()}
    else if(fill){const c=$('[data-set="targets.c"]');if(c)c.value=T.c}
    const n=$('#macronote');if(n)n.textContent=targetNote();paintTrain()}
  refreshLead();
});
/* what was typed and waits to be saved (saveSoon): on leaving the field, and on leaving the app, before what is made from the saved data */
document.addEventListener('focusout',saveTyped);
document.addEventListener('focusout',()=>{if(drawLate)setTimeout(()=>{if(drawLate)drawOther()},300)}); // after the tap that left the field
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveTyped();clearTimeout(snapT);if(!late)snapshot().catch(()=>{});sendPack();writeHealth();dailyCopy(true)}else addWaiting()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){openAgain();rollDay();askHealth();checkCloud();askOpenScores();liveTick()}});
/* the data did not open, such as on a phone not unlocked yet: it is read again by itself, on return and while it is looked at */
function openAgain(){if(unopened&&!newer&&!document.hidden){load();if(!unopened)opened()}}
setInterval(openAgain,2000);
setInterval(()=>{if(cloud&&cloud.waiting&&!document.hidden)checkCloud()},5000); // until iCloud says it is uploaded
if(window.addEventListener)for(const type of ['pageshow','focus'])window.addEventListener(type,rollDay);
/* a press that is still down needs the button it began on. What waited comes in after the tap it makes */
document.addEventListener('pointerdown',()=>{pressing=true},true);
const released=()=>{if(!pressing)return;pressing=false;if(late||drawWaits)setTimeout(()=>{if(late)otherSaved();if(drawWaits)drawOther()},100)};
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,released,true);
if(window.addEventListener){ // another window saved. One that slept meanwhile looks when it is shown again
  window.addEventListener('storage',ev=>{if(ev.key===LS)otherSaved()});
  for(const type of ['pageshow','focus'])window.addEventListener(type,otherSaved);
  window.addEventListener('blur',released); // let go outside the window
}
setInterval(rollDay,1000); // while the app is open
setInterval(liveTick,30000);
document.addEventListener('visibilitychange',()=>{noWake=false;restPaint()});
document.addEventListener('visibilitychange',torHidden);
if(window.matchMedia)window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{if($('#tortile'))render()}); // Tor stands still, or moves again. No other screen changes
setInterval(restPaint,250);
setInterval(healthTick,3000);

/* ---------- text size ---------- */
// The iPhone's text size. #textsize is drawn in the phone's body style: 17 px at the usual setting, more or less with
// it. The six sizes of page/style.css grow with it, up to 1.2 times, and never get smaller. A chart places its words
// by `grow`. Only an iPhone: the wider screens are not drawn for larger text
let grow=1;
function readTextSize(){
  const px=parseFloat(getComputedStyle($('#textsize')).fontSize);
  const next=Math.round(clamp(px/17||1,1,1.2)*100)/100;
  if(next===grow)return false;
  grow=next;document.documentElement.style.setProperty('--grow',grow);document.documentElement.classList.toggle('grown',grow>1);
  return true;
}
// a chart on a narrow phone keeps its words at their size (page/style-last.css)
const chartGrow=()=>window.innerWidth<360?1:grow;
// Marks a day are `col` wide each: a date under every 7th, or every 14th where two larger ones would touch
const dayStep=col=>grow>1&&col*7<74?14:7;
if(/iPhone/.test(navigator.userAgent)){
  readTextSize();
  // the setting can change while the app is open. Only a chart is drawn again: the rest follows by itself
  if('ResizeObserver' in window)new ResizeObserver(()=>{if(readTextSize()&&$('#app .chart'))render()}).observe($('#textsize'));
}
const textBefore=textBeforeUpdate();
if(window.fuelCloud)try{cloud={uploaded:window.fuelCloud.last()}}catch(e){cloud={}} // before the first draw: Today's reminder looks at it
load();knowHealth();const updateKept=keepBeforeUpdate(textBefore);rest=restLoad();render();
window.fuelArrived=()=>{addWaiting();if(onHealthPage())showAdded()}; // the app calls it while the page is open. Apple's scores show there
window.fuelHealthRead=healthArrived; // and this when a Health read is done
window.fuelHealthKinds=kindsArrived; // and the kinds of workouts saved before one had its kind
window.fuelAppleShared=appleShared; // and this when the file with Apple's scores is shared
window.fuelScores=scoresArrived; // the scores it was asked for
window.fuelScoresChanged=askOpenScores; // new body readings are on the phone
window.fuelOpen=t=>{if(!sheetOpen())A.tab({t})}; // a tap on a widget. A sheet stays open: it may hold typed text
window.fuelBody=bodyArrived; // one day of Today
window.fuelBodyWeek=bodyWeekArrived; // its week view
window.fuelBodyReading=readingArrived; // one health reading's page
window.fuelBodyMoved=movedArrived; // what moved it, on that page and on Sleep
window.fuelBodyLoad=loadArrived; // a day's Load page
window.fuelBodyWorkout=workoutArrived; // one walk's or workout's
window.fuelBodySleep=sleepArrived; // the Sleep page
window.fuelBodyAge=ageArrived; // body age of this week
window.fuelBodyAgeLevel=ageLevelArrived; // the level of body age, to save
window.fuelHealthWritten=healthWritten; // and this after a write
window.fuelCloudStatus=cloudArrived; // and this about the copy in iCloud Drive
window.fuelClosing=leaveCopy; // and this as it leaves the screen
checkCloud();
offerSnapshot();addWaiting();sendPack();askHealth();writeHealth(true);askBody();
if('ResizeObserver' in window)new ResizeObserver(()=>document.documentElement.style.setProperty('--bar',$('#bar').offsetHeight+'px')).observe($('#bar'));
if('ResizeObserver' in window)new ResizeObserver(()=>document.documentElement.style.setProperty('--rest',$('#rest').offsetHeight+8+'px')).observe($('#rest'));
let torWidth=window.innerWidth; // a turned iPad or a resized window. Not a Safari bar that comes and goes
if(window.addEventListener)window.addEventListener('resize',()=>{if(window.innerWidth!==torWidth){torWidth=window.innerWidth;torFit()}});
if(window.addEventListener)window.addEventListener('resize',()=>{if(ui.tab==='progress'&&!ui.span&&chartWidth()!==chartW||ui.span&&chartWidth()-4!==chartW||ui.tab==='today'&&!ui.span&&(ui.ready||ui.card&&(isReading(ui.card.id)||['sleep','load','workout'].includes(ui.card.id)))&&pageChartWidth()!==chartW)render()}); // the chart is drawn at its real width
(navigator.storage&&navigator.storage.persist?navigator.storage.persist().catch(()=>{}):Promise.resolve()).then(()=>updateKept).then(snapInfo);
function opened(){ // the data opened after all: what the start does with it
  knowHealth();rest=restLoad();render();offerSnapshot();addWaiting();sendPack();askHealth();writeHealth(true);askBody();
}
function offerSnapshot(){ // after the data opens: an empty phone, or one whose data was damaged, is offered a snapshot
  if(unopened)return;
  let offered='';try{offered=store().getItem(BAD_OFFER)||''}catch(e){}
  if(!fresh&&!offered||typeof indexedDB==='undefined')return; // with no IndexedDB there are no snapshots
  looking=true;
  snapList().then(sn=>{const rec=offered?sn.find(x=>x.k===offered):!hasData()&&sn[0];if(rec){ui.recover=rec;if((ui.tab==='today'||ui.tab==='foods')&&!document.body.classList.contains('sheet'))showAdded()}})
    .catch(()=>{}).then(()=>{looking=false;addWaiting()});
}
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
