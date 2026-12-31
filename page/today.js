'use strict';
/* Today: the drawings, the message, My day and the readings, ATP opened and the week view. */

/* ---------- today ---------- */
/* Today (docs/today-health.md) is the body's only: three circles, one message, My day and the readings, with Ready
   opened and the week view one tap away (docs/body.md). The app works out one day at a time from the readings on the
   phone (apple/FuelCore/Sources/FuelCore/BodyScreen.swift) and this page only draws it: no score, usual or range is
   worked out here. Which readings show is a choice about this screen, so it stays out of the data. Only the iPhone app
   has readings, so the website has no Today */
const hasToday=()=>!!(window.fuelHealth&&window.fuelHealth.body);
let bodyDays={}; // the answers by day, shown while a newer one is on its way
/* the day Today is on. Past midnight that is still the day he woke up on, until the new night is in. The app says so
   (LongDay.swift): asked for the new date, it answers with the day before, and the new date in still */
let goesOn=null; // {k, on}: day k goes on past midnight, on date on
const bodyToday=()=>goesOn&&goesOn.on===today()?goesOn.k:today();
const bodyKey=()=>ui.bodyDay||bodyToday(); // ui.bodyDay is null on today, so that the next day moves it on
function askBody(){
  if(!hasToday()||!healthOn()||unopened)return;
  const k=ui.bodyDay||today(); // the date, also while the day before goes on: the answer says when that is over
  try{window.fuelHealth.body(k)}catch(e){bodyArrived(JSON.stringify({ok:false,k}))}
  askReading();askWorkout(); // and what the open page draws of it
}
const askBodyTab=()=>ui.span?askBodyWeek():askBody(); // whichever of its screens is open
function askProgress(){ // the ATP line's figures, or the ATP chart when that is open
  if(ui.pg==='score')return askBodyWeek();
  if(!ui.pg&&hasScores()&&!unopened)try{window.fuelHealth.bodyWeek('half')}catch(e){bodyWeekArrived(JSON.stringify({ok:false,span:'half'}))}
}
function askOpenScores(){ // what the open screen shows of the scores, after new readings or new watch entries
  if(onHealthPage())askScores();if(ui.tab==='today')askBodyTab();if(ui.tab==='progress')askProgress();
}
/* a workout's page is looked up in the day Today shows, so it closes when that day moves on */
const closeWorkout=()=>{ui.card=null;if(ui.tab==='today')window.scrollTo(0,0)};
function bodyArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!isDay(r.k))return;
  const was=bodyDays[r.k];
  if(!r.ok&&was&&was.ok&&document.hidden)return; // the phone is locked. What is here stands until mTOR is looked at again, and then it asks
  const from=bodyKey();
  if(r.ok&&isDay(r.still))goesOn={k:r.k,on:r.still};
  else if(r.ok&&r.k===today())goesOn=null;
  bodyDays[r.k]=r.ok&&Array.isArray(r.numbers)&&Array.isArray(r.workouts)&&Array.isArray(r.parts)?r:{ok:false,k:r.k};
  workoutRead(r.k,was);
  if(from!==bodyKey()){ // the open page is of another day now
    if(ui.card&&ui.card.id==='workout')closeWorkout();
    if(ui.tab==='today'&&!ui.span)askReading();
  }
  if(ui.tab==='today'&&r.k===bodyKey())showAdded();
}
/* Tor, the ATP score, in a box of 56 as the round watch face part draws it (`tor` in docs/tor-everywhere/source/gen.py).
   n: the number inside, '' for none, null for no score. fill: the band's colour. The line round it is 2 px at any size.
   arms: the pose, a name of TOR_POSES. edge: the colour of his line and of his arms. ink: of his eyes and number */
// The arms, a pose for each of his colours (`POSES` in docs/three-cells/source/barbell.py). Each is the left arm: where it
// leaves the body, the two handles of its curve, where it ends, and the middle of the fist. The right arm is its mirror
const TOR_POSES={go:[[5.5,36],[-2.5,36],[-5.5,28],[-2,21],[-2.5,19]],ease:[[5,29.5],[-3.5,29.5],[-6.5,37],[.6,41.2],[1.6,43.2]],rest:[[5.5,36],[-1,36],[-2.6,41],[-1.9,46.6],[-1.9,48.8]]};
const TOR_FIST=4.2;
function torArms(pose,fill,edge,line){
  const[a,b,c,d,fist]=TOR_POSES[pose],sides=[q=>q,q=>[56-q[0],q[1]]],at=q=>q[0].toFixed(2)+' '+q[1].toFixed(2);
  const st=`stroke-width="${line}" stroke-linecap="round" vector-effect="non-scaling-stroke"`;
  return `<path class="arms" d="${sides.map(m=>`M${at(m(a))}C${at(m(b))} ${at(m(c))} ${at(m(d))}`).join('')}" style="fill:none;stroke:var(--${edge})" ${st}/>`
    +sides.map(m=>`<circle cx="${m(fist)[0].toFixed(2)}" cy="${fist[1].toFixed(2)}" r="${TOR_FIST}" style="fill:var(--${fill});stroke:var(--${edge})" ${st}/>`).join('');
}
const TOR_BODY='M'+Array.from({length:72},(_,i)=>{const t=2*Math.PI*i/72,r=26.2+1.1*Math.sin(3*t+.6)+.6*Math.sin(5*t+1.2);return (28+r*Math.cos(t)).toFixed(2)+' '+(28+r*Math.sin(t)).toFixed(2)}).join('L')+'Z';
function torShapes(n,fill,eyes,{arms,mouth,line=2,edge:wall='ink',ink:dark='ink'}={}){
  const paint=name=>`fill:var(--${name})`,edge=name=>`style="${paint(name)};stroke:var(--${wall})" stroke-width="${line}" stroke-linecap="round" vector-effect="non-scaling-stroke"`,ink=`style="${paint(dark)}"`;
  const curve=(d,w)=>`<path d="${d}" style="fill:none;stroke:var(--${dark})" stroke-width="${w}" stroke-linecap="round"/>`;
  const flex=arms?torArms(arms,fill,wall,line):'';
  const eye=x=>eyes==='open'?`<circle cx="${x}" cy="14.500" r="2.500" ${ink}/><circle cx="${x+.9}" cy="13.600" r=".800" style="${paint('white')}"/>`
    :eyes==='half'?`<path d="M${x-2.6} 14.500a2.600 2.600 0 0 0 5.200 0z" ${ink}/>`
    :eyes==='happy'?curve(`M${x-2.6} 15.500q2.600-3.400 5.200 0`,1.6):curve(`M${x-2.6} 14.100q2.600 2.800 5.200 0`,1.5);
  const z=n===null?curve('M40.500 8.500h3.500l-3.500 4h3.500',1.2):'',said=n===null?'--':String(n); // the z is a drawing, not a word
  return `${flex}<path class="blob" d="${TOR_BODY}" ${edge(fill)}${n===null?' stroke-dasharray="4 4"':''}/>${eye(21.5)}${eye(34.5)}${z}${
    mouth?curve('M22.500 26q5.500 5.500 11 0',1.8):''}${said&&`<text x="28" y="40" text-anchor="middle" font-size="${said.length>2?17.6:22}" style="${paint(dark)};font-family:var(--display);font-weight:800">${said}</text>`}`;
}
/* the drawings of docs/body/source/gen.py, in the colours' names */
const BODY_ICONS={
 sleep:'<path d="M16 7c5 0 9 3.500 9.500 8.500S23 26 16.500 26 6.500 22.500 6.500 16 11 7 16 7z" style="fill:var(--violet-tint)" class="k"/><path d="M11.500 16.500q1.500 1.500 3 0M17.500 16.500q1.500 1.500 3 0M15 20.500q1 .800 2 0" fill="none" class="k"/><path d="M23 3h4l-4 4h4" fill="none" style="stroke:var(--ink)" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>',
 walk:'<path d="M16 12v4M16 16l-5 8M16 16l5 8" fill="none" class="k"/><circle cx="16" cy="7.500" r="5" style="fill:var(--pink)" class="k"/><ellipse cx="10" cy="25" rx="3.500" ry="2" style="fill:var(--lime)" class="k"/><ellipse cx="22" cy="25" rx="3.500" ry="2" style="fill:var(--lime)" class="k"/><path d="M3 29.500h26" fill="none" style="stroke:var(--ink)" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.100 4.300"/>',
 lift:'<path d="M11 17h10" fill="none" style="stroke:var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="7.500" cy="17" r="5" style="fill:var(--white)" class="k"/><circle cx="24.500" cy="17" r="5" style="fill:var(--white)" class="k"/><path d="M12.500 8.500l-1.500-3M16 7.500V4M19.500 8.500l1.500-3" fill="none" class="k"/>',
 load:'<rect x="4" y="8" width="24" height="16" rx="5" style="fill:var(--pink)" class="k"/><path d="M11.500 8.500l-2.500 15M17.500 8.500l-2.500 15M23.500 8.500l-2.500 15" fill="none" class="k"/>',
 eat:'<path d="M11 11l11 4.500M11 11l2.500 12" fill="none" class="k"/><circle cx="11" cy="11" r="6" style="fill:var(--lime)" class="k"/><circle cx="22.500" cy="15.500" r="5" style="fill:var(--aqua)" class="k"/><circle cx="13.500" cy="24" r="4" style="fill:var(--sun)" class="k"/>',
 cardio:'<rect x="3" y="9" width="26" height="14" rx="7" style="fill:var(--pink)" class="k"/><path d="M8 16c1.500-4 2.500 4 4 0s2.500 4 4 0 2.500 4 4 0 2.500 4 4 0" fill="none" class="k"/>',
 hrv:'<path d="M16 27C6 20 4 14.500 4 11.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3-2 8.500-12 15.500z" style="fill:var(--pink)" class="k"/><path d="M7.500 15h4l2-4 3 8 2-4h6" fill="none" class="k"/>',
 rhr:'<path d="M16 27C6 20 4 14.500 4 11.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3-2 8.500-12 15.500z" style="fill:var(--pink)" class="k"/><path d="M9.500 13.500q1.500 1.500 3 0M19.500 13.500q1.500 1.500 3 0M15 18q1 .800 2 0" fill="none" class="k"/>',
 breath:'<path d="M13 13.500h6M13 18.500h6" fill="none" class="k"/><circle cx="9" cy="16" r="6" style="fill:var(--violet-tint)" class="k"/><circle cx="23" cy="16" r="6" style="fill:var(--violet-tint)" class="k"/>',
 steps:'<ellipse cx="11" cy="21" rx="3.500" ry="6" transform="rotate(-14 11 21)" style="fill:var(--lime)" class="k"/><ellipse cx="21" cy="11" rx="3.500" ry="6" transform="rotate(14 21 11)" style="fill:var(--lime)" class="k"/>',
 ontime:'<circle cx="16" cy="16" r="12" style="fill:var(--white)" class="k"/><circle cx="16" cy="16" r="8.500" style="fill:var(--violet-tint)" class="k"/><path d="M16 16v-5M16 16l3.500 2.500" fill="none" class="k"/>',
 burn:'<path d="M18.500 3L8 18h6.500L12 29l12-16h-7z" style="fill:var(--sun)" class="k"/>',
 temp:'<path d="M13 4h6v14.500a5.500 5.500 0 1 1-6 0z" style="fill:var(--white)" class="k"/><path d="M16 12v9" fill="none" class="k"/><circle cx="16" cy="23" r="2.500" style="fill:var(--pink)" class="k"/><path d="M11.500 4h9" fill="none" class="k"/>',
 ready:`<g transform="translate(1 1) scale(.536)">${torShapes('','lime','open',{mouth:true})}</g>`, // Tor with a mouth and no number
 run:'<path d="M18.500 11.500L14 19l6 3.500-2 6.500M14 19l-3.500 5.500H5" fill="none" class="k"/><path d="M17.500 13l-6-1-2 4M17.500 13l3.500 4 5-1" fill="none" class="k"/><path d="M3.500 6.500h6M5 10.500h3" fill="none" class="k"/><circle cx="21" cy="7" r="4" style="fill:var(--pink)" class="k"/>',
 bike:'<circle cx="7.500" cy="21.500" r="5.500" style="fill:var(--white)" class="k"/><circle cx="24.500" cy="21.500" r="5.500" style="fill:var(--white)" class="k"/><path d="M7.500 21.500l5-8h8.500l-5 8h-8.500M12.500 13.500l3.500 8M24.500 21.500L19.500 9h3.500M10 10.500h5" fill="none" class="k"/><circle cx="16" cy="21.500" r="2.200" style="fill:var(--lime)" class="k"/>',
 swim:'<path d="M5 16.500l8-7 5 7.500" fill="none" class="k"/><circle cx="23" cy="12.500" r="4" style="fill:var(--pink)" class="k"/><path d="M3 21.500q3.200-3 6.500 0t6.500 0t6.500 0t6.500 0M3 27q3.200-3 6.500 0t6.500 0t6.500 0t6.500 0" fill="none" class="k"/>',
 rope:'<path d="M5.500 14.500C3 34 29 34 26.500 14.500" fill="none" class="k"/><path d="M16 12v8M16 20l-4 4.500M16 20l4 4.500M16 14.500H6M16 14.500h10" fill="none" class="k"/><circle cx="16" cy="7" r="4.500" style="fill:var(--pink)" class="k"/><circle cx="5.500" cy="14.500" r="2.300" style="fill:var(--lime)" class="k"/><circle cx="26.500" cy="14.500" r="2.300" style="fill:var(--lime)" class="k"/>',
 yoga:'<ellipse cx="16" cy="27" rx="12.500" ry="2.800" style="fill:var(--lime)" class="k"/><path d="M16 11.500v9M16 13.500L10.500 17.500 6 21M16 13.500l5.500 4 4.500 3.500M16 20.500L5.500 24.500l15.500.500M16 20.500l10.500 4-15.500.500" fill="none" class="k"/><circle cx="16" cy="7" r="4.500" style="fill:var(--pink)" class="k"/>',
 vo2:'<path d="M16 3v8M16 11l-6 6M16 11l6 6M12 15l1.500 7M20 15l-1.500 7" fill="none" class="k"/><circle cx="8" cy="19.500" r="4" style="fill:var(--violet-tint)" class="k"/><circle cx="24" cy="19.500" r="4" style="fill:var(--violet-tint)" class="k"/><circle cx="13.500" cy="25" r="3.200" style="fill:var(--violet-tint)" class="k"/><circle cx="18.500" cy="25" r="3.200" style="fill:var(--violet-tint)" class="k"/>',
};
const bicon=(k,bg='pinkt',small)=>`<span class="bi ${bg}${small?' sm':''}" aria-hidden="true"><svg viewBox="0 0 32 32">${FOOD_ICONS[k]||BODY_ICONS[k]}</svg></span>`;
/* ---------- workout drawings ---------- */
/* Tor doing each kind of workout, with a prop from biology: set B of docs/design/dec30-workout-icons, picked by Sergio on
   Dec 30, 2026. Each is drawn in a box of 32 and has its own shape. Tor is the app's lime, flat, as docs/three-cells.md has him */
