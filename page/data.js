'use strict';
/* The saved data and what is worked out from it: constants, dates and numbers, load and save, day totals, targets, burn,
   Apple Health, and what goes to and comes from the watch. Loaded first: every other file uses it. */

/* ---------- helpers ---------- */
/* the newest v of saved data this page knows. A change that an older page must not write over raises it. Raising it
   is not enough: only seed() writes it, so a new phone. Loaded and restored data keeps its own v, which save() writes
   back. Set v on that data before its first save, or a rolled back page takes it as its own and writes over it */
const DATA_VERSION=1;
const NIGHT_ENDS=4; // food logged before this hour is a snack of the night, as on the watch (`Day.meal`)
const LS='fuel.v1', SLOTS=['Breakfast','Lunch','Dinner','Snacks'], KG_PER_LB=0.45359237, OZ=28.3495, KCAL_PER_KG=7700;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const z2=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+z2(d.getMonth()+1)+'-'+z2(d.getDate());
const parseD=k=>{const[a,b,c]=k.split('-').map(Number);return new Date(a,b-1,c)};
const addDays=(k,n)=>{const d=parseD(k);d.setDate(d.getDate()+n);return ymd(d)};
const dayDiff=(a,b)=>Math.round((parseD(b)-parseD(a))/864e5);
const today=()=>ymd(new Date());
const clockOffset=at=>0-new Date(at).getTimezoneOffset(); // minutes the clock is ahead of UTC then: -300 five hours behind (and never -0)
const realDate=k=>ymd(parseD(k))===k; // false for a date there is not, such as Feb 30
/* one rule for every typed or pasted number: a comma before exactly three digits separates thousands (1,250),
   unless the number starts with 0 (0,125). Any other single comma is a decimal comma (80,5). */
const plainNum=s=>String(s??'').replace(/\d+(?:[.,]\d+)*/g,t=>t[0]==='0'?t:t.replace(/^\d+(?:,\d{3}(?!\d))+/,m=>m.replace(/,/g,'')));
const num=v=>{const n=parseFloat(plainNum(v).replace(',','.'));return isFinite(n)?n:0};
const r0=n=>Math.round(n), r1=n=>Math.round(n*10)/10;
const fmt=n=>r0(n).toLocaleString('en-US');
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* a date more than 11 months before today is written with its year: without it, two years' same day read alike */
const oldDay=k=>{const t=parseD(today()),y=t.getFullYear(),m=t.getMonth()-11,end=new Date(y,m+1,0).getDate();return k<ymd(new Date(y,m,Math.min(t.getDate(),end)))};
const written=(k,as)=>parseD(k).toLocaleDateString('en-US',oldDay(k)?{...as,year:'numeric'}:as);
const niceDate=k=>written(k,{weekday:'short',month:'short',day:'numeric'});
const shortDate=k=>written(k,{month:'short',day:'numeric'});
/* without the year, for where it has no room: a chart's ticks between its ends, and the large title on Today */
/* a time as the clock showed it where he was. zone: its time zone, as the app gives it. Without one, or with a name the
   browser does not know, it is by the clock here */
function clockIn(d,zone){
  const as={hour:'numeric',minute:'2-digit'};
  if(zone)try{return d.toLocaleTimeString('en-US',{...as,timeZone:zone})}catch(e){}
  return d.toLocaleTimeString('en-US',as);
}
const monthDay=k=>parseD(k).toLocaleDateString('en-US',{month:'short',day:'numeric'});
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const andList=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]||'';
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* Today (docs/today-health.md). The score's name is written here and nowhere else in the page; FuelCore has its own in
   BodyScores.name, and a test keeps the two the same */
const SCORE='ATP'; // the data, the app's replies and the code still say ready
const A={}; // what each tap does, by its data-a. Each file adds its own under "actions"

/* ---------- state ---------- */
/* The two choices for the scores (docs/three-cells.md, "The two choices"), kept in the settings under these names.
   list: [the saved word, its name], in the order Settings shows them. first: what a new phone has, and what a word
   that is not known counts as (docs/watch-sync.md, "The two colours in the pack") */
const COLOUR_PICKS={
  loadColour:{name:'Load color',first:'grape',list:[['jade','Jade'],['spring','Spring green'],['grape','Grape'],['sunny','Sunny'],['turquoise','Turquoise']]},
  cardColour:{name:'Card color',first:'night',list:[['night','Night blue'],['soft','Soft light'],['sunshine','Sunshine'],['violet','Violet']]}};
const colourPick=(k,v)=>COLOUR_PICKS[k].list.some(x=>x[0]===v)?v:COLOUR_PICKS[k].first;
function seed(){
  const f=(name,kcal,p,c,f_,serving)=>({id:uid(),name,kcal,p,c,f:f_,serving:serving||null,src:'seed'});
  const foods=[
    f('Oats, rolled, dry',379,13.2,67.7,6.5),
    f('Raspberries',52,1.2,11.9,0.7),
    f('Mixed berries, frozen',50,0.8,12,0.4),
    f('Chia seeds',486,16.5,42.1,30.7),
    f('Almond milk, unsweetened',15,0.6,0.6,1.2),
    f('Yogurt, plain, whole milk',61,3.5,4.7,3.3),
    f('Protein powder, whey',400,80,8,6,{label:'scoop',g:30}),
    f('Egg, whole',143,12.6,0.7,9.5,{label:'large egg',g:50}),
    f('Bacon, cooked',468,34,1.7,35,{label:'strip',g:8}),
    f('Chicken breast, cooked',165,31,0,3.6),
    f('Ground beef 90/10, cooked',217,26.1,0,11.8),
    f('Ground turkey 93/7, cooked',213,27.1,0,11.6),
    f('Pasta, cooked',158,5.8,30.9,0.9),
    f('Brown rice, cooked',123,2.7,25.6,1),
    f('Arugula',25,2.6,3.7,0.7)
  ];
  const id=n=>foods.find(x=>x.name.startsWith(n)).id;
  const meals=[
    {id:uid(),name:'Oats bowl',items:[['Oats',50],['Raspberries',100],['Mixed berries',50],['Chia',20],['Almond milk',70],['Yogurt',60],['Protein powder',30]].map(([n,g])=>({foodId:id(n),g}))},
    {id:uid(),name:'Eggs and bacon',items:[{foodId:id('Egg'),g:150},{foodId:id('Bacon'),g:16}]},
    {id:uid(),name:'Chicken and rice',items:[{foodId:id('Chicken'),g:227},{foodId:id('Brown rice'),g:225}]},
    {id:uid(),name:'Beef and pasta',items:[{foodId:id('Ground beef'),g:227},{foodId:id('Pasta'),g:225}]}
  ];
  return {v:DATA_VERSION,foods,meals,days:[],meta:{lastBackup:0,snooze:''},log:{},weights:{},mornings:{},weightBy:{},weightTyped:{},health:{},body:{},workouts:{},goalDays:{},targetHistory:{},
    targets:{kcal:2600,p:190,c:290,f:75,mode:'g',pp:30,pc:45,pf:25,goal:'custom',goalKg:0},
    profile:{sex:'m',age:35,heightCm:178,activity:1.55},
    settings:{unit:'lb',usdaKey:'',branded:false,morningNote:true,loadColour:COLOUR_PICKS.loadColour.first,cardColour:COLOUR_PICKS.cardColour.first}};
}
/* The targets, and then the profile too, are still those a new phone starts with. Nothing keeps a mark of it: one value
   that is not seed()'s, now or on a day before, means the targets were set, and then nothing says STARTING */
const STARTING='Starting numbers. Set your own.';
function startingTargets(){
  const d=seed().targets,same=o=>['kcal','p','c','f'].every(k=>o[k]===d[k]);
  // a field seed() does not have, such as a training day target, counts once it holds something
  return Object.entries(S.targets).every(([k,v])=>hasKey(d,k)?v===d[k]:!v||v==='ask')
    &&Object.values(S.targetHistory).every(h=>same(h)&&!h.train&&!h.pct);
}
const startingProfile=()=>startingTargets()&&Object.entries(seed().profile).every(([k,v])=>S.profile[k]===v);
/* The morning note (docs/design/dec29-sleep-causes, "What is stored"): S.mornings[the day he woke]={at, rested: 1 to 5,
   drinks, ill}. A question with no answer has no field, and a skipped day has `at` alone. Only false turns the note off:
   data from before the switch has no value, and asks */
const morningNoteOn=()=>S.settings.morningNote!==false;
let S,fresh=false,snapT=0;
/* The iPhone app keeps the data in files on the phone, which the watch can be sent: there window.fuelFiles is set
   (apple/Phone/bridge.js), with the same three calls as browser storage. A browser has none and uses its own storage.
   The data and the notes about an unreadable copy of it go through here; small screen choices stay in localStorage */
const store=()=>window.fuelFiles||localStorage;
/* saved data that cannot be read is copied to its own name and never written over.
   bad = {text, k: the name it is kept under, or null if storage refused the copy}, while the bar offers it */
const BAD=LS+'.unreadable', BAD_OPEN=BAD+'.open', BAD_DAY=BAD+'.day', BAD_SINCE=BAD+'.since', BAD_OFFER=BAD+'.offer';
let bad=null,badDay='',badSince='',barHtml=''; // the last and the first day unreadable data was found
function markBadDays(){try{store().setItem(BAD_DAY,badDay);store().setItem(BAD_SINCE,badSince)}catch(e){}}
function keepAside(text){
  try{
    let k=BAD,old;
    for(let i=1;(old=store().getItem(k))!==null&&old!==text;i++)k=BAD+'.'+i; // an earlier kept copy stays too
    if(old===null)store().setItem(k,text);
    store().setItem(BAD_OPEN,k);
    return k;
  }catch(e){return null}
}
function closeBad(){bad=null;try{store().removeItem(BAD_OPEN)}catch(e){}showBar()} // the kept copy itself stays
function readKept(out){ // every kept copy, oldest first. Throws at one that cannot be read
  for(let k=BAD;store().getItem(k)!==null;k=BAD+'.'+out.length)out.push(k);return out;
}
function keptKeys(){const out=[];try{readKept(out)}catch(e){}return out} // as many as can be read
/* in the app the data file can be there and fail to open. That is not an empty phone: nothing is shown or saved
   until it opens. A browser with no storage still starts empty, and says that nothing is saved.
   Data from a newer mTOR, such as after a roll back, is left alone the same way, here and in a browser */
let unopened=false,newer=false;
function load(){
  let raw=null,open=null,j=null;
  unopened=false;
  try{raw=store().getItem(LS)}catch(e){unopened=!!window.fuelFiles}
  readText=raw;unseen=[];stamps={};
  try{j=JSON.parse(raw)}catch(e){}
  newer=!!j&&j.v>DATA_VERSION;
  if(newer)unopened=true;
  document.body.classList.toggle('unopened',unopened);
  if(unopened){S=seed();normalize(S);showBar();return} // S only so that the timers have something to look at
  try{open=store().getItem(BAD_OPEN)}catch(e){}
  if(j&&Array.isArray(j.foods)){S=j;common=raw;takeStamps(S)}
  else{
    S=seed();common=JSON.stringify(S);
    if(raw===null)fresh=true;
    else{ // nothing is saved over it until there is a change
      bad={text:raw,k:keepAside(raw)};
      try{badSince=store().getItem(BAD_SINCE)||store().getItem(BAD_DAY)||''}catch(e){}
      badDay=today();badSince=badSince||badDay;markBadDays();
    }
  }
  try{badDay=badDay||store().getItem(BAD_DAY)||'';badSince=badSince||store().getItem(BAD_SINCE)||badDay}catch(e){}
  try{if(!bad&&open){const text=store().getItem(open);if(text!==null)bad={text,k:open}}}catch(e){} // still unanswered from an earlier open. A copy that cannot be read is asked about next time
  normalize(S);
  if(fresh)save();
  showBar();
}
function normalize(S){ // fill in what older or imported data does not have
  const d=seed();
  for(const k of ['targets','profile','settings','meta'])S[k]=Object.assign({},d[k],S[k]||{});
  for(const k of ['log','weights','mornings','weightBy','weightTyped','health','body','workouts','goalDays','targetHistory'])S[k]=S[k]||{};
  S.meals=S.meals||[];S.days=S.days||[];
  delete S.settings.loadLook; // the pick of the Load look, which is gone: known or not, it stops nothing
  for(const k in COLOUR_PICKS)S.settings[k]=colourPick(k,S.settings[k]); // no choice yet, or a word that is not known: the first one
  if(S.training)for(const[id,b]of Object.entries(S.training.blocks||(S.training.blocks={})))S.training.blocks[id]={...newLogs(),...b};
  // a cut saved before cuts named their exercise is for the one in the slot now. With no such slot there is no telling, so it goes
  for(const b of Object.values(blocks(S)))for(const k in b.cuts)if(!b.cutFor[k]){const slot=slotAt(b.program,k);if(slot)b.cutFor[k]=exIn(b,k,slot);else delete b.cuts[k]}
  // a workout saved before `saved` was kept says so only in its times, which go when its sets change. An id that is not one stays out: a backup with it would not open
  for(const b of Object.values(blocks(S)))for(const[k,t]of Object.entries(b.times))if(isId(t.from)&&!(b.saved||{})[k])(b.saved||(b.saved={}))[k]=t.from;
  // sets brought in before they were marked. mTOR's own tick records its time, so only a tracker's set is ticked or dated without one
  for(const b of Object.values(blocks(S)))for(const x of b.sets)if(x.at===undefined&&(x.done||x.date))x.brought=true;
}
const dropUndo=()=>{if(toast.undo&&!arriving){toast.undo=null;taken=[];$('#toast').classList.remove('on')}}; // a newer change: an older undo would wipe it
/* What the watch or Apple Health sends is the exception: a waiting Undo stays. The data from before and after is noted in
   `taken`, as for another window's save, and the Undo puts what came back in. beforeArrival is called before anything
   changes, and saveArrived saves in place of save. The redraw's save of a target that what came has moved counts too */
let arriving=false,keptLast=null; // keptLast: the newest copy from keep(). done() gives it to its Undo, as `from`
const beforeArrival=()=>toast.undo&&toast.undo.from?JSON.stringify(S):null; // an Undo with no copy goes, as at any save
function saveArrived(before){
  if(!before)return save();
  arriving=true;
  try{save();syncGoal()}finally{arriving=false}
  const after=JSON.stringify(S);
  if(undoKeeps(before,after))taken.push([before,after]);else dropUndo();
}
/* false when the Undo could not both take its change back and leave what came, such as a watch set for the set just
   ticked here: then it goes, as at any save. So does the Undo of a restore or an erase, which what came was not sent to,
   and one of a goal, goal weight or pace when what came reached the goal. Left out are the numbers mTOR works out again
   from the rest: calories, macros, the training days' calories and the week's count of them, and the burn correction */
