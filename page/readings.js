'use strict';
/* The pages opened from Today: a health reading, Load, a workout and Sleep. */

/* ---------- pages opened from Today ---------- */
/* a page opened from Today (docs/today-pages.md): the way back, the day and the page's name */
const pageTop=(title,day,close,back='Today')=>`<div class="readytop pagetop"><button class="btn round" data-a="${close}" data-back aria-label="Back to ${back}">${chevron(-1)}</button><div><div class="micro">${niceDate(day)}</div><h1>${esc(title)}</h1></div></div>`;
/* its cards in the iPhone's order, which stays the reading order. On a wide screen `right` is the second column, and `first`
   and `last` stand under each other in the first. At most 9 cards there: the grid has a row for each */
const pageCols=(first,right='',last='')=>`<div class="pcols broad">${first}${right?`<div class="pright">${right}</div>`:''}${last}</div>`;
const pageName=card=>card.id==='age'?AGE_NAME:isReading(card.id)?NUMS[card.id][0]:card.id==='load'?'Load':card.id==='sleep'?'Sleep':card.name;
const backName=()=>{const f=ui.card.from;return !f?'Today':f.ready?SCORE:pageName(f.card)}; // where the way back leads
/* A health reading, Sleep, Load and a workout each have a page of their own.
   k: the day on Today. from: the day the scores are of, which is one before it while an update has the readings read
   again. b: that day, or null */
function vCard(k,from,b,fresh){
  const {id}=ui.card;
  if(id==='age')return vAge(); // of the week, whatever day Today is on
  if(isReading(id))return vReading(k,from,fresh);
  if(id==='load')return vLoad(k,from,fresh);
  if(id==='workout')return vWorkout(k); // My day's rows are the day on Today's
  return vSleep(k,from,fresh);
}
/* A health reading's page (docs/today-pages.md): what it is now, whether that is normal, how it has moved and what to
   do. The number and the chip are the tile's own. The app works out the usual, the range, the marks and their titles
   (BodyReading.swift in apple/FuelCore), and this page draws them and picks the words */
let bodyReadings={}; // the answers by reading and day
const isReading=id=>Object.hasOwn(NUMS,id)&&id!=='asleep'&&id!=='age'; // hours of sleep opens the Sleep page, and Body age its own
const readingKey=(id,k)=>id+'|'+k;
function askReading(){ // what the open page draws: one reading's page, the Sleep page or the Load page
  if(!ui.card||!hasToday()||!healthOn()||unopened)return;
  askMoved();
  if(ui.card.id==='age')return askAge();
  if(ui.card.id==='sleep')return askSleep();
  if(ui.card.id==='load')return askLoad();
  if(!isReading(ui.card.id))return;
  const {id}=ui.card,k=bodyKey();
  try{window.fuelHealth.bodyReading(id,k)}catch(e){readingArrived(JSON.stringify({ok:false,id,k}))}
}
function readingArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!isReading(r.id)||!isDay(r.k))return;
  bodyReadings[readingKey(r.id,r.k)]=r.ok?r:{ok:false,id:r.id,k:r.k};
  if(ui.tab==='today'&&ui.card&&ui.card.id===r.id&&r.k===bodyKey())showAdded();
}
/* "What moved it" on a reading's page and on Sleep: its title, at most three rows and the note, by page and day. The app
   finds them (BodyMoved.swift in apple/FuelCore, with its limits in docs/body.md) */
let bodyMoves={};
const MOVED=['hrv','resting','breathing','onTime','steps','burn','sleep']; // the other readings have no such card
function askMoved(){
  const {id}=ui.card,k=bodyKey();if(!MOVED.includes(id))return;
  try{window.fuelHealth.bodyMoved(id,k)}catch(e){movedArrived(JSON.stringify({ok:false,id,k}))}
}
function movedArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!MOVED.includes(r.id)||!isDay(r.k))return;
  bodyMoves[readingKey(r.id,r.k)]=r.ok&&Array.isArray(r.rows)?r:{ok:false,id:r.id,k:r.k};
  if(ui.tab==='today'&&ui.card&&ui.card.id===r.id&&r.k===bodyKey())showAdded();
}
/* the Sleep page's answers by day */
let bodySleeps={};
function askSleep(){
  const k=bodyKey();
  try{window.fuelHealth.bodySleep(k)}catch(e){sleepArrived(JSON.stringify({ok:false,k}))}
}
function sleepArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!isDay(r.k))return;
  bodySleeps[r.k]=r.ok?r:{ok:false,k:r.k};
  if(ui.tab==='today'&&ui.card&&ui.card.id==='sleep'&&r.k===bodyKey())showAdded();
}
/* a value in words with its unit */
const SAID={asleep:v=>hmm(Math.round(v/60))+' h',hrv:v=>commas(v)+' ms',resting:v=>commas(v)+' bpm',breathing:v=>one(v)+' a minute',onTime:v=>commas(v)+'%',
  steps:v=>commas(v)+' steps',burn:v=>commas(v)+' kcal',load:v=>'Load '+one(v),wrist:v=>one(v)+'\u00a0°C',vo2max:one,weight:v=>one(v)+' '+wUnit()};
const bare=(id,v)=>['breathing','wrist','vo2max','weight'].includes(id)?one(v):commas(v); // without the unit
/* what each reading is. now: the day is today. n: its tile */
const WHAT={
  hrv:()=>'The small changes in time between heartbeats, read while you sleep. Higher usually means your body has recovered.',
  resting:(now,n)=>(n.daily?'Apple’s value for the day, because your sleep gave no steady heart rate.':'Your lowest steady heart rate while asleep.')+' Lower usually means your body has recovered.',
  breathing:()=>'How many breaths you take a minute while asleep. It hardly moves, so ATP counts a change either way. Only a rise shows a notice on Today.',
  onTime:(now,n)=>`How close your bedtime and wake time were to your usual, as the mean of ${n.nights<7?n.nights+' of your last 7':'your last 7'} nights. 100% is right on both.`,
  steps:now=>now?'Steps today, from your watch and iPhone. The usual is what you had reached by this time on your last 30 days.':'Steps that day, from your watch and iPhone.',
  burn:now=>`What your body ${now?'has used today':'used that day'}, at rest and moving, as Apple Health holds it. More is not better or worse.`,
  wrist:()=>'The temperature of your wrist while you slept. A change from your usual says more than the number.',
  vo2max:()=>'Apple’s estimate of how much oxygen your body can use in hard exercise. Higher means fitter.'};
const WHAT_ROW={hrv:'What heart rate variability is',resting:'What resting heart rate is',breathing:'What breathing rate is',onTime:'What sleep on time is',
  steps:'Where your steps come from',burn:'What burn is',wrist:'What wrist temperature is',vo2max:'What VO2 max is'}; // a weigh-in needs no words
function whatRow(id,n,data,now){
  const normal=data&&data.low!=null&&data.high!=null&&(id==='wrist'?'A notice on Today needs two things: more than 0.5\u00a0°C above your usual, and far more than your nights usually differ. A night below your usual never shows one.'
    :['hrv','resting','breathing','onTime'].includes(id)&&`Your normal range is where half of your last 30 ${id==='onTime'?'single ':''}${n.daily?'days':'nights'} were.`);
  return WHAT_ROW[id]?foldRow('what',WHAT_ROW[id],[WHAT[id](now,n),normal].filter(Boolean).map(t=>`<p>${t}</p>`).join('')):'';
}
const rangeEnds=id=>id==='onTime'?{...BARS.sleep,end:v=>v+'%'}:id==='wrist'?{half:1.5,step:1,end:v=>v+'\u00a0°C'}:BARS[id]; // how a bar's ends are set
const SPAN_LEAST={hrv:20,resting:8,breathing:1.6,onTime:30,wrist:1.2,vo2max:3}; // a chart is never drawn flatter than this
const kilo=v=>v<1000?commas(v):one(v/1000).replace('.0','')+'k';
const rcard=(kicker,title,body='')=>`<div class="card bcard"><div class="micro">${kicker}</div>${title?`<h2>${title}</h2>`:''}${body}</div>`;
const rnote=t=>t?`<p class="note">${t}</p>`:'';
const rsum=(name,value)=>`<div class="rsum"><span>${name}</span><b>${value}</b></div>`;
const pageRow=(label,act,icon='')=>`<button class="row" ${act}>${icon}<span class="nm">${label}</span>${CHEV}</button>`;
/* what a page explains and what never changes: closed to one row until it is tapped. `folds` holds the open ones, so a
   page that is drawn again under the reader keeps them open. Leaving Today for another page closes them all */
const folds=new Set();
const foldRow=(id,label,body)=>`<details class="card bcard openrow" data-fold="${id}"${folds.has(id)?' open':''}><summary>${label}${CHEV}</summary>${body}</details>`;
document.addEventListener('toggle',e=>{const f=e.target;if(f.dataset&&f.dataset.fold)folds[f.open?'add':'delete'](f.dataset.fold)},true);
const howRow=(name,...lines)=>foldRow('how',`How ${name} is worked out`,lines.filter(Boolean).map(t=>`<p>${t}</p>`).join(''));
const newsLine=text=>`<div class="card bcard"><p class="ans">${text}</p></div>`;
/* steps and burn through the day against a usual day, by the clock. A line runs from 6 AM, or from midnight while the
   day is younger than 7 AM. clock: the running total up to the last read, and a usual day to midnight */
