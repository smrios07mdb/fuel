'use strict';
/* Progress: the week, the charts, weight, food, energy, sets per muscle and training progress. */

/* ---------- goal weight, week summary ---------- */
/* goal weight: projected date from the 28-day weight trend and from the plan */
const longDate=k=>parseD(k).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
function goalInfo(){
  const T=S.targets,td=tdee(),cur=lastAvg(),step=planNow();
  const o={goal:T.goalKg||0,cur,rate:td.kgPerDay,plan:step===null?null:(step+planOver())/KCAL_PER_KG,pct:null,reached:reachedGoal()};
  if(cur&&o.rate!==null)o.pct=-o.rate*7/cur*100;
  const eta=r=>{
    if(o.reached)return {done:true};
    if(!o.goal||cur===null||r===null)return null;const rem=o.goal-cur;
    if(Math.abs(rem)<0.25)return {done:true};
    if(Math.abs(r)<0.004||Math.sign(r)!==Math.sign(rem))return {away:true};
    const days=Math.ceil(rem/r);return days>730?{far:true}:{days,date:addDays(today(),days)};
  };
  o.trendEta=eta(o.rate);o.planEta=eta(o.plan);return o;
}
const etaText=e=>!e?'—':e.done?'At goal':e.away?'Not heading there':e.far?'Over 2 years':longDate(e.date)+' · '+(e.days<14?plural(e.days,'day'):plural(Math.round(e.days/7),'week'));

/* a past week keeps the goal it had. goalDays holds, for each day the goal changed, the goal before it (setGoal) */
const goalOn=k=>{const next=k<today()?Object.keys(S.goalDays).filter(d=>d>k).sort()[0]:undefined;return next?S.goalDays[next]||'custom':planGoal()};
function goalOfDays(days){ // the one most of the days had, the newer one when two had as many
  const n={};let most;
  for(const k of days){const g=goalOn(k);n[g]=(n[g]||0)+1;if(!most||n[g]>=n[most])most=g}
  return most;
}
const goalName=g=>(GOALS.find(x=>x[0]===g)||[])[1]||'Custom';
/* false for a day whose targets were not kept (targetsOn gives those of now) and whose goal was another one: what it
   aimed at is not known */
const aimKnown=k=>k>=today()||!!entryDay(k)||goalOn(k)===goalOn(today());
/* the pace day k had. A past day with none kept was at 500 kcal */
const pctOn=(k,goal)=>k<today()?(S.targetHistory[entryDay(k)]||{}).pct:S.targets[goal+'Pct'];
/* what the plan of day k counted on top of the goal. A past day with none kept counted nothing */
const overOn=k=>k<today()?(S.targetHistory[entryDay(k)]||{}).over||0:planOver();
/* a day's targets before training or rest, shaped as in S.targetHistory */
function aimsOn(k){
  const T=S.targets,kept=k<today()?S.targetHistory[entryDay(k)]:null;
  if(kept)return kept;
  const rest=aimFor(false);
  return {kcal:rest.kcal,p:T.p,c:rest.c,f:T.f,train:T.trainOn?aimFor(true):null};
}

/* week summary as plain text, for pasting into Claude */
function weekText(start){
  const s=weekStats(start),td=s.td,u=wUnit(),dp=u==='lb'?1:2,f=td.calibrated?td.factor:1;
  const pace=kg=>kg===null?'n/a':signed(toDisp(kg),dp)+' '+u+'/wk',pl=(n,w)=>n+' '+w+(n===1?'':'s');
  // only the Goal line's number is the daily burn when that one does not come from the watch as these do
  const burnName=td.way!=='watch'&&(td.calibrated||td.best)?'burn from your watch'+(td.calibrated?', corrected':''):'daily burn';
  // this week's average is the one "to go" is measured from, a past week's the one at its end
  const a=s.end===today()?lastAvg():avgW(s.end),b=avgW(addDays(start,-1)),gi=goalInfo(),L=[];
  // the hold began when the plan last changed to Maintain: after the arrival with Keep going first. A goal picked and
  // reached on one day has no such change kept, so never before the arrival
  let held='';
  if(holding()){
    const changed=lastGoalDay(today()),since=changed>gi.reached.day?changed:gi.reached.day;
    if(s.end>=since)held=', holding at Maintain since '+shortDate(since); // not for a week before it
  }
  const W=aimKnown(s.last)?aimsOn(s.last):null; // the week's own targets
  L.push('mTOR week summary: '+longDate(start)+' to '+longDate(s.all[6])+' ('+s.days.length+' of 7 days elapsed)');
  const aimText=W?'target '+fmt(W.kcal)+' kcal, P '+r0(W.p)+' / C '+r0(W.c)+' / F '+r0(W.f)+' g'+(W.train?' · training days '+fmt(W.train.kcal)+' kcal, C '+r0(W.train.c)+' g':''):'target not kept';
  L.push('Goal: '+goalName(s.goal)+held+' · '+aimText+' · daily burn '+(td.best?fmt(td.best)+' ('+td.source+')':'n/a'));
  L.push('Intake: '+(s.intake!==null?'avg '+fmt(s.intake)+' kcal on '+pl(s.comp.length,'complete day')+(s.comp.every(aimKnown)?', '+signedK(s.intake-s.target)+' vs target':'')+' · protein avg '+r0(s.protein)+' g':'no complete days'));
  if(s.intakeAll!==null)L.push('All logged days incl. open: avg '+fmt(s.intakeAll)+' kcal over '+pl(s.logged.length,'day'));
  L.push('Burn from your watch: '+(s.burn!==null?'avg '+fmt(s.burn)+' kcal/day over '+pl(s.burnDays,'day')+(!td.calibrated?', not corrected yet':td.way==='watch'?' · daily burn avg '+fmt(s.burn*f)+' kcal/day, corrected × '+td.factor.toFixed(2):' · '+burnName+': avg '+fmt(s.burn*f)+' kcal/day, × '+td.factor.toFixed(2)):'no data'));
  L.push('Weight: '+(a!==null?'7-day avg '+r1(toDisp(a))+' '+u+(b!==null?', '+r1(toDisp(b))+' '+u+' at the end of the prior week':''):'not enough weigh-ins for an average')+' · '+pl(s.weighIns,'weigh-in')+' this week');
  if(Object.keys(blocks()).length)L.push('Training: '+pl(s.train.workouts,'workout')+(s.train.planned?' of '+s.train.planned+' planned':'')+' · '+pl(s.train.total,'set'));
  L.push('Pace: plan '+pace(s.planKg)+' · implied by intake − '+burnName+' '+pace(s.expKg)+(s.expKg!==null?' ('+s.bothN+' d)':'')+' · scale '+pace(s.actKg));
  if(s.bf!==null){const cs=compSplit(WINDOW);L.push('Body composition (scale): body fat 7-day avg '+r1(s.bf)+'%'+(s.bfPrev!==null?' ('+signed(s.bf-s.bfPrev,1)+' pts vs prior week)':'')+(s.fk!==null?' · fat mass '+r1(toDisp(s.fk))+' '+u:'')+(s.lk!==null?' · lean '+r1(toDisp(s.lk))+' '+u:'')+(cs.fat!==null?' · last '+WINDOW+' d trend: fat '+signed(toDisp(cs.fat),dp)+' '+u+', lean '+(cs.lean!==null?signed(toDisp(cs.lean),dp)+' '+u:'n/a'):''))}
  if(gi.reached)L.push('Goal weight: '+r1(toDisp(gi.goal))+' '+u+', reached on '+longDate(gi.reached.day));
  else if(gi.goal&&gi.cur!==null)L.push('Goal weight: '+r1(toDisp(gi.goal))+' '+u+', '+signed(toDisp(gi.goal-gi.cur),1)+' '+u+' to go · at 28-day trend ('+pace(gi.rate===null?null:gi.rate*7)+'): '+etaText(gi.trendEta)+' · at plan pace: '+etaText(gi.planEta));
  L.push('Watch correction: '+(!td.calibrated?'not corrected yet':td.way==='watch'?'corrected × '+td.factor.toFixed(2):'not used for now')+' · '+td.fed+' complete days in the last '+WINDOW+' ('+LEARN_FED+' needed to correct the watch)');
  L.push('','Days:');
  const by={};let tot=0;
  const dayAim=k=>{ // said where it is not the plain target in the Goal line
    if(!aimKnown(k))return '';
    const D=targetsOn(k),kind=(W&&W.train)||D.trainOn;
    return kind||!W||D.kcal!==W.kcal?' · target '+fmt(D.kcal)+' kcal'+(D.trainOn?isTraining(k)?', training day':', rest day':''):'';
  };
  for(const k of s.days){
    const es=entries(k),t=sum(es),h=healthTotal(k),w=S.weights[k];
    for(const e of es){by[e.name]=(by[e.name]||0)+e.kcal;tot+=e.kcal}
    L.push(parseD(k).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+': '+(es.length?fmt(t.kcal)+' kcal · P '+r0(t.p)+' C '+r0(t.c)+' F '+r0(t.f):'nothing logged')+dayAim(k)+' · '+burnName+' '+(h?fmt(h*f)+(shortDay(k)!==null?' (not counted)':''):'n/a')+(w!=null?' · '+r1(toDisp(w))+' '+u:'')+(bodyFat(k)!=null?' · '+r1(bodyFat(k))+'% fat':'')+(s.train.sets[k]?' · '+pl(s.train.sets[k],'set'):'')+' · '+(isComplete(k)?'complete':es.length?'open':'empty'));
  }
  const top=Object.keys(by).sort((x,y)=>by[y]-by[x]).slice(0,5);
  if(top.length)L.push('','Top foods by kcal: '+top.map(n=>n+' '+fmt(by[n])+' ('+r0(by[n]/tot*100)+'%)').join(', '));
  return L.join('\n');
}