function undoKeeps(before,after){
  const read=text=>{
    const{targetHistory,usedCorrection,targets:{kcal,p,c,f,trainKcal,trainPlan,...targets},...data}=readable(text);
    return{...data,targets};
  };
  const from=read(toast.undo.from),made=read(taken.length?taken[0][0]:before); // made: with the change, before anything came
  if(from.replacedAt!==made.replacedAt||from.erasedAt!==made.erasedAt)return false;
  const was=read(before),now=read(after),goal=d=>['goal','goalKg','losePct','bulkPct','atGoal'].map(k=>d.targets[k]);
  if((was.targets.goal!==now.targets.goal||!same(was.goalReached,now.goalReached))&&!same(goal(from),goal(made)))return false;
  let back=read(toast.undo.from);
  for(const[a,b]of[...taken,[before,after]])back=merge(read(a),back,read(b));
  return holds(was,now,back)&&holds(made,from,back);
}
/* true when `got` has every change from `was` to `now`. A day of the log with no record is an empty one */
function holds(was,now,got){
  if(same(was,now)||same(now,got))return true;
  if(isDayLog(was)||isDayLog(now)){was=was||noDayLog();now=now||noDayLog();got=got||noDayLog()}
  if(!now||!got||typeof now!=='object'||typeof got!=='object')return false;
  if(Array.isArray(now)){
    const o=rowsOf(was||[]),n=rowsOf(now),g=rowsOf(got);
    if(o&&n&&g)return [...new Set([...o.keys(),...n.keys()])].every(k=>holds(o.get(k),n.get(k),g.get(k)));
  }
  return [...new Set([...Object.keys(was||{}),...Object.keys(now)])].every(k=>holds((was||{})[k],now[k],got[k]));
}
/* A save writes the whole data file, and on the iPhone the page waits for it. A number typed in a set is in S at once and
   is saved half a second after the last key. A tick, like any save, takes it along. Leaving the field or the app saves it at once */
let typedT=0,typedDue=false;
function saveSoon(){dropUndo();typedDue=true;clearTimeout(typedT);typedT=setTimeout(saveTyped,500)}
function saveTyped(){if(typedDue)save()}
const snapSoon=()=>{clearTimeout(snapT);snapT=setTimeout(()=>{if(!late)snapshot().catch(()=>{})},1500)}; // with late, S lacks what the other window saved
function save(){
  dropUndo();clearTimeout(typedT);typedDue=false;
  try{
    if(unopened)throw new Error('not opened'); // what is on screen is not the data
    if(bad&&!bad.k&&!(bad.k=keepAside(bad.text)))throw new Error('no copy yet'); // never write over the only copy
    for(const[was,now]of redone)merge(readable(was),S,readable(now)); // an undo takes back only what was done here
    heldSave=false;if(takeOther(true)&&!heldSave)setTimeout(drawOther);
    if(unopened)throw new Error('newer data');
    followProgramDays();keepTargets();
    if(!heldSave)write(S,common);save.ok=true;
  }catch(e){save.ok=false}
  showBar();
  queuePack();queueWrite();queueCopy();
  if(ui.tab==='today'&&ui.card)askBody(); // a weigh-in logged from a page changes what it shows
  snapSoon();
  return save.ok;
}

/* ---------- two windows ---------- */
/* The website can be open in more than one window. Each has its own S, and all share one saved text (docs/ARCHITECTURE.md,
   "Two windows"). Before a save, and when another window saved, what is stored is taken into S first: what changed there
   since both last had the same, and here too. The iPhone app has one page and does none of this.
   readText: the stored text as this window last read or wrote it. common: the text both had, which tells whose change is whose.
   stamps: how many saves of each window the stored text holds. It is saved with the data as `saves`, and never kept in S.
   unseen: this window's saves that no other window's text was seen to hold: {n, before: the common text at that save}.
   Two saves at the same moment, or one by a page from before this, can leave one out. It is then put back from there.
   taken: what was taken in while an Undo may still come, from another window, the watch or Apple Health, as [before, after],
   so that the Undo leaves it. redone: those, during an Undo */
const shared=()=>!window.fuelFiles, WINDOW_ID=uid(), MAX_WINDOWS=50, MAX_UNSEEN=4;
let readText=null,common=null,stamps={},saves=0,unseen=[],taken=[],redone=[],late=false,heldSave=false,pressing=false; // late: another window's save waits for the open sheet, or for the end of a press
function takeStamps(j){stamps=isObj(j.saves)?j.saves:{};delete j.saves}
function readable(text){const j=JSON.parse(text);delete j.saves;normalize(j);return j}
const inUse=()=>sheetOpen()||pressing; // an editor, or the button under the finger, still needs the data it was drawn from
function write(data,before){
  if(!shared())return store().setItem(LS,JSON.stringify(data));
  const n=saves+1,{[WINDOW_ID]:_,...others}=stamps,next={...Object.fromEntries(Object.entries(others).slice(1-MAX_WINDOWS)),[WINDOW_ID]:n};
  const text=JSON.stringify({...data,saves:next});
  store().setItem(LS,text);
  saves=n;stamps=next;unseen.push({n,before});readText=common=text;
  if(unseen.length>MAX_UNSEEN)unseen.splice(0,2,{n:unseen[1].n,before:unseen[0].before}); // each holds a whole text
}
/* takes in what another window saved. True when there was something. saving: a save follows. Without one, a change made
   here that the other window's text left out is saved again */
function takeOther(saving){
  if(!shared())return false;
  const raw=store().getItem(LS);
  if(raw===null||raw===readText)return false;
  let j=null;try{j=JSON.parse(raw)}catch(e){}
  if(j&&j.v>DATA_VERSION){newer=unopened=true;document.body.classList.add('unopened');return true} // a newer page is open too: this one writes no more
  if(!j||!Array.isArray(j.foods)){ // damaged: kept, and what is here is saved over it
    if(saving&&!keepAside(raw))throw new Error('no copy yet');
    return false;
  }
  takeStamps(j);normalize(j);
  const lost=unseen.find(w=>!(stamps[WINDOW_ID]>=w.n)),was=lost?lost.before:common;
  if(saving&&inUse()){ // both changes are stored, and S stays as the editor knows it. The rest comes in once it is closed
    keepTargets();
    const mine=JSON.stringify(S),both=JSON.parse(mine);
    merge(readable(was),both,j);unseen=[];write(both,was);
    common=mine;readText=null;late=heldSave=true;
    return true;
  }
  merge(readable(was),S,j);
  if(saving||toast.undo)taken.push([was,raw]);
  readText=common=raw;unseen=[];
  if(bad&&bad.k&&store().getItem(BAD_OPEN)===null){bad=null;showBar()} // dealt with in the other window
  if(lost&&!saving&&!same(S,readable(raw)))save();
  return true;
}
/* another window saved, or this one is looked at again. A sheet was opened on the data as it was, so it is left alone:
   its own save stores both, and closing it takes the rest in */
function otherSaved(){
  if(!shared()||unopened)return;
  if(inUse()){late=true;return}
  if(late)snapSoon();
  late=false;
  try{if(takeOther())drawOther()}catch(e){} // storage that cannot be read shows at the next save
}
function drawOther(){if(pressing)drawWaits=true;else if(!sheetOpen()){drawWaits=false;render(true)}}
let drawWaits=false;
/* puts into `mine` what changed from `was` to `theirs`. Rows and fields are changed in place, as the screen and an open
   editor hold on to them. Changed in both: a field keeps this window's. A row deleted in one and changed in the other stays */
const WHOLE=new Set(['program','serving','usedCorrection','goalReached','trainPlan']); // no mix of two makes sense
const AMOUNT=['g','kcal','p','c','f']; // of an eaten food: the grams and what they come to are one window's, never a mix
function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a))return a.length===b.length&&a.every((x,i)=>same(x,b[i]));
  for(const k in a)if(!same(a[k],b[k]))return false;
  for(const k in b)if(a[k]===undefined&&b[k]!==undefined)return false;
  return true;
}
const rowName=x=>!isObj(x)?null:x.id?'id '+x.id:x.set!==undefined?['set',x.cycle,x.day,x.slot,x.set,x.exercise].join('|'):x.foodId?'food '+(x.slot||'')+'|'+x.foodId:null;
function rowsOf(a){ // a list by the names of its rows, two alike counted apart. null for a list of something else
  const out=new Map(),n={};
  for(const x of a){const k=rowName(x);if(k===null)return null;n[k]=(n[k]||0)+1;out.set(k+' '+n[k],x)}
  return out;
}
function merge(was,mine,theirs,name){
  if(same(mine,theirs)||same(was,theirs))return mine;
  if(!WHOLE.has(name)&&isObj(mine)&&isObj(theirs)){
    const old=isObj(was)?was:{},keys=new Set([...Object.keys(mine),...Object.keys(theirs)]);
    if('g' in mine&&'kcal' in mine){
      if(AMOUNT.every(k=>old[k]===mine[k]))for(const k of AMOUNT)mine[k]=theirs[k]; // not changed here
      for(const k of AMOUNT)keys.delete(k);
    }
    for(const k of keys){
      const v=mergeOne(old[k],mine[k],theirs[k],k);
      if(v===undefined)delete mine[k];else mine[k]=v;
    }
    return mine;
  }
  if(Array.isArray(mine)&&Array.isArray(theirs)){
    const old=Array.isArray(was)?was:[],o=rowsOf(old),m=rowsOf(mine),t=rowsOf(theirs);
    if(o&&m&&t){
      const out=[];
      for(const k of new Set([...t.keys(),...m.keys()])){const v=mergeOne(o.get(k),m.get(k),t.get(k));if(v!==undefined)out.push(v)}
      mine.length=0;for(const x of out)mine.push(x);
      return mine;
    }
    if([...old,...mine,...theirs].every(x=>typeof x==='boolean')){ // ticks, by number
      for(let i=0;i<theirs.length;i++)if(i>=mine.length||mine[i]===!!old[i])mine[i]=theirs[i];
      return mine;
    }
  }
  // changed here too. In a row made in both, such as a set, what is still blank here is no change
  return same(was,mine)||was===undefined&&(mine===null||mine===false)?theirs:mine;
}
/* one row or field, which each side may lack */
const isDayLog=x=>isObj(x)&&!x.id&&Array.isArray(x.entries), noDayLog=()=>({entries:[],complete:false}); // a day of the log. With no record it is an empty one
function mergeOne(was,mine,theirs,name){
  if(isDayLog(was)&&(mine===undefined&&isDayLog(theirs)||theirs===undefined&&isDayLog(mine))&&!same(was,mine||theirs))return merge(was,mine||noDayLog(),theirs||noDayLog());
  if(mine===undefined)return same(was,theirs)?undefined:theirs;
  if(theirs===undefined)return was!==undefined&&same(was,mine)?undefined:mine;
  return merge(was,mine,theirs,name);
}
function showBar(){ // stays until a save works, or the unreadable data is dealt with
  const part=(text,a,b)=>`<div><p>${text}</p><div class="btns">${btn(a,0,1)}${btn(b,0,1)}</div></div>`;
  const h=(save.ok===false?part('Not saved. Your last change is only on this screen.',['Try again','data-a="retry"'],['Back up now','data-a="export"']):'')
    +(!bad?'':bad.ask&&!bad.k?part('Do you have the file? mTOR could not keep a copy, so replacing the data cannot be undone.',['Yes, replace the data','data-a="badOk"'],['Save the unreadable file','data-a="saveBad"'])
      :part('Your saved data could not be read. It has been kept.',['Restore a snapshot','data-a="snaps"'],['Save the unreadable file','data-a="saveBad"']));
  if(h===barHtml)return; // unchanged buttons stay put, so a tap on one still lands
  barHtml=h;$('#bar').innerHTML=h;document.body.classList.toggle('barred',!!h);
}
const done=(msg,undo)=>{if(save.ok!==false){if(undo){undo.from=keptLast;keptLast=null}toast(msg,undo)}}; // "it worked" messages: never over a failed save
const monday=k=>addDays(k,-((parseD(k).getDay()+6)%7));
const ui={tab:'today',date:today(),now:today(),seg:'foods',fv:'today',meal:null,cf:false,q:'',range:90,week:monday(today()),gen:false};
/* midnight. ui.now is the day the app last saw: a screen that was on it moves to the new one, and a past day chosen by hand stays.
   A sheet open at that moment redraws its date (ui.redate), and what it then saves to the new day says so (ui.crossed). */
function rollDay(){
  const was=ui.now,now=today();
  if(now===was)return;
  ui.now=now;if(ui.date===was)ui.date=now;
  if(ui.week===monday(was))ui.week=monday(now);
  // with an ATP the day goes on past midnight, and the app's next answer says if not (page/today.js)
  if(was===addDays(now,-1)&&bodyDays[was]&&bodyDays[was].ready!=null)goesOn={k:was,on:now};
  else if(ui.card&&ui.card.id==='workout'&&!ui.bodyDay)closeWorkout();
  if(followProgramDays())save(); // a new week can have a new number of training days
  queuePack(); // the pack's totals are for one day
  if(document.body.classList.contains('sheet')){ui.crossed=true;if(ui.redate)ui.redate(was)}
  if(ui.tab==='today'||ui.tab==='foods'&&ui.fv==='today')render(); // other screens redraw when opened: a redraw now could drop half-typed text
  if(ui.tab==='today')askBodyTab();if(ui.tab==='progress'){showAdded();askProgress()}
}
const savedMsg=(k,msg)=>ui.crossed&&k===today()?'Saved to '+niceDate(k):msg;

/* ---------- domain ---------- */
const food=id=>S.foods.find(f=>f.id===id);
const day=k=>S.log[k]||(S.log[k]={entries:[],complete:false});
const entries=k=>(S.log[k]&&S.log[k].entries)||[];
const sum=es=>es.reduce((t,x)=>({kcal:t.kcal+x.kcal,p:t.p+x.p,c:t.c+x.c,f:t.f+x.f}),{kcal:0,p:0,c:0,f:0});
const mkEntry=(f,g,slot,group)=>({id:uid(),slot,foodId:f.id,name:f.name,g,kcal:f.kcal*g/100,p:f.p*g/100,c:f.c*g/100,f:f.f*g/100,group:group||'',at:Date.now()}); // at: when it was logged, for the Body tab's last meal
/* copied: from another day, so `at` is when it was copied, not when it was eaten */
const cloneEntry=(e,slot)=>{const c={id:uid(),slot:slot||e.slot,foodId:e.foodId,name:e.name,g:e.g,kcal:e.kcal,p:e.p,c:e.c,f:e.f,group:e.group||'',at:Date.now(),copied:true};if(e.amt)c.amt=e.amt;return c};
const lastEntry=fid=>{const ks=Object.keys(S.log).sort().reverse();for(const k of ks){const es=entries(k);for(let i=es.length-1;i>=0;i--)if(es[i].foodId===fid)return es[i]}return null};
const fromLast=(f,g,slot)=>{const l=f.src==='est'?lastEntry(f.id):null,e=mkEntry(f,g,slot);if(l&&l.g>0){const k=g/l.g;Object.assign(e,{kcal:l.kcal*k,p:l.p*k,c:l.c*k,f:l.f*k});if(l.amt&&Math.abs(g-l.g)<0.5)e.amt=l.amt}return e};
const dayKcal=k=>sum(entries(k)).kcal;
/* training days, when their own targets are on. Sergio's mark on a day wins. Without one, a ticked set makes it a
   training day. Only calories and carbs differ: protein and fat stay, and carbs make up the rest, as in setKcal.
   targets.kcal is the goal's calories. targets.trainKcal less that is the extra a training day gets over another day; it
   is 0 until one is typed. targets.trainFrom says where the extra comes from (docs/ARCHITECTURE.md, "Training days"):
   'top' adds it to the goal's calories, 'rest' takes it from the rest days, so a week averages the goal's calories.
   With none, as in older data, it is on top and the plan does not count it. targets.trainDays is the training days a week */