const WORKOUT_ICONS=(()=>{
  const n=v=>+v.toFixed(2),ink='var(--ink)',white='var(--white)',violet='var(--violet)',sun='var(--sun)',pink='var(--pink)',aqua='var(--aqua)',lime='var(--lime)';
  const line=(d,w=2,c=ink,more='')=>`<path d="${d}" style="fill:none;stroke:${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
  const shape=(tag,fill,w=2)=>`<${tag} style="fill:${fill};stroke:${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot=(x,y,r,fill,w=1.6)=>shape(`circle cx="${x}" cy="${y}" r="${r}"`,fill,w);
  const oval=(x,y,rx,ry,fill,turn=0,w=1.6)=>shape(`ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${turn?` transform="rotate(${turn} ${x} ${y})"`:''}`,fill,w);
  const box=(x,y,w,h,r,fill,sw=1.8)=>shape(`rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"`,fill,sw);
  const end=d=>d.trim().split(/[ ,LQ]+/).slice(-2).map(Number);
  const fist=(x,y)=>dot(x,y,2,lime),arm=d=>line(d)+fist(...end(d)); // an arm or a leg: an ink line that ends in a fist or a foot
  const leg=(d,turn)=>{const[x,y]=end(d);return line(d)+oval(x,y+.6,2.5,1.7,lime,turn)};
  const dotted=d=>line(d,2,ink,' stroke-dasharray="0.1 4.3"');
  const ladder=(d,w=4.6)=>line(d,w)+`<path d="${d}" style="fill:none;stroke:${white}" stroke-width="${n(w-2.4)}" stroke-dasharray="1.7 1.5"/>`; // DNA: two ink rails and white rungs
  const bolt=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">${shape('path d="M1.5-4.5l-3.5 5h2.5l-1 4 4-5.5h-2.5z"',sun,1.4)}</g>`;
  const mito=(x,y,rx,ry)=>oval(x,y,rx,ry,pink,0,1.8)+line(`M${n(x-rx*.55)} ${y}l${n(rx*.27)}-1.3 ${n(rx*.27)} 2.6 ${n(rx*.27)}-2.6 ${n(rx*.27)} 1.3`,1.1);
  const cell=(x,y,r,fill)=>dot(x,y,r,fill,1.8)+`<circle cx="${n(x+r*.25)}" cy="${n(y-r*.2)}" r="${n(r*.42)}" style="fill:${violet}"/>`;
  const virus=(x,y,r)=>Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return line(`M${n(x+r*Math.cos(a))} ${n(y+r*Math.sin(a))}L${n(x+(r+1.7)*Math.cos(a))} ${n(y+(r+1.7)*Math.sin(a))}`,1.5)}).join('')+dot(x,y,r,violet);
  /* Tor: r is half his width, turn in degrees, eyes open, happy or shut, look moves them sideways */
  const tor=(x,y,r,{turn=0,eyes='open',look=0,flex=false}={})=>{
    const e=r*.34,ey=-r*.2,er=Math.max(1,r*.16);
    const arms=flex?`<path d="M5.5 36c-8 0-11-8-7.5-15M50.5 36c8 0 11-8 7.5-15" style="fill:none;stroke:${ink}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
      +[-2.5,58.5].map(cx=>`<circle cx="${cx}" cy="19" r="5.5" style="fill:${lime};stroke:${ink}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`).join(''):'';
    const eye=cx=>eyes==='open'?`<circle cx="${n(cx)}" cy="${n(ey)}" r="${n(er)}" style="fill:${ink}"/>`
      :line(eyes==='happy'?`M${n(cx-er*1.2)} ${n(ey+.5)}q${n(er*1.2)}-${n(er*1.7)} ${n(er*2.4)} 0`:`M${n(cx-er*1.2)} ${n(ey-.3)}q${n(er*1.2)} ${n(er*1.6)} ${n(er*2.4)} 0`,1.3);
    return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${n(r/26.2)}) translate(-28 -28)">${arms}<path d="${TOR_BODY}" style="fill:${lime};stroke:${ink}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g>`
      +`<g transform="translate(${x} ${y}) rotate(${turn}) translate(${look} 0)">${eye(-e)}${eye(e)}${line(`M${n(-r*.27)} ${n(r*.22)}q${n(r*.27)} ${n(r*.3)} ${n(r*.54)} 0`,1.3)}</g>`;
  };
  const glove=(x,y,turn)=>`<g transform="rotate(${turn} ${x} ${y})">${box(x-1.7,y+2.6,3.4,2.6,.8,violet,1.4)}${dot(x-2.6,y+.4,1.6,pink)}${dot(x,y,3.4,pink,1.8)}</g>`;
  const loop='M4.5 25.5a11.5 4.5 0 1 0 23 0a11.5 4.5 0 1 0 -23 0',pulse='M17 29.5h2.5l3-15.5 3.5 12.5 2-6.5 1.5 9.5h1.5';
  /* each: its ground, then what is drawn behind Tor, Tor, and what is drawn over him */
  return {
    rope:['sun',ladder('M5 17.5C2.5 33.5 29.5 33.5 27 17.5')+arm('M10.5 13.5L5 17')+arm('M21.5 13.5L27 17')+leg('M13.5 19.5L13 23')+leg('M18.5 19.5L19 23'),tor(16,13,7,{eyes:'happy'}),''],
    weights:['lilac',line('M3 7h26',2.6)+mito(5,7,2.8,5.2)+mito(27,7,2.8,5.2)+arm('M10.5 17L10 7.5')+arm('M21.5 17L22 7.5')+leg('M13 26L12.5 28.3')+leg('M19 26L19.5 28.3'),tor(16,19.5,7.3),''],
    run:['sun',ladder('M1 29.8h30',4.2)+line('M2.5 6h5M1.5 10h3.5',1.6)+arm('M11 12L6 15.5')+leg('M14 19L8.5 23L4.5 21.5',-30)+leg('M19.5 19.5L23.5 22L24.5 26',10),tor(17,13,7,{turn:10,look:1}),arm('M22 15L27 11.5')],
    walk:['aqua',arm('M7 13.5L3.5 16.5')+leg('M11.5 19L9 26')+leg('M15.5 19L18 26'),tor(13,12.5,7,{look:1}),line('M22 15.5L25.5 22',1.3)+arm('M18.5 14.5L22 15.5')
      +oval(26,25.5,4,2.8,pink,-8,1.8)+`<circle cx="25" cy="25" r=".7" style="fill:${ink}"/><circle cx="27.6" cy="24.7" r=".7" style="fill:${ink}"/>`+dotted('M3 30.5h26')],
    bike:['aqua',cell(8,24,5.2,white)+cell(24,24,5.2,white)+line('M8 24L13.5 17.5H21L24 24M13.5 17.5L16.5 24L21 17.5M24 24L22 13.5')+leg('M14.5 16L16.5 22.5'),tor(14.5,10,6.5,{turn:8,look:1}),arm('M19.5 12L22.5 13.5')],
    swim:['aqua',line('M9 14.5q-1.5-3-3 0t-3 0t-2.5-.5'),tor(15.5,14.5,7,{turn:-6,look:1}),arm('M20 9.5Q25.5 3.5 28.5 11')
      +shape('path d="M-2 20.5q2.7-3 5.4 0t5.4 0t5.4 0t5.4 0t5.4 0t5.4 0t5.4 0V34H-2z"',white)+line('M4 26.5q2-1.5 4 0M14 26.5q2-1.5 4 0M24 26.5q2-1.5 4 0',1.6)+dot(26.5,3.5,1.2,white,1.2)+dot(30,6.5,.9,white,1.2)],
    row:['aqua','',tor(16,12,7),shape('path d="M3.5 19.5h25q-1.5 8-8 8h-9q-6.5 0-8-8z"',pink)+line('M8.5 23.5l2.5-1.7 2.5 1.7 2.5-1.7 2.5 1.7 2.5-1.7 2.5 1.7',1.2)
      +line('M10 16L3.5 28.5')+line('M22 16L28.5 28.5')+oval(3,28.5,1.9,3,white,28)+oval(29,28.5,1.9,3,white,-28)+fist(9.5,16.5)+fist(22.5,16.5)],
    elliptical:['sun',ladder(loop,4.2)+line('M6.5 9L11 24.5M25.5 11.5L21 21.5',2.2)+line('M10 11.5L7 10.5M22 12.5L25 13')+line('M14 17.5L12 23.5M18 17.5L20.5 20.5')
      +box(8.3,23.2,6.4,2.6,1.3,white)+box(17.8,20.2,6.4,2.6,1.3,white),tor(16,11.5,6.5),fist(7,10.5)+fist(25,13)],
    stairs:['sun',line('M3 30q6-1 8.5-5.5t7-5.5 7-5 5-6')+[[2,26.5,pink],[9,21.5,aqua],[16,16.5,pink],[23,11.5,aqua]].map(([x,y,c])=>box(x,y,7.5,3.2,1.6,c)).join('')
      +arm('M5.5 12L3 15.5')+leg('M9 17L6 23.5')+leg('M12.5 17L13.5 19'),tor(11,11,6.5,{look:1}),arm('M16.5 11.5L20 8.5')],
    hiit:['sun',bolt(3.7,17,.95)+bolt(28.3,17,.95)+arm('M10.5 12L5 6')+arm('M21.5 12L27 6')+leg('M12.5 20.5L8 26.5',-25)+leg('M19.5 20.5L24 26.5',25),tor(16,14.5,7,{eyes:'happy'}),bolt(16,3.6,.6)],
    core:['lilac',box(2,27,28,3.6,1.8,pink)+line('M7.5 27.3l-1 3M12.5 27.3l-1 3M17.5 27.3l-1 3M22.5 27.3l-1 3M27 27.3l-1 3',1.6)+leg('M15 17.5L5 24.5',20)+arm('M18 19L17.5 24.8')+arm('M23.5 19L24.5 24.8'),
      tor(20.5,13.5,6.5,{look:1}),shape('path d="M28.5 4.5q-1.6 2.3 0 3.3 1.6-1 0-3.3z"',white,1.2)],
    yoga:['pink',`<circle cx="16" cy="14.5" r="13" style="fill:none;stroke:${white}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.1 4.54"/>`
      +arm('M10 15L5 19.5')+arm('M22 15L27 19.5')+leg('M12 20.5Q16 26.5 23.5 23.5')+leg('M20 20.5Q16 26.5 8.5 23.5'),tor(16,13.5,7,{eyes:'shut'}),''],
    boxing:['lilac',virus(27.2,7,2.5)+line('M23 10l-1.5 1M26 12.5l-.5 1.5',1.6)+leg('M10 23.5L9 27.5')+leg('M15 23.5L16.5 27.5')+line('M7 15L5 12')+line('M19 16L21 14.5'),tor(12.5,17,7.3,{look:1}),glove(5.5,10.5,-20)+glove(22.5,13.5,60)],
    tennis:['pink',line('M22.5 12.5L24 9.5',2.6)+oval(25.8,5.5,3.8,4.8,white,28,1.8)+`<g transform="rotate(28 25.8 5.5)">${line('M25.8 1.2v8.6M22.5 5.5h6.6M24 2v7M27.6 2v7M22.8 3.7h6M22.8 7.3h6',.8)}</g>`
      +cell(6.5,5.5,2.9,sun)+arm('M7 18L3.5 21')+leg('M10.5 25L10 28')+leg('M16 25L16.5 28'),tor(13,18.5,7.3,{look:1}),arm('M19.5 15.5L22.5 12.5')],
    soccer:['pink',dotted('M2 30.5h28')+arm('M6.5 11.5L3 8.5')+arm('M19 11L23.5 8.5')+leg('M11 19L9.5 26')+leg('M15.5 18.5L21 22',-25),tor(12.5,12.5,7,{turn:-8,look:1}),cell(26.3,24.5,4,white)],
    hike:['aqua',line(pulse,4.6)+line(pulse,2,white)+box(2,13.5,4.5,7.5,1.8,violet)+leg('M8 24L6.5 27.5')+leg('M13 24L14.5 27.5'),tor(10.5,17.5,7,{look:1}),arm('M16.5 18.5L19 16')],
    general:['pink',line('M1.5 28.5h7.5l2.5-3.5 4.5 6 2.5-3.5 2 1h10'),tor(16,14.5,8.3,{flex:true,eyes:'happy'}),''],
  };
})();
/* The one place that says which drawing a kind of workout has. A kind that is not here has the general one */
const KIND_ICONS={'Jump rope':'rope',Weights:'weights','Functional strength':'weights',Run:'run','Wheelchair run':'run','Track and field':'run',
  Walk:'walk','Wheelchair walk':'walk',Bike:'bike','Hand cycling':'bike',Swim:'swim','Water fitness':'swim','Water polo':'swim',Rowing:'row',Paddling:'row',
  Elliptical:'elliptical',Stairs:'stairs','Step training':'stairs',HIIT:'hiit','Cross training':'hiit','Mixed cardio':'hiit',Cardio:'hiit',Core:'core',
  Yoga:'yoga',Pilates:'yoga',Flexibility:'yoga',Cooldown:'yoga','Mind and body':'yoga','Tai chi':'yoga',Barre:'yoga',Boxing:'boxing','Martial arts':'boxing',
  Tennis:'tennis',Pickleball:'tennis',Badminton:'tennis',Squash:'tennis',Racquetball:'tennis','Table tennis':'tennis',Soccer:'soccer',Hike:'hike',Climbing:'hike'};
/* a workout's drawing in its square. ground: another ground than the drawing's own, such as white for one not done yet */
function workoutBadge(icon,ground){
  const[own,under,tor,over]=WORKOUT_ICONS[icon]||WORKOUT_ICONS.general;
  return `<span class="bi wk-${ground||own}" data-workout="${WORKOUT_ICONS[icon]?icon:'general'}" aria-hidden="true"><svg viewBox="0 0 32 32">${under}${tor}${over}</svg></span>`;
}
const BAND={'Go':'lime','Ease off':'sun','Rest':'coral'};
const one=n=>(+n).toFixed(1);
const commas=(n,places=0)=>(+n).toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
const hmm=min=>Math.floor(min/60)+':'+z2(min%60);
const clockOf=(d,zone)=>clockIn(d,zone).replace(/\s/g,' ');
const clockMin=min=>clockOf(new Date(2000,0,1,0,min));
function span(from,to,zone){ // 7:30 to 8:05 AM, 11:05 PM to 6:47 AM
  const a=clockOf(new Date(from),zone),b=clockOf(new Date(to),zone);
  return (a.slice(-2)===b.slice(-2)?a.slice(0,-3):a)+' to '+b;
}
const pct=v=>v==null?'–':r0(v)+'<span>%</span>';
const LOAD_TOP=21; // the end of the scale, "top" in scores.json
const aimOf=b=>b.loadFrom>0?`Load ${b.loadFrom} to ${b.loadTo}`:`Load under ${b.loadTo}`;
function noReady(b,now,bare){ // why a day has no number. bare: the reason alone, under words that already say so
  const night=now?'last night':'that night',wear=now?' Wear your watch to bed.':'';
  const why=b.why==='nightAhead'?'your night’s sleep is not in yet.' // after midnight, before it: nothing was missed
    :b.why==='noSleep'?`no sleep was recorded ${night}.`+wear
    :b.why==='fewHRV'?`${night} has ${plural(b.hrvReadings,'heart rate variability reading')}, and it takes ${b.hrvNeeded}.`
    :`${night} has no heart rate variability readings.`+wear;
  return bare?cap(why):(now?`No ${SCORE} today: `:`No ${SCORE} for this day: `)+why;
}
const TREND={up:'up',level:'level',down:'down'}; // heart rate variability over the last week
function warningsHTML(b,now,opens){ // readings far above usual, which Ready leaves out. It names them and says no more. opens: each leads to its reading's page
  const night=now?'Last night':'That night';
  const list=(b.warnings||[]).filter(w=>w.diff>0).map(w=>{const d=w.diff; // one far below usual is from an older iPhone app, and is no warning
    const id=w.id==='wrist'?'wrist':'breathing',said=id==='wrist'?`${night} your wrist temperature was ${one(d)}\u00a0°C above your usual.`:`${night} your breathing rate was ${one(d)} a minute above your usual.`;
    return opens?`<button class="alert" data-a="cardOpen" data-id="${id}"><span class="at">${said}</span>${CHEV}${opensWords(NUMS[id][0],'')}</button>`:notice(said,'')});
  return list.length?`<div class="status bodywarn">${list.join('')}</div>`:'';
}
const needsNights=b=>`${SCORE} needs ${b.nightsNeeded} nights. ${b.nights} ${b.nights===1?'is':'are'} in.`;
/* Sleep and Load are drawings in a box of 56, as Tor is. Sleep is a mitochondrion, `bean` in
   docs/cell-looks/source/gen.py: an oval bent into a bean, with nine folds from the top and the foot in turn, short
   behind the number so that it reads */
const BEAN=(()=>{
  const A=26.5,B=17.5,N=2.7,WALL=3.1,lift=x=>4.6*((x/A)**2-.4),at=n=>n.toFixed(2);
  const outline=inset=>'M'+Array.from({length:96},(_,i)=>{
    const t=2*Math.PI*i/96,c=Math.cos(t),s=Math.sin(t);
    const x=Math.sign(c)*(A-inset)*Math.abs(c)**(2/N),y=Math.sign(s)*(B-inset)*Math.abs(s)**(2/N);
    return at(28+x)+' '+at(28+y+lift(x));
  }).join('L')+'Z';
  const folds=Array.from({length:9},(_,i)=>{
    const x=5*i-20,w=(B-WALL)*Math.max(0,1-Math.abs(x/(A-WALL))**N)**(1/N),long=2*w*(Math.abs(x)>12?.64:.2),y=28+lift(x);
    return `M${at(28+x)} ${at(i%2?y+w+1:y-w-1)}V${at(i%2?y+w-long:y-w+long)}`;
  }).join('');
  return {left:28-A,wide:2*A,outer:outline(0),inner:outline(WALL),folds};
})();
let clips=0; // each drawing names its own clip paths
const bit=(kind,shapes,label)=>`<svg class="bit ${kind}" viewBox="0 0 56 56" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${shapes}</svg>`;
// the number in a drawing, with an ink line round it, as it lies on the drawing
const bitNumber=(said,x,y,size=19)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" stroke-width="4.600" stroke-linejoin="round" paint-order="stroke" style="fill:var(--white);stroke:var(--ink);font-family:var(--display);font-weight:800;letter-spacing:-.02em">${said}</text>`;
/* v: 0 to 100, or null for no score. The pink part is the score: from the left end to v parts of the bean's width */
function beanShapes(v){
  const k='bit'+ ++clips,part=`<rect x="${BEAN.left}" y="0" width="${(BEAN.wide*Math.min(v||0,100)/100).toFixed(2)}" height="56"`;
  const folds=(colour,width,more='')=>`<path d="${BEAN.folds}" fill="none" style="stroke:var(--${colour})" stroke-width="${width}" stroke-linecap="round"${more}/>`;
  return `<defs><clipPath id="${k}o"><path d="${BEAN.outer}"/></clipPath><clipPath id="${k}i"><path d="${BEAN.inner}"/></clipPath><clipPath id="${k}p">${part}/></clipPath></defs><g transform="rotate(-10 28 28)">`
    +`<g clip-path="url(#${k}o)"><rect width="56" height="56" style="fill:var(--violet-deep)"/>${part} class="lit" style="fill:var(--pink)"/></g>`
    +`<path d="${BEAN.inner}" style="fill:var(--ink);stroke:var(--ink)" fill-opacity=".2" stroke-width="1.100"/>`
    +`<g clip-path="url(#${k}i)">${folds('ink',5.4)}${folds('violet-deep',3.2)}<g clip-path="url(#${k}p)">${folds('pink',3.2)}${folds('white',3.2,' stroke-opacity=".55"')}</g></g>`
    +`<path class="edge" d="${BEAN.outer}" fill="none" style="stroke:var(--ink)" stroke-width="1.500" stroke-linejoin="round"/></g>${bitNumber(v==null?'--':v,28,34.8)}`;
}
/* Load is a heart, `heart` in docs/cell-looks/source/heart.py, on its violet ground. Pink rises from the foot, 0, to
   the top of the body, 21: the two vessels never fill. What is over the aim is coral, and two lime marks on the wall
   are the aim. The heart is tilted, but the edges of the pink, the coral and the marks are level */