/* ---------- weight and food ---------- */
const METRICS={ // [label, value per day in display units, unit label, decimals]
  weight:['Weight',k=>S.weights[k]!=null?toDisp(S.weights[k]):null,()=>wUnit(),1],
  fat:['Body fat',bodyFat,()=>'%',1],
  lean:['Lean',k=>{const v=leanKg(k);return v!=null?toDisp(v):null},()=>wUnit(),1],
  fatkg:['Fat mass',k=>{const v=fatKg(k);return v!=null?toDisp(v):null},()=>wUnit(),1]};
/* the readings on screen, each with the mean of the 7 days ending on it. A full page's card and its chart ask for
   the same ones, so vProgress keeps them in seriesDrawn until that draw is done */
let seriesDrawn=null;
function weightSeries(m){
  m=m||'weight';
  if(seriesDrawn&&seriesDrawn[m])return seriesDrawn[m];
  const M=METRICS[m],ks=[...new Set(Object.keys(S.weights).concat(Object.keys(S.body)))].sort();const from=ui.range?addDays(today(),-ui.range+1):'0';
  const all=ks.map(k=>({k,v:M[1](k)})).filter(p=>p.v!=null);
  let start=0; // one window along the sorted days: the first reading of the 7 days that end on this one
  all.forEach((p,i)=>{
    const before=addDays(p.k,-7);
    // A stored date that no calendar has, such as Nov 40, rolls forward and would carry the window past good days: it
    // searches on its own and leaves the window where it is
    if(ymd(parseD(p.k))!==p.k){p.avg=mean(all.filter(o=>o.k<=p.k&&o.k>before).map(o=>o.v));return}
    while(start<i&&all[start].k<=before)start++;
    p.avg=mean(all.slice(start,i+1).map(o=>o.v))});
  const pts=all.filter(p=>p.k>=from);
  if(seriesDrawn)seriesDrawn[m]=pts;
  return pts;
}
/* food: the 7 days before today, which is still being eaten. On target is within 10% of that day's kcal */
const FOOD_DAYS=7,FOOD_MIN=3,ON_TARGET=0.1;
function foodWeek(){
  const ds=[];for(let i=FOOD_DAYS;i>=1;i--){const k=addDays(today(),-i);ds.push({k,v:r0(dayKcal(k)),aim:r0(targetsOn(k).kcal),logged:entries(k).length>0,done:isComplete(k)})}
  const logged=ds.filter(d=>d.logged),hit=logged.filter(d=>Math.abs(d.v-d.aim)<=d.aim*ON_TARGET).length;
  const title=logged.length<FOOD_MIN?'Food':`Food was on target ${hit} of ${logged.length<FOOD_DAYS?logged.length+' logged days':'the last '+FOOD_DAYS+' days'}`;
  return {ds,logged:logged.length,title};
}
function foodChart(){
  const {ds,logged,title}=foodWeek();
  if(!logged)return `<div class="card ahead chartcard">${fig(2)}${chartTitle(title)}<div class="empty">${tor('asleep')}A day’s food shows here from the day after you log it.</div></div>`;
  const W=chartW,H=200,L=44*chartGrow(),R=4,T=12,B=30,max=Math.max(...ds.flatMap(d=>[d.v,d.aim]),1)*1.08,slot=(W-L-R)/ds.length,bw=slot*0.64;
  const Y=v=>T+(H-T-B)*(1-v/max),step=max>5000?2000:max>2000?1000:500,ticks=[];for(let t=step;t<max;t+=step)ticks.push(t);
  const bar=(i,from,to,cls)=>`<rect class="${cls}" rx="4" x="${L+slot*i+(slot-bw)/2}" y="${Y(to)}" width="${bw}" height="${Y(from)-Y(to)}"/>`;
  const wd=k=>parseD(k).toLocaleDateString('en-US',{weekday:'short'});
  charts.foodchart=ds.map((d,i)=>({x:L+slot*(i+0.5),y:Y(d.v),tip:`${wd(d.k)}, ${shortDate(d.k)} · ${d.logged?fmt(d.v)+' kcal':'nothing logged'}<br><span>target ${fmt(d.aim)}${d.logged&&!d.done?' · open':''}</span>`}));
  const said='By logged day. '+chartSaid(ds.filter(d=>d.logged),d=>d.v,d=>`${fmt(d.v)} of ${fmt(d.aim)} kcal on ${wd(d.k)}, ${shortDate(d.k)}${d.done?'':', not complete'}`);
  return `<div class="card chartcard">${fig(2)}${chartTitle(title)}<div class="chart" id="foodchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}. ${said}">
  ${chartGrid(L,W-R,T,H-B)}${ticks.map(t=>`<text x="${L-4}" y="${Y(t)+4}" text-anchor="end">${fmt(t)}</text>`).join('')}
  ${ds.map((d,i)=>(d.v?bar(i,0,Math.min(d.v,d.aim),d.done?'done':'open'):'')+(d.v>d.aim?bar(i,d.aim,d.v,'past'):'')).join('')}
  <line class="base" x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}"/>
  ${ds.map((d,i)=>`<line class="target" x1="${L+slot*i}" x2="${L+slot*(i+1)}" y1="${Y(d.aim)}" y2="${Y(d.aim)}"/><text x="${L+slot*(i+0.5)}" y="${H-8}" text-anchor="middle">${wd(d.k)}</text>`).join('')}
  <line class="cross" y1="${T}" y2="${H-B}" style="display:none"/>
  <circle class="mark crossdot" r="5" style="display:none"/>
  </svg><div class="tip"></div></div>
  <p class="note under">Bars: kcal a day, lime complete, yellow open, coral over. Dashed line: target; on target is within 10%.</p></div>`;
}

/* ---------- progress ---------- */
/* One page (docs/today-health.md, "Progress"): this week, sets per muscle, then a line each for the last 28 days.
   ui.pg is the screen opened from it: the muscles, or one of the full charts. null: the page itself */
const FULL_DAY=0.9; // a day's food is full from this part of its target, the line Today draws for "kcal are short"
const weekday=k=>parseD(k).toLocaleDateString('en-US',{weekday:'short'});
const lastDays=n=>Array.from({length:n},(_,i)=>addDays(today(),i-n+1)); // the n days that end today, oldest first
function weekDishes(){
  const t=today(),days=Array.from({length:7},(_,i)=>{
    const k=addDays(monday(t),i),aim=r0(targetsOn(k).kcal),v=k>t?0:r0(dayKcal(k));
    return {k,aim,v,ahead:k>t,full:aim>0&&v>=aim*FULL_DAY};
  });
  // counted from the first day with food: there is nothing to judge a day before it by
  const from=Object.keys(S.log).filter(k=>k<=t&&entries(k).length).sort()[0];
  const counted=days.filter(d=>from&&d.k>=from&&(d.k<t||d.k===t&&d.full)),full=counted.filter(d=>d.full).length;
  const title=counted.length?`Enough food on ${full} of ${plural(counted.length,'day')}`:from?'No day with enough food yet':'No food logged yet';
  const said=days.map(d=>`${weekday(d.k)} ${d.ahead?'to come':`${fmt(d.v)} of ${fmt(d.aim)} kcal`}`).join(', ');
  const dish=d=>{const part=d.full?100:d.aim?r0(clamp(d.v/d.aim*100,0,100)):0;
    return `<span><span class="dish${d.ahead?' no':''}">${part?`<i style="height:${part}%"></i>`:''}</span>${weekday(d.k)}</span>`};
  return `<div class="pweek"><h2>This week</h2><button class="card pad weekcard" data-a="pgOpen" data-p="week" aria-label="${title}. ${said}. Open the week day by day">
    <span class="hd"><b class="ctitle">${title}</b>${CHEV}</span>
    <span class="dishes">${days.map(dish).join('')}</span></button></div>`;
}
/* the muscles a ticked set counts for, and by how much: the exercise's volume, else 1 for each of its muscles. A swapped
   exercise without volume counts as the programmed one. A set brought over with no place in the program has no slot */