const tickedOn=k=>Object.values(blocks()).some(b=>b.sets.concat(b.unfit||[]).some(x=>x.done&&x.date===k));
const isTraining=k=>{const m=S.log[k]&&S.log[k].train;return m===undefined?tickedOn(k):m};
const trainKcal=(T=S.targets)=>T.trainKcal||T.kcal;
const trainExtra=(T=S.targets)=>trainKcal(T)-T.kcal;
const maxTrainDays=from=>from==='rest'?6:7; // with 7 there is no rest day to take it from
/* the training days a week the extra is shared over. 0 until both it and where the extra comes from are chosen */
const daysShared=()=>{const T=S.targets,n=T.trainDays;return T.trainOn&&T.trainFrom&&n>=1&&n<=maxTrainDays(T.trainFrom)?n:0};
const weekExtra=()=>trainExtra()*daysShared()/7; // kcal a day, averaged over the week
/* the calories and carbs of a training day, or of another day */
function aimFor(train){
  const T=S.targets,less=T.trainFrom==='rest'?weekExtra():0,high=less?Math.max(0,r0(trainKcal()-less)):trainKcal();
  const kcal=train&&T.trainOn?high:less?Math.max(0,r0(high-trainExtra())):T.kcal;
  return {kcal,c:kcal===T.kcal?T.c:Math.max(0,r0((kcal-T.p*4-T.f*9)/4))};
}
const planOver=()=>S.targets.trainFrom==='top'?weekExtra():0; // what the plan counts on top of the goal
const restPays=()=>S.targets.trainFrom==='rest'&&!!weekExtra(); // rest days get less than the goal's calories
/* the targets each day had (S.targetHistory), so a day that is over is judged by its own. An entry is made only when a
   day's targets differ from those of the entry before it, and holds until the next one. save() keeps today's: every
   change of targets goes through it, so they were the same on the days between. `train` is there while training days
   have their own. A day before the first entry has none, and goes by the targets of now */
const entryDay=k=>{let at='';for(const d in S.targetHistory)if(d<=k&&d>at)at=d;return at}; // the entry that holds on day k
function keepTargets(){
  const T=S.targets,k=today(),H=S.targetHistory,rest=aimFor(false),now={kcal:rest.kcal,p:T.p,c:rest.c,f:T.f},pct=T[planGoal()+'Pct'],over=r0(planOver());
  if(pct)now.pct=pct; // the pace, for the plan of a past week
  if(over)now.over=over; // and what that plan counted on top
  if(T.trainOn)now.train=aimFor(true);
  delete H[k];delete H[addDays(k,1)]; // tomorrow's is there after a flight west, and would outlast a change made now
  if(JSON.stringify(H[entryDay(k)])!==JSON.stringify(now))H[k]=now;
}
/* the targets of day k: a past day's as kept, else those of now. Training or rest is read from the day as it is now, so
   a set or a mark that arrives later still counts */
function targetsOn(k){
  const T=S.targets,kept=k<today()?S.targetHistory[entryDay(k)]:null;
  if(!kept)return T.trainOn?{...T,...aimFor(isTraining(k))}:T;
  const{train,...rest}=kept;
  return {...T,...rest,trainOn:!!train,...(train&&isTraining(k)?train:{})};
}
const trainSays=()=>S.targets.trainOn&&!!trainExtra(); // whether a line about the daily target names both
/* week so far for the week holding k: complete days, open past days, today in progress */
const isComplete=k=>!!(S.log[k]&&S.log[k].complete&&entries(k).length);
const mealItems=m=>m.items.filter(i=>food(i.foodId));
const mealSum=m=>sum(mealItems(m).map(i=>mkEntry(food(i.foodId),i.g)));
/* what Apple Health may not replace on a day: 'deleted' here, or the time of a weight from the watch, if that is later
   than Health's weigh-in. A day with no mark takes Health's */
const weighedBy=(k,mark)=>{const by=S.weightBy||(S.weightBy={});if(mark)by[k]=mark;else delete by[k]};
/* weightTyped marks the days whose weight was typed in mTOR, here or on the watch. Only those are written to
   Apple Health: a weight from Health or pasted from the Shortcut is there already */
const typedWeight=(k,typed)=>{const all=S.weightTyped||(S.weightTyped={});if(typed)all[k]=true;else delete all[k]};
const healthTotal=k=>{const h=S.health[k];return h?(h.active||0)+(h.resting||0):0};
const wUnit=()=>S.settings.unit==='lb'?'lb':'kg'; // written into HTML, so never the stored text
const toDisp=kg=>wUnit()==='lb'?kg/KG_PER_LB:kg;
const fromDisp=v=>wUnit()==='lb'?v*KG_PER_LB:v;
function latestWeight(){const ks=Object.keys(S.weights).sort();return ks.length?{k:ks[ks.length-1],kg:S.weights[ks[ks.length-1]]}:null}
/* body composition (RENPHO → Apple Health): fat % and lean mass per day; fat mass and lean fall back to weight that day */
const bodyFat=k=>{const b=S.body[k];return b&&b.fat!=null?b.fat:null};
const fatKg=k=>{const f=bodyFat(k),w=S.weights[k];return f!=null&&w!=null?w*f/100:null};
const leanKg=k=>{const b=S.body[k];if(b&&b.lean!=null)return b.lean;const fk=fatKg(k);return fk!=null?S.weights[k]-fk:null};
const bmi=kg=>S.profile.heightCm?kg/Math.pow(S.profile.heightCm/100,2):null;
const hasBody=()=>Object.keys(S.body).some(k=>bodyFat(k)!=null||(S.body[k]||{}).lean!=null);
function avgOf(fn,k,n){const v=[];for(let i=0;i<(n||7);i++){const x=fn(addDays(k,-i));if(x!=null)v.push(x)}return v.length?mean(v):null}
function compSplit(days){ // fat and lean change over the window from least-squares slopes; needs 5 readings across 10 days
  const end=today(),ks=[];for(let i=days-1;i>=0;i--)ks.push(addDays(end,-i));
  const fp=ks.map((k,i)=>{const v=fatKg(k);return v!=null?[i,v]:null}).filter(Boolean),lp=ks.map((k,i)=>{const v=leanKg(k);return v!=null?[i,v]:null}).filter(Boolean);
  const ok=a=>a.length>=5&&a[a.length-1][0]-a[0][0]>=10;
  return {n:fp.length,fat:ok(fp)?slope(fp)*days:null,lean:ok(lp)?slope(lp)*days:null};
}
function formulaTdee(){
  const w=latestWeight(),p=S.profile;if(!w||!p.heightCm||!p.age)return 0;
  return (10*w.kg+6.25*p.heightCm-5*p.age+(p.sex==='f'?-161:5))*p.activity;
}
function slope(pts){ // least squares, returns y per x
  const n=pts.length;if(n<2)return 0;const mx=mean(pts.map(p=>p[0])),my=mean(pts.map(p=>p[1]));
  let a=0,b=0;for(const[x,y]of pts){a+=(x-mx)*(y-my);b+=(x-mx)*(x-mx)}return b?a/b:0;
}
const MIN_COMPLETE=10, WINDOW=28, MIN_POINTS=5, MIN_SPAN=10;
/* the weight trend over the 28 days to `end`, in kg a day. null until 5 weigh-ins are spread over 10 days */
function weightTrend(end){
  const pts=[];for(let i=0;i<WINDOW;i++){const w=S.weights[addDays(end,i+1-WINDOW)];if(w!=null)pts.push([i,w])}
  return trendOf(pts);
}
function trendOf(pts){
  const span=pts.length?pts[pts.length-1][0]-pts[0][0]:0;
  return {kgPerDay:pts.length>=MIN_POINTS&&span>=MIN_SPAN?slope(pts):null,weighIns:pts.length,span};
}
/* the hours Apple Health has from the watch, on a day it was worn too little to count for the daily burn. null on a day
   that counts: one with enough hours, and one with none stored, such as a day typed or pasted here */
const MIN_WATCH_HOURS=10, MIN_BURN_DAYS=4;
const shortDay=k=>{const h=S.health[k];return h&&isNum(h.watchHours)&&h.watchHours<MIN_WATCH_HOURS?h.watchHours:null};
const countsBurn=k=>healthTotal(k)>0&&shortDay(k)===null; // a day that counts for the daily burn
/* the watch correction (docs/ARCHITECTURE.md, "The watch correction"): what the watch says is multiplied by it. null until
   there is a first one. This is the one the log gives, worked out each time, day by day from the first complete day.
   Only finished days count, so a day is judged once and the target stays put while today is logged.
   A day with too little food or weight logged, or in the first weeks of a goal, teaches nothing: the correction stays */
const LEARN_FED=22, LEARN_WEIGHED=12, GOAL_HOLD=21, GOAL_SKIP=7, MAX_WEEK_MOVE=150;
const lastGoalDay=k=>Object.keys(S.goalDays).filter(g=>g<=k).sort().pop();
function correction(){
  const end=addDays(today(),-1),first=Object.keys(S.log).filter(k=>k<=end&&isComplete(k)).sort()[0];if(!first)return null;
  const days=[];for(let k=addDays(first,1-WINDOW);k<=end;k=addDays(k,1)){const fed=isComplete(k);days.push({fed,w:S.weights[k],goal:k in S.goalDays,ate:fed&&countsBurn(k)?dayKcal(k):null,burn:healthTotal(k)})}
  let factor=null,goal=-Infinity,fed=0,weighed=0;
  days.forEach((d,i)=>{
    const old=days[i-WINDOW];
    fed+=d.fed-(old?old.fed:0);weighed+=(d.w!=null)-(old?old.w!=null:0);
    if(d.goal)goal=i;
    if(fed<LEARN_FED||weighed<LEARN_WEIGHED||i-goal<GOAL_HOLD-1)return;
    const pts=[],both=[];
    for(let j=Math.max(i+1-WINDOW,goal+GOAL_SKIP);j<=i;j++){const x=days[j];if(x.w!=null)pts.push([j,x.w]);if(x.ate!==null)both.push(x)}
    const {kgPerDay}=trendOf(pts);if(both.length<MIN_COMPLETE||kgPerDay===null)return;
    const burn=mean(both.map(x=>x.burn)),found=clamp((mean(both.map(x=>x.ate))-kgPerDay*KCAL_PER_KG)/burn,0.7,1.3);
    const was=factor===null?1:factor,step=MAX_WEEK_MOVE/7/burn;
    factor=clamp(found,was-step,was+step);
  });
  return factor;
}
/* the correction in use. Past days put right change the log's one at once, so it is followed from the one in use before
   (S.usedCorrection), by MAX_WEEK_MOVE a week of the watch's `burn`, and by that at most after a break. A kept factor of
   null is the watch not corrected. With nothing kept, as in older data, the log's one is used as it is */
function usedFactor(found,burn){
  const was=S.usedCorrection;if(!was)return found;
  if(found===null||!burn)return was.factor;
  const from=was.factor??1,step=MAX_WEEK_MOVE/7*clamp(dayDiff(was.day,today()),0,7)/burn;
  return clamp(found,from-step,from+step);
}
/* what the target now follows, for usedFactor. With no watch days nothing is in use, so what was kept stays */
const keepFactor=td=>{if(td.health)S.usedCorrection={day:today(),factor:td.factor}};
/* the daily burn. way: how it was worked out, the first of these that can be.
   watch: Health's average of the last 7 days, or of 14 with too few in 7, corrected once food and weight have allowed it (correction)
   food: what was eaten less the weight trend, if that is 0.7 to 1.3 of the formula. The trend takes water for fat.
   few: the 1 to 3 watch days there are. formula: height, age and weight */