function dayChart(id,clock,full,now){
  const {line,usual,upTo}=clock;
  if(!line&&!usual)return '';
  const W=chartW,H=170,T=26,B=H-28,from=upTo<420?0:360,unit=id==='burn'?'kcal':'steps';
  const x=m=>(m-from)/(1440-from)*W,p=v=>v.toFixed(1);
  const today=(line||[]).filter(a=>a.at>=from),usually=(usual||[]).map((value,h)=>({at:h*60,value})).filter(a=>a.at>=from);
  const last=today[today.length-1],end=usually[usually.length-1];
  const hi=Math.max(1,end?end.value:0,full||0,last?last.value:0)*1.1,y=v=>B-v/hi*(B-T);
  const points=list=>list.map(a=>p(x(a.at))+','+p(y(a.value))).join(' ');
  const text=(tx,ty,anchor,cls,t)=>`<text x="${p(tx)}" y="${p(ty)}" text-anchor="${anchor}" class="${cls}">${t}</text>`;
  let body=end?`<polyline class="usual" points="${points(usually)}"/>`:'';
  if(last)body+=`<polygon class="area" points="${points(today)} ${p(x(last.at))},${B} ${p(x(today[0].at))},${B}"/><polyline points="${points(today)}"/>`;
  body+=`<path class="base" d="M0 ${B}H${W}"/>`;
  // Both lines only rise, so the words above a line's end are clear of it. Where today's line or its number would cross
  // the usual day's words at the right end, those go under the chart instead
  const name=`usual day, ${commas(full??(end?end.value:0))}`,wide=(name.length*8+4)*chartGrow();
  const at=m=>{const i=today.findIndex(a=>a.at>=m);if(i<1)return today[0].value;
    const a=today[i-1],b=today[i];return a.value+(b.value-a.value)*(m-a.at)/(b.at-a.at||1)};
  const under=!!(end&&last&&x(last.at)>W-wide&&y(last.value)-30<y(end.value)-4&&y(at(from+(W-wide)/W*(1440-from)))>y(end.value)-24);
  if(end&&!under)body+=text(W,y(end.value)-8,'end','m o',name);
  if(last){
    const said=commas(last.value)+(now?' now':''),right=x(last.at)<(said.length*9+10)*chartGrow();
    body+=`<circle class="dot" cx="${p(x(last.at))}" cy="${p(y(last.value))}" r="6"/>`
      +text(x(last.at)+(right?10:-10),Math.max(16,y(last.value)-8),right?'start':'end','b o',said);
  }
  const ticks=(from?[360,720,1080,1440]:[0,360,720,1080,1440]).map(m=>
    text(x(m),H-6,m===from?'start':m===1440?'end':'middle','m',clockMin(m%1440).replace(':00','')));
  const label=[`${NUMS[id][0]} through the day.`,last&&`${commas(line[line.length-1].value)} ${unit} by ${now?clockMin(upTo):'midnight'}.`,
    end&&`A usual day: ${commas(full??end.value)} ${unit}.`].filter(Boolean).join(' ');
  return `<div class="chart rchart dchart"><svg role="img" aria-label="${esc(label)}" viewBox="0 0 ${W} ${H}">${body}${ticks.join('')}</svg></div>`
    +(under?`<div class="legend" aria-hidden="true"><span><i class="uline"></i>${name}</span></div>`:'');
}
/* is today's steps or burn normal for this time of day. The number and the difference are the tile's */
function dayCard(id,data,now){
  const {clock}=data,n=data.now||{},{value,usual,diff}=n,full=data.full,unit=id==='burn'?'kcal':'steps';
  const chart=clock?dayChart(id,clock,full,now):'';
  if(full==null||usual==null)return learningCard(id,data,now,chart);
  const by=clock&&clockMin(clock.upTo%1440),gap=diff&&`${commas(Math.abs(diff))} ${unit} ${diff>0?'ahead of':'behind'}`;
  const title=value==null?(now&&by?`A usual day has ${SAID[id](usual)} by ${by}.`:'Your usual day, by the clock.')
    :now?(diff?`${gap} a usual day`:'Level with a usual day')+(by?` at ${by}.`:'.')
    :diff?`The day ended ${gap} a usual one.`:'The day ended level with a usual one.';
  const range=data.low!=null&&data.high!=null&&`Half of ${now?'your last 30 days':'the 30 days before'} ended between ${bare(id,data.low)} and ${bare(id,data.high)}.`;
  return rcard(value==null?'Your usual':'Against your usual',title,chart+rnote(range));
}
/* while there is no usual: how many readings are in, of how many it takes */
function learningCard(id,data,now,chart=''){
  // these two are not taken daily, so older ones than the usual counts can be on the chart or on Progress
  const since=id==='weight'||id==='vo2max'?` from the ${now?'last 30 days':'30 days before'}`:'';
  const unit=id==='weight'?'weigh-in':id==='vo2max'?'reading':id==='steps'||id==='burn'?'day':'night',has=data.nights,need=data.nightsNeeded;
  if(need==null)return '';
  return rcard('Against your usual',`Learning your usual. ${has} of ${need} earlier ${unit}s${since} ${has===1?'is':'are'} in.`,
    chart+(id==='weight'||id==='vo2max'?'':rnote(`Once ${need} are in, this page says whether a reading is normal for you.`)));
}
/* is that normal for you */
function normalCard(id,n,r,data,now){
  const said=SAID[id],{value,usual}=r,has=data.low!=null&&data.high!=null;
  const kicker=value==null?'Your usual':'Against your usual';
  if(id==='steps'||id==='burn')return dayCard(id,data,now);
  if(usual==null)return learningCard(id,data,now);
  const yours=`Your usual is ${said(usual)}.`;
  if(id==='vo2max')return rcard(kicker,yours,rnote('The mean of the readings before this one. It has no normal range.'));
  if(id==='weight')return rcard(kicker,yours,rnote('The mean of your weigh-ins in the 30 days before. Neither side is good or bad.'));
  const wrist=id==='wrist',daily=!!n.daily,band=wrist?'never a notice':'normal range';
  const title=value==null||!has?yours
    :wrist?(value>=data.low&&value<=data.high?'Close to your usual.':`More than 0.5\u00a0°C ${value>usual?'above':'below'} your usual.`)
    :value>data.high?'Above your normal range.':value<data.low?'Below your normal range.':'Inside your normal range.';
  const when=id==='onTime'?(now?'last 7 nights':'7 nights'):daily?(now?'today':'that day'):now?'last night':'that night';
  const spec=rangeEnds(id),says=[value!=null&&`${said(value)}, ${when}`,`usual ${said(usual)}`,has&&`${band} ${said(data.low)} to ${said(data.high)}`].filter(Boolean).join(', ');
  const legend=`<div class="legend" aria-hidden="true">${value==null?'':`<span>${tri(false)} ${when}</span>`}<span>${tri(true)} your usual</span>${has?`<span><i></i>${band}</span>`:''}</div>`;
  const note=[title!==yours&&`Usual ${said(usual)}.`,has&&!wrist&&`Normal ${bare(id,data.low)} to ${bare(id,data.high)}.`].filter(Boolean).join(' ');
  return rcard(kicker,title,legend+rangeBar(spec,{value,usual,low:data.low,high:data.high},says)+rnote(note));
}
/* how it has moved: the lines of a night's reading, bars for steps and burn. In up to 8 marks each value is written.
   In more, the lowest and the last of a line and the highest bar, and a finger on the chart shows any other */
function readingChart(id,marks,{low,high,usual,now,label}){
  const W=chartW,bars=id==='steps'||id==='burn'||id==='load'||id==='asleep',tall=Math.round((chartGrow()-1)*40),H=(bars?176:160)+tall,n=marks.length,col=W/n,x=i=>i*col+col/2,last=n-1,T=bars?26:24,B=H-tall-(bars?30:48);
  const vals=marks.map(m=>m.value??null),has=vals.map((v,i)=>i).filter(i=>vals[i]!=null),all=n<=8;
  let lo=0,hi=Math.max(1,usual||0,...has.map(i=>vals[i]))*1.1;
  if(!bars){
    const seen=[...vals,usual,low,high].filter(v=>v!=null);
    lo=seen.length?Math.min(...seen):0;hi=seen.length?Math.max(...seen):1;
    const least=SPAN_LEAST[id];if(hi-lo<least){const mid=(hi+lo)/2;lo=mid-least/2;hi=mid+least/2}
  }
  const y=v=>B-(v-lo)/(hi-lo)*(B-T),p=v=>v.toFixed(1);
  const write=id==='load'?one:id==='asleep'?v=>hmm(Math.round(v/60)):bars?kilo:v=>bare(id,v);
  // a word that would run off a side starts or ends there
  const near=(at,half)=>at<half?'start':at>W-half?'end':'middle';
  const text=(i,h,t,cls='')=>{const a=near(x(i),String(t).length*4.5*chartGrow());return `<text x="${p(a==='start'?0:a==='end'?W:x(i))}" y="${p(h)}" text-anchor="${a}"${cls&&` class="${cls}"`}>${t}</text>`};
  const extreme=better=>has.reduce((a,i)=>a<0||better(vals[i],vals[a])?i:a,-1),lowest=extreme((a,b)=>a<b),end=has.length?has[has.length-1]:-1;
  const named=all?has:!has.length?[]:bars?[extreme((a,b)=>a>b)]:[lowest,...(Math.abs(end-lowest)*col>30*chartGrow()?[end]:[])];
  const gaps=all?marks.map((_,i)=>i).filter(i=>vals[i]==null).map(i=>text(i,bars?B-8:(T+B)/2,NONE)).join(''):'';
  let body='';
  if(bars){
    const half=Math.min(15,col*.36);
    if(usual!=null)body+=`<path class="usual" d="M0 ${p(y(usual))}H${W}"/>`;
    body+=has.map(i=>`<rect class="bar${marks[i].over?' over':''}${marks[i].soFar?' sofar':''}" x="${p(x(i)-half)}" y="${p(y(vals[i]))}" width="${p(half*2)}" height="${p(B-y(vals[i]))}"/>`).join('')
      +`<path class="base" d="M0 ${B}H${W}"/>`+named.map(i=>text(i,y(vals[i])-7,write(vals[i]),'v o')).join('');
  }else{
    if(low!=null&&high!=null)body+=`<rect class="band" x="0" y="${p(y(high))}" width="${W}" height="${p(y(low)-y(high))}" rx="6"/>`;
    if(usual!=null)body+=`<path class="usual" d="M0 ${p(y(usual))}H${W}"/>`;
    const runs=has.reduce((list,i)=>{const run=list[list.length-1];if(run&&run[run.length-1]===i-1)run.push(i);else list.push([i]);return list},[]);
    body+=runs.filter(run=>run.length>1).map(run=>`<polyline points="${run.map(i=>p(x(i))+','+p(y(vals[i]))).join(' ')}"/>`).join('');
    body+=has.map(i=>`<circle class="dot" cx="${p(x(i))}" cy="${p(y(vals[i]))}" r="${i===last?6:all?4.5:3.5}"/>`).join('');
    body+=named.map(i=>{ // a low point has its value under it, clear of the line
      const beside=[vals[i-1],vals[i+1]].filter(v=>v!=null),under=all?beside.length>0&&beside.every(v=>vals[i]<v):i===lowest;
      return text(i,y(vals[i])+(under?23:-11),write(vals[i]),'v')}).join('');
  }
  const wd=k=>parseD(k).toLocaleDateString('en-US',{weekday:'short'}),month=k=>parseD(k).toLocaleDateString('en-US',{month:'short'});
  const months=id==='vo2max'&&n<=8; // a mark a calendar month
  const axis=marks.map((m,i)=>{
    const cls=i===last?'b':'';
    if(months)return text(i,H-6,month(m.k),cls);
    if(all)return text(i,H-6,wd(m.k)[0]+' '+parseD(m.k).getDate(),cls);
    if(i===last)return text(i,H-6,m.to&&now?'Now':shortDate(m.k),cls);
    // an end label with a year is longer, and takes the place of the ticks and the month name it would cover
    const long=oldDay(marks[last].k);
    if(!m.to)return (last-i)%dayStep(col)||long&&x(i)>W-130*chartGrow()?'':text(i,H-6,monthDay(m.k));
    // the first week that starts in a month carries its name, away from the last label and the left edge
    return i&&parseD(m.k).getMonth()!==parseD(marks[i-1].k).getMonth()&&x(i)<W-(long?130:48)*chartGrow()?text(i,H-6,month(m.k)):'';
  }).join('');
  const day=m=>months?month(m.k):m.to?dates(m.k,m.to):`${wd(m.k)}, ${shortDate(m.k)}`;
  const said=m=>m.value==null?'no reading':SAID[id](m.value)+(m.soFar?' so far':'')+(m.over?', over that day’s aim':'');
  if(!all)charts.readingchart=marks.map((m,i)=>({x:x(i),y:y(vals[i]??lo),none:vals[i]==null,tip:`${day(m)}<br><span>${said(m)}</span>`}));
  // Load and the hours of Sleep are charts of a score, in its colour. A reading's chart is pink
  const score=id==='load'?[' ofload',' '+loadInk()]:[id==='asleep'?' ofsleep':'',''];
  return `<div class="chart rchart${score[0]}"${all?'':' id="readingchart"'}${score[1]}><svg role="img" aria-label="${esc(all?marks.map(m=>day(m)+': '+said(m)).join('. '):label)}" viewBox="0 0 ${W} ${H}">${
    body}${gaps}${axis}${all?'':`<line class="cross" y1="${T}" y2="${B}" style="display:none"/><circle class="mark crossdot" r="5" style="display:none"/>`}</svg>${all?'':'<div class="tip"></div>'}</div>`;
}
function trendCard(id,n,r,data,now){
  if(id==='weight')return rcard('How it has moved','Progress already draws your weight.',pageRow('Weight chart','data-a="go" data-t="progress" data-v="weight"',bicon('weight','pinkt',1)));
  const spans=id==='vo2max'?['month','half']:['week','month','half'];
  const span=spans.includes(ui.card.span)?ui.card.span:id==='vo2max'?'half':'week',s=data[span];
  if(!s)return '';
  const grows=id==='steps'||id==='burn',usual=grows?data.full:data.now&&data.now.usual;
  // with no usual yet and nothing older than the week, there is nothing more to choose
  const older=[...(data.month?data.month.marks.slice(0,-7):[]),...(data.half?data.half.marks.slice(0,-1):[])].some(m=>m.value!=null);
  const learning=usual==null&&!older&&id!=='vo2max';
  const seg=learning?'':`<div class="seg" role="group" aria-label="How far back">${spans.map(x=>`<button data-a="readingSpan" data-s="${x}" class="${span===x?'on':''}" aria-pressed="${span===x}">${SPANS[x][0]}</button>`).join('')}</div>`;
  const chart=readingChart(id,s.marks,{low:grows?null:data.low,high:grows?null:data.high,usual,now,label:`${NUMS[id][0]}, ${span==='half'?(id==='vo2max'?'a mark a month for 6 months':'a mark a week for 26 weeks'):'a mark a day for 30 days'}. ${s.title}`});
  const key=(cls,t)=>`<span><i class="${cls}"></i>${t}</span>`;
  const keys=grows?[usual!=null&&key('uline',`usual day, ${commas(usual)}`),s.marks.some(m=>m.soFar&&m.value!=null)&&key('dashed','today so far')]
    :[data.low!=null&&id!=='vo2max'&&key('band',id==='wrist'?'never a notice':'normal range'),usual!=null&&key('uline','your usual')];
  const legend=keys.some(Boolean)?`<div class="legend" aria-hidden="true">${keys.filter(Boolean).join('')}</div>`:'';
  const notes=rnote(span==='week'?(id==='onTime'?'Each dot is one night.':'')
      :id==='vo2max'?(span==='half'?'One mark a month, its mean.':'')
      :span==='month'?'One mark a day. Touch the chart for values.':'One mark for each 7 days, their mean. Touch the chart for values.')
    +rnote(id==='vo2max'?'It is not taken every day, so there is no week.':'');
  const amount=v=>id==='steps'?commas(v)+' a day':SAID[id](v)+(grows?' a day':'');
  const against=(m,than)=>m.diff==null?'':m.diff===0?`, same as ${than}`:`, ${bare(id,Math.abs(m.diff))} ${m.diff>0?'above':'below'} ${than}`;
  const noun=grows||n.daily?'days':'nights',soFar=grows&&!!data.week&&data.week.marks.some(m=>m.soFar);
  const lines=learning?[]:id==='vo2max'?[data.count!=null&&rsum('Readings in 6 months',data.count),data.before&&rsum(data.now.value==null?'Latest':'Latest before this',`${one(data.before.value)} on ${shortDate(data.before.k)}`)]
    :[data.last7&&rsum(id==='onTime'?(now?'Last night':'That night'):soFar?'Last 6 full days':`Last 7 ${noun}`,amount(data.last7.value)+against(data.last7,'usual')),
      data.last30&&rsum(`Last 30 ${noun}`,amount(data.last30.value)+against(data.last30,'the 30 before'))];
  const sums=lines.filter(Boolean).join('');
  return rcard('How it has moved',esc(s.title),seg+chart+legend+notes+(sums?`<div style="margin-top:10px">${sums}</div>`:''));
}
/* what moved it. id: a reading, or "sleep" for the score */
const MOVED_ICON={load:['load'],hardDays:['load'],meal:['eat','aquat'],asleep:['sleep'],bedtime:['ontime']};
const movedRow=(icon,name,detail,right)=>`<div class="brow mrow">${icon}<div class="nm">${esc(name)}${detail?`<small>${esc(detail)}</small>`:''}</div>${right}</div>`;
const movedChip=(tone,text,up)=>`<span class="chip${tone==='good'?' lime':tone==='look'?' sun':''}">${up==null?'':arrow(up)}${text}</span>`;
function causeCard(id,k,b){
  const r=bodyMoves[readingKey(id,k)];
  if(!r||r.updating)return '';
  if(!r.ok)return failBox('What moved it could not be worked out. Unlock the phone, then tap Try again.',tryAgain('readingAsk'));
  if(!r.title)return '';
  const rows=r.rows.map(x=>id==='steps'||id==='burn'?hoursRow(id,k,b,x):patternRow(id,k,x)).join('')+(id==='burn'?workoutBurn(k,b,r.rows):'');
  return rcard('What moved it',esc(r.title),rows+rnote(r.note&&esc(r.note)));
}
/* a row says what happened, and its chip by how much such days differ. The app's text goes on with the days it was
   counted from ("After days like it: 9 ms higher, 9 days against 21."), which the row leaves out. A late bedtime and
   a short night are mostly the same nights when the app says so (mostlyAs): they count different days, so never the same */