function muscleShares(b,x,unfit){
  const ex=b.program.exercises,of=id=>hasKey(ex,id)?ex[id]:null,done=of(x.exercise);
  const cy=!unfit&&b.program.cycles[x.cycle],day=cy&&b.program.plans[cy.plan][x.day],slot=day&&day.slots[x.slot];
  const from=done&&done.volume?done:slot&&of(slot.exercise)||done;
  return !from?[]:from.volume?Object.entries(from.volume):[...new Set(from.muscles||[])].map(m=>[m,1]);
}
/* this week's ticked sets for each muscle against the current block's aim. null: the program does not say enough */
function muscleSets(){
  const cur=blocks()[S.training&&S.training.current],v=cur&&cur.program.volume;
  if(!v||!v.low)return null;
  const all=Object.values(cur.program.exercises).flatMap(e=>e.volume?Object.keys(e.volume):e.muscles||[]);
  const names=[...new Set(v.muscles&&v.muscles.length?v.muscles:all)];
  if(!all.length||!names.length)return null;
  const from=monday(today()),to=addDays(from,6),sets=new Map(),last=new Map();
  for(const w of trRuns()){
    if(w.date>to)continue;
    for(const{x,unfit}of w.sets)for(const[m,n]of muscleShares(w.b,x,unfit)){
      if(w.date>=from)sets.set(m,(sets.get(m)||0)+n);
      if(!last.has(m)||w.date>last.get(m))last.set(m,w.date);
    }
  }
  const low=v.low,high=v.high>=low?v.high:null; // the file's target is a goal inside the aim, not its top
  const rows=names.map(name=>{
    const n=r2(sets.get(name)||0),d=last.get(name),state=n<low?'Short':high&&n>high?'High':'On target';
    return {name,n,state,off:state==='Short'?`Short by ${r2(low-n)}. `:state==='High'?`${r2(n-high)} over. `:'',
      when:d?`Last trained ${d>=from?weekday(d):shortDate(d)}.`:'Not trained yet.'};
  });
  return {rows,low,high,max:Math.max(20,(high||low)*1.25,...rows.map(m=>m.n)),short:rows.filter(m=>m.state==='Short').length};
}
const MUSCLE_TONE={Short:'sun','On target':'lime',High:'coral'};
function muscleRow(m,q,full){
  const at=v=>r1(clamp(v/q.max*100,0,100)),tone=MUSCLE_TONE[m.state];
  return `<div class="mus"><div class="mhead"><p><b>${esc(m.name)}</b>&ensp;${m.n} ${m.n===1?'set':'sets'}, aim ${q.high?`${q.low} to ${q.high}`:`${q.low} or more`}</p>${m.state==='Short'?full?'':'<span class="sr">Short</span>':`<span class="chip ${tone}">${m.state}</span>`}</div>
    <div class="mbar" aria-hidden="true"><b style="left:${at(q.low)}%;width:${r1(at(q.high||q.max)-at(q.low))}%"></b>${m.n?`<i class="${tone}" style="width:calc(${at(m.n)}% + 2px)"></i>`:''}</div>${full?`<p class="mu">${m.off}${m.when}</p>`:''}</div>`;
}
function muscleCard(){
  const q=muscleSets();if(!q)return '';
  const n=q.rows.length,title=q.short?`${q.short} ${q.short===1?'muscle is':'muscles are'} short`:'No muscle is short';
  return `<div id="muscles"><h2>Sets per muscle</h2><div class="card pad muscard"><h3 class="ctitle">${title}</h3><p class="mu">Sets this week.</p>${
    q.rows.slice(0,3).map(m=>muscleRow(m,q)).join('')}<button class="row" data-a="pgOpen" data-p="muscles"><span class="nm">${n>1?`All ${n} muscles`:'All muscles'}</span>${CHEV}</button></div></div>`;
}
/* the lines of the last 28 days: each its name with the figure, what changed, and the points of its small line */
function weightLine(){
  const all=Object.keys(S.weights).sort(),days=lastDays(28),u=wUnit();
  const pts=all.filter(k=>k>=days[0]&&k<=today()).map(k=>mean(all.filter(o=>o<=k&&o>addDays(k,-7)).map(o=>toDisp(S.weights[o]))));
  if(!pts.length)return {name:'Weight',says:all.length?'No weigh-ins in 28 days':'No weigh-ins yet'};
  const now=r1(pts[pts.length-1]),d=r1(now-r1(pts[0]));
  return {name:`Weight ${now} ${u}`,says:pts.length<2?'1 weigh-in in 28 days':d?`${d<0?'Down':'Up'} ${Math.abs(d)} ${u}`:'Level',pts};
}
function foodLine(){ // complete days only, one point for each 7 of the 28
  const days=lastDays(28),weeks=[0,7,14,21].map(i=>days.slice(i,i+7).filter(isComplete)).filter(w=>w.length),done=weeks.flat();
  if(!done.length)return {name:'Food',says:'No complete days in 28 days'};
  const ate=mean(done.map(dayKcal)),aim=mean(done.map(k=>targetsOn(k).kcal));
  const how=Math.abs(ate-aim)<=aim*ON_TARGET?'on':ate>aim?'over':'under';
  return {name:`Food ${fmt(ate)} kcal`,says:`A day, ${how} target`,pts:weeks.map(w=>mean(w.map(dayKcal)))};
}
/* ATP comes from the 6-month view, a mean for each 7 days: the last four against the four before. null: no readings here */
const hasScores=()=>hasToday()&&healthOn()&&!!window.fuelHealth.bodyWeek;
function scoreLine(){
  if(!hasScores())return null;
  const r=bodyWeeks.half;
  if(!r)return {name:SCORE,says:'Reading…',wait:true};
  if(!r.ok){const got=bodyRead();return {name:SCORE,says:got.nothing?'No Health data found':got.updating?'Updating your readings':'Could not be worked out',wait:!got.nothing&&!!got.updating}}
  const of=list=>list.map(m=>m.ready).filter(v=>v!=null),pts=of(r.marks.slice(-4)),was=of(r.marks.slice(-8,-4));
  if(!pts.length)return {name:SCORE,says:`No ${SCORE} in 28 days`};
  const now=r0(mean(pts)),d=was.length?now-r0(mean(was)):null;
  return {name:`${SCORE} ${now}`,says:d===null?'No month before to compare':d?`${Math.abs(d)} ${d>0?'above':'below'} last month`:'Same as last month',pts};
}
/* what a change in a lift is counted from: a workout that holds the loads (trHolds), such as one of a planned lighter
   week, is left out when another is there to compare, as trLast does for targets. So a lighter week is never a loss */
const compared=list=>{const normal=list.filter(x=>!x.hold);return normal.length?normal:list};
/* the lift on the training chart, else the first with a set in the 28 days: its heaviest load by workout, over the
   workouts of the latest one's program day, so a heavy day is not set against a light one */