function tdee(){
  const end=today(),days=[];for(let i=WINDOW-1;i>=0;i--)days.push(addDays(end,-i));
  const fed=days.filter(isComplete);
  const last7=days.slice(-7).filter(countsBurn),over=last7.length<MIN_BURN_DAYS?14:7,used=over===7?last7:days.slice(-over).filter(countsBurn);
  const health=mean(used.map(healthTotal)),health7=mean(last7.map(healthTotal));
  const complete=fed.filter(countsBurn);
  const {kgPerDay,weighIns,span}=weightTrend(end),eaten=ks=>mean(ks.map(k=>sum(entries(k)).kcal));
  const intake=eaten(complete);
  const factor=usedFactor(correction(),health),calibrated=factor!==null;
  const byFood=fed.length>=MIN_COMPLETE&&kgPerDay!==null?eaten(fed)-kgPerDay*KCAL_PER_KG:0;
  const formula=formulaTdee();
  const foodFits=byFood>0&&byFood>=formula*0.7&&byFood<=formula*1.3; // never with no formula to hold it against
  const way=used.length>=MIN_BURN_DAYS?'watch':foodFits?'food':used.length?'few':formula?'formula':'';
  const leftOut=way!=='watch'&&!foodFits&&fed.length>=MIN_COMPLETE&&kgPerDay!==null; // the days are there, and the result is not used
  const best={watch:health*(calibrated?factor:1),food:byFood,few:health,formula,'':0}[way];
  const source={watch:calibrated?'from your watch, corrected':'from your watch, not corrected yet',food:'from food and weight',few:calibrated?'from your watch, correction not used for now':'from your watch, not corrected yet',formula:'from height, age and weight','':''}[way];
  return {way,leftOut,health,healthDays:used.length,over,health7,fed:fed.length,ate:eaten(fed),complete:complete.length,weighIns,wSpan:span,kgPerDay,intake,factor,calibrated,formula,best,source};
}
function usage(slot){ // foods logged before: most frequent in this slot over 30 days first, then most recent
  const from=addDays(today(),-30),cnt={},last={};
  for(const k of Object.keys(S.log).sort())for(const e of entries(k)){if(!food(e.foodId))continue;last[e.foodId]=k;if(k>=from&&(!slot||e.slot===slot))cnt[e.foodId]=(cnt[e.foodId]||0)+1}
  return Object.keys(last).map(food).sort((a,b)=>(cnt[b.id]||0)-(cnt[a.id]||0)||last[b.id].localeCompare(last[a.id])).slice(0,30);
}
function usualMeals(slot){ // saved meals logged in this slot in the last 30 days, most frequent first
  const from=addDays(today(),-30),cnt={};
  for(const k of Object.keys(S.log))if(k>=from){const seen=new Set(entries(k).filter(e=>e.slot===slot&&e.group).map(e=>e.group));for(const g of seen)cnt[g]=(cnt[g]||0)+1}
  return S.meals.filter(m=>cnt[m.name]&&mealItems(m).length).sort((a,b)=>cnt[b.name]-cnt[a.name]).slice(0,3);
}
function lastSlot(slot,before){ // most recent earlier day with something logged in this slot
  const ks=Object.keys(S.log).filter(k=>k<before).sort();
  for(let i=ks.length-1;i>=0;i--){const es=entries(ks[i]).filter(e=>e.slot===slot);if(es.length)return {k:ks[i],kcal:sum(es).kcal,label:slotLabel(es)}}
  return null;
}
/* a meal in a few words: saved meals by name, other foods by theirs */
const slotLabel=es=>{const n=[...new Set(es.map(e=>e.group||e.name))];return n.slice(0,2).join(', ')+(n.length>2?' +'+(n.length-2):'')};
/* what a meal usually is: the saved meal or food logged there on the most days of the last 30, and on 2 at least */
function usualName(slot){
  const from=addDays(today(),-30),cnt=new Map();
  for(const k of Object.keys(S.log).filter(k=>k>=from).sort().reverse()) // newest first: a tie goes to the latest
    for(const n of new Set(entries(k).filter(e=>e.slot===slot).map(e=>e.group||e.name)))cnt.set(n,(cnt.get(n)||0)+1);
  const top=[...cnt].sort((a,b)=>b[1]-a[1])[0];
  return top&&top[1]>1?top[0]:'';
}
/* a snack filed under day k that was logged before 4 AM that day: it belongs to the night, not to the afternoon.
   A copied one does not: the night is only when it was copied */
const nightSnack=(k,e)=>{if(e.slot!=='Snacks'||!e.at||e.copied)return false;const d=new Date(e.at);return ymd(d)===k&&d.getHours()<NIGHT_ENDS};
/* the next meal to eat on day k: the first one not eaten or skipped from now on, else the first such one. null with none.
   A snack of the night leaves Snacks still to eat */
function nextMeal(k){
  const skip=(S.log[k]||{}).skip||[],open=BY_TIME.filter(s=>!skip.includes(s)&&!entries(k).some(e=>e.slot===s&&!nightSnack(k,e)));
  const from=k===today()&&new Date().getHours()>=NIGHT_ENDS?BY_TIME.indexOf(slotNow()):0; // at night the day's meals are all ahead
  return open.find(s=>BY_TIME.indexOf(s)>=from)||open[0]||null;
}
/* the meal that Fits what is left and the plus sheet add to today: the next one, never one whose time has passed.
   After 22:00 and before 4 that is Snacks */
function addSlot(){
  const now=slotNow(),next=nextMeal(today()),h=new Date().getHours();
  return next&&h>=NIGHT_ENDS&&h<22&&BY_TIME.indexOf(next)>=BY_TIME.indexOf(now)?next:now;
}
function kcalByFood(days){const from=addDays(today(),-days+1),m={};for(const k of Object.keys(S.log))if(k>=from)for(const e of entries(k))m[e.foodId]=(m[e.foodId]||0)+e.kcal;return m}
function genericFoods(){const m=kcalByFood(30);return S.foods.filter(isEst).sort((a,b)=>(m[b.id]||0)-(m[a.id]||0)||a.name.localeCompare(b.name))}
/* push a corrected ingredient into past entries and saved usual days, which add their entries as saved. nameOnly: their
   numbers stay. Returns how many past entries, without those of usual days */
function relog(f,nameOnly){
  let n=0;const fix=e=>{if(e.foodId!==f.id)return;e.name=f.name;n++;if(nameOnly)return;e.kcal=f.kcal*e.g/100;e.p=f.p*e.g/100;e.c=f.c*e.g/100;e.f=f.f*e.g/100;delete e.from};
  for(const k of Object.keys(S.log))entries(k).forEach(fix);
  const past=n;
  for(const d of S.days)d.entries.forEach(fix);
  return past;
}
/* backup */
const DAY_MS=864e5;
const backupAge=()=>S.meta.lastBackup?dayDiff(ymd(new Date(S.meta.lastBackup)),today()):null; // by date: last night's was yesterday
function backupDue(){const a=backupAge(),has=Object.keys(S.log).some(k=>entries(k).length)||Object.keys(S.weights).length>0||Object.keys(blocks()).length>0;return has&&(a===null||a>=7)&&!cloudFresh()&&S.meta.snooze!==today()}
function lastGrams(fid){const ks=Object.keys(S.log).sort().reverse();for(const k of ks){const es=entries(k);for(let i=es.length-1;i>=0;i--)if(es[i].foodId===fid)return es[i].g}return 0}
function readHealth(text,day=today()){ // lines: yyyy-MM-dd active=N resting=N weight=N (any subset), or two bare numbers for yesterday. day: when the text arrived
  const out=[],NUM='(\\d+(?:[.,]\\d+)?)';
  for(const line of String(text).split(/\r?\n/)){
    if(!line.trim()||line.includes('|'))continue;
    const dm=line.match(/\d{4}-\d{2}-\d{2}/),k=dm?dm[0]:addDays(day,-1);
    if(!realDate(k)||k>today())continue;
    let rest=plainNum(line.replace(/\d{4}-\d{2}-\d{2}/,' '));const o={k}; // the date goes first: a comma after it is not a thousands comma
    const wm=rest.match(new RegExp('weight\\s*[=:]?\\s*'+NUM+'\\s*(kg|kilograms?|lbs?|pounds?)?','i'));
    const hasW=/weight/i.test(rest);
    if(wm){
      const v=num(wm[1]),u=(wm[2]||'').toLowerCase(),kg=u?(u[0]==='k'?v:v*KG_PER_LB):fromDisp(v);
      if(kg>=25&&kg<=320)o.kg=Math.round(kg*1000)/1000;
      rest=rest.replace(wm[0],' ');
    }
    rest=rest.replace(/weight\s*[=:]?/i,' ');
    const fm=rest.match(new RegExp('(?:body\\s*)?fat(?:\\s*%|\\s*percentage)?\\s*[=:]?\\s*'+NUM+'\\s*%?','i'));
    if(fm){let v=num(fm[1]);if(v>0&&v<1)v*=100;if(v>=2&&v<=70)o.fat=Math.round(v*10)/10;rest=rest.replace(fm[0],' ')}
    const lm=rest.match(new RegExp('lean(?:\\s*(?:body\\s*)?mass)?\\s*[=:]?\\s*'+NUM+'\\s*(kg|kilograms?|lbs?|pounds?)?','i'));
    if(lm){const v=num(lm[1]),u=(lm[2]||'').toLowerCase(),kg=u?(u[0]==='k'?v:v*KG_PER_LB):fromDisp(v);if(kg>=20&&kg<=200)o.lean=Math.round(kg*1000)/1000;rest=rest.replace(lm[0],' ')}
    const hasB=/fat|lean/i.test(rest)||fm||lm;rest=rest.replace(/(?:body\s*)?fat\s*%?\s*[=:]?|lean(?:\s*(?:body\s*)?mass)?\s*[=:]?/gi,' ');
    const a=rest.match(new RegExp('active\\s*[=:]?\\s*'+NUM,'i')),r=rest.match(new RegExp('resting\\s*[=:]?\\s*'+NUM,'i'));
    let active=0,resting=0,only='';
    if(a||r){active=a?num(a[1]):0;resting=r?num(r[1]):0;if(!a)only='resting';else if(!r)only='active'}
    else if(!hasW&&!hasB&&!/active|resting/i.test(rest)&&!/\d,\d+,\d/.test(rest)){ // bare form: exactly two numbers and nothing else, so stray clipboard text is never read as burn. 1,250,1,890 could split two ways: refused
      const m=rest.match(new RegExp('^[\\s,;:]*'+NUM+'[\\s,;/]+'+NUM+'[\\s,;]*$'));
      if(m&&num(m[1])+num(m[2])>=500){active=num(m[1]);resting=num(m[2])}
    }
    if(active+resting>0&&active+resting<=20000){if(only!=='resting')o.active=r0(active);if(only!=='active')o.resting=r0(resting)}
    if(o.kg!=null||o.active!=null||o.resting!=null||o.fat!=null||o.lean!=null)out.push(o);
  }
  return out;
}
/* a weight row with `at`, the time it was measured, is from an Apple Health read. One without was pasted here.
   later: the caller saves. q counts days where only something not on screen changed, such as the hours the watch was worn */
function applyHealth(rows,later){ // returns {n: burn days, w: weigh-ins, b: body readings, q}
  let n=0,w=0,b=0,q=0;
  for(const o of rows){
    if(o.kg!=null){S.weights[o.k]=o.kg;markWeighed(o.k,o.at);weighedBy(o.k);typedWeight(o.k);w++}
    else if(o.theirs){typedWeight(o.k);q++}
    const burn=o.active!=null||o.resting!=null;
    if(burn||o.watchHours!=null){
      const h={...(S.health[o.k]||{active:0,resting:0})};if(!later)delete h.watchHours; // typed in by hand, so the day counts
      S.health[o.k]={...h,active:o.active!=null?o.active:h.active||0,resting:o.resting!=null?o.resting:h.resting||0,...(o.watchHours!=null?{watchHours:o.watchHours}:{})};
      if(burn)n++;else q++;
    }
    if(o.fat!=null||o.lean!=null){const x=S.body[o.k]={...(S.body[o.k]||{})};if(o.fat!=null)x.fat=o.fat;if(o.lean!=null)x.lean=o.lean;b++}
  }
  if(!later&&(n||w||b))save();return {n,w,b,q};
}
const parseHealth=(text,day)=>applyHealth(readHealth(text,day));
const healthMsg=r=>'Imported '+[r.n?r.n+' day'+(r.n>1?'s':'')+' of burn':'',r.w?r.w+' weigh-in'+(r.w>1?'s':''):'',r.b?r.b+' body reading'+(r.b>1?'s':''):''].filter(Boolean).join(', ').replace(/, ([^,]*)$/,' and $1');

/* Apple Health in the iPhone app (apple/Phone/Health): window.fuelHealth.read(since) asks for everything from the start
   of that day, and the app answers later with fuelHealthRead. A browser has no fuelHealth and keeps the Shortcut.
   'connected' is about this phone, so it stays out of the data. The time of the last read is in the data, with what the
   first read changed. Data without them, such as a restored backup file, gets a first read again: a safety copy, then
   every day since its first burn and at least the last 30, so the Shortcut's sums and Health's totals are never mixed */
const HEALTH_ON='fuel.health',HEALTH_FIRST=30,HEALTH_BACK=7;
const NO_HEALTH='No Health data found. Check Settings, Health, Data Access.',HEALTH_FAILED='Apple Health could not be read. Try again.';
const NO_COPY='No safety copy could be made, so nothing was changed. Back up, then tap Read Apple Health.';
const firstBurn=()=>Object.keys(S.health).filter(k=>healthTotal(k)>0).sort()[0];
const inApp=()=>!!window.fuelHealth;
const healthOn=()=>{try{return localStorage.getItem(HEALTH_ON)==='1'}catch(e){return false}};
/* The app has read Apple Health, so it is connected, also when the browser storage that says so was lost. Without this Today
   would ask to connect it, and the watch and the widgets would lose their scores */
function knowHealth(){if(inApp()&&!healthOn()&&isNum(bodyRead().at))try{localStorage.setItem(HEALTH_ON,'1')}catch(e){}}
let healthBusy=null; // the read under way: {since, asked}. asked: a tap, which is owed an answer
function askHealth(asked){
  if(!inApp()||unopened||bad||!(asked||healthOn()))return;
  if(healthBusy){healthBusy.asked=healthBusy.asked||!!asked;return}
  const last=S.healthRead;
  // the first read, and the one after a read that found nothing, such as before permission was given in Settings
  const whole=!last||!last.first||last.none;
  const month=addDays(today(),-HEALTH_FIRST),burn=firstBurn();
  const since=whole?(burn&&burn<month?burn:month):addDays(ymd(new Date(last.at)),-HEALTH_BACK);
  healthBusy={since,asked:!!asked};
  try{window.fuelHealth.read(since)}catch(e){healthBusy=null;if(asked)toast(HEALTH_FAILED)}
}
/* what Health has that differs from what is here, rounded and bounded as a pasted line is. Burn is for finished days only.
   A weight, with its body fat and lean mass, replaces one typed or pasted here. Not one deleted here, and not a
   later one from the watch */
function newHealth(days){
  const t=today(),out=[],r3=n=>Math.round(n*1000)/1000;
  for(const d of days){
    if(!isDay(d.k)||d.k>t)continue;
    const o={k:d.k},h=S.health[d.k]||{},b=S.body[d.k]||{},mark=(S.weightBy||{})[d.k];
    const a=isNum(d.active)?r0(d.active):null,rest=isNum(d.resting)?r0(d.resting):null,burn=(a||0)+(rest||0);
    if(d.k<t&&burn>0&&burn<=20000){
      if(a!==null&&a!==h.active)o.active=a;if(rest!==null&&rest!==h.resting)o.resting=rest;
      if(isNum(d.watchHours)&&d.watchHours!==h.watchHours)o.watchHours=d.watchHours;
    }
    if(isNum(d.at)&&d.kg>=25&&d.kg<=320&&mark!=='deleted'&&!(mark>d.at)){
      if(r3(d.kg)!==S.weights[d.k]){o.kg=r3(d.kg);o.at=d.at}
      else if((S.weightTyped||{})[d.k])o.theirs=true; // typed here and in Health too: it is not written a second time
      const fat=Math.round(d.fat*10)/10;if(fat>=2&&fat<=70&&fat!==b.fat)o.fat=fat;
      if(d.lean>=20&&d.lean<=200&&r3(d.lean)!==b.lean)o.lean=r3(d.lean);
    }
    if(Object.keys(o).length>1)out.push(o);
  }
  return out;
}
/* Health can change or delete a past day, so the days that were read are replaced. true when something differs */
function setWorkouts(list,since){
  const next={},text=o=>JSON.stringify(Object.keys(o).sort().map(k=>[k,o[k]]));
  for(const[k,v]of Object.entries(S.workouts))if(k<since)next[k]=v;
  for(const x of list)if(isDay(x.day)&&x.day>=since&&x.day<=today())
    (next[x.day]||(next[x.day]=[])).push({name:String(x.name),...(isStr(x.kind)?{kind:x.kind}:{}),min:r0(x.min),...(isNum(x.kcal)?{kcal:r0(x.kcal)}:{})});
  if(text(next)===text(S.workouts))return false;
  S.workouts=next;return true;
}
/* A workout saved before its kind was kept is named by a read of the workouts alone, asked for once. It only names:
   nothing else of those days is read again, so no number changes */
