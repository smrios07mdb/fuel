'use strict';
/* Body age: its row on Today and the page behind it (docs/body.md, "Body age", and docs/design/jan01-body-age). The app
   works out every number (BodyAgeReply.swift in apple/FuelCore). This page draws them and picks the words */

/* ---------- the numbers ---------- */
const hasAge=()=>!!(window.fuelHealth&&window.fuelHealth.bodyAge);
let bodyAge=null; // the app's last answer
const ageRead=()=>!!(bodyAge&&bodyAge.ok&&isNum(bodyAge.age)); // an age is there to show
function askAge(){
  if(!hasAge()||!healthOn()||unopened)return;
  try{window.fuelHealth.bodyAge()}catch(e){ageArrived(JSON.stringify({ok:false}))}
}
function ageArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||r.ok&&!Array.isArray(r.inputs))r={ok:false};
  if(!r.ok&&bodyAge&&bodyAge.ok&&document.hidden)return; // the phone is locked. What is here stands
  bodyAge=r;
  if(ui.tab==='today')showAdded();
}
/* what stands in the way of an age, the first that has to be dealt with */
const ageStop=a=>['noBirthDate','birthDateNotRead','reading','missingInputs','noLevel'].find(w=>(a.why||[]).includes(w))||'';
/* the fewest days any input the age needs has of the days it needs */
const AGE_NEEDS=[['sleep','Hours asleep'],['onTime','Sleep on time'],['steps','Steps'],['easy','Workouts'],['resting','Resting heart rate']];
const ageDays=(a,id)=>Math.min(a.leastDays,(a.inputs.find(n=>n.id===id)||{}).days||0);
const ageHas=a=>Math.min(...AGE_NEEDS.map(([id])=>ageDays(a,id)));

/* ---------- the row on Today ---------- */
const AGE_NAME='Body age';
function ageUnder(a){ // the line under its name
  if(!a||ageRead())return 'estimate, against real age';
  if(!a.ok)return 'not worked out';
  const stop=ageStop(a);
  return stop==='missingInputs'?`${ageHas(a)} of the ${a.leastDays} days it needs`:stop==='reading'?'reading Apple Health'
    :stop==='noLevel'?'needs your band’s age':'needs your birth date';
}
const ageApart=a=>Math.abs(a.diff).toFixed(1);
const ageWord=a=>a.diff<0?'younger':'older';
/* how far from his real age. Within half a year it says neither good nor more */
const ageTone=a=>a.diff<=-.5?' lime':a.diff>=.5?' pink':'';
const ageSays=a=>a.diff===0?'The same as your real age':`${ageApart(a)} years ${ageWord(a)} than your real age`;
function ageChip(a,short){
  const words=a.diff===0?(short?'Same':'The same'):short?ageApart(a):`${ageApart(a)} years ${ageWord(a)}`;
  return `<span class="chip${ageTone(a)}">${a.diff?arrow(a.diff>0):''}<span aria-hidden="true">${words}</span></span>`;
}
function ageRow(){
  const a=bodyAge,read=ageRead();
  return `<button class="row hread agerow" data-a="cardOpen" data-id="age">${hicon('age')}<span class="nm">${AGE_NAME}<small>${ageUnder(a)}</small></span><span class="hend"><span class="val"><b>${
    read?a.age.toFixed(1):NONE}</b>${read?'<i class="sr"> years</i>':''}</span>${read?ageChip(a,true)+`<i class="sr">${ageSays(a)}</i>`:''}${CHEV}</span>${opensWords(AGE_NAME)}</button>`;
}

/* ---------- the twist ---------- */
/* Two ribbons that pass in front of and behind each other, drawn along u from 0 to L with v across (round 3 of
   docs/design/jan01-body-age). Each is cut where it turns, so that a piece is wholly in front or wholly behind: the
   rungs come first, then the pieces behind, then those in front */