const HEART_BODY='M27 53C12 45 2.500 33 4.500 22C6 13.500 14 9.500 21 12.500C24 13.500 26 15 28 17.500C31 12.500 38 10.500 44 12.500C52 15.500 53.500 25.500 49.500 33.500C45.500 42.500 36 50 27 53Z';
const HEART_VESSELS=['M17.500 14.500L15.500 4.500Q15.200 2 17.700 1.700L22 1.200Q24.500 1 24.800 3.500L26 16Z',
  'M30 16.500L32.500 5Q33 2.600 35.400 3.100L39 3.900Q41.400 4.500 40.800 6.900L38.500 14.500Z'];
const HEART_CREASE='M36 14.500C40 15 44.500 18 45.500 23';
/* load: the number as it shows, or null. aim: [from, to] or null. With no score there are no marks and no red */
function heartShapes(load,aim){
  const k='bit'+ ++clips,at=n=>n.toFixed(2),yOf=v=>53-42*Math.min(v,LOAD_TOP)/LOAD_TOP,tilt='transform="rotate(8 28 28)"';
  const marks=load==null?null:aim;
  const level=(y,high,more='')=>`<rect${more} x="-10" y="${at(y)}" width="76" height="${at(high)}"`;
  const fill=(cls,colour,y,high)=>level(y,high,cls&&` class="${cls}"`)+` style="fill:var(--${colour})"/>`;
  const line=(d,colour,width,more='')=>`<path d="${d}" ${tilt} fill="none" style="stroke:var(--${colour})" stroke-width="${width}" stroke-linejoin="round"${more}/>`;
  let h=[...HEART_VESSELS,HEART_BODY].map((d,i)=>`<defs><clipPath id="${k}-${i}"><path d="${d}" ${tilt}/></clipPath></defs><g clip-path="url(#${k}-${i})">`
    +fill('','violet-deep',-10,76)+(load?fill('lit','pink',yOf(load),80):'')
    +(load&&marks&&load>marks[1]?fill('over','coral',yOf(load),yOf(marks[1])-yOf(load)):'')
    +'</g>'+line(d,'ink',1.5,' class="edge"')).join('')+line(HEART_CREASE,'ink',1.3,' stroke-linecap="round"');
  if(marks){
    const[from,to]=marks;
    h+=`<defs><clipPath id="${k}-aim">${level(yOf(to),yOf(from)-yOf(to))}/></clipPath></defs><g clip-path="url(#${k}-aim)">`
      +line(HEART_BODY,'ink',5.6)+line(HEART_BODY,'lime',3,' class="aim"')+'</g>';
  }
  const said=load==null?'--':one(load);
  return h+bitNumber(said,27.5,36,said.length>3?18:19);
}
/* The three cells of Today's scores card (docs/three-cells.md): Sleep is a bean asleep in its nightcap, ATP is Tor with
   his arms, and Load a cell like Tor with a barbell across its chest. Each is one flat colour inside its line, and the
   colour follows the number. Every shape and value is the one of docs/three-cells/source/barbell.py, in a box of 56.
   The card and Load's colour are two choices (docs/three-cells.md, "The two choices"). This is the one place that says
   which pair is drawn: the one chosen in Settings, which a new install has on Night blue and Grape */