function liftLine(){
  const from=lastDays(28)[0],runs=trRuns().filter(w=>w.date>=from&&w.date<=today()).sort((a,z)=>a.date.localeCompare(z.date));
  const of=id=>runs.map(w=>({b:w.b,c:w.c,l:w.sets.filter(s=>!s.unfit&&s.x.exercise===id&&s.x.reps>0).map(s=>s.x)})).filter(w=>w.l.length);
  const names=liftNames(),id=[ui.lift,...names.keys()].find(x=>names.has(x)&&of(x).length);
  if(!id)return {name:'Lifts',says:Object.values(blocks()).some(b=>ticked(b).length)?'No sets in 28 days':'No sets yet'};
  const workouts=of(id),reps=!workouts.some(w=>w.l.some(x=>x.weight>0)),amount=v=>reps?plural(v,'rep'):`${r2(v)} ${wUnit()}`;
  const tops=workouts.map(({b,c,l})=>({b,day:l[0].day,hold:trHolds(b,c,l[0].day),v:Math.max(...l.map(x=>reps?x.reps:x.weight>0?r2(toDisp(x.weight)):0))})).filter(w=>w.v>0);
  const last=tops[tops.length-1],pts=compared(tops.filter(w=>w.b===last.b&&w.day===last.day)).map(w=>w.v);
  const now=pts[pts.length-1],d=r2(now-pts[0]);
  return {id,name:`${esc(names.get(id))} ${amount(now)}`,says:pts.length<2?tops.length>1?'No same workout to compare':'1 workout in 28 days':d?`${d<0?'Down':'Up'} ${amount(Math.abs(d))}`:'Level',pts};
}
function spark(pts,tone){
  if(!pts||pts.length<2)return '<span class="spark"></span>';
  const lo=Math.min(...pts),hi=Math.max(...pts);
  const xy=pts.map((v,i)=>[r1(3+i*66/(pts.length-1)),r1(hi===lo?15:26-(v-lo)/(hi-lo)*22)]),[x,y]=xy[xy.length-1];
  return `<svg class="spark" aria-hidden="true" viewBox="0 0 76 30"><polyline points="${xy.join(' ')}"/><circle class="${tone}" cx="${x}" cy="${y}" r="4"/></svg>`;
}
function trendRows(){
  const row=(page,icon,bg,tone,l)=>l?`<button class="row" data-a="pgOpen" data-p="${page}"${l.id?` data-id="${esc(l.id)}"`:''}>${bicon(icon,bg,1)}<span class="nm">${l.name}<small${l.wait?' class="wait"':''}>${l.says}</small></span>${spark(l.pts,tone)}${CHEV}</button>`:'';
  return `<div id="trends"><h2>Last 28 days</h2><div class="card">${row('weight','weight','pinkt','pink',weightLine())}${row('food','eat','aquat','aqua',foodLine())}${
    row('score','ready','vtint','lime',scoreLine())}${row('lift','lift','limeg','lime',liftLine())}</div></div>`;
}
const progressHead=(title,sub)=>`<div class="readytop pghead"><button class="btn round" data-a="pgBack" aria-label="Back to Progress">${chevron(-1)}</button><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div></div>`;
const FULL_PAGES={week:['Day by day',()=>weekLead()+pWeek()],weight:['Weight',()=>trendLead()+pTrend()+pBody()],
  food:['Food',()=>pFood()+pEnergy()],lift:['Training',()=>pTraining()]};
