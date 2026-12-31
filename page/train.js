'use strict';
/* Train: the training rules (targets, warm-ups, rest), the screen and its sheets. */

/* ---------- a swapped exercise ---------- */
function swappedFor(b,x){ // the exercise a set not in the program was swapped to, by name where a program knows it
  if(!x.exercise)return '';
  const p=[b,...Object.values(blocks())].map(y=>y.program).find(p=>hasKey(p.exercises,x.exercise));
  return '<br>Swapped for '+(p?esc(p.exercises[x.exercise].name):'an exercise your programs do not name');
}

/* ---------- the workout of a day ---------- */
/* the workout of day k: the one with a set ticked that day. Without one, the day Today is on has the next unfinished day
   of the current block. Past midnight that is still the day before (bodyToday), and a set ticked since then has the new
   date. A past day has none, and so has today once every day of that block is done */
function dayWorkout(k){
  const all=blocks(),on=k===bodyToday();let hit=null;
  for(const date of on?new Set([k,today()]):[k])if(!hit)for(const[id,b]of Object.entries(all))for(const x of b.sets)
    if(x.done&&x.date===date&&b.program.cycles[x.cycle]&&trDay(b,x.cycle,x.day)&&(!hit||(x.at||0)>=hit.at))hit={b:id,c:x.cycle,d:x.day,at:x.at||0};
  if(hit)return hit;
  const id=on&&S.training&&S.training.current;
  return id&&!trOver(all[id])?{b:id,...trStart(all[id])}:null;
}
/* one muscle fibre a set of the exercises not skipped, true where it is ticked */
const fibres=list=>list.filter(q=>!q.skip).flatMap(q=>[...Array(q.rows).keys()].map(i=>!!(q.logs[i]&&q.logs[i].done)));
const fibHTML=f=>f.length?`<div class="fib${f.length>20?' many':''}" aria-hidden="true">${f.map(x=>`<i${x?'':' class="no"'}></i>`).join('')}</div>`:'';

/* ---------- train ---------- */
/* ui.tr is the day on screen: {b: block, c: cycle, d: day}. It is picked when the tab is opened and then stays,
   so ticking the last set or passing midnight does not move the screen */
const trKey=(...a)=>a.join('|');
const trDay=(b,c,d)=>b.program.plans[b.program.cycles[c].plan][d];
/* a cycle that holds the loads, for one of its days. A day kept from an earlier program keeps its own mark (keptHold) */
const trHolds=(b,c,d)=>{const x=b.program.cycles[c];return !!(x&&(b.program.plans[x.plan][d]?.keptHold??x.hold))};
const trDays=b=>b.program.cycles.flatMap((x,c)=>b.program.plans[x.plan].map((_,d)=>({c,d})));
const exIn=(b,k,slot)=>hasKey(b.swaps,k)&&hasKey(b.program.exercises,b.swaps[k])?b.swaps[k]:slot.exercise; // the exercise a slot holds: the swap, else the programmed one
/* The pack asks for the sets of an exercise, and of a day, hundreds of times. While it is made (withSortedSets) each
   block's sets are sorted once by both, in the order they are in, and these give that list. At any other time they
   give every set, so a caller still checks the exercise or the day itself. Nothing may change a set meanwhile */
let sortedSets=null;
function withSortedSets(work){sortedSets=new Map();try{return work()}finally{sortedSets=null}}
function setLists(sets){
  let lists=sortedSets.get(sets);
  if(!lists){
    sortedSets.set(sets,lists={exercise:new Map(),day:new Map()});
    const add=(map,k,x)=>{const l=map.get(k);if(l)l.push(x);else map.set(k,[x])};
    for(const x of sets){add(lists.exercise,x.exercise,x);add(lists.day,trKey(x.cycle,x.day),x)}
  }
  return lists;
}
const setsOf=(b,id)=>sortedSets?setLists(b.sets).exercise.get(id)||[]:b.sets;
const setsOn=(b,c,d)=>sortedSets?setLists(b.sets).day.get(trKey(c,d))||[]:b.sets;
function trSlot(b,c,d,s,as){ // a slot as it is done: its exercise, or as if it held `as`, its logged sets by number, and whether it is skipped
  const slot=trDay(b,c,d).slots[s],k=trKey(c,d,s),ex=b.program.exercises,id=as||exIn(b,k,slot),logs=[];
  for(const x of setsOf(b,id))if(x.cycle===c&&x.day===d&&x.slot===s&&x.exercise===id&&x.set<99)logs[x.set]=x;
  const need=Math.max(1,slot.sets-(b.cutFor[k]===id&&b.cuts[k]||0)); // the planned sets that remain. A cut counts only for the exercise it was made for
  return {s,slot,id,ex:ex[id],logs,need,rows:Math.max(need,logs.length),done:logs.filter(x=>x&&x.done).length,skip:!!b.skips[k]};
}
function trUnits(b,c,d,o=b.order[trKey(c,d)]||[]){ // slot numbers that move together, a superset as one, in the order done
  const slots=trDay(b,c,d).slots,units=[],at=s=>{const i=o.indexOf(s);return i<0?slots.length+s:i};
  slots.forEach((x,s)=>{const u=x.superset&&units.find(u=>slots[u[0]].superset===x.superset);if(u)u.push(s);else units.push([s])});
  return units.sort((x,y)=>at(x[0])-at(y[0]));
}
const trSlots=(b,c,d)=>trUnits(b,c,d).flat().map(s=>trSlot(b,c,d,s)); // in the order they are done
/* one rule for done, the watch's too (docs/watch-sync.md): the day was saved on the watch, or every set is ticked or
   skipped. A workout's times say so for a save from before `saved` */
const trSaved=(b,c,d)=>{const k=trKey(c,d);return !!((b.saved||{})[k]||(b.times[k]||{}).from)};
const trDone=(b,c,d,list=trSlots(b,c,d))=>trSaved(b,c,d)||list.every(x=>x.skip||x.done>=x.need);
const trTicked=list=>list.reduce((n,x)=>n+x.done,0); // every set ticked, also in an exercise skipped partway
const trOpen=(b,x)=>!trDone(b,x.c,x.d);
const trOver=b=>!trDays(b).some(x=>trOpen(b,x)); // no day left to do
/* when a day was last ticked, 0 when nothing says. The times cover the first sitting only */
const trLastTick=(b,c,d,ticked)=>Math.max(0,...ticked.map(y=>y.at||0))||(b.times[trKey(c,d)]||{}).end||0;
/* for loading the next block: the last day is done, or was trained. A set missed earlier does not keep the block going.
   A last day partly ticked in the last 4 hours is still being trained */
function trFinished(b){
  const x=trDays(b).pop();
  if(!trOpen(b,x))return true;
  const ticked=b.sets.filter(y=>y.done&&y.cycle===x.c&&y.day===x.d);
  return ticked.length>0&&Date.now()-trLastTick(b,x.c,x.d,ticked)>SAME_WORKOUT;
}
function trStart(b){ // the workout in progress, or the first unfinished day after the furthest one trained
  const days=trDays(b),last=days.reduce((n,x,i)=>setsOn(b,x.c,x.d).some(y=>y.done&&y.cycle===x.c&&y.day===x.d)?i:n,0);
  return days.slice(last).find(x=>trOpen(b,x))||days.find(x=>trOpen(b,x))||days[days.length-1];
}
function trAfter(b,v){ // the next unfinished day after the one on screen, or an earlier one left behind
  const days=trDays(b),i=days.findIndex(x=>x.c===v.c&&x.d===v.d);
  return days.slice(i+1).concat(days.slice(0,i)).find(x=>trOpen(b,x));
}
/* the way on from a done day, when it is the current block's last or none is left: the next block in the order they
   were loaded, then round to the first. One whose last day is done is passed over. null where there is none to start */
function trNextBlock(b,v){
  const T=S.training,end=trDays(b).pop();
  if(v.b!==T.current||!trDone(b,v.c,v.d)||!(v.c===end.c&&v.d===end.d||trOver(b)))return null;
  const ids=Object.keys(T.blocks),i=ids.indexOf(v.b);
  return ids.slice(i+1).concat(ids.slice(0,i)).find(id=>trOpen(T.blocks[id],trDays(T.blocks[id]).pop()))||null;
}
function trNow(){ // the day on screen, picked again if the program no longer has it. null with no program
  let v=ui.tr;const all=blocks(),has=v&&hasKey(all,v.b),b=has&&all[v.b];
  if(b&&b.program.cycles[v.c]&&trDay(b,v.c,v.d))return v;
  const id=has?v.b:S.training&&S.training.current;
  return ui.tr=id?{b:id,...trStart(all[id])}:null;
}
function trSet(s,i){ // the record of set i in slot s of the day on screen, made when first needed
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,s);let x=q.logs[i];
  if(!x){b.sets.push(x={block:v.b,cycle:v.c,day:v.d,slot:s,set:i,exercise:q.id,name:q.ex.name,weight:null,reps:null,done:false,date:null,filled:{weight:{},reps:{}}})}
  return x;
}
/* Sergio's own note on an exercise. It stays with the exercise from workout to workout, also in a new block that
   uses the same name for it. Data from before notes has none */
const noteOf=id=>{const n=S.training&&S.training.notes;return n&&hasKey(n,id)?n[id]:''};
function setNote(id,text){
  const T=S.training,n=T.notes||(T.notes={});
  if(text.trim())n[id]=text.trim();else delete n[id];
  if(!Object.keys(n).length)delete T.notes;
}
/* a workout is one day of the program. A set ticked soon after its last tick joins it and takes its date, also past
   midnight. Later than that, the set is dated the day it is ticked, and the workout's start and end stay as they were.
   In a workout the watch saved, a tick on the phone or a swap never changes or deletes them: new ones would be a second
   workout in Health */
const SAME_WORKOUT=4*36e5;
const byHand=x=>{delete x.from;delete x.early;delete x.wasFrom}; // changed on the phone: the watch's Undo and its older sets leave it
/* filled: the numbers nobody typed here: blank, put in by the app, or the watch's. A set the watch logged replaces them, also one older than the tick
   (docs/watch-sync.md). A number loses the mark once it is typed over */
const fillIn=(x,f,n)=>{x[f]=n;(x.filled||(x.filled={}))[f]={}};
const typedOver=(x,f)=>{if(!x.filled)return;delete x.filled[f];if(!Object.keys(x.filled).length)delete x.filled};
const watchSaved=t=>!!(t&&(t.from||t.health)); // from: the watch's Save. health: it wrote the workout to Health too
const otherTicks=(b,x)=>b.sets.filter(y=>y!==x&&y.done&&y.cycle===x.cycle&&y.day===x.day); // the rest of its workout
const dropTimes=(b,k)=>{if(!watchSaved(b.times[k]))delete b.times[k]}; // for a day with no tick left
/* off says when a set was unticked, so an older tick from the watch does not put it back */
function untickSet(b,x,at){
  const k=trKey(x.cycle,x.day);
  x.done=false;x.date=null;delete x.at;byHand(x);x.off=at;
  if(!otherTicks(b,x).length)dropTimes(b,k);
}
/* at is when the set was done and date the local day then. A tick on the phone is now; one from the watch can be late */
function tickSet(b,x,at,date){
  const k=trKey(x.cycle,x.day),others=otherTicks(b,x),t=b.times[k],before=others.filter(y=>!(y.at>at));
  const last=before.reduce((a,y)=>y.at>((a&&a.at)||0)?y:a,null)||before[before.length-1];
  const recent=!!last&&at-(last.at||(t&&t.end)||0)<=SAME_WORKOUT;
  if(!watchSaved(t)){
    if(!others.length)b.times[k]={start:at,end:at,offset:clockOffset(at)};
    else if(t&&at<t.start&&t.start-at<=SAME_WORKOUT)t.start=at;
    else if(recent&&t&&at>t.end&&at-t.end<=SAME_WORKOUT)t.end=at;
  }
  Object.assign(x,{done:true,at,date:(recent&&last.date)||date});
  delete x.off;byHand(x);
  let prev=x; // a set added late: the ones ticked within 4 hours after it belong to its workout, and take its date
  for(const y of others.filter(y=>y.at>at).sort((p,q)=>p.at-q.at)){if(y.at-prev.at>SAME_WORKOUT)break;y.date=x.date;prev=y}
}
function trToggle(s,i){
  const v=ui.tr,b=blocks()[v.b],x=trSet(s,i),now=Date.now();
  if(x.done)return untickSet(b,x,now);
  tickSet(b,x,now,ymd(new Date(now)));
}
/* a swap or a new order is for the workout on screen only */
function trChoices(b,s,v=ui.tr){ // what slot s can be swapped for: same main muscle as the programmed exercise, or the next one with any. Ranked first
  // another slot's programmed exercise stays out while swapped away: Use original can bring it back there at any time
  const ex=b.program.exercises,orig=trDay(b,v.c,v.d).slots[s].exercise,used=trSlots(b,v.c,v.d).flatMap(q=>[q.id,q.slot.exercise]);
  const names=new Set([orig,...used].map(id=>ex[id].name));
  for(const m of ex[orig].muscles||[]){
    const found=Object.keys(ex).filter(id=>{const x=ex[id];
      if(id===orig||used.includes(id)||x.swap===false||!(x.muscles||[]).includes(m)||names.has(x.name))return false;
      names.add(x.name);return true});
    if(found.length)return found.sort((x,y)=>(ex[y].rank||0)-(ex[x].rank||0));
  }
  return [];
}
const trTyped=q=>q.logs.some(x=>x&&(x.done||x.weight!=null||x.reps!=null));
function trSwapSheet(){
  const v=ui.tr,b=blocks()[v.b],{s,all}=ctx.swap,q=trSlot(b,v.c,v.d,s),ids=trChoices(b,s),cut=!all&&ids.length>10;
  const icon=document.querySelector('nav button[data-t=train] svg').outerHTML;
  const row=(id,i)=>{const x=b.program.exercises[id],info=[x.rankNote,x.inProgram?'In the program':''].filter(Boolean).join(' · ');
    return `<button class="row" data-a="trSwapTo" data-id="${esc(id)}"><span class="ricon${!i&&x.rank?' lime':''}" aria-hidden="true">${icon}</span><span class="nm">${esc(x.name)}${info?`<small>${esc(info)}</small>`:''}</span></button>`};
  sheet('Swap exercise',`<div class="stack"><p class="ans">Choose what to do instead of <b>${esc(q.ex.name)}</b>, this workout only.</p>
  ${trTyped(q)?'<p class="note warn dot">The sets typed here are removed. Undo brings them back.</p>':''}
  <div class="card list inset">${(cut?ids.slice(0,8):ids).map(row).join('')}${cut?`<div class="morebtn"><button class="btn sm" data-a="trSwapAll">Show all ${ids.length}</button></div>`:''}</div></div>`,esc(trDay(b,v.c,v.d).name));
}
/* what was typed in the slot goes with a swap: it was typed for the other exercise. Undo brings it back */
function trReplace(s,id){
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,s),k=trKey(v.c,v.d,s);
  if(id===q.id||!hasKey(b.program.exercises,id))return;
  undoable('Exercise swapped',()=>{
    b.sets=b.sets.filter(x=>!(x.cycle===v.c&&x.day===v.d&&x.slot===s&&x.exercise===q.id));
    b.warmSets=b.warmSets.filter(x=>!(x.cycle===v.c&&x.day===v.d&&x.slot===s&&x.exercise===q.id));
    delete b.cuts[k];delete b.cutFor[k];delete b.warmTicks[k];delete b.warmCounts[k];
    if(!b.sets.some(x=>x.done&&x.cycle===v.c&&x.day===v.d))dropTimes(b,trKey(v.c,v.d)); // as when the last tick goes
    slotTo(b,k,q.slot,id);
    if(b.swapFrom)delete b.swapFrom[k]; // his own swap: nothing the watch takes back changes it
  });
}