const cellPick={get card(){return colourPick('cardColour',S.settings.cardColour)},get load(){return colourPick('loadColour',S.settings.loadColour)}};
// line: of a cell, of Tor's arms and of a bar. dark: no score is the dim body. near: the cells with a light edge round them
const CELL_CARDS={night:{line:'light-line',dark:true},soft:{line:'ink'},sunshine:{line:'ink'},violet:{line:'ink',near:['sleep-blue','load-grape','lilac']}};
const CELL_LOADS={grape:'load-grape',jade:'load-jade',spring:'load-spring-green',sunny:'load-sunny',turquoise:'load-turquoise'};
const SLEEP_STEPS={good:67,medium:34,sparks:75}; // `sleep.steps` in scores.json
const sleepRange=v=>v>=SLEEP_STEPS.good?(v>=SLEEP_STEPS.sparks?'sparks':'good'):v>=SLEEP_STEPS.medium?'medium':'bad';
const SLEEP_LOOK={sparks:['sleep-blue','shut'],good:['sleep-blue','shut'],medium:['orange','half'],bad:['red','awake']}; // the colour and the eyes
const TOR_LOOK={'Go':['lime','go'],'Ease off':['orange','ease'],'Rest':['red','rest']}; // Tor's colour on the card, and his pose
const CELL_FOOT=54,CELL_EYES=[21.5,34.5],CELL_EYE_Y=14.5;
const CELL_NS='vector-effect="non-scaling-stroke"',at2=n=>n.toFixed(2),cut=n=>+n.toFixed(3);
// Sleep's bean: an oval bent and turned, moved to stand from 2 to 54 as Tor does (`BEAN` in set.py beside barbell.py)
const SLEEP_BEAN=(()=>{
  const A=26.5,B=24,N=2.45,turn=-10*Math.PI/180;
  const pts=Array.from({length:120},(_,i)=>{
    const t=2*Math.PI*i/120,c=Math.cos(t),s=Math.sin(t),x=Math.sign(c)*A*Math.abs(c)**(2/N),y=Math.sign(s)*B*Math.abs(s)**(2/N)+6*((x/A)**2-.4);
    return [x*Math.cos(turn)-y*Math.sin(turn),x*Math.sin(turn)+y*Math.cos(turn)];
  });
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),top=Math.min(...ys),k=(CELL_FOOT-2)/(Math.max(...ys)-top),mid=(Math.max(...xs)+Math.min(...xs))/2;
  return 'M'+pts.map(([x,y])=>at2(28+(x-mid)*k)+' '+at2(2+(y-top)*k)).join('L')+'Z';
})();
const SLEEP_CAP=[14.9,10.4,-17,.71]; // where the nightcap is, its turn and its size
// Load's body: Tor's outline with another start, so it is his sibling and not his copy
const LOAD_WALL=Array.from({length:72},(_,i)=>{const t=2*Math.PI*i/72,r=26.2+1.1*Math.sin(3*t+2.1)+.6*Math.sin(5*t+4.2);return [+at2(28+r*Math.cos(t)),+at2(28+r*Math.sin(t))]});
const LOAD_BODY='M'+LOAD_WALL.map(p=>at2(p[0])+' '+at2(p[1])).join('L')+'Z';
const LOAD_BAR={y:20,plate:6.2,end:3.4,hands:[14.5,41.5],tall:10,bend:1.2,more:6,rx:1.3};
/* the two lines on each side: fixed marks across the wall, the same at every aim. The fill runs up to the lower pair */
const LOAD_LINES={high:29,low:34.6,thick:2.2,to:6.9,out:1.2};
const loadLines=(()=>{
  const wall=y=>{const xs=LOAD_WALL.map((a,i)=>[a,LOAD_WALL[(i+1)%72]]).filter(([a,b])=>(a[1]-y)*(b[1]-y)<=0&&a[1]!==b[1]).map(([a,b])=>a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));return [Math.min(...xs),Math.max(...xs)]};
  const{thick,to,out}=LOAD_LINES;
  return [LOAD_LINES.high,LOAD_LINES.low].flatMap(y=>{const[l,r]=wall(y);return [[l-out,y-thick/2,to-l+out,thick],[56-to,y-thick/2,r+out-56+to,thick]]});
})();
// where a Load stands by its aim, as it shows: under, inside or over
const loadWhere=(v,aim)=>v<aim[0]?'under':v>aim[1]?'over':'inside';
// what a cell is painted in. colour: its flat colour, or null with no score
function cellPaint(colour,card){
  const c=CELL_CARDS[card]||CELL_CARDS.night;
  if(!colour)return c.dark?{fill:'cell-dim',edge:'cell-dim-line',ink:'cell-dim-ink',cap:'cell-dim',capEdge:'cell-dim-line',none:true}
    :{fill:'white',edge:'ink',ink:'ink',cap:'white',capEdge:'ink',none:true};
  return {fill:colour,edge:c.line,ink:'ink',cap:'white',capEdge:'ink',near:!!(c.near&&c.near.includes(colour))}; // the cap is white, so its line stays ink
}
/* the body, cut to its outline. pale and level: Load under its aim is pale, and has its colour from level down */
function cellBody(d,p,line,pale,level=-10){
  const k='bit'+ ++clips,rect=(y,high,colour,cls='')=>`<rect${cls} x="-10" y="${at2(y)}" width="76" height="${high}" style="fill:var(--${colour})"/>`;
  const edge=(colour,width,more='')=>`<path${more} d="${d}" fill="none" style="stroke:var(--${colour})" stroke-width="${width}" stroke-linejoin="round" ${CELL_NS}/>`;
  return (p.near?edge('light-line',line+2,' class="near"'):'') // a 1 px light edge outside the ink line, on Violet
    +`<defs><clipPath id="${k}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${k})">${pale||p.none?rect(-10,76,pale||p.fill):''}${rect(level,80,p.fill,' class="lit"')}</g>`
    +edge(p.edge,line,` class="edge"${p.none?' stroke-dasharray="4 4"':''}`);
}
function cellEyes(kind,p){
  const y=CELL_EYE_Y,ink=`style="fill:var(--${p.ink})"`,curve=(d,w=1.6)=>`<path d="${d}" fill="none" style="stroke:var(--${p.ink})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return CELL_EYES.map((x,i)=>kind==='open'?`<circle cx="${x}" cy="${y}" r="2.5" ${ink}/><circle cx="${cut(x+.9)}" cy="${cut(y-.9)}" r=".8" style="fill:var(--white)"/>`
    :kind==='half'?`<path d="M${cut(x-2.6)} ${y}a2.6 2.6 0 0 0 5.2 0z" ${ink}/>`
    :kind==='awake'?`<circle cx="${x}" cy="${y}" r="2.7" style="fill:var(--white);stroke:var(--${p.ink})" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.15" ${ink}/>`+curve(`M${cut(x-2.6)} ${cut(y+4.2)}q2.6 2 5.2 0`,1) // wide awake, with bags
    :kind==='happy'?curve(`M${cut(x-2.6)} ${cut(y+1)}q2.6 -3.4 5.2 0`)
    :kind==='strain'?curve(`M${x+(i?2:-2)} ${cut(y-2.2)}l${i?-4:4} 2.2l${i?4:-4} 2.2`) // shut tight
    :curve(`M${cut(x-2.6)} ${cut(y-.4)}q2.6 2.8 5.2 0`)).join('');
}
const cellNumber=(said,p,size)=>`<text x="28" y="40" text-anchor="middle" font-size="${size||(said.length>2?17.6:22)}" style="fill:var(--${p.ink});font-family:var(--display);font-weight:800">${said}</text>`;
/* v: the Sleep score as it shows, or null for none. The cap stays at every score, and only a good night has shut eyes */
function sleepShapes(v,card=cellPick.card,line=2){
  const range=v==null?null:sleepRange(v),p=cellPaint(range&&SLEEP_LOOK[range][0],card);
  const st=`style="fill:var(--${p.cap});stroke:var(--${p.capEdge})" stroke-width="${line}" stroke-linejoin="round" ${CELL_NS}`,[x,y,turn,size]=SLEEP_CAP;
  const cap=`<g class="cap" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><path d="M-9 0C-8.5 -9 0 -13.5 6.5 -11.5C11.5 -10 14.5 -6.5 15.5 -3L11.5 -2.5C10 -5 8.5 -6 6.5 -5.5C8 -4 8.7 -2 9 0Z" ${st}/>`
    +`<rect x="-11" y="-2.2" width="22" height="4.6" rx="2.3" ${st}/><circle cx="14.3" cy="-1.2" r="3.2" ${st}/></g>`;
  const spark=(x,y,reach,waist)=>`<polygon class="spark" points="${Array.from({length:8},(_,i)=>{const r=i%2?waist:reach,a=Math.PI/4*i;return at2(x+r*Math.sin(a))+','+at2(y-r*Math.cos(a))}).join(' ')}" style="fill:var(--${p.ink})"/>`;
  return cellBody(SLEEP_BEAN,p,line)+cap+cellEyes(range?SLEEP_LOOK[range][1]:'shut',p)+(range==='sparks'?spark(43,11.5,3.6,1)+spark(49.5,19.5,2.4,.8):'')+cellNumber(v==null?'--':String(v),p);
}
/* load: the number as it shows, or null. aim: [from, to] or null. The plates say it too: collars with no aim, small ones
   under it, large ones inside, and over it one more a side on a bar that bends. No score has no lines and no fill */
function loadShapes(load,aim,{card=cellPick.card,colour=cellPick.load,line=2}={}){
  const where=load==null||!aim?null:loadWhere(load,aim),own=CELL_LOADS[colour]||CELL_LOADS.grape;
  const p=cellPaint(load==null?null:where==='over'?'red':where?own:'lilac',card),B=LOAD_BAR,ink=`style="fill:var(--${p.ink})"`;
  const under=where==='under'?CELL_FOOT-(CELL_FOOT-LOAD_LINES.low)*Math.min(load/aim[0],1):null; // at the foot with no Load, at the lower lines as it reaches the aim
  const bend=where==='over'?B.bend:0,barAt=x=>bend?B.y+bend*(1-2*(1-Math.abs(x-28)/26.4)**2):B.y;
  const size=where==null?[2.4,5.2]:where==='under'?[3.6,8]:[4.4,B.tall];
  const plates=[[-1,B.plate],[1,56-B.plate]].flatMap(([side,x])=>[[x,...size,side],...(bend?[[x-side*4.3,2.6,B.more,side]]:[])])
    .map(([x,wide,high,side])=>`<rect class="plate" x="${at2(x-wide/2)}" y="${at2(barAt(x)-high/2)}" width="${wide}" height="${high}" rx="${B.rx}" ${ink} transform="rotate(${cut(side*bend*4)} ${at2(x)} ${at2(barAt(x))})"/>`).join('');
  const bar=`<path class="bar" d="${bend?`M${B.end} ${at2(B.y+bend)}Q28 ${at2(B.y-bend)} ${56-B.end} ${at2(B.y+bend)}`:`M${B.end} ${B.y}H${56-B.end}`}" fill="none" style="stroke:var(--${p.ink})" stroke-width="2" stroke-linecap="round"/>`;
  const hands=B.hands.map(x=>`<circle cx="${x}" cy="${at2(B.y-bend*.55)}" r="2.1" style="fill:var(--${p.fill});stroke:var(--${p.edge})" stroke-width="1.1"/>`).join('');
  const lines=where?loadLines.map(r=>`<rect class="aim" x="${at2(r[0])}" y="${at2(r[1])}" width="${at2(r[2])}" height="${at2(r[3])}" rx=".5" ${ink}/>`).join(''):'';
  const drop=bend?`<g transform="translate(-2.5 2)"><path class="drop" d="M44.8 6.4c-1.9 2.6 -2.3 3.8 -2.3 4.7a2.3 2.3 0 0 0 4.6 0c0 -.9 -.4 -2.1 -2.3 -4.7z" style="fill:var(--white);stroke:var(--${p.ink})" stroke-width="1" stroke-linejoin="round"/></g>`:'';
  return cellBody(LOAD_BODY,p,line,under==null?null:own+'-pale',under==null?-10:under)+lines
    +cellEyes(where?{under:'open',inside:'happy',over:'strain'}[where]:load==null?'shut':'open',p)+bar+plates+hands+drop+cellNumber(load==null?'--':one(load),p,19);
}
const NONE='––'; // two dashes: no number
/* Tor for a day. The eyes say what the colour says, and are happy once that day's Load is inside its aim, never on Rest.
   card: on Today's scores card, the chosen one. There he is lime, orange or red, and has his arms all day, in the pose
   of his colour. Elsewhere he keeps the look's colours, and flexes once Load is inside its aim */
const TOR_EYES={'Go':'open','Ease off':'half','Rest':'shut'};
const flexes=b=>b.ready!=null&&b.band!=='Rest'&&b.load!=null&&b.loadTo!=null&&+one(b.load)>=b.loadFrom&&+one(b.load)<=b.loadTo; // the Load as it shows
function scoreTor(b,label,line,card){
  const none=b.ready==null,happy=flexes(b),eyes=none?'shut':happy?'happy':TOR_EYES[b.band]||'open',on=card&&(CELL_CARDS[card]||CELL_CARDS.night);
  const[fill,pose]=on?TOR_LOOK[b.band]||TOR_LOOK.Go:[BAND[b.band]||'lime','go'],arms=none?null:on||happy?pose:null,dim=none&&on&&on.dark; // no score on a dark card is the dim body
  return `<svg class="tor atp" data-eyes="${eyes}"${arms?` data-arms="${arms}"`:''} viewBox="0 0 56 56" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${
    torShapes(none?null:r0(b.ready),none?(dim?'cell-dim':'white'):fill,eyes,{arms,line,edge:dim?'cell-dim-line':on&&!none?on.line:'ink',ink:dim?'cell-dim-ink':'ink'})}</svg>`;
}
// The aim, in words. None under 7 days of Load
const aimSaid=b=>b.loadTo==null?'':`aim ${b.loadFrom>0?b.loadFrom+' to':'under'} ${b.loadTo}`;
/* what stands under a drawing: a bar and its words, which VoiceOver has from the button. Sleep is the hours asleep of
   the hours needed, in the colour of the Sleep cell. Load is a track from 0 to 21 with the aim in Load's colour and a mark at
   the Load so far */
