'use strict';
/* Settings, and what stands behind it: goals and targets, snapshots, the backup file, the copy in iCloud Drive,
   programs, old data, replace and erase. */

/* ---------- snapshots ---------- */
/* snapshots: rolling copies in IndexedDB, one per day plus one before each erase, import or restore. The one before a first
   read of Apple Health, which also follows an import, is counted apart, so it never pushes out a copy of your own data */
const SNAP_AUTO=7,SNAP_PRE=3,SNAP_HEALTH=3,HEALTH_COPY='before Apple Health';
const hasData=()=>Object.keys(S.log).some(k=>entries(k).length)||Object.keys(S.weights).length>0||Object.keys(S.mornings).length>0||Object.keys(S.health).length>0||Object.keys(S.body).length>0||Object.keys(S.workouts).length>0||Object.keys(blocks()).length>0;
function idb(mode,fn,name='fuel',store='snaps'){
  return new Promise((res,rej)=>{
    let rq;try{rq=indexedDB.open(name,1)}catch(e){return rej(e)}
    rq.onupgradeneeded=()=>rq.result.createObjectStore(store,{keyPath:'k'});
    rq.onerror=()=>rej(rq.error);
    rq.onsuccess=()=>{const db=rq.result;let out;
      try{const tx=db.transaction(store,mode);out=fn(tx.objectStore(store));tx.oncomplete=()=>{db.close();res(out&&out.result)};tx.onerror=tx.onabort=()=>{db.close();rej(tx.error)}}
      catch(e){db.close();rej(e)}};
  });
}
const snapList=async()=>((await idb('readonly',st=>st.getAll()))||[]).filter(x=>!x.k.startsWith('try-')).sort((a,b)=>b.t-a.t);
const snapRec=(k,why)=>({k,t:Date.now(),why,days:Object.keys(S.log).filter(k=>entries(k).length).length,data:JSON.stringify(S)});
const snapPut=rec=>idb('readwrite',st=>st.put(rec));
const autoBefore=(sn,day)=>sn.find(x=>x.k.startsWith('auto-')&&x.k.slice(5)<=day); // sn newest first
let held=''; // a safety copy kept but not yet certain: no clean-up counts it, so it pushes nothing out
async function prune(){
  const unread=bad,all=(await snapList()).filter(x=>x.k!==held),drop=unread?all.filter(x=>x.k.startsWith('new-')).slice(SNAP_AUTO)
    :all.filter(x=>x.why&&!isUpdate(x)&&x.why!==HEALTH_COPY).slice(SNAP_PRE).concat(all.filter(x=>x.why===HEALTH_COPY).slice(SNAP_HEALTH),all.filter(x=>!x.why).slice(SNAP_AUTO),all.filter(isUpdate).slice(SNAP_UPDATE));
  // the newest automatic snapshot from before unreadable data is the way back to the old log: no clean-up takes it
  const back=[badSince,badDay].filter(Boolean).map(d=>autoBefore(all,d)),out=drop.filter(x=>!back.includes(x));
  if(out.length)await idb('readwrite',st=>{out.forEach(x=>st.delete(x.k))});
}
/* the automatic one: one a day, written again after each save. The clean-up and the list load every copy in full, so
   they run only when the day's first one is made. After that the list only gets the new text of today's */
async function snapshot(){
  if(unopened||!hasData())return;
  // unreadable data makes the older snapshots the way back: while its notice is open, and for the rest of that day,
  // automatic ones go under their own name, and only those are cleaned up while the notice is open
  const rec=snapRec((bad||badDay===today()?'new-':'auto-')+today(),'');
  const had=await idb('readwrite',st=>{const key=st.getKey(rec.k);st.put(rec);return key});
  if(had===undefined)await prune();
  if(had===undefined||!ui.snaps)return snapInfo();
  ui.snaps=[rec,...ui.snaps.filter(x=>x.k!==rec.k)];
  drawSnaps();
}
/* the safety copy before an erase, import or restore. It waits under 'try-', where it is not listed and pushes
   no older copy out, until the replace is confirmed. A copy left by closing the app goes with the next one. */
async function takeCopy(why){
  const rec=snapRec('try-'+Date.now(),why);
  await idb('readwrite',st=>{st.delete(IDBKeyRange.bound('try-','try-\uffff'));st.put(rec)});
  return rec;
}
async function keepCopy(rec){
  held='pre-'+rec.t;
  await idb('readwrite',st=>{st.delete(rec.k);st.put({...rec,k:held})});
}
/* the first open after an update keeps the stored text as it was before this version touched it, letter for letter,
   with the snapshots. Publishing the site fills BUILD in (.github/workflows/site.sh). It is empty in the iPhone app,
   which keeps its data in files, so no copy is made there. The app gives its own version in window.fuelApp. OPENED is the version that
   last opened on this phone: it is written only once the copy is safe, so a copy that failed is tried again */
const OPENED='fuel.opened', SNAP_UPDATE=5;
const isUpdate=x=>x.k.startsWith('update-');
const updateWhy=()=>'before the update to version '+BUILD.version;
let noUpdateCopy=false;
function textBeforeUpdate(){ // null when this version has opened here before, or there is no data yet
  try{return BUILD.version&&localStorage.getItem(OPENED)!==BUILD.version?localStorage.getItem(LS):null}catch(e){return null}
}
async function keepBeforeUpdate(text){ // called right after load(), while S still holds what text says
  if(!BUILD.version||unopened||bad&&bad.text===text)return; // text that cannot be read is kept aside by load()
  try{
    if(text!==null){
      const rec={...snapRec('update-'+Date.now(),updateWhy()),data:text};
      const same=(await snapList()).filter(x=>isUpdate(x)&&x.data===text); // the same data again pushes no older copy out
      await idb('readwrite',st=>{same.forEach(x=>st.delete(x.k));st.put(rec)});
    }
    localStorage.setItem(OPENED,BUILD.version);
    await prune();
  }catch(e){noUpdateCopy=true}
}
function buildSec(){
  const app=window.fuelApp; // apple/Phone/PageView.swift. Build 0 was put on the phone from the Mac, and has no until
  const ends=app&&app.until&&today()>=app.warnFrom; // the last 14 days of a TestFlight build
  if(app)return `<div class="sec">${sech('This app')}<div class="card list">
    <div class="row"><span class="nm">Version ${esc(app.version)}<small>Build ${esc(app.build)}${app.build==='0'?', installed from the Mac':''}${app.until?ends?`<br><span class="chip sun">Stops opening after ${shortDate(app.until)}</span><br>Update mTOR in TestFlight. If no update is there, run the TestFlight workflow on GitHub.`:`<br>This build works until ${shortDate(app.until)}`:''}</small></span></div>
  </div></div>`;
  if(!BUILD.version)return '';
  const when=new Date(BUILD.published).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  const kept=(ui.snaps||[]).some(x=>isUpdate(x)&&x.why===updateWhy());
  return `<div class="sec">${sech('This app')}<div class="card list">
    <div class="row"><span class="nm">Version ${BUILD.version}<small>Published ${when}</small></span></div>
    ${kept?'<button class="row" data-a="snaps"><span class="nm">Data from before this update<small>A safety copy is on this phone</small></span><span class="k act">Restore</span></button>'
      :noUpdateCopy?'<button class="row" data-a="export"><span class="nm">No safety copy could be made<small>Save a backup file instead</small></span><span class="k act">Back up now</span></button>':''}
  </div></div>`;
}
const dropCopy=rec=>idb('readwrite',st=>st.delete(rec.k)).catch(()=>{});
const drawSnaps=()=>{const el=$('#snapinfo');if(el)el.innerHTML=snapKv()};
async function snapInfo(){
  try{ui.snaps=await snapList()}catch(e){ui.snaps=null}
  try{ui.persisted=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted():null}catch(e){ui.persisted=null}
  drawSnaps();
  const app=$('#buildsec');if(app)app.innerHTML=buildSec(); // Settings can be open before the safety copy is done
}
const snapWhen=x=>shortDate(ymd(new Date(x.t)))+', '+new Date(x.t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
/* the notice ends without a restore: what is on screen is saved, and the snapshots are still pointed to. With
   nothing logged, Today keeps offering one from before the damage, over reloads and after something is logged,
   until it is dismissed or the data is replaced. BAD_OFFER holds its name: later ones hold only the new data */
function dropOffer(){ui.recover=null;try{store().removeItem(BAD_OFFER)}catch(e){}}
async function endBad(){
  looking=true; // until the offer is decided: the watch's entries would count as data and end it
  closeBad();save();markBadDays();render(); // marked again: the small text just saved may have made the room
  let sn=[];try{sn=await snapList()}catch(e){}
  const offer=!hasData()&&(autoBefore(sn,badDay)||sn.find(x=>!x.k.startsWith('new-')));
  if(offer){ui.recover=offer;try{store().setItem(BAD_OFFER,offer.k)}catch(e){}render()}
  looking=false;addWaiting();
  toast(offer||!sn.length?'File saved':'File saved. Snapshots are on the Backup screen.');
}
function restoreSnap(rec){
  const next=readData(rec.data);if(!next)return toast(BAD_FILE);
  askReplace({next,older:true,why:'before restore',title:'Restore a snapshot',micro:'Snapshot from '+snapWhen(rec),
    msg:()=>'Restored snapshot from '+snapWhen(rec),after:()=>ui.recover=null});
}

/* ---------- file checks ---------- */
/* a file or snapshot is used only if every part of it has the shape the app writes. Older backups may lack
   whole sections, and saved meals and entries may name a food that has since been deleted: both are fine */
const BAD_FILE='This file cannot be used. Nothing was changed.';
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const isNum=x=>typeof x==='number'&&isFinite(x);
const isStr=x=>typeof x==='string';
const isId=x=>isStr(x)&&/^[a-z0-9]+$/i.test(x); // ids are written into HTML: letters and digits only, as uid() makes them
const opt=(x,ok)=>x===undefined||ok(x);
const list=(x,ok)=>Array.isArray(x)&&x.every(ok);
const dated=(x,ok)=>isObj(x)&&Object.entries(x).every(([k,v])=>/^\d{4,6}-\d{2}-\d{2}$/.test(k)&&ok(v));
const okMacros=x=>isNum(x.kcal)&&isNum(x.p)&&isNum(x.c)&&isNum(x.f);
const okItem=i=>isObj(i)&&isId(i.foodId)&&isNum(i.g);
const okFood=x=>isObj(x)&&isId(x.id)&&isStr(x.name)&&okMacros(x)
  &&(x.serving==null||isObj(x.serving)&&isStr(x.serving.label)&&isNum(x.serving.g))
  &&opt(x.recipe,r=>isObj(r)&&list(r.items,okItem)&&opt(r.yield,isNum)&&opt(r.portions,isNum));
const okEntry=e=>isObj(e)&&SLOTS.includes(e.slot)&&isId(e.foodId)&&isStr(e.name)&&isNum(e.g)&&okMacros(e)&&opt(e.group,isStr)&&opt(e.amt,isStr)&&opt(e.at,isNum)&&opt(e.copied,isBool);
const okAim=x=>isObj(x)&&okMacros(x)&&opt(x.train,t=>isObj(t)&&isNum(t.kcal)&&isNum(t.c))&&opt(x.pct,okPace)&&opt(x.over,isNum); // a day's targets (targetHistory)
const okDay=d=>isObj(d)&&list(d.entries,e=>okEntry(e)&&isId(e.id))&&opt(d.complete,x=>typeof x==='boolean')&&opt(d.skip,x=>list(x,isStr))&&opt(d.train,x=>typeof x==='boolean');
// a morning note. A question with no answer has no field: null, 0 or a word is a damaged file
const okMorning=m=>isObj(m)&&isNum(m.at)&&opt(m.rested,x=>[1,2,3,4,5].includes(x))&&opt(m.drinks,isBool)&&opt(m.ill,isBool);
/* The level of body age (docs/body.md): his own fixed VO2 max, which the app works out from a Whoop Age, with that age and
   its Sunday. It is a setting, so the backup file, the copy in iCloud Drive and every snapshot hold it. It is never in the code */
const okAgeLevel=l=>isObj(l)&&isNum(l.vo2max)&&l.vo2max>0&&isNum(l.whoopAge)&&isDay(l.day)&&opt(l.read,isNum)&&opt(l.set,isDay);
/* the app's answer to fuelHealth.bodyAgeLevel. Only a level is saved: with `why` in its place the one from before stays.
   With it go the day it was typed, the age the watch's own VO2 max gave, and the levels before it, for Undo */
function ageLevelArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(unopened)return;
  if(!r||!r.ok||!okAgeLevel(r.level))return ageRefused(r);
  const {vo2max,day,whoopAge,read}=r.level,had=S.settings.ageLevel;
  // the same age of the same week again is the level already here: it gives Undo nothing new to go back to
  const before=had&&had.whoopAge===whoopAge&&had.day===day?had.before:had;
  S.settings.ageLevel={vo2max,day,whoopAge,...(isNum(read)?{read}:{}),set:today(),...(before?{before}:{})};
  save();ageLevelSet();
}
function okData(j){
  const d=seed(); // targets, profile, settings and meta: each known field has the type a new phone gives it
  const choice={unit:['lb','kg'],sex:['m','f'],mode:['g','pct'],goal:GOALS.map(x=>x[0])}; // and these, one of the app's own values
  return isObj(j)&&opt(j.v,v=>isCount(v)&&v<=DATA_VERSION)&&list(j.foods,okFood)&&dated(j.log,okDay)
    &&opt(j.meals,a=>list(a,m=>isObj(m)&&isId(m.id)&&isStr(m.name)&&list(m.items,okItem)))
    &&opt(j.days,a=>list(a,x=>isObj(x)&&isId(x.id)&&isStr(x.name)&&list(x.entries,okEntry)))
    &&opt(j.weights,o=>dated(o,w=>isNum(w)&&w>0))
    &&opt(j.mornings,o=>dated(o,okMorning))
    &&opt(j.health,o=>dated(o,h=>isObj(h)&&opt(h.active,isNum)&&opt(h.resting,isNum)&&opt(h.watchHours,isNum)))
    &&opt(j.weightBy,o=>dated(o,x=>x==='deleted'||isNum(x)))
    &&opt(j.goalDays,o=>dated(o,isStr))
    &&opt(j.targetHistory,o=>dated(o,okAim))
    &&opt(j.usedCorrection,c=>isObj(c)&&isDay(c.day)&&(c.factor===null||isNum(c.factor)))
    &&opt(j.weightTyped,o=>dated(o,x=>x===true))
    &&opt(j.body,o=>dated(o,b=>isObj(b)&&opt(b.fat,isNum)&&opt(b.lean,isNum)))
    &&opt(j.workouts,o=>dated(o,a=>list(a,w=>isObj(w)&&isStr(w.name)&&opt(w.kind,isStr)&&isNum(w.min)&&opt(w.kcal,isNum))))&&opt(j.healthRead,h=>isObj(h)&&isNum(h.at)&&opt(h.first,f=>isObj(f)&&isNum(f.kept)&&list(f.week,r=>isObj(r)&&isDay(r.k)&&isNum(r.before)&&isNum(r.after))))
    &&opt(j.training,okTraining)
    &&opt(j.synced,o=>keyed(o,isNum,isId))&&opt(j.weighed,o=>dated(o,w=>isObj(w)&&isNum(w.at)&&opt(w.was,isNum)&&opt(w.from,isId)))
    &&opt(j.dropBefore,isNum)&&opt(j.erasedAt,isNum)&&opt(j.inHealth,a=>list(a,w=>isObj(w)&&isNum(w.start)&&isNum(w.end)))
    &&['targets','profile','settings','meta'].every(k=>opt(j[k],o=>isObj(o)&&Object.entries(o).every(([f,v])=>
      !d[k].hasOwnProperty(f)||hasKey(COLOUR_PICKS,f)/* any word opens, as the first choice */||(choice[f]?choice[f].includes(v):typeof d[k][f]==='number'?isNum(v):typeof v===typeof d[k][f]))))
    &&opt(j.settings,s=>opt(s.ageLevel,okAgeLevel))
    &&opt(j.profile,p=>opt(p.birth,x=>x===''||isDay(x)))
    &&opt(j.targets,t=>opt(t.trainOn,x=>typeof x==='boolean')&&opt(t.trainKcal,isNum)&&opt(t.trainFrom,x=>TRAIN_FROM.some(a=>a[0]===x))&&opt(t.trainDays,x=>isNum(x)&&x>=1&&x<=7)&&opt(t.trainDaysOwn,x=>typeof x==='boolean')&&opt(t.trainPlan,x=>isObj(x)&&isDay(x.week)&&(x.days===null||isNum(x.days))&&opt(x.open,o=>typeof o==='boolean'))&&opt(t.atGoal,x=>AT_GOAL.some(a=>a[0]===x))&&Object.keys(PACE).every(g=>opt(t[g+'Pct'],okPace)))
    &&opt(j.goalReached,r=>isObj(r)&&['lose','bulk'].includes(r.from)&&isNum(r.kg)&&isDay(r.day)&&['seen','keep','switched'].every(f=>opt(r[f],x=>typeof x==='boolean')));
}
function readData(text){ // the data in a backup or snapshot, or null if any part of it is damaged
  try{const j=JSON.parse(text);if(okData(j)){delete j.format;delete j.version;delete j.app;normalize(j);return j}}catch(e){} // those three are about the file
  return null;
}