const factOnly=detail=>String(detail||'').replace(/ ?(After days like it|After a hard day in the .*?|On nights (under|of|over) .*?|After a last meal (before|at) .*?): .*$/,'');
function patternRow(id,k,x){
  if(x.id==='night')return movedRow(bicon(x.k===k?'ontime':'sleep'),x.name,x.detail,movedChip(x.tone,x.value==null?NONE:commas(x.value)+'%'));
  const twin=x.sameAs||x.mostlyAs,same=twin?` ${x.sameAs?'The same days':'Mostly the same nights'} as “${twin}”, so either could be the reason.`:'',by=Math.abs(x.change);
  const unit={hrv:' ms',resting:' bpm'}[id]||'';
  return movedRow(bicon(...MOVED_ICON[x.id]||['week']),x.name,(factOnly(x.detail)+same).trim(),movedChip(x.tone,(id==='breathing'?one(by):commas(by))+unit,x.change>0));
}
/* the app says when the hours began and ended, by the clock that day was kept in. An older app does not: they are then by the clock here */
const during=(k,w,x)=>{const day=parseD(k),at=h=>new Date(day.getFullYear(),day.getMonth(),day.getDate(),h).getTime();
  return !!w.start&&w.start<(x.ends??at(x.to))&&w.end>(x.begins??at(x.from))};
/* a stretch of hours far from their usual. The app cannot name a program day, so this page puts its name in */
function hoursRow(id,k,b,x){
  const list=b.workouts.filter(w=>!w.again),inside=list.filter(w=>during(k,w,x)),mine=[...new Set(inside.filter(ours).map(w=>trainedName(k,w)))],first=inside.find(ours)||inside[0];
  let detail=x.detail; // the app names another app's workout by its kind, or as Health was read
  // once for each kind: "your American football session" holds the kind again
  const theirs=new Map(list.filter(w=>!ours(w)).map(w=>[w.kind||w.name,w]));
  for(const[kind,w]of theirs)detail=detail.replace(kind,(m,at)=>at?inWords(k,w):startWords(k,w));
  if(mine.length===1&&mine[0])detail=detail.replace('Your mTOR workout',()=>mine[0]);
  const icon=first?workoutBadge(workoutIcon(first)):bicon(id);
  // fewer steps than usual are worth a look: the chip says how many, so the row says what there were
  if(x.tone==='look')return movedRow(icon,x.name,`${commas(x.value)} ${x.value===1?'step':'steps'}. ${detail}`,movedChip('look',commas(Math.abs(x.change))+' fewer',false));
  return movedRow(icon,x.name,detail,`<span class="val"><b>${commas(x.value)}</b> <span class="u">${id==='burn'?'kcal':'steps'}</span></span>`);
}
/* the kcal of other apps' workouts inside those hours, the most first, while there is room in the three rows. The app's
   answer has none: only the page's own copy of Apple Health does */
function workoutBurn(k,b,rows){
  return b.workouts.filter(w=>!ours(w)&&rows.some(x=>during(k,w,x))).map(w=>({w,kcal:workoutKcal(k,b,w)})).filter(x=>x.kcal)
    .sort((x,y)=>y.kcal-x.kcal).slice(0,Math.max(0,3-rows.length))
    .map(({w,kcal})=>movedRow(workoutBadge(workoutIcon(w)),`${workoutName(k,w)}, ${span(w.start,w.end,w.zone)}`,'Its own kcal from moving, as Apple Health has it.',
      `<span class="val"><b>${commas(kcal)}</b> <span class="u">kcal</span></span>`)).join('');
}
/* what you can do. b: the day on Today, whose ATP and Load aim the advice keeps to, so that the two agree */
function doCard(id,r,data,b,now,k){
  const {value,diff:d}=r,card=(title,lines=[],row='')=>rcard('What you can do',title,lines.filter(Boolean).map(t=>`<p class="rline">${t}</p>`).join('')+row);
  if(id==='weight'&&value==null)return card('Log your weight.',['Weigh at the same time each morning, so the days compare.'],pageRow('Log weight',`data-a="weigh" data-k="${k}"`));
  // steps and burn say what their number is used for, also with no number and no usual
  if(id==='steps')return card(value==null?(now?'Wear your watch through the day.':'Nothing to do.')
      :!(now&&d<0)?'Nothing to do.':d>=-1500?'A short walk gets you back to a usual day.':'A walk would add to your day.',
    ['Steps are in none of the three scores. A brisk walk can add to Load through heart rate.'],pageRow('Open Load','data-a="cardLink" data-id="load"'));
  if(id==='burn')return card(value==null&&now?'Wear your watch through the day.':'Nothing to do here.',
    ['Your kcal target on Foods uses your daily burn, so it can differ from this reading.'],pageRow('Open Foods','data-a="tab" data-t="foods"'));
  // too few readings is not a watch left off, and the first card says how many there were
  if(value==null&&id!=='vo2max')return now&&b.why!=='nightAhead'&&!(id==='hrv'&&b.why==='fewHRV')?card('Wear your watch tonight.',['Charge it before bed, so it lasts the night.',id==='hrv'&&b.ready==null&&`Today has no ${SCORE} either. ${SCORE} needs this reading.`]):'';
  const atp=b.ok&&b.readings?pageRow(`How ${SCORE} uses this reading`,'data-a="cardReady"'):'';
  if(id==='hrv'){
    const below=data.low!=null&&value<data.low,band=now&&b.ready!=null?b.band:null;
    const title=!now?(below?'It was a day to go easier.':'Nothing to fix.'):band==='Go'?(below?'A hard session still fits today.':'Nothing to fix. A hard session fits today.')
      :band==='Ease off'?'Go easier today.':band==='Rest'?'Rest today.':below?'Go easier today.':'Nothing to fix.';
    return card(title,[],atp);
  }
  if(id==='resting')return card(d>=5?(now?'Go easier today.':'It was a day to go easier.'):'Nothing to fix.',['A resting heart rate 5 bpm or more above your usual is a sign to go easier that day.'],atp);
  if(id==='breathing')return card(d>1?(now?'Take today easy.':'It was a day to take easy.'):'Nothing to do.',
    ['More than 1 breath a minute above your usual can show as an illness starts.'+(d>1?'':' Take that day easy.')],atp);
  if(id==='wrist')return card(d>.5?(now?'Take today easy.':'It was a day to take easy.'):'Nothing to do.',
    ['More than 0.5\u00a0°C above your usual can show as an illness starts.'+(d>.5?'':' Take that day easy.')]);
  if(id==='onTime'){
    const t=b.tonight,same='The same bedtime every night raises this number most.',sleep=pageRow('Open Sleep','data-a="cardLink" data-id="sleep"');
    if(!(d<0))return card('Nothing to fix.',[same],sleep);
    return now&&t?card(`Be asleep by ${clockMin(t.bed)} tonight.`,[`That gets you the ${hmm(t.base+t.fromLoad)} you need.`,same],sleep):card(same,[],sleep);
  }
  if(id==='vo2max')return value==null?'':card(now?'Nothing to do today.':'Nothing to do.',['Apple estimates it from an outdoor walk, run or hike with your watch.']);
  return card('Nothing to do.',['Weigh at the same time each morning, so the days compare.']);
}
/* why a day has no number, and on a reading with nothing at all what to do about it */
function noReading(id,b,now,none){
  const when=now?'last night':'that night',steps=id==='steps'||id==='burn';
  if(id==='vo2max')return [none?'No VO2 max yet.':`No VO2 max in the ${now?'last 30 days':'30 days up to this one'}.`,'Apple estimates it from an outdoor walk, run or hike with your watch.'];
  if(id==='weight')return none?['No weigh-in yet.','Log one to see it here.']:[`No weigh-in ${now?'today':'that day'}.`];
  if(id==='hrv'&&b.why==='fewHRV')return [noReady(b,now,true)];
  const lines=steps?[`No ${id==='burn'?'burn':'steps'} ${now?'yet today':'that day'}.`,'Apple Health has none from your watch or iPhone.']
    :b.why==='nightAhead'?[id==='onTime'?'No sleep times yet.':`No ${NUMS[id][0].toLowerCase()} yet.`,'Your night’s sleep is not in yet.']
    :[id==='onTime'?`No sleep times for ${when}.`:`No ${NUMS[id][0].toLowerCase()} ${when}.`,
      b.asleep!=null?`Apple Health has none for ${when}.`:id==='onTime'?'No sleep was recorded, so there are no times to compare.':'No sleep was recorded, and this is read while you sleep.'];
  if(none&&now)lines.push(steps?'Wear your watch through the day.':'Wear your watch to bed.');
  return lines;
}
function vReading(k,from,fresh){
  const {id}=ui.card,b=bodyDays[k],data=bodyReadings[readingKey(id,k)],[name,icon]=NUMS[id];
  const head=pageTop(name,from,'cardClose',backName());
  charts={};chartW=pageChartWidth();
  if(!b)return head+pageCols(readState(bodyRead(),'Reading this day…'));
  if(!b.ok)return head+pageCols(failBox('This day could not be worked out. Unlock the phone, then tap Try again.',tryAgain('bodyAsk')));
  const n=b.numbers.find(x=>x.id===id)||{id},r=reading(n,fresh),has=data&&data.ok,{value}=r;
  // nothing on any day: the page is its first card
  const none=value==null&&r.usual==null&&(id==='weight'?!Object.keys(S.weights).length:has&&!data.week&&!data.month&&!data.half);
  const grows=id==='steps'||id==='burn';
  const unit=grows?(id==='burn'?'kcal':'steps')+(fresh?' so far':''):id==='breathing'?'breaths a minute':r.cap;
  const chip=readingChip(n,r);
  const rest=has&&data.rest!=null&&value!=null?`<div class="rsums">${rsum('At rest',commas(data.rest)+' kcal')}${rsum('Moving',commas(data.moving)+' kcal')}</div>`:'';
  const top=`<div class="card bcard rnow"><div class="pnum">${bicon(icon,'pinkt')}<p><b>${r.shown??NONE}</b>${value==null?'':` <span class="u">${unit}</span>`}</p></div>${
    chip&&`<p>${chip}</p>`}${n.daily?'<p>Apple’s value for the day</p>':''}${
    value==null?noReading(id,b,fresh,none).map((t,i)=>`<p${i?'':' class="nm"'}><${i?'span':'b'}>${t}</${i?'span':'b'}></p>`).join(''):''}${rest}${
    none&&id==='weight'?pageRow('Log weight',`data-a="weigh" data-k="${k}"`):''}</div>`;
  const what=whatRow(id,n,has&&data,fresh);
  if(none)return head+pageCols(top,'',what);
  if(b.updating){ // the last scores: no advice from them, and a chart only when it ends in the tile's own number
    const line=readState(b,'')+(b.nothing||!isNum(b.at)?'':rnote(`These are your last scores, from ${atWhen(b.at)}.`));
    const shown=has&&(data.week||data.month);
    return head+pageCols(top+line+(shown?normalCard(id,n,r,data,fresh):''),shown?trendCard(id,n,r,data,fresh):'',what);
  }
  if(!has)return head+pageCols(top+(data?failBox('These days could not be worked out. Unlock the phone, then tap Try again.',tryAgain('readingAsk')):waitRow('Working out these days…')),'',what);
  return head+pageCols(top+normalCard(id,n,r,data,fresh),trendCard(id,n,r,data,fresh)+(r.usual==null?'':causeCard(id,k,b)),(r.usual==null&&value!=null&&!grows?'':doCard(id,r,data,b,fresh,k))+what);
}
/* The page behind the Load cell (docs/today-pages.md): the cell and the aim, the day's Load by the hour, what made
   it, why the aim is what it is, how it has moved and what to do. The number and the aim are Today's own. The app works
   out the hours, the shares and the titles of the days (BodyLoad.swift in apple/FuelCore), and this page draws them
   and picks the words */