const partOf=(v,top)=>(100*Math.max(0,Math.min(v,top))/top).toFixed(1)+'%';
const dialBar=(parts,text)=>`<span aria-hidden="true"><span class="dbar">${parts}</span>${text}</span>`;
function sleepBar(b,colour){
  if(b.asleep==null)return '';
  const slept=hmm(Math.round(b.asleep/60));
  return b.needed>0?dialBar(`<i class="got" style="width:${partOf(b.asleep,b.needed)}${colour?`;background:var(--${colour})`:''}"></i>`,`${slept} of ${hmm(Math.round(b.needed/60))}`)
    :`<span aria-hidden="true">${slept} h</span>`; // an answer from before the app sent the hours needed
}
function loadBar(b){
  if(b.loadTo==null)return '';
  const from=b.loadFrom||0,at=v=>partOf(v,LOAD_TOP);
  return dialBar(`<i class="goal" style="left:${at(from)};width:${at(b.loadTo-from)};background:var(--${CELL_LOADS[cellPick.load]||CELL_LOADS.grape})"></i>${b.load==null?'':`<i class="sofar" style="left:${at(b.load)}"></i>`}`,`aim ${from}–${b.loadTo}`);
}
function cellDials(b){
  const col=(art,name,under,opens)=>`<b>${name}${opens?GO:''}</b><div class="cdraw">${art}</div>${under}`,trend=b.ready!=null&&TREND[b.trend];
  const open=b.ok&&b.readings; // with nothing worked out there is no ATP to open
  const ready=col(scoreTor(b,'',2,cellPick.card),SCORE,'',open); // Tor's colour and eyes say Go, Ease off or Rest
  // Sleep and Load open their pages, once Apple Health is connected. A label of their own, as ATP's: the iPhone reads a
  // button as one, and test/apple/Phone/OpenPhone.swift finds each score at the start of it
  const door=(id,name,art,under,said)=>healthOn()?`<button class="ccol" data-a="cardOpen" data-id="${id}" aria-label="${said.filter(Boolean).join(', ')}. Open ${name}">${col(art,name,under,true)}</button>`
    :`<div class="ccol">${col(art,name,under)}</div>`;
  const label=b.learning?`${SCORE}, learning your usual`:b.ready==null?`${SCORE}, no number`:`${SCORE} ${r0(b.ready)} percent, ${esc(b.band)}${trend?`, heart rate variability ${trend} over 7 nights`:''}`;
  const sleep=b.sleep==null?null:r0(b.sleep),load=b.load==null?null:+one(b.load); // the numbers as they show
  const aim=b.loadTo==null?null:[b.loadFrom||0,b.loadTo];
  const hours=v=>hmm(Math.round(v/60))+' h',slept=b.asleep==null?'':hours(b.asleep)+(b.needed>0?` of the ${hours(b.needed)} needed`:''),sleepSaid=sleep==null?NONE:String(sleep),loadSaid=load==null?NONE:one(load);
  return `<div class="cdials">${door('sleep','Sleep',bit('sleep',sleepShapes(sleep),sleepSaid),sleepBar(b,sleep==null?null:SLEEP_LOOK[sleepRange(sleep)][0]),[sleepSaid,'Sleep',slept])}
    ${open?`<button class="ccol" data-a="readyOpen" aria-label="${label}. Open ${SCORE}">${ready}</button>`:`<div class="ccol">${ready}</div>`}
    ${door('load','Load',bit('load',loadShapes(load,aim),loadSaid),loadBar(b),[loadSaid,'Load',aimSaid(b)])}</div>`;
}
/* Tor on a screen with no score: proud on Day done, asleep on an empty one, hurt on the page that did not open */
function tor(mood){
  const st='style="stroke:var(--ink)" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"';
  const solid=fill=>`style="fill:var(--${fill});stroke:var(--ink)" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"`;
  const arms=mood==='proud'?`<path d="M11 36c-7 1-9-6-5-11M53 36c7 1 9-6 5-11" fill="none" ${st}/><circle cx="6" cy="23" r="3.500" ${solid('lime')}/><circle cx="58" cy="23" r="3.500" ${solid('lime')}/>`:'';
  const body=`<path d="M32 9c12 0 21 8 22 20s-6 24-21 24S10 45 10 31 20 9 32 9z" ${solid(mood==='asleep'?'violet-tint':mood==='hurt'?'coral-tint':'lime')}/>`;
  // hurt is not a mood: crossed eyes and a plaster say something is wrong
  const face=mood==='hurt'?`<path d="M20 27l6 5M26 27l-6 5M38 27l6 5M44 27l-6 5M26 44c3-3 9-3 12 0" fill="none" ${st}/><rect x="40" y="9" width="16" height="8" rx="3" transform="rotate(28 48 13)" ${solid('white')}/>`
    :mood==='asleep'?`<path d="M21 31q3 3 6 0M35 31q3 3 6 0M29 39q2 1.500 4 0" fill="none" ${st}/><path d="M47 4h7l-7 7h7" fill="none" ${st}/>`
    :`<path d="M21 31q3-4 6 0M35 31q3-4 6 0" fill="none" ${st}/><path d="M25 38q6 7 12 0z" ${solid('ink')}/><circle cx="42" cy="21" r="3" ${solid('white')}/>`;
  return `<svg class="tor" data-mood="${mood}" aria-hidden="true" viewBox="0 0 64 60">${arms}${body}${face}</svg>`;
}
/* true while a day with no readings may only be one the app has not read yet: until a read has got to today, and for a day
   older than an unfinished read has gone back to. fuelHealth.last (bodyRead, page/data.js) is null until the app's read
   has saved something, and for ever with nothing to save, such as weights alone. So null counts only before the page has
   a read of its own */
function stillReading(k){
  const got=bodyRead();
  if(isDay(got.reached)&&k<got.reached)return true;
  try{return !got.at&&(!!window.fuelHealth.last()||!S.healthRead)}catch(e){return false}
}
/* What Today's card holds under the drawings (docs/today-health.md, "The message"). It says nothing about the day itself:
   words come only where a score is missing, with why. Plain code, never a model.
   d: the day as the app worked it out. past: a day before today. workout: {done, started} of the day, null on a rest
   day. short: {protein, kcal} still to eat, 0 when not short. reading: stillReading of the day.
   nothing: the last read of Apple Health gave nothing at all.
   Returns {line, sub, button}: the words, '' for none, and the button 'workout', 'foods', 'health', 'retry' or null */
function todayMessage({d,past,workout,short,reading,nothing}){
  if(d.state==='unlinked')return {line:'Connect Apple Health.',sub:'Today reads your sleep and heart readings from it.',button:'health'};
  if(d.state==='failed')return {line:`${past?'This day':'Today'} could not be worked out.`,sub:'Unlock the phone, then try again.',button:'retry'};
  const button=past||!workout?null:!workout.done?'workout':short.protein>0||short.kcal>0?'foods':null;
  if(d.ready!=null&&d.band)return {line:'',sub:'',button};
  if(d.readings===false&&reading)return {line:'Still reading Apple Health.',sub:'It is quicker while mTOR is open.',button};
  if(d.learning)return {line:'Learning your usual.',sub:needsNights(d),button};
  if(past)return {line:`No ${SCORE} that day.`,sub:noReady(d,false,true),button};
  if(d.updating)return {line:`No ${SCORE} yet.`,sub:'',button}; // last night may not be read yet
  if(d.why==='nightAhead')return {line:`No ${SCORE} yet.`,sub:'It comes once your night’s sleep is in.',button};
  if(d.readings===false)return {line:'No readings yet.',sub:nothing?NO_HEALTH:'Wear your watch to bed and through the day.',button};
  return {line:`No ${SCORE} today.`,sub:noReady(d,true,true),button};
}
/* the day's workout as Today needs it, or null on a rest day: none, or marked Rest day on Foods and not done */
function todayWorkout(k){
  const v=dayWorkout(k);if(!v)return null;
  const b=blocks()[v.b],list=trSlots(b,v.c,v.d),fib=fibres(list),done=trDone(b,v.c,v.d,list),ticked=trTicked(list);
  if(!done&&(S.log[k]||{}).train===false)return null;
  return {name:trDay(b,v.c,v.d).name,done,started:ticked>0,ticked,
    sets:fib.length,did:fib.filter(Boolean).length, // every row, an added set too, as Train counts
    open:`data-a="openWorkout" data-b="${esc(v.b)}" data-c="${v.c}" data-d="${v.d}"`};
}
/* what is still to eat on day k. Protein is short until the target is met, kcal while under 90% of it, neither on a
   day marked complete */
function foodShort(k){
  if((S.log[k]||{}).complete)return {protein:0,kcal:0};
  const t=sum(entries(k)),T=targetsOn(k);
  return {protein:Math.max(0,r0(T.p)-r0(t.p)),kcal:t.kcal<0.9*T.kcal?r0(T.kcal)-r0(t.kcal):0};
}
function cellCard(b,k,workout){ // {html, starts}: starts says the button opens that workout, so My day leaves its row out
  const m=todayMessage({d:b,past:k!==bodyToday(),workout,short:k===today()?foodShort(k):{protein:0,kcal:0},reading:b.readings===false&&stillReading(k),nothing:!!(S.healthRead&&S.healthRead.none)});
  // on a day that says Rest, starting is not what the card asks for
  const button=m.button==='workout'?`<button class="btn${b.band==='Rest'?'':' pri'} full" ${workout.open}>${
      esc(workout.started?`Continue ${workout.name}, ${workout.did} of ${plural(workout.sets,'set')}`:`Start ${workout.name}`)}</button>`
    :m.button==='foods'?'<button class="btn pri full" data-a="tab" data-t="foods">Open Foods</button>'
    :m.button==='health'?'<button class="btn pri full" data-a="bodyHealth">Connect Apple Health</button>'
    :m.button==='retry'?'<button class="btn pri full" data-a="bodyAsk">Try again</button>':'';
  const under=(m.line&&`<h2 class="msg">${esc(m.line)}</h2>`)+(m.sub&&`<p class="csub">${esc(m.sub)}</p>`)+button;
  return {html:`<div class="cell" data-card="${CELL_CARDS[cellPick.card]?cellPick.card:'night'}">${cellDials(b)}${under&&`<div class="cright">${under}</div>`}</div>`,starts:m.button==='workout'};
}
/* the program day whose sets were ticked on day k, those of this workout first */
function trainedDay(k,w){
  let hit=null;
  for(const[id,b]of Object.entries(blocks()))for(const x of b.sets){
    if(!x.done||x.date!==k||!b.program.cycles[x.cycle])continue;
    const day=trDay(b,x.cycle,x.day);if(!day)continue;
    const inside=!!(x.at&&w.start&&x.at>=w.start&&x.at<=w.end),at=x.at||0;
    if(!hit||inside>hit.inside||(inside===hit.inside&&at>=hit.at))hit={name:day.name,b:id,c:x.cycle,d:x.day,inside,at};
  }
  return hit;
}
const trainedName=(k,w)=>(trainedDay(k,w)||{}).name; // BodyWorkout.swift picks the same one, so a change is made in both
const ours=w=>!!(w.fuel||w.sets); // done in mTOR
/* The kind of a workout in words. `name` is how Apple Health was read and Load goes by it, so it is only put in words
   here. `kind` is there when the name says only "Workout" (WorkoutKind.swift) */
const KINDS={Walking:'Walk',Running:'Run',Cycling:'Bike',Hiking:'Hike',Swimming:'Swim','Strength training':'Weights',
  'Functional strength training':'Functional strength','Core training':'Core','Interval training':'HIIT'};
const kindOf=w=>w.kind||KINDS[w.name]||w.name;
/* the kind inside a sentence, after "your" or "a usual" */
const KIND_SAID={Walk:'walk',Run:'run',Swim:'swim',Hike:'hike',Bike:'bike ride','Wheelchair walk':'wheelchair walk',
  'Wheelchair run':'wheelchair run',Cooldown:'cooldown',Transition:'transition',Workout:'workout','Sets in mTOR':'workout',
  HIIT:'HIIT session','American football':'American football session','Australian football':'Australian football session'};
const kindSaid=kind=>KIND_SAID[kind]||kind.toLowerCase()+' session';
const workoutName=(k,w)=>(ours(w)&&trainedName(k,w))||kindOf(w);
const workoutIcon=w=>ours(w)?'weights':KIND_ICONS[kindOf(w)]||'general'; // a workout done in mTOR is lifting
const workoutKey=(b,w)=>w.start?w.start+'|'+w.name:'#'+b.workouts.indexOf(w); // which workout a page is about
/* what happened: each workout in time order. Then today's planned one while it is not done, but not while the card's button
   opens it (onButton). Then the row would say the button again, and it is the watch's record of it that shows */