/* ---------- programs ---------- */
/* training. Each block has its own program and its own logs (docs/training-data.md). The app ships with no program.
   S.training is there only once a program has been loaded, so an older backup has none */
const BAD_PROGRAM='This is not a training program file. Nothing was changed.';
const RULE_KINDS=['double','every-set','fixed-reps','reps'];
const newLogs=()=>({cycle:0,sets:[],times:{},cuts:{},cutFor:{},skips:{},swaps:{},order:{},rest:{},steps:{},warmSets:[],warmTicks:{},generalTicks:{},warmCounts:{}});
const blocks=(s=S)=>(s.training&&s.training.blocks)||{};
const hasKey=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isKey=x=>isStr(x)&&/^[a-z0-9][a-z0-9_:-]{0,63}$/i.test(x); // names of blocks, exercises, rules and plans
const isText=x=>isStr(x)&&!!x.trim();
const isBool=x=>typeof x==='boolean';
const isPos=x=>isNum(x)&&x>0;
const isAmount=x=>x===null||isNum(x)&&x>=0; // a load or a rep count, null when it was left blank
const isCount=x=>Number.isInteger(x)&&x>0;
const isIndex=x=>Number.isInteger(x)&&x>=0;
const some=(a,ok)=>list(a,ok)&&a.length>0;
const keyed=(o,ok,key=isKey)=>isObj(o)&&Object.entries(o).every(([k,v])=>key(k)&&ok(v));
function okProgram(p){
  const slot=s=>isObj(s)&&isStr(s.exercise)&&hasKey(p.exercises,s.exercise)&&isStr(s.rule)&&hasKey(p.rules,s.rule)&&isCount(s.sets)&&isText(s.reps)
    &&opt(s.repsLow,isCount)&&opt(s.repsHigh,isCount)&&!(s.repsLow>s.repsHigh)&&opt(s.setReps,a=>some(a,isText))&&opt(s.effort,isStr)&&opt(s.rest,isPos)&&opt(s.step,isPos)
    &&opt(s.warmups,w=>isObj(w)&&[w.min,w.usual,w.max].every(isCount)&&w.min<=w.usual&&w.usual<=w.max)
    &&opt(s.superset,isText)&&opt(s.technique,isStr)&&opt(s.note,isStr)&&opt(s.restText,isStr)&&opt(s.flag,isStr)&&opt(s.minutes,isPos);
  const ramp=r=>keyed(r,a=>some(a,x=>isObj(x)&&isPos(x.percent)&&isText(x.reps)),n=>/^[1-9]$/.test(n))&&Object.entries(r).every(([n,a])=>a.length===+n);
  const known=k=>hasKey(p.exercises,k);
  const exercise=x=>isObj(x)&&isText(x.name)&&opt(x.muscles,a=>list(a,isText))&&opt(x.equipment,isStr)&&opt(x.rank,isNum)&&opt(x.cue,isStr)&&opt(x.drawing,isStr)
    &&opt(x.rankNote,isStr)&&opt(x.standsFor,isStr)&&opt(x.inProgram,isBool)&&opt(x.swap,isBool)&&opt(x.rest,isPos)&&opt(x.volume,v=>keyed(v,isPos,isText));
  const past=h=>isObj(h)&&opt(h.label,isStr)&&some(h.sets,x=>isObj(x)&&opt(x.load,isAmount)&&opt(x.reps,isAmount));
  const volume=v=>isObj(v)&&[v.cycleDays,v.target,v.low,v.high].every(n=>opt(n,isPos))&&opt(v.muscles,a=>list(a,isText));
  return isObj(p)&&p.format==='fuel-program'&&p.version===1&&isKey(p.block)&&isText(p.name)
    &&(p.mark==null||isText(p.mark)||isNum(p.mark))&&(p.unit==='lb'||p.unit==='kg')
    &&keyed(p.exercises,exercise)
    &&keyed(p.rules,r=>isObj(r)&&RULE_KINDS.includes(r.kind)&&isText(r.text))
    &&keyed(p.plans,days=>some(days,d=>isObj(d)&&isText(d.name)&&opt(d.tag,isStr)&&opt(d.short,isStr)&&opt(d.minutes,isPos)&&opt(d.keptHold,isBool)&&some(d.slots,slot)))
    &&some(p.cycles,c=>isObj(c)&&isStr(c.plan)&&hasKey(p.plans,c.plan)&&opt(c.name,isStr)&&opt(c.note,isStr)&&opt(c.phase,isStr)&&opt(c.hold,isBool))
    // a double rule works from the rep range, so it needs both ends wherever loads can go up
    &&p.cycles.every(c=>p.plans[c.plan].every(d=>(d.keptHold??c.hold)||d.slots.every(s=>p.rules[s.rule].kind!=='double'||s.repsLow&&s.repsHigh)))
    &&opt(p.warmup,w=>isObj(w)&&opt(w.general,a=>list(a,g=>isObj(g)&&isText(g.text)&&opt(g.amount,isStr)&&opt(g.optional,isBool)))&&opt(w.ramp,ramp)
      &&opt(w.roundTo,isPos)&&opt(w.rest,r=>isObj(r)&&opt(r.between,isPos)&&opt(r.last,isPos)))
    &&opt(p.history,h=>keyed(h,past,known))&&opt(p.volume,volume)
    &&opt(p.minuteCap,isPos)&&opt(p.guide,isStr);
}
function readProgram(text){
  try{const p=JSON.parse(text);if(okProgram(p))return p}catch(e){}
  return null;
}
function okTraining(t){
  const at=n=>k=>new RegExp('^\\d+'+'\\|\\d+'.repeat(n-1)+'$').test(k),day=at(2),slot=at(3);
  const orNull=ok=>x=>x===null||ok(x);
  const filled=o=>isObj(o)&&Object.entries(o).every(([f,m])=>['weight','reps'].includes(f)&&isObj(m)&&opt(m.at,isNum)&&opt(m.wasAt,isNum)&&opt(m.from,isId)&&opt(m.was,orNull(isNum)));
  const set=x=>isObj(x)&&isKey(x.block)&&isIndex(x.cycle)&&isIndex(x.day)&&isIndex(x.slot)&&isIndex(x.set)&&isKey(x.exercise)&&isStr(x.name)
    &&orNull(isNum)(x.weight)&&orNull(isNum)(x.reps)&&isBool(x.done)&&orNull(isDate)(x.date)&&opt(x.at,isNum)&&opt(x.off,isNum)&&opt(x.typed,isNum)&&opt(x.filled,filled);
  const isDate=d=>isStr(d)&&/^\d{4}-\d{2}-\d{2}$/.test(d);
  const unfit=x=>isObj(x)&&[x.cycle,x.day,x.slot,x.set].every(isIndex)&&isStr(x.exercise)
    &&orNull(isNum)(x.weight)&&orNull(isNum)(x.reps)&&isBool(x.done)&&orNull(isDate)(x.date);
  const warmSet=x=>isObj(x)&&[x.cycle,x.day,x.slot,x.set].every(isIndex)&&isKey(x.exercise)&&orNull(isNum)(x.weight)&&orNull(isNum)(x.reps)
    &&isBool(x.done)&&[x.at,x.weightAt,x.repsAt].every(n=>opt(n,isNum))&&opt(x.from,o=>isObj(o)&&Object.values(o).every(isId))&&opt(x.filled,filled);
  // a question with no answer has no field: null, 0 or a word is a damaged file
  const felt=x=>isObj(x)&&opt(x.effort,isEffort)&&opt(x.caffeine,isBool)&&opt(x.effortAt,isNum)&&opt(x.caffeineAt,isNum)&&opt(x.from,o=>isObj(o)&&Object.values(o).every(isId));
  const block=b=>isObj(b)&&okProgram(b.program)&&opt(b.cycle,isIndex)&&opt(b.sets,a=>list(a,set))&&opt(b.unfit,a=>list(a,unfit))
    &&opt(b.times,o=>keyed(o,v=>isObj(v)&&isNum(v.start)&&isNum(v.end)&&opt(v.offset,isNum),day))&&opt(b.felt,o=>keyed(o,felt,day))&&opt(b.cuts,o=>keyed(o,isCount,slot))&&opt(b.cutFor,o=>keyed(o,isKey,slot))&&opt(b.skips,o=>keyed(o,isBool,slot))&&opt(b.skipFrom,o=>keyed(o,isId,slot))&&opt(b.saved,o=>keyed(o,isId,day))&&opt(b.swaps,o=>keyed(o,isKey,slot))&&opt(b.swapFrom,o=>keyed(o,v=>isObj(v)&&isKey(v.was)&&isKey(v.to),slot))
    &&opt(b.order,o=>keyed(o,a=>list(a,isIndex),day))&&opt(b.rest,o=>keyed(o,isPos))&&opt(b.steps,o=>keyed(o,isNum))
    &&opt(b.warmSets,a=>list(a,warmSet))&&opt(b.warmTicks,o=>keyed(o,a=>list(a,isBool),slot))&&opt(b.generalTicks,o=>keyed(o,a=>list(a,isBool),day))&&opt(b.warmCounts,o=>keyed(o,isIndex,slot));
  return isObj(t)&&keyed(t.blocks,block)&&Object.entries(t.blocks).every(([id,b])=>b.program.block===id&&(b.sets||[]).every(x=>x.block===id))
    &&opt(t.notes,o=>keyed(o,isStr))
    &&(Object.keys(t.blocks).length?isStr(t.current)&&hasKey(t.blocks,t.current):t.current===null); // blocks mean one is current
}
/* the same block loaded again: a day of b he finished, or started and left, stays as he did it. So its sets are still
   judged by the plan they were done under, and it stays done (docs/training-data.md). A day not started, and the one he
   is in the middle of, take the new program p. The kept days go in as plans of their own, with what they name */
function keepDays(b,p){
  const out=JSON.parse(JSON.stringify(p)),old=b.program;
  const other=(name,n)=>name.slice(0,60)+':'+n; // a name is 64 characters at most
  const carry=id=>{if(id&&!hasKey(out.exercises,id)&&hasKey(old.exercises,id))out.exercises[id]={...old.exercises[id],swap:false}};
  const rule=name=>{ // the name, in the new program, of a rule of the old kind
    const kind=old.rules[name].kind;let as=name;
    for(let n=2;hasKey(out.rules,as)&&out.rules[as].kind!==kind;n++)as=other(name,n);
    if(!hasKey(out.rules,as))out.rules[as]={...old.rules[name]};
    return as;
  };
  out.cycles.forEach((cycle,c)=>{
    const was=old.cycles[c];if(!was)return;
    const days=old.plans[was.plan],now=p.plans[cycle.plan];
    const ticked=days.map((_,d)=>b.sets.filter(x=>x.done&&x.cycle===c&&x.day===d));
    const keep=days.map((_,d)=>trDone(b,c,d)||ticked[d].length>0&&Date.now()-trLastTick(b,c,d,ticked[d])>SAME_WORKOUT);
    const started=days.map((_,d)=>keep[d]||ticked[d].length>0);
    if(!started.includes(true))return;
    /* a started day is the new program's day of the same name, else the renamed one at its place: never one with the name
       of another old day, which is still to do. So no day is offered twice or left out. The other places take the days
       left, in the new order */
    const mine=[],used=new Set(),claim=(d,i)=>{if(started[d]&&mine[d]===undefined&&now[i]&&!used.has(i)){mine[d]=i;used.add(i)}};
    days.forEach((x,d)=>{if(now[d]&&now[d].name===x.name)claim(d,d)});
    days.forEach((x,d)=>now.forEach((y,i)=>{if(y.name===x.name)claim(d,i)}));
    days.forEach((_,d)=>{if(now[d]&&!days.some(x=>x.name===now[d].name))claim(d,d)});
    const asDone=d=>{
      const day=JSON.parse(JSON.stringify(days[d])),held=!!(days[d].keptHold??was.hold);
      if(held===!!cycle.hold)delete day.keptHold;else day.keptHold=held;
      day.slots.forEach((x,s)=>{carry(x.exercise);carry(b.swaps[trKey(c,d,s)]);x.rule=rule(x.rule);
        if(x.step&&old.unit!==p.unit)x.step=inUnit(p.unit,toKg(old.unit,x.step))});
      return day;
    };
    const left=now.filter((_,i)=>!used.has(i)),mixed=[],last=started.lastIndexOf(true);
    for(let d=0;d<=last||left.length;d++){
      // a day is known by its place, so with too few days left, an old one holds a place before a started day
      if(keep[d])mixed.push(asDone(d));
      else if(mine[d]!==undefined)mixed.push(now[mine[d]]);
      else mixed.push(left.shift()||asDone(d));
    }
    if(JSON.stringify(mixed)!==JSON.stringify(now)){
      let name='kept:'+(c+1);
      for(let n=2;hasKey(out.plans,name);n++)name=other('kept:'+(c+1),n);
      out.plans[name]=mixed;cycle.plan=name;
    }
  });
  return out;
}
/* a new block is added; the same block again gets the new program. Its logs are never touched. The loaded block becomes
   current when there is none, or when the current one is finished and this one is not (trFinished) */
function addProgram(p){
  const old=hasKey(blocks(),p.block);
  undoable((old?'Program updated: ':'Block added: ')+p.name,()=>{
    const T=S.training||(S.training={current:null,blocks:{}});
    if(old)T.blocks[p.block].program=keepDays(T.blocks[p.block],p);else T.blocks[p.block]={program:p,...newLogs()};
    if(!T.current||trFinished(T.blocks[T.current])&&!trFinished(T.blocks[p.block]))T.current=p.block;
  });
  addWaiting(); // entries that waited for this program
}

/* ---------- replace ---------- */
/* replacing everything (import, restore, erase): check, show what changes, take a safety copy, then ask */
const COUNTS=[
  ['Food days',s=>Object.values(s.log).filter(d=>d&&d.entries&&d.entries.length).length], // this phone's data was never checked
  ['Food entries',s=>Object.values(s.log).reduce((n,d)=>n+(d&&d.entries?d.entries.length:0),0)],
  ['Weigh-ins',s=>Object.keys(s.weights).length],
  ['Foods',s=>s.foods.length,false,'starter food'],
  ['Saved meals',s=>s.meals.length,false,'starter meal'],
  ['Health days',s=>Object.keys(s.health).length],
  ['Body days',s=>Object.values(s.body).filter(b=>b&&(b.fat!=null||b.lean!=null)).length],
  // shown only when one side has any
  ['Training blocks',s=>Object.keys(blocks(s)).length,true],
  ['Training sets',s=>Object.values(blocks(s)).reduce((n,b)=>n+((b&&b.sets)||[]).length+((b&&b.unfit)||[]).length,0),true]
];
/* rep: the replace waiting for a tap. copy: 'taking', 'saved', 'failed', or 'none' on a phone with nothing of its own */
let rep=null;
/* what an erase or restore does to Apple Health. The next write takes out what is no longer here (HealthWrite.swift), except
   workouts the watch wrote. The next read brings Health's own numbers in:
   after an erase it knows of no earlier read or burn, so it goes back HEALTH_FIRST days (askHealth). Nothing to say without a connection */