let bodyLoads={}; // the answers by day
function askLoad(){
  if(!ui.card||ui.card.id!=='load'||!hasToday()||!healthOn()||unopened)return;
  const k=bodyKey();
  try{window.fuelHealth.bodyLoad(k)}catch(e){loadArrived(JSON.stringify({ok:false,k}))}
}
function loadArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!isDay(r.k))return;
  bodyLoads[r.k]=r.ok?r:{ok:false,k:r.k};
  if(ui.tab==='today'&&ui.card&&ui.card.id==='load'&&r.k===bodyKey())showAdded();
}
const aimRange=b=>b.loadFrom>0?`${b.loadFrom} to ${b.loadTo}`:`under ${b.loadTo}`;
const sessionName=(k,w)=>workoutName(k,w); // a session of the app's answer: a workout's name, times and sets
/* inside a sentence: the program day's own name, or "your walk", "your jump rope session". To begin one: startWords */
const inWords=(k,w)=>ours(w)&&trainedName(k,w)||'your '+kindSaid(kindOf(w));
const startWords=(k,w)=>ours(w)&&trainedName(k,w)||cap('your '+kindSaid(kindOf(w)));
/* the Load cell and the aim, on the chosen card */
function loadHero(b,data,now){
  const load=b.load==null?null:+one(b.load),aim=b.loadTo==null?null:[b.loadFrom||0,b.loadTo];
  const label=load==null?'No Load':`Load ${one(load)}${aim?`, aim ${aimRange(b)}`:''}`;
  const line=t=>`<p>${t}</p>`;
  let h='';
  if(load==null)h+=line(`<b>${now?'No Load yet today.':'No Load that day.'}</b>`);
  if(aim){
    if(load!=null)h=`<span class="chip ${load>b.loadTo?'coral':load<aim[0]?'':'lime'}">${load>b.loadTo?'Over aim':load<aim[0]?'Under aim':'On aim'}</span>`+h;
    h+=line(load==null?`Aim ${aimRange(b)}.`:`<b>Aim ${aimRange(b)}</b>`);
  }else{
    h=`<span class="chip">${now?'No aim yet':'No aim'}</span>`+h;
    // too few days, or else no ATP that morning. Until the days are in, the page does not guess which
    const days=data&&data.days,need=data&&data.need;
    if(need!=null&&days<need)h+=now?line(`The aim starts after ${need} full days of Load.`)+line(days?`${days} ${days===1?'is':'are'} in.`:'None is in yet.')
      :line(`The aim needs ${need} full days of Load before it.`)+line(`That day had ${days||'none'}.`);
    else if(b.why==='nightAhead')h+=line('The aim comes once your night’s sleep is in.');
    else if(b.ready==null)h+=line(now?`The aim comes from this morning’s ${SCORE}, and today has none.`:`The aim comes from that morning’s ${SCORE}, and that day had none.`);
  }
  if(data&&data.usual!=null&&load!=null)h+=line(`Your usual full day ${now?'is':'was'} ${one(data.usual)}.`);
  return `<div class="cell loadhero" ${cardAttr()}>${bit('load',loadShapes(load,aim,{line:HERO_LINE}),label)}<div>${h}</div></div>`;
}
/* a usual day at a time of the day, between the hours it is known at */
function usualAt(line,at){
  const i=line.findIndex(p=>p.at>=at);if(i<=0)return (line[i<0?line.length-1:0]||{}).load;
  const a=line[i-1],z=line[i];return a.load+(z.load-a.load)*(at-a.at)/(z.at-a.at);
}
const hourSpan=(a,z)=>{const x=clockMin(a).replace(':00',''),y=clockMin(z%1440).replace(':00','');return (x.slice(-2)===y.slice(-2)?x.slice(0,-3):x)+' to '+y};
/* what the day's chart found: when the aim was reached or passed, or how the day stands against a usual one */
function dayTitle(k,b,data,now){
  const reached=(words,m)=>`${words} at ${clockOf(new Date(m.at),m.zone)}${m.during?`, during ${esc(inWords(k,m.during))}`:''}.`;
  const load=+one(b.load),line=data.line,last=line[line.length-1];
  if(b.loadTo!=null){
    const aim=now?'your aim':'the aim';
    if(data.passed&&load>b.loadTo)return reached(`You passed ${aim}`,data.passed);
    if(!(b.loadFrom>0))return load>b.loadTo?`You passed ${aim}.`:now?'You are still inside your aim.':'You stayed inside the aim.';
    if(data.reached&&load>=b.loadFrom)return reached(`You reached ${aim}`,data.reached);
    if(!now&&load<b.loadFrom)return 'You ended short of the aim.';
  }
  if(data.usualLine){
    const d=load-usualAt(data.usualLine,last.at);
    if(now)return Math.abs(d)<.5?'Level with a usual day by this time.':`${d>0?'Ahead of':'Behind'} a usual day by this time.`;
    return Math.abs(d)<.5?'About a usual day.':`${d>0?'More':'Less'} than a usual day.`;
  }
  let best=1;for(let i=2;i<line.length;i++)if(line[i].load-line[i-1].load>line[best].load-line[best-1].load)best=i;
  return line.length>1&&line[best].load>line[best-1].load?`The biggest rise was ${hourSpan(line[best-1].at,line[best].at)}.`:now?'Nothing has moved it yet.':'Nothing moved it.';
}
/* gen.py's day curve: the day's Load up to now from 6 AM, or from midnight when something counted before that, the aim
   as a band across the day and a usual day as a thin line */
function loadDayChart(b,data,now){
  const line=data.line,usual=data.usualLine||[],end=line[line.length-1],load=+one(b.load),aim=b.loadTo==null?null:[b.loadFrom||0,b.loadTo];
  const first=end.at<=360||line.some(p=>p.at<=360&&p.load>0)?0:360;
  const W=chartW,H=170,T=26,B=H-28,hi=Math.max(1,load,aim?aim[1]:0,...usual.map(p=>p.load))*1.08;
  const x=at=>(at-first)/(1440-first)*W,y=v=>B-v/hi*(B-T),p=v=>v.toFixed(1);
  const points=list=>list.filter(q=>q.at>=first).map(q=>p(x(q.at))+','+p(y(q.load))).join(' ');
  const shown=line.filter(q=>q.at>=first),dot=[x(end.at),y(end.load)],left=dot[0]<90;
  const said=one(load)+(now?' now':''),usually=data.usual==null?'':`usual day ${one(data.usual)}`;
  // the usual's name goes under its line, or over it when the day's own number is in the way
  let under=usual.length?y(data.usual)+20:0;
  if(usual.length&&dot[0]>W-150&&Math.abs(under-(dot[1]-10))<20)under=y(data.usual)-8;
  const ticks=(first?[360,720,1080,1440]:[0,360,720,1080,1440]).map(at=>`<text x="${p(x(at))}" y="${H-8}" text-anchor="${at===first?'start':at===1440?'end':'middle'}">${clockMin(at%1440).replace(':00','')}</text>`).join('');
  const label=[`Load by the hour: ${said}`,aim&&`${now?'today’s':'that day’s'} aim ${aimRange(b)}`,usually&&`a usual day ends at ${one(data.usual)}`].filter(Boolean).join('. ');
  const key=(cls,t)=>`<span><i class="${cls}"></i>${t}</span>`;
  return `<div class="chart rchart daycurve" ${loadInk(loadTone(load,aim))}><svg role="img" aria-label="${label}" viewBox="0 0 ${W} ${H}">`
    +(aim?`<rect class="aim" x="0" y="${p(y(aim[1]))}" width="${W}" height="${p(y(aim[0])-y(aim[1]))}" rx="4"/>`:'')
    +(shown.length?`<path class="area" d="M${p(x(shown[0].at))} ${B}L${points(shown).split(' ').join('L')}L${p(dot[0])} ${B}Z"/>`:'')
    +(usual.length?`<polyline class="usual" points="${points(usual)}"/>`:'')
    +`<polyline points="${points(shown)}"/><path class="base" d="M0 ${B}H${W}"/><circle class="dot" cx="${p(dot[0])}" cy="${p(dot[1])}" r="6"/>`
    +`<text class="b o" x="${p(dot[0]+(left?10:-10))}" y="${p(dot[1]-10)}" text-anchor="${left?'start':'end'}">${said}</text>`
    +(usual.length?`<text class="o" x="${W}" y="${p(under)}" text-anchor="end">${usually}</text>`:'')+ticks+`</svg></div>`
    +(aim||usual.length?`<div class="legend" aria-hidden="true">${aim?key('aimkey',now?'today’s aim':'that day’s aim'):''}${usual.length?key('uline','a usual day'):''}</div>`:'');
}
/* each workout's share of the day's effort, and the rest of the day's. A share is of what made the day's Load
   (docs/body.md): Loads do not add up, and the note says so with the Loads the workouts have alone */