function helix({L,A,P,phi0,w,rungs,dash}){
  const f=n=>(Math.round(n*10)/10).toString(),phi=u=>phi0+2*Math.PI*u/P,v=(k,u)=>k*A*Math.sin(phi(u));
  const cuts=[0];
  for(let n=Math.ceil((phi0-Math.PI/2)/Math.PI);;n++){
    const u=(Math.PI/2+n*Math.PI-phi0)*P/(2*Math.PI);
    if(u>=L-.01)break;
    if(u>.01)cuts.push(u);
  }
  cuts.push(L);
  const pieces=[];
  for(const k of [1,-1])for(let i=0;i<cuts.length-1;i++)
    pieces.push({k,a:cuts[i],b:cuts[i+1],front:k*Math.cos(phi((cuts[i]+cuts[i+1])/2))>0,first:i===0,last:i===cuts.length-2});
  const stroke='fill="none" style="stroke:var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const piece=s=>{
    const h=w/2,n=28,a=s.first?-h:s.a,b=s.last?L+h:s.b,cut=u=>Math.max(0,Math.min(L,u)); // the two ends are cut straight across
    const pts=Array.from({length:n+1},(_,j)=>{const u=a+(b-a)*j/n;return [u,v(s.k,u)]});
    if(dash)return `<path d="M${pts.map(([u,y])=>`${f(u)} ${f(y)}`).join('L')}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>`;
    const e1=pts.map(([u,y])=>`${f(cut(u-h))} ${f(y)}`),e2=pts.map(([u,y])=>`${f(cut(u+h))} ${f(y)}`);
    return `<path d="M${e1.join('L')}L${[...e2].reverse().join('L')}Z" style="fill:var(--${s.front?'white':'violet-tint'})"/><path d="M${e1.join('L')}M${e2.join('L')}${
      s.first?`M${e1[0]}L${e2[0]}`:''}${s.last?`M${e1.at(-1)}L${e2.at(-1)}`:''}" ${stroke}/>`;
  };
  const rung=r=>{
    const y=A*Math.abs(Math.sin(phi(r.u))),d=`M${f(r.u)} ${f(-y)}V${f(y)}`;
    if(dash)return `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 5" stroke-linecap="round"/>`;
    // what adds years is also in two halves, so that colour is never the only sign
    return `<path class="rung ${r.fill}" d="${d}" fill="none" style="stroke:var(--ink)" stroke-width="20"/><path d="${d}" fill="none" style="stroke:var(--${r.fill})" stroke-width="14"/>${
      r.fill==='pink'?`<path d="M${f(r.u-7)} 0h14" ${stroke}/>`:''}`;
  };
  return rungs.map(rung).join('')+pieces.filter(s=>!s.front).map(piece).join('')+pieces.filter(s=>s.front).map(piece).join('');
}
/* every row that counts: each input, and what the level adds beside the watch's own VO2 max */
const ageYears=a=>[...a.inputs.map(n=>n.years),a.levelYears].filter(isNum);
function ageSums(a){
  const years=ageYears(a),sum=list=>list.reduce((s,y)=>s+Math.abs(y),0);
  const takes=sum(years.filter(y=>y<0)),adds=sum(years.filter(y=>y>0));
  return {takes,adds,share:takes+adds?takes/(takes+adds):.5};
}
const RUNGS=6;
/* how many of the six rungs are lime: the share of the years that is taken, with one at least of each kind that is there */
function ageLimes(a){
  const s=ageSums(a);
  return Math.max(s.takes?1:0,Math.min(RUNGS-(s.adds?1:0),Math.round(s.share*RUNGS)));
}
/* upright: three half turns, and the lime rungs from the top. null: no age yet, all of it dashed */
function ageTwist(a){
  const P=156,e=13,lime=a?ageLimes(a):0;
  const us=[0,1,2].flatMap(h=>[-20,20].map(d=>e+(h+.5)*P/2+d));
  const rungs=us.map((u,i)=>({u,fill:RUNGS-1-i<lime?'lime':'pink'}));
  return `<svg class="twist" viewBox="0 0 112 272" aria-hidden="true"><g transform="translate(56 266) rotate(-90)">${
    helix({L:3*P/2+2*e,A:43,P,phi0:-2*Math.PI*e/P,w:12,rungs,dash:!a})}</g></svg>`;
}
const ageKey=(fill,halves)=>`<svg viewBox="0 0 26 16"><rect x="1.500" y="1.500" width="23" height="13" rx="3" style="fill:var(--${fill});stroke:var(--ink)" stroke-width="2"/>${
  halves?'<path d="M13 1.500v13" style="stroke:var(--ink)" stroke-width="2"/>':''}</svg>`;

/* ---------- the page ---------- */
const ageTop=week=>`<div class="readytop pagetop"><button class="btn round" data-a="cardClose" data-back aria-label="Back to ${backName()}">${chevron(-1)}</button><div><div class="micro">${
  week?'Worked out on '+written(week,{weekday:'long',month:'short',day:'numeric'}):'Not worked out yet'}</div><h1>${AGE_NAME}</h1></div></div>`;