function healthAfter(o){
  if(!inApp()||!healthOn()||!(o.erase||o.older))return '';
  const w=writeSet(),gone=!w||w.off?'':o.erase?'This also removes the food, weights and workouts this iPhone wrote to Apple Health. '
    :'This also removes what this iPhone wrote to Apple Health, if it is not in this copy. ';
  return `<p class="note">${gone}Health’s own weight and burn${o.erase?' of the last '+HEALTH_FIRST+' days':''} come back while Health is connected.</p>`;
}
function askReplace(o){
  if(unopened)return; // Import, Restore and Erase all come through here: data that did not open is never replaced
  if(!o.erase&&S.training&&!o.next.training)o.next.training=S.training; // a backup from before training leaves it in place
  if(!o.erase&&S.settings.ageLevel&&!o.next.settings.ageLevel)o.next.settings.ageLevel=S.settings.ageLevel; // and one from before the level of body age
  if(!o.erase&&S.profile.birth&&o.next.profile.birth===undefined)o.next.profile.birth=S.profile.birth; // or before the birth date
  // after an erase the foods and meals left are not one's own but those every phone starts with, so they are named
  const table=()=>countsTable(['On this phone','After'],COUNTS.filter(([,n,rare])=>!rare||n(S)||n(o.next)).map(([l,n,,starter])=>[l,n(S),o.erase&&starter?plural(n(o.next),starter):n(o.next)]));
  sheet(o.title,`<div class="stack">${o.body||table()+(o.note?`<p class="note">${o.note}</p>`:'')+healthAfter(o)}<div class="stack" id="repfoot"></div></div>`,o.micro);
  const r=rep={...o,copy:hasOwn()?'taking':'none',rec:null,backed:false,busy:false};
  drawReplace();
  if(r.copy==='taking')takeCopy(r.why).then(rec=>{
    if(rep!==r)return dropCopy(rec); // cancelled while it was being taken
    r.rec=rec;r.copy='saved';drawReplace();
  },()=>{if(rep===r){r.copy='failed';drawReplace()}});
}
const canReplace=r=>r.copy==='saved'||r.copy==='none'||(r.copy==='failed'&&r.backed);
function drawReplace(){
  const r=rep,el=$('#repfoot');if(!r||!el)return;
  const off=!canReplace(r),fill=off&&r.copy==='failed'?'':r.erase?' sun':' pri'; // one next step: Back up now until it has worked
  const back=r.copy==='failed'?'<button class="btn'+(r.backed?'':' pri')+' full" data-a="export">Back up now</button>':'';
  const ok=`<button class="btn${fill} full" data-a="repOk"${off?' disabled':''}>${r.erase?'Erase all data':r.ok||'Replace my data'}</button>`,cancel='<button class="btn full" data-a="close">Cancel</button>';
  // the lime button is last (docs/look.md): Back up now until it has worked, then the replace. An erase ends with Cancel
  const buttons=r.erase?[back,ok,cancel]:back&&!r.backed?[ok,cancel,back]:[back,cancel,ok];
  el.innerHTML=(r.copy==='saved'?'<p class="ans" role="status">Safety copy saved.</p>':back?'<p class="note bad" role="status">No safety copy could be made. Back up first.</p>':'')+buttons.join('');
}
function dropReplace(){ // the sheet is closing or changing: nothing is replaced, and its safety copy goes
  const r=rep;rep=null;if(r&&r.rec&&!r.busy)dropCopy(r.rec);
}
/* what the new data must still know from the old, for the watch and Apple Health (docs/watch-sync.md, "After a restore").
   was may never have been checked, so nothing in it is taken for granted */
function carryOver(was,r){
  const now=Date.now(),later=(k,...more)=>{const at=Math.max(was[k]||0,S[k]||0,...more);if(at)S[k]=at};
  // dropped or erased on purpose: gone for good. After an erase, so is what the watch was sending again
  later('dropBefore',r.erase&&was.replacedAt||0);
  later('erasedAt',r.erase?now:0);
  if(!r.older)return;
  S.replacedAt=now;delete S.late;
  if(S.training&&S.training===was.training){ // it stayed as it is, so its entries are in. Only food and weights went
    const gone=new Set([...Object.values(was.log).flatMap(d=>(d&&d.entries)||[]),...Object.values(was.weighed||{})].map(x=>x.from));
    S.synced={...Object.fromEntries(Object.entries(was.synced||{}).filter(([id])=>!gone.has(id))),...S.synced};
  }
  keepInHealth(healthTimes(was)); // the list goes along too: the next restore may hold one this data lacks
}
async function doReplace(){
  const r=rep;if(!r||r.busy||!canReplace(r))return;
  r.busy=true;
  let undo=null;
  if(r.before){ // such as keeping a copy of the files. It has to work before anything changes
    let failed=false;
    try{undo=await r.before()}catch(e){failed=true}
    if(rep!==r){if(undo)undo();if(r.rec)dropCopy(r.rec);return} // cancelled meanwhile
    if(failed){r.busy=false;return toast('No copy of your files could be kept. Nothing was changed.')}
  }
  if(r.rec){
    let kept=true;try{await keepCopy(r.rec)}catch(e){kept=false}
    if(rep!==r){if(undo)undo();await dropCopy(kept?{k:'pre-'+r.rec.t}:r.rec);held='';return} // cancelled meanwhile
    held='';
    if(!kept){if(undo)undo();r.copy='failed';r.rec=null;r.busy=false;return drawReplace()}
    prune().then(snapInfo,()=>{}); // only now may an older copy make room. Called before closeBad(), which changes what goes
  }
  rep=null;
  const back=r.erase||hasOwn()?keep():null;
  const was=S;S=r.next;writeAll=true;if(window.fuelWatch)carryOver(was,r);
  if(save()){closeBad();dropOffer();if(r.erase&&window.fuelWatch)try{window.fuelWatch.erased()}catch(e){}}if(r.after)r.after();closeSheet();render();done(r.msg(),back);
  addWaiting();
}
const ownWork=s=>JSON.stringify([s.foods.map(({id,...f})=>f),s.meals.map(m=>[m.name,m.items.map(i=>[(s.foods.find(f=>f.id===i.foodId)||{}).name,i.g])]),s.days,s.log,s.weights,s.mornings,s.health,s.body,s.workouts,s.targets,s.profile,s.settings,s.training]);
const hasOwn=()=>{try{return ownWork(S)!==ownWork(seed())}catch(e){return true}}; // false only on a phone as a fresh install left it. Broken data counts as its own

/* ---------- the backup file ---------- */
/* One file that brings everything back on an empty phone (docs/training-data.md). version goes up when an older mTOR
   could no longer read the file rightly, and a file from a newer one is refused. Files made before versions have
   neither field. The file is built from the fields mTOR writes, so a sync address that came in from somewhere else
   stays out of it, and so do the original files of old trackers */
const BACKUP_FORMAT='fuel-backup', BACKUP_VERSION=2;
const NEWER_FILE='This backup is from a newer mTOR. Update mTOR, then try again.';
const NOT_MADE='No backup was made: the file did not match this phone. Restore a snapshot, then try again.';
const newerFile=j=>isObj(j)&&j.format===BACKUP_FORMAT&&j.version>BACKUP_VERSION;
const only=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
/* a program file may carry fields of its own, at any depth, and one could hold a sync address. So a program goes into
   the backup with its documented fields only (docs/training-data.md). A new program field has to be added here too */
const fieldsOf=(names,inner={})=>o=>Object.fromEntries(names.split(' ').filter(k=>o[k]!==undefined).map(k=>[k,inner[k]?inner[k](o[k]):o[k]]));
const eachOf=f=>a=>a.map(f), valuesOf=f=>o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f(v)]));
const programFields=fieldsOf('format version block name mark unit exercises rules plans cycles warmup minuteCap history volume guide',{
  exercises:valuesOf(fieldsOf('name muscles equipment rank rankNote standsFor inProgram swap rest volume cue drawing')),
  rules:valuesOf(fieldsOf('kind text')),
  plans:valuesOf(eachOf(fieldsOf('name tag short minutes slots keptHold',{slots:eachOf(fieldsOf(
    'exercise sets reps rule repsLow repsHigh setReps effort rest step warmups superset technique note restText flag minutes',
    {warmups:fieldsOf('min usual max')}))}))),
  cycles:eachOf(fieldsOf('plan name note phase hold')),
  warmup:fieldsOf('general ramp roundTo rest',{general:eachOf(fieldsOf('text amount optional')),
    ramp:valuesOf(eachOf(fieldsOf('percent reps'))),rest:fieldsOf('between last')}),
  history:valuesOf(fieldsOf('label sets',{sets:eachOf(fieldsOf('load reps'))})),
  volume:fieldsOf('cycleDays target low high muscles')});
function backupData(){
  const d=seed(),out={format:BACKUP_FORMAT,version:BACKUP_VERSION,app:'mTOR',...only(S,[...Object.keys(d),'usedCorrection','goalReached','synced','weighed'])};
  out.meta=only(S.meta,Object.keys(d.meta));
  out.profile=only(S.profile,[...Object.keys(d.profile),'birth']); // typed only when Apple Health gives none, so seed() does not name it
  out.settings=only(S.settings,[...Object.keys(d.settings),'ageLevel']); // a new phone has no level, so seed() does not name it
  out.targets=only(S.targets,[...Object.keys(d.targets),...LATER_TARGETS]);
  // half-there records count as nothing on the phone, and Import would refuse the whole file for one
  out.log=Object.fromEntries(Object.entries(S.log).filter(([,x])=>x).map(([k,x])=>[k,x.entries?x:{...x,entries:[]}]));
  out.body=Object.fromEntries(Object.entries(S.body).filter(([,x])=>x));
  out.meals=S.meals.map(m=>m.items?m:{...m,items:[]});
  if(S.training)out.training={current:S.training.current,...only(S.training,['notes']),blocks:Object.fromEntries(Object.entries(blocks()).map(([id,b])=>
    [id,{program:programFields(b.program),...only(b,[...Object.keys(newLogs()),'unfit','skipFrom','swapFrom','saved','felt'])}]))};
  return out;
}
/* the file's text, once it has been read back as Import reads it and has the phone's counts. null when it does not */
function madeBackup(){
  try{
    const text=JSON.stringify(backupData()),back=readData(text);
    if(back&&COUNTS.every(([,n])=>n(back)===n(S))&&same(back.mornings,S.mornings)&&same(back.settings.ageLevel,S.settings.ageLevel)&&back.profile.birth===S.profile.birth)return text; // these have no row of counts
  }catch(e){}
  return null;
}
/* Import backup takes any file mTOR knows: an mTOR backup, older ones too, or a Meso backup of either block */
function openFile(text,file){
  let j=null;try{j=JSON.parse(text)}catch(e){}
  if(newerFile(j))return toast(NEWER_FILE);
  if(j&&okMeso(j))return bringIn([file]); // fills the training of its own block, and nothing else
  const next=readData(text);
  if(!next)return toast(BAD_FILE);
  // a file with no training leaves this phone's (askReplace), and the sheet says so
  const note=next.training?'':j.format!==BACKUP_FORMAT?'This older backup has no training. Your training stays as it is.'
    :S.training?'This backup has no training. Your training stays as it is.':'';
  askReplace({next,note,older:true,why:'before import',title:'Import backup',micro:'Backup',msg:()=>'Backup restored'});
}

/* ---------- the daily copy in iCloud Drive ---------- */
/* The iPhone app sets window.fuelCloud (apple/Phone/bridge.js): the first save of a day sends it the backup file, and so
   does leaving mTOR with something new. The app keeps one file a day in its folder in iCloud Drive (apple/FuelCore
   CloudCopies.swift), and decides there whether to write over it. A browser has none, and nothing here runs there.
   cloud: what the app last said, {day, uploaded, waiting, problem, fewer, kept}, and checked once it has looked in the
   folder. Only an uploaded copy counts */
let cloud=null,cloudT=0,cloudWanted=false,cloudBad='',fewerSaid='';
let cloudStale=true; // the file may hold more than the last one sent. So also as the app opens: the last time it may have been cut short
const CLOUD_PROBLEMS={
  off:'iCloud Drive is off for mTOR. Turn it on in Settings, under your name, then iCloud.',
  full:'Your iCloud storage is full. Free up space in iCloud.',
  unreachable:'iCloud cannot be reached. Try again when the phone is online.',
  unlisted:'iCloud has not listed your copies yet. mTOR tries again when you next leave the app.',
  write:'The file could not be written. mTOR tries again when you next leave the app.',
  upload:'iCloud did not take the upload. Check iCloud Drive in Settings.'};
const FEWER='The newest copy has fewer logged days than the one before. All older copies were kept.';
const KEPT='The newest copy in iCloud Drive has entries this iPhone lacks, so mTOR left it as it was. Import backup can bring them back.';
const cloudFresh=()=>!!(cloud&&cloud.uploaded)&&dayDiff(cloud.uploaded,today())<2;
// an uploaded copy newer than the last Back up now: the one to name where a backup's date is said
const cloudNewer=()=>!!(cloud&&cloud.uploaded)&&(!S.meta.lastBackup||cloud.uploaded>ymd(new Date(S.meta.lastBackup)));
function cloudWarn(m){if(toast.undo)setTimeout(()=>cloudWarn(m),1000);else toast(m)} // it can wait: never over an Undo
const dayAgo=k=>{const n=dayDiff(k,today());return shortDate(k)+', '+(n>0?plural(n,'day')+' ago':'today')};
/* after a save. A moment later, so that a burst of saves makes one copy and the screen is drawn first */
function queueCopy(){if(!window.fuelCloud)return;cloudWanted=cloudStale=true;clearTimeout(cloudT);cloudT=setTimeout(dailyCopy,1000)}
// the answers after which the copy may not have been written. Sending again is harmless: an unchanged one is not rewritten
const NOT_WRITTEN=['off','unreachable','unlisted','write'];
/* leaving: mTOR goes to the background or closes. It does not wait for the first answer about the folder */
function dailyCopy(leaving){
  if(!window.fuelCloud||!(leaving?cloudStale:cloudWanted&&cloud&&cloud.checked))return;
  if(unopened||bad||save.ok===false)return; // only what the file holds
  const day=today();
  if(!leaving&&cloud.day===day){cloudWanted=false;return} // the day has its copy: leaving brings it up to date
  if(cloud.problem==='off')return;
  cloudWanted=cloudStale=false;
  const prev=S.meta.lastBackup;
  S.meta.lastBackup=Date.now(); // in the copy, as in Back up now. The phone's own date stays: no file was shared
  const text=madeBackup();
  S.meta.lastBackup=prev;
  if(text===null){if(cloudBad!==day){cloudBad=day;cloudWarn(NOT_MADE);paintCloud()}return}
  cloudBad='';
  try{window.fuelCloud.copy(day,text)}catch(e){cloudStale=true} // the data is saved either way. Leaving again tries again
}
function leaveCopy(){saveTyped();dailyCopy(true)} // the app calls it too: iOS may stop mTOR before the page hears it is hidden
function checkCloud(){if(window.fuelCloud)try{window.fuelCloud.check()}catch(e){}}
function cloudArrived(json){
  let next;try{next=JSON.parse(json)}catch(e){return}
  const was=backupNotice();
  cloud={...next,checked:true};
  if(NOT_WRITTEN.includes(cloud.problem))cloudStale=true; // sent again on leaving
  if(cloud.fewer&&fewerSaid!==cloud.day){fewerSaid=cloud.day;cloudWarn(FEWER)}
  paintCloud();
  if(was!==backupNotice()&&['today','foods','settings'].includes(ui.tab)&&!document.body.classList.contains('sheet'))showAdded();
  dailyCopy(); // a save that came before the first answer
}
function cloudSays(){
  if(cloudBad===today())return 'Not copied to iCloud Drive. '+NOT_MADE;
  if(!cloud.checked)return 'Checking iCloud Drive…';
  if(cloud.problem)return 'Not copied to iCloud Drive. '+CLOUD_PROBLEMS[cloud.problem];
  if(cloud.waiting)return 'Waiting to upload to iCloud Drive.';
  if(cloud.uploaded)return 'Newest copy in iCloud Drive: '+dayAgo(cloud.uploaded)+'.';
  return 'No copy in iCloud Drive yet. mTOR makes one at your first save of the day.';
}
function cloudState(){ // how those words are shown: the notice, the wait row or plain
  if(!cloud)return '';
  if(cloudBad===today())return 'fail';
  if(!cloud.checked)return 'wait';
  return cloud.problem?'fail':cloud.waiting?'wait':'';
}
/* under the first line of Backup: the copy that did upload when the newest has not, and the file from Back up now */
function cloudSec(){
  const not=cloud.checked&&(cloudBad===today()||cloud.problem||cloud.waiting);
  return (not?'<p class="note">'+(cloud.uploaded?'Newest copy in iCloud Drive: '+dayAgo(cloud.uploaded)+'.':'No copy in iCloud Drive yet.')+'</p>':'')
    +(cloud.fewer?'<p class="note" role="status">'+FEWER+'</p>':'')
    +(cloud.kept?'<p class="note" role="status">'+KEPT+'</p>':'')
    +'<p class="note">'+(backupAge()===null?'Back up now has not been used yet.':fileText())+'</p>';
}
function paintCloud(){ // only these two parts: a redraw could lose a file being chosen
  if(ui.tab!=='settings'||ui.sp&&ui.sp!=='backup'||!cloud)return;
  const line=$('#backline'),el=$('#cloudsec');
  if(line)line.innerHTML=backupLine();
  if(el)el.innerHTML=cloudSec();
}