/* ---------- targets ---------- */
/* Loads are worked out in the program's unit, the one its steps, rounding and history are written in */
const r2=n=>Math.round(n*100)/100;
/* pounds to 0.01, kilograms to the 0.001 they are stored with: 0.01 kg is enough to show 135 lb as 135.01 */
const inStep=(unit,n)=>unit==='lb'?r2(n):Math.round(n*1000)/1000;
const inUnit=(unit,kg)=>inStep(unit,unit==='lb'?kg/KG_PER_LB:kg);
const toKg=(unit,v)=>Math.round((unit==='lb'?v*KG_PER_LB:v)*1000)/1000;
const shownLoad=(unit,v)=>r2(unit===wUnit()?v:toDisp(toKg(unit,v))); // a load in the program's unit, as the screen shows it
/* a set that was lifted. Never ticked, or unticked, it counts only when both numbers are his own: a weight alone was not
   lifted, and nor was a number the app filled in (filled, above) */
const logged=x=>x.done||x.weight!=null&&x.reps!=null&&!x.filled;
/* the last time for the exercise now in a slot: the newest earlier cycle with a log of it. A cycle that holds the loads
   counts only when no other has one, so a lighter rest cycle does not lower the next target. The programmed exercise
   looks at the same day. A swapped one looks at every day, also the other days of this cycle. A block with no such
   log falls back to the program's history, then to the block before (trLastBefore) */
function trLast(b,c,d,q){
  const swapped=q.id!==q.slot.exercise,found={};
  for(const x of setsOf(b,q.id)){
    if(x.exercise!==q.id||x.set>=99||!logged(x)||!(swapped?x.cycle<c||x.cycle===c&&x.day!==d:x.cycle<c&&x.day===d))continue;
    const k=trKey(x.cycle,x.day,x.slot);(found[k]||(found[k]=[])).push(x);
  }
  const all=Object.values(found);
  return swapped?trLastSwapped(b,c,d,q,all):trLastHere(b,c,d,q,all)||trLastBefore(b,c,d,q);
}
/* the programmed exercise with no log in this block: the program's history, else the blocks before. Only a similar rep
   range gives numbers, as for a swap (other: true otherwise). History is passed over when its reps are known to be far
   from the plan's. A plan that names no number cannot be compared with them: a block's log with the same plan text comes
   first, and history only when there is none */
function trLastBefore(b,c,d,q){
  const history=trProgramLast(b,q),range=trRange(q.slot),spread=history&&trSpread(history.sets);
  if(history&&range&&!(spread&&!trSimilar(range,spread)))return history;
  const block=trLastBlock(b,c,d,q);
  if(block&&!block.other)return block;
  return history?{...history,...(range&&{other:true})}:block;
}
/* the session of this block to start from, of those given, each as its logged sets. short: reps fell short in it and in
   the session before it */
function trLastHere(b,c,d,q,all){
  const near=(x,y)=>y.cycle-x.cycle||(x.day!==d)-(y.day!==d)||x.day-y.day||(x.day===d&&x.slot!==q.s)-(y.day===d&&y.slot!==q.s)||x.slot-y.slot;
  const normal=all.filter(a=>!trHolds(b,a[0].cycle,a[0].day));
  const sorted=(normal.length?normal:all).sort((a,z)=>near(a[0],z[0])),best=sorted[0];
  if(!best)return null;
  const sets=trLastSets(b.program.unit,best);
  const before=sorted.find(a=>a[0].cycle!==best[0].cycle||a[0].day!==best[0].day); // the session before, not the other slot of the same one
  const short=!!before&&!!normal.length&&[best,before].every(a=>trShort(trSession(b,q,a))); // a rest cycle is never a miss
  const{slot,need}=trSession(b,q,best);
  return {cycle:best[0].cycle,date:best.map(x=>x.date).filter(Boolean).sort()[0],sets,slot,need,short};
}
function trProgramLast(b,q){ // the program's own last time for the exercise, null when it has none
  const h=b.program.history&&hasKey(b.program.history,q.id)?b.program.history[q.id]:null;
  return h&&{label:h.label,sets:h.sets.map(x=>({load:x.load??null,reps:x.reps??null,logged:true}))};
}
/* a tick lifts reps to the plan's lowest, so a swapped exercise takes numbers only from a similar rep range: of this
   block, else the program's history, else the blocks before. One with a weight counts first. from: its sets must also
   make the reps of the slot it was swapped into. With none, the last time is only shown (other: true) */
function trLastSwapped(b,c,d,q,all){
  const plan=trPlan(q.slot),same=all.filter(a=>trSimilar(plan,trDoneRange(b,q,a)));
  const weighed=same.filter(a=>a.some(x=>x.weight!=null));
  const here=trLastHere(b,c,d,q,weighed.length?weighed:same),mine=here&&{...here,from:b};
  if(weighed.length)return mine;
  const history=trProgramLast(b,q),block=trLastBlock(b,c,d,q);
  const near=[mine,history&&trSimilar(plan,trSpread(history.sets))?history:null,block&&!block.other?block:null];
  const best=near.find(x=>x&&x.sets.some(y=>y.load!=null))||near.find(Boolean);
  if(best)return best;
  const any=trLastHere(b,c,d,q,all)||history||block;
  return any&&{...any,other:true};
}
const trLastSets=(unit,logs)=>[...Array(Math.max(...logs.map(x=>x.set))+1)].map((_,i)=>{const x=logs.find(y=>y.set===i);
  return x?{load:x.weight==null?null:inUnit(unit,x.weight),reps:x.reps??null,logged:true}:{load:null,reps:null}});
/* the day a set was done, null when nothing says so, and the day of a workout: of its first set, else today */
const trDate=(o,x)=>{const t=(o.times||{})[trKey(x.cycle,x.day)];return x.date||(t&&t.start?ymd(new Date(t.start)):null)};
const trWorkoutDate=(b,c,d)=>setsOn(b,c,d).filter(x=>x.done&&x.date&&x.cycle===c&&x.day===d).map(x=>x.date).sort()[0]||today();
/* the reps a slot plans, as [low, high], null when it names no number */
function trRange(slot){
  const set=(slot.setReps||[]).flatMap(x=>trSpan(x)||[]);
  const n=set.length?set:[slot.repsLow,slot.repsHigh,...trSpan(slot.reps)||[]].filter(x=>x!=null);
  return n.length?[Math.min(...n),Math.max(...n)]:null;
}
/* the reps logged in some sets, as [low, high], null when none has any */
const trSpread=sets=>{const n=sets.map(x=>x.reps).filter(x=>x!=null);return n.length?[Math.min(...n),Math.max(...n)]:null};
/* what a slot plans, to compare it with another: its reps, else its text, such as "AMRAP" or "Max" */
const trPlan=slot=>trRange(slot)||[slot.reps,...slot.setReps||[]].join('|').trim().toLowerCase();
/* the reps a logged session was done for: its day's plan. Where that program no longer has the slot, the reps logged */
function trDoneRange(o,q,logs){
  const{b,slot}=trSession(o,q,logs,null);
  return b?trPlan(slot):trSpread(logs);
}
/* one weight serves two rep ranges when their middles are no further apart than this */
const SIMILAR_REPS=2;
const trSimilar=(x,y)=>typeof x==='string'||typeof y==='string'?x===y:!!x&&!!y&&Math.abs(x[0]+x[1]-y[0]-y[1])<=2*SIMILAR_REPS;
/* the session of the exercise in the other blocks to start from, up to the day of this workout, so an old block on screen
   does not show a later one: the newest of a similar rep range, one with a weight first. With none, the newest, marked
   other: true. As in trLast, a cycle that holds the loads comes after every other. from: the block whose rules go with
   slot */
function trLastBlock(b,c,d,q){
  const on=trWorkoutDate(b,c,d),all=[];
  for(const o of Object.values(blocks())){
    if(o.program.block===b.program.block)continue;
    const found={};
    for(const x of setsOf(o,q.id))if(x.exercise===q.id&&x.set<99&&logged(x)){const k=trKey(x.cycle,x.day,x.slot);(found[k]||(found[k]=[])).push(x)}
    for(const logs of Object.values(found)){
      const date=logs.map(x=>trDate(o,x)).filter(Boolean).sort()[0];
      if(date&&date<=on){const{cycle,day,slot}=logs[0];all.push({o,logs,date,cycle,day,slot,hold:trHolds(o,cycle,day)})}
    }
  }
  all.sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:y.cycle-x.cycle||y.day-x.day||x.slot-y.slot);
  const normal=all.filter(x=>!x.hold),plan=trPlan(q.slot),fits=x=>trSimilar(plan,trDoneRange(x.o,q,x.logs));
  const lifted=x=>x.logs.some(y=>y.weight!=null)&&fits(x);
  const similar=normal.find(lifted)||all.find(lifted)||normal.find(fits)||all.find(fits),best=similar||normal[0]||all[0];
  if(!best)return null;
  const{o,logs,date,cycle,day}=best,{b:from,slot,need}=trSession(o,q,logs,b);
  const before=!best.hold&&normal.find(x=>x.o===o&&x.day===day&&x.cycle<cycle&&fits(x)); // two misses count in one rep range
  const short=!!before&&[logs,before.logs].every(a=>trShort(trSession(o,q,a,b)));
  return {label:`${o.program.name}, cycle ${cycle+1} (${niceDate(date)})`,sets:trLastSets(b.program.unit,logs),slot,need,short,from,...(!similar&&{other:true})};
}
/* when the weight goes up, stays or goes down (docs/training-data.md, "Last time and targets") */
const AWAY_DAYS=14,LIGHTER=.1,BIG_STEP=.1,MORE_REPS=2;
const firstNum=text=>{const n=/\d+/.exec(text||'');return n?+n[0]:null};
/* the fewest reps a slot plans for set i, null when it names no number. A rule with a range reads its low end */
function trFloor(b,slot,i){
  const range=['double','reps'].includes(b.program.rules[slot.rule].kind),set=firstNum((slot.setReps||[])[i]);
  return set??(range?slot.repsLow??firstNum(slot.reps):firstNum(slot.reps)??slot.repsLow??null);
}
/* the reps a text plans, as [low, high], null when it names no number: "8-10", "8 to 10", "8 each side" */
const REPS=/(\d+)(?:\s*(?:[-–]|to)\s*(\d+))?/;
const trSpan=text=>{const m=REPS.exec(text||'');return m&&[+m[1],+(m[2]??m[1])].sort((x,y)=>x-y)};
const trSetText=(slot,i)=>(slot.setReps||[])[i]??slot.reps;
/* the reps past the plan that earn a big step in set i, null when the plan names no number */
const trPast=(slot,i)=>{const n=trSpan(trSetText(slot,i));return n&&n[1]+MORE_REPS};
/* one logged session of the exercise in block b: the slot it was done in, and the planned sets that remained there. A
   program loaded again may have put another exercise in that place: then the day's slot that has this one. With no such
   slot, or none at that place any more: q's own, with the rules of q's block (home) */