function vAge(){
  const a=bodyAge;
  if(!a)return ageTop()+pageCols(waitRow('Working out your body age…'));
  if(!a.ok)return ageTop()+pageCols(failBox('Body age could not be worked out. Unlock the phone, then tap Try again.',tryAgain('ageAsk')));
  if(!ageRead())return ageTop()+ageNone(a);
  return ageTop(a.week)+pageCols(ageHero(a)+agePace(a),ageMoves(a),ageHelp(a)+ageBand(a)+ageWhat(true));
}
function ageHero(a){
  const s=ageSums(a);
  return `<div class="heroblock agehero"><p class="sr">${AGE_NAME} ${a.age.toFixed(1)} years, an estimate. ${ageSays(a)}, ${a.real.toFixed(1)}.</p><div class="side">${ageTwist(a)}<div>
    <p class="agenum" aria-hidden="true"><b>${a.age.toFixed(1)}</b> <span>years</span> <span class="chip">estimate</span></p>
    <p class="agegap" aria-hidden="true">${ageChip(a)} <span>${a.diff?'than':'as'} your real age, ${a.real.toFixed(1)}</span></p>
    <div class="agekey" aria-hidden="true"><span>${ageKey('lime')}takes ${s.takes.toFixed(1)} years</span><span>${ageKey('pink',true)}adds ${s.adds.toFixed(1)}</span></div></div></div>
    <p class="agenote">Give or take 2 years, so watch the trend more than the number. Not a medical test.</p></div>`;
}
function agePace(a){
  const kicker='Pace of ageing: your last 30 days against your 6 months',x=a.pace;
  if(!isNum(x))return rcard(kicker,'No pace yet.',rnote('It needs more readings in your last 30 days.'));
  // from the two ages, not from the pace: which pace a month like the 6 months gives is the app's to say
  const by=a.monthAge-a.age,word=Math.abs(by)<.05?'matched':by<0?'were better than':'were worse than';
  return rcard(kicker,`${x.toFixed(1)}x. Your last 30 days ${word} your 6 months.`,
    `<div class="rbar pacebar" role="img" aria-label="Pace ${x.toFixed(1)}x, on a line from minus 1x to 3x"><div class="rtrack"></div><i class="onex"></i><div class="mk" style="left:calc(${(x+1)/4*100}% - 6px)">${arrow(false)}</div></div>
    <div class="ends ends3" aria-hidden="true"><span>−1x, slower</span><span>1x</span><span>3x, faster</span></div>
    <div class="rsums">${rsum('Last 6 months',a.age.toFixed(1)+' years')}${rsum('Last 30 days alone',a.monthAge.toFixed(1)+' years')}</div>
    <p class="note">At 1x your body ages a year in a year. Pace tells how the last month went, not what comes next. It is not proven: it is fitted to one band’s numbers.</p>`);
}
/* each input: its name, the unit under it, how a value is written, its drawing and the page it opens */
const whole=v=>commas(Math.round(v));
const AGE_ROWS={
  sleep:{name:'Hours asleep',unit:'a night',show:v=>hmm(Math.round(v*60))+' h',icon:'torsleep',page:'sleep'},
  onTime:{name:'Sleep on time',show:v=>Math.round(v)+'%',icon:'torclock',page:'onTime'},
  steps:{name:'Steps',unit:'a day',show:whole,icon:'steps',page:'steps'},
  easy:{name:'Easy cardio',unit:'minutes a week',show:whole,icon:'vessels'},
  hard:{name:'Hard cardio',unit:'minutes a week',show:whole,icon:'lactate'},
  lift:{name:'Lifting',unit:'minutes a week',show:whole,icon:'sarcomere'},
  vo2max:{name:'VO2 max',unit:'ml/kg/min',show:v=>String(r1(v)),icon:'vo2',page:'vo2max'},
  resting:{name:'Resting heart rate',unit:'bpm',show:whole,icon:'rhr',page:'resting'},
  lean:{name:'Lean mass',unit:'of your weight',show:v=>Math.round(v)+'%',icon:'lean'},
};
const yearsWords=y=>y<0?`takes ${Math.abs(y).toFixed(1)}`:`adds ${y?y.toFixed(1):'0'}`;
const yearsChip=y=>`<span class="chip${y<0?' lime':y>0?' pink':''}">${yearsWords(y)}</span>`;
/* one row. words: what VoiceOver says in place of the parts drawn. two: the means of 6 months and 30 days */
function ageLine({icon,name,under,two,chip,words,page}){
  const inside=`${hicon(icon)}<span class="nm" aria-hidden="true">${name}${under?`<small>${under}</small>`:''}${
    two?`<span class="agetwo"><span>6 months <b>${two[0]}</b></span> <span>30 days <b>${two[1]}</b></span></span>`:''}</span><span class="agechip" aria-hidden="true">${chip}</span><span class="agego" aria-hidden="true">${
    page?CHEV:''}</span><span class="sr">${words}${page?` Open ${page==='sleep'?'Sleep':name}.`:''}</span>`;
  return page?`<button class="row arow" data-a="cardLink" data-id="${page}">${inside}</button>`:`<div class="row arow">${inside}</div>`;
}
const capital=t=>t[0].toUpperCase()+t.slice(1);
function ageInput(n){
  const r=AGE_ROWS[n.id],show=v=>isNum(v)?r.show(v):NONE,none=!isNum(n.years);
  const under=!none?r.unit:n.id==='vo2max'?'Your watch has none. The level from your band counts for it':'No reading, so it adds nothing';
  const said=v=>isNum(v)?r.show(v):'no reading';
  const words=`${r.name}${r.unit?', '+r.unit:''}. 6 months: ${said(n.half)}. 30 days: ${said(n.month)}. ${
    none?under:capital(yearsWords(n.years))+' years'}.`;
  return ageLine({icon:r.icon,name:r.name,under,two:[show(n.half),show(n.month)],page:r.page,words,
    chip:none?'<span class="chip dashed">no reading</span>':yearsChip(n.years)});
}
/* what the level from his band adds, as a row of its own: with it the rows add up to the age */
function ageLevelRow(a){
  const l=S.settings.ageLevel||{},y=a.levelYears,day=l.set||a.levelDay,under=day?'Set on '+shortDate(day):'';
  return ageLine({icon:'age',name:'Level from your band',under,chip:yearsChip(y),words:`Level from your band. ${under}. ${capital(yearsWords(y))} years.`});
}
function ageHrv(a){
  const {half,month}=a.hrv||{},show=v=>isNum(v)?whole(v):NONE,said=v=>isNum(v)?whole(v)+' ms':'no reading';
  return ageLine({icon:'hrv',name:'Heart rate variability',under:'ms',two:[show(half),show(month)],page:'hrv',
    chip:'<span class="chip">not counted</span>',words:`Heart rate variability. 6 months: ${said(half)}. 30 days: ${said(month)}. Not counted.`});
}
const lowerName=name=>name[1]===name[1].toLowerCase()?name[0].toLowerCase()+name.slice(1):name; // VO2 max keeps its capitals
const bySize=list=>[...list].sort((a,b)=>(isNum(b.years)?Math.abs(b.years):-1)-(isNum(a.years)?Math.abs(a.years):-1));
/* level: what the level from his band adds. Its row is in the list but is no habit, so the line says what it speaks of
   when the level is the larger, or when it takes more than the second one named */