let kindsBusy=false;
function askKinds(){
  if(kindsBusy||!window.fuelHealth.kinds||S.healthRead&&S.healthRead.kinds)return;
  const old=Object.keys(S.workouts).sort().find(k=>S.workouts[k].some(w=>w.name==='Workout'&&!w.kind));
  if(!old)return;
  kindsBusy=true;
  try{window.fuelHealth.kinds(old)}catch(e){kindsBusy=false}
}
function kindsArrived(reply){
  kindsBusy=false;
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  // nothing at all leaves it to be asked again: permission may have been taken back
  if(!(r&&r.ok&&Array.isArray(r.workouts)&&r.workouts.length)||unopened||bad||rep||!S.healthRead)return;
  const came=beforeArrival(),theirs=r.workouts.filter(x=>x.name==='Workout');
  // two of one day, length and kcal are told apart by their order, the same in both lists
  for(const[k,list]of Object.entries(S.workouts))for(const w of list){
    if(w.name!=='Workout')continue;
    const i=theirs.findIndex(x=>x.day===k&&r0(x.min)===w.min&&(isNum(x.kcal)?r0(x.kcal):undefined)===w.kcal);
    if(i<0)continue;
    const[x]=theirs.splice(i,1);if(isStr(x.kind))w.kind=x.kind;
  }
  S.healthRead={...S.healthRead,kinds:1};
  saveArrived(came);showAdded();
}
async function healthArrived(reply){
  const was=healthBusy;if(!was||was.arrived)return;
  was.arrived=true;
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  const ok=r&&r.ok&&Array.isArray(r.days)&&Array.isArray(r.workouts);
  const burnDays=ok?new Set(r.days.filter(d=>isNum(d.active)||isNum(d.resting)).map(d=>d.k)):new Set();
  const first=!(S.healthRead&&S.healthRead.first)&&burnDays.size>0;
  let copy=false,noCopy=false;
  // a safety copy before the first read changes anything. Without one, only a backup made today will do
  if(first&&hasData()&&!unopened&&!bad&&!rep){
    try{await snapPut(snapRec('pre-'+Date.now(),HEALTH_COPY));copy=true;prune().then(snapInfo,()=>{})}
    catch(e){noCopy=!(Date.now()-S.meta.lastBackup<DAY_MS)}
  }
  healthBusy=null; // only now: nothing else may start a read while the copy is being made
  if(unopened||bad||rep)return; // the data did not open or is about to be replaced: the next read brings it again
  const say=(m,undo)=>{if(toast.undo)cloudWarn(m);else if(undo)done(m,undo);else toast(m)}; // never over a waiting Undo
  // a redraw only when there is something new on the screen: a return to the app should not move it
  const redraw=changed=>{if(changed||was.asked||ui.tab==='settings')showAdded()};
  if(!ok){if(was.asked)say(HEALTH_FAILED);writeHealth(true);redraw();return askOpenScores()} // nothing follows this read, so the open screen has to ask
  try{localStorage.setItem(HEALTH_ON,'1')}catch(e){}
  writeSet(); // writing starts with the day of connecting
  if(noCopy){say(NO_COPY);writeHealth(true);return redraw()}
  const came=beforeArrival(),found=r.days.length+r.workouts.length,back=keep(),y=addDays(today(),-1),knew=noWatch(y);
  const week=[7,6,5,4,3,2,1].map(n=>addDays(today(),-n)),before=week.map(healthTotal);
  // nothing at all leaves what is here: permission may have been taken back
  const workouts=found?setWorkouts(r.workouts,was.since):false;
  const got=applyHealth(newHealth(r.days),true),values=got.n||got.w||got.b,changed=values||got.q||workouts;
  let report=S.healthRead&&S.healthRead.first;
  if(first)report={week:week.map((k,i)=>({k,before:before[i],after:healthTotal(k)})),copy,
    kept:Object.keys(S.health).filter(k=>k>=was.since&&k<today()&&healthTotal(k)>0&&!burnDays.has(k)).length};
  S.healthRead={at:Date.now(),...(found?{}:{none:true}),...(report?{first:report}:{}),...(S.healthRead&&S.healthRead.kinds?{kinds:1}:{})};
  // the time alone is not worth a save: it would take the place of the previous file, and end a waiting Undo
  if(changed||first)saveArrived(came);
  if(first&&!document.body.classList.contains('sheet')&&!typing())showFirst(report);
  else if(first&&was.asked)say('Apple Health read. Settings, Apple Health shows the last 7 days.');
  else if(was.asked){
    if(values)say(healthMsg(got),back);
    else if(workouts)say('Workouts updated',back);
    else say(found?'Nothing new in Apple Health':NO_HEALTH);
  }
  writeHealth(true); // after the read, so that a weight Health has is not written back first
  redraw(changed||first||noWatch(y)!==knew);
  if(found)askKinds();
}
/* what the first read did to the last 7 days, shown once as a sheet and kept on Settings, Apple Health */
const firstSays=f=>{const n=f.week.filter(x=>x.before!==x.after).length;return n?`Apple Health changed the burn from your watch on ${n} of the last 7 days.`:'The burn from your watch for the last 7 days is the same as before.'};
function firstTable(f){
  const cell=n=>`<td>${n?fmt(n):'—'}</td>`;
  return `<table class="counts"><thead><tr><td></td><th scope="col">Before, kcal</th><th scope="col">After, kcal</th></tr></thead><tbody>${f.week.map(x=>`<tr><th scope="row">${shortDate(x.k)}</th>${cell(x.before)}${cell(x.after)}</tr>`).join('')}</tbody></table>`
    +(f.kept?`<p class="note">${plural(f.kept,'day')} had no total in Apple Health and ${f.kept===1?'keeps its':'keep their'} old number.</p>`:'')
    +(f.copy?'<p class="note">The data from before is saved. It is on Backup, under Restore a snapshot.</p>':'');
}
function showFirst(f){sheet('Burn from your watch, before and after',`<div class="stack"><p class="ans">${firstSays(f)}</p>${firstTable(f)}<button class="btn pri full" data-a="close">Done</button></div>`,'Apple Health')}
/* The app also reads the body readings by itself while mTOR is closed (apple/Phone/Health/BodyReads.swift), so the last
   read is the later one of the page's and the app's. fuelHealth.last gives {at, reached, updating, nothing}: reached is the day that a
   read of older days has gone back to, and updating is true while an update of the app has the readings read again. With nothing too, Health gave none, and no read is under way. On a locked phone it gives nothing, and what the page knows stands */
function bodyRead(){try{return (window.fuelHealth.last&&window.fuelHealth.last())||{}}catch(e){return {}}}
const READING='Reading Apple Health…',UPDATING='Updating your readings after the update. Keep mTOR open.';
// got: that, or a day of Today, which can also wait for a read
const rereadLine=got=>got.nothing?NO_HEALTH:got.waits?got.waits==='failed'?HEALTH_FAILED:READING:got.updating?UPDATING:'';
const lastRead=got=>Math.max(S.healthRead?S.healthRead.at:0,isNum(got.at)?got.at:0);
function atWhen(at){
  const k=ymd(new Date(at)),t=today();
  return (k===t?'today':k===addDays(t,-1)?'yesterday':shortDate(k))+' at '+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
function healthLine(){ // on Settings, Apple Health, once connected
  const got=bodyRead(),at=lastRead(got);
  if(healthBusy&&healthBusy.asked)return READING;
  if(got.updating)return rereadLine(got);
  if(isDay(got.reached))return `mTOR is still reading older days, newest first. It has gone back to ${parseD(got.reached).toLocaleDateString('en-US',{month:'long',year:'numeric'})}. It goes on by itself, and is quicker while mTOR is open.`;
  if(healthBusy&&!at)return READING;
  if(S.healthRead&&S.healthRead.none&&!got.at)return NO_HEALTH;
  return at?`Last read ${atWhen(at)}. mTOR reads by itself every day.`:'Apple Health is connected, and not read yet.';
}
/* how that line is shown: the notice, the wait row or plain words */
const healthState=line=>line===NO_HEALTH||line===HEALTH_FAILED?'fail':line===READING||line===UPDATING||line.startsWith('mTOR is still reading')?'wait':'';
let healthSaid=''; // the line as drawn
function healthTick(){ // the line follows a read that goes on while the page is open
  if(document.hidden||!inApp()||!onHealthPage()||!healthOn())return;
  const p=$('#leadp'),line=healthLine();if(!p||line===healthSaid)return;
  // the notice has its own button and fewer under it, and each look is another part: then the page is drawn again
  const state=healthState(line);
  if(state==='fail'||state!==healthState(healthSaid))return showAdded();
  p.textContent=healthSaid=line;
}
/* the Paste from Health button, which in the app reads Health itself */
const healthBtn=(web='Paste from Health',short)=>inApp()?['Read Apple Health','data-a="healthRead"']:[web,'data-a="paste"',short];

/* What mTOR writes to Apple Health (apple/Phone/Health). The page names every record Health should hold from the day
   it was connected, and the app compares that with what it wrote: each is written once, an edit replaces it, and a
   delete removes it, also one from an Undo. The app answers later with fuelHealthWritten. The switch and the first
   day are about this phone, so they stay out of the data and no restore changes them */
const HEALTH_WRITE='fuel.health.write';
/* Sleep, Ready and Load for the last 30 days, as the app works them out (apple/FuelCore, docs/body.md). They are here
   to tune the rules by, are only on the screen, and are never in the data */
let scores=null; // {ok, days, usual}, newest day first
function askScores(){
  if(!inApp()||!healthOn()||!window.fuelHealth.scores)return;
  try{window.fuelHealth.scores()}catch(e){scores={ok:false};if(onHealthPage())showAdded()}
}
const onHealthPage=()=>ui.tab==='settings'&&ui.sp==='health';
function scoresArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  scores=r&&r.ok&&Array.isArray(r.days)?r:{ok:false};
  if(onHealthPage())showAdded();
}
/* Apple's scores, typed on the watch or read from a screenshot (docs/body.md, "Apple's score beside ours"). The app keeps
   them and makes the file */
let sharing=false;
/* the one setup of the double tap (apple/Phone/LogReadiness.swift). An iOS that cannot do it gets no steps */
const doubleTap=()=>window.fuelApp&&window.fuelApp.doubleTap?`<details id="doubletap"><summary>Log it with a double tap on your iPhone</summary>
    <p class="note" style="margin:0 0 12px">Set this up once. It takes about 2 minutes.</p>
    <a class="btn full" style="margin-bottom:14px;text-decoration:none" href="shortcuts://create-shortcut">Start a new shortcut</a><ol>
    <li>In the new shortcut, tap Edit if there is no search field. Search for “Take Screenshot” and tap it.</li>
    <li>Search for “Log Apple’s Readiness” and tap it. It is linked to the screenshot by itself, and the shortcut is saved.</li>
    <li>In the iPhone’s Settings, open Accessibility, Touch, Back Tap, Double Tap. Under Shortcuts, pick “Log Apple’s Readiness”.</li></ol>
    <p class="note" style="margin:0 0 12px">Then, a few times a day: open Readiness in the Health app and double tap the back of your iPhone. mTOR says what it read, with Undo. If a part is missing, scroll down, keep a heading such as “Raising Your Score” in view, and double tap again.</p>
    <p class="note" style="margin:0 0 14px">If iOS asks the first time, tap Always Allow. The picture is read on this phone, and never saved or sent.</p></details>`:'';