function myDay(k,b,workout,onButton){
  const rows=[],row=(icon,ground,name,sub,right,cls='',open='',end='')=>{const tag=open?'button':'div';
    return `<${tag} class="row${cls}"${open&&' '+open}>${workoutBadge(icon,ground)}<span class="nm">${esc(name)}${sub?`<small>${sub}</small>`:''}</span>${right}${end}</${tag}>`};
  // a row that opens its page, once Apple Health is connected: the arrow at its right end
  const door=(icon,ground,name,sub,right,page,attrs)=>healthOn()
    ?row(icon,ground,name,sub,right,'',`data-a="cardOpen" ${attrs}`,CHEV+opensWords(page)):row(icon,ground,name,sub,right);
  const val=(n,unit)=>`<span class="val"><b>${n}</b> <span class="u">${unit}</span></span>`;
  const planned=k===bodyToday()&&workout&&!workout.done&&!onButton;
  let lifted=false;
  // again: another app's record of a workout that has its row (BodyLoad.swift)
  for(const w of b?b.workouts.filter(w=>!w.again).sort((x,y)=>(x.start||Infinity)-(y.start||Infinity)):[]){
    const mine=ours(w),name=workoutName(k,w),icon=workoutIcon(w);
    if(mine&&planned&&name===workout.name)continue; // the planned row stands for it until it is done
    lifted=lifted||mine;
    const timed=w.start&&w.end,sub=mine&&w.sets?[plural(w.sets,'set'),timed&&plural(Math.round((w.end-w.start)/6e4),'minute')].filter(Boolean).join(', '):timed?span(w.start,w.end,w.zone):'';
    rows.push(door(icon,'',name,sub,val(w.load==null?'–':one(w.load),'Load'),name,`data-id="workout" data-w="${esc(workoutKey(b,w))}" data-name="${esc(name)}"`));
  }
  if(workout&&workout.done&&!lifted)rows.push(door('weights','',workout.name,plural(workout.ticked,'set'),'',workout.name,`data-id="workout" data-w="done" data-name="${esc(workout.name)}"`)); // not in the readings yet
  if(planned)rows.push(row('weights','white',workout.name,workout.started?`${workout.did} of ${plural(workout.sets,'set')} done`:`Planned, ${plural(workout.sets,'set')}`,'<span class="chip">Not done yet</span>',' todo',workout.open));
  return rows.length?`<div class="tday"><h2>My day</h2><div class="card" id="myday">${rows.join('')}</div></div>`:'';
}
const arrow=up=>`<svg aria-hidden="true" viewBox="0 0 12 10"><path d="${up?'M1 9L6 1l5 8z':'M1 1l5 8 5-8z'}"/></svg>`;
/* a reading as its row on Today and its page write it. value is null with no reading */
function reading(n,now){
  const [name,icon,unit]=NUMS[n.id];
  let value=n.value,usual=n.usual,diff=n.diff,cap=unit,show=v=>commas(v),amount=show;
  if(n.id==='weight'){
    const disp=v=>v==null?null:r1(toDisp(v));
    value=disp(value);usual=disp(usual);diff=value==null||usual==null?null:r1(value-usual);cap=wUnit();show=amount=one;
  }else if(['breathing','wrist','vo2max'].includes(n.id))show=amount=one;
  else if(n.id==='asleep'){show=v=>hmm(Math.round(v/60));amount=v=>v<3600?Math.round(v/60)+' min':hmm(Math.round(v/60))+' h'}
  else if(n.id==='steps'&&now)cap='so far';
  else if(n.id==='burn'&&now)cap+=' so\u00a0far'; // a narrow line breaks before both words, never between them
  if(n.measured)cap+=' on '+shortDate(n.measured);
  return {name,icon,value,usual,diff,cap,amount,shown:value==null?null:show(value)};
}
function readingChip(n,{value,usual,diff,amount},short){ // on its page and, shorter, in its row on Today: the heading there says "against usual"
  const far=diff&&amount(Math.abs(diff)),full=diff===0?'Same as usual':`${far} ${diff>0?'above':'below'} usual`;
  const word=value==null||diff==null?'':short?`<span aria-hidden="true">${diff===0?'Same':far}</span><span class="sr">${full}</span>`:full;
  const tone=n.tone==='good'?' lime':n.tone==='look'?' sun':'';
  return value==null?'':word?`<span class="chip${tone}">${diff?arrow(diff>0):''}${word}</span>`:usual==null?'<span class="chip">No usual yet</span>':'';
}
/* a reading as one row: its name with the unit under it, the number, the chip. VoiceOver hears the unit after the number */
function healthRow(n,now){
  const r=reading(n,now),{name,value,cap,shown}=r,unit=value==null||cap===name.toLowerCase()?'':cap; // "steps" under Steps says it twice
  const page=n.id==='asleep'?'Sleep':name; // hours of sleep has no page of its own
  return `<button class="row hread" data-a="cardOpen" data-id="${n.id==='asleep'?'sleep':n.id}"><span class="nm">${name}${unit&&`<small aria-hidden="true">${unit}</small>`}${
    n.daily?'<small>Apple’s value for the day</small>':''}</span><span class="hend"><span class="val"><b>${shown??NONE}</b>${unit&&`<i class="sr"> ${unit}</i>`}</span>${readingChip(n,r,true)}${CHEV}</span>${opensWords(page)}</button>`;
}
function noWatchLine(){ // in place of a reminder, once a day's burn was looked for and is not there
  const y=addDays(today(),-1);
  return noWatch(y)&&Object.keys(S.health).length?`<p class="note" style="margin-top:16px">No watch data for ${parseD(y).toLocaleDateString('en-US',{weekday:'short'})}.</p>`:'';
}
function healthRows(b,now){
  const list=bodyRows().map(id=>b.numbers.find(n=>n.id===id)).filter(Boolean);
  return `<div class="tcells"><div class="hhead"><h2>Health ${now?'today':'that day'}, against usual</h2><button class="textbtn" data-a="bodyEdit">Edit</button></div>${
    list.length?`<div class="card hrows">${list.map(n=>healthRow(n,now)).join('')}</div>`:'<p class="note">No readings are chosen. Tap Edit to choose some.</p>'}${now?noWatchLine():''}</div>`;
}
function editNumbers(){ // chosen rows first, in their order, then the rest
  const on=bodyRows(),row=(id,i)=>{const name=NUMS[id][0],chosen=i>=0;
    const move=(n,sign,word)=>`<button class="btn round" data-a="bodyMove" data-id="${id}" data-n="${n}" aria-label="Move ${name} ${word}"${!chosen||!on[i+n]?' disabled':''}>${sign}</button>`;
    return `<div class="numedit"><button class="btn round tick${chosen?' on':''}" data-a="bodyRow" data-id="${id}" aria-pressed="${chosen}" aria-label="Show ${name}">✓</button><span class="nm">${name}</span>${move(-1,'↑','up')}${move(1,'↓','down')}</div>`};
  sheet('Health today',`<p class="note" style="margin-bottom:8px">Ticked readings show on Today, in this order.</p>${on.map(row).join('')}${Object.keys(NUMS).filter(id=>!on.includes(id)).map(id=>row(id,-1)).join('')}
    <button class="btn pri full" style="margin-top:16px" data-a="close">Done</button>`,'Today',true);
}
/* ---------- the morning note ---------- */
/* How rested, drinks, ill: asked on Today before the scores show (docs/design/dec29-sleep-causes, section 3). It is asked
   once a day, on the day itself, once the night is in and for NOTE_HOURS after he woke. While it waits, Today holds back
   what the night gave: the three scores, the readings and the week. Skipping stores the day with `at` alone, so it is
   never asked again. S.mornings and the switch are in page/data.js.
   ui.note: {k, a, sheet} the answers chosen and not yet stored, on Today's card or in the Sleep page's sheet */
const NOTE_HOURS=4;
const NOTE_QS=[['rested','How rested do you feel?'],['drinks','Drinks last night?'],['ill','Ill today?']];
const noteDraft=(k,inSheet)=>ui.note&&ui.note.k===k&&!!ui.note.sheet===!!inSheet?ui.note.a:null;
function noteDue(k,b){
  if(!morningNoteOn()||!healthOn()||k!==bodyToday()||S.mornings[k])return false;
  if(!b||!b.ok||(b.of||k)!==k||b.asleep==null||!isNum(b.wake))return false; // no night yet, or the scores of a day before
  const since=Date.now()-b.wake;
  return since>=0&&(since<NOTE_HOURS*36e5||!!noteDraft(k)); // one he is answering stays until he is done
}
/* the three questions. Nothing is chosen at the start, and a tap on a chosen answer clears it */
function noteQuestions(a){
  const seg=(q,label,list)=>`<div class="seg" role="group" aria-label="${label}">${list.map(([v,text,said])=>{const on=a[q]===v;
    return `<button data-a="noteSet" data-q="${q}" data-v="${+v}" class="${on?'on':''}" aria-pressed="${on}"${said?` aria-label="${said}"`:''}>${text}</button>`}).join('')}</div>`;
  const two=q=>seg(q,NOTE_QS.find(x=>x[0]===q)[1],[[true,'Yes'],[false,'No']]);
  return `<div class="q"><b>${NOTE_QS[0][1]}</b>${seg('rested',NOTE_QS[0][1],[1,2,3,4,5].map(n=>[n,n,n===1?'1, worn out':n===5?'5, fully rested':'']))}<div class="ends" aria-hidden="true"><span>1 worn out</span><span>5 fully rested</span></div></div>
    <div class="q two"><b>${NOTE_QS[1][1]}</b>${two('drinks')}</div><div class="q two"><b>${NOTE_QS[2][1]}</b>${two('ill')}</div>`;
}
/* Skip is at the top, so it is on the first screen of every phone at every text size */
const noteCard=k=>`<div class="card bcard mnote" id="mnote"><div class="nhead"><div><div class="micro">Before your scores</div><h2>How did you wake up?</h2></div><button class="btn skip" data-a="noteSkip">Skip</button></div>
  ${noteQuestions(noteDraft(k)||{})}<button class="btn pri full" data-a="noteDone">Show my scores</button></div>`;
/* a question left open has no field, and a day with none answered is `at` alone: asked and skipped */
function noteStore(k,a={}){
  const m={at:Date.now()};
  if([1,2,3,4,5].includes(a.rested))m.rested=a.rested;
  for(const q of ['drinks','ill'])if(typeof a[q]==='boolean')m[q]=a[q];
  S.mornings[k]=m;ui.note=null;save();
}
const chevron=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;
/* the week view. ATP opened is behind Tor */
const todayLinks=()=>window.fuelHealth.bodyWeek?`<div class="card tlinks">${linkRow(bicon('week','vtint'),'This week','data-a="bodyWeekOpen"')}</div>`:'';
function vToday(){
  const k=bodyKey(),now=k===bodyToday(),b=bodyDays[k];
  // the note waits: a page of scores left open the day before is held back too. A workout's page opens from My day, which stays
  const due=noteDue(k,b),page=!due||!!ui.card&&ui.card.id==='workout';
  if(ui.span&&healthOn()&&!due)return vBodyWeek();
  // while an update has the readings read again these are the last scores, maybe those of a day before
  const from=b&&b.of||k,fresh=now&&from===k,any=b&&(b.ready!=null||b.sleep!=null||b.load!=null);
  if(ui.ready&&b&&b.ok&&b.readings&&!due)return vReady(from,b,fresh); // also from a reading's page, which it goes back to
  if(ui.card&&healthOn()&&page)return vCard(k,from,b&&b.ok?b:null,fresh);
  const nav=(n,label,sign)=>`<button class="btn round" data-a="bodyStep" data-n="${n}" aria-label="${label}">${sign}</button>`;
  // the large title has no room for a year beside the buttons, so the line under it says it
  const head=`<div class="top foodtop"><div><h1>${now?'Today':monthDay(k)}</h1><p>${now?niceDate(k)+(k===today()?'':', until you sleep'):dayDiff(k,bodyToday())===1?'Yesterday':parseD(k).toLocaleDateString('en-US',{weekday:'long'})+(oldDay(k)?', '+k.slice(0,4):'')}</p></div><div class="datenav">${nav(-1,'Previous day',BACK)}${now?'':nav(1,'Next day',NEXT)}${gearBtn()}</div></div>${recoverNote()}${now?goalNotice():''}`;
  const workout=todayWorkout(k),say=(text,more='')=>`<div class="card tsay"><p class="ans">${text}</p>${more}</div>`;
  const wait=(b,more='')=>say(rereadLine(b),more+(b.waits==='failed'?`<div class="btns" style="margin:12px 0 8px">${btn(['Try again','data-a="bodyReread"'])}</div>`:''));
  const rest=myDay(k,b&&b.ok?b:null,workout)+todayLinks();
  let h;
  // My day stays, and what the night gave is held back until the note is answered or skipped
  if(due)return head+`<div class="reads tgrid broad">${noteCard(k)+myDay(k,b,workout)}</div>`;
  const empty=()=>({numbers:bodyRows().map(id=>({id}))}); // every row with two dashes
  if(!healthOn())h=cellCard({state:'unlinked'},k,workout).html+myDay(k,null,workout);
  else if(!b)h=say(rereadLine(bodyRead())||'Reading this day…')+rest;
  else if(!b.ok)h=cellCard({state:'failed'},k,workout).html+myDay(k,null,workout)+healthRows(empty(),now)+todayLinks();
  else if(b.updating&&!b.readings)h=wait(b)+rest;
  else if(b.updating&&now){
    const last=any?cellCard(b,from,todayWorkout(from)):{html:'',starts:false}; // of a day before, it has no button
    h=wait(b,any&&isNum(b.at)?`<p class="note">These are your last scores, from ${atWhen(b.at)}.</p>`:'')
      +last.html+(fresh?warningsHTML(b,now,true):'')+myDay(k,fresh?b:null,workout,last.starts)+healthRows(b,fresh)+todayLinks();
  }
  else if(!b.readings&&!now)h=say(stillReading(k)?'No readings for this day yet. mTOR is still reading Apple Health.':'No readings for this day. Apple Health has nothing from the watch for it.')+rest;
  else{
    const card=cellCard(b,k,workout);
    h=card.html+(b.readings?warningsHTML(b,now,true):'')+myDay(k,b,workout,card.starts)+healthRows(b,now)+todayLinks();
  }
  return head+`<div class="reads tgrid broad">${h}</div>`;
}

/* ---------- ATP opened ---------- */
/* Ready, opened: what made it, the day's Load range and tonight's bedtime */
const BARS={hrv:{name:'Heart rate variability',half:30,step:10,show:v=>r0(v)+' ms',end:v=>String(v)},
  resting:{name:'Resting heart rate',half:15,step:10,flip:true,show:v=>r0(v)+' bpm',end:v=>String(v)},
  sleep:{name:'Sleep',min:40,max:100,step:10,show:v=>String(r0(v)),end:v=>String(v)},
  breathing:{name:'Breathing rate',half:3,step:1,show:v=>one(v)+' a minute',end:v=>String(v)}};
const tri=up=>`<svg class="tri ${up?'open':'full'}" viewBox="0 0 12 8" aria-hidden="true"><path d="${up?'M1 7L6 1L11 7Z':'M1 1L6 7L11 1Z'}"/></svg>`;
/* a bar from one end to the other: the normal range in pink, a full mark above for now and an open one below for the
   usual. d: how its ends are set. p: {value, usual, low, high}, any of them missing */
function rangeBar(d,p,says){
  const seen=[p.value,p.usual,p.low,p.high].filter(v=>v!=null),mid=p.usual??p.value,round=v=>Math.round(v/d.step)*d.step;
  // the ends: around the usual, or fixed, and always wide enough for everything drawn
  // a bar around the usual counts something that is never below zero
  const lo=Math.min(d.half?Math.max(0,round(mid-d.half)):d.min,Math.floor(Math.min(...seen)/d.step)*d.step);
  const hi=Math.max(d.half?round(mid+d.half):d.max,Math.ceil(Math.max(...seen)/d.step)*d.step);
  const at=v=>{const x=clamp((v-lo)/(hi-lo),0,1);return r1((d.flip?1-x:x)*100)};
  const band=p.low!=null&&p.high!=null?[at(p.low),at(p.high)].sort((a,b)=>a-b):null;
  return `<div class="rbar" role="img" aria-label="${says}"><div class="rtrack">${band?`<i style="left:${band[0]}%;width:${r1(band[1]-band[0])}%"></i>`:''}</div>${p.value==null?'':`<div class="mk" style="left:calc(${at(p.value)}% - 6px)">${tri(false)}</div>`}${p.usual==null?'':`<div class="mk below" style="left:calc(${at(p.usual)}% - 6px)">${tri(true)}</div>`}</div>
    <div class="micro ends"><span>${d.end(d.flip?hi:lo)}</span><span>${d.end(d.flip?lo:hi)}</span></div>`;
}
function whyBar(p,now){
  const d=BARS[p.id];if(!d)return '';
  const points=p.points==null?'':`<span class="chip ${p.points>0?'lime':p.points<0?'sun':''}">${p.points>0?'+':''}${r0(p.points)||0}</span>`;
  const says=`${d.show(p.value)} ${now?'last night':'that night'}`+(p.usual==null?'':`, usual ${d.show(p.usual)}`)+(p.low!=null&&p.high!=null?`, normal range ${d.show(p.low)} to ${d.show(p.high)}`:'');
  // the whole bar is the button to the reading's page, or to Sleep
  return `<button class="why" data-a="cardLink" data-id="${p.id}"><div class="whyhead"><span>${d.name}</span><span><b>${d.show(p.value)}</b>${points}${CHEV}</span></div>
    ${rangeBar(d,p,says)}${opensWords(pageName({id:p.id}))}</button>`;
}
/* The watch's live ATP on ATP opened (docs/today-pages.md, "ATP: this morning and right now"). The watch makes a record
   only when its number changes, and sends it only while its app is awake, so it can be hours old. r.checked: when the watch
   last found the number unchanged, which a watch app from before Dec 26, 2026 never says. r: the newest record, from b.live.
   LIVE_FRESH is the one cut-off for "Right now": Health may wake the watch app only once an hour for each kind of reading,
   so within an hour the watch itself may not have seen anything newer */