function ageLead(rows,level){
  const [a,b]=rows.filter(n=>isNum(n.years)),name=n=>AGE_ROWS[n.id].name;
  if(!a||!a.years)return level?'Every habit and reading is on its target.':'Every one is on its target.';
  const two=a.years<0&&b&&b.years<0&&a.years-b.years>-.5;
  const line=two?`${name(a)} and ${lowerName(name(b))} take off the most.`
    :`${name(a)} ${a.years<0?'takes off':'adds'} the most: ${Math.abs(a.years).toFixed(1)} years.`;
  return Math.abs(level||0)>Math.abs(a.years)||two&&level<b.years?'Of your habits and readings, '+lowerName(line):line;
}
function ageMoves(a){
  const rows=bySize(a.inputs),counted=rows.filter(n=>isNum(n.years)),rest=rows.filter(n=>!isNum(n.years));
  const level=isNum(a.levelYears);
  return `<div class="card bcard moves"><div class="micro">Years each one adds or takes, biggest first</div><h2>${ageLead(rows,a.levelYears)}</h2>
    <div class="arows">${counted.map(ageInput).join('')}${level?ageLevelRow(a):''}${rest.map(ageInput).join('')}${ageHrv(a)}</div>
    <p class="note">The years come from your 6 months. ${level?'The level from your band counts as a row of its own. ':''}Heart rate variability is shown, not counted.</p></div>`;
}
/* what a row that adds years asks for. v: his 6 months, t: where it adds nothing */
const more=(v,t,step)=>Math.max(step,Math.ceil((t-v)/step)*step);
const AGE_TIPS={
  sleep:(v,t)=>`Sleep ${more(v*60,t*60,5)} minutes longer a night.`,
  onTime:()=>'Keep your bed and wake times steadier.',
  steps:(v,t)=>`Take ${commas(more(v,t,100))} more steps a day.`,
  easy:(v,t)=>`Add ${more(v,t,5)} minutes of easy cardio a week.`,
  hard:(v,t)=>`Add ${more(v,t,1)} minutes of hard cardio a week.`,
  lift:(v,t)=>`Lift ${more(v,t,5)} more minutes a week.`,
  resting:()=>'Bring your resting heart rate down.',
  lean:()=>'Make more of your weight lean mass.',
};
/* VO2 max is left out: the age counts the level, so a new reading from the watch does not move it */
function ageHelp(a){
  const n=bySize(a.inputs.filter(n=>AGE_TIPS[n.id]&&n.years>0&&isNum(n.half)))[0],kicker='What would help most';
  if(!n)return rcard(kicker,'No habit adds years now.',rnote('Keep the ones that take years off.'));
  const r=AGE_ROWS[n.id];
  return rcard(kicker,AGE_TIPS[n.id](n.half,n.target),`<p class="rline">Your 6 months: ${r.show(n.half)}. At ${r.show(n.target)} it adds nothing. That is ${n.years.toFixed(1)} years less.</p>${
    r.page?pageRow('Open '+(r.page==='sleep'?'Sleep':r.name),`data-a="cardLink" data-id="${r.page}"`):''}`);
}