function vProgress(){
  charts={};chartW=chartWidth();
  if(ui.pg==='score')return vBodyWeek();
  const q=ui.pg==='muscles'&&muscleSets();
  if(q)return progressHead('Sets per muscle','This week, Mon to Sun')+`<div class="reads prog broad"><div class="card mlist">${q.rows.map(m=>muscleRow(m,q,true)).join('')}</div><p class="mu">Aims come from your program. A set counts once it is ticked.</p></div>`;
  const full=FULL_PAGES[ui.pg];
  if(full){seriesDrawn={};try{return progressHead(full[0])+full[1]()}finally{seriesDrawn=null}}
  return `<div class="top foodtop"><div><h1>Progress</h1><p>Week of ${shortDate(monday(today()))}</p></div></div><div class="reads prog pmain broad">${weekDishes()}${muscleCard()}${trendRows()}</div>`;
}
const pFood=()=>`<div class="sec">${foodChart()}</div>`;
function trendLead(){
  const r=tdee().kgPerDay,weighed=S.weights[today()]!=null;
  return lead(r===null?'No weight trend yet. It needs 5 weigh-ins over 10 days.':'', // the card under it says the trend
    weighed?null:['Log weight','data-a="weigh"'],healthBtn());
}
/* the next step for a week: close the first open day, log, or share the summary */
function weekNext(s){
  const open=s.logged.find(k=>k<today()&&!isComplete(k));
  if(open)return ['Open '+niceDate(open),`data-a="goDay" data-k="${open}"`];
  if(s.logged.length)return ['Copy week summary','data-a="copyWeek"'];
  return s.all[0]<monday(today())?['Open '+niceDate(s.all[0]),`data-a="goDay" data-k="${s.all[0]}"`]:['Log food','data-a="logNow"'];
}
function weekLead(){
  const s=weekStats(ui.week),range=shortDate(ui.week)+' to '+shortDate(s.all[6]);
  const diff=s.intake!==null?r0(s.intake-s.target):0;
  return lead(s.intake!==null?`From ${range} you ate ${fmt(s.intake)} kcal a day, ${fmt(Math.abs(diff))} kcal ${diff>0?'over':'under'} target.`:`No day marked complete from ${range}.`,weekNext(s));
}
function pTrend(){
  const lw=latestWeight(),td=tdee(),pts=weightSeries('weight'),hb=hasBody(),u=wUnit();if(!hb)ui.metric='weight';
  const cur=pts.length?pts[pts.length-1]:null,perWk=td.kgPerDay!==null?toDisp(td.kgPerDay*7):null;
  const all=Object.keys(S.weights).sort().reverse(),recent=all.slice(0,ui.wAll?90:3);
  let h=`<div class="sec"><div class="stack">
  <div class="card body"><div class="herorow"><div><div class="micro">7-day average${lw?' · last '+shortDate(lw.k):''}</div><div class="hero">${cur?r1(cur.avg):'—'}<small>${u}</small></div></div>
  <div style="text-align:right"><div class="micro">Trend, 28 days</div><div class="big">${perWk!==null?(perWk>0?'+':'')+r1(perWk)+' '+u+'/wk':'<span class="fnt">needs 5 weigh-ins</span>'}</div></div></div></div>
  ${S.weights[today()]!=null?'<div class="btns"><button class="btn" data-a="weigh">Edit today’s weigh-in</button></div>':''}
  <div class="ranges">${[[30,'30 days'],[90,'90 days'],[0,'All']].map(([n,l])=>`<button data-a="range" data-n="${n}" class="${ui.range===n?'on':''}" aria-pressed="${ui.range===n}">${l}</button>`).join('')}</div>
  ${hb?`<div class="seg">${Object.keys(METRICS).map(m=>`<button data-a="metric" data-m="${m}" class="${(ui.metric||'weight')===m?'on':''}" aria-pressed="${(ui.metric||'weight')===m}">${METRICS[m][0]}</button>`).join('')}</div>`:''}
  ${chart()}
  </div></div>`;
  if(recent.length)h+=`<div class="sec">${sech('Weigh-ins',all.length+' logged')}<div class="stack">
  <div class="card list">${recent.map(k=>`<button class="row" data-a="weigh" data-k="${k}"><span class="nm">${niceDate(k)}${bodyFat(k)!=null?'<small>'+r1(bodyFat(k))+'% body fat</small>':''}</span><span class="k">${r1(toDisp(S.weights[k]))} ${u}</span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>
  ${all.length>3?`<button class="btn full" data-a="wAll">${ui.wAll?'Show fewer':'Show all '+all.length+' weigh-ins'}</button>`:''}</div></div>`;
  return h+goalSec();
}
function goalSec(){
  const g=goalInfo(),u=wUnit(),gname=(GOALS.find(x=>x[0]===S.targets.goal)||[])[1]||'Custom';
  let h=`<div class="sec" id="goal">${sech('Goal',gname+(g.goal?' · '+r1(toDisp(g.goal))+' '+u:''))}<div class="stack">`;
  if(g.reached)h+=`<div class="card">${kv('Reached',shortDate(g.reached.day))}</div>`;
  else if(g.goal&&g.cur!==null)h+=`<div class="card">${kv('To go',signed(toDisp(g.goal-g.cur),1)+' '+u)}${[['trend',g.trendEta],['plan pace',g.planEta]].map(([by,eta])=>eta?kv('Goal date at '+by,etaText(eta)):'').join('')}</div>`;
  else h+=`<p class="note">${g.goal?'Log a weight to see the projection.':'Set a goal weight to see a projected date.'}</p>`;
  if(g.pct!==null&&g.pct>1)h+=`<p class="note warn">Trend is ${g.pct.toFixed(1)}% of bodyweight per week, above the 1% guideline. The first weeks include water. If it holds for 2 to 3 weeks, raise the target.</p>`;
  else if(g.goal&&g.rate===null)h+=`<p class="note">The trend needs 5 weigh-ins across 10 days in the last 28.</p>`;
  if(g.pct!==null)h+=fastGainNote(planGoal(),-g.pct);
  return h+`<button class="btn full" data-a="editGoal">${g.goal?'Edit goal and targets':'Set a goal'}</button></div></div>`;
}
function pBody(){
  if(!hasBody())return `<div class="sec">${sech('Body')}<div class="card ahead"><div class="empty">${inApp()?'Body fat and lean mass come from Apple Health.':'Add <b>fat=</b> and <b>lean=</b> to the Health Shortcut (Settings, Apple Health).'} Or type body fat when you log a weight.</div></div></div>`;
  const lw=latestWeight(),lk=Object.keys(S.body).filter(k=>bodyFat(k)!=null||S.body[k].lean!=null).sort().pop(),af=avgOf(bodyFat,today()),afk=avgOf(fatKg,today()),al=avgOf(leanKg,today());
  const pf=avgOf(bodyFat,addDays(today(),-28)),cs=compSplit(WINDOW),u=wUnit(),dp=u==='lb'?1:2,B=lw?bmi(lw.kg):null;
  const tot=cs.fat!==null&&cs.lean!==null?cs.fat+cs.lean:null;
  return `<div class="sec">${sech('Body')}<div class="stack">
  <div class="card body"><div class="herorow"><div><div class="micro">7-day average${lk?' · last '+shortDate(lk):''}</div><div class="hero">${af!==null?r1(af):'—'}<small>%</small></div></div>
  <div style="text-align:right"><div class="micro">vs 4 weeks ago</div><div class="big">${af!==null&&pf!==null?signed(af-pf,1)+' points':'<span class="fnt">needs 4 weeks</span>'}</div></div></div></div>
  <div class="card">
    ${kv('Fat mass, 7-day average',afk!==null?r1(toDisp(afk))+' '+u:'needs weight same day')}
    ${kv('Lean mass, 7-day average',al!==null?r1(toDisp(al))+' '+u:'—')}
    ${kv('BMI',B?B.toFixed(1)+' kg/m²':'needs height')}
    ${kv('Last '+WINDOW+' days, fat trend',cs.fat!==null?signed(toDisp(cs.fat),dp)+' '+u:'—')}
    ${kv('Last '+WINDOW+' days, lean trend',cs.lean!==null?signed(toDisp(cs.lean),dp)+' '+u:'—')}
    ${tot!==null&&tot<0?kv('Share of loss that is fat',r0(clamp(cs.fat/tot*100,0,100))+'%'):''}
  </div>
  <p class="note">${cs.fat===null?'Trends need 5 readings with weight across 10 days in the last '+WINDOW+'. ':''}Scale body fat moves with water. Weigh at the same time each morning and read the 4-week trend.</p>
  </div></div>`;
}
/* which way the daily burn was worked out, and from how many days */
function burnFrom(td){
  const n=plural(td.healthDays,'day');
  return {watch:`From your watch, ${n}${td.over>7?` of the last ${td.over}`:''}, ${td.calibrated?'corrected':'not corrected yet'}.`,
    food:`From your food and weight, ${plural(td.fed,'day')}. The watch has too few days.`,
    few:td.calibrated?`From your watch, only ${n}. The correction is not used for now.`:`From your watch, only ${n}, not corrected yet.`,
    formula:'From your height, age and weight. No watch days count yet.','':''}[td.way];
}
/* why food and weight are not used although their days are there */
const leftOutSays=td=>td.formula?`The weight change looks too fast to be real, or some food is missing. So your daily burn comes from your ${td.way==='few'?'watch days':'height, age and weight'} for now.`
  :'Add your height and age in Settings, under Profile. Without them your food and weight cannot be checked, so they are not used.';
function pEnergy(){
  const td=tdee(),food=td.way==='food',watched=td.way==='watch',right=watched&&td.calibrated;
  /* correcting the watch asks for more than food and weight do on their own, which is what counts with too few watch days */
  const goal=lastGoalDay(today()),days=watched?LEARN_FED:MIN_COMPLETE,weighs=watched?LEARN_WEIGHED:MIN_POINTS;
  const need=Math.max(0,days-td.fed,watched?MIN_COMPLETE-td.complete:0,watched&&goal?GOAL_HOLD-dayDiff(goal,today()):0);
  const short=[0,1,2,3,4,5,6].map(n=>addDays(today(),-n)).filter(k=>healthTotal(k)>0&&shortDay(k)!==null);
  return `<div class="sec" id="energy">${sech('Daily burn')}<div class="stack">
  <div class="card body"><div class="herorow"><div><div class="micro">Daily burn, estimate · ${shortDate(today())}</div><div class="hero">${td.best?fmt(td.best):'—'}<small>kcal</small></div></div>${right?'<span class="chip lime">Corrected</span>':food?'':`<span class="chip sun">${td.calibrated?'Correction not used':'Not corrected yet'}</span>`}</div></div>
  ${td.way?`<p class="note" id="burnfrom">${burnFrom(td)}</p>`:''}
  <div class="card">
    ${kv('Burn from your watch, '+td.over+'-day average',td.health?fmt(td.health)+' kcal · '+plural(td.healthDays,'day'):'no data')}
    ${short.map(k=>kv(shortDate(k),`${shortDay(k)?'Watch worn '+fmt(shortDay(k))+' h':'Watch not worn'}, not counted`)).join('')}
    ${kv('Watch correction',!td.calibrated?'not started':watched?'× '+td.factor.toFixed(2):'not used for now')}
    ${kv('Complete days, last '+WINDOW+' days',plural(td.fed,'day')+', '+days+' needed '+(watched?'to correct the watch':'to work it out from food'))}
    ${kv('Weigh-ins, last '+WINDOW+' days',plural(td.weighIns,'weigh-in')+', '+weighs+' needed')}
    ${td.weighIns>=5&&td.wSpan<10?kv('Days from first to last weigh-in',plural(td.wSpan,'day')+', 10 needed'):''}
    ${kv('Average intake on complete days',food?fmt(td.ate)+' kcal':td.complete?fmt(td.intake)+' kcal':'—')}
    ${kv('Formula estimate',td.formula?fmt(td.formula)+' kcal':'needs weight')}
  </div>
  <p class="note">${td.leftOut?leftOutSays(td):food?`This is what you ate on complete days, set against your weight trend. The watch is used again once ${MIN_BURN_DAYS} of the last 14 days count.`:right?'The watch correction compares your food and weight trend with what the watch reported. It assumes partial days look like complete ones.':`${watched?'The burn from your watch is not corrected yet. To correct it':'To use your own numbers'}, add ${need?plural(need,'more complete day')+(watched?' with Health data':''):'enough complete days'}${td.kgPerDay===null||td.weighIns<weighs?` and ${weighs} weigh-ins across 10 days`:''}.`}</p>
  <div class="btns"><button class="btn" data-a="healthManual">Enter burn</button></div>
  ${workoutList()}
  </div></div>`;
}
/* workouts from Apple Health, newest first. Their energy is part of the day's burn, so it is only shown, never added */
function workoutList(){
  const all=Object.keys(S.workouts).sort().reverse().flatMap(k=>[...S.workouts[k]].reverse().map(w=>({...w,k})));
  if(!all.length)return '';
  const more=moreRows('health-workouts',all.length,'workouts');
  return `<div style="margin-top:12px">${sech('Workouts','from Apple Health')}<div class="stack"><p class="note">Their energy is already in the day’s burn. It is never added again.</p>
  <div class="card list">${all.slice(0,more?LIFT_ROWS:all.length).map(w=>`<div class="row"><span class="nm">${esc(kindOf(w))}<small>${shortDate(w.k)} · ${fmt(w.min)} min</small></span>${w.kcal!=null?`<span class="k">${fmt(w.kcal)}<small>kcal</small></span>`:''}</div>`).join('')}${more}</div></div></div>`;
}

/* ---------- training progress ---------- */
/* Only ticked sets count. A lift is found by exercise id, never by slot, so a swapped set counts for what was done */
const LIFT_EMPTY='Log a set to see your progress here.';
const ticked=b=>b.sets.filter(x=>x.done);
const firstDate=list=>list.map(x=>x.date).filter(Boolean).sort()[0]||null;
function trHistory(){ // the blocks, oldest first, by the first day a set was ticked. Undated: the current one late, an untrained one last
  const key=b=>{const l=ticked(b);return firstDate(l)||(!l.length?'9999':b.program.block===S.training.current?'9998':'')};
  return Object.values(blocks()).sort((a,z)=>key(a).localeCompare(key(z)));
}
function liftNames(){ // every exercise in a program or with a ticked set, by id: the current block's first, in program order
  const out=new Map(),list=Object.values(blocks()).sort((a,z)=>(z.program.block===S.training.current)-(a.program.block===S.training.current));
  const add=(b,id,was)=>{if(!out.has(id))out.set(id,hasKey(b.program.exercises,id)?b.program.exercises[id].name:was)};
  for(const b of list)for(const cy of b.program.cycles)for(const d of b.program.plans[cy.plan])for(const x of d.slots)add(b,x.exercise);
  for(const b of list)for(const x of ticked(b))add(b,x.exercise,x.name);
  return out;
}
const e1rm=(weight,reps)=>weight*(1+reps/30); // estimated one-rep max
/* one exercise, per block and cycle: the best set and the total lifted, loads in kg. reps: no set of it has a weight,
   so its best reps stand in for the estimate. value is null for a cycle with no weight on a weighted exercise */
function liftStats(id){
  const of=trHistory().map(b=>({b,sets:ticked(b).filter(x=>x.exercise===id&&x.reps>0)})).filter(x=>x.sets.length);
  const reps=!of.some(x=>x.sets.some(y=>y.weight>0)),score=x=>reps?x.reps:x.weight>0?e1rm(x.weight,x.reps):0;
  return {reps,blocks:of.map(({b,sets})=>({b,cycles:[...new Set(sets.map(x=>x.cycle))].sort((x,y)=>x-y).map(c=>{
    const l=sets.filter(x=>x.cycle===c),best=l.reduce((a,x)=>score(x)>score(a)||score(x)===score(a)&&x.reps>a.reps?x:a);
    return {c,hold:l.every(x=>trHolds(b,c,x.day)),date:best.date||firstDate(l),weight:best.weight,reps:best.reps,value:score(best)||null,total:l.reduce((n,x)=>n+(x.weight||0)*x.reps,0)};
  })}))};
}
function liftNow(){ // the exercise on screen: the one chosen, else the first with a set. null until a set is ticked
  if(!Object.values(blocks()).some(b=>ticked(b).length))return null;
  const names=liftNames(),id=names.has(ui.lift)?ui.lift:[...names.keys()].find(x=>liftStats(x).blocks.length)||names.keys().next().value;
  const s=liftStats(id),pts=s.blocks.flatMap(x=>x.cycles).filter(x=>x.value!=null);
  const shown=x=>s.reps?x.value:r0(toDisp(x.value)),amount=v=>s.reps?plural(v,'rep'):v+' '+wUnit();
  const last=pts[pts.length-1],two=compared(pts),from=two[0],to=two[two.length-1],d=to?shown(to)-shown(from):0;
  const span=to?pts.indexOf(to)-pts.indexOf(from)+1:0; // the cycles the title's change runs over
  return {id,names,name:names.get(id),s,pts,shown,amount,last,span,
    what:s.reps?'Best set':'Estimated one-rep max',word:d===0?'level':(d>0?'up ':'down ')+amount(Math.abs(d))};
}
function liftChart(l){ // one dot per cycle, a line per block, and a rule between blocks
  const none=text=>`<div class="card ahead chartcard">${fig(3)}${chartTitle(esc(l.name))}<div class="empty">${tor('asleep')}${text}</div></div>`;
  if(!l.last)return none(`No ticked set of ${esc(l.name)} with reps yet.`);
  const W=chartW,H=200,L=40*chartGrow(),R=58*chartGrow(),T=12,B=30;
  let total=0; // each block takes a place for every cycle of its program, one block after the other
  const spans=l.s.blocks.map(x=>({...x,pts:x.cycles.filter(c=>c.value!=null)})).filter(x=>x.pts.length).map(x=>{
    const n=Math.max(x.b.program.cycles.length,x.cycles[x.cycles.length-1].c+1),off=total;total+=n;return {...x,off,n}});
  const vs=l.pts.map(l.shown);let lo=Math.min(...vs),hi=Math.max(...vs);const pad=Math.max((4-(hi-lo))/2,(hi-lo)*0.15);lo=Math.max(0,lo-pad);hi+=pad;
  const X=i=>total>1?L+(W-L-R)*i/(total-1):(L+W-R)/2,Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const set=c=>c.weight>0?`${r2(toDisp(c.weight))} ${wUnit()} × ${c.reps}`:plural(c.reps,'rep');
  const points=[];
  const lines=spans.map((x,i)=>{
    const pts=x.pts.map(c=>({x:X(x.off+c.c),y:Y(l.shown(c)),v:l.shown(c),c:c.c,date:c.date,tip:`Cycle ${c.c+1}${c.date?' · '+shortDate(c.date):''}: ${set(c)}${l.s.reps?'':`<br><span>Estimate ${l.amount(l.shown(c))}</span>`}`}));
    points.push(...pts);
    const from=X(x.off),to=X(x.off+x.n-1),split=i?(X(x.off-1)+from)/2:0;
    return (i?`<line class="split" x1="${split}" x2="${split}" y1="${T}" y2="${H-B}"/>`:'')
      +`<polyline class="trend" points="${pts.map(p=>p.x+','+p.y).join(' ')}"/>${pts.map(p=>`<circle class="mark" cx="${p.x}" cy="${p.y}" r="4"/>`).join('')}`
      +`<text x="${from}" y="${H-8}"${total>1?'':' text-anchor="middle"'}>C1</text>`+(to-from<44*chartGrow()?'':`<text x="${to}" y="${H-8}" text-anchor="end">C${x.n}</text>`);
  }).join('');
  charts.liftchart=points;
  const end=points[points.length-1];
  const said=`${l.what} by cycle. ${chartSaid(points,p=>p.v,p=>`${l.amount(p.v)} in cycle ${p.c+1}${p.date?', '+shortDate(p.date):''}`)}`;
  const title=esc(l.name)+(l.span<2?'':` is ${l.word} ${l.word==='level'?'over':'in'} ${l.span} cycles`);
  return `<div class="card chartcard">${fig(3)}${chartTitle(title)}<div class="chart" id="liftchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}. ${said}">
  ${chartGrid(L,W-R,T,H-B)}${[lo+(hi-lo)*0.1,(lo+hi)/2,hi-(hi-lo)*0.1].map(t=>`<text x="${L-6}" y="${Y(t)+4}" text-anchor="end">${r0(t)}</text>`).join('')}
  <line class="base" x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}"/>${lines}
  <text class="val" x="${end.x+9}" y="${end.y+4}">${l.shown(l.last)}</text>
  <line class="cross" y1="${T}" y2="${H-B}" style="display:none"/>
  <circle class="mark crossdot" r="5" style="display:none"/>
  </svg><div class="tip"></div></div>
  <p class="note under">Dots: each cycle’s best set, ${l.s.reps?'in reps':'as estimated one-rep max in '+wUnit()}.${spans.length>1?' The upright line parts the blocks: '+spans.map(x=>esc(x.b.program.name)).join(', then ')+'.':''} Touch the chart for values.</p></div>`;
}
const blockHead=b=>`<div class="bhead"><span class="micro">Block</span><b>${esc(b.program.name)}</b></div>`;
const LIFT_ROWS=8;
const moreRows=(key,n,what)=>n>10&&!(ui.all||{})[key]?`<button class="row rm" data-a="liftAll" data-k="${esc(key)}">Show all ${n} ${what}</button>`:'';
function liftRows(l){ // per cycle, oldest first. A long list shows its latest rows until asked for all
  const all=l.s.blocks.flatMap(x=>x.cycles.map(c=>({...c,b:x.b}))),more=moreRows('cycles',all.length,'cycles');
  let was=null;
  return `<div class="card list lifts">${more}`+all.slice(more?-LIFT_ROWS:0).map(x=>{
    const head=x.b===was?'':blockHead(was=x.b),set=x.weight>0?`${r2(toDisp(x.weight))} ${wUnit()} × ${x.reps}`:plural(x.reps,'rep');
    const value=x.value==null?'':l.s.reps?`${x.value}<small>${x.value===1?'rep':'reps'}</small>`:`${l.amount(l.shown(x))}<small>estimate</small>`;
    return head+`<div class="row"><span class="nm">Cycle ${x.c+1}${x.date?' · '+shortDate(x.date):''}<small>Best set ${set}${l.s.reps?'':`<br>Total lifted ${fmt(toDisp(x.total))} ${wUnit()}`}</small></span><span class="k">${value}</span></div>`;
  }).join('')+'</div>';
}
function trLengths(b){ // the minutes of each workout with a ticked set, in program order
  const done=new Set(ticked(b).map(x=>trKey(x.cycle,x.day)));
  // the date the week view gives the workout. The start time's date moves with the phone's zone, so only if no set has one
  const began=new Map(trRuns().filter(w=>w.b===b).map(w=>[trKey(w.c,w.sets[0].x.day),w.date]));
  return Object.entries(b.times).filter(([k,t])=>done.has(k)&&t.end>t.start).map(([k,t])=>{
    const[c,d]=k.split('|').map(Number),cy=b.program.cycles[c],day=cy&&b.program.plans[cy.plan][d];
    return {c,d,min:r0((t.end-t.start)/6e4),date:began.get(k)||ymd(new Date(t.start)),name:day?day.name:'Day '+(d+1)};
  }).sort((x,y)=>x.c-y.c||x.d-y.d);
}
function lengthCard(b){
  const all=trLengths(b),limit=b.program.minuteCap,key='times:'+b.program.block,more=moreRows(key,all.length,'workouts');
  const over=all.filter(x=>x.min>limit).length;
  const line=all.length?`${plural(all.length,'workout')}, ${plural(r0(mean(all.map(x=>x.min))),'minute')} on average.`+(limit?` ${over||'None'} over the ${limit} minute limit.`:'')
    :'No workout with a length yet.';
  return `<div class="card list">${blockHead(b)}<p class="note bsum">${line}</p>${more}`+all.slice(more?-LIFT_ROWS:0).map(x=>
    `<div class="row"><span class="nm">Cycle ${x.c+1} · ${esc(x.name)}<small>${shortDate(x.date)}${x.min>limit?' <span class="chip coral">over limit</span>':''}</small></span><span class="k">${x.min}<small>min</small></span></div>`).join('')+'</div>';
}
const trTotal=p=>p.cycles.reduce((n,c)=>n+p.plans[c.plan].reduce((m,d)=>m+d.slots.reduce((k,s)=>k+s.sets,0),0),0); // the program's sets
function pTraining(){
  const l=liftNow();
  if(!l)return `<div class="sec" id="training"><div class="card ahead"><div class="empty">${tor('asleep')}<p>${LIFT_EMPTY}</p><button class="btn" data-a="tab" data-t="train">Go to Train</button></div></div></div>`;
  const list=trHistory();
  return `<div id="training"><label class="field" style="margin-bottom:22px"><span class="micro">Exercise</span><select id="liftpick">${[...l.names].map(([id,n])=>`<option value="${esc(id)}"${id===l.id?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`
    +`<div class="sec">${l.s.reps?sech('Best reps'):sech(l.what,wUnit())}${liftChart(l)}</div>`
    +(l.s.blocks.length?`<div class="sec">${sech('Best set','by cycle')}${liftRows(l)}</div>`:'')
    +`<div class="sec">${sech('Workout length')}<div class="stack">${list.map(lengthCard).join('')}</div></div>`
    +`<div class="sec">${sech('Sets done','to '+shortDate(today()))}<div class="card">${list.map(b=>{const n=ticked(b).length,of=trTotal(b.program);
      return `<div class="done-of"><span class="micro">Block</span>${kv(esc(b.program.name),fmt(Math.min(n,of))+' of '+fmt(of)+' sets'+(n>of?', '+fmt(n-of)+' extra':''))}<div class="meter"><i class="done" style="width:${clamp(n/of*100,0,100)}%"></i></div></div>`}).join('')}</div></div>`
    +`<details><summary>How the numbers work</summary><p class="note">Estimated one-rep max is weight × (1 + reps ÷ 30), from the best set of each cycle.</p><p class="note">Total lifted is weight × reps, added up. Only ticked sets count, and warm-up sets do not.</p></details></div>`;
}
const signed=(n,dp)=>{const v=+n.toFixed(dp);return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(dp)};
const signedK=n=>(r0(n)>0?'+':r0(n)<0?'−':'')+fmt(Math.abs(n));
function avgW(k){const v=[];for(let i=0;i<7;i++){const w=S.weights[addDays(k,-i)];if(w!=null)v.push(w)}return v.length>=2?mean(v):null}
/* the average the Weight page shows: of the 7 days up to the last weigh-in, not up to today. "To go", the goal date and
   the pace go by it, so they stay put when the weigh-ins stop. With a day `by` that is over, it is up to the last
   weigh-in on or before that day. null with none.
   A stored date that no calendar has, such as Nov 40, finds nothing in those days: that weigh-in alone then */
function lastAvg(by){
  const k=Object.keys(S.weights).filter(d=>!(by<today())||d<=by).sort().pop();
  return k?avgOf(d=>S.weights[d],k)??S.weights[k]:null;
}
/* how many days before k the weigh-ins of its 7 days were taken, on average */
const avgAge=k=>mean([0,1,2,3,4,5,6].filter(i=>S.weights[addDays(k,-i)]!=null));
/* every workout with a ticked set, by the day it began: a workout is one day of a program, and all its ticked sets
   count on the earliest date among them. A set without a date is in none. unfit: brought over with no place in the program */
function trRuns(){
  const runs=[];
  for(const b of Object.values(blocks())){
    const by=new Map();
    for(const[list,unfit]of[[b.sets,false],[b.unfit||[],true]])for(const x of list){
      if(!x.done||!x.date)continue;
      const key=trKey(x.cycle,x.day),w=by.get(key)||{b,c:x.cycle,date:x.date,sets:[]};
      w.sets.push({x,unfit});if(x.date<w.date)w.date=x.date;
      by.set(key,w);
    }
    runs.push(...by.values());
  }
  return runs;
}
/* the training days a week of block b's cycle c. null where the program has no such cycle */
function daysAWeek(b,c){
  if(!b.program.cycles[c])return null;
  const n=b.program.plans[b.program.cycles[c].plan].length,len=b.program.volume&&b.program.volume.cycleDays;
  return len?Math.max(1,Math.round(n*7/len)):n;
}
/* the workouts begun in the week from `start` and their ticked sets, by the day each began.
   planned is the days a week the food counts. For this week that is the number the food holds, when it follows the
   training days: a block or program loaded in the middle of the week waits for Monday. Else it is the plan of the week's
   first workout, with none of the last one before it, and this week of the workout up next. A finished block plans
   nothing for a week not begun. With volume.cycleDays, a cycle is not a week, and planned is one week's share of those
   days */
function weekTraining(start){
  const end=addDays(start,6),runs=trRuns(),sets={};
  const began=runs.filter(w=>w.date>=start&&w.date<=end);
  for(const w of began)sets[w.date]=(sets[w.date]||0)+w.sets.length;
  const known=runs.filter(w=>w.date<=end&&daysAWeek(w.b,w.c)).sort((a,z)=>a.date.localeCompare(z.date)||a.c-z.c);
  const cur=blocks()[S.training&&S.training.current],of=known.find(w=>w.date>=start)||known[known.length-1];
  const now=start===monday(today()),next=!began.length&&now,held=now&&S.targets.trainFrom&&S.targets.trainPlan;
  const nothingLeft=next&&(!cur||trOver(cur));
  return {sets,workouts:began.length,total:began.reduce((n,w)=>n+w.sets.length,0),
    planned:nothingLeft?null:held&&held.week===start&&held.days?held.days:next?daysAWeek(cur,trStart(cur).c):of?daysAWeek(of.b,of.c):null};
}
function weekStats(start){
  const td=tdee(),f=td.calibrated?td.factor:1,all=[];for(let i=0;i<7;i++)all.push(addDays(start,i));
  const days=all.filter(k=>k<=today()),end=days[days.length-1];
  const logged=days.filter(k=>entries(k).length),comp=days.filter(isComplete),both=comp.filter(countsBurn),hd=days.filter(countsBurn);
  const a=avgW(end),b=avgW(addDays(start,-1)),goal=goalOfDays(days);
  const last=days.filter(k=>goalOn(k)===goal).pop(),step=planKcal(goal,pctOn(last,goal),lastAvg(end));
  const aims=comp.map(k=>targetsOn(k).kcal); // what the complete days aimed at, to set beside what was eaten
  const weighed=ks=>ks.map(k=>S.weights[k]).filter(w=>w!=null),mine=weighed(days),prior=weighed(all.map(k=>addDays(k,-7)));
  const trend=weightTrend(end).kgPerDay;
  return {goal,last,train:weekTraining(start),trendKg:trend===null?null:trend*7,wAvg:mine.length?mean(mine):null,wPrior:prior.length?mean(prior):null,all,days,end,logged,comp,td,bothN:both.length,burnDays:hd.length,
    target:aims.length?mean(aims):aimFor(false).kcal,
    intake:comp.length?mean(comp.map(dayKcal)):null,
    intakeAll:logged.length?mean(logged.map(dayKcal)):null,
    protein:comp.length?mean(comp.map(k=>sum(entries(k)).p)):null,
    burn:hd.length?mean(hd.map(healthTotal)):null, // what the watch said, with no correction
    expKg:both.length?mean(both.map(k=>dayKcal(k)-healthTotal(k)*f))*7/KCAL_PER_KG:null,
    planKg:step===null?null:(step+overOn(last))*7/KCAL_PER_KG,
    actKg:a!==null&&b!==null&&mine.length>=2?(a-b)/(days.length+avgAge(addDays(start,-1))-avgAge(end))*7:null, // per the days between the two averages
    weighIns:days.filter(k=>S.weights[k]!=null).length,
    bf:avgOf(bodyFat,end),bfPrev:avgOf(bodyFat,addDays(start,-1)),fk:avgOf(fatKg,end),lk:avgOf(leanKg,end)};
}
/* a row of the week: the day, the food against its target, then the sets and the weight. A day ahead is dashed, and is
   called Training or Rest only once it was marked: a ticked set, which else makes the difference, is not there yet */
function dayLine(k,sets){
  const t=today(),fut=k>t,now=k===t,v=fut?0:dayKcal(k),aim=targetsOn(k).kcal,over=r0(v)>r0(aim),done=!fut&&isComplete(k),w=fut?null:S.weights[k];
  // a complete day is lime, today's food so far aqua, a past day still open sun, and what is over the target coral
  const seg=(n,cls)=>`<i class="${cls}" style="width:${clamp(n/Math.max(v,aim,1)*100,0,100)}%"></i>`;
  const bar=v?seg(over?aim:v,done?'done':now?'':'open')+(over?seg(v-aim,'past'):''):'';
  const unsaid=fut&&(S.log[k]||{}).train===undefined,kind=now?'Today':unsaid?'':isTraining(k)?'Training':'Rest',says=(now&&!done?' so far':'')+(over?', over':'');
  const weight=w!=null?r1(toDisp(w)):null;
  const label=[niceDate(k),now?'today':kind&&kind.toLowerCase()+' day',`food ${v?fmt(v):'none'} of ${fmt(aim)} kcal${says}`,done?'complete':fut||now?'':'open',
    sets?plural(sets,'set'):'no sets',weight===null?'no weigh-in':'weight '+weight+' '+wUnit()].filter(Boolean).join(', ');
  return `<button class="row dayline" data-a="goDay" data-k="${k}" aria-label="${label}" ${fut?'disabled':''}><span class="wd">${parseD(k).toLocaleDateString('en-US',{weekday:'short'})}${kind&&`<small>${kind}</small>`}</span><span class="food"><span class="meter${fut?' ahead':''}">${bar}</span>${fut?'':`<span class="of">${v?fmt(v):'—'} of ${fmt(aim)}${says}</span>`}</span><span class="n">${sets||'—'}</span><span class="n">${weight===null?'—':weight}</span></button>`;
}
function weekTotals(s,cur){
  const u=wUnit(),last=s.all[6],sameMonth=parseD(ui.week).getMonth()===parseD(last).getMonth()&&!oldDay(ui.week),tr=s.train;
  const fig=(label,v,under)=>`<div><div class="micro">${label}</div><div class="fig">${v}</div>${under?`<div class="under">${under}</div>`:''}</div>`;
  const diff=s.wAvg!==null&&s.wPrior!==null?r1(toDisp(s.wAvg)-toDisp(s.wPrior)):null,before=cur?'last week':'the week before';
  const change=s.wAvg===null?'no weigh-ins':diff===null?'no weigh-ins '+before:diff===0?'same as '+before:`${Math.abs(diff)} ${u} ${diff<0?'under':'over'} ${before}`;
  return `<div class="card totals"><div class="subtop"><div><div class="micro">${cur?'This week':'Past week'}</div><div class="big">${shortDate(ui.week)} – ${sameMonth?parseD(last).getDate():shortDate(last)}</div></div>
  <div class="datenav"><button class="btn round" data-a="week" data-n="-1" aria-label="Previous week">‹</button>${cur?'':'<button class="btn round" data-a="week" data-n="1" aria-label="Next week">›</button>'}</div></div>
  <div class="pair">${fig('Average food',s.intake!==null?fmt(s.intake)+' kcal':'—',s.comp.length?plural(s.comp.length,'complete day'):'')}${fig('Average weight',s.wAvg!==null?r1(toDisp(s.wAvg))+' '+u:'—',change)}</div>
  <div class="pair">${fig('Workouts',tr.workouts||'—',tr.planned?'of '+tr.planned+' planned':Object.keys(blocks()).length?'plan unknown':'no program yet')}${fig('Sets',tr.total||'—')}</div></div>`;
}
const ON_PACE_LB=0.2; // a week, either side of the plan, that still counts as on pace
const FAST_GAIN=0.5; // percent of body weight a week. A bulk that gains faster adds mostly fat
/* the warning for a bulk that gains too fast, by the 28-day trend: pct is percent of body weight a week */
const fastGainNote=(goal,pct)=>goal==='bulk'&&r2(pct)>FAST_GAIN?`<p class="note warn">Trend is +${r2(pct)}% of body weight a week, above the ${FAST_GAIN}% guideline for a bulk, so more of it is fat. The first weeks include water. If it holds for 2 to 3 weeks, lower your pace.</p>`:'';
/* the Pace card's answer: the 28-day weight trend against the goal's planned change, both in kg a week */
function paceSays(plan,trend,cur,goal){
  if(plan===null)return 'A custom target has no planned pace.';
  if(trend===null)return 'Too soon to judge your pace. It needs 5 weigh-ins over 10 days.';
  const tenths=kg=>Math.round(kg/KG_PER_LB*10),you=cur?'You are':'You were'; // judged on the pounds as shown
  const way=plan<0?'losing':'gaining';
  const near=Math.abs(tenths(trend)-tenths(plan))<=ON_PACE_LB*10;
  // first: no move is never on pace, however small the plan. Maintain plans one only by food on top, and near is near
  if(plan&&tenths(trend)*plan<=0&&!(near&&goal==='maintain'))return `${you} not ${way}.`;
  if(near)return you+' on pace.';
  if(!plan)return `${you} ${trend<0?'losing':'gaining'} weight.`;
  return `${you} ${way} ${Math.abs(trend)>Math.abs(plan)?'faster':'slower'} than planned.`;
}
function pWeek(){
  const s=weekStats(ui.week),cur=ui.week===monday(today());
  const dp=wUnit()==='lb'?1:2,pace=kg=>signed(toDisp(kg),dp)+' '+wUnit()+'/wk';
  const row=(name,kg,more='')=>kg===null?'':kv(name,pace(kg)+more); // no row without a value
  let h=`<div class="sec"><div class="stack">
  ${cur?goalNotice():''}${weekTotals(s,cur)}
  <div class="card list"><div class="dayline dayhead" aria-hidden="true"><span>Day</span><span>Food</span><span>Sets</span><span>Weight</span></div>${s.all.map(k=>dayLine(k,s.train.sets[k])).join('')}</div></div></div>`;
  h+=`<div class="sec">${sech('Pace',s.weighIns+' weigh-in'+(s.weighIns===1?'':'s'))}<div class="stack">
  <div class="card pacecard">
    <p class="ans"><b>${paceSays(s.planKg,s.trendKg,cur,s.goal)}</b></p>
    ${row('Plan · '+goalName(s.goal),s.planKg)}${row('Scale, 28-day trend',s.trendKg)}${row('From intake − burn',s.expKg,' · '+plural(s.bothN,'day'))}${row('Scale, 7-day average',s.actKg)}
    ${s.bf!==null?kv('Body fat, 7-day average',r1(s.bf)+'%'+(s.bfPrev!==null?' · '+signed(s.bf-s.bfPrev,1)+' points':'')):''}
  </div>
  ${cur&&s.trendKg!==null?fastGainNote(s.goal,s.trendKg/lastAvg(s.end)*100):''}
  <p class="note">${s.actKg===null?'Scale pace needs 2 or more weigh-ins in this week and in the week before.':'Judge pace across 2 to 3 weeks, not one.'}${s.planKg===null?'':` On pace means the 28-day trend is within ${r2(toDisp(ON_PACE_LB*KG_PER_LB))} ${wUnit()} a week of plan.`}</p>
  ${weekNext(s)[1]==='data-a="copyWeek"'?'':'<button class="btn full" data-a="copyWeek">Copy week summary</button>'}
  </div></div>`;
  return h;
}

/* ---------- actions ---------- */
Object.assign(A,{
  week(d){const k=addDays(ui.week,7*+d.n);if(k>monday(today()))return;ui.week=k;render()},
  range(d){ui.range=+d.n;render()},
  metric(d){ui.metric=d.m;render()},
  copyWeek(){copyText(weekText(ui.week),'Week summary copied','Week summary')},
  pgOpen(d){ui.pg=d.p;if(d.id)ui.lift=d.id;if(d.p==='week')ui.week=monday(today());ui.span=d.p==='score'?'month':null;window.scrollTo(0,0);render();if(ui.span)askBodyWeek()},
  pgBack(){ui.pg=ui.span=null;window.scrollTo(0,0);render();askProgress()},
  liftAll(d){(ui.all||(ui.all={}))[d.k]=true;render()},
});