function madeCard(k,b,data,now){
  const kicker=`What made ${one(b.load)}`,list=data.sessions,rest=data.rest;
  if(!list)return rcard(kicker,`Nothing was hard enough to count${now?' yet':''}.`);
  const top=list[0],named=w=>esc(sessionName(k,w)),who=w=>esc(startWords(k,w));
  // a lift with no length to trust: what it did is in the rest of the day
  const loose=list.find(w=>w.minutes==null),untimed=loose?`${who(loose)} has no clear length, so its work is in the rest of the day.`:'';
  const title=!top?'All of it came from outside workouts.'
    :rest>=top.share&&untimed?untimed
    :rest>=top.share?(rest>=90?'Nearly all of it came from outside your workouts.':rest>50?'Most of it came from outside your workouts.':'The rest of the day did more than any workout.')
    :`${who(top)} did ${top.share>=100?'all of the work':top.share>=90?'nearly all of the work':top.share>=65?'most of the work':top.share>=55?'more than half of the work':top.share>50?'just over half of the work':'the most work'}.`;
  let next=0;const grounds=['pink','violet-tint','pink-tint'];let mine=false;
  const parts=list.map(w=>{const lime=ours(w)&&!mine;mine=mine||lime;return {w,ground:lime?'lime':grounds[next++%grounds.length]}});
  const pct=(n,trace)=>!n&&trace?'under 1%':n+'%'; // nothing at all is 0%
  const row=(ground,name,right)=>rsum(`<i class="sw ${ground}"></i>${name}`,right);
  return rcard(kicker,title,`<div class="stage" aria-hidden="true">${parts.filter(x=>x.w.share).map(x=>`<i class="${x.ground}" style="width:${x.w.share}%"></i>`).join('')}</div>`
    +`<div class="shares">${parts.map(x=>x.w.minutes==null?row(x.ground,named(x.w),NONE):row(x.ground,`${named(x.w)}, ${plural(x.w.minutes,'minute')}`,pct(x.w.share,x.w.trace))).join('')}${row('','The rest of the day',pct(rest,data.restTrace))}</div>`
    +rnote(title!==untimed&&untimed)); // the rest is under "How Load is worked out"
}
/* what the shares are, for "How Load is worked out" */
function sharesSaid(k,list){
  const alone=list.filter(w=>w.load!=null).slice(0,2).map(w=>`${esc(inWords(k,w))} alone is ${one(w.load)}`);
  return `The percentages are shares of the day’s effort. The rest of the day is all your time outside workouts.${alone.length?` Loads do not add up: ${alone.join(' and ')}. Each extra hard minute moves the number less. A workout’s own Load has no faster start.`:''}`;
}
/* why the aim is what it is: the usual, one spread and what the ATP word does with them */
function whyAimCard(b,data,now){
  if(b.loadTo==null||!b.band||data.usual==null||data.spread==null)return '';
  const rule={'Go':'Go aims from your usual to one spread above','Ease off':'Ease off aims from one spread under your usual up to it','Rest':'Rest aims under your usual less one spread'}[b.band];
  if(!rule)return '';
  const others={'Go':'Ease off would aim under your usual. Rest keeps Load low.','Ease off':'Go would aim above your usual. Rest keeps Load low.','Rest':'Go would aim above your usual, and Ease off just under it.'}[b.band];
  const held=!data.plain&&'On light days Rest still leaves room up to 5, and an aim is at least 2 wide.';
  const rows=rsum(now?'Your usual, last 30 days':'Your usual, the 30 days before',one(data.usual))+rsum('One spread: how much your days differ',one(data.spread))
    +rsum(data.plain?rule:`${b.band} aims at`,aimRange(b));
  return foldRow('why',`Why the aim ${now?'is':'was'} ${aimRange(b)}`,`<h2>${SCORE} said ${esc(b.band)} ${now?'this':'that'} morning.</h2>
    <div class="rrows">${rows}</div>`+rnote([data.floored&&'A spread counts as at least 2.',held,'The ends are rounded to halves.',others].filter(Boolean).join(' ')));
}
/* a week, a month or 6 months: bars, red where a day went over its aim, and the usual as a line */
function movedCard(data,now){
  const span=Object.hasOwn(SPANS,ui.card.span)?ui.card.span:'week',s=data[span];
  if(!s)return '';
  const usual=data.usual;
  // with no usual yet and nothing older than the week, there is nothing more to choose
  const older=[...(data.month?data.month.marks.slice(0,-7):[]),...(data.half?data.half.marks.slice(0,-1):[])].some(m=>m.value!=null);
  const seg=usual==null&&!older?'':`<div class="seg" role="group" aria-label="How far back">${Object.entries(SPANS).map(([x,[l]])=>`<button data-a="readingSpan" data-s="${x}" class="${span===x?'on':''}" aria-pressed="${span===x}">${l}</button>`).join('')}</div>`;
  const chart=readingChart('load',s.marks,{usual,now,label:`Load, ${span==='half'?'a mark a week for 26 weeks':'a mark a day for 30 days'}. ${s.title}`});
  const keys=[s.marks.some(m=>m.over)&&'<span><i class="over"></i>over that day’s aim</span>',usual!=null&&`<span><i class="uline"></i>your usual, ${one(usual)}</span>`].filter(Boolean).join('');
  const note=rnote(span==='week'?'':span==='month'?'One mark a day. Touch the chart for values.':'One mark for each 7 days, their mean. Touch the chart for values.');
  const against=(m,than)=>m.diff==null?'':m.diff===0?`, same as ${than}`:`, ${one(Math.abs(m.diff))} ${m.diff>0?'above':'below'} ${than}`;
  const soFar=!!data.week&&data.week.marks.some(m=>m.soFar);
  const sums=[data.last7&&rsum(soFar?'Last 6 full days':'Last 7 days',`${one(data.last7.value)} a day${against(data.last7,'usual')}`),
    data.last30&&rsum('Last 30 days',`${one(data.last30.value)} a day${against(data.last30,'the 30 before')}`)].filter(Boolean).join('');
  return rcard('How it has moved',esc(s.title),seg+chart+(keys?`<div class="legend" aria-hidden="true">${keys}</div>`:'')+note+(sums?`<div style="margin-top:10px">${sums}</div>`:''));
}
/* what you can do, today only */
function loadDoCard(b,data){
  const card=(title,lines=[])=>rcard('What you can do',title,lines.filter(Boolean).map(t=>`<p class="rline">${t}</p>`).join(''));
  // after midnight and before the night is in there is no aim yet, and nothing was left off
  if(b.why==='nightAhead'&&!(data.days<data.need))return card('Go by how you feel today.',['This page has an aim once your night’s sleep is in.']);
  if(b.load==null)return card('Wear your watch.',['Load needs heart rate, a workout’s effort score or lifting time.']);
  if(b.loadTo==null)return card('Go by how you feel today.',[data.days<data.need?`Wear your watch each day. Once ${data.need} full days are in, this page has an aim and your usual.`
    :`Wear your watch to bed, so ${SCORE} can set an aim.`]);
  const load=+one(b.load),from=b.loadFrom||0,to=b.loadTo,over=load>to;
  const walk=data.walk!=null&&!over&&(data.walk<.1?'An easy 30 minute walk barely moves it from here.':`An easy 30 minute walk adds about ${one(data.walk)} from here.`);
  const extra=b.why!=='nightAhead'&&b.tonight&&b.tonight.fromLoad; // after midnight it is yesterday’s Load
  const sleep=extra>0&&(b.tonight.usualLoad?`Tonight’s sleep need counts a usual Load: ${plural(extra,'minute')}.`:`Today’s Load adds ${plural(extra,'minute')} to tonight’s sleep need.`);
  if(over)return card('You are over the aim. Take the rest of the day easy.',[sleep]);
  if(load<from)return card(b.band==='Go'?'A hard session still fits today.':'There is room for an easy session.',
    [[`${one(from-load)} more reaches the aim, and up to ${one(to-load)} fits.`,walk].filter(Boolean).join(' '),sleep]);
  return card(b.band==='Rest'?'You are inside the aim. Keep the rest of the day easy.':'You are inside the aim. Anything more is a choice.',
    [[`Up to ${one(to-load)} more still fits.`,walk].filter(Boolean).join(' '),sleep]);
}
function vLoad(k,from,now){
  const b=bodyDays[k],data=bodyLoads[k];
  const head=pageTop('Load',from,'cardClose',ui.card.from?pageName(ui.card.from.card):'Today');
  charts={};chartW=pageChartWidth();
  if(!b)return head+pageCols(readState(bodyRead(),'Reading this day…'));
  if(!b.ok)return head+pageCols(failBox('This day could not be worked out. Unlock the phone, then tap Try again.',tryAgain('bodyAsk')));
  const has=data&&data.ok;
  const top=loadHero(b,has?data:null,now),drawn=has&&b.load!=null&&data.line&&data.line.length>1;
  // while tonight counts a usual Load and not today's own, the fold gives the card's minutes and not this Load's
  const t=now&&b.why!=='nightAhead'&&b.tonight,usually=t&&t.usualLoad&&t.fromLoad>0;
  const how=howRow('Load',`Load is how hard your heart worked ${now?'today':'that day'}, 0 to ${LOAD_TOP}. Hard minutes count far more than easy ones, and lifting adds to it. A day’s Load also climbs faster through its first brisk minutes.`,
    drawn&&!b.updating&&data.sessions&&sharesSaid(k,data.sessions),drawn&&(usually?`Until the day ends, tonight’s sleep need counts at least a usual Load: ${plural(t.fromLoad,'minute')}.`
      :data.sleepMinutes&&`A Load of ${one(b.load)} adds ${plural(data.sleepMinutes,'minute')} to the sleep you need that night.`));
  if(b.updating){ // the last numbers: no advice from them
    const line=readState(b,'')+(b.nothing||!isNum(b.at)?'':rnote(`These are your last scores, from ${atWhen(b.at)}.`));
    return head+pageCols(top+line,has?movedCard(data,now):'',how);
  }
  if(!has)return head+pageCols(top+(data?failBox('These days could not be worked out. Unlock the phone, then tap Try again.',tryAgain('loadAsk')):waitRow('Working out these days…')),'',how);
  // drawn: with no line there are no shares either, and no "Why the aim"
  const day=drawn?rcard(now?'Today so far':'That day',dayTitle(k,b,data,now),loadDayChart(b,data,now))+madeCard(k,b,data,now):'';
  return head+pageCols(top+day,(drawn?whyAimCard(b,data,now):'')+movedCard(data,now),(now?loadDoCard(b,data):'')+how);
}
/* The page behind a walk or a workout in My day (docs/today-pages.md, "A row of My day"): its Load against the usual
   of its name, the heart rate through it, what made the Load, the last three of the name and what to do. The row is
   Today's own. The app works out the minutes, the usual and the earlier ones (BodyWorkout.swift in apple/FuelCore), and
   this page draws them and picks the words, which must match the minutes */
let bodyWorkouts={}; // the answers by day and workout
/* when it began and its name in Health, or null for one with no time: there is nothing to ask of it */
function workoutAsked(w){const i=w?w.indexOf('|'):-1,start=i>0?+w.slice(0,i):0;return start>0?{start,name:w.slice(i+1)}:null}
/* a page opened before its workout was read is that workout's once it has come in: from the row of a finished workout,
   or from the one the app makes of the ticks, which Health's own then replaces. was: the day before this answer */
const TICKED='Sets in mTOR'; // the name BodyScores.swift gives a workout known only from its ticks
function workoutRead(k,was){
  const c=ui.card,b=bodyDays[k];if(!c||c.id!=='workout'||k!==bodyKey())return;
  const find=d=>d&&d.ok?d.workouts.find(x=>workoutKey(d,x)===c.w):null;
  c.x=find(was)||c.x; // kept, as an answer in between can have failed
  if(!b.ok||b.of||find(b)||c.w!=='done'&&!(c.x&&ours(c.x)))return;
  const own=b.workouts.filter(x=>ours(x)&&!x.again),old=c.x;
  const x=old&&old.start&&own.find(x=>x.start&&x.start<old.end&&old.start<x.end)||own.find(x=>workoutName(k,x)===c.name);
  if(x){c.w=workoutKey(b,x);c.name=workoutName(k,x);c.x=x;askWorkout()}
}
function askWorkout(){
  if(!ui.card||ui.card.id!=='workout'||!hasToday()||!healthOn()||unopened||!window.fuelHealth.bodyWorkout)return;
  const q=workoutAsked(ui.card.w),k=bodyKey();if(!q)return;
  try{window.fuelHealth.bodyWorkout(k,q.start,q.name)}catch(e){workoutArrived(JSON.stringify({ok:false,k,...q}))}
}
function workoutArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!isDay(r.k)||!isNum(r.start)||!isStr(r.name))return;
  const w=r.start+'|'+r.name,whole=r.ok&&(r.updating||Array.isArray(r.last));
  bodyWorkouts[r.k+'|'+w]=whole?r:{ok:false,k:r.k,start:r.start,name:r.name};
  if(ui.tab==='today'&&ui.card&&ui.card.w===w&&r.k===bodyKey())showAdded();
}
/* kcal, for another app's workout only: Apple Health's, as the page read it. The two lists are matched by the order of
   the day's workouts of that name, and only when both have as many */