/* ---------- the level from his band ---------- */
const AGE_BAD='Type an age between 18 and 100, such as 37.4.';
/* ui.band: {typed, said, asked}, what is in the field, what is wrong with it, and whether the app still owes an answer */
const ageAsked=()=>!!(ui.band&&ui.band.asked);
function ageField(pri){
  const {typed='',said=''}=ui.band||{};
  return `<label class="field"><span class="micro">Age in your band’s app, in years</span><input id="bandage" class="${said?'agebad':''}" inputmode="decimal" autocomplete="off" value="${esc(typed)}" placeholder="37.4"${
    said?' aria-invalid="true" aria-describedby="bandsaid"':''}></label>${said?`<p class="ageerr" id="bandsaid" role="alert">${said}</p>`:''}<button class="btn full${pri?' pri':''}" data-a="ageSet"${ageAsked()?' disabled':''}>${ageAsked()?'Working it out…':'Set the level'}</button>`;
}
function ageBand(a){
  const l=S.settings.ageLevel,y=a.levelYears;
  if(!l)return foldRow('band','Match it to your band',`<p>Type the age your band’s app shows.</p>${ageField()}`);
  const day=shortDate(l.set||l.day),watch=a.inputs.find(n=>n.id==='vo2max'),none=!watch||!isNum(watch.years);
  const moved=!isNum(y)?'':none?'Your watch has no VO2 max, so the level stands in for it. ':
    `Your level now makes the age ${y?`${Math.abs(y).toFixed(1)} years ${y<0?'younger':'older'} than`:'the same as'} your watch’s VO2 max would. `;
  return foldRow('band','Match it to your band',`<p><b>Level set to ${one(l.whoopAge)} on ${day}.</b> ${
    isNum(l.read)?`mTOR read ${one(l.read)} that week from your watch alone. `:''}${moved}It is a row of the list above.</p>
    <button class="textbtn undo" data-a="ageUndo">Undo</button><p>Type a new one whenever your band shows another age.</p>${ageField()}`);
}
/* the app's answer to a typed age when it is no level (ageLevelArrived in page/settings.js saves one that is) */
const AGE_REFUSED={outOfRange:'That age does not fit your readings. Check the number in your band’s app.',
  reading:'mTOR is still reading Apple Health. Try again in a few minutes.',
  missingInputs:'There are too few readings for that yet. Wear your watch, and try again next week.',
  noBirthDate:'mTOR needs your birth date first.',birthDateNotRead:'mTOR needs your birth date first.'};