function appleHTML(){
  if(!window.fuelHealth.apple)return '';
  let a=null;try{a=window.fuelHealth.apple()}catch(e){}
  const box=x=>`<div style="margin-top:24px" id="apple">${sech('Apple’s score',doubleTap()?'from your watch or iPhone':'from your watch')}<div class="stack">${x}${doubleTap()}</div></div>`;
  if(!a)return box(failBox('Your saved scores could not be read.',tryAgain('appleAsk')));
  if(!a.count)return box('<p class="note">None saved yet. On your watch, open Body and tap “What does Apple say?” at the foot.</p>');
  const days=a.first===a.last?`on ${shortDate(a.first)}`:`from ${shortDate(a.first)} to ${shortDate(a.last)}`;
  const reached=a.days<a.goal?`${a.days} of ${a.goal}`:`${a.days}, goal of ${a.goal} reached`;
  const off=a.off==null?`None has a live ${SCORE} to compare with yet.`
    :`${SCORE} is ${a.off.toFixed(1)} ${a.off===1?'point':'points'} from Apple’s on average, out of 10${a.compared<a.count?`, over the ${a.compared} with a live ${SCORE}`:''}.`;
  return box(`<div class="card" id="applesays"><p style="margin:0"><b>${plural(a.count,'score')} saved</b>, ${days}. ${off}</p><p style="margin:8px 0 0">Days with a score: <b>${reached}</b></p><p style="margin:8px 0 0">Scores with two or more marks lowering: <b>${a.twoLowering}</b></p></div>
    <button class="btn full" data-a="shareApple"${sharing?' disabled':''}>${sharing?'Making the file…':'Share scores and readings'}</button>
    <p class="note">About ${a.goal} days of scores should settle how ${SCORE} should follow Apple’s. Scores with two marks lowering tell the most.</p>
    <p class="note">The file is for that fit. It holds your sleep, heart, step and workout readings of those days and the 49 days before each, with your lifting times and age. It leaves this phone only when you share it.</p>`);
}
function appleShared(reply){ // the share sheet is open, or the file could not be made
  sharing=false;
  if(reply!=='true')toast('The file could not be made. Unlock the phone and try again.');
  if(onHealthPage())showAdded();
}
const SCORE_ROWS=10;
function scoresHTML(){
  const head=sech(`Sleep, ${SCORE} and Load`,'last 30 days'),box=x=>`<div style="margin-top:24px" id="scores">${head}<div class="stack">${x}</div></div>`;
  if(!scores)return box(waitRow('Working out the scores…'));
  if(!scores.ok)return box(rereadLine(bodyRead())?readState(bodyRead(),'','scoresAsk'):failBox('The scores could not be worked out. Unlock the phone, then tap Try again.',tryAgain('scoresAsk')));
  const has=d=>d.sleep!=null||d.ready!=null||d.load!=null||d.learning||d.hrv!=null||d.resting!=null;
  if(!scores.days.some(has))return box('<p class="note">No sleep or heart readings yet. The first read can take a few minutes.</p>');
  const n1=x=>(+x).toFixed(1),pct=x=>x==null?'—':r0(x)+'%',load=x=>x==null?'—':n1(x);
  const hm=s=>{const m=Math.round(s/60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
  const at=(ms,zone)=>clockIn(new Date(ms),zone);
  const body=d=>[d.hrv!=null?`Heart rate variability ${r0(d.hrv)} ms${d.hrvReadings?` from ${d.hrvReadings} readings`:''}`:d.hrvReadings&&`Heart rate variability has too few readings: ${d.hrvReadings}`,
    d.hrvByDay!=null&&`${plural(d.hrvByDay,'variability reading')} by day`,
    d.resting!=null&&`Resting ${r0(d.resting)} bpm${d.restingDaily?', Apple’s value for the day':''}`,
    d.breathing!=null&&`Breathing ${n1(d.breathing)} a minute`,d.wrist!=null&&`Wrist ${n1(d.wrist)} °C`];
  const bed=d=>d.asleep==null?[]:[d.needed!=null?`Asleep ${hm(d.asleep)} of ${hm(d.needed)} needed`:`Asleep ${hm(d.asleep)}`,
    d.bed!=null&&`In bed ${at(d.bed,d.zone)} to ${at(d.wake,d.zone)}`,d.onTime!=null&&`On time ${r0(d.onTime)}%`];
  const did=d=>(d.workouts||[]).map(w=>`${esc(kindOf(w))}${w.load==null?', no Load':`, Load ${n1(w.load)}`}${w.effort!=null?`, effort ${r0(w.effort)}`:''}${w.sets?`, ${plural(w.sets,'hard set')}`:''}`);
  const line=parts=>{const t=parts.filter(Boolean).join(' · ');return t?`<p>${t}</p>`:''};
  const day=(name,d,ready)=>{const more=line(bed(d))+line(body(d))+line(did(d));
    return `<tbody><tr><th scope="row">${name}</th><td>${pct(d.sleep)}</td><td>${ready}</td><td>${load(d.load)}</td></tr>${more?`<tr class="more"><td colspan="4">${more}</td></tr>`:''}</tbody>`};
  const u=scores.usual||{},all=scores.days,open=(ui.all||{}).scores,list=open?all:all.slice(0,SCORE_ROWS);
  const ready=d=>d.learning?'Learning your usual':pct(d.ready)+(d.band?`<small>${esc(d.band)}</small>`:'');
  return box(`<p class="note">These are a first try, so do not train by them yet. Note the days that look wrong: the rules get tuned from those.</p>
    <div class="card scorecard"><table class="counts scores"><thead><tr><th scope="col">Day</th><th scope="col">Sleep</th><th scope="col">${SCORE}</th><th scope="col">Load, 0 to ${LOAD_TOP}</th></tr></thead>
    ${day('Usual',u,pct(u.ready))}${list.map(d=>day(d.k===today()?'Today so far':shortDate(d.k),d,ready(d))).join('')}</table></div>
    ${all.length>SCORE_ROWS&&!open?`<button class="btn full" data-a="liftAll" data-k="scores">Show all ${all.length} days</button>`:''}
    <details><summary>How the scores work</summary>
    <p class="note">Usual is the mean of the 30 days before today. A dash means there was no reading.</p>
    <p class="note">Sleep is hours asleep out of hours needed, how close bed and wake times are to usual, and time asleep out of time in bed.</p>
    <p class="note">${SCORE} sets last night against about your last 21 nights, and recent ones count more. Heart rate variability counts most, then resting heart rate, Sleep and breathing.</p>
    <p class="note">A night with too few heart rate variability readings has no ${SCORE}. A wrist temperature or breathing rate far above your usual shows as a warning, and does not change ${SCORE}.</p>
    <p class="note">Variability readings by day are the ones since you woke. They count only in the ${SCORE} your watch works out through the day, and it needs 3 in 6 hours.</p>
    <p class="note">Resting heart rate is the lowest steady one in your sleep. Without one, Apple’s value for the day stands in and says so.</p>
    <p class="note">The Load to aim for comes from your usual Load and how much your days differ.</p>
    <p class="note">Load adds up your heart rate through the day. An effort score counts only for a workout with no heart rate for most of it. Each minute of lifting adds to it, because heart rate undercounts lifting.</p>
    <p class="note">Load runs from 0 to ${LOAD_TOP}, as Whoop’s strain does. It climbs fast on an easy day and slowly on a hard one.</p></details>`);
}
const SLOT_HOUR={Breakfast:8,Lunch:12,Snacks:15,Dinner:19}; // food is logged to a meal, not a time
/* a snack from the night goes to Health at the time it was logged: 3 PM would be hours after it was eaten */
const eatenAt=(k,e)=>nightSnack(k,e)?e.at:atHour(k,SLOT_HOUR[e.slot]);
function writeSet(){ // {from, off}. null until Health is connected
  let w=null;try{w=JSON.parse(localStorage.getItem(HEALTH_WRITE))}catch(e){}
  if(isObj(w)&&isDay(w.from))return w;
  if(!healthOn())return null;
  w={from:today()};try{localStorage.setItem(HEALTH_WRITE,JSON.stringify(w))}catch(e){return null}
  return w;
}
const atHour=(k,h)=>parseD(k).setHours(h,0,0,0);
/* a workout on the phone is finished when it is done (trDone), or 4 hours after its last tick. One the watch
   wrote to Health is left to the watch. No calories: mTOR does not know them */
function doneWorkouts(from){
  const out=[];
  for(const[id,b]of Object.entries(blocks()))for(const[key,t]of Object.entries(b.times)){
    const k=ymd(new Date(t.start));
    if(t.health||k<from)continue;
    const[c,d]=key.split('|').map(Number);
    if(!b.sets.some(x=>x.done&&x.at&&x.cycle===c&&x.day===d))continue; // brought in from an old tracker, not ticked here
    const cycle=b.program.cycles[c],plan=cycle&&b.program.plans[cycle.plan][d];
    if(Date.now()-t.end<=SAME_WORKOUT&&!(plan&&trDone(b,c,d)))continue;
    out.push({id:'workout.'+id+'.'+c+'.'+d,kind:'workout',day:k,at:t.start,name:plan?plan.name:'Workout',start:t.start,end:t.end});
  }
  return out;
}
function healthRecords(from){
  const out=[],grams=n=>Math.max(0,n); // Health takes no number below zero
  for(const k of Object.keys(S.log))if(k>=from)for(const e of entries(k))
    out.push({id:e.id,kind:'food',day:k,slot:e.slot,at:eatenAt(k,e),name:e.name,kcal:grams(e.kcal),p:grams(e.p),c:grams(e.c),f:grams(e.f),
      ...(e.copied?{waits:true}:{})}); // a copy is not eaten yet: the app first saves it once its meal's time has come
  for(const k of Object.keys(S.weightTyped))if(k>=from&&S.weights[k]!=null){
    const at=((S.weighed||{})[k]||{}).at; // when it was weighed, unless it was typed for another day
    out.push({id:'weight.'+k,kind:'weight',day:k,at:at&&ymd(new Date(at))===k?at:atHour(k,12),kg:S.weights[k]});
  }
  return out.concat(doneWorkouts(from));
}
/* Every record since the first day goes on open, after a read, and when all the data changed (writeAll): that brings in
   edits and deletes of any age. After another save only the last WRITE_DAYS go. The app deletes nothing for being
   missing from that short list: `gone` names what was deleted. A record that only left those days, such as a workout in
   another time zone, is not gone. */
const WRITE_DAYS=30;
let writeT=0,wrote='',refused=[],writeAll=true,sentIds=new Map(); // sentIds: the last list's ids, each with its day
function queueWrite(){if(!window.fuelHealth)return;clearTimeout(writeT);writeT=setTimeout(writeHealth,1000)} // a burst of saves makes one write
/* again: on open and after a read, also with nothing new, so that what failed is tried again and what Health
   refuses is known. A failure here never touches the save in mTOR */
function writeHealth(again){
  clearTimeout(writeT);
  if(!inApp()||unopened||bad||save.ok===false||healthBusy)return; // only what the file holds, and after a read has been taken in
  try{
    const w=writeSet();if(!w||w.off)return;
    const near=addDays(today(),-WRITE_DAYS),since=near>w.from?near:w.from,records=healthRecords(since),text=JSON.stringify({since,records});
    const all=again===true||writeAll||since===w.from;
    if(again!==true&&!writeAll&&text===wrote)return;
    const what=all?{since:w.from,records:since===w.from?records:healthRecords(w.from)}:{since,records,gone:goneSince(since,records,w.from)};
    window.fuelHealth.write(what);wrote=text;writeAll=false;
    sentIds=new Map(what.records.map(r=>[r.id,r.day]));
  }catch(e){} // the next open tries again
}
function goneSince(since,records,from){ // the ids sent before for these days that no day has now
  const now=new Set(records.map(r=>r.id)),left=[...sentIds].filter(([id,k])=>k>=since&&!now.has(id)).map(([id])=>id);
  if(!left.length)return left;
  const all=new Set(healthRecords(from).map(r=>r.id));
  return left.filter(id=>!all.has(id));
}
let writeTried=false; // Try again on the notice below is owed an answer
function healthWritten(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!Array.isArray(r.refused))return;
  if(writeTried&&r.refused.length)toast('mTOR still cannot write. Turn it on in Settings, Health, Data Access.');
  writeTried=false;
  if(!r.ok){wrote='';writeAll=true} // which part failed is not known, so the next one holds everything
  const next=r.refused.filter(isStr);
  if(next.join()===refused.join())return;
  refused=next;
  if(ui.tab==='settings')showAdded();
}
function writeHTML(){ // on Settings, Apple Health, once connected
  const w=writeSet();if(!w)return '';
  return (!w.off&&refused.length?failBox(`mTOR cannot write ${esc(andList(refused))}. Turn ${refused.length===1?'it':'them'} on in Settings, Health, Data Access.`,tryAgain('healthRewrite')):'')
    +`<button class="switch" data-a="healthWrite" role="switch" aria-checked="${!w.off}"><span>Write to Apple Health</span><i aria-hidden="true"></i></button>`;
}

/* ---------- undo ---------- */
/* undo: a copy of everything, taken before a change */
function keep(){const was=keptLast=JSON.stringify(S);if(!toast.undo)taken=[]; // what was noted for an Undo that is over
  return()=>{S=JSON.parse(was);normalize(S);writeAll=true;save();
  const felt=$('#feltsheet'); // drawn from the data alone, so it stays open
  if(document.body.classList.contains('sheet')){if($('#plist'))drawPicker();else if(!felt)closeSheet()} // an open editor still holds the old data
  render();if(felt&&document.body.classList.contains('sheet'))feltSheet()}}
function undoable(msg,change){const back=keep();change();save();render();done(msg,back)}

/* ---------- the watch ---------- */
/* docs/watch-sync.md is the contract. The watch sends entries, the iPhone app keeps them in an inbox file, and they are
   added here. The pack the watch works from is made here too, so the training rules exist once. window.fuelWatch is set
   by apple/Phone/bridge.js. A browser has none */
const ENTRY_FORMAT='fuel-entry', PACK_FORMAT='fuel-pack', SYNC_VERSION=1;
const ENTRY_VERSIONS={look:2,warmup:2,felt:2}; // kinds with a newer version than 1, so that an older app keeps them until it is updated
const SYNC_KEEP=60*DAY_MS; // an added id is kept this long: the watch stops sending at the first pack that has it
const isDay=x=>isStr(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x);
const okSlotKey=k=>isObj(k)&&isKey(k.block)&&[k.cycle,k.day,k.slot].every(isIndex);
const okSetKey=k=>okSlotKey(k)&&isIndex(k.set)&&isKey(k.exercise);
const okDayKey=k=>isObj(k)&&isKey(k.block)&&[k.cycle,k.day].every(isIndex);
const okAmount=x=>x==null||isAmount(x);
const ENTRY_KINDS={
  meal:e=>SLOTS.includes(e.slot)&&opt(e.group,isStr)&&some(e.items,i=>isObj(i)&&isId(i.foodId)&&isStr(i.name)&&isNum(i.g)&&okMacros(i)&&opt(i.amt,isStr)),
  weight:e=>isPos(e.kg),
  set:e=>okSetKey(e.key)&&okAmount(e.weight)&&okAmount(e.reps),
  unset:e=>okSetKey(e.key),
  skip:e=>okSlotKey(e.key),
  undo:e=>isId(e.of),
  workout:e=>okDayKey(e.key)&&isNum(e.start)&&isNum(e.end)&&opt(e.health,isBool)&&opt(e.offset,isNum),
  warmup:e=>okSlotKey(e.key)&&isKey(e.key.exercise)&&isIndex(e.key.warmup)&&e.key.warmup<99&&isBool(e.done)&&okAmount(e.weight)&&okAmount(e.reps),
  felt:e=>okDayKey(e.key)&&FELT.some(f=>e[f]!=null)&&(e.effort==null||isEffort(e.effort))&&(e.caffeine==null||isBool(e.caffeine)),
  look:()=>true, // an older watch's pick of the Load look. Nothing in it is read
};
/* an inbox text as an entry. why, when it cannot be added by this version: 'newer' or 'bad' */
function readEntry(text){
  let e=null;try{e=JSON.parse(text)}catch(x){}
  const version=isObj(e)&&hasKey(ENTRY_VERSIONS,e.kind)?ENTRY_VERSIONS[e.kind]:SYNC_VERSION;
  if(isObj(e)&&e.format===ENTRY_FORMAT&&e.version>version)return {e,why:'newer'};
  const ok=isObj(e)&&e.format===ENTRY_FORMAT&&e.version===version&&isId(e.id)&&isNum(e.at)&&isDay(e.day)
    &&hasKey(ENTRY_KINDS,e.kind)&&ENTRY_KINDS[e.kind](e);
  return {e:ok?e:null,why:ok?'':'bad'};
}
function markWeighed(k,at){if(window.fuelWatch)(S.weighed||(S.weighed={}))[k]={at:at||Date.now()}}
const slotHas=(b,k,exercise)=>b.sets.some(x=>x.exercise===exercise&&trKey(x.cycle,x.day,x.slot)===k&&(x.done||x.weight!=null||x.reps!=null));
function slotTo(b,k,planned,exercise){if(exercise===planned.exercise)delete b.swaps[k];else b.swaps[k]=exercise}
/* the watch's set swaps the slot. swapFrom keeps what the phone held before, for takeBack. After one watch swap on
   another, with nothing left of the first, that is still the one before both */
function followSwap(b,k,planned,exercise){
  const all=b.swapFrom||(b.swapFrom={}),now=exIn(b,k,planned),from=all[k];
  const was=from&&from.to===now&&!slotHas(b,k,now)?from.was:now;
  if(was===exercise)delete all[k];else all[k]={was,to:exercise};
  slotTo(b,k,planned,exercise);
}
/* nothing is left of an exercise the watch swapped in: the slot gets back what it held. A swap on this phone forgets
   swapFrom, so it stays */
function swapBack(b,k){
  const from=(b.swapFrom||{})[k],planned=from&&slotAt(b.program,k);
  if(!planned||exIn(b,k,planned)!==from.to||slotHas(b,k,from.to))return;
  slotTo(b,k,planned,from.was);delete b.swapFrom[k];
}
/* an older set from the watch: the tick here stands, but a number nobody typed (filled) is blank or a guess, so the watch's takes
   its place. Of several the latest counts, in whatever order they come. was: the number before, and when the watch logged it if it did, for an Undo on the watch */
function watchNumbers(x,e){
  for(const[f,m]of Object.entries(x.filled||{}))if(e[f]!=null&&!(e.at<=m.at)){
    x.filled[f]={at:e.at,from:e.id,...(m.from?{was:m.was,wasAt:m.wasAt}:{was:x[f],wasAt:m.at})};x[f]=e[f];
  }
}
/* the watch's set as a whole. The mark says when it was logged, so that a later one still counts after a tick here */
function watchLogged(x,e){x.weight=e.weight??null;x.reps=e.reps??null;x.filled={weight:{at:e.at},reps:{at:e.at}}}
function addSetEntry(e){ // a set or an unset. The later of the two sides wins
  const {block,cycle,day:d,slot,set,exercise}=e.key,b=blocks()[block],k=trKey(cycle,d,slot);
  const planned=slotAt(b.program,k),fits=!!planned&&hasKey(b.program.exercises,exercise);
  const list=fits?b.sets:b.unfit||(b.unfit=[]); // a slot the program no longer has: kept, as Bring in old data does
  let x=list.find(y=>y.cycle===cycle&&y.day===d&&y.slot===slot&&y.set===set&&y.exercise===exercise);
  if(x&&e.at<=Math.max(x.at||0,x.off||0,x.typed||0)){
    // its unset arrived first: the numbers are still the ones typed for this set
    if(x.early&&e.kind==='set'){watchLogged(x,e);x.wasFrom=e.id;delete x.early}
    else if(e.kind==='set')watchNumbers(x,e);
    return;
  }
  const early=!x||x.early;
  if(x)delete x.early;
  if(!x)list.push(x={...(fits?{block,name:b.program.exercises[exercise].name}:{}),cycle,day:d,slot,set,exercise,weight:null,reps:null,done:false,date:null});
  if(e.kind==='unset'){
    const was=x.from||x.wasFrom; // kept: the watch's Don't save undoes that entry, and then the numbers go too
    if(fits)untickSet(b,x,e.at);else{x.done=false;x.date=null;delete x.at;x.off=e.at}
    if(was)x.wasFrom=was;
    if(early){x.early=true;if(fits&&!x.filled)x.filled={weight:{},reps:{}}} // no set yet: its numbers are still to come
    return;
  }
  watchLogged(x,e);
  if(fits){
    tickSet(b,x,e.at,e.day);
    // the slot takes the exercise that was lifted, such as after a swap on this phone, unless a later set was ticked here
    const now=exIn(b,k,planned);
    if(now!==exercise&&!b.sets.some(y=>y.done&&y.exercise===now&&y.cycle===cycle&&y.day===d&&y.slot===slot&&y.at>e.at)){
      followSwap(b,k,planned,exercise);
    }
  }else{x.done=true;x.at=e.at;x.date=e.day;delete x.off;delete x.wasFrom}
  x.from=e.id;
}
const ADD={
  /* the ids come from the entry's, so a meal sent again to a restored phone is the same records in Apple Health */
  meal(e){day(e.day).entries.push(...e.items.map((i,n)=>({id:e.id+'i'+n,slot:e.slot,foodId:i.foodId,name:i.name,g:i.g,kcal:i.kcal,p:i.p,c:i.c,f:i.f,group:e.group||'',...(i.amt?{amt:i.amt}:{}),at:e.at,from:e.id})))},
  weight(e){
    const all=S.weighed||(S.weighed={}),last=all[e.day],was=S.weights[e.day],wasBy=(S.weightBy||{})[e.day];
    if(last&&last.at>=e.at)return; // a weight typed later stands
    const wasTyped=(S.weightTyped||{})[e.day];
    S.weights[e.day]=Math.round(e.kg*1000)/1000;
    weighedBy(e.day,e.at);typedWeight(e.day,true);
    all[e.day]={at:e.at,from:e.id,...(was===undefined?{}:{was}),...(wasBy?{wasBy}:{}),...(wasTyped?{wasTyped}:{})};
  },
  set:addSetEntry,
  unset:addSetEntry,
  warmup({id,at,key:k,...e}){ // the later of the two sides wins, for the tick and for each number it brings
    const b=blocks()[k.block],w=trWarmSet(b,k.cycle,k.day,k.slot,k.exercise,k.warmup);
    for(const f of Object.keys(WARM_AT))if(e[f]!=null&&!(at<=w[WARM_AT[f]]))warmPut(w,f,e[f],at,id);
  },
  felt({id,at,key:k,...e}){ // the later of the two sides wins, for effort and for caffeine
    const b=blocks()[k.block];
    for(const f of FELT)if(e[f]!=null&&!(at<=(feltFind(b,k.cycle,k.day)||{})[f+'At']))feltPut(b,k.cycle,k.day,f,e[f],at,id);
  },
  look(){}, // the Load look is gone: nothing changes, and the id is recorded, so that it is confirmed and never waits
  skip(e){
    const b=blocks()[e.key.block],k=trKey(e.key.cycle,e.key.day,e.key.slot);
    if(!slotAt(b.program,k)||b.skips[k])return;
    if(trSlot(b,e.key.cycle,e.key.day,e.key.slot).logs.some(x=>x&&x.done&&x.at>e.at))return; // he did it after all
    b.skips[k]=true;(b.skipFrom||(b.skipFrom={}))[k]=e.id;
  },
  workout(e){
    const{cycle:c,day:d}=e.key,b=blocks()[e.key.block],k=trKey(c,d),t=b.times[k];
    (b.saved||(b.saved={}))[k]=e.id;
    // Train moves on from the day he saved with sets left, but not under a sheet or a field he is typing in
    const v=ui.tr;
    if(v&&v.b===e.key.block&&v.c===c&&v.d===d&&!sheetOpen()&&!typing()&&trSlots(b,c,d).some(q=>!q.skip&&q.done<q.need))ui.tr=ui.focus=ui.ex=ui.set=null;
    if(!t)b.times[k]={start:e.start,end:e.end};
    else if(e.start<=t.end+SAME_WORKOUT&&e.end>=t.start-SAME_WORKOUT){t.start=Math.min(t.start,e.start);t.end=Math.max(t.end,e.end)}
    else return; // another time the same program day was done: its own times stay
    b.times[k].from=e.id;
    if(e.offset!=null)b.times[k].offset=e.offset; // where he trained: it replaces the one noted here at the first set
    if(e.health)b.times[k].health=true; // the watch wrote it to Health, so the phone does not
  },
};
function takeBack(of,at){ // an Undo on the watch of an entry already added. What was changed here since stays
  for(const d of Object.values(S.log))if(d.entries)d.entries=d.entries.filter(x=>x.from!==of);
  for(const[k,w]of Object.entries(S.weighed||{}))if(w.from===of){
    if(w.was===undefined)delete S.weights[k];else S.weights[k]=w.was;
    weighedBy(k,w.wasBy);typedWeight(k,w.wasTyped);
    S.weighed[k]={at};
  }
  for(const b of Object.values(blocks())){
    const gone=b.sets.filter(x=>x.from===of||x.wasFrom===of);
    for(const x of gone){untickSet(b,x,at);x.weight=x.reps=null;delete x.filled}
    for(const x of b.sets)for(const[f,m]of Object.entries(x.filled||{}))if(m.from===of){
      if(x.done&&m.was==null)x.filled[f]={at:m.at}; // ticked here with this number: never left blank
      else{x[f]=m.was??null;x.filled[f]=m.wasAt?{at:m.wasAt}:{}}
    }
    for(const x of gone)swapBack(b,trKey(x.cycle,x.day,x.slot));
    for(const x of b.warmSets)for(const f of Object.keys(x.from||{}))if(x.from[f]===of)warmPut(x,f,f==='done'?false:null,at);
    if(b.unfit){b.unfit=b.unfit.filter(x=>x.from!==of&&x.wasFrom!==of);if(!b.unfit.length)delete b.unfit}
    for(const[k,id]of Object.entries(b.skipFrom||{}))if(id===of){delete b.skips[k];delete b.skipFrom[k]}
    for(const t of Object.values(b.times))if(t.from===of){delete t.from;delete t.health}
    for(const[k,id]of Object.entries(b.saved||{}))if(id===of)delete b.saved[k];
  }
}
/* Everything a watch entry can change, piece by piece, as text: a map from where it is to what it holds. What belongs
   together is one piece, such as a day's weight with who set it. After older data came back, S.late notes what the
   entries from before then changed, so that the button on Backup can take that out */
const LATE_WEIGHT=['weights','weightBy','weightTyped','weighed'], LATE_LISTS=['sets','unfit','warmSets'];
const LATE_MAPS={times:['times'],felt:['felt'],saved:['saved'],skip:['skips','skipFrom'],swap:['swaps','swapFrom']};
const lateKey=x=>[x.cycle,x.day,x.slot,x.set,x.exercise].join('|');
function latePieces(){
  const all=new Map(),add=(v,...where)=>{const k=JSON.stringify(where);if(!all.has(k))all.set(k,JSON.stringify(v))};
  const maps=(o,names,...where)=>{for(const k of new Set(names.flatMap(n=>Object.keys(o[n]||{}))))
    add(Object.fromEntries(names.filter(n=>hasKey(o[n]||{},k)).map(n=>[n,o[n][k]])),...where,k)};
  for(const k of Object.keys(S.log))for(const e of entries(k))add(e,'log',k,e.id);
  maps(S,LATE_WEIGHT,'weight');
  for(const[id,b]of Object.entries(blocks())){
    for(const[part,names]of Object.entries(LATE_MAPS))maps(b,names,'block',id,part);
    for(const n of LATE_LISTS)for(const x of b[n]||[])add(x,'block',id,n,lateKey(x));
  }
  return all;
}
function noteLate(was){
  const now=latePieces();
  for(const k of new Set([...was.keys(),...now.keys()]))if(was.get(k)!==now.get(k))(S.late||(S.late=[])).push([k,was.get(k)??null,now.get(k)??null]);
}
/* v null takes the piece out. False when it has to stay */
function putPiece([part,id,n,k],v){
  const inList=(list,same)=>{const i=list.findIndex(same);if(i<0){if(v)list.push(v)}else list.splice(i,1,...(v?[v]:[]));return true};
  const inMaps=(o,names,key)=>{for(const m of names)if(v&&hasKey(v,m))(o[m]||(o[m]={}))[key]=v[m];else if(o[m])delete o[m][key];return true};
  if(part==='log')return inList(day(id).entries,e=>e.id===n);
  if(part==='weight')return inMaps(S,LATE_WEIGHT,id);
  const b=blocks()[id];if(!b)return false;
  if(LATE_LISTS.includes(n)){inList(b[n]||(b[n]=[]),x=>lateKey(x)===k);if(n==='unfit'&&!b.unfit.length)delete b.unfit;return true}
  if(n==='swap'){ // as swapBack: a set of the exercise in the slot, done or typed since, keeps it there
    const planned=slotAt(b.program,k),held=planned&&exIn(b,k,planned);
    if(planned&&held!==((v&&v.swaps)||planned.exercise)&&slotHas(b,k,held))return false;
  }
  return inMaps(b,LATE_MAPS[n],k);
}
/* a workout with a set ticked since still needs times: the ones Apple Health has, else from its own ticks. As in tickSet,
   new times for a workout the watch wrote would be a second one in Health, so the mark stays with the workout. Older times
   put back for one Health lacks take in the later ticks of the sitting, which did not move them while the finish stood */
function keepTimes(id,k,t){
  const b=blocks()[id],at=b.sets.filter(x=>x.done&&x.at&&trKey(x.cycle,x.day)===k).map(x=>x.at).sort((p,q)=>p-q),wrote=!!(t&&t.health);
  const zone=t&&t.offset!==undefined?{offset:t.offset}:{};
  if(!b.times[k]&&at.length)b.times[k]={...(wrote?{start:t.start,end:t.end}:{start:at[0],end:at[at.length-1]}),...zone};
  const now=b.times[k];
  if(now&&wrote)now.health=true;
  if(!now||now.health)return;
  for(const a of at)if(a>now.end&&a-now.end<=SAME_WORKOUT)now.end=a;
  for(const a of at.reverse())if(a<now.start&&now.start-a<=SAME_WORKOUT)now.start=a;
}
/* the last change first, and what depends on the sets after them. What was changed since, here or by a newer entry, stays */
function dropLate(){
  const now=latePieces(),first=new Map(now),had=healthTimes(S),order=['times','swap'],rank=c=>order.indexOf(JSON.parse(c[0])[2]);
  for(const[k,was,then]of[...(S.late||[])].reverse().sort((a,b)=>rank(a)-rank(b))){
    const where=JSON.parse(k),old=was===null?null:JSON.parse(was);
    if((now.get(k)??null)!==then||!putPiece(where,old))continue;
    if(was===null)now.delete(k);else now.set(k,was);
    if(where[2]==='times')keepTimes(where[1],where[3],JSON.parse(first.get(k)||'{}').times);
  }
  delete S.late;
  keepInHealth(had); // the watch's workouts are still in Apple Health
}
/* the workouts Apple Health has from the watch, as {start, end}. S.inHealth keeps the ones whose times may be gone, and
   any workout here that overlaps one is not written again */
const allTimes=s=>Object.values(blocks(s)).flatMap(b=>Object.values((b&&b.times)||{}));
const healthTimes=s=>[...(s.inHealth||[]),...allTimes(s).filter(t=>t.health)];
function keepInHealth(list){
  const has=new Map([...(S.inHealth||[]),...list].map(({start,end})=>[start+'|'+end,{start,end}]));
  if(!has.size)return;
  S.inHealth=[...has.values()];
  for(const t of allTimes(S))if(S.inHealth.some(w=>w.start<=t.end&&w.end>=t.start))t.health=true;
}
const BLOCK_KINDS=['set','unset','skip','workout','warmup','felt']; // the kinds that name a training block
/* every waiting entry, oldest tap first. done: the ids now in the data, added here, added before, or taken back on the
   watch. held: the others, which stay in the inbox, each with why. Nothing is saved here */
function addEntries(texts){
  const got=texts.map(readEntry),held=got.filter(x=>x.why),done=[];
  const list=got.filter(x=>!x.why).map(x=>x.e).sort((a,b)=>a.at-b.at);
  const has=id=>hasKey(S.synced||{},id);
  let changed=false;
  const mark=id=>{if(!has(id)){(S.synced||(S.synced={}))[id]=Date.now();changed=true}};
  // undo first: an entry not added yet is dropped with its undo, also one that has not arrived
  const undoes=u=>{
    if(u.at<(S.dropBefore||0)){mark(u.id);done.push(u.id);return}
    if(!has(u.id)){if(has(u.of))takeBack(u.of,u.at);mark(u.of);mark(u.id)}
    done.push(u.id,u.of);
  };
  const adds=e=>{
    if(!has(e.id)){
      if(!(e.at<(S.dropBefore||0))){ // dropped on this phone: told as in, so the watch stops sending it
        if(BLOCK_KINDS.includes(e.kind)&&!hasKey(blocks(),e.key.block)){held.push({e,why:'block'});return}
        ADD[e.kind](e);
      }else if(e.kind==='workout'&&e.health&&e.at>=(S.erasedAt||0))keepInHealth([e]); // dropped here, but Apple Health has it
      mark(e.id);
    }
    done.push(e.id);
  };
  // the ones from before older data came back go on their own, so that what they change is noted. They are the oldest anyway
  const late=e=>e.at<(S.replacedAt||0),undos=list.filter(e=>e.kind==='undo'),others=list.filter(e=>e.kind!=='undo');
  undos.filter(e=>!late(e)).forEach(undoes);
  const was=list.some(e=>late(e)&&!has(e.id))?latePieces():null;
  undos.filter(late).forEach(undoes);others.filter(late).forEach(adds);
  if(was)noteLate(was);
  others.filter(e=>!late(e)).forEach(adds);
  if(changed){
    const old=Date.now()-SYNC_KEEP,now=new Set(done);
    for(const[id,at]of Object.entries(S.synced))if(at<old&&!now.has(id))delete S.synced[id];
  }
  return {done:[...new Set(done)],held,changed};
}
let heldEntries=[],deferred=false,looking=false; // looking: for a snapshot to offer
/* the app calls this when an entry arrives, and it runs on each open. The data is saved once, and only then are the ids
   said to be in: the app drops them from its inbox and the watch is told */
function addWaiting(){
  const watch=window.fuelWatch;
  // not into data that did not open, nor while a restore is on offer: it would take them out again. They stay in the inbox
  if(!watch||unopened||bad||looking||ui.recover)return;
  if(rep){deferred=true;return} // the data is about to be replaced by what was worked out before
  let texts;try{texts=watch.waiting()}catch(e){return}
  const came=beforeArrival(),r=addEntries(texts),shown=JSON.stringify(heldEntries);
  heldEntries=r.held;
  const saving=r.changed||r.done.length&&save.ok===false;
  if(saving)saveArrived(came);
  if(r.done.length&&save.ok!==false){
    try{watch.added(r.done)}catch(e){} // still in the inbox: the next open finds them in the data and says so again
    sendPack();
  }
  if(saving&&save.ok!==false)askOpenScores(); // Load counts the watch's sets, and the app reads them from the saved file
  if(r.changed||JSON.stringify(heldEntries)!==shown)showAdded();
}
const typing=()=>{const a=document.activeElement;return !!a&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)};
function showAdded(){ // a redraw waits while something is being typed
  if(typing())return void setTimeout(showAdded,1000);
  render();
}
/* the pack: everything the watch needs to work alone. Loads and weights are kg, and unit says which to show */
const packItem=e=>({foodId:e.foodId,name:e.name,g:e.g,kcal:e.kcal,p:e.p,c:e.c,f:e.f,...(e.amt?{amt:e.amt}:{})});
function recentFoods(){ // the last foods logged on their own, newest first
  const out=new Map();
  for(const k of Object.keys(S.log).sort().reverse()){
    for(const e of [...entries(k)].reverse())if(!e.group&&!out.has(e.foodId))out.set(e.foodId,e);
    if(out.size>=8)break;
  }
  return [...out.values()].slice(0,8);
}
const packNote=id=>noteOf(id)?{myNote:noteOf(id)}:{}; // his own note. No field with none
function packExercise(b,v,q){
  const look=trLook(b,q,v),warm=trWarm(b,q,look,v),unit=b.program.unit,kg=n=>n==null?null:toKg(unit,n);
  return {slot:q.s,exercise:q.id,name:q.ex.name,sets:q.need,reps:q.slot.reps,rest:restOf(b,q),step:kg(trStep(b,q)),
    superset:q.slot.superset||'',skipped:q.skip,cue:q.ex.cue||'',note:q.slot.note||'',...packNote(q.id),
    last:lastText(b,look.last),target:targetText(b,q,look.t),
    lastSets:look.last?look.last.sets.map(x=>({weight:kg(x.load),reps:x.reps??null})):[],
    rows:[...Array(q.rows).keys()].map(i=>({...trPlanSet(b,q,look,i),done:!!(q.logs[i]&&q.logs[i].done)})),
    warmups:warm?warm.sets.map((x,i)=>({percent:x.percent,reps:x.own.reps==null?x.reps:String(r2(x.own.reps)),weight:x.own.weight??kg(x.load),done:warm.ticks[i]})):[]};
}
/* what the watch may swap a slot to: the swap sheet's choices, in its order, and first the programmed exercise when the
   slot holds another. Each as the slot would be right after that swap, which drops its cuts and the
   ticks from before warmSets. What warmSets has is each exercise's own, so a choice shows its own */