const LIVE_FRESH=36e5;
const liveSeen=r=>isNum(r.checked)&&r.checked>r.at?r.checked:r.at; // when the watch last had this number
function liveState(b){
  const r=b.live;
  if(b.ready==null)return 'noscore'; // the watch starts from the morning number
  if(!r||!isNum(r.at)||!isNum(r.value)||!isDay(r.day))return 'none';
  if(r.day!==bodyToday())return 'day';
  return Date.now()-liveSeen(r)<LIVE_FRESH?'now':'old';
}
const LIVE_PARTS=[['activity','Activity','Today’s Load'],['vitals','Vitals','Readings by night and day'],['sleep','Sleep','Last night and the week']];
const markChip=mark=>`<span class="chip ${mark==='Raising'?'lime':mark==='Lowering'?'sun':''}">${mark==='Raising'||mark==='Lowering'?arrow(mark==='Raising'):''}${esc(mark||'Not known')}</span>`;
/* why the live number is not the morning one. It is worked out by itself, so only the parts that push its way are named */
function liveWhy(b){
  const r=b.live,morning=r0(b.ready),value=r0(r.value),up=value>morning;
  if(Math.round(morning/10)*10===value)return `To the nearest ten it is the same as this morning’s ${morning}.`;
  const names=LIVE_PARTS.filter(([id])=>r[id]===(up?'Raising':'Lowering')).map(p=>p[1]);
  const all=names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0];
  return names.length?`It is ${up?'above':'below'} this morning’s ${morning}, and ${all} ${names.length>1?'are':'is'} ${up?'raising':'lowering'} it.`
    :`It is worked out by itself from these three parts, not from this morning’s ${morning}.`;
}
let liveShown=''; // the card's state as last drawn
function liveCard(b){
  const state=liveShown=liveState(b),r=b.live;
  const card=(label,title,body)=>`<div class="card bcard livecard"><div class="micro">${label}</div>${title?`<h2>${title}</h2>`:''}${body}</div>`;
  const say=lines=>lines.map(t=>`<p class="rline">${t}</p>`).join('');
  if(state==='noscore')return card('From your watch','No live number today.',say([`The watch starts from this morning’s ${SCORE}, and today has none.`]));
  if(state==='none')return card('From your watch','No live number yet.',say(['Open mTOR on the watch.']));
  const value=r0(r.value),time=clockOf(new Date(r.at));
  if(state==='day')return card('From your watch','Nothing from today yet.',say([`The last one was ${value}, on ${niceDate(r.day)} at ${time}.`,'Open mTOR on the watch for today’s.']));
  if(state==='old')return card('From your watch, earlier today',`It was ${value},${r.band?` ${esc(cap(r.band.toLowerCase()))},`:''} at ${time}.`,
    say(['Your watch may show another number by now.','Open mTOR on the watch to see it.']));
  const marks=LIVE_PARTS.map(([id,name,of])=>`<div class="lmark"><span><b>${name}.</b> ${of}</span>${markChip(r[id])}</div>`).join('');
  return card('Right now','',`<p class="lnum"><b>${value}</b>${r.band?`<span class="sr"> ${esc(cap(r.band.toLowerCase()))}</span>`:''}</p><p class="lsub">Your watch had this at ${clockOf(new Date(liveSeen(r)))}. mTOR’s own estimate.</p>${marks}<p class="note">${
    liveWhy(b)} ${b.loadTo!=null?'The morning number sets today’s aim and does not move.':'The morning number does not move.'}</p><p class="note">A change on your watch can show here an hour late, or later.</p>`);
}
/* a card ages while ATP is open: it is drawn again once it no longer says what is true */
function liveTick(){
  const b=ui.tab==='today'&&ui.ready&&!ui.span&&bodyDays[bodyKey()];
  if(b&&b.ok&&liveShown&&!sheetOpen()&&liveState(b)!==liveShown)showAdded();
}
/* the last 7 days on ATP opened, a Tor a day (`weektors` in docs/today-pages/source/gen.py). The app words the title */
function atpWeek(marks){
  const W=chartW,H=132,col=W/marks.length,x=i=>i*col+col/2,p=v=>v.toFixed(1),known=marks.filter(m=>m.ready!=null).map(m=>m.ready);
  const lo=Math.min(25,...known),hi=Math.max(85,...known),y=v=>H-44-(v-lo)/(hi-lo)*(H-84);
  const wd=k=>parseD(k).toLocaleDateString('en-US',{weekday:'short'}),text=(at,h,t,cls='')=>`<text x="${p(at)}" y="${p(h)}" text-anchor="middle"${cls&&` class="${cls}"`}>${t}</text>`;
  // a day with no ATP breaks the line: nothing is known there
  const runs=marks.reduce((all,m,i)=>{if(m.ready==null)all.push([]);else all[all.length-1].push(i);return all},[[]]);
  const line=runs.filter(run=>run.length>1).map(run=>`<polyline points="${run.map(i=>p(x(i))+','+p(y(marks[i].ready))).join(' ')}"/>`).join('');
  const days=marks.map((m,i)=>(m.ready==null?text(x(i),66,NONE)
      :`<g class="tor atp" data-band="${BAND[m.band]||''}" transform="translate(${p(x(i)-13)} ${p(y(m.ready)-13)}) scale(${(26/56).toFixed(4)})">${torShapes('',BAND[m.band]||'lime',TOR_EYES[m.band]||'open',{line:1.8})}</g>`
        +text(x(i),y(m.ready)-18,r0(m.ready),'n'))+text(x(i),H-6,wd(m.k)[0]+' '+parseD(m.k).getDate(),i===marks.length-1?'b':'')).join('');
  const said=marks.map(m=>`${wd(m.k)}, ${shortDate(m.k)}: ${m.ready==null?`no ${SCORE}`:`${SCORE} ${r0(m.ready)}, ${esc(String(m.band||'').toLowerCase())}`}`).join('. ');
  return `<div class="chart atpweek"><svg role="img" aria-label="${said}" viewBox="0 0 ${W} ${H}">${line}${days}</svg></div>`;
}
function weekCard(b){
  const w=b.week;if(!w||!Array.isArray(w.marks)||!w.marks.length)return '';
  const last=w.marks.at(-1).k;
  return `<div class="card bcard weekcard"><div class="micro">${last===bodyToday()?'Last 7 days':`7 days to ${niceDate(last)}`}</div><h2>${esc(w.title)}</h2>${atpWeek(w.marks)}${
    window.fuelHealth.bodyWeek?pageRow('Week, month and 6 months','data-a="bodyWeekOpen"'):''}</div>`;
}
function loadCard(b,now){
  const has=b.band&&b.loadTo!=null,load=b.load;
  const at=v=>r1(clamp(v/LOAD_TOP*100,0,100));
  const title=has?(now?'Aim for ':'The aim was ')+aimOf(b):load==null?'No Load yet':`Load ${one(load)}`;
  const where=load==null?(now?'No Load yet today.':'No Load for this day.'):!has?''
    :load<b.loadFrom?(now?'You are under the range so far.':'The day ended under the range.')
    :load>b.loadTo?(now?'You are over the range, so take the rest of the day easy.':'The day ended over the range.')
    :now?'You are inside the range.':'The day ended inside the range.';
  return `<div class="card bcard"><div class="micro">${now?'Today':'That day'}</div><h2>${title}</h2>
    <div class="loadbar" aria-hidden="true">${load==null?'':`<i class="sofar" style="width:${at(load)}%"></i>`}${has?`<i class="aim" style="left:${at(b.loadFrom)}%;width:${r1(at(b.loadTo)-at(b.loadFrom))}%"></i>`:''}</div>
    <div class="micro ends"><span>0</span><span>${load==null?'':one(load)+(now?' so far':'')}</span><span>${LOAD_TOP}</span></div>
    ${where?`<p class="note">${where}</p>`:''}</div>`;
}
function vReady(k,b,now){
  chartW=pageChartWidth();
  liveShown='';
  const d=b.readyDiff,head=`<div class="readytop"><button class="btn round" data-a="readyClose" data-back aria-label="Back to ${ui.card?pageName(ui.card):'Today'}">${chevron(-1)}</button><div><div class="micro">${niceDate(k)}</div><h1>${SCORE}</h1></div></div>`;
  const said=b.learning?needsNights(b)
    :b.ready==null?noReady(b,now)
    :d==null?`No usual ${SCORE} yet.`:d?`${Math.abs(d)} ${d>0?'above':'below'} your usual of ${b.readyUsual}.`:`The same as your usual of ${b.readyUsual}.`;
  const trend=b.ready!=null&&TREND[b.trend];
  const hero=`<div class="heroblock readyhero">${scoreTor(b,b.ready==null?'':`${SCORE} ${r0(b.ready)} percent`,2.5)}<div>${b.ready==null?'':`<div class="micro">${now?'This':'That'} morning</div>`}${b.band?`<span class="sr">${esc(cap(b.band.toLowerCase()))}</span>`:b.learning?'<b>Learning your usual</b>':''}<p>${said}</p>${trend?`<p>Heart rate variability over 7 nights: ${trend}.</p>`:''}</div></div>`;
  const usual=b.parts.some(p=>p.usual!=null),points=b.parts.some(p=>p.points!=null);
  // with no score, and not because it is still learning, there is nothing the readings made
  const why=b.parts.length&&(b.ready!=null||b.learning)?`<div class="card bcard whycard"><div class="micro">${b.ready==null?'What made it':`What made ${now?'this':'that'} morning’s ${r0(b.ready)}`}</div><div class="legend" aria-hidden="true"><span>${tri(false)} ${now?'last night':'that night'}</span>${usual?`<span>${tri(true)} your usual</span><span><i></i>normal range</span>`:''}</div>${
    b.parts.map(p=>whyBar(p,now)).join('')}${
    b.parts.some(p=>p.daily)?`<p class="note">Your sleep has no steady heart rate, so resting heart rate is Apple’s value for the day.${now?' It can still change today.':''}</p>`:''}</div>`:'';
  const t=b.tonight,tonight=now&&t?`<div class="card bcard"><div class="micro">Tonight</div><h2>Asleep by ${clockMin(t.bed)}</h2><p class="note">For ${hmm(t.base+t.fromLoad)} of sleep.</p></div>`:'';
  const how=howRow(SCORE,`${SCORE} is how recovered your body is ${now?'today':'that day'}, 0 to 100, named after the fuel cells run on.`,
    points&&why&&`The chips beside each reading are points against a usual night, which scores ${b.usualNight}.`,points&&why&&`${SCORE}’s usual leans to recent nights, so it can differ from the usual on Today.`);
  return head+pageCols(hero+warningsHTML(b,now)+(now?liveCard(b):''),weekCard(b)+why,loadCard(b,now)+tonight+how);
}

/* ---------- the week view ---------- */
/* The week view of Body: a week, a month or 6 months of Ready and Load, and what helps or hurts. The app works all of
   it out (BodyWeek.swift and BodyHabits.swift in apple/FuelCore) and names the habits; this page only draws it */
const SPANS={week:['Week','This week'],month:['Month','Last 30 days'],half:['6 months','Last 6 months']};
let bodyWeeks={}; // the answers by span
function askBodyWeek(){
  if(!hasToday()||!healthOn()||unopened||!ui.span)return;
  const span=ui.span;
  try{window.fuelHealth.bodyWeek(span)}catch(e){bodyWeekArrived(JSON.stringify({ok:false,span}))}
}
function bodyWeekArrived(reply){
  let r=null;try{r=JSON.parse(reply)}catch(e){}
  if(!r||!Object.hasOwn(SPANS,r.span))return;
  bodyWeeks[r.span]=r.ok&&Array.isArray(r.marks)&&r.marks.length&&r.habits?r:{ok:false,span:r.span};
  if((ui.tab==='today'||ui.pg==='score')&&ui.span===r.span||ui.tab==='progress'&&!ui.pg&&r.span==='half')showAdded();
}
const dates=(a,b)=>parseD(a).getMonth()===parseD(b).getMonth()&&!oldDay(a)?shortDate(a)+' to '+parseD(b).getDate():shortDate(a)+' to '+shortDate(b);
/* gen.py's chart. In a week each mark has its value, and LIFT is written out. Thirty days, or 26 weeks, leave 10 to 12
   px a mark: too narrow for that, so only the lowest and the last Ready and the highest Load are written, a small
   square marks a lifting day, and a finger on the chart shows any other */