function ageRefused(r){
  if(!ageAsked())return;
  ui.band={typed:ui.band.typed,said:r&&r.ok&&AGE_REFUSED[r.why]||'That did not work. Unlock the phone, then try again.'};
  if(ui.tab==='today')render();
}
function ageLevelSet(){
  ui.band=null;
  if(!(ui.tab==='today'&&ui.card))askAge(); // with a page open, the save has asked
  if(ui.tab==='today')render();
  if(save.ok)toast('Level set'); // if not, the bar of the failed save says it
}
document.addEventListener('input',e=>{if(e.target.id==='bandage')ui.band={typed:e.target.value,said:'',asked:ageAsked()}});

/* ---------- with no age ---------- */
const ageHead=(title,words,more='')=>`<div class="heroblock agehero ageless">${ageTwist(null)}<p class="agenone">${title}</p><p class="agenote">${words}</p>${more}</div>`;
function ageNone(a){
  const stop=ageStop(a);
  if(stop==='reading')return pageCols(ageHead('Reading your last 6 months.','mTOR is reading them from Apple Health. Keep mTOR open.'),'',ageWhat());
  if(stop==='missingInputs'){
    const has=ageHas(a),need=a.leastDays;
    const words=`It needs ${need} days each of your sleep, steps and resting heart rate. You have ${has}.${
      a.firstDay?` The first age can come on ${written(a.firstDay,{weekday:'long',month:'short',day:'numeric'})}, if you keep wearing your watch.`:''}`;
    const so=rcard('What it has so far',`${has} of the ${need} days it needs.`,
      `<div class="agebar" role="img" aria-label="${has} of ${need} days"><i style="width:${has/need*100}%"></i></div><div class="rsums">${
        AGE_NEEDS.map(([id,name])=>rsum(name,`${ageDays(a,id)} of ${need} days`)).join('')}</div>`);
    return pageCols(ageHead('No body age yet.',words)+so,'',ageWhat());
  }
  if(stop==='noLevel')return pageCols(ageHead('One step left.','Type the age your band’s app shows today. mTOR sets its level from it, and then goes by its own rule.'),'',
    `<div class="card bcard agefield">${ageField(true)}</div>${ageWhat()}`);
  const asked=ui.birthAsked?'<p class="agenote" role="status">Apple Health still gave none. Add your date of birth in the Health app and let mTOR read it, or type it here.</p>':'';
  return pageCols(ageHead('Body age needs your birth date.','It compares your body age with your real one. mTOR has none from Apple Health.',
    `<button class="btn pri full" data-a="ageBirth">Allow it in Health</button>${asked}`),'',
    `<div class="card bcard tight">${linkRow('','Type your birth date instead','data-a="ageType"','In Settings, under You')}</div>${ageWhat()}`);
}
function ageWhat(level){
  return foldRow('what-age','What body age is',`<p>An estimate of the age your band’s app shows, made from your sleep, movement and fitness. It is not a medical test.</p>
    <p>Its rule starts from published studies. It is fitted to public examples and to one band’s weekly averages. It is not proven for other people.</p>
    <p>When every row just meets its target for good health, your body age equals your real age. A row that beats its target takes years, and one that falls short adds years. They can cancel out.${
      level?' The level you set from your band stands for your VO2 max. So a new VO2 max from your watch does not move the age.':''}</p>
    <p>The age uses your last 6 months and changes on Sundays. The pace sets your last 30 days against them. Other apps can show an age that differs from this one by years.</p>`);
}

/* ---------- actions ---------- */
Object.assign(A,{
  ageAsk(){bodyAge=null;render();askAge()},
  ageSet(){
    if(ageAsked())return; // one answer is awaited already
    const typed=($('#bandage').value||'').trim(),age=num(typed);
    if(!/^\d+([.,]\d+)?$/.test(typed)||age<18||age>100){ui.band={typed,said:AGE_BAD};return render()}
    ui.band={typed,said:'',asked:true};render();
    try{window.fuelHealth.bodyAgeLevel(age,today())}catch(e){ageRefused(null)}
  },
  // the newest level goes, and the one before it is back. With none before, there is no age again. The save asks for it
  ageUndo(){
    const l=S.settings.ageLevel;if(!l)return;
    if(okAgeLevel(l.before))S.settings.ageLevel=l.before;else delete S.settings.ageLevel;
    if(!ageAsked())ui.band=null;
    save();render();
  },
  ageBirth(){
    ui.birthAsked=true;
    try{window.fuelHealth.bodyBirth()}catch(e){ageArrived(JSON.stringify({ok:false}))}
  },
  // Settings, on the profile page, where the field is
  ageType(){ui.card=null;ui.tab='settings';A.sp({p:'profile'})},
});