function trSession(b,q,logs,home=b){
  const{cycle,day,slot:s}=logs[0],k=trKey(cycle,day,s),was=b.program.cycles[cycle]&&trDay(b,cycle,day),slots=was?was.slots:[];
  const at=slots[s],own=at&&(exIn(b,k,at)===q.id?at:slots.find(x=>x.exercise===q.id)),slot=own||q.slot;
  return {b:own?b:home,slot,logs,need:Math.max(1,slot.sets-(b.cutFor[k]===q.id&&b.cuts[k]||0))};
}
/* a planned set done with fewer reps than planned. A set not logged, or with blank reps, is no miss */
const trShort=({b,slot,logs,need})=>logs.some(x=>x.set<need&&x.reps!=null&&x.reps<trFloor(b,slot,x.set));
/* true when the exercise has no log in the two weeks up to this workout, in any block. A log with no date does not count */
function trAway(b,c,d,id){
  const here=(o,x)=>o.program.block===b.program.block&&x.cycle===c&&x.day===d,on=trWorkoutDate(b,c,d),from=addDays(on,-AWAY_DAYS);
  return !Object.values(blocks()).some(o=>setsOf(o,id).some(x=>{
    if(x.exercise!==id||x.set>=99||!logged(x)||here(o,x))return false;
    const date=trDate(o,x);
    return !!date&&date>=from&&date<=on;
  }));
}
/* the most whole steps down that fit in 10% of what was lifted, and at least one. A load that would go to nothing stays */
const trLighter=(unit,n,step)=>{const v=inStep(unit,n-Math.max(1,Math.floor(r2(n*LIGHTER/step)))*step);return v>0?v:n};
const trStep=(b,q)=>hasKey(b.steps,q.id)?inUnit(b.program.unit,b.steps[q.id]):q.slot.step??null; // in the program's unit
/* what to lift in cycle c: kind says why, fill holds the loads set by set, when there is one to put in. away: trAway */
function trTarget(b,c,d,q,last,away){
  if(!last)return {kind:'first'};
  if(last.other)return {kind:'other'};
  const unit=b.program.unit,rule=b.program.rules[q.slot.rule].kind,step=trStep(b,q),lo=q.slot.repsLow;
  const loads=last.sets.map(x=>x.load),reps=last.sets.map(x=>x.reps).filter(n=>n!=null),known=loads.filter(n=>n!=null);
  const max=known.length?Math.max(...known):null,fill=max===null?null:loads,plus=n=>n===null?null:inStep(unit,n+(step||0));
  const then=last.slot||q.slot,planned=[...Array(last.need??q.need).keys()]; // the program's history has neither
  /* every planned set logged with its reps, and no other logged set short of them */
  const made=floor=>planned.every(i=>last.sets[i]&&last.sets[i].logged)&&last.sets.every((x,i)=>!x.logged||x.reps!=null&&x.reps>=(floor(i)??1));
  /* a step over 10% of the lightest load is earned with 2 more reps than the plan's top. A load of 0 has no percent */
  const light=Math.min(...planned.map(i=>loads[i]).filter(n=>n>0)),big=rule!=='reps'&&!!step&&light<Infinity&&r2(step)>r2(light*BIG_STEP);
  const top=q.slot.repsHigh,hi=big&&top!=null?top+MORE_REPS:top;
  const down=step||(b.program.warmup||{}).roundTo||(unit==='lb'?5:2.5);
  const low=last.short&&max!==null?loads.map(n=>trLighter(unit,n??max,down)):null;
  const lighter=low&&low.some((n,i)=>n<(loads[i]??max))?{kind:'lighter',fill:low,max}:null; // nothing to take off: not said to be lighter
  if(trHolds(b,c,d))return lighter||{kind:'hold',fill,max};
  if(rule==='every-set'||rule==='fixed-reps'){
    if(max===null)return {kind:'blank'};
    if(lighter)return lighter;
    // sets of another block must make the reps of this one too
    const floor=i=>last.from?Math.max(trFloor(last.from,then,i)??1,trFloor(b,q.slot,i)??1):trFloor(b,then,i);
    // the heaviest load goes on every set only when every planned set was done with it
    if(!made(floor)||rule==='fixed-reps'&&planned.some(i=>loads[i]!==max))return {kind:'repeat',step:big?0:step,fill,max,...(rule==='fixed-reps'&&{at:max})};
    if(away)return {kind:'away',fill,max};
    if(big&&!made(i=>trPast(q.slot,i)))return {kind:'repeat',step,fill,max,past:true};
    return {kind:rule,step:step||0,fill:loads.map(rule==='every-set'?plus:()=>plus(max))};
  }
  if(lighter)return lighter;
  const full=top!=null&&made(()=>Math.max(then.repsHigh??0,top)); // the top of the range, then and now
  if(full&&away)return {kind:'away',fill,max};
  if(rule==='reps'||step===null){
    if(full)return {kind:'harder',lo,hi};
    const most=reps.length?Math.max(...reps):lo,next=most==null?null:Math.min(hi??most+1,most+1);
    const aim=next===null||max===null||lo==null?next:Math.max(lo,next); // with a weight on, never under the range
    return {kind:'reps',aim,best:reps.length?most:null,fill,max};
  }
  if(max===null)return {kind:'more',hi};
  if(full&&made(()=>hi))return {kind:'up',step,lo,hi,fill:loads.map(n=>plus(n??max))};
  const unlogged=hi!=null&&last.sets.every(x=>!x.logged||x.reps>=hi); // the sets done reached the top, but not all were done
  /* every planned set is at the top already, and only the higher top of the range it was done in held the weight back */
  const lower=hi!=null&&then.repsHigh>top&&made(()=>hi)&&(last.from&&last.from!==b?'block':'reps'); // a swap's from can be this block
  return {kind:'more',step,hi,fill,unlogged,lower,past:big};
}
/* last time's set i, to take numbers from: empty when it was for another rep range */
const trWas=({last,t},i)=>t.kind!=='other'&&last&&last.sets[i]||{};
/* the load a target puts in set i: a set past the last logged one takes the last one's */
const trFill=(t,i)=>t.fill?t.fill[i]??t.fill[t.fill.length-1]:null;
function trLook(b,q,v=ui.tr){
  const last=trLast(b,v.c,v.d,q),t=trTarget(b,v.c,v.d,q,last,!!last&&trAway(b,v.c,v.d,q.id));
  if(!last)t.elsewhere=setsOf(b,q.id).some(x=>x.exercise===q.id&&logged(x)&&(x.cycle<v.c||x.cycle===v.c&&x.day!==v.d));
  return {last,t};
}
/* the reps a tick puts in set i: what the target names, else the set's own from the program, else last time's.
   With a weight to lift, never fewer than planned: reps the app filled in must not count as a miss */
function trReps(b,q,t,was,i){
  // the plan's own reps in a lighter week and after a raise. In a range, last time's as far as they fit in it
  if(['hold','every-set','fixed-reps'].includes(t.kind)){
    const own=trSpan(trSetText(q.slot,i));
    if(own)return own[0]===own[1]?own[0]:was.reps==null?null:clamp(was.reps,...own);
  }
  const set=(q.slot.setReps||[])[i],one=text=>/^\s*\d+\+?\s*$/.test(text||'')?parseInt(text,10):null;
  const named=t.kind==='up'||t.kind==='harder'?t.lo:t.kind==='reps'?t.aim:t.kind==='more'&&!t.fill?t.hi:t.kind==='repeat'&&t.past?trPast(q.slot,i):t.kind==='repeat'||t.kind==='lighter'?trFloor(b,q.slot,i):null;
  // past the plan's top a tick does not go back to it
  const reps=named??(t.past&&was.reps!=null?Math.max(one(set)??0,was.reps):one(set))??was.reps??null,floor=t.fill&&t.kind!=='hold'?trFloor(b,q.slot,i):null;
  return reps===null||floor===null?reps:Math.max(reps,floor);
}
/* what a tick puts in the empty fields of set i */
function trPlanSet(b,q,look,i){ // the weight and reps a tick would leave in set i
  const x=q.logs[i]||{};
  if(x.done)return {weight:x.weight,reps:x.reps}; // a done set is left as it is, also with a number cleared
  const was=trWas(look,i),load=trFill(look.t,i)??was.load;
  return {weight:x.weight??(load==null?null:toKg(b.program.unit,load)),reps:x.reps??trReps(b,q,look.t,was,i)};
}
function trFillSet(s,i){
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,s),plan=trPlanSet(b,q,trLook(b,q),i),x=trSet(s,i);
  for(const f of ['weight','reps'])if(x[f]==null)fillIn(x,f,plan[f]);
}
function lastText(b,last){
  if(!last)return '';
  const unit=b.program.unit,sets=last.sets.filter(x=>x.logged),n=x=>x.reps??'?';
  const load=x=>x.load==null?'no weight':shownLoad(unit,x.load)+' '+wUnit();
  const what=sets.every(x=>x.load==null&&x.reps==null)?'sets ticked, nothing typed'
    :sets.every(x=>x.load==null)?sets.map(n).join(', ')+' reps'
    :sets.every(x=>x.load===sets[0].load)?load(sets[0])+' × '+sets.map(n).join(', ')
    :sets.map(x=>load(x)+' × '+n(x)).join(', ');
  const from=last.cycle!=null?'cycle '+(last.cycle+1)+(last.date?' ('+niceDate(last.date)+')':''):last.label;
  return 'Last time'+(from?', '+from:'')+': '+what;
}
/* short: without the sentence that applies only once every set gets there, for focus mode */
function targetText(b,q,t,short){
  const unit=b.program.unit,amount=n=>shownLoad(unit,n)+' '+wUnit();
  const once=sets=>short?'':` Add ${amount(t.step)} once every ${sets}.`;
  const loads=t.fill?[...Array(q.need).keys()].map(i=>trFill(t,i)).filter(n=>n!=null).map(n=>shownLoad(unit,n)):[];
  const at=loads.length?(new Set(loads).size>1?loads.join(', '):loads[0])+' '+wUnit():'';
  const words=t.past?(text,i)=>text.replace(REPS,()=>trPast(q.slot,i)):text=>text;
  const plan=(q.slot.setReps||[]).map(words).join(', ')||words(q.slot.reps,q.slot.sets);
  switch(t.kind){
    case 'first':return (t.elsewhere?'No log for this day yet.':'No history yet.')+' Pick a weight you can lift for the lowest reps.';
    case 'blank':return 'No weight logged last time. Pick a weight you can lift for the lowest reps.';
    case 'other':return 'No log in a similar rep range. Pick a weight you can lift for the lowest reps.';
    case 'hold':return 'Target: '+(at?at+', ':'')+'same as last time. This cycle holds your loads.';
    case 'every-set':return `Target: ${at} × ${plan} reps. Every set made its reps, so add ${amount(t.step)}.`;
    case 'repeat':return `Target: ${at} × ${plan} reps, the same weight as last time.`+(t.step?once('set makes its reps'+(t.at==null?'':' at '+amount(t.at))):'');
    case 'lighter':return `Target: ${at} × ${plan} reps. Reps fell short two times in a row, so this is lighter.`;
    case 'away':return 'Target: '+(at?at+', ':'')+'same as last time. No log of this exercise in the last two weeks, so the weight stays.';
    case 'fixed-reps':return `Target: ${at} × ${q.slot.reps} reps. That is ${amount(t.step)} more than your heaviest set last time.`;
    case 'harder':return 'Target: make it harder'+(t.lo?`, then start again at ${t.lo} reps`:'')+`. Every set reached ${t.hi}.`;
    case 'reps':return 'Target: '+(t.aim?t.aim+'+ reps a set':'more reps')+(t.max===null?'':' at '+amount(t.max))+'.'+(t.best===null?'':` Your best set last time had ${t.best}.`);
    case 'up':return `Target: ${at} × ${t.lo} reps. Every set reached ${t.hi}, so add ${amount(t.step)}.`;
    default:return !at?`Target: ${t.hi} reps on every set.`:t.lower?`Target: ${at}, same weight ${t.lower==='block'?'to start this block':'for the lower reps'}.`:t.unlogged?`Target: ${at}, same weight.`+once('planned set reaches '+t.hi):`Target: ${at}, more reps than last time.`+once('set reaches '+t.hi);
  }
}
/* ---------- Tor does the exercise ---------- */
/* The tile beside the note and last time of the open exercise (docs/design/dec30-tor-on-train). Tor plays three slow
   reps when the card opens and after each set, then holds the start. A tap plays three more. Nothing waits for him. With
   Reduce Motion nothing moves: the start and the end stand side by side. On a card so full that the lime button would go under the
   bar below, the tile is smaller. The drawings and which name finds which are in page/tor-moves.js */
const TOR_REP=3000,TOR_REPS=3,TOR_ART=[112,102],TOR_POSE=[51,60]; // ms a rep; the most a drawing takes in the tile, and one of two still ones
const TOR_KNOWN=new Set(Object.keys(TOR_MOVES.EXERCISES));
const TOR_THEN='<svg class="then" viewBox="0 0 20 20" width="9" height="9"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const torStill=()=>!!window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const torWide=(box,[w,h]=TOR_ART)=>Math.min(w,h*box[2]/box[3]);
const torArt=(e,p)=>TOR_MOVES.svg(e.draw(TOR_MOVES.rep(p),{back:TOR_MOVES.onWayBack(p)}),torWide(e.box),e.box);
/* the tile of the open card, or '' for an exercise with no drawing: the card is then as without Tor. sets: how many of
   its sets are ticked, warm-up sets too */
function torTile(b,q){
  const key=TOR_MOVES.drawingFor(q.ex,TOR_KNOWN);if(!key)return '';
  const e=TOR_MOVES.EXERCISES[key],v=ui.tr,warm=trWarmSteps(b,v.c,v.d,q);
  const chip=(colour,word)=>`<span class="tcap"><span class="chip ${colour}">${word}</span></span>`;
  if(trRow(q)===undefined)return `<figure class="tortile" id="tortile" role="img" aria-label="Tor flexes: ${esc(q.ex.name)} is done"><span class="tart">${TOR_MOVES.svg(TOR_MOVES.doneArt(),torWide(TOR_MOVES.DONE_BOX),TOR_MOVES.DONE_BOX)}</span>${chip('lime','Done')}</figure>`;
  const says=`Tor shows ${esc(q.ex.name)}: ${esc(e.start)}, then ${esc(e.end)}. It works the ${esc(e.muscle.toLowerCase())}.`,muscle=chip('pink',e.muscle);
  if(torStill()){const pose=t=>TOR_MOVES.svg(e.draw(t),torWide(e.box,TOR_POSE),e.box);
    return `<figure class="tortile" id="tortile" role="img" aria-label="${says}"><span class="tart poses">${pose(0)}${TOR_THEN}${pose(1)}</span>${muscle}</figure>`}
  const sets=q.done+(warm?warm.ticks.filter(Boolean).length:0),at=[v.b,v.c,v.d,q.s,q.id,ui.focus?'focus':''].join('|');
  return `<button class="tortile" id="tortile" data-a="torPlay" aria-label="${says} Play it again."><span class="tart" id="torart" data-tor="${key}" data-key="${esc(at)}" data-sets="${sets}">${torArt(e,0)}</span>${muscle}</button>`;
}
/* the smaller tile, where the lime button would be under the bar with the page at its top, and only where that lifts
   the button. On a wide screen the bar is at the top, and nothing is under it */
function torFit(){
  const tile=$('#tortile'),go=tile&&$('#app .ex .trgo');if(!tile)return;
  tile.classList.remove('small');
  if(!go||!go.getBoundingClientRect)return;
  const bar=$(ui.focus?'.fnav':'nav').getBoundingClientRect().top,low=()=>go.getBoundingClientRect().bottom+window.scrollY;
  const was=low();if(bar<window.innerHeight/2||was<=bar)return;
  tile.classList.add('small');
  if(low()>=was)tile.classList.remove('small'); // the words beside it are the taller ones: a smaller tile gains nothing
}
/* The reps on screen. key: the card they are for. from: when they began, null before the first frame. reps: how many
   end them. at: the time of the newest frame. frame: the next one asked for, 0 when Tor holds still */