function workoutKcal(k,b,w){
  const theirs=b.workouts.filter(x=>x.name===w.name&&!x.fuel&&x.start).sort((x,y)=>x.start-y.start),read=(S.workouts[k]||[]).filter(x=>x.name===w.name);
  const one=theirs.length===read.length&&read[theirs.indexOf(w)];
  return one&&isNum(one.kcal)&&one.kcal>0?one.kcal:null;
}
const wsum=(cls,name,value)=>rsum(`<i class="sw ${cls}"></i>${name}`,value);
const minSaid=n=>n+' min';
/* the five heart rate zones: Zone 1 is the first, and each ends where the next one starts */
const zoneName=i=>'Zone '+(i+1);
const zoneRange=(z,i)=>!i?`under ${z[1].from} bpm`:i===z.length-1?`${z[i].from} bpm and up`:z[i+1].from-z[i].from===1?`${z[i].from} bpm`:`${z[i].from} to ${z[i+1].from-1} bpm`;
/* their tones, light to strong, are made of the chosen Load color (page/today.css) */
function zoned(html){const own=CELL_LOADS[cellPick.load]||CELL_LOADS.grape;return `<div class="zoned" style="--zone:var(--${own});--zone-pale:var(--${own}-pale)">${html}</div>`}
/* heart rate through it, a mark a minute, over the zones as bands. A minute with none leaves a gap */
function heartChart(d,x){
  const W=chartW,H=200,T=10,B=H-30,R=W-20,beats=d.beats,n=beats.length,known=beats.filter(v=>v!=null),z=d.zones,top=z.length-1;
  const lo=Math.floor(Math.min(z[1].from-10,Math.min(...known)-5)/10)*10,hi=Math.ceil(Math.max(z[top].from+15,d.top+5)/10)*10;
  const px=i=>n>1?i/(n-1)*R:R/2,y=v=>B-(v-lo)/(hi-lo)*(B-T),p=v=>v.toFixed(1);
  const runs=beats.reduce((list,v,i)=>{if(v==null)return list;const run=list[list.length-1];if(run&&run[run.length-1]===i-1)run.push(i);else list.push([i]);return list},[]);
  // each band has its number in the gutter at the right, unless it is too low to hold one
  let unnumbered=false;
  const bands=z.map((one,i)=>{
    const up=y(i<top?z[i+1].from:hi),down=y(i?one.from:lo),room=down-up>=13;
    unnumbered||=!room;
    return `<rect class="z${i+1}" x="0" y="${p(up)}" width="${W}" height="${p(down-up)}"/>`+(i?`<path class="zline" d="M0 ${p(down)}H${W}"/>`:'')
      +(room?`<text class="v" x="${W-6}" y="${p((up+down)/2+5.5)}" text-anchor="end">${i+1}</text>`:'');
  }).join('');
  const line=runs.map(run=>run.length>1?`<polyline points="${run.map(i=>p(px(i))+','+p(y(beats[i]))).join(' ')}"/>`
    :`<circle cx="${p(px(run[0]))}" cy="${p(y(beats[run[0]]))}" r="2.500"/>`).join('');
  const[from,to]=[clockOf(new Date(x.start),x.zone),clockOf(new Date(x.end),x.zone)];
  const says=`Heart rate from ${span(x.start,x.end,x.zone)}. Mean ${r0(d.mean)} bpm, top ${r0(d.top)}. ${minutesSaid(d)}.`;
  // the key only when a band has no number: nothing else would name that band's tone
  const key=unnumbered?`<div class="legend zkey" aria-hidden="true"><span>Zone</span>${z.map((_,i)=>`<i class="z${i+1}">${i+1}</i>`).join('')}</div>`:'';
  return zoned(`<div class="chart rchart hrchart"><svg role="img" aria-label="${says}" viewBox="0 0 ${W} ${H}">${bands}${line}<path class="base" d="M0 ${B}H${W}"/><text x="0" y="${H-6}">${
    from.slice(-2)===to.slice(-2)?from.slice(0,-3):from}</text><text x="${R}" y="${H-6}" text-anchor="end">${to}</text></svg></div>${key}`);
}
const minutesSaid=d=>d.zones.map((z,i)=>z.minutes&&`${plural(z.minutes,'minute')} in ${zoneName(i)}`).filter(Boolean).join(', ');
/* what the minutes were, most of them first: a title that claims no more than they show */
function mostly(d){
  const list=d.zones.map((z,i)=>[zoneName(i),z.minutes]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  return list[0][1]*2>d.covered?'Mostly '+list[0][0]:`Part ${list[0][0]}, part ${list[1][0]}`;
}
/* noun: "walk" or "workout". A lift can also be without a Load for having no length to go by */
function heartCard(d,x,noun,lifts){
  const card=(title,line)=>rcard('Heart rate',title,line?`<p class="rline">${line}</p>`:'');
  if(d.load==null&&!d.covered)return lifts?card('No heart rate and no effort score.','Its length cannot be trusted either, so there is nothing to work its Load out from.')
    :card('No heart rate and no effort score.','So there is nothing to work its Load out from.');
  if(!d.covered)return card(`No heart rate for this ${noun}.`,'The watch may have been off.');
  if(d.effort!=null)return card('Too little heart rate to draw.',`It covers ${d.covered} of the ${plural(d.minutes,'minute')}. The watch may have been off.`);
  return rcard('Heart rate',`${mostly(d)}: mean ${r0(d.mean)} bpm, top ${r0(d.top)}.`,heartChart(d,x));
}
/* the title of "What made it" when heart rate set the Load: which zone's minutes did */
function madeBy(d){
  if(d.lifting&&!d.covered)return 'Lifting made it: there is no heart rate to add.';
  const did=d.zones.map((z,i)=>({...z,name:zoneName(i)})).filter(z=>z.counted).sort((a,b)=>b.points-a.points),[most]=did;
  if(!most)return d.lifting?`Lifting made it. Every minute of heart rate was under ${d.countsFrom} bpm, too easy to count.`
    :`Every minute${d.covered<d.minutes?' with a heart rate':''} was under ${d.countsFrom} bpm, too easy to count.`;
  if(d.lifting&&d.load>d.heartLoad)return `Heart rate gave ${one(d.heartLoad)}. Lifting added the rest, because heart rate undercounts lifting.`;
  if(did.length===1)return `${most.name} made all of it.`;
  const all=did.reduce((sum,z)=>sum+z.points,0),fewer=did.some(z=>z.minutes>most.minutes);
  if(did.every(z=>z.points===most.points))return `${andList(did.map(z=>z.name))} made the same share of it.`;
  return `${most.name} made ${most.points*2>all?'most of it':'more of it than any other zone'}${fewer?', though it had fewer minutes':''}.`;
}
/* which zones count for Load. Load starts to count at a heart rate of its own, which can fall inside a zone of Apple's */
function zonesCount(d){
  const z=d.zones,at=d.countsFrom,n=z.length,k=z.filter((one,i)=>i&&one.from<=at).length,whole=k>0&&z[k].from===at;
  const under=k===1?'Zone 1':`Zones 1 to ${k}`,s=k===1?'s':''; // the zones under the one where counting starts
  const parts=[k&&(d.lifting?`${under} add${s} no heart rate points.`:`${under} count${s} nothing for Load.`)];
  if(!whole){
    const {minutes,counted}=z[k];
    parts.push(`${zoneName(k)} counts only from ${at} bpm${!minutes?'':counted===minutes?`, as ${minutes===1?'its minute':`all ${minutes} of its minutes`} did`:counted?`, as ${counted} of its ${minutes} minutes did`:', and none of its minutes got there'}.`);
  }
  if(k<n-1)parts.push('The higher the zone, the more a minute counts: Zone 5 counts most.');
  return parts.filter(Boolean).join(' ');
}
/* what made its Load, and whether that came from heart rate or from the effort score */
function workoutMadeCard(d){
  if(d.load==null)return '';
  const kicker=`What made ${one(d.load)}`,lifted=`${d.liftingPoints} points for each minute of lifting`;
  if(d.effort!=null)return rcard(kicker,d.lifting?'Its effort score and the lifting did.':'Its effort score did.',
    `<p class="rline">${d.estimated?'Apple’s estimate, ':''}${r0(d.effort)} of 10, for all ${plural(d.minutes,'minute')}${d.lifting?`, plus ${lifted}`:''}.</p>`);
  if(!d.covered)return d.lifting?rcard(kicker,madeBy(d),rnote(`Load came from lifting time alone, ${d.liftingPoints} points a minute.`)):'';
  const gap=d.minutes-d.covered,parts=[...d.zones.map((z,i)=>['z'+(i+1),z.minutes,i+1]),['gap',gap,'']].filter(x=>x[1]>0);
  // a number where the part is wide enough for one. The rows under it are in the same order
  const bar=`<div class="wbar" aria-hidden="true">${parts.map(([c,n,name])=>`<i class="${c}" style="width:${r1(n/d.minutes*100)}%">${n/d.minutes>=.08?name:''}</i>`).join('')}</div>`;
  // a row for each zone with minutes, and one line that names the others
  const none=d.zones.map((z,i)=>z.minutes?0:i+1).filter(Boolean);
  const rows=d.zones.map((z,i)=>z.minutes?wsum('z'+(i+1),`${zoneName(i)}, ${zoneRange(d.zones,i)}`,minSaid(z.minutes)):'').join('')+(gap>0?wsum('gap','No heart rate',minSaid(gap)):'')
    +(none.length?`<div class="rsum nomin"><span>No minutes in ${none.length>1?'Zones':'Zone'} ${andList(none)}</span></div>`:'');
  const from=gap>0&&`Load came from heart rate, which covered ${d.covered} of the ${plural(d.minutes,'minute')}${d.lifting?`, plus ${lifted}`:''}.`;
  const whose=d.appleZones?'The zones are yours from Apple Health.':'The zones are mTOR’s own, because mTOR could not get five from Apple Health.';
  return rcard(kicker,madeBy(d),zoned(bar+rows)+rnote(zonesCount(d)+' '+whose)+rnote(from));
}
/* the last of its name. said: the name as it goes in a sentence */
function lastCard(d,said){
  const list=d.last,n=list.length,old=[...list].reverse().map(x=>x.load),far=Math.max(...old)-Math.min(...old);
  const rising=old.every((v,i)=>!i||v>old[i-1]),falling=old.every((v,i)=>!i||v<old[i-1]);
  const kicker=['Before this one','The one before','The last two','The last three'][n]||'The last ones';
  const title=!n?`No earlier ${said} with a Load in the last ${d.lastDays} days.`:n===1?`Only one earlier ${said} in the last ${d.lastDays} days.`
    :r1(far)<=1?'About the same each time.':n===2?`The later one was ${rising?'higher':'lower'}.`:rising?'Rising each time.':falling?'Falling each time.':'They differ from time to time.';
  return rcard(kicker,esc(title),list.map(x=>rsum(niceDate(x.k),one(x.load)+' Load')).join(''));
}
/* what you can do. sets: the attributes that open its sets in Train, or '' */
function workoutDo(k,x,d,{mine,noun,sets}){
  const now=k===bodyToday(),row=sets?pageRow('Open the sets in Train',sets):'';
  const card=(title,line)=>rcard('What you can do',title,(line?`<p class="rline">${line}</p>`:'')+row);
  if(d.load==null)return card('Give it an effort score.',`Set one in Apple’s Fitness app. mTOR then gives the ${noun} a Load.`);
  if(mine){
    const short=k===today()?foodShort(k):null;
    if(!short)return card('See what you lifted.');
    if(short.protein>0)return card('Food is what is left.',`You have ${fmt(short.protein)} g of protein to go today.`);
    if(short.kcal>0)return card('Food is what is left.',`You have ${fmt(short.kcal)} kcal to go today.`);
    return card('Food is done for today.');
  }
  if(d.effort!=null)return card('Nothing to change.',`Wear your watch on the ${noun}, so heart rate can set its Load.`);
  return card('Nothing to change.',noun==='walk'&&d.covered===d.minutes&&!d.hard&&d.top<d.hardFrom?`This one stayed under ${d.hardFrom} bpm. A walk like that fits every day, also on Rest.`:'');
}
/* the top of the page: the Load, when it was and how it compares */
function workoutTop(icon,load,lines){
  return `<div class="card bcard rnow"><div class="pnum">${workoutBadge(icon)}<p><b>${load==null?NONE:one(load)}</b> <span class="u">Load</span></p></div>${
    lines.filter(Boolean).map(t=>`<p>${t}</p>`).join('')}</div>`;
}
/* how its Load compares with the usual of its name */
function againstUsual(d,load,said,noun){
  if(load==null)return `No Load for this ${noun}. That is not zero.`;
  if(d.usual==null)return `A usual ${esc(said)} takes ${d.usualNeeded} earlier ones in ${d.usualDays} days. ${d.usualCount} ${d.usualCount===1?'is':'are'} in.`;
  const off=r1(+one(load)-d.usual);
  return off?`${one(Math.abs(off))} ${off>0?'above':'under'} your usual ${esc(said)}, ${one(d.usual)}.`:`The same as your usual ${esc(said)}, ${one(d.usual)}.`;
}
function vWorkout(k){
  const {w,name}=ui.card,b=bodyDays[k],back=ui.card.from?pageName(ui.card.from.card):'Today';
  const head=title=>pageTop(title,k,'cardClose',back);
  charts={};chartW=pageChartWidth();
  if(!b)return head(name)+pageCols(readState(bodyRead(),'Reading this day…'));
  if(!b.ok)return head(name)+pageCols(failBox('This day could not be worked out. Unlock the phone, then tap Try again.',tryAgain('bodyAsk')));
  const x=b.workouts.find(x=>workoutKey(b,x)===w); // none for 'done': ticked in Train and not in the readings yet
  const trainRow=(to)=>to?`data-a="openWorkout" data-b="${esc(to.b)}" data-c="${to.c}" data-d="${to.d}"`:'';
  const lifted=rows=>rcard('What you can do','See what you lifted.',rows);
  const unread=n=>[`Done, ${plural(n,'set')}. Not read yet.`,'Its time and Load show once mTOR reads it from Apple Health.'];
  // how it felt, under the Load, for a workout done in mTOR whose sets are known
  const felt=at=>at?feltShowHTML(at,'card bcard'):'';
  if(!x&&w==='done'){
    const t=todayWorkout(k);
    return head(name)+pageCols(workoutTop('weights',null,t?unread(t.ticked):['This workout has no ticked sets any more.'])+felt(t&&t.ticked?dayWorkout(k):null)
      +(t?lifted(pageRow('Open the sets in Train',t.open)):''));
  }
  if(!x)return head(name)+pageCols((b.updating?readState(b,''):newsLine('This workout is no longer in Apple Health.')));
  const mine=ours(x),title=workoutName(k,x),program=mine?trainedDay(k,x):null;
  const icon=workoutIcon(x);
  const noun=/walk/i.test(x.name)?'walk':'workout',sets=trainRow(program);
  if(!workoutAsked(w)){ // sets with no workout around them: no time, so no Load
    return head(title)+pageCols(workoutTop(icon,null,[plural(x.sets||0,'set'),'No workout was recorded around them, so there is no time and no Load.'])+felt(program)
      +(sets?lifted(pageRow('Open the sets in Train',sets)):''));
  }
  const d=bodyWorkouts[k+'|'+w],whole=d&&d.ok&&!d.updating,kcal=mine?null:workoutKcal(k,b,x);
  // a program day's name is Sergio's own, and keeps its capitals. When the earlier ones it is set against are not all
  // of its kind, the sentences call them by what they share
  const said=program?title:kindSaid(kindOf(d&&d.mixed?{name:x.name}:x));
  // known only from its ticks, with a Load from lifting time alone, until Apple Health is read after its end
  if(x.name===TICKED&&!b.updating&&lastRead(bodyRead())<x.end&&(!d||whole&&!d.covered))
    return head(title)+pageCols(workoutTop(icon,null,unread(x.sets||0))+felt(program)+(sets?lifted(pageRow('Open the sets in Train',sets)):''));
  const when=[span(x.start,x.end,x.zone),mine&&x.sets&&plural(x.sets,'set'),plural(Math.round((x.end-x.start)/6e4),'minute'),kcal&&fmt(kcal)+' kcal'].filter(Boolean).join(', ');
  const load=x.load??null;
  const top=workoutTop(icon,load,[when,load==null?againstUsual(null,null,said,noun):whole?againstUsual(d,load,said,noun):''])+felt(program);
  if(!d)return head(title)+pageCols(top+readState(bodyRead(),'Reading this workout…'));
  if(d.updating)return head(title)+pageCols(top+readState(b,UPDATING));
  if(!d.ok)return head(title)+pageCols(top+failBox('This workout could not be worked out. Unlock the phone, then tap Try again.',tryAgain('workoutAsk')));
  const lifts=mine||/strength/i.test(x.name);
  return head(title)+pageCols(top+heartCard(d,x,noun,lifts),d.load==null?'':workoutMadeCard(d)+lastCard(d,said),workoutDo(k,x,d,{mine,noun,sets}));
}
/* The Sleep page (docs/today-pages.md): what cost the night most, the points that add up to the score, the night, why
   that many hours were needed, how they have moved and what to do. The app works out the costs, the parts, the need
   and the titles from the score's own code (BodySleep.swift in apple/FuelCore), and this page draws them and picks
   the words */
const PARTS={hours:'Hours',late:'Bedtime',broken:'Time awake'};
const STAGES=[['deep','Deep','violet'],['core','Core','pink'],['rem','REM','aqua'],['other','Asleep, no stage','violet-tint'],['awake','Awake','white']];
const hm=seconds=>hmm(Math.round(seconds/60));
const stretch=min=>min<60?plural(min,'minute'):hmm(min); // 40 minutes, 1:12
const bedMoved=(what,off)=>`${what} ${stretch(Math.abs(off))} ${off>0?'late':'early'}`;
/* "What cost you most" (docs/design/dec29-sleep-causes, section 1). The app gives the costs: whole points, only those
   worth a row, the largest first. This page works out no score: it has the words for each id, by what it says in the
   title, its icon and its row's name. An id it does not know has no row, so an older page never shows a wrong word */
const COSTS={hours:['too little sleep','sleep','Short of what you needed'],late:['a late bedtime','ontime','Late'],
  early:['an early bedtime','ontime','Early'],broken:['time awake','sleep','Awake in the night']};
// a heart with a slow line: the heart that took long to settle
const SETTLE='<span class="bi pinkt" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 26C9 21 5.500 17 5.500 12.500 5.500 9 8 7 10.800 7c2 0 3.900 1 5.200 3 1.300-2 3.200-3 5.200-3C24 7 26.500 9 26.500 12.500 26.500 17 23 21 16 26z" style="fill:var(--pink)" class="k"/><path d="M9 15.500h3.500l2-3.500 2.500 6 1.500-2.500H23" fill="none" class="k"/></svg></span>';
function costLine(id,data,now){
  if(id==='hours'){
    const n=data.need,why={hard:`${now?'Yesterday':'The day before'} was hard, so you`,short:'You slept short the night before, so you'}[n.reason]||'You';
    return `By ${stretch(Math.max(1,n.total-Math.round(data.asleep/60)))}. ${why} needed ${hmm(n.total)}.`;
  }
  if(id==='broken')return `${cap(stretch(Math.round(data.awake/60)))} awake after you fell asleep.`;
  return `Asleep at ${clockOf(new Date(data.fell),data.zone)}, ${stretch(Math.abs(data.bedOff))} ${id==='late'?'after':'before'} your usual.`;
}
/* what is in no score, under the costs. It has no points: the heading says so */
const alsoRows=data=>(Array.isArray(data.also)?data.also:[]).filter(x=>x.id==='heart'&&x.minutes>0&&x.usual>0)
  .map(x=>movedRow(SETTLE,'Your heart took long to settle',`${cap(stretch(Math.round(x.minutes)))} to reach its low. Your usual is ${stretch(Math.round(x.usual))}.`,'')).join('');
function costCard(data,now){
  if(!Array.isArray(data.costs))return ''; // an app from before the costs
  const known=data.costs.filter(c=>Object.hasOwn(COSTS,c.id)&&c.points>0);
  if(!known.length&&data.costs.length)return ''; // only causes this page has no words for
  const part=id=>data.parts.find(p=>p.id===id),bed=part('late'),lines=[];
  if(!known.length){
    const awake=data.awake==null?null:Math.round(data.awake/60);
    lines.push([`${hm(data.asleep)} asleep of ${hmm(data.need.total)}`,bed&&data.bedOff!=null&&(bed.points?bedMoved('asleep',data.bedOff):'on time'),
      awake==null?'':awake?`${stretch(awake)} awake`:'no time awake'].filter(Boolean).join(', ')+'.');
  }
  // a part not counted yet has no row: the card says why once
  if(!bed&&data.onTimeNeeded)lines.push(`Bedtime is not counted yet. It needs ${plural(data.onTimeNeeded,'night')} before this one.`);
  const rows=known.map(c=>movedRow(bicon(COSTS[c.id][1]),COSTS[c.id][2],costLine(c.id,data,now),
    `<span class="val pt"><b>${r0(c.points)}</b> <span class="u">${r0(c.points)===1?'point':'points'}</span></span>`)).join('');
  const also=alsoRows(data);
  return rcard('What cost you most',known.length?cap(known.map(c=>COSTS[c.id][0]).join(', then '))+'.':'Nothing cost you much.',
    lines.map(t=>`<p class="rline">${t}</p>`).join('')+rows+(also?`<div class="micro also">Also ${now?'last':'that'} night, not in the score</div>${also}`:''));
}
/* the three parts that add up to the score, closed to one row under the costs */
function partsRow(data){
  const row=(name,right,bar,line)=>`<div class="spart"><div class="sphead"><b>${name}</b><span>${right}</span></div>${bar}${line?`<p>${line}</p>`:''}</div>`;
  // hours gives the points, and the other two only take away
  const points=p=>p.of?`<b>${p.points}</b> of ${p.of} points`:p.points?`Took <b>${-p.points}</b> ${p.points===-1?'point':'points'}`:'Took nothing',
    bar=p=>p.of?`<div class="pts" aria-hidden="true"><i style="width:${r1(p.points/p.of*100)}%"></i></div>`:'';
  const line={broken:data.awake==null?'':`Awake for ${stretch(Math.round(data.awake/60))} after you fell asleep.`,
    late:data.usualBed!=null?`Asleep at ${clockOf(new Date(data.fell),data.zone)}. Usual: ${clockMin(data.usualBed)}.`:''};
  const rows=['hours','late','broken'].map(id=>{
    const p=data.parts.find(p=>p.id===id);
    if(p)return row(PARTS[id],points(p),bar(p),line[id]);
    return id!=='late'?'':row(PARTS[id],'Not counted yet','',`It needs ${data.onTimeNeeded} nights before this one. Until then it takes nothing.`);
  }).join('');
  return foldRow('adds',`How ${r0(data.score)} adds up`,rows);
}
/* each stage's share of the whole bar as a whole percent. They add up to 100: the shares are rounded down, and what is
   left goes to the ones that lost most. One under half a percent gets none of it */
function stagePercents(seconds){
  const all=seconds.reduce((a,n)=>a+n,0),share=seconds.map(n=>n*100/all),whole=share.map(Math.floor);
  const order=[...share.keys()].filter(i=>share[i]>=.5).sort((a,b)=>share[b]%1-share[a]%1);
  for(let left=100-whole.reduce((a,n)=>a+n,0),i=0;i<left;i++)whole[order[i%order.length]]++;
  return whole;
}
/* beside each stage, its usual percent: the mean share of the 30 nights before, worked out by the app
   (`usualStages`, docs/body.md). A stage well away from its own spread says so in words. No judgement: a watch
   only estimates stages */
function stagesCard(data,now){
  if(!data.stages)return '';
  const s={other:0,...data.stages},u=data.usualStages,left=data.stageNightsNeeded-data.stageNights;
  const shown=STAGES.filter(([id])=>id!=='other'||s.other>0||u&&u.other>0),all=shown.reduce((a,[id])=>a+s[id],0);
  const percent=stagePercents(shown.map(([id])=>s[id]));
  const usual=id=>{
    if(!u)return '';
    const away=(u.above||[]).includes(id)?'above':(u.below||[]).includes(id)?'below':'';
    return `<small${away?' class="away"':''}>${away?`well ${away} `:''}usual ${u[id]}%</small>`;
  };
  const awake=Math.round(s.awake/60),title=`${span(data.bed,data.wake,data.zone)}, ${awake?`awake for ${awake<60?plural(awake,'minute'):hmm(awake)} of it`:'with no time awake'}.`;
  return rcard(now?'Last night':'That night',title,
    `<div class="stage night" aria-hidden="true">${shown.map(([id,,c])=>s[id]>0?`<i style="width:${r1(s[id]/all*100)}%;background:var(--${c})"></i>`:'').join('')}</div>`
    +shown.map(([id,name,c],i)=>`<div class="rsum srow"><span><i class="sw" style="background:var(--${c})"></i>${name}</span> <b><span>${hm(s[id])} h</span> <span>${!percent[i]&&s[id]>0?'&lt;1':percent[i]}%</span></b> ${usual(id)}</div>`).join('')
    +rnote(`${u?'Usual is your average over the 30 nights before. ':left>0?`Your usual shows after ${left} more ${left===1?'night':'nights'} with stages. `:''}Stages are not in the score.`));
}
function needCard(data,now){
  const n=data.need,{short,load}=n,before=now?'Yesterday’s Load':'The Load the day before';
  const title=short>0?`${n.yesterday==null?'A usual Load':before} and the night before added ${stretch(short+load)}.`:`${n.yesterday==null?'A usual Load':before} added ${stretch(load)}.`;
  const usual=n.usualLoad,yesterday=n.yesterday;
  const against=yesterday==null?`${now?'No Load yesterday':'No Load the day before'}, so a usual one`
    :`${before}, ${one(yesterday)}${usual==null?'':`, ${+one(yesterday)>+one(usual)?'over':+one(yesterday)<+one(usual)?'under':'at'} usual`}`;
  const added=m=>(m<0?'-':'+')+hmm(Math.abs(m));
  return foldRow('why',`Why you needed ${hmm(n.total)}`,`<h2>${title}</h2>`+
    rsum('Where it starts',hmm(n.start))+rsum(against,added(load))+rsum('Too little sleep the night before',added(short))+(n.naps?rsum(now?'Naps yesterday':'Naps the day before',added(n.naps)):'')
    +(n.held?rsum(n.held<0?'It never goes higher':'It never goes lower',added(n.held)):'')
    +rsum(now?'Needed last night':'Needed that night',hmm(n.total)));
}
function sleepTrend(data,now){
  const spans=['week','month','half'],span=spans.includes(ui.card.span)?ui.card.span:'week',s=data[span];
  if(!s)return '';
  const seg=`<div class="seg" role="group" aria-label="How far back">${spans.map(x=>`<button data-a="readingSpan" data-s="${x}" class="${span===x?'on':''}" aria-pressed="${span===x}">${SPANS[x][0]}</button>`).join('')}</div>`;
  const chart=readingChart('asleep',s.marks,{low:null,high:null,usual:data.line,now,label:`Hours of sleep, ${span==='half'?'a mark a week for 26 weeks':span==='month'?'a mark a night for 30 days':'a mark a night for 7 days'}. ${s.title}`});
  const legend=`<div class="legend" aria-hidden="true"><span><i class="uline"></i>${hm(data.line)}, where your need starts</span></div>`;
  const note=rnote(span==='week'?'':span==='month'?'One mark a night. Touch the chart for values.':'One mark for each 7 days, their mean. Touch the chart for values.');
  const against=(m,than)=>m.diff==null?`${r0(m.value)}`:m.diff===0?`${r0(m.value)}, same as ${than}`:`${r0(m.value)}, ${r0(Math.abs(m.diff))} ${m.diff>0?'above':'below'} ${than}`;
  const sums=(data.last7?rsum('Sleep, last 7 nights',against(data.last7,'usual')):'')+(data.last30?rsum('Sleep, last 30 nights',against(data.last30,'the 30 before')):'');
  return rcard('How it has moved',esc(s.title),seg+chart+legend+note+(sums?`<div style="margin-top:10px">${sums}</div>`:''));
}
function sleepDo(data,b,now){
  const card=(title,lines=[])=>rcard('What you can do',title,lines.filter(Boolean).map(t=>`<p class="rline">${t}</p>`).join(''));
  const t=now&&b.tonight,need=t&&hmm(t.base+t.fromLoad),same='The same bedtime every night costs no points.';
  if(data.score==null){
    if(!now)return '';
    if(b.why==='nightAhead')return t?card(`Be asleep by ${clockMin(t.bed)} tonight.`,[`That gets you the ${need} you need.`])
      :card('Keep the same bedtime each night.',['It takes a few nights before this page can say when to be asleep.']);
    return card('Wear your watch tonight.',['Charge it before bed, so it lasts the night.',b.ready==null&&`Today has no Sleep score and no ${SCORE}. Both need the night.`,
      t&&`Be asleep by ${clockMin(t.bed)} for the ${need} you need.`]);
  }
  const late=data.parts&&data.parts.some(p=>p.id==='late'&&p.points<p.of);
  if(t)return card(`Be asleep by ${clockMin(t.bed)} tonight.`,[late&&same]);
  if(now)return card('Keep the same bedtime each night.',['It takes a few nights before this page can say when to be asleep.']);
  return late?card('A steady bedtime costs no points.'):'';
}
/* what moved Sleep: the app's patterns, such as the last meal. The bedtime is a part of the score, so "What cost you
   most" says it and this card has no row for it. With no row the card is left out: it must not say "Nothing stands
   out." under a card that names a late bedtime */
function sleepMoved(k,data,b){
  const r=bodyMoves[readingKey('sleep',k)];
  return data.usual==null||r&&r.ok&&!r.rows.length?'':causeCard('sleep',k,b);
}
/* the Sleep cell and what the night came to, on the chosen card */
function sleepHero(data,b,now){
  const score=b.sleep==null?null:r0(b.sleep),night=now?'last night':'that night';
  let lines;
  if(score==null)lines=b.why==='nightAhead'?['Your night’s sleep is not in yet.','']
    :[`No sleep was recorded ${night}.`,data&&data.ok&&!data.week&&now?'Wear your watch to bed.':''];
  else{
    const has=data&&data.ok&&data.need;
    const said=`${hm(b.asleep)} asleep.${has?` You needed ${hmm(data.need.total)}.`:''}`;
    const against=!has?'':data.usual!=null?data.diff?`${r0(Math.abs(data.diff))} ${data.diff>0?'above':'below'} your usual of ${r0(data.usual)}.`:`Same as your usual of ${r0(data.usual)}.`:data.nightsNeeded!=null?`Learning your usual. ${data.nights} of ${data.nightsNeeded} earlier nights ${data.nights===1?'is':'are'} in.`:'';
    lines=[said,against];
  }
  return `<div class="cell sleephero" ${cardAttr()}>${bit('sleep',sleepShapes(score,cellPick.card,HERO_LINE),score==null?'No Sleep score':`Sleep ${score} of 100`)}<div><b>${lines[0]}</b>${lines[1]?`<p>${lines[1]}</p>`:''}</div></div>`;
}
/* the morning note on the Sleep page (docs/design/dec29-sleep-causes, "Fixing it later that day"): what he answered and
   what he left open. On the day itself it can be changed, or added after a skip. An earlier day shows its note and
   cannot be changed. With the switch off, or with no night, nothing offers to add one */
const noteSaid=m=>[m.rested?`Rested ${m.rested} of 5.`:'',m.drinks==null?'':m.drinks?'Drinks last night.':'No drinks last night.',m.ill==null?'':m.ill?'Ill.':'Not ill.'].filter(Boolean).join(' ');
function noteRow(k,b){
  const m=S.mornings[k]||{},said=noteSaid(m),now=k===bodyToday();
  if(!said&&!(now&&morningNoteOn()&&b.asleep!=null))return '';
  const open=now&&[m.rested==null&&'how rested',m.drinks==null&&'drinks',m.ill==null&&'ill'].filter(Boolean);
  return rcard('Your morning note',said||'No note this morning.',(said&&open.length?`<p class="rline">Not answered: ${open.join(', ')}.</p>`:'')
    +(now?pageRow(said?'Change it':'Add it','data-a="noteOpen"'):''));
}
function noteSheet(){
  const n=ui.note;
  sheet('Your morning note',`<div class="mnote">${noteQuestions(n.a)}<button class="btn pri full" data-a="noteSave">Save</button></div>`,niceDate(n.k),true);
}
function vSleep(k,from,fresh){
  const b=bodyDays[k],data=bodySleeps[k],head=pageTop('Sleep',from,'cardClose',backName());
  charts={};chartW=pageChartWidth();
  if(!b)return head+pageCols(readState(bodyRead(),'Reading this day…'));
  if(!b.ok)return head+pageCols(failBox('This day could not be worked out. Unlock the phone, then tap Try again.',tryAgain('bodyAsk')));
  // parts that are not of the number shown would not add up to it
  const has=data&&data.ok&&(data.score??null)===(b.sleep??null),top=sleepHero(has?data:null,b,fresh);
  const how=noteRow(from,b)+howRow('Sleep',`Sleep says how well ${fresh?'last':'that'} night covered what your body needed, 0 to 100.`,
    has&&data.parts&&'Hours make the score: 100 for all the hours you needed, and less for each one short. Falling asleep off your usual time can take up to 30% of it away, and time awake in the night up to 20%.',
    has&&data.stages&&'Stages show when your watch recorded them.');
  const night=()=>data.parts?costCard(data,fresh)+partsRow(data)+stagesCard(data,fresh):'',why=()=>(data.parts?needCard(data,fresh):'')+sleepTrend(data,fresh);
  if(b.updating){ // the last scores: no advice from them
    const line=readState(b,'')+(b.nothing||!isNum(b.at)?'':rnote(`These are your last scores, from ${atWhen(b.at)}.`));
    return head+pageCols(top+line+(has?night():''),has?why():'',how);
  }
  if(!has)return head+pageCols(top+(data&&!data.ok?failBox('This night could not be worked out. Unlock the phone, then tap Try again.',tryAgain('readingAsk')):waitRow('Working out this night…')),'',how);
  // no night in 6 months: the page is its first card
  if(data.score==null&&!data.week)return head+pageCols(top,'',how);
  return head+pageCols(top+night(),why()+sleepMoved(k,data,b),sleepDo(data,b,fresh)+how);
}

/* ---------- actions ---------- */
Object.assign(A,{
  cardOpen(d){ui.card={id:d.id,w:d.w,name:d.name};leaveToday();render();askReading();askWorkout()},
  // a page opened from a page goes back to it, to the same place
  cardLink(d){ui.card={id:d.id,from:{card:ui.card,ready:ui.ready,at:window.scrollY||0}};ui.ready=false;window.scrollTo(0,0);render();askReading()},
  cardReady(){ui.card.at=window.scrollY||0;ui.ready=true;window.scrollTo(0,0);render()},
  cardClose(){const f=ui.card&&ui.card.from;if(!f){ui.card=null;return backToToday()}ui.card=f.card;ui.ready=!!f.ready;render();window.scrollTo(0,f.at);askReading()},
  readingSpan(d){if(!ui.card||!Object.hasOwn(SPANS,d.s))return;ui.card.span=d.s;render()},
  readingAsk(){delete bodyMoves[readingKey(ui.card.id,bodyKey())];if(ui.card.id==='sleep')delete bodySleeps[bodyKey()];else delete bodyReadings[readingKey(ui.card.id,bodyKey())];render();askReading()},
  loadAsk(){delete bodyLoads[bodyKey()];render();askReading()},
  workoutAsk(){delete bodyWorkouts[bodyKey()+'|'+ui.card.w];render();askWorkout()},
  // the answers so far are the ones to start from. Only today's note opens
  noteOpen(){const k=bodyToday(),{rested,drinks,ill}=S.mornings[k]||{};ui.note={k,sheet:true,a:JSON.parse(JSON.stringify({rested,drinks,ill}))};noteSheet()},
  noteSave(){if(!ui.note||!ui.note.sheet)return;noteStore(ui.note.k,ui.note.a);closeSheet();render()},
});