/* ---------- old data ---------- */
/* Backups from the two older Meso trackers and from mTOR, brought in together. A Meso backup fills only the training
   of the block whose program carries its mark. An mTOR backup brings only food and weight. docs/training-data.md */
const markOf=v=>v==null||v===''?null:String(v);
const isDayKey=k=>/^\d+\|\d+$/.test(k), isSlotKey=k=>/^\d+\|\d+\|\d+$/.test(k);
function okMeso(j){
  const text=v=>v==null||isStr(v)||isNum(v), flags=a=>list(a,x=>x==null||isBool(x));
  return isObj(j)&&opt(j.meso,text)&&opt(j.ci,isNum)&&opt(j.ts,isNum)
    &&keyed(j.logs,a=>list(a,x=>isObj(x)&&text(x.w)&&text(x.r)&&opt(x.done,isBool)),isSlotKey)
    &&keyed(j.sess,v=>isObj(v)&&isNum(v.s)&&opt(v.e,isNum),isDayKey)
    &&opt(j.skip,o=>keyed(o,isBool,isSlotKey))&&opt(j.swap,o=>keyed(o,isStr,isSlotKey))&&opt(j.ord,o=>keyed(o,a=>list(a,isIndex),isDayKey))
    &&opt(j.wu,o=>keyed(o,flags,isSlotKey))&&opt(j.gw,o=>keyed(o,flags,isDayKey))&&opt(j.wun,o=>keyed(o,isIndex,isSlotKey))
    &&opt(j.rest,o=>keyed(o,text))&&opt(j.inc,o=>keyed(o,text));
}
/* several backups of one block read as one: where two have the same workout or exercise, the newer one's stands */
function joinMeso(files){
  const out={logs:{},sess:{},skip:{},swap:{},ord:{},wu:{},gw:{},wun:{},rest:{},inc:{},ci:0};
  for(const f of [...files].sort((a,b)=>(a.ts||0)-(b.ts||0))){
    for(const m of ['swap','skip','wu','wun'])for(const k in f.logs)delete out[m][k];
    for(const m of ['ord','gw'])for(const k in f.sess)delete out[m][k];
    for(const m of ['logs','sess','skip','swap','ord','wu','gw','wun'])Object.assign(out[m],f[m]);
    Object.assign(out,{rest:f.rest||{},inc:f.inc||{},ci:f.ci||0});
  }
  return out;
}
const slotAt=(p,k)=>{const[c,d,s]=k.split('|').map(Number),cy=p.cycles[c],day=cy&&p.plans[cy.plan][d];return day&&day.slots[s]||null};
/* the exercise really done in a logged slot: the swap, else the programmed one. null when the program has no such one */
function doneIn(p,m,k){const slot=slotAt(p,k),id=slot&&(m.swap[k]||slot.exercise);return id&&hasKey(p.exercises,id)?id:null}
/* a joined Meso backup as the logs of its block. Loads and load steps go from the program's unit to kg */
function fromMeso(p,m){
  const out={...newLogs(),unfit:[]};
  const typed=v=>/\d/.test(v??'')?num(v):null, kg=v=>{const n=typed(v);return n===null?null:toKg(p.unit,n)};
  for(const[k,a]of Object.entries(m.logs)){
    const[cycle,day,slot]=k.split('|').map(Number),t=m.sess[trKey(cycle,day)],id=doneIn(p,m,k),date=t?ymd(new Date(t.s)):null;
    a.forEach((x,set)=>{
      const rec={cycle,day,slot,set,weight:kg(x.w),reps:typed(x.r),done:!!x.done,date};
      if(id)out.sets.push({block:p.block,...rec,exercise:id,name:p.exercises[id].name,brought:true}); // the mark stays with the set, however it is changed
      else out.unfit.push({...rec,exercise:m.swap[k]||''});
    });
  }
  for(const[k,t]of Object.entries(m.sess))out.times[k]={start:t.s,end:t.e??t.s};
  for(const[k,on]of Object.entries(m.skip))if(on)out.skips[k]=true;
  for(const[k,id]of Object.entries(m.swap)){const slot=slotAt(p,k);if(slot&&id!==slot.exercise&&hasKey(p.exercises,id))out.swaps[k]=id}
  for(const[k,firsts]of Object.entries(m.ord)){ // the old trackers list the first slot of each superset. order lists every slot
    const[c,d]=k.split('|').map(Number),cy=p.cycles[c];if(!cy||!p.plans[cy.plan][d])continue;
    const full=trUnits({program:p},c,d,firsts).flat();
    if(full.join()!==trUnits({program:p},c,d,[]).flat().join())out.order[k]=full;
  }
  for(const[id,v]of Object.entries(m.rest)){const n=typed(v);if(n>0)out.rest[id]=n}
  for(const[id,v]of Object.entries(m.inc)){const n=kg(v);if(n>0)out.steps[id]=n}
  for(const[to,from]of [['warmTicks','wu'],['generalTicks','gw']])for(const[k,a]of Object.entries(m[from]))out[to][k]=Array.from(a,Boolean);
  Object.assign(out.warmCounts,m.wun);
  out.named=m.swap; // the exercises the file itself names, for fillBlock
  out.cycle=p.cycles[m.ci]?m.ci:0;
  return out;
}
/* what the block on this phone holds stays. The backup adds what is not there and fills blank sets */
function fillBlock(old,add){
  const at=x=>trKey(x.cycle,x.day,x.slot,x.set), blank=x=>!x.done&&x.weight==null&&x.reps==null;
  const held=new Set(old.sets.filter(x=>!blank(x)).map(x=>trKey(x.cycle,x.day,x.slot))); // slots already logged here
  const join=(mine,theirs,here=()=>false)=>{
    const out=[...mine],seen=new Map(out.map((x,i)=>[at(x)+'|'+x.exercise,i]));
    for(const x of theirs){
      const k=at(x)+'|'+x.exercise,i=seen.get(k);
      if(i!==undefined){if(blank(out[i]))out[i]=x}
      else if(!here(x))seen.set(k,out.push(x)-1);
    }
    return out;
  };
  const under=key=>({...add[key],...old[key]});
  const unlogged=key=>({...Object.fromEntries(Object.entries(add[key]).filter(([k])=>!held.has(k))),...old[key]});
  const ticks=key=>{const out={...old[key]};
    for(const[k,a]of Object.entries(add[key])){const b=out[k]||[];out[k]=Array.from({length:Math.max(a.length,b.length)},(_,i)=>!!(a[i]||b[i]))}
    return out};
  const times=under('times');
  for(const[k,t]of Object.entries(add.times))if(times[k].start===t.start&&t.end>times[k].end)times[k]=t; // the same workout, gone on longer
  // a marked set is the one the file has for that place, although since edited or ticked, or the slot's exercise changed
  const mine=[...old.sets],marked=new Map();
  mine.forEach((y,i)=>{if(y.brought&&!(blank(y)&&marked.has(at(y))))marked.set(at(y),i)});
  const fresh=x=>{ // false when a marked set stands for x. A blank one is filled
    const i=marked.get(at(x));if(i===undefined)return true;
    const y=mine[i];if(!blank(y)||blank(x))return false;
    // it takes the file's exercise when the file names a swap, or has undone the one stored here. A program change alone is neither
    const k=trKey(x.cycle,x.day,x.slot),named=add.named[k];
    const moved=x.exercise!==y.exercise&&(named?x.exercise===named:!!x.name&&old.swaps[k]===y.exercise);
    if(moved&&!x.name)return true; // swapped for an exercise the program does not know: it goes to unfit under no other name
    mine[i]={...y,weight:x.weight,reps:x.reps,done:x.done,date:x.date,...(moved?{exercise:x.exercise,name:x.name}:{})};
    return false;
  };
  const added=add.sets.filter(fresh),lost=add.unfit.filter(fresh); // before the joins: fresh fills sets in mine
  // a set brought in blank and undated before sets were marked can only be told by its values
  const broughtIn=x=>old.sets.some(y=>y.at===undefined&&at(y)===at(x)&&y.weight===x.weight&&y.reps===x.reps&&y.done===x.done&&y.date===x.date);
  const sets=join(mine,added,broughtIn);
  // a set the program had no place for, placed now that a newer program has one, is not listed twice
  const placed=x=>sets.some(y=>at(y)===at(x)&&(!x.exercise||y.exercise===x.exercise)&&y.weight===x.weight&&y.reps===x.reps&&y.done===x.done);
  const unfit=join(old.unfit||[],lost).filter(x=>!placed(x));
  const next={...old,sets,unfit,times,cycle:old.sets.length?old.cycle:add.cycle,
    skips:unlogged('skips'),swaps:unlogged('swaps'),order:under('order'),rest:under('rest'),steps:under('steps'),
    warmTicks:ticks('warmTicks'),generalTicks:ticks('generalTicks'),warmCounts:under('warmCounts')};
  if(!unfit.length)delete next.unfit;
  return next;
}
/* what an mTOR backup brings: food and weight, with its daily targets. The profile, the settings and the backup date
   stay this phone's own. Only fields mTOR knows are taken from the targets */
const FOOD_PARTS=['foods','meals','days','log','weights','weightBy','weightTyped','health','body','goalDays'];
/* the training day targets and the choice at the goal weight are not in seed(): a backup from before them has none,
   and this phone's then stay. The paces, and where the training day food comes from, are not in it either, but go with
   the backup's goal and targets (bringNext) */