function packSwaps(b,v,q){
  const{[trKey(v.c,v.d,q.s)]:_,...cuts}=b.cuts; // only this slot's. The targets read the earlier ones
  const after={...b,cuts,warmTicks:{},warmCounts:{}},original=q.slot.exercise;
  const choice=id=>{
    const {exercise,name,rest,step,cue,last,target,lastSets,rows,warmups}=packExercise(after,v,trSlot(after,v.c,v.d,q.s,id));
    return {exercise,name,rest,step,cue,last,target,lastSets,rows,warmups,...packNote(exercise)};
  };
  return [...(q.id!==original?[{...choice(original),original:true}]:[]),...trChoices(b,q.s,v).map(choice)];
}
function packSlot(b,v,q){ // the exercise in a slot, with its swaps, and the watch entry behind its skip
  const swaps=packSwaps(b,v,q),k=trKey(v.c,v.d,q.s),from=(b.swapFrom||{})[k],by=(b.skipFrom||{})[k];
  return {...packExercise(b,v,q),...(q.id!==q.slot.exercise?{swapped:true}:{}),...(from&&from.to===q.id?{before:from.was}:{}),...(q.skip&&by?{skipFrom:by}:{}),...(swaps.length?{swaps}:{})};
}
const trainedOn=(b,c,d,date)=>setsOn(b,c,d).some(y=>y.done&&y.date===date&&y.cycle===c&&y.day===d);
function packDay(b,v){
  const plan=trDay(b,v.c,v.d),k=trKey(v.c,v.d),w=b.program.warmup||{},ticks=b.generalTicks[k]||[];
  const felt=trainedOn(b,v.c,v.d,today())?feltAnswers(feltFind(b,v.c,v.d)):{};
  return {cycle:v.c,day:v.d,...(trSaved(b,v.c,v.d)?{saved:true}:{}),name:plan.name,cycleName:b.program.cycles[v.c].name||'',minutes:plan.minutes??null,
    ...(Object.keys(felt).length?{felt}:{}),
    general:(w.general||[]).map((g,i)=>({text:g.text,amount:g.amount||'',optional:!!g.optional,done:!!ticks[i]})),
    warmupRest:{between:(w.rest||{}).between??null,last:(w.rest||{}).last??null},
    exercises:trSlots(b,v.c,v.d).map(q=>packSlot(b,v,q))};
}
function packProgram(){ // every day left in this cycle and the next
  const id=S.training&&S.training.current,b=id&&blocks()[id];
  if(!b)return null;
  const next=trStart(b),k=today();
  // a day trained today goes too when finished, so that a set taken back on the watch can show it again
  const trained=x=>trainedOn(b,x.c,x.d,k);
  return {block:id,name:b.program.name,next:{cycle:next.c,day:next.d},
    days:trDays(b).filter(x=>(x.c===next.c||x.c===next.c+1)&&trOpen(b,x)||trained(x)).map(x=>packDay(b,{b:id,...x}))};
}
function packWeight(){ // the newest. When the watch logged it, also what stands without it, for an Undo there
  const w=latestWeight();
  if(!w)return null;
  const {from,was}=(S.weighed||{})[w.k]||{};
  if(!from)return {day:w.k,kg:w.kg};
  const earlier=Object.keys(S.weights).filter(k=>k<w.k).sort().pop();
  const before=was!==undefined?{day:w.k,kg:was}:earlier?{day:earlier,kg:S.weights[earlier]}:null;
  return {day:w.k,kg:w.kg,from,...(before?{before}:{})};
}
function mostLogged(){ // sorts by how often each was logged in the last 30 days: saved meals by name, foods on their own by id
  const from=addDays(today(),-30),n=new Map(),seen=new Set();
  for(const k of Object.keys(S.log))if(k>=from)for(const e of entries(k)){
    const id=e.group?'meal '+e.group:'food '+e.foodId;
    if(e.group){const once=k+' '+e.slot+' '+id;if(seen.has(once))continue;seen.add(once)} // a meal is one use, not one per food
    n.set(id,(n.get(id)||0)+1);
  }
  return (list,id)=>list.sort((a,b)=>(n.get(id(b))||0)-(n.get(id(a))||0)); // a tie keeps the order it came in
}
const makePack=()=>withSortedSets(packNow);
function packNow(){
  const k=today(),most=mostLogged(),caffeine=lastCaffeine(),T=S.targets,aim=({kcal,c})=>({kcal,p:T.p,c,f:T.f}),mark=(S.log[k]||{}).train;
  const meals=S.meals.map(m=>({name:m.name,items:mealItems(m).filter(i=>i.g>0).map(i=>packItem(mkEntry(food(i.foodId),i.g)))})).filter(m=>m.items.length);
  return {format:PACK_FORMAT,version:SYNC_VERSION,at:Date.now(),day:k,unit:wUnit(),
    targets:{rest:aim(aimFor(false)),train:aim(aimFor(true))},
    training:isTraining(k),...(mark===undefined?{}:{mark}),
    eaten:sum(entries(k)),
    saved:most(meals,m=>'meal '+m.name),recent:most(recentFoods(),e=>'food '+e.foodId).map(e=>({name:e.name,items:[packItem(e)]})),
    weight:packWeight(),
    program:packProgram(),
    ...(caffeine===undefined?{}:{caffeineLast:caffeine}),
    colours:{load:colourPick('loadColour',S.settings.loadColour),card:colourPick('cardColour',S.settings.cardColour)},
    chosen:bodyRows().filter(id=>id!=='age'), // the readings shown on Today (Edit), in his order. The app adds their numbers. Body age is not of today, so the watch has none
    added:Object.keys(S.synced||{}),dropBefore:S.dropBefore||0,
    // the watch sends again what it still holds and `added` lacks, but nothing dropped or erased on purpose. In every pack:
    // the data may be older than the watch's, such as after the iPhone was restored from its backup, which the page cannot see
    sendAgainFrom:Math.max(S.dropBefore||0,S.erasedAt||0)};
}
/* A text can hold half of an emoji, such as one cut at its longest length. Swift reads no JSON with one in it, so the watch
   would get nothing at all. A mark takes its place, in the pack only */