let torRun=null;
function torDraw(el,p){
  const art=torArt(TOR_MOVES.EXERCISES[el.dataset.tor],p);
  if(torRun.el!==el||torRun.art!==art){el.innerHTML=art;torRun.el=el;torRun.art=art} // a hold draws nothing
}
function torStop(){if(torRun&&torRun.frame){window.cancelAnimationFrame(torRun.frame);torRun.frame=0}}
function torFrame(ts){
  const el=$('#torart');
  if(!el||document.hidden){torStop();return}
  if(torRun.from===null)torRun.from=ts;
  torRun.at=ts;
  const n=(ts-torRun.from)/TOR_REP,over=n>=torRun.reps;
  torDraw(el,over?0:n%1);
  torRun.frame=over?0:window.requestAnimationFrame(torFrame);
}
function torStart(){
  if(!window.requestAnimationFrame||document.hidden)return;
  torStop();torRun.from=null;torRun.reps=TOR_REPS;torRun.frame=window.requestAnimationFrame(torFrame);
}
/* after each redraw. A card that just opened, or a set just ticked, starts the reps. Otherwise they go on where they
   were, on the new copy of the tile. A card gone ends them */
function torSync(){
  torFit();
  const el=$('#torart');
  if(!el){torStop();torRun=null;return}
  const {key}=el.dataset,sets=+el.dataset.sets,again=!torRun||torRun.key!==key||sets>torRun.sets;
  if(again){torStop();torRun={key,sets,from:null,reps:0,at:0,frame:0};torStart();return}
  torRun.sets=sets;
  if(torRun.frame&&torRun.from!==null)torDraw(el,(torRun.at-torRun.from)/TOR_REP%1);
}
/* a tap: three more. While he plays, the rep he is in ends first, so he does not jump */
function torTap(){
  if(!torRun)return;
  if(torRun.frame&&torRun.from!==null)torRun.reps=Math.floor((torRun.at-torRun.from)/TOR_REP)+1+TOR_REPS;else torStart();
}
/* the app in the background: Tor stops at the start */
function torHidden(){
  const el=$('#torart');
  if(!document.hidden||!el||!torRun)return;
  torStop();torDraw(el,0);
}

/* ---------- after lifting ---------- */
/* How hard a workout felt, 1 to 10, and caffeine before it, in felt by "cycle|day". A field that is not there is not
   answered. Each keeps when it was last answered or taken back, and in from the watch entry that did it, so the later of
   phone and watch wins for each (docs/watch-sync.md, "After lifting") */
const FELT=['effort','caffeine'];
const isEffort=x=>Number.isInteger(x)&&x>=1&&x<=10;
const feltFind=(b,c,d)=>(b.felt||{})[trKey(c,d)];
function feltPut(b,c,d,field,value,at,from){ // value null takes the answer back. from: the watch entry, none when answered on the phone
  const all=b.felt||(b.felt={}),k=trKey(c,d),x=all[k]||(all[k]={}),by={...x.from};
  if(from)by[field]=from;else delete by[field];
  if(value===null)delete x[field];else x[field]=value;
  x[field+'At']=at;
  if(Object.keys(by).length)x.from=by;else delete x.from;
}
const feltAnswers=x=>Object.fromEntries(FELT.filter(f=>x&&x[f]!==undefined).map(f=>[f,x[f]]));
function lastCaffeine(){ // his caffeine answer given latest, in any block. undefined before the first
  let last;
  for(const b of Object.values(blocks()))for(const x of Object.values(b.felt||{}))if(x.caffeine!==undefined&&!(last&&last.caffeineAt>=x.caffeineAt))last=x;
  return last&&last.caffeine;
}
const effortSays=n=>`${n} of 10, ${n<=3?'easy':n<=6?'moderate':n<=8?'hard':'all out'}`; // Apple's four words
/* what a day on Train shows about it: 'ask' the card to answer on, 'row' one row under the open exercise, 'show' a past
   answer, or nothing. A workout is today's when a set of it was ticked today, also one that began before midnight */
function feltKind(b,c,d,list){
  const ticks=b.sets.filter(x=>x.done&&x.cycle===c&&x.day===d);
  if(!ticks.length)return null;
  const now=today();
  if(!ticks.some(x=>x.date===now||x.at&&ymd(new Date(x.at))===now))return Object.keys(feltAnswers(feltFind(b,c,d))).length?'show':null;
  return trSaved(b,c,d)||!trNextUp(b,c,d,list)?'ask':'row'; // over: nothing left to tick, an added set too
}
/* the start as the clock read where he trained, "5:10 PM". null when it is not known: with every set ticked within 10
   minutes it was logged later, and the time is that of the typing */