const LATER_TARGETS=['trainOn','trainKcal','trainFrom','trainDays','trainDaysOwn','trainPlan','atGoal','losePct','bulkPct'];
function foodOf(data){
  const d=seed().targets,out={targets:Object.fromEntries(Object.entries(data.targets).filter(([f])=>hasKey(d,f)||LATER_TARGETS.includes(f)))};
  for(const k of FOOD_PARTS)out[k]=data[k];
  out.usedCorrection=data.usedCorrection; // the backup's, or none. Not a part: it alone is no change to warn of
  out.targetHistory=data.targetHistory; // the same: the backup's days go by what they had, or by none
  out.goalReached=data.goalReached; // it belongs to the backup's goal. With none, its weigh-ins say again
  out.healthRead=undefined; // its burn may be Shortcut sums: the next read of Apple Health covers every day again
  return out;
}
/* how the daily targets would change, in words. null when they stay */
function targetChange(next){
  const none={trainOn:false,trainKcal:0,trainFrom:'',trainDays:0,atGoal:'ask',losePct:0,bulkPct:0},T={...none,...S.targets},U={...none,...next.targets}; // missing is the same as these
  if(Object.keys({...T,...U}).every(k=>k==='trainDaysOwn'||k==='trainPlan'||T[k]===U[k]))return null; // the mark and the week's number alone change no target
  const kcal=n=>fmt(n)+' kcal',g=n=>fmt(n)+' g',kg=n=>n?r1(toDisp(n))+' '+wUnit():'none';
  const from=v=>v?TRAIN_FROM.find(x=>x[0]===v)[1]:'not chosen',days=n=>n?String(n):'not set';
  const own=n=>n?kcal(n):'same as other days',pace=n=>n?n+'% of body weight a week':'500 kcal a day',onOff=x=>x?'on':'off',at=v=>AT_GOAL.find(x=>x[0]===v)[1];
  const changed=[['Calories','kcal',kcal],['Protein','p',g],['Carbs','c',g],['Fat','f',g],['Goal weight','goalKg',kg],['When I reach it','atGoal',at],['Lose pace','losePct',pace],['Bulk pace','bulkPct',pace],
    ['Different targets on training days','trainOn',onOff],['Training day calories','trainKcal',own],['Extra food comes from','trainFrom',from],['Training days a week','trainDays',days]]
    .filter(([,k])=>T[k]!==U[k]).map(([word,k,say])=>` ${word}: ${say(T[k])} now, ${say(U[k])} after.`);
  return 'Your daily targets change to those in your mTOR backup.'+changed.join('');
}
/* the data as it would be with the files brought in. Nothing on the phone changes here */
function bringNext(fuel,groups){
  const next=JSON.parse(JSON.stringify(S));
  if(fuel){
    // with no pace in the backup, its goal is at 500 kcal. With no choice of where training day food comes from, none is made
    const got=foodOf(fuel),{losePct,bulkPct,trainFrom,trainDays,trainDaysOwn,trainPlan,...own}=next.targets;
    Object.assign(next,got,{targets:{...own,...got.targets}});normalize(next);
  }
  for(const{id,raw}of groups){const b=next.training.blocks[id];next.training.blocks[id]=fillBlock(b,fromMeso(b.program,raw))}
  followProgramDays(next); // as the save will: the check then names the days that will be used
  return next;
}
/* the rows of the check. A file's are counted from the file itself, not from what was made of it */
const OLD_ROWS=['Workouts','Exercise logs','Sets','No date','Not in this program'];
function mesoCounts(p,m){
  const logs=Object.entries(m.logs).filter(([,a])=>a.length), dayOf=k=>k.slice(0,k.lastIndexOf('|'));
  const setsIn=ok=>logs.reduce((n,[k,a])=>n+(ok(k)?a.length:0),0);
  return [new Set(logs.map(([k])=>dayOf(k)).concat(Object.keys(m.sess))).size,logs.length,setsIn(()=>true),
    setsIn(k=>!hasKey(m.sess,dayOf(k))),setsIn(k=>!doneIn(p,m,k))];
}
function blockCounts(b){
  const all=b.sets.concat(b.unfit||[]);
  return [new Set(all.map(x=>trKey(x.cycle,x.day)).concat(Object.keys(b.times))).size,
    new Set(all.map(x=>trKey(x.cycle,x.day,x.slot,x.exercise))).size,all.length,all.filter(x=>!x.date).length,(b.unfit||[]).length];
}
const countsTable=(heads,rows)=>`<table class="counts"><thead><tr><td></td>${heads.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([l,...v])=>`<tr><th scope="row">${l}</th>${v.map(n=>`<td>${typeof n==='number'?fmt(n):n}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/* an exact copy of each file brought in, as its own bytes, in a store of its own: no snapshot clean-up reaches it */
const filesDb=(mode,fn)=>idb(mode,fn,'fuel-files','files');
const fileList=async()=>((await filesDb('readonly',st=>st.getAll()))||[]).sort((a,b)=>a.t-b.t||a.name.localeCompare(b.name));
const sameBytes=(a,b)=>{const x=new Uint8Array(a),y=new Uint8Array(b);return x.length===y.length&&x.every((v,i)=>v===y[i])};
const dropFiles=added=>filesDb('readwrite',st=>{added.forEach(x=>st.delete(x.k))}).catch(()=>{});
async function keepFiles(got){ // returns what takes the new copies away again, for a Cancel
  const have=await fileList();
  const added=got.filter(f=>!have.some(x=>sameBytes(x.bytes,f.bytes))).map(f=>({k:uid(),t:Date.now(),name:f.name,kind:f.kind,bytes:f.bytes}));
  await filesDb('readwrite',st=>{added.forEach(x=>st.put(x))});
  return ()=>dropFiles(added);
}
async function bringIn(files){
  const got=[];
  try{for(const f of files){const bytes=await f.arrayBuffer();if(!got.some(x=>sameBytes(x.bytes,bytes)))got.push({name:f.name,bytes})}}
  catch(e){return toast('The files could not be read. Nothing was changed.')}
  const groups=[],lost=[];let fuel=null;
  for(const f of got){
    const text=new TextDecoder().decode(f.bytes);
    let j=null;try{j=JSON.parse(text)}catch(e){}
    if(newerFile(j))return toast(NEWER_FILE);
    if(j&&okMeso(j)){
      const fit=Object.keys(blocks()).filter(id=>markOf(blocks()[id].program.mark)===markOf(j.meso));
      if(fit.length>1)return toast('Two programs here have the same mark. Nothing was changed.');
      if(!fit.length){lost.push(f.name);continue}
      let g=groups.find(x=>x.id===fit[0]);if(!g)groups.push(g={id:fit[0],files:[]});
      g.files.push(j);f.kind='Meso backup · '+blocks()[g.id].program.name;
    }else{
      const data=readData(text);
      if(!data)return toast(f.name+' cannot be used. Nothing was changed.');
      if(fuel)return toast('Choose only one mTOR backup. Nothing was changed.');
      fuel=data;f.kind='mTOR backup';
    }
  }
  ui.lost=lost.length?lost:null;
  if(ui.lost){ui.tab='settings';ui.sp='bring'} // the screen that says which program to load, also after Import backup
  render();
  if(ui.lost){keptInfo();return window.scrollTo(0,0)} // no file comes in without the others
  for(const g of groups)g.raw=joinMeso(g.files);
  const next=bringNext(fuel,groups),heads=['In your files','On this phone','After'];
  const tables=groups.map(g=>{const b=blocks()[g.id],file=mesoCounts(b.program,g.raw),here=blockCounts(b),after=blockCounts(next.training.blocks[g.id]);
    return {title:b.program.name,here:here[2],rows:OLD_ROWS.map((l,i)=>[l,file[i],here[i],after[i]])}});
  if(fuel)tables.push({title:'Food and weight',rows:COUNTS.filter(([,,rare])=>!rare).map(([l,n])=>[l,n(fuel),n(S),n(next)])});
  const same=tables.every(t=>t.rows.every(([,file,,after])=>file===after));
  const targets=fuel&&targetChange(next);
  const kept=fuel&&['profile','settings'].some(k=>Object.keys(seed()[k]).some(f=>fuel[k][f]!==S[k][f]));
  const notes=[
    fuel&&FOOD_PARTS.some(k=>JSON.stringify(S[k])!==JSON.stringify(next[k]))?['warn','Your mTOR backup replaces the food and weight on this phone.']:null,
    targets?['warn',targets]:null,
    kept?['','This phone keeps its own profile and settings, not those in your mTOR backup.']:null,
    tables.some(t=>t.here)?['','Sets already on this phone stay as they are.']:null,
    fuel&&fuel.training?['','Training in the mTOR backup is not brought in.']:null];
  askReplace({next,why:'before bringing in old data',title:'Bring in old data',micro:'Backup',ok:'Bring in my data',
    body:`<p class="ans">${same?'After matches your files on every row.':'Some rows differ. Compare them first.'} Nothing has changed yet.</p>`
      +tables.map(t=>`<div>${sech(esc(t.title))}${countsTable(heads,t.rows)}</div>`).join('')
      +notes.filter(Boolean).map(([cls,n])=>`<p class="note ${cls}">${n}</p>`).join(''),
    before:()=>keepFiles(got),msg:()=>'Old data brought in',after:()=>keptInfo()});
}
/* the screen */
async function keptInfo(){
  try{ui.kept=await fileList()}catch(e){ui.kept=null}
  const el=$('#keptfiles');if(el)el.innerHTML=keptFilesHTML();
}
function keptFilesHTML(){
  const l=ui.kept||[];
  return l.length?`<div class="sec">${sech('Original files')}<div class="card list">${l.map(f=>`<div class="row"><span class="nm">${esc(f.name)}<small>${esc(f.kind==='Fuel backup'?'mTOR backup':f.kind)} · added ${shortDate(ymd(new Date(f.t)))}</small></span><button class="btn sm" data-a="saveOld" data-k="${esc(f.k)}">Save original file</button></div>`).join('')}</div><p class="note under">Exact copies, kept on this phone. Erase all data does not delete them. A backup file does not hold them.</p></div>`:'';
}
function unfitHTML(){ // the sets the program has no place for, per block
  const cards=Object.values(blocks()).filter(b=>(b.unfit||[]).length).map(b=>{
    const all=[...b.unfit].sort((x,y)=>x.cycle-y.cycle||x.day-y.day||x.slot-y.slot||x.set-y.set),key='unfit:'+b.program.block,more=moreRows(key,all.length,'sets');
    return `<div class="card list">${blockHead(b)}${more}`+all.slice(more?-LIFT_ROWS:0).map(x=>
      `<div class="row"><span class="nm">Cycle ${x.cycle+1} · Day ${x.day+1} · Exercise ${x.slot+1}<small>Set ${x.set+1} · ${x.date?shortDate(x.date):'No date'} · ${x.done?'ticked':'not ticked'}<br>${x.weight==null?'No weight':r2(toDisp(x.weight))+' '+wUnit()} · ${x.reps==null?'no reps':plural(x.reps,'rep')}${swappedFor(b,x)}</small></span></div>`).join('')+'</div>';
  });
  return cards.length?`<div class="sec">${sech('Not in this program')}<div class="stack">${cards.join('')}</div></div>`:'';
}
function vBring(){
  const choose=['Choose backups','data-a="bringPick"'];
  return (ui.lost?lead('Load the program for this block first.',['Load program file','data-a="loadProgram"'],choose)
      +`<p class="note" style="margin-bottom:16px">No program on this phone fits ${esc(andList(ui.lost))}. Nothing was changed.</p>`
    :lead('Check that nothing from your old trackers is lost. Choose your Meso and mTOR backups together.',choose)
      +'<p class="note" style="margin-bottom:22px">A Meso backup needs the program file of its block loaded first. You see every count before anything changes.</p>')
    +unfitHTML()+`<div id="keptfiles">${keptFilesHTML()}</div>`
    +'<input type="file" id="oldfiles" multiple accept="application/json,.json" style="display:none"><input type="file" id="progfile" accept="application/json,.json" style="display:none">';
}

/* ---------- goals and targets ---------- */
const GOALS=[['lose','Lose',-500],['maintain','Maintain',0],['bulk','Bulk',500],['custom','Custom',null]];
/* the goal weight reached (docs/ARCHITECTURE.md, "At the goal weight"). S.goalReached is {from, kg, day}: the goal and the
   goal weight it was reached with, and when. It holds until either changes, so a small swing does not move the target.
   seen: its notice was put away. keep: go on anyway. switched: the goal went to Maintain at the goal weight, by
   itself or with the button on the notice */
const AT_GOAL=[['ask','Ask me and hold at Maintain'],['switch','Switch to Maintain'],['keep','Keep going and tell me']];
const reachedGoal=()=>{const T=S.targets,r=S.goalReached;return r&&r.kg===T.goalKg&&(T.goal===r.from||r.switched&&T.goal==='maintain')?r:null};
const atGoal=()=>{const r=reachedGoal();return r&&r.keep?'keep':S.targets.atGoal||'ask'};
const holding=()=>{const r=reachedGoal();return !!r&&S.targets.goal===r.from&&atGoal()==='ask'};
/* the goal the target follows: while it holds, that is Maintain */
const planGoal=()=>holding()?'maintain':S.targets.goal||'custom';
/* the days the plan changed, each with the plan before it. The watch correction waits after one (correction).
   A plan put back on the day it changed counts as no change */
function changeGoal(change){
  const t=today(),was=planGoal();change();
  const now=planGoal();if(now===was)return;
  if(S.goalDays[t]===now)delete S.goalDays[t];else if(!S.goalDays[t])S.goalDays[t]=was;
}
function setGoal(g){
  if(g===(S.targets.goal||'custom'))return;
  changeGoal(()=>{delete S.goalReached;S.targets.goal=g});
}
/* the average on the Weight page, as shown, is at or past the goal weight */
function pastGoal(from){
  const avg=lastAvg();
  return avg!==null&&(r1(toDisp(avg))-r1(toDisp(S.targets.goalKg)))*(from==='lose'?1:-1)<=0;
}
/* reached also takes 2 weigh-ins in the last 7 days, so old ones alone stop nothing */
const atOrPast=from=>avgW(today())!==null&&pastGoal(from);
/* notes the arrival, and switches the goal where that was chosen. True when something changed */
function checkGoal(){
  const T=S.targets;
  let r=reachedGoal(),changed=false;
  changeGoal(()=>{
    if(!r&&(T.goal==='lose'||T.goal==='bulk')&&T.goalKg&&atOrPast(T.goal)){r=S.goalReached={from:T.goal,kg:T.goalKg,day:today()};changed=true}
    if(r&&T.goal===r.from&&atGoal()==='switch'){T.goal='maintain';r.switched=true;changed=true}
  });
  return changed;
}
/* the choice on Daily targets. It answers for a goal weight already reached too */
function setAtGoal(v){
  changeGoal(()=>{S.targets.atGoal=v;const r=reachedGoal();if(r){delete r.keep;delete r.seen}});
}
/* the short notice on Today, on the website's Foods, and on this week */
function goalNotice(){
  const r=reachedGoal();if(!r||r.seen)return '';
  const goal=`your ${r1(toDisp(r.kg))} ${wUnit()} goal`,said=`Your 7-day average reached ${goal} on ${shortDate(r.day)}.`;
  const on=r.from==='lose'?'losing':'gaining',keep=['Keep '+on,'data-a="goalKeep"'],hold=['Switch to Maintain','data-a="goalHold"'],ok=['OK','data-a="goalSeen"'];
  const[text,...btns]=holding()?[said+' Your target holds at Maintain until you choose.',hold,keep]
    :S.targets.goal==='maintain'?[said+' Your goal is now Maintain.',ok,keep]:[said+` You are still ${on}.`,hold,ok];
  return `<div class="status goalnote">${notice(text,btns.map(b=>btn(b,0,1)).join(''))}</div>`;
}
/* the pace of Lose and Bulk, in percent of body weight a week (docs/ARCHITECTURE.md, "Pace"). targets.losePct and
   targets.bulkPct hold what was saved. With none, the 500 kcal of GOALS. PACE is what is suggested */
const PACE={lose:0.6,bulk:0.25},PACE_LOW=0.1,PACE_HIGH=1;
const okPace=x=>isNum(x)&&x>=PACE_LOW&&x<=PACE_HIGH;
/* what a goal plans a day, in kcal over the burn (under it when below 0). null where it has no planned pace */
function planKcal(goal,pct,kg){
  const g=GOALS.find(x=>x[0]===goal);if(!g||g[2]===null)return null;
  return pct&&kg?Math.sign(g[2])*pct/100*kg*KCAL_PER_KG/7:g[2];
}
const planNow=()=>{const g=planGoal();return planKcal(g,S.targets[g+'Pct'],lastAvg())};
const stepWords=step=>fmt(Math.round(Math.abs(step)/10)*10)+' kcal';
/* the pace field, under Lose and Bulk: what it comes to in calories, and the suggested one */
function paceHTML(){
  const T=S.targets,g=T.goal,best=PACE[g];if(!best)return '';
  const set=T[g+'Pct'],kg=lastAvg(),side=g==='lose'?'under':'over',u=wUnit();
  const weight=kg===null?'':r1(toDisp(kg))+' '+u,at=p=>stepWords(planKcal(g,p,kg));
  let says;
  if(kg===null)says=`Log a weight to use a pace. Until then your target is 500 kcal ${side} your daily burn.`;
  else{
    const from=avgW(today())!==null?`${weight} is your 7-day average.`:`${weight} is from your last weigh-ins, up to ${shortDate(latestWeight().k)}.`;
    says=(set?`${set}% of ${weight} is ${at(set)} a day ${side} your daily burn. `:`Now 500 kcal a day ${side} your daily burn, which is ${r2(500*7/KCAL_PER_KG/kg*100)}% of ${weight} a week. `)+from
      +(set===best?'':` Suggested: ${best}%, or ${at(best)} a day.`);
  }
  if(holding())says+=' Your target holds at Maintain, so the pace waits.';
  return `<div class="inline"><label class="field"><span class="micro">Pace, % of body weight a week</span><input id="pace" inputmode="decimal" value="${set||''}" placeholder="e.g. ${best}"></label><button class="btn" data-a="savePace" aria-label="Save pace">Save</button></div>
    <p class="note" id="pacenote">${says}</p>`+(set===best?'':`<button class="btn full" data-a="usePace">Use ${best}% a week</button>`);
}
function setKcal(k){ // keeps protein and fat grams, carbs absorb the change
  const T=S.targets;k=Math.round(k/10)*10;if(k===T.kcal)return false;
  if(T.mode==='pct'){T.kcal=k;applyPct();return true}
  T.c=Math.max(0,r0((k-T.p*4-T.f*9)/4));T.kcal=k;return true;
}
function syncGoal(){
  const reached=checkGoal();
  const T=S.targets,step=planNow(),td=tdee();
  keepFactor(td); // with Custom too: Energy shows the correction. It is saved with the next change
  const was=T.kcal,moved=step!==null&&!!td.best&&setKcal(td.best+step);
  if(moved&&T.trainKcal)T.trainKcal+=T.kcal-was;
  if(followProgramDays()||moved||reached)save(); // first: a number saved before it followed the program is put right
}
function applyPct(){const T=S.targets;T.p=r0(T.kcal*T.pp/100/4);T.c=r0(T.kcal*T.pc/100/4);T.f=r0(T.kcal*T.pf/100/9)}
function targetNote(){
  const T=S.targets,td=tdee(),tail=td.best?' Estimated daily burn is '+fmt(td.best)+' kcal, from your '+{watch:'watch',few:'watch',food:'food and weight',formula:'height, age and weight'}[td.way]+'.':'';
  const beads=(restPays()?'Calories and carbs here are your weekly averages. ':'')+(r0(T.p)>0?`${fmt(T.p)} g protein is ${plural(Math.ceil(r0(T.p)/10),'bead')} on the chain. `:'');
  if(T.mode==='pct'){const sm=r1(T.pp+T.pc+T.pf);return beads+'Targets: protein '+T.p+' g, carbs '+T.c+' g, fat '+T.f+' g.'+(sm!==100?' Split adds up to '+sm+'%, not 100%.':'')+tail}
  const k=T.p*4+T.c*4+T.f*9;return beads+'Macros add up to '+fmt(k)+' kcal a day: '+(k?r0(T.p*400/k)+'% protein, '+r0(T.c*400/k)+'% carbs, '+r0(T.f*900/k)+'% fat.':'')+tail;
}
function snapKv(){
  const sn=ui.snaps,p=ui.persisted;
  // that row is about a browser's storage. In the app the data is in a file, which iOS does not clean up
  return (window.fuelFiles?'':kv('Safe from iOS clean-up',p===true?'Yes':p===false?'Not granted':'Unknown'))+kv('Snapshots here',sn===null?'Unavailable':sn&&sn.length?sn.length+', latest '+snapWhen(sn[0]):sn?'None yet':'…');
}
const targetLine=()=>{const rest=fmt(aimFor(false).kcal),train=fmt(aimFor(true).kcal);
  const says=!trainSays()?rest+' kcal a day':restPays()?rest+' kcal on rest days and '+train+' on training days':rest+' kcal a day and '+train+' on training days';
  return `Your target is ${says}, as of ${shortDate(today())}.`};
/* where the extra food of a training day comes from */
const TRAIN_FROM=[['rest','Rest days'],['top','On top']];
/* the training days a week of the current program, from the cycle it is at. null with no program */
const programDays=(data=S)=>{const b=blocks(data)[data.training&&data.training.current];return b?daysAWeek(b,trStart(b).c):null};
/* the program's days for this week. Until the first set of the week is ticked they follow the program at once, so a new
   block or a workout of the week before that arrives, is skipped or ends after midnight counts in this week. At that set
   they are worked out once more, from its cycle: a workout of the week before may still be up next. From then on they are
   held until Monday, so the week still averages the goal. targets.trainPlan keeps the number with its week's Monday. The
   cycle is that of the week's first ticked set in the current program, else of the day up next */
function weekPlanDays(data=S){
  const week=monday(today()),held=data.targets.trainPlan;
  if(held&&held.week===week&&!held.open&&tickedSince(data,week))return held.days;
  const b=blocks(data)[data.training&&data.training.current];
  if(!b)return null;
  const first=b.sets.filter(x=>x.done&&x.date>=week).sort((a,z)=>a.date.localeCompare(z.date)||a.cycle-z.cycle)[0];
  return daysAWeek(b,first?first.cycle:trStart(b).c);
}
const tickedSince=(data,day)=>Object.values(blocks(data)).some(b=>b.sets.concat(b.unfit||[]).some(x=>x.done&&x.date>=day));
/* keeps the week's number. open: worked out with no set of the week ticked, so the first one has it worked out once more */
function holdDays(data,days){
  const week=monday(today());
  data.targets.trainPlan={week,days,...(tickedSince(data,week)?{}:{open:true})};
}
/* why n training days a week do not fit the choice, as the words that follow them in a line. '' when they fit */
function daysMisfit(n,T=S.targets){
  const max=maxTrainDays(T.trainFrom);
  if(n>max)return `, but your food plan takes at most ${max}`;
  return T.trainOn&&restTooLow(T.trainFrom,n,trainExtra(T),T.kcal)?', which would put rest days under 800 kcal':'';
}
/* targets.trainDays follows the current program's week (weekPlanDays), unless a number of one's own was typed
   (targets.trainDaysOwn). One that does not fit the choice, or would leave rest days under the lowest target, leaves it
   empty: an old number would share the extra over days the program no longer has. True when the number changed.
   data: S, or what is about to be */
function followProgramDays(data=S){
  const T=data.targets;
  if(!T.trainFrom)return false;
  const n=weekPlanDays(data);
  holdDays(data,n);
  if(T.trainDaysOwn||n===null||n===T.trainDays)return false;
  const days=daysMisfit(n,T)?undefined:n;
  if(days===T.trainDays)return false;
  if(days)T.trainDays=days;else delete T.trainDays;
  return true;
}
/* the calories a rest day would get, when rest days pay: it may not go under the lowest target that can be typed */
const restTooLow=(from,n,extra,kcal=S.targets.kcal)=>from==='rest'&&n>=1&&n<=maxTrainDays(from)&&extra>0&&kcal-extra*n/7<LIMITS['targets.kcal'][0];
/* why the field is empty, for Things to check, when it is that the program's days do not fit. Else '' */
function daysLeftOut(){
  const T=S.targets,n=T.trainOn&&T.trainFrom&&!T.trainDays?weekPlanDays():null,why=n===null?'':daysMisfit(n);
  // after a change of program in the middle of a week, the week's number is not the program's
  return why&&`${n===programDays()?'Your':'This week’s'} program has ${plural(n,'training day')} a week${why}. Set your training days.`;
}
const REST_LOW='That leaves rest days under 800 kcal. Lower the training day calories first.';
const REST_LOW_KCAL='That leaves rest days under 800 kcal. Enter more calories, or lower training day calories first.';
const REST_LOW_ON='Rest days would get under 800 kcal, so no choice is set. Lower training day calories, then tap Rest days.';
/* what the choices come to */
function trainNote(){
  const T=S.targets,more=r0(trainExtra()),n=daysShared(),pays=T.trainFrom==='rest'&&!!n;
  let says=more?'A training day gets '+fmt(Math.abs(more))+' kcal '+(more>0?'more':'less')+' than '+(pays?'a rest day':'other days')+'.'
    :'Training days match other days until you change one of these.';
  says+=' Protein and fat stay the same, so carbs make up the rest.';
  if(!more)return says;
  if(!T.trainFrom)return says+' Choose where it comes from. Until then it is on top, and your goal date leaves it out.';
  if(!n)return says+' Enter your training days a week. Until then '+(T.trainFrom==='rest'?'rest days do not change.':'your goal date leaves it out.');
  const week=plural(n,'training day')+' a week';
  if(pays)return says+' Rest days get '+fmt(aimFor(false).kcal)+' kcal. With '+week+', your week averages '+fmt(T.kcal)+' kcal.';
  says+=' With '+week+', that is '+fmt(Math.abs(r0(weekExtra())))+' kcal '+(more>0?'more':'less')+' a day on average.';
  const step=planNow();if(step===null||!tdee().best)return says;
  const plan=step+weekExtra(),g=planGoal();
  says+=' Your plan is now '+(r0(plan/10)?stepWords(plan)+' a day '+(plan<0?'under':'over')+' your daily burn.':'to eat what you burn.');
  if(g==='lose'&&plan>=0)says+=' That cancels your cut.';
  if(g==='bulk'&&plan<=0)says+=' That cancels your bulk.';
  return says;
}
/* the two training day fields are one number seen two ways */
function paintTrain(){
  if(!$('#tdk'))return;
  const aim=aimFor(true);
  $('#tdk').value=aim.kcal;$('#tdc').value=aim.c;$('#tdnote').textContent=trainNote();
  if($('#tdn'))$('#tdn').value=S.targets.trainDays||'';
}
function setTrain(field,typed){ // blank goes back to the same as other days
  const T=S.targets,v=num(typed),blank=!typed.trim();
  if(field==='days'){
    const max=maxTrainDays(T.trainFrom),bad=!blank&&!(v>=1&&v<=max),low=!blank&&!bad&&restTooLow(T.trainFrom,v,trainExtra());
    if(bad||low){$('#tdn').value=T.trainDays||'';return toast(low?REST_LOW:`Enter training days a week from 1 to ${max}.`)}
    // the program's number, typed or by clearing the field, counts at once, also before Monday
    if(blank){delete T.trainDays;delete T.trainDaysOwn;holdDays(S,programDays())}
    else{T.trainDays=v;if(v===programDays()){delete T.trainDaysOwn;holdDays(S,v)}else T.trainDaysOwn=true}
  }else{
    let kcal=blank?0:field==='c'?T.p*4+T.f*9+v*4:v;
    // the days the extra is shared over. With Rest days and none yet, the program's: the save below fills them in
    const plan=T.trainFrom==='rest'&&!T.trainDaysOwn?weekPlanDays():null;
    const n=daysShared()||(plan<=maxTrainDays('rest')?plan:0);
    if(kcal&&T.trainFrom==='rest'&&n){ // the number typed is what a training day gets. The extra over a rest day follows from it
      const extra=r0((kcal-T.kcal)*7/(7-n));
      if(restTooLow('rest',n,extra)){paintTrain();return toast('That leaves rest days under 800 kcal. Enter fewer calories.')}
      kcal=T.kcal+extra;
      if(kcal<=0){paintTrain();return toast('That is too low for a training day. Enter more calories.')} // 0 would read as same as other days
    }
    T.trainKcal=Math.max(0,r0(kcal));
  }
  save();paintTrain();const note=$('#macronote');if(note)note.textContent=targetNote();refreshLead();
}
function trainHTML(){
  const T=S.targets,on=!!T.trainOn,fld=(label,id,f,val)=>`<label class="field"><span class="micro">${label}</span><input id="${id}" data-train="${f}" inputmode="decimal" value="${esc(val)}"></label>`;
  const head=`<button class="switch" data-a="trainOn" role="switch" aria-checked="${on}"><span>Different targets on training days</span><i aria-hidden="true"></i></button>`;
  if(!on)return head;
  const aim=aimFor(true),plan=programDays(),from=T.trainFrom;
  // the program's days, when they are not this week's: they are taken on Monday, unless they do not fit
  const next=from&&plan&&!T.trainDaysOwn&&plan!==weekPlanDays(),why=next?daysMisfit(plan):'';
  const later=!next?'.':why?`${why}. Set your training days.`:`. Your targets change to it on Monday, ${shortDate(addDays(monday(today()),7))}.`;
  return head+`<div class="field"><span class="micro" id="tfrom">Extra food comes from</span><div class="seg" role="group" aria-labelledby="tfrom">${TRAIN_FROM.map(([v,l])=>`<button data-a="trainFrom" data-v="${v}" class="${from===v?'on':''}" aria-pressed="${from===v}">${l}</button>`).join('')}</div></div>`
    +(from?`<div class="inline">${fld('Training days a week','tdn','days',T.trainDays||'')}</div>`+(plan?`<p class="note">Your current program has ${plural(plan,'training day')} a week${later}</p>`:''):'')
    +`<div class="inline">${fld('Training day kcal','tdk','kcal',aim.kcal)}${fld('Training day carbs g','tdc','c',aim.c)}</div>
    <p class="note" id="tdnote">${trainNote()}</p><p class="note">A day counts as a training day once you tick a set, or mark it on Foods.</p>`;
}
/* what happens at the goal weight. Only a cut and a bulk can reach it */
function atGoalHTML(){
  const T=S.targets,r=reachedGoal(),picks=T.goalKg&&(T.goal==='lose'||T.goal==='bulk');
  const says=r?`Reached on ${shortDate(r.day)}. ${holding()?'Your target holds at Maintain. ':''}Set a new goal weight to start again.`
    :picks?'It goes by your 7-day average, from 2 weigh-ins or more in 7 days.':'';
  return (picks?`<label class="field"><span class="micro">When I reach it</span><select data-atgoal>${AT_GOAL.map(([v,l])=>`<option value="${v}" ${atGoal()===v?'selected':''}>${l}</option>`).join('')}</select></label>`:'')
    +(says?`<p class="note">${says}</p>`:'');
}
/* first lines that depend on a field on the same screen: [text, button, second button] */
const SP_LEAD={
  targets:()=>[(startingTargets()?STARTING+' ':'')+targetLine(),
    S.targets.goalKg?['See goal date','data-a="go" data-t="progress" data-v="weight" data-at="goal"']:['Set goal weight','data-a="focus" data-id="gw"']],
  profile:()=>{const f=formulaTdee(),first=startingProfile()?STARTING+' ':'';return f?[first+`These details estimate a daily burn of ${fmt(f)} kcal (${shortDate(today())}).`,['See your daily burn','data-a="go" data-t="progress" data-v="food" data-at="energy"']]
    :[first+'Add a weight to get a daily burn estimate from these details.',['Log weight','data-a="weigh"']]},
  usda:()=>S.settings.usdaKey?['Search uses your own USDA key.',['Search USDA','data-a="usdaLib"']]
    :['Search uses a shared demo key with a low hourly limit.',['Add your key','data-a="focus" data-id="ukey"'],['Search USDA','data-a="usdaLib"']]
};
function refreshLead(){ // a field was saved: bring the first line and its button up to date without redrawing the fields
  const f=ui.tab==='settings'&&SP_LEAD[ui.sp];if(!f)return;
  const[text,main,alt]=f(),put=(sel,h)=>{const el=$(sel);if(el&&el.innerHTML!==h)el.innerHTML=h}; // an unchanged button stays put, so a tap on it still lands
  put('#leadp',text);put('#leadb',leadBtns(main,alt));
}
function vTraining(){
  const ids=Object.keys(blocks()),cur=ids.length?S.training.current:null;
  const card=id=>{
    const p=blocks()[id].program,days=p.cycles.map(c=>p.plans[c.plan]),n=days.map(d=>d.length),lo=Math.min(...n),hi=Math.max(...n);
    return `<div class="card">${sech(esc(p.name),id===cur?'<span class="chip">Current block</span>':'')}
    <p class="note">${plural(p.cycles.length,'cycle')} · ${lo===hi?plural(hi,'day'):lo+' to '+hi+' days'} a cycle</p>
    <p class="note">${esc([...new Set(days.flat().map(d=>d.name))].join(', '))}</p>
    ${id===cur?'':`<button class="btn full" style="margin-top:12px" data-a="useBlock" data-id="${esc(id)}">Use this block</button>`}</div>`;
  };
  return lead(ids.length?plural(ids.length,'training block')+' on this phone.':'No training program yet.',['Load program file','data-a="loadProgram"'])
    +`<div class="stack">${ids.map(card).join('')}<input type="file" id="progfile" accept="application/json,.json" style="display:none"></div>`;
}

/* ---------- Settings ---------- */
const SP={
  targets:['Daily targets',()=>{
    const T=S.targets,td=tdee(),u=wUnit(),fld=setFld;
    return lead(...SP_LEAD.targets())+`<div class="sec"><div class="stack">
    <div class="seg"><button data-a="tmode" data-m="g" class="${T.mode!=='pct'?'on':''}" aria-pressed="${T.mode!=='pct'}">Grams</button><button data-a="tmode" data-m="pct" class="${T.mode==='pct'?'on':''}" aria-pressed="${T.mode==='pct'}">Percent of calories</button></div>
    <div class="grid4">${fld('Kcal','targets.kcal',T.kcal)}${T.mode==='pct'?fld('Protein %','targets.pp',T.pp)+fld('Carbs %','targets.pc',T.pc)+fld('Fat %','targets.pf',T.pf):fld('Protein g','targets.p',T.p)+fld('Carbs g','targets.c',T.c)+fld('Fat g','targets.f',T.f)}</div>
    <p class="note" id="macronote">${targetNote()}</p>
    <div class="card stack">${trainHTML()}</div>
    </div></div>
    <div class="sec">${sech('Goal')}<div class="stack">
    <div class="seg">${GOALS.map(([k,l])=>`<button data-a="goal" data-g="${k}" class="${(T.goal||'custom')===k?'on':''}" aria-pressed="${(T.goal||'custom')===k}">${l}</button>`).join('')}</div>${paceHTML()}
    <p class="note">${T.goal&&T.goal!=='custom'?(td.best?(restPays()?'Weekly average':'Target')+' = daily burn of '+fmt(td.best)+' kcal'+(planNow()?(planNow()<0?' − ':' + ')+stepWords(planNow()):'')+'. It changes as your daily burn'+(T[planGoal()+'Pct']?' and weight change.':' changes.')+' Protein and fat stay; carbs make up the rest.'+(T.trainOn?restPays()?' Rest and training days move by the same amount.':' The training day target moves by the same amount.':''):'No daily burn estimate yet. Add a weight or '+(inApp()?'read Apple Health.':'paste Health data.')):'Your target is the kcal you type above.'}</p>
    <div class="inline"><label class="field"><span class="micro">Goal weight (${u})</span><input id="gw" inputmode="decimal" value="${T.goalKg?r1(toDisp(T.goalKg)):''}" placeholder="e.g. ${u==='lb'?'175':'79.5'}"></label><button class="btn" data-a="saveGoalW">Save</button></div>${atGoalHTML()}
    <p class="note">The projected goal date is on Progress, under Weight.</p>
    </div></div>`}],
  profile:['Profile',()=>{
    const P=S.profile,st=S.settings,fld=setFld;
    return lead(...SP_LEAD.profile())+`<div class="stack">
    <div class="grid2"><label class="field"><span class="micro">Sex</span><select data-set="profile.sex" data-str="1"><option value="m" ${P.sex==='m'?'selected':''}>Male</option><option value="f" ${P.sex==='f'?'selected':''}>Female</option></select></label>${fld('Age (years)','profile.age',P.age)}</div>
    <div class="grid2">${fld('Height (cm)','profile.heightCm',P.heightCm)}<label class="field"><span class="micro">Activity</span><select data-set="profile.activity">${[[1.2,'Sedentary'],[1.375,'Light'],[1.55,'Moderate'],[1.725,'Very active'],[1.9,'Extreme']].map(([v,l])=>`<option value="${v}" ${P.activity==v?'selected':''}>${l}</option>`).join('')}</select></label></div>
    <label class="field"><span class="micro">Weight unit</span><select data-set="settings.unit" data-str="1"><option value="lb" ${st.unit==='lb'?'selected':''}>Pounds</option><option value="kg" ${st.unit==='kg'?'selected':''}>Kilograms</option></select></label>
    <p class="note">These are used until you have Health data. Height also sets BMI.</p>
    ${hasAge()?`<label class="field"><span class="micro">Birth date</span><input type="date" data-set="profile.birth" data-str="1" min="1900-01-01" max="${today()}" value="${esc(P.birth||'')}"></label>
    <p class="note">For Body age, when Apple Health gives no birth date.</p>`:''}
    </div>`}],
  health:['Apple Health',()=>{if(inApp())return healthPage();const hk=Object.keys(S.health).sort().pop();return lead(hk?`Your last burn import is for ${niceDate(hk)}.`:'Apple Health is not set up yet.',['Paste from Health','data-a="paste"'],['Enter burn','data-a="healthManual"'])+`<p class="note" style="margin-bottom:16px">A web app cannot read Apple Health. Build this Shortcut once on your iPhone and run it each morning. Then tap Paste on Today. It brings in yesterday’s burn and today’s weigh-in, body fat and lean mass.</p>
    <details><summary>Shortcut steps</summary><ol>
      <li>Shortcuts app, new shortcut, name it <code>mTOR Burn</code>.</li>
      <li>Add <b>Date</b>, set to Current Date. Add <b>Adjust Date</b>: Get Start of Day. Save it as variable <code>Today0</code>.</li>
      <li>Add <b>Adjust Date</b>: subtract 1 day from <code>Today0</code>. Save as variable <code>Yday0</code>.</li>
      <li>Add <b>Find Health Samples</b>: Type is Active Energy, Start Date is between <code>Yday0</code> and <code>Today0</code>. Add <b>Calculate Statistics</b>: Sum. Save as <code>A</code>.</li>
      <li>Repeat step 4 with Resting Energy. Save as <code>R</code>.</li>
      <li>Add <b>Format Date</b> on <code>Yday0</code>: Custom, <code>yyyy-MM-dd</code>.</li>
      <li>Add <b>Find Health Samples</b>: Type is Weight, Start Date is today, sort by Start Date, Latest First, Limit 1. Save as <code>W</code>.</li>
      <li>Repeat step 7 with Body Fat Percentage. Save as <code>BF</code>. Repeat with Lean Body Mass. Save as <code>LBM</code>.</li>
      <li>Add <b>Format Date</b> on <code>Today0</code>: Custom, <code>yyyy-MM-dd</code>.</li>
      <li>Add <b>Text</b> with two lines:<br><code>[Yday date] active=[A] resting=[R]</code><br><code>[Today date] weight=[W] fat=[BF] lean=[LBM]</code></li>
      <li>Add <b>Copy to Clipboard</b>.</li>
    </ol></details>
    <details><summary>Accepted paste formats</summary><ol><li><code>2026-10-11 active=612 resting=1890</code></li><li><code>2026-10-12 weight=185.4</code> (in your weight unit, or add <code>lb</code> / <code>kg</code>)</li><li><code>2026-10-12 weight=185.4 fat=18.2 lean=151.6</code> (fat in %, 0.182 also works; lean in your weight unit or with <code>lb</code> / <code>kg</code>)</li><li><code>612 1890</code> (assumed to be yesterday)</li><li>Several lines at once, one day per line. An empty <code>weight=</code>, <code>fat=</code> or <code>lean=</code> is skipped.</li></ol></details>`}],
  chat:['Log by chat',()=>lead('Say what you ate to a Shortcut, then paste the result here.',['Copy Shortcut prompt','data-a="copyPrompt"'])+`<p class="note" style="margin-bottom:16px">The Shortcut uses Apple Intelligence. Saved foods and meals use your macros. Anything else comes in as an estimate you can fix later.</p>
    <details><summary>Shortcut steps</summary><ol>
      <li>Tap <b>Copy Shortcut prompt</b> above. It includes your ingredient and meal names, so copy it again after adding new ones.</li>
      <li>Shortcuts app, new shortcut, name it <code>Log Food</code>.</li>
      <li>Add <b>Ask for Input</b>: Text, prompt <code>What did you eat?</code></li>
      <li>Add <b>Text</b>: paste the prompt.</li>
      <li>Add <b>Use Model</b> (Apple Intelligence), set to <b>ChatGPT</b> (Private Cloud Compute also works), Follow Up off. In its request put the <code>Text</code> variable, a blank line, then <code>Input:</code> followed by the <code>Ask for Input</code> variable.</li>
      <li>Add <b>Copy to Clipboard</b> with the <code>Response</code>.</li>
      <li>Run it, open mTOR, tap <b>Paste</b>, check the preview, tap Add.</li>
    </ol></details>
    <details><summary>Accepted line formats</summary><ol><li><code>lunch | Chicken breast, cooked | 180 g</code></li><li><code>dinner | salmon fillet, baked | 170 g | kcal=350 p=37 c=0 f=21</code></li><li><code>breakfast | Oats bowl | 1x</code> (a saved meal)</li><li><code>snacks | Egg, whole | 2 eggs</code> (uses the saved serving size)</li><li>A line with only <code>yesterday</code> or <code>2026-10-11</code> dates the lines after it. Otherwise lines go to the day you are viewing.</li></ol></details>`],
  usda:['USDA food search',()=>{const st=S.settings;return lead(...SP_LEAD.usda())+`<div class="stack">
    <label class="field"><span class="micro">API key</span><input class="txt" id="ukey" data-set="settings.usdaKey" data-str="1" value="${esc(st.usdaKey)}" placeholder="Paste key from api.data.gov" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <label class="field"><span class="micro">Results</span><select data-set="settings.branded" data-bool="1"><option value="0" ${!st.branded?'selected':''}>Generic foods only</option><option value="1" ${st.branded?'selected':''}>Include branded products</option></select></label>
    <p class="note">Get a free key at api.data.gov/signup. It stays on this phone.</p>
    </div>`}],
  backup:['Backup',()=>backupLead(['Back up now','data-a="export"'],['Import backup','data-a="import"'])+`<div class="stack">
    ${cloud?'<div id="cloudsec">'+cloudSec()+'</div>':''}
    <p class="note">Keep this file private.</p>
    <div class="card stack"><div class="micro">Snapshots</div><div id="snapinfo">${snapKv()}</div><button class="btn full" data-a="snaps">Restore a snapshot</button></div>
    ${watchSec()}
    ${keptSec()}
    <div style="margin-top:12px">${sech('Erase')}<button class="btn full" data-a="reset">Erase all data</button></div>
    ${foldRow('backups','How backups work',`<p>The file holds your food, weight and training, including your programs. Original files from your old trackers are not in it.</p>
    <p>${cloud?'mTOR keeps a copy of this file for each day in iCloud Drive, and updates it when you leave the app. Find it in Files, in the mTOR folder. Back up now saves one where you choose.'
      :'Your data lives only on this phone. Back up now opens the share sheet: choose Save to Files, then iCloud Drive.'}</p>
    <p>mTOR also keeps snapshots here for the last 7 days you used it, and before each erase, import or restore. ${window.fuelFiles?'Deleting':'Clearing Safari data or deleting'} the app removes them.</p>`)}
    <input type="file" id="imp" accept="application/json,.json" style="display:none">
    </div>`],
  training:['Training program',vTraining],
  bring:['Bring in old data',vBring]
};
function healthPage(){
  const on=healthOn(),last=S.healthRead,when=last?snapWhen({t:last.at}):'',none=!!(last&&last.none);
  const say=on?healthLine():healthBusy?READING:'mTOR can read your weight, burn and workouts from Apple Health, and write what you log.';
  const read=[on?'Read Apple Health':'Connect Apple Health','data-a="healthRead"'+(healthBusy?' disabled':'')],enter=['Enter burn','data-a="healthManual"'];
  const write=on?writeHTML():'',from=write&&writeSet().from,state=healthState(say);
  healthSaid=say;
  // the notice's Try again reads, so the button that reads leaves
  return leadOf(leadLine(say,state,tryAgain('healthRead')),...(state==='fail'?[null,enter]:on?[null,read,enter]:[read,enter]))
    +`<div class="stack">${on?healthNow():''}${write?`<div class="card stack">${write}</div>`:''}${none&&say===NO_HEALTH?`<p class="note">Last read ${when}.</p>`:''}${on?'':'<p class="note">If iOS asks how far back to share, choose all. Older days need it.</p>'}
    ${last&&last.first?`<details><summary>Before and after the first read</summary>${firstTable(last.first)}</details>`:''}</div>${on?appleHTML():''}${on&&window.fuelHealth.scores?scoresHTML():''}
    <div class="stack" style="margin-top:16px">${foldRow('reads','What mTOR reads and writes',`<p>mTOR reads weight, body fat, lean mass, burn and workouts. ${on?'They come in each time you open the app. Sleep, heart and step readings also come in while it is closed, when iOS allows it.':'It reads each time you open the app.'} A day’s burn comes in after the day ends.</p>${from?`<p>mTOR writes food, weights you type and workouts you finish here. It starts with ${shortDate(from)}.</p>`:''}
    <p>A number you type stays, unless Apple Health has one for that day. A weigh-in you delete stays deleted.</p>`)}</div>`;
}
/* the newest of what Apple Health is read for, each with its day. Nothing shows for what the phone does not have */
const agoDay=k=>k===today()?'today':k===addDays(today(),-1)?'yesterday':shortDate(k);
function healthNow(){
  const newest=(o,has)=>Object.keys(o).filter(has).sort().pop(),rows=[],w=latestWeight();
  if(w)rows.push(['Weight',`${r1(toDisp(w.kg))} ${wUnit()}, ${agoDay(w.k)}`]);
  const burn=newest(S.health,k=>k<=today()&&healthTotal(k)>0);if(burn)rows.push(['Burn from your watch',`${fmt(healthTotal(burn))} kcal, ${agoDay(burn)}`]);
  const fat=newest(S.body,k=>bodyFat(k)!=null);if(fat)rows.push(['Body fat',`${r1(bodyFat(fat))}%, ${agoDay(fat)}`]);
  const lifted=newest(S.workouts,k=>S.workouts[k].length);if(lifted)rows.push(['Workouts',`${S.workouts[lifted].length} read, ${agoDay(lifted)}`]);
  return rows.length?`<div class="card body healthnow">${rows.map(([k,v])=>kv(k,v)).join('')}</div>`:'';
}
function keptSec(){
  const ks=keptKeys();if(!ks.length)return '';
  return `<div>${sech('Unreadable data')}<div class="stack"><p class="note">mTOR kept saved data that it could not read. Erase all data does not delete it.</p>${ks.map((k,i)=>`<button class="btn full" data-a="saveBad" data-k="${k}">Save the unreadable file${ks.length>1?' '+(i+1):''}</button>`).join('')}<button class="btn full" data-a="delBad">Delete the unreadable data</button></div></div>`;
}
const backupText=()=>cloud?cloudSays():fileText();
/* that as the first line of a screen. paintCloud draws it again inside #backline, as iCloud answers */
const backupLine=()=>leadLine(backupText(),cloudState(),tryAgain('cloudAgain'));
const backupLead=(...btns)=>leadOf(`<div id="backline">${backupLine()}</div>`,...btns);
function fileText(){
  const ba=backupAge();if(ba===null)return 'No backup file yet.';
  return 'Your last backup was '+shortDate(ymd(new Date(S.meta.lastBackup)))+', '+(ba?plural(ba,'day')+' ago.':'today.');
}
/* a round icon for each page of Settings, from docs/look-culture/screens/source/screens.py */
// the morning note's switch (docs/design/dec29-sleep-causes): a sheet of paper with three lines
const NOTE_ICON='<rect x="5.500" y="3.500" width="13" height="17" rx="2.500"/><path d="M9 8.500h6M9 12h6M9 15.500h3.500"/>';
const SP_ICONS={
  targets:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r="1"/>',
  profile:'<path d="M12 3.500c4.500 0 7.500 2.800 7.500 7 0 4.500-3.200 8-7.600 8-4.400 0-7.400-3.400-7.400-7.800C4.500 6.500 7.500 3.500 12 3.500z"/><path d="M9 10.500h.010M15 10.500h.010M9.500 14c1.500 1.200 3.500 1.200 5 0"/>',
  health:'<path d="M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/><path d="M6.500 12.500h3l1.500-3 2 5 1.500-2h3"/>',
  chat:'<path d="M4 5.500h16v10.500H10l-4 3.500V16H4z"/><circle cx="9" cy="10.700" r="1.300"/><circle cx="15" cy="10.700" r="1.300"/><path d="M10.300 10.700h3.400"/>',
  usda:'<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/><circle cx="9" cy="9.500" r="1.400"/><circle cx="12.200" cy="11.800" r="1"/>',
  training:'<circle cx="6.500" cy="12" r="3.500"/><circle cx="17.500" cy="12" r="3.500"/><path d="M10 11h4M10 13h4"/>',
  backup:'<path d="M9.500 3.500h5M10 3.500v4l-3.500 3v8.500a1.500 1.500 0 0 0 1.500 1.500h8a1.500 1.500 0 0 0 1.500-1.500V10.500L14 7.500v-4"/><path d="M6.500 14h11"/>',
  bring:'<path d="M12 4v10M8 10.500l4 4 4-4M5 14.500v4A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500v-4"/>'
};
/* The two choices for the scores (docs/three-cells.md, "The two choices"): a row of swatches each, under the three cells
   on the chosen card, so the pair shows before he leaves. The cells are an example, with a Load inside its aim, as only
   that one has Load's colour. A tap is saved at once */
const SWATCH={loadColour:v=>CELL_LOADS[v],cardColour:v=>({night:'card-night-blue',soft:'card-soft-light',sunshine:'card-sunshine',violet:'violet'})[v]};
function coloursSec(){
  const pair={},eg={ready:78,band:'Go',load:9.4,loadFrom:8,loadTo:12};
  const rows=Object.entries(COLOUR_PICKS).map(([k,p])=>{
    const on=colourPick(k,S.settings[k]);pair[k]=p.list.find(x=>x[0]===on)[1];
    return `<div class="pick"><div class="picknm"><span class="micro">${p.name}</span><b>${pair[k]}</b></div><div class="swatches" role="group" aria-label="${p.name}">${
      p.list.map(([v,name])=>`<button class="swatch${v===on?' on':''}" data-a="pickColour" data-k="${k}" data-v="${v}" aria-pressed="${v===on}" aria-label="${name}" style="--sw:var(--${SWATCH[k](v)})"></button>`).join('')}</div></div>`}).join('');
  const cells=[bit('sleep',sleepShapes(84)),scoreTor(eg,'',2,cellPick.card),bit('load',loadShapes(eg.load,[eg.loadFrom,eg.loadTo]))];
  return `${sech('Colors')}<div class="card picks"><div class="cell pickshow" data-card="${cellPick.card}" role="img" aria-label="Example of Today’s scores: Load in ${pair.loadColour} on ${pair.cardColour}"><div class="cdials" aria-hidden="true">${
    cells.map(c=>`<div class="ccol"><div class="cdraw">${c}</div></div>`).join('')}</div></div><p class="note">An example. Today shows your own scores on this card.</p>${rows}</div>`;
}
const setFld=(label,path,val,extra='')=>`<label class="field"><span class="micro">${label}</span><input data-set="${path}" inputmode="decimal" value="${esc(val)}" ${extra}></label>`;
/* the head of Settings and of each of its pages: the round Back and the title, as on every page you open */
const setTop=(title,act,back)=>`<div class="readytop"><button class="btn round" ${act} aria-label="Back to ${back}">${chevron(-1)}</button><div><h1>${title}</h1></div></div>`;
function vSettings(){
  const p=ui.sp&&SP[ui.sp]?ui.sp:null;
  if(p){
    const[title,body]=SP[p];
    return setTop(title,'data-a="sp" data-p=""','Settings')+body();
  }
  const T=S.targets,P=S.profile,st=S.settings,ba=backupAge(),u=wUnit(),gname=holding()?'Holding at Maintain':(GOALS.find(x=>x[0]===T.goal)||[])[1]||'Custom';
  const hk=Object.keys(S.health).sort().pop();
  const app=inApp(),last=S.healthRead,set=app?healthOn():!!hk;
  const healthSays=!app?(hk?'Last burn imported: '+niceDate(hk):'Shortcut not set up yet')
    :!set?'Not connected':!last?'Connected':last.none&&!bodyRead().at?'No Health data found':'Last read '+atWhen(lastRead(bodyRead()));
  const due=(ba===null||ba>=7)&&!cloudFresh(); // a fresh copy in iCloud Drive counts as a backup
  const things=thingsToCheck(); // the gear's count, as a list
  const saidAbove=things.length?backupDue():due; // the top of the page has the backup's line
  const top=things.length?`<div class="sec">${sech('Things to check')}<div class="status">${things.map((t,i)=>notice(t.text,t.btns.map((b,j)=>btn(b,!i&&!j,1)).join(''))).join('')}</div></div>`
    :due?backupLead(['Back up now','data-a="export"'])
    :!set?lead(app?'Apple Health is not connected yet.':'Apple Health is not set up yet.',['Set up Health','data-a="sp" data-p="health"'])
    :lead(targetLine(),['Edit targets','data-a="sp" data-p="targets"']);
  const row=(id,sub,bad)=>`<button class="row" data-a="sp" data-p="${id}"><span class="ricon${id==='health'?' pink':''}" aria-hidden="true"><svg viewBox="0 0 24 24">${SP_ICONS[id]}</svg></span><span class="nm">${SP[id][0]}${sub?`<small>${bad?`<span class="chip sun">${sub}</span>`:sub}</small>`:''}</span>${CHEV}</button>`;
  return `${setTop('Settings','data-a="home"',hasToday()?'Today':'Foods')}${top}
  <div class="sec">${sech('You')}<div class="card list inset">
    ${row('targets',gname+' · '+fmt(aimFor(false).kcal)+' kcal '+(restPays()?'on rest days':'a day')+(trainSays()?' · '+fmt(aimFor(true).kcal)+' on training days':'')+' · '+r0(T.p)+' g protein'+(T.goalKg?' · goal '+r1(toDisp(T.goalKg))+' '+u:''))}
    ${row('profile',(P.sex==='f'?'Female':'Male')+' · '+P.age+' years · '+P.heightCm+' cm · weight in '+u)}
    ${hasToday()?`<button class="row switch" data-a="morningNote" role="switch" aria-checked="${morningNoteOn()}"><span class="ricon" aria-hidden="true"><svg viewBox="0 0 24 24">${NOTE_ICON}</svg></span><span class="nm">Morning note<small>${morningNoteOn()?'Asks how you woke up before your scores show.':'Off. Your scores show as mTOR opens.'}</small></span><i aria-hidden="true"></i></button>`:''}
  </div></div>
  ${hasToday()?`<div class="sec" id="colours">${coloursSec()}</div>`:''}
  <div class="sec">${sech('Data in')}<div class="card list inset">
    ${row('health',healthSays)}
    ${row('chat','Shortcut prompt and steps')}
    ${row('usda',st.usdaKey?'Using your API key':'Using the shared demo key')}
    ${row('training',Object.keys(blocks()).length?'Current block: '+esc(blocks()[S.training.current].program.name):'No training program yet')}
  </div></div>
  <div class="sec">${sech('Keep it safe')}<div class="card list inset">
    ${row('backup',saidAbove?'':cloudNewer()?'Copied to iCloud Drive '+dayAgo(cloud.uploaded):ba===null?'Never backed up':ba?'Last backup '+shortDate(ymd(new Date(S.meta.lastBackup)))+', '+plural(ba,'day')+' ago':'Backed up today',due)}
    ${row('bring','Your Meso and mTOR files from before')}
  </div></div>
  <div id="buildsec">${buildSec()}</div><div class="setfoot">${MARK}</div>`;
}

/* ---------- sheets ---------- */
function openHealthManual(k0){
  ctx.burn={text:'',day:today()};
  const k=k0||addDays(today(),-1),h=S.health[k]||{};
  sheet('Burn from your watch',`<div class="stack"><p class="ans">Enter the kcal your watch shows for the day.</p><label class="field"><span class="micro">Date</span><input type="date" id="hd" value="${k}" max="${today()}"></label>
  <div class="grid2"><label class="field"><span class="micro">Active kcal</span><input id="ha" inputmode="decimal" value="${h.active||''}"></label><label class="field"><span class="micro">Resting kcal</span><input id="hr" inputmode="decimal" value="${h.resting||''}"></label></div>
  ${inApp()?'<p class="note">For the last week, Apple Health’s numbers replace these at the next read.</p>':'<label class="field"><span class="micro">Or paste Shortcut output</span><input class="txt" id="hp" placeholder="2026-10-11 active=612 resting=1890"></label>'}
  <button class="btn pri full" data-a="healthOk">Save</button></div>`,'Apple Health');
}
async function openSnaps(){
  let sn=[];try{sn=await snapList();ui.snaps=sn}catch(e){}
  sheet('Snapshots',`<div class="stack"><p class="ans">Restore replaces what is on this phone. You can undo it.</p><div class="card list">${sn.length?sn.map(x=>`<button class="row" data-a="snapRestore" data-k="${esc(x.k)}"><span class="nm">${snapWhen(x)}<small>${x.why?esc(x.why):'automatic'} · ${plural(x.days,'day')} logged</small></span><span class="k act">Restore</span></button>`).join(''):'<div class="empty">No snapshots yet. One is saved each day you use mTOR.</div>'}</div>
  <button class="btn pri full" data-a="close">Keep what I have</button></div>`,'Backup');
}

/* ---------- actions ---------- */
Object.assign(A,{
  snooze(){undoable('Backup reminder hidden today',()=>S.meta.snooze=today())},
  goal(d){setGoal(d.g);save();render()},
  savePace(){
    const key=S.targets.goal+'Pct',typed=$('#pace').value.trim(),v=Math.round(num(typed)*100)/100;
    if(!typed&&S.targets[key])return undoable('Pace cleared',()=>delete S.targets[key]);
    if(!okPace(v))return toast(`Enter a pace from ${PACE_LOW} to ${PACE_HIGH}% a week.`);
    if(S.targets[key]===v)return toast('Pace saved');
    undoable('Pace saved',()=>S.targets[key]=v);
  },
  usePace(){const g=S.targets.goal;undoable('Pace saved',()=>S.targets[g+'Pct']=PACE[g])},
  // as when it switches by itself: the arrival stays, so a new goal weight can start the cut or bulk again
  goalHold(){undoable('Goal set to Maintain',()=>changeGoal(()=>{const r=reachedGoal();S.targets.goal='maintain';if(r)r.switched=r.seen=true}))},
  goalKeep(){undoable('Goal kept',()=>changeGoal(()=>{const r=S.goalReached;S.targets.goal=r.from;
    if(atOrPast(r.from)){delete r.switched;r.keep=r.seen=true}
    else delete S.goalReached; // not there now, as after a wrong weigh-in: the real arrival is still to be noted
  }))},
  goalSeen(){S.goalReached.seen=true;save();render()},
  // only false turns the note off. Turned off while it waits, the scores show at once
  morningNote(){S.settings.morningNote=!morningNoteOn();ui.note=null;save();render()},
  trainOn(){
    const T=S.targets;
    // Kcal may have been lowered while it was off: rest days do not pay into too little until that is chosen again
    if(!T.trainOn&&restTooLow(T.trainFrom,T.trainDays,trainExtra()))return undoable(REST_LOW_ON,()=>{S.targets.trainOn=true;delete S.targets.trainFrom});
    T.trainOn=!T.trainOn;save();render();
  },
  trainFrom(d){
    const T=S.targets;if(T.trainFrom===d.v)return;
    // the program's days for this week, or the typed number first. With neither fitting this choice, the field is left empty
    const plan=weekPlanDays(),typed=T.trainDays,days=(T.trainDaysOwn?[typed,plan]:[plan,typed]).find(n=>n>=1&&n<=maxTrainDays(d.v));
    if(restTooLow(d.v,days,trainExtra()))return toast(REST_LOW);
    undoable('Saved',()=>{const now=S.targets;now.trainFrom=d.v;if(days)now.trainDays=days;else delete now.trainDays;if(!days||days!==typed||days===programDays())delete now.trainDaysOwn});
  },
  tmode(d){
    const T=S.targets;if(T.mode===d.m)return;
    if(d.m==='pct'){const k=T.p*4+T.c*4+T.f*9;if(k){T.pp=r0(T.p*400/k);T.pc=r0(T.c*400/k);T.pf=100-T.pp-T.pc}applyPct()}
    T.mode=d.m;save();render();
  },
  saveGoalW(){
    // stopped: the goal went to Maintain at the goal weight. That is kept until a goal weight not reached yet
    const v=num($('#gw').value),r=S.goalReached,stopped=!!r&&!!r.switched&&S.targets.goal==='maintain';
    if(!v)return undoable('Goal weight cleared',()=>changeGoal(()=>{if(!stopped)delete S.goalReached;S.targets.goalKg=0}));
    const kg=fromDisp(v);if(kg<25||kg>320)return toast(weightRange());
    if(S.targets.goalKg&&r1(toDisp(S.targets.goalKg))===v)return toast('Goal weight saved'); // saved as shown: no change
    undoable('Goal weight saved',()=>changeGoal(()=>{
      S.targets.goalKg=Math.round(kg*1000)/1000;
      if(stopped){if(pastGoal(r.from))return;S.targets.goal=r.from}
      delete S.goalReached;
    }));
  },
  snaps(){openSnaps()},
  snapRestore(d){const rec=(ui.snaps||[]).find(x=>x.k===d.k);if(rec)restoreSnap(rec)},
  recover(){if(ui.recover)restoreSnap(ui.recover)},
  recoverNo(){dropOffer();addWaiting();render()},
  healthManual(d){openHealthManual(d&&d.k&&d.k!==today()?d.k:null)},
  healthRead(){
    if(document.body.classList.contains('sheet'))closeSheet();
    askHealth(true);render();
  },
  healthWrite(){
    const w=writeSet();if(!w)return;
    if(w.off)delete w.off;else w.off=true;
    try{localStorage.setItem(HEALTH_WRITE,JSON.stringify(w))}catch(e){return toast('That could not be saved. Try again.')}
    writeHealth(true);render();
  },
  healthOk(){
    const hp=$('#hp'),pasted=hp?hp.value.trim():'';
    const back=keep();
    if(pasted){const r=parseHealth(pasted,ctx.burn.day);if(!r.n&&!r.w)return toast('Could not read that. Use: 2030-01-15 active=612 resting=1890')}
    else{const k=$('#hd').value,a=num($('#ha').value),r=num($('#hr').value);if(!k||a+r<=0)return toast('Pick a date and enter active or resting kcal.');applyHealth([{k,active:r0(a),resting:r0(r)}])}
    closeSheet();render();done('Saved',back);
  },
  async export(){
    const prev=S.meta.lastBackup;
    S.meta.lastBackup=Date.now(); // stamped into the file too, so a restore knows its own age
    const text=madeBackup();
    if(text===null){S.meta.lastBackup=prev;return toast(NOT_MADE)}
    if(!await shareFile('mtor-backup-'+today()+'.json',text,'application/json')){S.meta.lastBackup=prev;return}
    save();render();toast('Backup saved'); // about the file, so it shows even if this save fails
    // the replace button takes Back up now's place: a second tap of a double tap must not press it
    if(rep){rep.backed=true;drawReplace();if(!rep.erase)coverTaps()}
  },
  reopen(){
    load();if(unopened)return toast('Still could not be opened.');
    opened();
  },
  retry(){
    if(save()){render();done('Saved');askOpenScores()} // what did not save may be a watch workout, which Load counts
    else toast(bad&&!bad.k?'Still not saved. Tap Save the unreadable file first.':'Still not saved. Free up storage'+(window.fuelFiles?'':' or turn off Private Browsing')+', then try again.');
  },
  async saveBad(d){ // once the text is in a file it is safe: the notice ends and what is on screen is saved
    const k=d.k,i=keptKeys().indexOf(k);let text;
    try{text=k?store().getItem(k):bad.text}catch(e){return toast('That file could not be opened. Try again.')}
    const how=await shareFile('mtor-unreadable-'+today()+(i>0?'-'+(i+1):'')+'.txt',text,'text/plain');
    if(!how)return;
    if(!bad||(k&&k!==bad.k))return toast('File saved');
    // with no copy kept on this phone, only a finished share proves the file exists. A download is asked about
    if(!bad.k&&how!=='shared'){bad.ask=true;return showBar()}
    await endBad();
  },
  async badOk(){if(bad&&bad.ask)await endBad()},
  delBad(d,el){
    if(!twoTap(el,'delBad','Tap again. This cannot be undone'))return;
    try{readKept([]).reverse().forEach(k=>store().removeItem(k))} // newest first: a failure leaves no gap to hide a copy
    catch(e){
      try{if(bad&&bad.k&&store().getItem(bad.k)===null)closeBad()}catch(x){} // the notice's own copy went before the failure
      // the button gets its label back. A redraw also drops removed copies, but with none it can list it drops the button too
      if(keptKeys().length)render();else{delete el.dataset.armed;el.textContent=el.dataset.orig}
      return toast('The unreadable data could not be deleted. Try again.');
    }
    if(bad&&bad.k)closeBad(); // a text that never got a copy stays, and so does its notice
    save();render();done('Unreadable data deleted');
  },
  dropWatch(d,el){if(twoTap(el,'dropWatch','Tap again. This cannot be undone'))dropWatch()},
  import(){$('#imp').click()},
  loadProgram(){$('#progfile').click()},
  useBlock(d){if(hasKey(blocks(),d.id))undoable('Current block: '+blocks()[d.id].program.name,()=>S.training.current=d.id)},
  sp(d){folds.clear();ui.sp=d.p||null;ui.lost=null;if(!ui.sp)ui.date=today(); /* Things to check acts on today */window.scrollTo(0,0);render();if(ui.sp==='bring')keptInfo();if(ui.sp==='health')askScores();if(ui.sp==='backup')checkCloud()},
  scoresAsk(){const got=bodyRead();if(got.nothing||got.waits==='failed')askHealth(true);scores=null;render();askScores()},
  appleAsk(){ // Apple's scores are read as the page is drawn
    render();
    try{if(window.fuelHealth.apple())return}catch(e){}
    toast('Your saved scores still could not be read.');
  },
  healthRewrite(){writeTried=true;writeHealth(true)},
  cloudAgain(){
    cloudBad='';cloudStale=cloudWanted=true;
    cloud={...cloud,checked:false};render(); // checking, until the app answers
    checkCloud();dailyCopy(true); // the look in the folder, then the copy again
  },
  shareApple(){sharing=true;render();try{window.fuelHealth.shareApple()}catch(e){appleShared('false')}},
  bringPick(){$('#oldfiles').click()},
  async saveOld(d){const f=(ui.kept||[]).find(x=>x.k===d.k);if(f&&await shareFile(f.name,f.bytes,'application/json'))toast('File saved')},
  editGoal(){ui.tab='settings';ui.sp='targets';window.scrollTo(0,0);render()},
  pickColour(d){if(!hasKey(COLOUR_PICKS,d.k)||colourPick(d.k,d.v)!==d.v||S.settings[d.k]===d.v)return;S.settings[d.k]=d.v;save();render()}, // only one of the choices, and saved at once
  reset(){
    askReplace({next:seed(),why:'before erase',erase:true,title:'Erase all data',micro:'Backup',
      msg:()=>'All data erased'+(keptKeys().length?'. Unreadable data is still on Backup':'')});
  },
  repOk(){doReplace()},
});