function packText(){
  const pack=makePack(),text=JSON.stringify(pack);
  return /\\ud[89a-f]/.test(text)?JSON.stringify(pack,(_,v)=>isStr(v)?v.replace(/[\ud800-\udfff]/gu,'\ufffd'):v):text;
}
/* each save is followed by one pack. A burst of saves, such as typing, makes one */
let packT=0;
function queuePack(){if(!window.fuelWatch)return;clearTimeout(packT);packT=setTimeout(sendPack,300)}
function sendPack(){
  clearTimeout(packT);
  if(!window.fuelWatch||unopened||bad||save.ok===false)return; // only what the file holds
  try{window.fuelWatch.pack(packText(),healthOn())}catch(e){} // the data is saved either way. The next save tries again
}
/* on Backup: entries this phone cannot add yet, and after older data was brought back, dropping the watch's */
const HELD_WHY={block:'For a training program this phone does not have. Load that program file to add what waits.',
  newer:'Update mTOR on your iPhone to add what your newer watch app sent.',bad:'Could not be read. Kept as received.'};
const ENTRY_WORDS={meal:'Meal',weight:'Weight',set:'Set',unset:'Set unchecked',skip:'Skipped exercise',undo:'Undo',workout:'Finished workout',look:'Load look',warmup:'Warm-up set',felt:'After lifting'};
function heldRow({e}){
  const set=e&&e.kind==='set',what=set?[isStr(e.name)?e.name:'',e.weight==null?'':r2(toDisp(e.weight))+' '+wUnit(),e.reps==null?'':plural(e.reps,'rep')]:[];
  return `<div class="row"><span class="nm">${esc(e&&hasKey(ENTRY_WORDS,e.kind)?ENTRY_WORDS[e.kind]:'Entry')}<small>${esc([e&&isDay(e.day)?shortDate(e.day):'No date',...what].filter(Boolean).join(' · '))}</small></span></div>`;
}
function watchSec(){
  if(!window.fuelWatch)return '';
  const replaced=S.replacedAt; // offered until used: the watch keeps what it could not send, however old
  if(!heldEntries.length&&!replaced)return '';
  const groups=Object.keys(HELD_WHY).map(why=>{
    const list=heldEntries.filter(x=>x.why===why);if(!list.length)return '';
    const key='held:'+why,more=moreRows(key,list.length,'entries');
    return `<p class="note">${list.length} ${list.length===1?'entry':'entries'} not added. ${HELD_WHY[why]}</p><div class="card list">${more}${list.slice(more?-LIFT_ROWS:0).map(heldRow).join('')}</div>`
      +(why==='block'?'<button class="btn full" data-a="loadProgram">Load program file</button><input type="file" id="progfile" accept="application/json,.json" style="display:none">':'');
  }).join('');
  return `<div style="margin-top:12px">${sech('From your watch')}<div class="stack">${groups}`
    +(replaced?`<p class="note">You brought back older data on ${shortDate(ymd(new Date(S.replacedAt)))}. What your watch logged before then is added again, if the watch still has it. Dropping those entries takes them out again.</p><button class="btn full" data-a="dropWatch">Drop those watch entries</button>`:'')
    +'</div></div>';
}
function dropWatch(){ // the pack tells the watch to drop what was made before then. What is in the inbox is dropped here, and what was added since is taken out
  if(!S.replacedAt)return;
  dropLate();S.dropBefore=S.replacedAt;delete S.replacedAt;save();addWaiting();sendPack();render();done('Watch entries dropped');
}