function weekChart(r){
  const W=chartW,ms=r.marks,n=ms.length,wide=r.span==='week',col=W/n,x=i=>i*col+col/2,last=n-1;
  // READY and LOAD each have a line of their own, above the value of a 100 or a 21 and under that of a Ready of 0
  const RT=wide?44:38,RH=84,LT=RT+RH+58,LH=96,B=LT+LH,H=B+(wide?44:28)*chartGrow(),half=wide?12:col*.34,edge=wide?2:1.5;
  const y=v=>RT+RH-v/100*RH,top=v=>B-v/LOAD_TOP*LH,p=v=>v.toFixed(1);
  const text=(at,h,t,cls='',anchor='middle')=>`<text x="${p(at)}" y="${p(h)}" text-anchor="${anchor}"${cls&&` class="${cls}"`}>${t}</text>`;
  const near=at=>at<22*chartGrow()?'start':at>W-22*chartGrow()?'end':'middle',put=(i,h,t,cls)=>near(x(i))==='middle'?text(x(i),h,t,cls):near(x(i))==='start'?text(0,h,t,cls,'start'):text(W,h,t,cls,'end');
  const has=k=>ms.map((_,i)=>i).filter(i=>ms[i][k]!=null),ready=has('ready'),load=has('load');
  let named=ready,topped=load,low=-1;
  if(!wide){
    low=ready.reduce((a,i)=>a<0||ms[i].ready<ms[a].ready?i:a,-1); // written under its dot, clear of the line
    const end=ready[ready.length-1];
    named=ready.length?[low,...(Math.abs(end-low)*col>26*chartGrow()?[end]:[])]:[];
    topped=load.length?[load.reduce((a,i)=>ms[i].load>ms[a].load?i:a,load[0])]:[];
  }
  // a day with no Ready breaks the line: nothing is known there
  const runs=ready.reduce((all,i)=>{const run=all[all.length-1];if(run&&run[run.length-1]===i-1)run.push(i);else all.push([i]);return all},[]);
  const line=runs.filter(run=>run.length>1).map(run=>`<polyline class="trend" points="${run.map(i=>p(x(i))+','+p(y(ms[i].ready))).join(' ')}"/>`).join('');
  const bars=load.map(i=>`<rect x="${p(x(i)-half)}" y="${p(top(ms[i].load))}" width="${p(half*2)}" height="${p(ms[i].load/LOAD_TOP*LH)}" style="stroke-width:${edge}"/>`).join('');
  // a week has room for a Tor, 26 wide, on each day. A month or 6 months has 10 to 12 px a mark: dots
  const dots=ready.map(i=>wide?`<g class="tor atp" data-band="${BAND[ms[i].band]||''}" transform="translate(${p(x(i)-13)} ${p(y(ms[i].ready)-13)}) scale(${(26/56).toFixed(4)})">${torShapes('',BAND[ms[i].band]||'lime',TOR_EYES[ms[i].band]||'open',{line:1.8})}</g>`
    :`<circle class="dot ${BAND[ms[i].band]||''}" cx="${p(x(i))}" cy="${p(y(ms[i].ready))}" r="4" stroke-width="${edge}"/>`).join('');
  const wd=k=>parseD(k).toLocaleDateString('en-US',{weekday:'short'}),axis=ms.map((m,i)=>{
    if(wide)return text(x(i),B+18*chartGrow(),wd(m.k)[0]+' '+parseD(m.k).getDate(),i===last?'b':'')+(m.lift?text(x(i),B+38*chartGrow()-2,'Lift'):'');
    const lift=m.lift?`<rect class="lifted" x="${p(x(i)-2.5)}" y="${B+4}" width="5" height="5" style="stroke:none"/>`:'';
    if(i===last)return lift+put(i,B+25*chartGrow(),r.span==='half'?'Now':shortDate(m.k),'b');
    // an end label with a year is longer, and takes the place of the tick beside it
    const long=r.span!=='half'&&oldDay(ms[last].k);
    if(r.span==='month')return lift+((last-i)%dayStep(col)===0&&!(long&&last-i===7)?put(i,B+25*chartGrow(),monthDay(m.k)):'');
    // the first week that starts in a month carries its name, away from the last label and the left edge
    return i&&parseD(m.k).getMonth()!==parseD(ms[i-1].k).getMonth()&&x(i)<W-44*chartGrow()?text(x(i),B+25*chartGrow(),parseD(m.k).toLocaleDateString('en-US',{month:'short'})):'';
  }).join('');
  const day=m=>m.to?dates(m.k,m.to):`${wd(m.k)}, ${shortDate(m.k)}`;
  const said=m=>[m.ready==null?`no ${SCORE}`:`${SCORE} ${r0(m.ready)}, ${esc(String(m.band||'').toLowerCase())}`,m.load==null?'no Load':'Load '+one(m.load),m.lift&&'lift'].filter(Boolean).join(' · ');
  if(!wide)charts.weekchart=ms.map((m,i)=>({x:x(i),y:y(m.ready==null?0:m.ready),none:m.ready==null,tip:`${day(m)}<br><span>${said(m)}</span>`}));
  const label=wide?ms.map(m=>day(m)+': '+said(m)).join('. '):`${SCORE} as dots and Load as bars, ${r.span==='half'?'a mark a week for 26 weeks':'a mark a day for 30 days'}. ${r.title}`;
  return `<div class="chart wkchart"${wide?'':' id="weekchart"'}><svg role="img" aria-label="${esc(label)}" viewBox="0 0 ${W} ${H}">${text(0,grow>1?14:8,SCORE,'','start')}${text(0,LT-24,'Load','','start')}
    ${bars}${topped.map(i=>put(i,top(ms[i].load)-5,one(ms[i].load),'v')).join('')}<line class="base" x1="0" x2="${W}" y1="${B}" y2="${B}"/>${line}${dots}${
    named.map(i=>wide?text(x(i),y(ms[i].ready)-17,r0(ms[i].ready),'n'):put(i,y(ms[i].ready)+(i===low?17:-9),r0(ms[i].ready),'b')).join('')}${axis}
    ${wide?'':`<line class="cross" y1="${RT}" y2="${B}" style="display:none"/><circle class="mark crossdot" r="5" style="display:none"/>`}</svg>${wide?'':'<div class="tip"></div>'}</div>`;
}
function habitCards(h){
  const outcome={ready:`${SCORE} next morning`,sleep:'Sleep that night'};
  const row=l=>`<div class="brow"><div class="nm">${esc(l.name)}<small>${outcome[l.outcome]}, ${plural(l.with,'day')} against ${l.without}${l.sameAs?`. ${l.opposite?'Exactly the days without':'The same days as'} “${esc(l.sameAs)}”, so either could be the reason`:''}</small></div><span class="chip ${l.points>0?'lime':'sun'}">${l.points>0?'+':'-'}${Math.abs(l.points)}</span></div>`;
  const note=`<p class="note">From your last ${h.days} days of meals, workouts, steps and nights in mTOR and Apple Health. A line shows only with ${h.leastDays} days or more on each side and a gap of ${h.leastGap} points or more. It is a pattern, not proof. Meals count on days you mark complete.</p>`;
  const card=(name,rows,more='')=>`<div class="card bcard"><div class="micro">${name}</div>${rows}${more}</div>`;
  if(!h.helps.length&&!h.hurts.length){
    const s=h.next,needs=s&&[s.with&&s.with+' with it',s.without&&s.without+' without it'].filter(Boolean).join(' and ');
    const short=s?`${h.compared?'The next habit to compare':'The closest'} is “${esc(s.name)}”. It needs at least ${plural(s.with+s.without,'more day')}: ${needs}.`:'';
    return card('What helps, what hurts',`<h2>${h.compared?`No habit moved ${SCORE} or Sleep by ${h.leastGap} points`:'Too few days to compare yet'}</h2>${short?`<p class="ans" style="margin-top:8px">${short}</p>`:''}`,note);
  }
  const none=t=>`<p class="ans" style="margin:8px 0">${t}</p>`;
  return card('What helps',h.helps.map(row).join('')||none('Nothing stands out yet.'))+card('What hurts',h.hurts.map(row).join('')||none('Nothing stands out yet.'),note);
}
function vBodyWeek(){
  const span=ui.span,r=bodyWeeks[span],back={week:6,month:29,half:181}[span],t=bodyToday();
  charts={};chartW=chartWidth()-4; // this card has 16 of padding, not 14
  const from=r&&r.ok?r.marks[0].k:addDays(t,-back),to=r&&r.ok?r.marks.at(-1).to||r.marks.at(-1).k:t;
  const home=ui.tab==='progress'?['pgBack','Progress']:['bodyWeekClose',ui.ready?SCORE:'Today'];
  const head=`<div class="readytop"><button class="btn round" data-a="${home[0]}"${ui.tab==='today'?' data-back':''} aria-label="Back to ${home[1]}">${chevron(-1)}</button><div><div class="micro">${dates(from,to)}</div><h1>${SPANS[span][1]}</h1></div></div>
  <div class="seg views" role="group" aria-label="How far back">${Object.entries(SPANS).map(([k,[l]])=>`<button data-a="bodySpan" data-s="${k}" class="${span===k?'on':''}" aria-pressed="${span===k}">${l}</button>`).join('')}</div>`;
  const say=(text,more='')=>`<div class="card bcard ahead"><p class="ans">${text}</p>${more}</div>`;
  if(!r)return head+say('Working out these days…');
  const again=r.ok?'':rereadLine(bodyRead());if(again)return head+say(again);
  if(!r.ok)return head+say('These days could not be worked out. Unlock the phone, then tap Try again.','<button class="btn full" style="margin-top:12px" data-a="bodyWeekAsk">Try again</button>');
  const key=(cls,t)=>`<span><i class="${cls}"></i>${t}</span>`;
  const any=r.marks.some(m=>m.ready!=null||m.load!=null),lift=span==='month'&&r.marks.some(m=>m.lift);
  return head+`<div class="card bcard">${fig(4)}<div class="micro">Load and ${SCORE}</div><h2>${esc(r.title)}</h2>${any?weekChart(r)
    +`<div class="legend">${key('sq','Load')}${key('round lime','go')}${key('round sun','ease off')}${key('round coral','rest')}${lift?key('lifted','lift'):''}</div>`
    +(span==='week'?'':`<p class="note">${span==='month'?'One mark a day.':'One mark for each 7 days, their mean.'} Touch the chart for values.</p>`):''}</div>`+habitCards(r.habits);
}

/* ---------- actions ---------- */
Object.assign(A,{
  bodyStep(d){const k=addDays(bodyKey(),+d.n);if(k>bodyToday())return;ui.bodyDay=k===bodyToday()?null:k;render();askBody()},
  bodyReread(){askHealth(true);askBody()},
  bodyAsk(){delete bodyDays[bodyKey()];render();askBody()},
  bodyHealth(){folds.clear();ui.tab='settings';ui.sp='health';window.scrollTo(0,0);render();askScores()},
  readyOpen(){const b=bodyDays[bodyKey()];if(!b||!b.ok)return;ui.ready=true;leaveToday();render()},
  readyClose(){ui.ready=false;if(!ui.card)return backToToday();render();window.scrollTo(0,ui.card.at||0)},
  bodyEdit(){editNumbers()},
  // the week view opens from Today and from ATP opened, and goes back to where it was opened
  bodyWeekOpen(){if(ui.ready){ui.spanAt=window.scrollY||0;window.scrollTo(0,0)}else leaveToday();ui.span='week';render();askBodyWeek()},
  bodyWeekClose(){ui.span=null;if(ui.ready){render();window.scrollTo(0,ui.spanAt||0)}else backToToday();askBody()},
  bodySpan(d){if(!Object.hasOwn(SPANS,d.s))return;ui.span=d.s;render();askBodyWeek()},
  bodyWeekAsk(){delete bodyWeeks[ui.span];render();askBodyWeek()},
  // the morning note. On Today the day is the one it shows; in the sheet, the one it was opened for
  noteSet(d){
    const inSheet=!!(ui.note&&ui.note.sheet&&sheetOpen()),k=inSheet?ui.note.k:bodyKey(),v=d.q==='rested'?+d.v:d.v==='1';
    if(!NOTE_QS.some(q=>q[0]===d.q)||d.q==='rested'&&![1,2,3,4,5].includes(v))return;
    if(!inSheet&&!noteDraft(k))ui.note={k,a:{}};
    const a=ui.note.a;if(a[d.q]===v)delete a[d.q];else a[d.q]=v;
    if(inSheet)noteSheet();else render();
  },
  noteDone(){const k=bodyKey();noteStore(k,noteDraft(k)||{});window.scrollTo(0,0);render()},
  noteSkip(){noteStore(bodyKey());window.scrollTo(0,0);render()},
/* ---------- the chosen readings ---------- */
/* which readings Today can show and shows, and in what order. The choice is stored on the phone */
  bodyRow(d){const on=bodyRows();setBodyRows(on.includes(d.id)?on.filter(x=>x!==d.id):[...on,d.id])},
  bodyMove(d){const on=bodyRows(),i=on.indexOf(d.id),j=i+ +d.n;if(i<0||j<0||j>=on.length)return;[on[i],on[j]]=[on[j],on[i]];setBodyRows(on)},
});
const BODY_ROWS='fuel.body.rows';
/* the readings a cell can show: name, icon, unit */
const NUMS={hrv:['Heart rate variability','hrv','ms'],resting:['Resting heart rate','rhr','bpm'],breathing:['Breathing rate','breath','a minute'],
  steps:['Steps','steps','steps'],onTime:['Sleep on time','ontime','%'],burn:['Burn from your watch','burn','kcal'],wrist:['Wrist temperature','temp','°C'],
  vo2max:['VO2 max','vo2','ml/kg/min'],weight:['Weight','weight',''],asleep:['Hours of sleep','sleep','h']};
const NUMS_FIRST=['hrv','resting','breathing','onTime','steps','burn'];
function bodyRows(){
  try{const list=JSON.parse(localStorage.getItem(BODY_ROWS));if(Array.isArray(list))return [...new Set(list)].filter(id=>Object.hasOwn(NUMS,id))}catch(e){}
  return [...NUMS_FIRST];
}
function setBodyRows(list){
  try{localStorage.setItem(BODY_ROWS,JSON.stringify(list))}catch(e){return toast('That could not be saved. Try again.')}
  render();const at=$('#sheet .shb'),top=at&&at.scrollTop;editNumbers();if(top)$('#sheet .shb').scrollTop=top;
}