const LOGGED_LATER=10*6e4;
function feltStart(b,c,d){
  const t=b.times[trKey(c,d)],at=b.sets.filter(x=>x.done&&x.at&&x.cycle===c&&x.day===d).map(x=>x.at);
  if(!t||!at.length||Math.max(...at)-Math.min(...at)<=LOGGED_LATER)return null;
  return t.offset===undefined?clockOf(new Date(t.start)):clockOf(new Date(t.start+t.offset*6e4),'UTC');
}
const feltIds=at=>`data-b="${esc(at.b)}" data-c="${at.c}" data-d="${at.d}"`; // at: {b: block, c: cycle, d: day}
/* the card to answer on, without its frame: it stands on Train, in focus mode and in the sheet. h: the title's tag */
function feltAskHTML(at,h){
  const b=blocks()[at.b],x=feltFind(b,at.c,at.d)||{},start=feltStart(b,at.c,at.d),last=x.caffeine===undefined?lastCaffeine():undefined;
  const pick=(field,v,on,label,cls)=>`<button${cls?` class="${cls}"`:''} data-a="feltPick" ${feltIds(at)} data-f="${field}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  const half=(yes,label)=>pick('caffeine',yes?1:0,x.caffeine===yes,label,x.caffeine===yes?'on':last===yes?'flast':'');
  const note=(x.from?'Answered on your watch. ':'')+(last!==undefined?`Last time: ${last?'yes':'no'}. A tap answers.`
    :!start?'Started: not known.':`Started ${start}.`+(x.from?'':' mTOR saved the time.'));
  return `<${h}>${x.effort?effortSays(x.effort)+'.':'How hard was it?'}</${h}>
    <div class="fgrid" role="group" aria-label="How hard it was, 1 to 10">${[1,2,3,4,5,6,7,8,9,10].map(n=>pick('effort',n,x.effort===n,n,x.effort===n?'on':'')).join('')}</div>
    <div class="fwords mu"><span>1 to 3 easy</span><span>4 to 6 moderate</span><span>7 and 8 hard</span><span>9 and 10 all out</span></div>
    <div class="fcaf"><p class="mu" aria-hidden="true">Caffeine before this workout?</p><div class="seg" role="group" aria-label="Caffeine before this workout?">${half(false,'No')}${half(true,'Yes')}</div><p class="mu">${note}</p></div>`;
}
const feltCardHTML=at=>`<div class="card felt"><p class="micro">After lifting</p>${feltAskHTML(at,'h2')}</div>`;
/* a past answer, and the way to change it. A question with no answer says so: it is never "No" */
function feltShowHTML(at,cls){
  const b=blocks()[at.b],x=feltFind(b,at.c,at.d)||{},any=Object.keys(feltAnswers(x)).length;
  const row=(name,value,known)=>`<div class="rsum"><span>${name}</span>${known?`<b>${value}</b>`:`<span class="mu">${value}</span>`}</div>`;
  const start=feltStart(b,at.c,at.d);
  return `<div class="${cls} felt"><p class="micro">How it felt</p><h2>${x.effort?`Effort ${effortSays(x.effort)}.`:any?'Effort not answered.':'Not answered yet.'}</h2>`
    +row('Caffeine before',x.caffeine===undefined?'Not answered':x.caffeine?'Yes':'No',x.caffeine!==undefined)
    +row('Started',start||'Not known',start)
    +`<button class="btn sm" data-a="feltOpen" ${feltIds(at)}>${any?'Change':'Add'}</button></div>`;
}
/* the one row of a day with sets left */
function feltRowHTML(at){
  const x=feltAnswers(feltFind(blocks()[at.b],at.c,at.d)),any=Object.keys(x).length;
  const says=!any?'Answer when you stop, also with sets left':x.caffeine===undefined?'Caffeine: not answered':'Caffeine before: '+(x.caffeine?'yes':'no');
  return `<div class="card trlist felt-row"><button class="trrow" data-a="feltOpen" ${feltIds(at)}><span class="nm"><b>${x.effort?'Effort '+effortSays(x.effort):'How hard was it?'}</b><span class="mu">${says}</span></span>${NEXT}</button></div>`;
}
function feltSheet(){
  const at=ctx.felt,b=blocks()[at.b];
  // an Undo took the program or the last tick away: there is nothing left to ask about
  if(!b||!b.program.cycles[at.c]||!trDay(b,at.c,at.d)||!b.sets.some(x=>x.done&&x.cycle===at.c&&x.day===at.d))return closeSheet();
  const box=$('#feltsheet')&&$('.shb'),top=box?box.scrollTop:0;
  sheet('After lifting',`<div class="trs felt" id="feltsheet">${feltAskHTML(at,'h3')}</div>`,esc(trDay(b,at.c,at.d).name),true);
  if(box)$('.shb').scrollTop=top;
}

/* ---------- warm-ups ---------- */
/* the warm-up sets of a slot, from the program. Their loads come from what is typed today, else the target, else
   the last time. null when the program gives the slot none */
/* A warm-up set ticked or changed has a record in warmSets, under its exercise. A blank number follows the suggestion.
   A tick on the phone saves the numbers its boxes showed, marked filled with no time of their own: a number turned on
   the watch replaces them, also an older one, and unticking takes them away.
   The tick, the weight and the reps each keep when they were last changed, and in from the watch entry that did it, so
   the later of phone and watch wins for each. They are no working sets: nothing that counts sets reads them */
const WARM_AT={done:'at',weight:'weightAt',reps:'repsAt'};
const warmFind=(b,c,d,s,id,i)=>b.warmSets.find(x=>x.cycle===c&&x.day===d&&x.slot===s&&x.exercise===id&&x.set===i);
function warmDone(b,c,d,s,id,i){const x=warmFind(b,c,d,s,id,i);return x?x.done:!!(b.warmTicks[trKey(c,d,s)]||[])[i]}
function trWarmSet(b,c,d,s,id,i){ // the record, made when first needed
  let x=warmFind(b,c,d,s,id,i);
  if(!x)b.warmSets.push(x={cycle:c,day:d,slot:s,set:i,exercise:id,weight:null,reps:null,done:warmDone(b,c,d,s,id,i)});
  return x;
}
function warmPut(x,field,value,at,from){ // from: the watch entry. None when changed on the phone
  const by={...x.from};if(from)by[field]=from;else delete by[field];
  x[field]=value;x[WARM_AT[field]]=at;
  if(Object.keys(by).length)x.from=by;else delete x.from;
  typedOver(x,field);
  if(field==='done'&&!value)for(const f of Object.keys(x.filled||{})){x[f]=null;typedOver(x,f)}
}
function warmHere(d){const v=ui.tr,b=blocks()[v.b];return trWarmSet(b,v.c,v.d,+d.s,trSlot(b,v.c,v.d,+d.s).id,+d.i)} // on the day on screen
function warmTick(d){ // ticks or unticks it. A range of reps, or words, is not a number to save
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,+d.s),x=warmHere(d);
  warmPut(x,'done',!x.done,Date.now());
  const w=x.done&&trWarm(b,q,trLook(b,q)),set=w&&w.sets[+d.i];
  if(!set)return x;
  if(x.weight==null&&set.load!==null)fillIn(x,'weight',toKg(b.program.unit,set.load));
  if(x.reps==null&&isRepsNum(set.reps))fillIn(x,'reps',+set.reps);
  return x;
}
function trWarmSteps(b,c,d,q){ // how many warm-up sets the slot has, and their steps
  const w=b.program.warmup||{},r=q.slot.warmups,k=trKey(c,d,q.s);
  if(!r||!w.ramp)return null;
  const n=clamp(hasKey(b.warmCounts,k)?b.warmCounts[k]:r.usual,r.min,r.max),steps=w.ramp[n]||[];
  return steps.length||r.min<r.max?{n,steps,ticks:steps.map((_,i)=>warmDone(b,c,d,q.s,q.id,i))}:null;
}
function trWarm(b,q,{last,t},v=ui.tr){
  const w=b.program.warmup||{},r=q.slot.warmups,found=trWarmSteps(b,v.c,v.d,q);
  if(!found)return null;
  const {n,steps,ticks}=found;
  const max=a=>{const found=a.filter(x=>x!=null);return found.length?Math.max(...found):null};
  const base=max(q.logs.map(x=>x&&x.weight!=null?inUnit(b.program.unit,x.weight):null))??max(t.fill||[])??max(last&&t.kind!=='other'?last.sets.map(x=>x.load):[]);
  const load=percent=>{if(base===null)return null;const v=base*(percent/100),to=w.roundTo;return inStep(b.program.unit,to?Math.max(to,Math.round(v/to)*to):v)};
  return {n,min:r.min,max:r.max,base,ticks,sets:steps.map((x,i)=>({percent:x.percent,reps:x.reps,load:load(x.percent),own:warmFind(b,v.c,v.d,q.s,q.id,i)||{}}))};
}
/* the weight and reps boxes of warm-up set i. The suggestion stands in an empty one, so clearing it goes back to that */
function warmFields(b,q,x,i){
  const u=wUnit(),name=esc(q.ex.name),at=`data-s="${q.s}" data-i="${i}" autocomplete="off"`,load=x.load===null?'':shownLoad(b.program.unit,x.load);
  const reps=ui.focus&&!isRepsNum(x.reps)?'':esc(x.reps);
  return [`<input class="plan" id="ww-${q.s}-${i}" data-ww="weight" ${at} inputmode="decimal" aria-label="Weight in ${u}, ${name} warm-up set ${i+1}" placeholder="${load}" value="${x.own.weight==null?'':r2(toDisp(x.own.weight))}">`,
    `<input class="plan" id="wr-${q.s}-${i}" data-ww="reps" ${at} inputmode="numeric" aria-label="Reps, ${name} warm-up set ${i+1}" placeholder="${reps}" value="${x.own.reps==null?'':r2(x.own.reps)}">`];
}
const warmOwn=x=>['weight','reps'].some(f=>x[f]!=null&&!(x.filled||{})[f]); // a number of his own, not the suggestion
/* A range of reps, or words, is not a number to save. In focus mode an empty field shows only what a tick saves there:
   anything else from the plan is named under the set, and the field stays empty */
const isRepsNum=text=>/^\d+$/.test(text),isRepsSpan=text=>/^\d+(\s*[-–]\s*\d+)?$/.test(text);
/* what the boxes of a warm-up set cannot say: how heavy it is while there is no weight to work it out from, and reps
   that are more than a number */
const warmSays=(w,x)=>[w.base===null?x.percent+'% of your working weight':'',isRepsSpan(x.reps)?'':esc(x.reps)+' reps'].filter(Boolean).join(', ');
/* shown once a number was changed */
const warmBack=(b,q,x,i)=>`<button class="trlk" id="wb-${q.s}-${i}" data-a="trWarmPlan" data-s="${q.s}" data-i="${i}" aria-label="Use the suggestion, ${esc(q.ex.name)} warm-up set ${i+1}"${warmOwn(x.own)?'':' hidden'}>Use ${x.load===null?'':shownLoad(b.program.unit,x.load)+' '+wUnit()+' × '}${esc(x.reps)} reps</button>`;
/* a mark that is not pressed: done */
const DONE='<span class="trmark" role="img" aria-label="Done">✓</span>';
/* a 44 point circle that is pressed: dashed, or lime with a tick */
const trCircle=(on,attrs,label)=>`<button class="btn round tick${on?' on':''}" ${attrs} aria-pressed="${!!on}" aria-label="${label}">${on?'✓':''}</button>`;
/* the general warm-up, once a workout. It folds to one line when every step that is not optional is ticked.
   On a finished day it is a row of the Done list until tapped open */
function trGeneralNow(b){
  const v=ui.tr,list=(b.program.warmup||{}).general||[];
  if(!list.length)return null;
  const ticks=b.generalTicks[trKey(v.c,v.d)]||[],did=list.filter((_,i)=>ticks[i]).length,done=list.every((g,i)=>g.optional||ticks[i]);
  return {list,ticks,done,held:(ui.warm||{})[trKey(v.b,v.c,v.d)],line:`${did} of ${list.length} done`+(done&&did<list.length?', the rest is optional':'')};
}
const trGeneralRow=g=>`<button class="trrow fold" data-a="trGeneral" aria-expanded="false"><span class="nm"><b>General warm-up</b><span class="mu">${g.line}</span></span>${g.done?DONE:''}${NEXT}</button>`;
function trGeneralCard(g){
  return `<div class="card general trx"><h2><button class="fold" data-a="trGeneral" aria-expanded="true"><span>General warm-up<span class="mu">${g.line}</span></span>${NEXT}</button></h2>`
    +g.list.map((x,i)=>{const info=[x.amount,x.optional?'Optional':''].filter(Boolean).join(' · ');
      return `<div class="trline"><span class="trset"><span><b>${esc(x.text)}</b>${info?`<span class="mu">${esc(info)}</span>`:''}</span></span>${trCircle(g.ticks[i],`data-a="trGeneralTick" data-i="${i}"`,esc(x.text)+' done')}</div>`}).join('')+'</div>';
}
/* a typed weight or load step changes targets and warm-up loads: redraw only those, so the keyboard stays */
function trRefresh(){
  const v=ui.tr,b=blocks()[v.b];
  for(const q of trSlots(b,v.c,v.d)){
    if(q.skip)continue;
    const look=trLook(b,q),tg=$('#tg-'+q.s),tgs=$('#tgs-'+q.s),wu=$('#wu-'+q.s); // tg- in focus mode, tgs- in the sheet
    if(tg)tg.textContent=targetText(b,q,look.t,true);
    if(tgs)tgs.innerHTML=trTargetHTML(b,q,look.t);
    if(wu)wu.innerHTML=trWarmRows(b,q,look);
  }
}
const restText=n=>n<60?n+' sec':Math.floor(n/60)+(n%60?':'+z2(n%60):'')+' min';
const clock=n=>Math.floor(n/60)+':'+z2(n%60);

/* ---------- rest ---------- */
/* A rest time is in seconds: his own for the exercise (kept in the block), else the program's, else 90 */
const REST_MIN=15,REST_MAX=600,REST_STEP=15,REST_USUAL=90;
const restPlan=q=>q.ex.rest??q.slot.rest??REST_USUAL;
const restOf=(b,q)=>hasKey(b.rest,q.id)?b.rest[q.id]:restPlan(q);
const trRow=q=>[...Array(q.rows).keys()].find(i=>!(q.logs[i]&&q.logs[i].done)); // the first set not ticked
/* The set to do next in an exercise: a warm-up set until a working set is ticked, then the first not ticked. null when
   there is none. The card, the rest bar and the row in the sheet of the day all name this one */
function trTurn(b,c,d,q){
  const w=trWarmSteps(b,c,d,q),warm=w&&!q.done?w.ticks.indexOf(false):-1,set=trRow(q);
  return warm>=0?{warm:true,i:warm,of:w.ticks.length}:set===undefined?null:{warm:false,i:set,of:q.rows};
}
const trTurnName=t=>(t.warm?'warm-up ':'set ')+(t.i+1);
/* whose turn it is in one superset, or in an exercise on its own, as the watch picks it (next in WorkoutStore.swift): one
   with a warm-up set left, else the one with the fewest sets done, an added one too. s: the slot just done. A warm-up
   looks there first, and a tie in sets done goes to the one after it. undefined with no set left */
function trDue(b,c,d,group,s){
  const at=group.findIndex(x=>x.s===s),from=n=>group.slice(n).concat(group.slice(0,n)).filter(x=>!x.skip&&trRow(x)!==undefined);
  return from(Math.max(at,0)).find(x=>(trTurn(b,c,d,x)||{}).warm)||from(at+1).sort((x,y)=>x.done-y.done)[0];
}
/* where to go after a set in slot s: its superset, then those after it, then those before. With no s, where to start */
function trFollow(b,c,d,s,list=trSlots(b,c,d)){
  const units=trUnits(b,c,d),i=Math.max(0,units.findIndex(u=>u.includes(s)));
  for(const unit of units.slice(i).concat(units.slice(0,i))){
    const x=trDue(b,c,d,unit.map(n=>list.find(q=>q.s===n)),s);
    if(x)return x;
  }
  return null;
}
const trNextUp=(b,c,d,list)=>trFollow(b,c,d,undefined,list);
/* The running rest is kept apart from the data, so a backup or a restore never carries one. It is worked out from
   the clock time it ends, so it is right after a lock or a reload. It belongs to the set whose tick started it:
   once that set is not ticked, by Undo or otherwise, the rest is over and gone */
const REST_KEY=LS+'.rest';
let rest=null; // {b, c, d, s: slot, i: set, warm, ex, end: ms, rang}
function restLoad(){
  try{const r=JSON.parse(localStorage.getItem(REST_KEY));if(isObj(r)&&isKey(r.b)&&isKey(r.ex)&&[r.c,r.d,r.s,r.i].every(isIndex)&&isNum(r.end))return r}catch(e){}
  return null;
}
function restKeep(){try{if(rest)localStorage.setItem(REST_KEY,JSON.stringify(rest));else localStorage.removeItem(REST_KEY)}catch(e){}}
function restAt(){ // the block and slot of the rest, null when there is none left to show
  const r=rest,all=blocks();
  if(!r||!hasKey(all,r.b)||Date.now()-r.end>SAME_WORKOUT)return null;
  const b=all[r.b],day=b.program.cycles[r.c]&&trDay(b,r.c,r.d);
  if(!day||!day.slots[r.s])return null;
  const q=trSlot(b,r.c,r.d,r.s),ticked=r.warm?warmDone(b,r.c,r.d,r.s,r.ex,r.i):q.logs[r.i]&&q.logs[r.i].done;
  return q.id===r.ex&&ticked?{b,q}:null;
}
/* true when the superset partner follows set i of slot s with no rest between, as on the watch (restSeconds in Rest.swift):
   it has fewer sets done, counting this one, no warm-up set to do, and no other of the superset is further behind */
function trNoRest(b,c,d,s,i){
  const unit=trUnits(b,c,d).find(u=>u.includes(s)),at=unit.indexOf(s),q=trSlot(b,c,d,s),mine=q.done+(q.logs[i]&&q.logs[i].done?0:1);
  const others=unit.slice(at+1).concat(unit.slice(0,at)).map(n=>trSlot(b,c,d,n)).filter(x=>!x.skip&&trRow(x)!==undefined);
  const warm=x=>{const w=!x.done&&trWarmSteps(b,c,d,x);return !!w&&w.steps.some((_,n)=>!w.ticks[n])};
  const next=others.find(x=>x.done<mine);
  return !!next&&!others.some(x=>warm(x)||x.done<next.done);
}
/* the rest after ticking set i of slot s on the day on screen. A warm-up set rests only as the program says */
function restStart(s,i,warm){
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,s);let sec=restOf(b,q);
  if(warm){
    const w=trWarmSteps(b,v.c,v.d,q),times=(b.program.warmup||{}).rest||{};
    sec=w&&w.steps.some((_,n)=>!w.ticks[n])?times.between:times.last;
    if(!sec){rest=null;restKeep();return} // no rest here, so an older one is over too, as on the watch
  }else if(trNoRest(b,v.c,v.d,s,i)){rest=null;restKeep();return} // the partner's set comes now, so an older rest is over too
  rest={b:v.b,c:v.c,d:v.d,s,i,warm:!!warm,ex:q.id,end:Date.now()+sec*1000,rang:false};restKeep();
  noWake=false;unlockAudio();
}
/* a tick or an untick that starts or stops a rest: its Undo puts the earlier one back. It ends at a clock time, so it is still right */
function undoableRest(msg,change,open){
  const held=rest&&{...rest},at=ui.focus&&ui.focus.s,back=keep();change();save();render();
  const moved=JSON.stringify(rest)!==JSON.stringify(held); // a rest this did not touch stays as it is by then
  const undo=moved?()=>{rest=held;restKeep();back()}:back;
  // focus mode goes back to the exercise of that set, and the Train screen opens the card that was open
  done(msg,ui.focus?()=>{if(ui.focus){ui.focus.s=at;ui.set=null}undo()}:open===undefined?undo:()=>{if(ui.tr)trPin(open);undo()});
}
function restNext({b}){ // what comes after this rest: the slot, and the line that names it
  const x=trFollow(b,rest.c,rest.d,rest.s);
  if(!x)return {line:'Every exercise on this day is done.'};
  const t=trTurn(b,rest.c,rest.d,x);
  return {s:x.s,i:t.i,warm:t.warm,line:`Next: ${x.ex.name}, ${trTurnName(t)}`};
}
const put=(sel,text)=>{const el=$(sel);if(el.textContent!==text)el.textContent=text};
function restPaint(){
  if(unopened)return; // the program is not loaded, so a running rest is not over
  const at=restAt();
  if(!at&&rest){rest=null;restKeep()}
  document.body.classList.toggle('resting',!!at);
  restWake();
  if(!at)return;
  const left=Math.ceil((rest.end-Date.now())/1000),over=left<=0;
  if(over&&!rest.rang&&!document.hidden){rest.rang=true;restKeep();if(left>-30)restSound()} // not for one long gone
  const next=restNext(at);
  $('#rest').classList.toggle('over',over);
  const time=over?clock(-left)+' ago':clock(left);
  put('#rtime',time);
  put('#rleft',over?time:time+' left'); // for VoiceOver: the button's name stands in for all it shows
  put('#rlabel',over?'Rest over':'Rest');
  put('#rnext',next.line);
  put('#rsaid',over?'Rest over':'Rest'); // beside the button: VoiceOver reads no status inside one
  $('#rgo').setAttribute('aria-label',next.line); // its name must not change as the time runs
  $('#rless').disabled=over;$('#rgo').disabled=next.s===undefined;
}
/* a short sound at the end. A phone lets a page make one only after a tap has opened the audio */
let audio=null;
function unlockAudio(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!audio&&Audio)audio=new Audio();
    if(audio&&audio.state!=='running')Promise.resolve(audio.resume()).catch(()=>{});
  }catch(e){}
}
function restSound(){
  try{
    if(audio)[[660,0],[990,.2]].forEach(([hz,at])=>{
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+at;
      o.frequency.value=hz;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);
      o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.2);
    });
    if(navigator.vibrate)navigator.vibrate([150,100,150]);
  }catch(e){}
}
/* the screen stays on while a rest runs, where the phone allows it. It lets go when the app is hidden */
let wake=null,waking=false,noWake=false;
function restWake(){
  const want=!!rest&&Date.now()<rest.end&&!document.hidden;
  if(want&&!wake&&!waking&&!noWake&&navigator.wakeLock){
    waking=true;
    navigator.wakeLock.request('screen').then(w=>{
      waking=false;wake=w;w.addEventListener('release',()=>{if(wake===w)wake=null});restWake();
    },()=>{waking=false;noWake=true});
  }else if(!want&&wake){const w=wake;wake=null;Promise.resolve(w.release()).catch(()=>{})}
}
/* a note on the card it belongs to. A tap opens it where it is typed */
function noteHTML(q){
  const n=noteOf(q.id);
  return n?`<button class="mynote" data-a="trSheet" data-s="${q.s}" data-note="1">${PEN}<span><b>Your note.</b> ${esc(n)}</span></button>`:'';
}
function trPause(b,q){const own=b.rest[q.id]||q.ex.rest;return own?restText(own):q.slot.restText||(q.slot.rest?restText(q.slot.rest):'')}
/* focus mode: the day on screen, one exercise at a time, in the order it is done. ui.focus.s is its slot */
function vFocus(){
  const v=ui.tr,b=blocks()[v.b],list=trSlots(b,v.c,v.d);
  const at=Math.max(0,list.findIndex(x=>x.s===ui.focus.s)),q=list[at];ui.focus.s=q.s;
  const todo=list.filter(x=>!x.skip),over=todo.length>0&&!trNextUp(b,v.c,v.d,list);
  const through=q.skip||trRow(q)===undefined; // no set left to do here, so Next is the next step
  const step=(n,label,pri,can)=>`<button class="btn${pri?' pri':''}" data-a="focusStep" data-n="${n}"${can?'':' disabled'}>${label}</button>`;
  return `<div class="focus"><div class="fhead"><div class="micro">${esc(trDay(b,v.c,v.d).name)} · ${at+1} of ${list.length}</div><button class="btn sm${over?' pri':''}" data-a="focusOff">Close</button></div>`
    // a finished workout has its fibres across the top, every one striped, where the dots for the exercises were
    +(over?`<p class="fsets">${fibres(list).filter(Boolean).length} of ${fibres(list).length} sets done.</p>${fibHTML(fibres(list))}${trDoneCell(b,v,list,' role="status"')}`
      :`<div class="fdots" aria-hidden="true">${list.map(x=>`<i class="${x.s===q.s?'on':x.skip||trRow(x)===undefined?'done':''}"></i>`).join('')}</div>`)
    // under the done cell, today only. With sets left there is only the next set to do
    +`<div class="trn">${over&&feltKind(b,v.c,v.d,list)==='ask'?feltCardHTML(v):''}${trCard(b,list,q)}</div>`
    +`<div class="fnav"><div>${step(-1,'Previous',false,at>0)}${step(1,'Next',!over&&through,at<list.length-1)}</div></div></div>`;
}
function focusTo(s){ui.focus.s=s;ui.set=null;render();window.scrollTo(0,0)}
function focusStep(n){ // to the exercise before or after, none past either end
  const v=ui.tr,list=trSlots(blocks()[v.b],v.c,v.d),to=list[list.findIndex(x=>x.s===ui.focus.s)+n];
  if(to)focusTo(to.s);
}

/* ---------- the Train screen ---------- */
/* One exercise is open: the one tapped (ui.ex), else the one whose turn it is. The others are a line each. In the
   open one only the set to do now, a warm-up set too, has the two fields and the button (trNowSet). Every other set
   is a line with its tick. Drawn in docs/design/dec29-calmer/ */
const DOTS='<svg class="dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';
const PEN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/></svg>';
const trHere=()=>trKey(ui.tr.b,ui.tr.c,ui.tr.d);
const trPin=s=>{ui.ex={k:trHere(),s};ui.set=null};
/* null on a finished day with nothing tapped */
const trOpenOne=list=>ui.ex&&ui.ex.k===trHere()&&list.find(q=>q.s===ui.ex.s)||trNextUp(blocks()[ui.tr.b],ui.tr.c,ui.tr.d,list)||null;
const trPartners=(b,list,s)=>trUnits(b,ui.tr.c,ui.tr.d).find(u=>u.includes(s)).filter(n=>n!==s).map(n=>list.find(x=>x.s===n).ex.name);
/* the load a tick would put in set i, as shown */
function trPlanLoad(b,look,i){
  const load=trFill(look.t,i)??trWas(look,i).load;
  return load==null?null:shownLoad(b.program.unit,load);
}
const trPlanReps=(b,q,look,i)=>trReps(b,q,look.t,trWas(look,i),i)??((q.slot.setReps||[])[i]||q.slot.reps);
/* sets in words: "45 lb × 7, 7 and 6 reps". load gives each set's as shown, or null for none */
function trSetWords(sets,load){
  const reps=x=>x.reps??'?',first=load(sets[0]);
  if(sets.every(x=>load(x)===null))return andList(sets.map(reps))+' reps';
  if(sets.every(x=>load(x)===first))return first+' × '+andList(sets.map(reps))+' reps';
  return andList(sets.map(x=>(load(x)===null?'':load(x)+' × ')+reps(x)));
}
const trBare=sets=>sets.every(x=>x.load==null&&x.reps==null);
const trLastLoad=b=>x=>x.load==null?null:shownLoad(b.program.unit,x.load)+' '+wUnit();
function trLastShort(b,last){
  const sets=last.sets.filter(x=>x.logged);
  return 'Last time: '+(trBare(sets)?'sets ticked, nothing typed':sets.every(x=>x.load===sets[0].load)&&sets[0].load!=null
    ?trLastLoad(b)(sets[0])+', '+andList(sets.map(x=>x.reps??'?'))+' reps':trSetWords(sets,trLastLoad(b)));
}
/* the same, with where it comes from, for How to do it */
function trLastFull(b,last){
  const sets=last.sets.filter(x=>x.logged),what=trBare(sets)?'sets ticked, nothing typed':trSetWords(sets,trLastLoad(b));
  const from=last.cycle!=null?'Cycle '+(last.cycle+1)+(last.date?', '+niceDate(last.date):''):last.label;
  return (from?from+': ':'')+what;
}
/* the plan in words: "3 sets of 7 to 11 reps, effort 8 of 10, rest 1:45 min" */
function trPlanWords(b,q){
  const span=t=>String(t).replace(/(\d)\s*[-–]\s*(\d)/g,'$1 to $2'),e=q.slot.effort,pause=trPause(b,q);
  return [plural(q.need,'set')+' of '+span(q.slot.reps)+' reps',e?'effort '+(/^\d+(\s*[-–]\s*\d+)?$/.test(e)?span(e)+' of 10':e):'',pause?'rest '+pause:''].filter(Boolean).join(', ');
}
function trTargetHTML(b,q,t){
  const text=targetText(b,q,t).replace(/^Target: /,''),empty=[...Array(q.rows).keys()].some(i=>{const x=q.logs[i];return !(x&&(x.done||x.weight!=null))});
  return `<p>${esc(text[0].toUpperCase()+text.slice(1))}</p>`+(t.fill&&t.fill.some(n=>n!=null)?`<button class="btn" data-a="trUse" data-s="${q.s}"${empty?'':' disabled'}>Use target</button>`:'');
}
/* a weight or reps as a set line shows it */
const trAmt=(load,reps)=>[load===null?'':`<b>${load}</b> <span class="u">${wUnit()}</span>`,reps==null?'':`<b>${esc(reps)}</b> <span class="u">reps</span>`].filter(Boolean).join('<span class="t">×</span>');
/* Which set of the open exercise has the fields: the next to do (trTurn), else the one whose line was tapped. While
   a done one is open to be corrected (fix), none is to do now, so no lime button shows */
function trNowSet(b,q){
  const w=trWarmSteps(b,ui.tr.c,ui.tr.d,q),ticks=w?w.ticks:[],turn=trTurn(b,ui.tr.c,ui.tr.d,q);
  const t=ui.set&&ui.set.k===trHere()&&ui.set.s===q.s&&ui.set.i<(ui.set.warm?ticks.length:q.rows)?{warm:!!ui.set.warm,i:ui.set.i}:null;
  const fix=!!t&&(t.warm?ticks[t.i]:!!(q.logs[t.i]&&q.logs[t.i].done));
  return {turn,fix:fix?t:null,now:fix?null:t||turn};
}
const trSame=(x,warm,i)=>!!x&&x.warm===warm&&x.i===i;
/* the set with the fields, to do now: the lime button ticks it */
const trNowHTML=(title,aside,fields,tick,says,what)=>`<div class="trnow"><div class="trhead"><span><b>${title}, now</b>${aside.mu}</span>${aside.link}</div>${fields}<button class="btn pri full trgo" ${tick} aria-label="${says}, ${what}">${says}</button></div>`;
/* a done set with the fields, to be corrected */
const trFixHTML=(title,aside,fields,tick,what)=>`<div class="trnow"><div class="trhead"><span><b>${title}, done</b>${aside.mu}</span>${aside.link}${DONE}</div>${fields}<div class="trpair"><button class="btn" data-a="trSetClose" aria-label="Save, ${what}">Save</button><button class="btn" ${tick} aria-label="Mark not done, ${what}">Mark not done</button></div></div>`;
/* a set without the fields: a line that moves them there, and its tick */
const trSetLine=(done,at,name,mu,amount,tick)=>`<div class="trline${done?'':' todo'}"><button class="trset" data-a="trSetOpen" ${at}>${mu?`<span><b>${name}</b>${mu}</span>`:`<b>${name}</b>`}<span class="amt">${amount}</span></button>${tick}</div>`;
/* focus mode names the two fields once, above them. The card has the units beside them */
const trInputs=(weight,reps)=>ui.focus?`<div class="sethead" aria-hidden="true"><span class="micro">Weight (${wUnit()})</span><span class="micro">Reps</span></div><div class="trin">${weight}${reps}</div>`
  :`<div class="trin">${weight}
    <span class="u">${wUnit()}</span><span class="x" aria-hidden="true">×</span>
    ${reps}<span class="u">reps</span></div>`;
const trPlanned=text=>`<span class="mu">Planned: ${esc(text)}${isRepsSpan(text)?' reps':''}</span>`;
/* the exercise's own warm-up sets, before set 1 */
function trWarmRows(b,q,look){
  const w=trWarm(b,q,look);if(!w)return '';
  const {s}=q,name=esc(q.ex.name),{turn,fix,now}=trNowSet(b,q);
  return w.sets.map((x,i)=>{
    const done=w.ticks[i],title='Warm-up '+(i+1),what=`${name} warm-up set ${i+1}`,at=`data-s="${s}" data-i="${i}"`,tick=`data-a="trWarmTick" ${at}`;
    const says=warmSays(w,x),mu=says?`<span class="mu">${says}</span>`:'';
    // beside its fields, focus mode also names a range: the reps field is empty there
    const range=ui.focus&&isRepsSpan(x.reps)&&!isRepsNum(x.reps)?trPlanned(x.reps):'',aside={mu:mu+range,link:warmBack(b,q,x,i)};
    if(trSame(now,true,i))return trNowHTML(title,aside,trInputs(...warmFields(b,q,x,i)),tick,'Done',what);
    if(trSame(fix,true,i))return trFixHTML(title,aside,trInputs(...warmFields(b,q,x,i)),tick,what);
    const load=x.own.weight!=null?r2(toDisp(x.own.weight)):x.load===null?null:shownLoad(b.program.unit,x.load);
    const reps=x.own.reps??(isRepsSpan(x.reps)?x.reps:null); // other words are under the name
    return trSetLine(done,at+' data-warm="1"',title+(fix&&trSame(turn,true,i)?', next':''),mu,trAmt(load,reps),trCircle(done,tick,what+' done'));
  }).join('')+(w.base===null&&w.sets.length?'<p class="mu">Type a weight for set 1 to see the warm-up weights.</p>':'');
}
function trSetsHTML(b,q,look){
  const {s,slot,ex,logs,rows}=q,name=esc(ex.name),u=wUnit(),{turn,fix,now}=trNowSet(b,q);
  const done=i=>!!(logs[i]&&logs[i].done),at=i=>`data-s="${s}" data-i="${i}"`;
  const planText=i=>(slot.setReps||[])[i]||slot.reps,saves=i=>trReps(b,q,look.t,trWas(look,i),i); // saves: the reps a tick puts in
  const fields=i=>{
    const x=logs[i]||{},load=done(i)?null:trPlanLoad(b,look,i),reps=done(i)?null:saves(i);
    return trInputs(`<input class="${load===null?'':'plan'}" id="w-${s}-${i}" data-tw="weight" ${at(i)} inputmode="decimal" autocomplete="off" aria-label="Weight in ${u}, ${name} set ${i+1}" placeholder="${load??''}" value="${x.weight==null?'':r2(toDisp(x.weight))}">`,
      `<input class="${reps===null?'':'plan'}" id="r-${s}-${i}" data-tw="reps" ${at(i)} inputmode="numeric" autocomplete="off" aria-label="Reps, ${name} set ${i+1}" placeholder="${esc(done(i)||ui.focus&&reps===null?'':reps??planText(i))}" value="${x.reps==null?'':r2(x.reps)}">`);
  };
  const amount=i=>{
    const x=logs[i]||{};
    return trAmt(x.weight!=null?r2(toDisp(x.weight)):done(i)?null:trPlanLoad(b,look,i),done(i)?x.reps:x.reps??trPlanReps(b,q,look,i));
  };
  return [...Array(rows).keys()].map(i=>{
    const tick=`data-a="trTick" ${at(i)}`,what=`${name} set ${i+1}`;
    const aside={mu:ui.focus&&!done(i)&&saves(i)===null?trPlanned(planText(i)):'',link:''};
    if(trSame(now,false,i))return trNowHTML('Set '+(i+1),aside,fields(i),tick,trNoRest(b,ui.tr.c,ui.tr.d,s,i)?'Done':'Done, start rest',what);
    if(trSame(fix,false,i))return trFixHTML('Set '+(i+1),aside,fields(i),tick,what);
    return trSetLine(done(i),at(i),`Set ${i+1}${fix&&trSame(turn,false,i)?', next':''}`,'',amount(i),trCircle(done(i),tick,what+' done'));
  }).join('');
}
/* a technique's name, in bold, when its text starts with one */
function trTechnique(t){
  const m=t.match(/^([^.:]{1,40}[.:])(\s[\s\S]*)?$/);
  return m?`<b>${esc(m[1])}</b>${esc(m[2]||'')}`:esc(t);
}
/* the open exercise, on Train and in focus mode. There it is the screen: the name is the title, and the target stands
   under last time. Beside Tor, where nothing but last time is there, the target joins it (dec31-after-the-week, fix 3) */
function trCard(b,list,q){
  const {s,slot,ex}=q,name=esc(ex.name),partners=trPartners(b,list,s),h=ui.focus?'h1':'h2',cls=ui.focus?'ex trx':'card ex trx';
  const head=`<div class="exhead"><${h}>${name}</${h}><button class="btn round" data-a="trSheet" data-s="${s}" aria-label="More for ${name}">${DOTS}</button></div>`;
  if(q.skip)return `<div class="${cls}" id="ex-${s}">${head}<p>${q.done?`Skipped today, after ${plural(q.done,'set')}.`:'Skipped today. Its sets do not count.'}</p><button class="btn full" data-a="trBack" data-s="${s}">Bring back</button></div>`;
  const look=trLook(b,q),tile=torTile(b,q),aim=ui.focus?targetText(b,q,look.t,true):'',target=ui.focus?`<p id="tg-${s}">${esc(aim)}</p>`:'';
  // what stands between the name and the sets. Tor's tile, where there is one, stands beside it
  const notes=`${slot.flag?`<p><span class="chip sun">${esc(slot.flag)}</span></p>`:''}${noteHTML(q)}
  ${q.id!==slot.exercise?`<p><b>Swapped in</b> for ${esc(b.program.exercises[slot.exercise].name)}, this workout only. <button class="trlk" data-a="trOriginal" data-s="${s}">Use original</button></p>`:''}
  ${partners.length?`<p><b>Superset</b> with ${esc(andList(partners))}. They take turns.</p>`:''}${slot.technique?`<p>${trTechnique(slot.technique)}</p>`:''}`.trim();
  // focus mode's target says "No history yet." itself, so last time is not there to say it again
  const last=aim.startsWith('No history yet.')?'':`<p class="mu">${esc(look.last?trLastShort(b,look.last):'Last time: none yet')}</p>`;
  const beside=!!tile&&!notes,about=notes+last+(beside?target:'');
  return `<div class="${cls}" id="ex-${s}">${head}
  ${tile?`<div class="torrow"><div class="tortext">${about}</div>${tile}</div>`:about}
  ${beside?'':target}
  <div class="trsets"><div class="trwu" id="wu-${s}">${trWarmRows(b,q,look)}</div>${trSetsHTML(b,q,look)}</div></div>`;
}
/* an exercise still to come, as one line */
function trLine(b,list,q){
  const partners=trPartners(b,list,q.s);let sub;
  if(partners.length)sub='Superset with '+andList(partners);
  else if(q.done)sub=q.done+' of '+plural(q.rows,'set')+' done';
  else{
    const look=trLook(b,q),load=trPlanLoad(b,look,0);
    sub=plural(q.need,'set')+' of '+(q.slot.setReps?q.slot.reps:trPlanReps(b,q,look,0))+(load===null?'':', '+load+' '+wUnit());
  }
  return `<button class="trrow" data-a="trOpenEx" data-s="${q.s}"><span class="nm"><b>${esc(q.ex.name)}</b><span class="mu">${esc(sub)}</span></span>${NEXT}</button>`;
}
/* a finished or skipped exercise, as one line of the Done list. A tap opens it again */
function trDoneLine(q){
  const sets=q.logs.filter(x=>x&&x.done),load=x=>x.weight==null?null:r2(toDisp(x.weight))+' '+wUnit();
  const sub=q.skip?(q.done?plural(q.done,'set')+' done':'Not done today')
    :sets.every(x=>x.weight==null&&x.reps==null)?plural(sets.length,'set')+' done':plural(sets.length,'set')+': '+trSetWords(sets,load);
  return `<button class="trrow" data-a="trOpenEx" data-s="${q.s}"><span class="nm"><b>${esc(q.ex.name)}</b><span class="mu">${esc(sub)}</span></span>${q.skip?'<span class="chip">Skipped</span>':DONE}${NEXT}</button>`;
}
const trListHTML=(title,rows)=>rows.length?`<div><h2>${title}</h2><div class="card trlist">${rows.join('')}</div></div>`:'';
/* filled where the screen has no other filled button */
const trStartHTML=(id,filled)=>`<button class="btn${filled?' pri':''} full" data-a="trStartBlock" data-id="${esc(id)}">Start ${esc(blocks()[id].program.name)}</button>`;
const trDaySays=(b,x,c)=>`Day ${x.d+1}, ${esc(trDay(b,x.c,x.d).name)}${x.c===c?'':', in cycle '+(x.c+1)}`; // c: the cycle that needs no saying
/* a finished workout, on Train and in focus mode (docs/look.md, "Workout done"): the day, what was done, and the drawing
   of a workout done in mTOR (workoutIcon), as the watch's Done page has it */
function trDoneCell(b,v,list,attrs=''){
  const t=b.times[trKey(v.c,v.d)],min=t?Math.round((t.end-t.start)/6e4):0;
  return `<div class="fdone"${attrs}><div><div><h2>${esc(trDay(b,v.c,v.d).name)} done</h2><p class="ans">${plural(trTicked(list),'set')}${min?' · '+plural(min,'minute'):''}</p></div>${workoutBadge('weights')}</div></div>`;
}
/* every set of a finished day is in: what was done, and the way to the next day or block */
function trDoneCard(b,v,list){
  const after=trAfter(b,v),id=trNextBlock(b,v),to=id&&blocks()[id];
  return `<div class="card trx trdone" role="status">${trDoneCell(b,v,list)}`
    +(to?trStartHTML(id,true)+`<p class="mu mid">It starts with ${trDaySays(to,trStart(to),0)}.</p>`:'')
    +(after?`<button class="btn${to?'':' pri'} full" data-a="trNext">Open the next day</button><p class="mu mid">Next is ${trDaySays(b,after,v.c)}.</p>`:'')+'</div>';
}
function vTrain(){
  const v=trNow();
  if(!v)ui.focus=null;
  else if(ui.focus)return vFocus();
  if(!v)return `<div class="top"><div><h1>Train</h1></div></div><div class="card none"><div class="petri sleeps" aria-hidden="true"><div>${tor('asleep')}</div></div><div><h2 id="leadp">No training program yet.</h2><p>mTOR does not make programs. It reads one from a .json file: a set number of weeks with your days, exercises and sets. Save the file to Files on this iPhone, then tap Load program file.</p></div><button class="btn pri" data-a="loadProgram">Load program file</button></div><input type="file" id="progfile" accept="application/json,.json" style="display:none">`;
  const b=blocks()[v.b],p=b.program,cy=p.cycles[v.c],day=trDay(b,v.c,v.d),list=trSlots(b,v.c,v.d);
  const todo=list.filter(x=>!x.skip),nx=trNextUp(b,v.c,v.d,list),open=trOpenOne(list),over=todo.length>0&&!nx;
  const fib=fibres(list),saved=!over&&trSaved(b,v.c,v.d);
  const first=list.flatMap(q=>q.logs.filter(x=>x&&x.done&&x.date).map(x=>x.date)).sort()[0];
  // ticked sets no card shows: the program has changed since, and they stay under the names they were logged with
  const was=b.sets.filter(x=>x.done&&x.cycle===v.c&&x.day===v.d&&!list.some(q=>q.s===x.slot&&q.id===x.exercise));
  const old=x=>`<div class="trrow"><span class="nm"><b>${esc(x.name)}</b></span><span class="amt">${trAmt(x.weight==null?null:r2(toDisp(x.weight)),x.reps)||'Done'}</span></div>`;
  const sub=!todo.length?'Every exercise on this day is skipped.'
    :fib.filter(Boolean).length+' of '+fib.length+' sets done'+(!over&&first&&first!==today()?'. Started '+niceDate(first)+'.':saved?'.':'')+(saved?' Saved on your watch.':'');
  const others=list.filter(q=>q!==open),next=others.filter(q=>!q.skip&&trRow(q)!==undefined);
  const done=others.filter(q=>!next.includes(q)).map(trDoneLine),g=trGeneralNow(b);
  const gCard=g&&(g.held??(!g.done&&!over));
  const start=!todo.length||saved?trNextBlock(b,v):null; // no done card here: all skipped, or saved on the watch
  if(g&&over&&!gCard)done.unshift(trGeneralRow(g));
  const at={b:v.b,c:v.c,d:v.d},felt=feltKind(b,v.c,v.d,list);
  const main=(felt==='ask'?feltCardHTML(at):felt==='show'?feltShowHTML(at,'card'):'')
    +(over?trDoneCard(b,v,list)+(cy.note?`<div class="card trx"><b>Cycle ${v.c+1} of ${p.cycles.length}${cy.name?', '+esc(cy.name):''}</b><p>${esc(cy.note)}</p></div>`:''):'')
    +(start?trStartHTML(start,!todo.length):'')
    +(!todo.length&&trAfter(b,v)?`<button class="btn${start?'':' pri'} full" data-a="trNext">Open the next day</button>`:'')
    +(!g?'':gCard?trGeneralCard(g):over?'':`<div class="card trlist general">${trGeneralRow(g)}</div>`)
    +(open?trCard(b,list,open):'')
    +(felt==='row'?feltRowHTML(at):'');
  const side=trListHTML('Next',next.map(q=>trLine(b,list,q)))
    +trListHTML('Done',done)
    +(was.length?`<div><h2>Logged before the plan changed</h2><p class="mu">The program changed. These sets keep their old name.</p><div class="card trlist">${was.map(old).join('')}</div></div>`:'');
  return `<div class="trn broad"><div class="trtop"><div><h1>${esc(day.name)}</h1><p class="mu" id="trsub">${sub}</p>${v.b===S.training.current?'':'<p><span class="chip">Not current</span></p>'}</div><button class="btn round" data-a="trDaySheet" aria-label="Day, focus and program guide">${DOTS}</button></div>`
    +fibHTML(fib)
    +(main?`<div class="trmain">${main}</div>`:'')+(side?`<div class="trside">${side}</div>`:'')+'</div>';
}
/* the dots at the top: focus mode, the program guide, and which day is on screen */
function trDaySheet(){
  const v=ui.tr,b=blocks()[v.b],p=b.program,cy=p.cycles[v.c],day=trDay(b,v.c,v.d),list=trSlots(b,v.c,v.d),ids=Object.keys(blocks());
  const nx=trNextUp(b,v.c,v.d,list),turn=nx&&trTurn(b,v.c,v.d,nx);
  const row=(label,attrs,sub,right=NEXT)=>`<button class="trrow" ${attrs}><span class="nm"><b>${label}</b>${sub?`<span class="mu">${sub}</span>`:''}</span>${right}</button>`;
  const dayRow=(x,d)=>{
    const l=trSlots(b,v.c,d),todo=l.filter(q=>!q.skip),all=todo.reduce((n,q)=>n+q.rows,0),did=todo.reduce((n,q)=>n+q.done,0),full=todo.length>0&&!trNextUp(b,v.c,d,l),saved=trSaved(b,v.c,d),on=d===v.d;
    const line='Day '+(d+1)+' · '+(!todo.length?'Skipped':full?'Done':saved?'Done, '+did+' of '+all+' sets':did?did+' of '+all+' sets done':plural(all,'set'));
    return row(esc(x.name),`data-a="trPick" data-d="${d}" aria-pressed="${on}"`,line,on?'<span class="chip vt">Open now</span>':full||saved?DONE:NEXT);
  };
  const arrow=(n,label,flip)=>`<button class="btn round${flip?' flip':''}" data-a="trCycle" data-n="${n}" aria-label="${label}"${p.cycles[v.c+n]?'':' disabled'}>${NEXT}</button>`;
  const radio=id=>{const x=blocks()[id],on=id===v.b,now=id===S.training.current,last=!now&&trOver(x)&&x.sets.filter(y=>y.done&&y.date).map(y=>y.date).sort().pop();
    return `<button class="trrow" data-a="trBlock" data-id="${esc(id)}" role="radio" aria-checked="${on}"><span class="radio${on?' on':''}" aria-hidden="true"></span><span class="nm"><b>${esc(x.program.name)}</b>${now||last?`<span class="mu">${now?'Current':'Finished '+shortDate(last)}</span>`:''}</span></button>`};
  sheet(day.name,`<div class="trs" id="trday"><p class="mu">${esc(p.name)}${v.b===S.training.current?'':' <span class="chip">Not current</span>'}</p><div class="card trlist">`
    +row('Focus','data-a="focusOn"','One exercise fills the screen')
    +(nx?row('Go to next set',`data-a="trGo" data-s="${nx.s}"`,`${esc(nx.ex.name)}, ${trTurnName(turn)} of ${turn.of}`):'')
    +(p.guide?row('Program guide','data-a="trGuide"'):'')+'</div>'
    +`<h3>Cycle and day</h3><div class="trcyc">${arrow(-1,'Previous cycle',true)}<div><b>Cycle ${v.c+1} of ${p.cycles.length}</b><p class="mu">${esc([cy.name,cy.phase,trHolds(b,v.c,v.d)?'Loads stay':''].filter(Boolean).join(' · '))}</p></div>${arrow(1,'Next cycle')}</div>`
    +(cy.note?`<p class="mu">${esc(cy.note)}</p>`:'')
    +`<div class="card trlist">${p.plans[cy.plan].map(dayRow).join('')}</div>`
    +(ids.length>1?`<div class="card trlist">${row('Training block',`data-a="trBlocks" aria-expanded="${!!ctx.blocks}"`,'',`<span class="mu">${esc(p.name)}</span>${NEXT}`)}${ctx.blocks?`<div role="radiogroup" aria-label="Training block">${ids.map(radio).join('')}</div>`:''}</div>`:'')
    +(b.order[trKey(v.c,v.d)]?`<div class="card trlist">${row('Reset order','data-a="trOrderReset"','Back to the program’s order')}</div>`:'')
    +'</div>','',true);
}
/* the dots on an exercise: its note, then what is rarely pressed. panel: 'warm', 'rest', 'move' or 'how', opened in place */
function trExSheet(s,panel){
  const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,s),swapped=q.id!==q.slot.exercise;
  const units=trUnits(b,v.c,v.d),i=units.findIndex(x=>x.includes(s));
  ctx.tr={s,panel};
  const row=(label,attrs,right='')=>`<button class="trrow" ${attrs} data-s="${s}"><span class="nm"><b>${label}</b></span>${right}${NEXT}</button>`;
  const fold=(p,label,body,right='')=>row(label,`data-a="trPanel" data-p="${p}" aria-expanded="${panel===p}"`,panel===p?'':right)+(panel===p?`<div class="trpanel">${body()}</div>`:'');
  const rest=()=>{const n=restOf(b,q),name=esc(q.ex.name);
    const step=(d,label,sign,can)=>`<button class="btn round" data-a="trRest" data-s="${s}" data-n="${d}" aria-label="${label}, ${name}"${can?'':' disabled'}>${sign}</button>`;
    return `<div class="trrest">${step(-REST_STEP,'Shorter rest time','−',n>REST_MIN)}<div class="trbig"><b>${clock(n)}</b> <span class="u">min</span></div>${step(REST_STEP,'Longer rest time','+',n<REST_MAX)}</div>`
      +(hasKey(b.rest,q.id)?`<div class="trsays"><span class="mu">The program says ${restText(restPlan(q))}.</span><button class="btn" data-a="trRestPlan" data-s="${s}">Use program time</button></div>`:'')};
  const wu=trWarmSteps(b,v.c,v.d,q),range=q.slot.warmups;
  const warm=()=>{const name=esc(q.ex.name);
    const step=(d,label,sign,can)=>`<button class="btn round" data-a="trWarmN" data-s="${s}" data-n="${d}" aria-label="${label}, ${name}"${can?'':' disabled'}>${sign}</button>`;
    return `<div class="trrest">${step(-1,'Fewer warm-up sets','−',wu.n>range.min)}<div class="trbig"><b>${wu.n}</b> <span class="u">${wu.n===1?'set':'sets'}</span></div>${step(1,'More warm-up sets','+',wu.n<range.max)}</div>`};
  const arrow=(n,label,sign,can)=>`<button class="btn" data-a="trMove" data-s="${s}" data-n="${n}"${can?'':' disabled'}><span aria-hidden="true">${sign}&nbsp;</span>${label}</button>`;
  const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
  const move=()=>`<div class="trpair">${arrow(-1,'Move up','↑',i>0)}${arrow(1,'Move down','↓',i<units.length-1)}</div><p class="mu">It is ${nth(i+1)} of ${units.length} today.</p>`;
  const how=()=>{
    const look=trLook(b,q),part=(k,x)=>`<div class="trkv"><b>${k}</b><div>${x}</div></div>`,unit=b.program.unit,step=q.slot.step;
    const usual=step?r2(toDisp(toKg(unit,step))):null,own=step&&hasKey(b.steps,q.id)?r2(toDisp(b.steps[q.id])):usual;
    return part('The plan',esc(trPlanWords(b,q)))
      +(look.last?part('Last time',esc(trLastFull(b,look.last))):'')
      +part('Target',`<div id="tgs-${s}">${trTargetHTML(b,q,look.t)}</div>`)
      +(q.ex.cue?part('Cue',esc(q.ex.cue)):'')
      +(q.slot.note?part('For this day',esc(q.slot.note)):'')
      +part('How to progress',esc(b.program.rules[q.slot.rule].text))
      +(step?part('Load step',`<label class="trstep"><input data-step="${s}" inputmode="decimal" autocomplete="off" aria-label="Load step (${wUnit()})" placeholder="${usual}" value="${own}"> <span class="u">${wUnit()}</span> <span class="mu">added each time</span></label>`):'');
  };
  sheet(q.ex.name,`<div class="trs" id="trex">
  <div><label class="trh" for="mynote">Your note</label><textarea id="mynote" data-note="${esc(q.id)}" rows="1" maxlength="200" placeholder="Seat height, grip, a cue">${esc(noteOf(q.id))}</textarea><p class="mu">Stays with this exercise.${window.fuelWatch?' Shows on your watch.':''}</p></div>
  <div class="card trlist">`
    +(trChoices(b,s).length?row('Swap for another exercise','data-a="trSwap"'):'')
    +(swapped?row('Use original','data-a="trOriginal"'):'')
    +(q.skip?row('Bring back','data-a="trBack"')
      :row('Skip it today','data-a="trSkip"')+row('Add a set','data-a="trAdd"')+(q.rows>1?row('Remove a set','data-a="trRemove"'):'')
        +(wu&&range.max>range.min?fold('warm','Warm-up sets',warm,`<span class="rt"><b>${wu.n}</b> <span class="u">${wu.n===1?'set':'sets'}</span></span>`):'')
        +fold('rest','Rest time',rest,`<span class="rt"><b>${clock(restOf(b,q))}</b> <span class="u">min</span></span>`))
    +(units.length>1?fold('move','Move up or down',move):'')
    +fold('how','How to do it',how)
    +'</div></div>','',true);
}
/* a change made in one of the two sheets: draw it again, where it was scrolled to */
function trRedraw(){
  if(!sheetOpen())return;
  const day=$('#trday'),ex=$('#trex');if(!day&&!ex)return;
  const box=$('.shb'),top=box?box.scrollTop:0;
  if(day)trDaySheet();else trExSheet(ctx.tr.s,ctx.tr.panel);
  if($('.shb'))$('.shb').scrollTop=top;
}

/* ---------- actions ---------- */
Object.assign(A,{
  openWorkout(d){ui.tab='train';ui.sp=ui.focus=ui.ex=ui.set=null;ui.tr={b:d.b,c:+d.c,d:+d.d};window.scrollTo(0,0);render()},
  trCycle(d){const v=ui.tr,p=blocks()[v.b].program,c=v.c+ +d.n;if(!p.cycles[c])return;ui.tr={b:v.b,c,d:p.plans[p.cycles[c].plan][v.d]?v.d:0};ui.ex=ui.set=null;render();trRedraw()},
  trPick(d){ui.tr={...ui.tr,d:+d.d};ui.ex=ui.set=null;closeSheet();window.scrollTo(0,0);render()},
  trNext(){const v=ui.tr,x=trAfter(blocks()[v.b],v);if(!x)return;ui.tr={b:v.b,...x};ui.ex=ui.set=null;window.scrollTo(0,0);render()},
  trStartBlock(d){const all=blocks();if(!hasKey(all,d.id))return;const held=ui.tr,back=keep(); // Undo goes back to the day on screen too
    S.training.current=d.id;ui.tr={b:d.id,...trStart(all[d.id])};ui.ex=ui.set=null;save();window.scrollTo(0,0);render();
    done('Current block: '+all[d.id].program.name,()=>{ui.tr=held;back()})},
  trGo(d){closeSheet();ui.ex=ui.set=null;render(); // to the fields of the set to do now, a warm-up set's too
    const el=[...document.querySelectorAll('#ex-'+d.s+' .trnow input')],to=el.find(x=>!x.value)||el[0];to.scrollIntoView({block:'center'});to.focus({preventScroll:true})},
  trDaySheet(){ctx.blocks=false;trDaySheet()},
  trBlocks(){ctx.blocks=!ctx.blocks;trRedraw()},
  trBlock(d){if(!hasKey(blocks(),d.id))return;ui.tr={b:d.id,...trStart(blocks()[d.id])};ui.ex=ui.set=null;render();trRedraw()},
  trSetClose(){ui.set=null;render()},
  torPlay(){torTap()},
  trSheet(d){trExSheet(+d.s);if(d.note)$('#mynote').focus()},
  trPanel(d){trExSheet(ctx.tr.s,ctx.tr.panel===d.p?null:d.p)},
  trOpenEx(d){trPin(+d.s);render();const card=$('#ex-'+d.s);if(card)card.scrollIntoView({block:'start'})},
  trSetOpen(d){trPin(+d.s);ui.set={k:trHere(),s:+d.s,i:+d.i,warm:!!d.warm};render()},
  trGuide(){const p=blocks()[ui.tr.b].program;sheet('Program guide',`<div class="stack"><p class="guide">${esc(p.guide)}</p><button class="btn pri full" data-a="close">Done</button></div>`,esc(p.name),true)},
  trTick(d){const s=+d.s,i=+d.i,x=trSlot(blocks()[ui.tr.b],ui.tr.c,ui.tr.d,s).logs[i],on=!(x&&x.done);
    const change=()=>{if(on)trFillSet(s,i);trToggle(s,i);if(on)restStart(s,i)};
    if(ui.focus){
      undoableRest(on?'Set logged':'Set unchecked',()=>{change();ui.set=on?null:{k:trHere(),s,i}});
      const next=on&&trFollow(blocks()[ui.tr.b],ui.tr.c,ui.tr.d,s);
      if(next&&next.s!==s)focusTo(next.s);else if(on&&!next)window.scrollTo(0,0); // nothing left: up to Workout done
      return;
    }
    // the card that opens next is set before the screen is drawn: the partner or the next exercise, else this one stays
    const b=blocks()[ui.tr.b],was=trOpenOne(trSlots(b,ui.tr.c,ui.tr.d));
    let next=null;
    undoableRest(on?'Set logged':'Set unchecked',()=>{change();
      if(!on){trPin(s);ui.set={k:trHere(),s,i};return}
      next=trFollow(b,ui.tr.c,ui.tr.d,s);const turn=trNextUp(b,ui.tr.c,ui.tr.d);
      if(next&&(!turn||turn.s!==next.s))trPin(next.s);else ui.ex=ui.set=null;
    },was?was.s:s);
    if(!on||next&&was&&next.s===was.s)return;
    const card=next&&$('#ex-'+next.s);
    if(card)card.scrollIntoView({block:'start'});else window.scrollTo(0,0)},
  focusOn(){closeSheet();const v=ui.tr,list=trSlots(blocks()[v.b],v.c,v.d);ui.focus={s:(trNextUp(blocks()[v.b],v.c,v.d,list)||list[0]).s};render();window.scrollTo(0,0)},
  focusOff(){const {s}=ui.focus;ui.focus=null;trPin(s);render();const card=$('#ex-'+s);if(card)card.scrollIntoView({block:'start'})},
  focusStep(d){focusStep(+d.n)},
  trUse(d){const v=ui.tr,b=blocks()[v.b],s=+d.s,q=trSlot(b,v.c,v.d,s),{t}=trLook(b,q);
    closeSheet();undoable('Target filled in',()=>{for(let i=0;i<q.rows;i++){const load=trFill(t,i);if(load==null)continue;const x=trSet(s,i);if(x.weight==null&&!x.done){fillIn(x,'weight',toKg(b.program.unit,load));byHand(x)}}})},
  trWarmTick(d){const v=ui.tr,s=+d.s,x=warmTick(d);let next=null;
    if(x.done){ui.set=null;restStart(s,+d.i,true); // the fields move on, in a superset also to the partner
      const b=blocks()[v.b],to=trFollow(b,v.c,v.d,s);
      if(to&&trUnits(b,v.c,v.d).find(u=>u.includes(s)).includes(to.s)){next=to;trPin(to.s)}
    }else{trPin(s);ui.set={k:trHere(),s,i:+d.i,warm:true}}
    save();
    if(!next||next.s===s)return render();
    if(ui.focus)return focusTo(next.s);
    render();const card=$('#ex-'+next.s);if(card)card.scrollIntoView({block:'start'})},
  trWarmPlan(d){undoable('Using the suggestion',()=>{const x=warmHere(d);for(const f of ['weight','reps'])if(x[f]!=null)warmPut(x,f,null,Date.now())})},
  trRest(d){const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,+d.s),n=clamp(restOf(b,q)+ +d.n,REST_MIN,REST_MAX);
    if(n===restPlan(q))delete b.rest[q.id];else b.rest[q.id]=n;
    save();render();trRedraw()},
  trRestPlan(d){const v=ui.tr,{id}=trSlot(blocks()[v.b],v.c,v.d,+d.s);undoable('Using program rest time',()=>delete blocks()[v.b].rest[id]);trRedraw()},
  restAdd(d){if(!restAt())return;const now=Date.now(),ms=+d.n*1000;
    if(rest.end>now)rest.end=Math.max(now,rest.end+ms);else if(ms>0)rest.end=now+ms;else return;
    rest.rang=rest.end<=now;noWake=false;restKeep();restPaint()},
  restSkip(){rest=null;restKeep();restPaint()},
  restGo(){const at=restAt();if(!at)return;const next=restNext(at);if(next.s===undefined)return;
    closeSheet();ui.tab='train';ui.sp=null;ui.tr={b:rest.b,c:rest.c,d:rest.d};if(ui.focus)ui.focus.s=next.s;
    if(next.s!==undefined)trPin(next.s);render();
    const to=$('#ex-'+next.s+' .trnow')||$('#ex-'+next.s); // the fields
    if(to)to.scrollIntoView({block:'center'})},
  trWarmN(d){const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,+d.s),w=trWarm(b,q,trLook(b,q));
    b.warmCounts[trKey(v.c,v.d,q.s)]=clamp(w.n+ +d.n,w.min,w.max);save();render();trRedraw()},
  trGeneral(d,el){const v=ui.tr,k=trKey(v.b,v.c,v.d);ui.warm={...ui.warm,[k]:el.getAttribute('aria-expanded')!=='true'};render()},
  trGeneralTick(d){const v=ui.tr,b=blocks()[v.b],k=trKey(v.c,v.d),a=b.generalTicks[k]||(b.generalTicks[k]=[]),i=+d.i;
    while(a.length<i)a.push(false);
    a[i]=!a[i];save();render()},
  trAdd(d){const v=ui.tr,b=blocks()[v.b],q=trSlot(b,v.c,v.d,+d.s),k=trKey(v.c,v.d,q.s),last=q.logs[q.rows-1];
    if(b.cutFor[k]===q.id){if(b.cuts[k]>1)b.cuts[k]--;else{delete b.cuts[k];delete b.cutFor[k]}} // a planned set that was removed comes back first
    const x=trSet(q.s,q.rows);fillIn(x,'weight',last?last.weight:null);byHand(x);closeSheet();trPin(q.s);save();render()},
  trRemove(d){const v=ui.tr,s=+d.s,q=trSlot(blocks()[v.b],v.c,v.d,s);if(q.rows<=1)return;
    closeSheet();trPin(s);undoable('Set removed',()=>{const b=blocks()[v.b],k=trKey(v.c,v.d,s);
      b.sets=b.sets.filter(x=>!(x.cycle===v.c&&x.day===v.d&&x.slot===s&&x.exercise===q.id&&x.set>=q.rows-1));
      if(q.rows<=q.need){b.cuts[k]=q.slot.sets-q.rows+1;b.cutFor[k]=q.id}})},
  trSwap(d){ctx.swap={s:+d.s};trSwapSheet()},
  trSwapAll(){ctx.swap.all=true;trSwapSheet()},
  trSwapTo(d){closeSheet();trPin(ctx.swap.s);trReplace(ctx.swap.s,d.id)},
  trOriginal(d){const v=ui.tr;closeSheet();trPin(+d.s);trReplace(+d.s,trDay(blocks()[v.b],v.c,v.d).slots[+d.s].exercise)},
  trMove(d){const v=ui.tr,b=blocks()[v.b],k=trKey(v.c,v.d),units=trUnits(b,v.c,v.d),i=units.findIndex(x=>x.includes(+d.s)),j=i+ +d.n;
    if(i<0||!units[j])return;
    [units[i],units[j]]=[units[j],units[i]];
    const next=units.flat(),usual=trUnits(b,v.c,v.d,[]).flat();
    trPin(+d.s);undoable('Order changed',()=>{if(next.join()===usual.join())delete b.order[k];else b.order[k]=next});
    trRedraw()},
  trOrderReset(){const v=ui.tr;closeSheet();undoable('Order changed',()=>delete blocks()[v.b].order[trKey(v.c,v.d)])},
  trSkip(d){const v=ui.tr;closeSheet();ui.ex=ui.set=null;undoable('Exercise skipped',()=>{const b=blocks()[v.b],k=trKey(v.c,v.d,d.s);b.skips[k]=true;if(b.skipFrom)delete b.skipFrom[k]})},
  trBack(d){const v=ui.tr,b=blocks()[v.b],k=trKey(v.c,v.d,d.s);delete b.skips[k];if(b.skipFrom)delete b.skipFrom[k];closeSheet();trPin(+d.s);save();render()},
  feltOpen(d){ctx.felt={b:d.b,c:+d.c,d:+d.d};feltSheet()},
  // each tap is saved at once. One on the chosen number or half takes the answer back
  feltPick(d){const field=d.f,tapped=field==='effort'?+d.v:d.v==='1',on=(feltFind(blocks()[d.b],+d.c,+d.d)||{})[field]===tapped,value=on?null:tapped;
    const says=field==='effort'?(on?'Effort answer removed':'Effort: '+effortSays(value)):(on?'Caffeine answer removed':'Caffeine: '+(value?'yes':'no'));
    undoable(says,()=>feltPut(blocks()[d.b],+d.c,+d.d,field,value,Date.now()));
    if($('#feltsheet'))feltSheet()},
});
