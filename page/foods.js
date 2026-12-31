'use strict';
/* Foods: the day and the saved foods, the plus sheet, the editors and pickers, pasted lines, recipes, weight. */

/* ---------- pasted lines ---------- */
/* paste log: one food per line, slot | name | amount | kcal=N p=N c=N f=N (macros are for the amount eaten) */
const SLOT_ALIAS={b:'Breakfast',breakfast:'Breakfast',l:'Lunch',lunch:'Lunch',d:'Dinner',dinner:'Dinner',s:'Snacks',snack:'Snacks',snacks:'Snacks'};
const slotNow=()=>{const h=new Date().getHours();return h<NIGHT_ENDS?'Snacks':h<11?'Breakfast':h<15?'Lunch':h<17?'Snacks':h<22?'Dinner':'Snacks'};
const BY_TIME=['Breakfast','Lunch','Snacks','Dinner']; // the order of the day, as Foods lists the meals
const isEst=f=>f.src==='seed'||f.src==='est';
const toks=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9%]+/g,' ').trim().split(' ').filter(Boolean).map(w=>w.length>3&&w.endsWith('s')?w.slice(0,-1):w);
function findByName(list,name,fuzzy){ // exact first; then a single item whose words contain (or are contained in) the pasted words
  const t=toks(name);if(!t.length)return null;const key=t.join(' ');
  const ex=list.find(x=>toks(x.name).join(' ')===key);if(ex||!fuzzy)return ex||null;
  const a=list.filter(x=>{const n=toks(x.name);return t.every(w=>n.includes(w))&&(fuzzy!=='near'||toks(x.name.split(',')[0]).every(w=>t.includes(w)))});if(a.length===1)return a[0];if(a.length)return null; // near: the saved food's main name must be fully said (Almonds is not Almond milk)
  if(fuzzy==='near')return null; // lines with their own macros: never match a shorter generic name inside a branded one
  const b=list.filter(x=>{const n=toks(x.name);return n.every(w=>t.includes(w))});return b.length===1?b[0]:null;
}
/* the amount in a pasted line: a number, a fraction (1/2, ½) or both (1 1/2), then its unit and any words after it */
const FRACTIONS={'¼':'1/4','½':'1/2','¾':'3/4','⅓':'1/3','⅔':'2/3','⅕':'1/5','⅖':'2/5','⅗':'3/5','⅘':'4/5','⅙':'1/6','⅚':'5/6','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
function readAmount(amt){
  const s=plainNum(amt).replace(/[¼-¾⅐-⅞]/g,c=>' '+(FRACTIONS[c]||c)+' ').replace(/⁄/g,'/').replace(/\s+/g,' ').trim();
  const m=s.match(/^(?:(\d+) )?(\d+) ?\/ ?(\d+)/),n=m||s.match(/^\d+(?:[.,]\d+)?/);if(!n)return null;
  return {v:m?num(m[1]||0)+num(m[2])/num(m[3]):num(n[0]),frac:!!m,u:s.slice(n[0].length).trim().toLowerCase()};
}
const WEIGHT='g|gr|grams?|ml|oz|ounces?|kg|kilograms?|lbs?|pounds?';
/* the grams in one of the unit that u starts with, or 0. A second weight after it (1 lb 2 oz) is not read, so it is no weight */
function weightOf(u){
  const m=u.match(new RegExp('^('+WEIGHT+')(?![a-z])(.*)$'));
  if(!m||new RegExp('^[\\s.,+&/-]*(?:(?:and|plus)\\s+)?\\d[\\d.,/ ]*(?:'+WEIGHT+')(?![a-z])').test(m[2]))return 0;
  return m[1][0]==='o'?OZ:m[1][0]==='k'?1000:m[1][0]==='l'||m[1][0]==='p'?1000*KG_PER_LB:1;
}
/* whether the unit counts the food's own serving: "2 eggs", "2 large eggs" and "2 large" for a "large egg". x and serving always do */
const unitWords=t=>String(t).trim().toLowerCase().replace(/^1\s+|\s*[,(].*$/g,'').replace(/^(?:(?:a|an|of|x|×)\s+)*/,'').split(/[^a-z0-9%]+/).filter(Boolean);
const SIZE_WORD=/^(small|medium|large|big|level|heaped|full)$/;
const unsized=w=>{let i=0;while(i<w.length-1&&SIZE_WORD.test(w[i]))i++;return w.slice(i)}; // a size word alone stays: it may be the serving
const sameWord=(a,b)=>a===b||[[a,b],[b,a]].some(([x,y])=>x===y+'s'||x===y+'es'||x===y.replace(/y$/,'ies'));
const startsWith=(said,own)=>own.length>0&&own.every((w,i)=>said[i]&&sameWord(said[i],w));
function isServing(u,serving){
  const times=/^[x×](?![a-z0-9])/.test(u),said=unitWords(times?u.slice(1):u),own=serving?unitWords(serving.label):[];
  if(times&&!said.length)return true; // 2x
  if(startsWith(said,own))return true; // as the label says it, size words and all
  if(said.length===1&&SIZE_WORD.test(said[0]))return own[0]===said[0]; // "2 large" for a "large egg", not "2 medium"
  const s=unsized(said);
  return /^(servings?|portions?)$/.test(s[0]||'')&&!/\d/.test(s[1]||'')||startsWith(s,unsized(own));
}
const counts=g=>r1(g)>0; // an amount that rounds to 0 g is no amount
function parseLog(text,base,day=today()){ // base: the day for lines with none. day: what "yesterday" counts from. "today" is always the current day
  const out=[],N='(\\d+(?:[.,]\\d+)?)';let k=base,noDay=''; // noDay: a date line for a day there is not. The lines under it are refused
  const mac=(s,keys)=>{const m=s.match(new RegExp('(?:^|[\\s,;])(?:'+keys+')\\s*[=:]\\s*'+N,'i'));return m?num(m[1]):null};
  for(let line of String(text).split(/\r?\n/)){
    line=line.replace(/[`*]/g,'').replace(/^\s*(?:[-•–]|\d+[.)])\s+/,'').trim();if(!line)continue;
    const dm=line.match(/^(?:date\s*[=:]?\s*)?(\d{4}-\d{2}-\d{2}|today|yesterday)\s*:?$/i);
    if(dm){const v=dm[1].toLowerCase(),d=v==='today'?today():v==='yesterday'?addDays(day,-1):v;if(!realDate(d))noDay=d;else if(d<=today()){k=d;noDay=''}continue}
    if(!line.includes('|'))continue;
    const parts=line.split('|').map(x=>x.trim());while(parts.length&&!parts[0])parts.shift();while(parts.length&&!parts[parts.length-1])parts.pop();
    if(!parts.length||/^[-: ]+$/.test(parts.join(''))||/^(slot|meal)$/i.test(parts[0]))continue;
    let slot=SLOT_ALIAS[parts[0].toLowerCase()]||null;if(slot)parts.shift();
    const name=(parts.shift()||'').replace(/\s+/g,' ');if(!name)continue;
    const it={k,slot:slot||slotNow(),name,kind:'err',msg:''};out.push(it);
    if(noDay){it.msg=noDay+' is not a real date. Fix the date to add this.';continue}
    const amt=parts.length&&!/[=:]/.test(parts[0])?parts.shift():'';
    let tail=' '+parts.filter(x=>/[=:]/.test(x)).join(' ');
    const asm=tail.match(/(?:^|\s)(?:as|amount|ate)\s*[=:]\s*(.+)$/i);if(asm)tail=tail.slice(0,asm.index); // as=8 oz chicken, 1 cup rice
    let said=[...parts.filter(x=>!/[=:]/.test(x)),asm?asm[1]:''].map(x=>x.trim()).filter(Boolean).join(', ');
    const am=readAmount(amt),bad=!!am&&!(am.v>0&&am.v<Infinity);let g=0,cnt=0,unit='';
    if(am){const {v,frac,u}=am,w=weightOf(u);
      if(w)g=v*w;else if(u){cnt=v;unit=u}else if(frac)cnt=v;else g=v; // a number alone is grams, a fraction alone is a count
      if(!said&&(u?!/^(g|gr|grams?|x)$/.test(u):frac))said=amt}
    if(bad){g=0;cnt=0}
    it.amt=said.slice(0,300);
    const meal=findByName(S.meals.filter(m=>mealItems(m).length),name,false);
    if(meal&&!g){const scale=am?cnt:1;
      if(bad||(unit&&!/^([x×]|servings?|portions?|meals?)(?![a-z])(?!\s*\d)/.test(unit))||!mealItems(meal).some(i=>counts(i.g*scale))){it.msg='Cannot read “'+amt.slice(0,40)+'” for a saved meal. Write 1x for all of it, or 0.5x for half.';continue}
      it.kind='meal';it.ref=meal;it.scale=scale;const t=mealSum(meal);it.g=0;for(const x of ['kcal','p','c','f'])it[x]=t[x]*it.scale;continue}
    const nums=plainNum(tail);
    let kc=mac(nums,'kcal|cal|cals|calories');const pr=mac(nums,'p|pro|protein'),cb=mac(nums,'c|carb|carbs'),ft=mac(nums,'f|fat|fats');
    const given=!(kc===null&&pr===null&&cb===null&&ft===null),P=pr||0,C=cb||0,F=ft||0;if(given&&kc===null)kc=4*P+4*C+9*F;
    const fits=gg=>gg>0&&!(kc*100/gg>900||(P+C+F)>gg*1.02);
    const fitG=gg=>given&&!fits(gg)?Math.ceil(Math.max(gg||0,kc/9,(P+C+F)*1.02,1)):gg; // stated macros are the truth: raise the grams to fit them, never drop them
    const f=findByName(S.foods,name,given?'near':true);
    if(f){
      const none='Add grams, like 100 g. No serving size is saved.';
      if(unit&&!isServing(unit,f.serving)){
        if(!given){it.msg=f.serving?'Cannot read “'+amt.slice(0,40)+'”. Write grams, like 100 g, or 1 serving ('+f.serving.label+').':none;continue}
        cnt=0; // the line has its own calories, and the unit only said how much it weighed
      }
      if(given&&!f.serving)cnt=0; // the same for a count of servings when no serving size is saved
      if(!g&&cnt){if(f.serving)g=cnt*f.serving.g;else{it.msg=none;continue}}
      const range='Add an amount from 1 to 5000 g.';
      if(bad&&!given){it.msg=range;continue}
      if(!g)g=lastGrams(f.id)||(f.serving?f.serving.g:0);
      if(given)g=fitG(g);
      if(!counts(g)||g>5000){it.msg=range;continue}
      Object.assign(it,mkEntry(f,g),{kind:'food',ref:f,name:f.name,slot:it.slot});
      if(given)Object.assign(it,{kcal:kc,p:P,c:C,f:F,own:true}); // pasted macros win for this entry; the library is untouched
      continue;
    }
    if(!given){it.msg='Not saved yet. Add kcal= p= c= f= to the line.';continue}
    if(!g&&kc>0)g=Math.round(Math.max(kc/1.5,(P+C+F)*1.02)); // no grams given: assume a typical cooked-meal density
    g=fitG(g);
    if(!counts(g)||g>5000){it.msg='Add grams from 1 to 5000.';continue}
    Object.assign(it,{kind:'new',g,kcal:kc,p:P,c:C,f:F,name:name.charAt(0).toUpperCase()+name.slice(1)});
  }
  return out;
}
function commitLog(items){ // returns {n: entries added, nf: new ingredients}
  let n=0,nf=0,meals=0;const now=Date.now();
  for(const it of items){
    if(it.kind==='meal'){const at=now-1000*meals++,es=mealItems(it.ref).map(i=>({...mkEntry(food(i.foodId),r1(i.g*it.scale),it.slot,it.ref.name),at})).filter(e=>e.g>0);day(it.k).entries.push(...es);n+=es.length} // a time for each line: two of one meal are two rows
    else if(it.kind==='food'){const e=mkEntry(it.ref,r1(it.g),it.slot);if(it.amt)e.amt=it.amt;if(it.own)Object.assign(e,{kcal:it.kcal,p:it.p,c:it.c,f:it.f});day(it.k).entries.push(e);n++}
    else if(it.kind==='new'){
      let f=findByName(S.foods,it.name,false);
      if(!f){const s=100/it.g;f={id:uid(),name:it.name,kcal:r1(it.kcal*s),p:r1(it.p*s),c:r1(it.c*s),f:r1(it.f*s),serving:null,src:'est'};S.foods.push(f);nf++}
      const e=mkEntry(f,r1(it.g),it.slot);Object.assign(e,{kcal:it.kcal,p:it.p,c:it.c,f:it.f},it.amt?{amt:it.amt}:{});day(it.k).entries.push(e);n++;
    }
  }
  if(n)save();return {n,nf};
}
function logPrompt(){
  const foods=S.foods.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(f=>'- '+f.name+(f.serving?' (1 '+f.serving.label+' = '+r0(f.serving.g)+' g)':'')).join('\n');
  const meals=S.meals.filter(m=>mealItems(m).length).map(m=>'- '+m.name).join('\n');
  return ['Turn what I ate into log lines. Output only the lines. No intro, no notes, no markdown, no blank lines.','',
  'Every food line has exactly 5 parts separated by |:','Slot | Name | grams g | kcal=N p=N c=N f=N | amount in my words','',
  'The 5th part is required on every food line. It is the amount the way a person says it: 2 eggs, 1 scoop, 8 oz, 1 cup, 1 bowl. If I gave no amount, write your best guess the same way.','',
  'Rules:',
  '1. Slot is Breakfast, Lunch, Dinner or Snacks. If not said, pick the likeliest.',
  '2. Grams is always a number of grams, like 100 g. Convert scoops, cups, pieces and ounces. Estimate if vague.',
  '3. kcal, p (protein g), c (carbs g) and f (fat g) are for the amount eaten. Never leave them out.',
  '4. If I give calories or macros, copy my numbers exactly. Write ONE line named as I said it. Do not split or recalculate. Fill in only missing macros. In part 5, list each part with its amount.',
  '5. If a brand or flavour is named, use that product\'s label values. Name it Brand Product, Flavour.',
  '6. A shake mixed with milk: the milk is its own line. Water adds nothing.',
  '7. Use a name from MY INGREDIENTS only when it is the same food. Copy the name exactly.',
  '8. If a name from MY MEALS is said, write only: Slot | meal name | 1x (or 0.5x, 2x)',
  '9. If it was yesterday, the first line is only the word: yesterday','',
  'Examples:',
  'Input: 2 eggs','Output:','Breakfast | Egg, whole | 100 g | kcal=143 p=12.6 c=0.7 f=9.5 | 2 eggs','',
  'Input: gold standard chocolate peanut butter shake with a cup of almond milk','Output:',
  'Breakfast | Optimum Nutrition Gold Standard Whey, Chocolate Peanut Butter | 33 g | kcal=130 p=24 c=4 f=2 | 1 scoop',
  'Breakfast | Almond milk, unsweetened | 240 g | kcal=36 p=1.4 c=1.4 f=2.9 | 1 cup','',
  'Input: dinner chicken rice bbq 547cal, 73g protein, 28g carbs, 13.5g fat','Output:',
  'Dinner | Chicken rice bbq | 400 g | kcal=547 p=73 c=28 f=13.5 | 8 oz chicken, 3/4 cup rice, 2 tbsp bbq sauce','',
  'Input: arugula salad with a teaspoon of olive oil and lime for lunch','Output:',
  'Lunch | Arugula | 40 g | kcal=10 p=1 c=1.5 f=0.3 | 2 cups',
  'Lunch | Oil, olive, salad or cooking | 5 g | kcal=44 p=0 c=0 f=5 | 1 tsp',
  'Lunch | Lime juice | 10 g | kcal=3 p=0 c=1 f=0 | 1 lime wedge','',
  'Input: oats bowl','Output:','Breakfast | Oats bowl | 1x','',
  'MY INGREDIENTS:',foods||'- (none)','','MY MEALS:',meals||'- (none)'].join('\n');
}

/* ---------- what fits, recipes ---------- */
/* what fits: recent foods and saved meals that fit the kcal left, best protein cover first */
function fits(k){
  const t=sum(entries(k)),T=targetsOn(k),L=T.kcal-t.kcal,P=Math.max(0,T.p-t.p),out=[];
  if(L<50)return {L,P,out};
  const used=usage(null),pool=used.length?used:S.foods.filter(f=>f.serving);
  pool.forEach((f,i)=>{
    if(!(f.kcal>0))return;
    const g0=lastGrams(f.id)||(f.serving?f.serving.g:100);let g=g0;
    if(P>=5&&f.p*4/f.kcal>=0.4)g=clamp(P/f.p*100,g0*0.5,g0*1.5); // protein-dense: size the portion to the protein gap
    g=Math.min(g,L/f.kcal*100);
    g=f.serving&&f.serving.g>0?Math.floor(g/f.serving.g+0.05)*f.serving.g:(g>=20?Math.floor(g/5)*5:Math.floor(g));
    if(g<=0||g<g0*0.4)return;
    const e=fromLast(f,g);if(e.kcal>L*1.03)return;
    out.push({f,g,kcal:e.kcal,p:e.p,c:e.c,fat:e.f,rank:i});
  });
  S.meals.forEach(m=>{
    if(!mealItems(m).length)return;const ms=mealSum(m),scale=ms.kcal<=L?1:ms.kcal/2<=L?0.5:0;if(!scale||!ms.kcal)return;
    out.push({m,scale,kcal:ms.kcal*scale,p:ms.p*scale,c:ms.c*scale,fat:ms.f*scale,rank:1.5});
  });
  const cover=o=>P>=5?Math.round(Math.min(1,o.p/P)*5):0;
  out.sort((a,b)=>cover(b)-cover(a)||a.rank-b.rank);
  return {L,P,out:out.slice(0,4)};
}

/* recipes: raw ingredients plus the cooked weight of the batch, saved as an ingredient per 100 g cooked */
function recipeCalc(m){ // m: {items:[{foodId,g}],yield}
  const its=m.items.filter(i=>food(i.foodId)),t=sum(its.map(i=>mkEntry(food(i.foodId),i.g))),raw=its.reduce((a,i)=>a+i.g,0),y=m.yield>0?m.yield:raw,sc=y?100/y:0;
  return {t,raw,y,per:{kcal:t.kcal*sc,p:t.p*sc,c:t.c*sc,f:t.f*sc}};
}
/* food id changed: refresh the recipes built on it, and those built on them. Past entries keep what they were logged with.
   A recipe with a deleted food keeps its numbers */
function recalcRecipes(id){
  const built=[],ids=[id];
  for(const x of ids)for(const f of S.foods){
    const r=f.recipe;if(!r||ids.includes(f.id)||!r.items.some(i=>i.foodId===x)||!r.items.every(i=>food(i.foodId)))continue;
    ids.push(f.id);built.push(f);
  }
  // a pass for each is enough in any order. Recipes that use each other stop there
  for(let pass=0,more=true;more&&pass<built.length;pass++){more=false;
    for(const f of built){
      const c=recipeCalc(f.recipe);if(!c.y)continue;
      for(const x of ['kcal','p','c','f'])if(f[x]!==r1(c.per[x])){f[x]=r1(c.per[x]);more=true}
    }
  }
}

/* ---------- the rows of a day ---------- */
const g_=(l,v)=>l+'\u00a0'+v+'\u00a0g'; // a value and its unit stay on one line
const pcf=t=>[g_('P',r0(t.p)),g_('C',r0(t.c)),g_('F',r0(t.f))].join(' · ');
const pcf1=t=>[g_('P',r1(t.p)),g_('C',r1(t.c)),g_('F',r1(t.f))].join(' · ');
const estChip=f=>f&&isEst(f)?` <span class="chip sun">${f.src==='seed'?'generic':'estimate'}</span>`:'';
// pasted macros win over the food's, and such an entry is not marked. The margin covers a new estimate's rounding per 100 g
const fromFood=(e,f)=>['kcal','p','c','f'].every(x=>Math.abs(e[x]-f[x]*e.g/100)<=0.5+e.g/2000);
const entryChip=(e,f=food(e.foodId))=>f&&fromFood(e,f)?estChip(f):'';
const entryRow=(e,sub)=>`<button class="row${sub?' sub':''}" data-a="editEntry" data-id="${esc(e.id)}"><span class="nm">${esc(e.name)}${entryChip(e)}${e.amt?`<small class="amt">${esc(e.amt)}</small>`:''}<small>${r0(e.g)} g · ${pcf(e)}</small></span><span class="k">${fmt(e.kcal)}<small>kcal</small></span></button>`;
/* The foods logged together as a saved meal, so a meal logged twice is two. Those of one watch entry carry its id in `from`.
   All carry `at`, the time, which the phone reads for each food, a few ms apart. Older days without it go together by name. */
const LOG_GAP=100; // ms
const sameLogging=(a,b)=>a.slot===b.slot&&a.group===b.group&&(a.at&&b.at?(!a.from||!b.from||a.from===b.from)&&Math.abs(a.at-b.at)<LOG_GAP:!a.at&&!b.at);
function loggings(es){ // in the order of es. A food of no saved meal is one by itself
  const all=[];
  for(const e of es){const l=e.group&&all.find(l=>l.some(x=>sameLogging(x,e)));if(l)l.push(e);else all.push([e])}
  return all;
}
/* copies, logged now. A meal that is in es twice gets two times, a second apart, so that it stays two in the copy */
function cloneAll(es){
  const now=Date.now(),all=loggings(es);
  return es.map(e=>{const c=cloneEntry(e);if(e.group)c.at=now-1000*all.filter(l=>l[0].slot===e.slot&&l[0].group===e.group).findIndex(l=>l.includes(e));return c});
}
function slotRows(k,s,es){ // a saved meal logged as a group shows as one row that expands to its ingredients
  let h='';
  for(const g of loggings(es)){
    const e=g[0];
    if(g.length<2){h+=entryRow(e);continue}
    const t=sum(g),key=k+'|'+s+'|'+e.group+'|'+(e.at||''),open=ui.open===key;
    h+=`<button class="row grp" data-a="grp" data-key="${esc(key)}" aria-expanded="${open}"><span class="nm">${esc(e.group)}<small>${g.length} items · ${pcf(t)}</small></span><span class="k">${fmt(t.kcal)}<small>kcal</small></span><span class="chev" aria-hidden="true">›</span></button>`;
    if(open)h+=g.map(x=>entryRow(x,1)).join('')+`<button class="row sub rm" data-a="grpDel" data-id="${esc(e.id)}">Remove ${esc(e.group)}</button>`;
  }
  return h;
}

/* ---------- Foods ---------- */
function foodRow(f,act,chip=estChip(f)){return `<button class="row" data-a="${act}" data-id="${esc(f.id)}">${molecule(f)}<span class="nm">${esc(f.name)}${chip}<small>${f.src==='recipe'?'recipe · ':''}per 100 g · ${pcf1(f)}${f.serving?' · '+esc(f.serving.label)+' '+r0(f.serving.g)+' g':''}</small></span><span class="k">${fmt(f.kcal)}<small>kcal</small></span></button>`}
function mealRow(m,act){const t=mealSum(m);return `<button class="row" data-a="${act}" data-id="${esc(m.id)}">${molecule(t)}<span class="nm">${esc(m.name)}<small>${plural(mealItems(m).length,'item')} · ${pcf(t)}</small></span><span class="k">${fmt(t.kcal)}<small>kcal</small></span></button>`}
const match=(name,q)=>{const n=name.toLowerCase();return q.toLowerCase().split(/\s+/).filter(Boolean).every(w=>n.includes(w))};
function foodsList(){
  const q=ui.q;
  // when every one is generic or an estimate, the line at the top says it once
  if(ui.seg==='foods'){const all=S.foods.every(isEst),fs=(ui.gen?genericFoods():S.foods.slice().sort((a,b)=>a.name.localeCompare(b.name))).filter(f=>match(f.name,q));return fs.length?fs.map(f=>foodRow(f,'editFood',all?'':undefined)).join(''):'<div class="empty">No foods match.</div>'}
  const ms=S.meals.filter(m=>match(m.name,q));return ms.length?ms.map(m=>mealRow(m,'editMeal')).join(''):'<div class="empty">No meals yet.</div>';
}
/* Foods (docs/today-health.md): a switch between the day's food and the saved foods */
function vFoods(){
  const saved=ui.fv==='saved',k=ui.date,d=S.log[k]||{};
  const half=(v,l)=>`<button data-a="foodsView" data-v="${v}" class="${(v==='saved')===saved?'on':''}" aria-pressed="${(v==='saved')===saved}">${l}</button>`;
  const date=saved?'':dayRow('day',niceDate(k)+(d.complete?' · <span class="chip lime">complete</span>':''),k!==today()),web=!hasToday();
  return `<div class="fhd broad"><div class="top foodtop"><div><h1>Foods</h1>${date}</div>${web?`<div class="datenav">${gearBtn()}</div>`:''}</div>${web?recoverNote()+(!saved&&k===today()?goalNotice():''):''}
  <div class="seg fview" role="group" aria-label="Foods">${half('today','Today')}${half('saved','Saved foods')}</div></div>${saved?`<div class="saved">${savedFoods()}</div>`:foodDay(k)}`;
}
/* the icons of docs/today-health that Body does not have */
const FOOD_ICONS={
 weight:'<circle cx="16" cy="15" r="11" style="fill:var(--white)" class="k"/><circle cx="16" cy="15" r="7.500" style="fill:var(--violet-tint)" class="k"/><circle cx="18.500" cy="13" r="2.200" style="fill:var(--pink)" class="k"/><path d="M8 29.500h16" fill="none" class="k"/>',
 paste:'<rect x="6" y="6" width="20" height="23" rx="4" style="fill:var(--white)" class="k"/><rect x="11" y="3" width="10" height="6" rx="3" style="fill:var(--aqua)" class="k"/><path d="M11 15h10M11 20h10M11 25h6" fill="none" class="k"/>',
 copy:'<circle cx="11" cy="16" r="8" style="fill:var(--lime)" class="k"/><circle cx="21" cy="16" r="8" style="fill:var(--lime)" class="k"/><circle cx="10" cy="16" r="2" style="fill:var(--ink)"/><circle cx="22" cy="16" r="2" style="fill:var(--ink)"/>',
 week:'<path d="M3 24h26" fill="none" class="k"/><circle cx="8" cy="15" r="4" style="fill:var(--lime)" class="k"/><circle cx="16" cy="15" r="4" style="fill:var(--lime)" class="k"/><circle cx="24" cy="15" r="4" style="fill:var(--white)" class="k"/>',
 done:'<path d="M7 17l6 6 12-13" fill="none" style="stroke:var(--ink)" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>'
};
/* a meal or a food as three bonded atoms: protein top left, carbs right, fat below. A bigger atom is more grams. No
   letters inside: its place says which is which, and the grams are in text beside it */
const atomR=g=>r1(clamp(4+Math.sqrt(Math.max(0,g||0))*1.05,6.5,12));
function molecule(t,size=44){
  const atom=(x,y,g,k)=>`<circle class="${k}" cx="${x}" cy="${y}" r="${atomR(g)}"/>`;
  return `<svg class="mol" width="${size}" height="${size}" viewBox="0 0 46 46" aria-hidden="true"><path d="M15 15L33 22L17 34"/>${atom(15,15,t.p,'p')}${atom(33,22,t.c,'c')}${atom(17,34,t.f,'f')}</svg>`;
}
/* a typed weight in a petri dish. With nothing typed the dish is empty */
const petri=v=>{const n=num(v);return `<div class="petri${n>0?'':' empty'}" aria-hidden="true"><div><b>${n>0?esc(v):'?'}</b><span>${wUnit()}</span><i></i><i></i><i></i></div></div>`};
/* what was eaten and what is left on day k */
function foodFigs(k){
  const t=sum(entries(k)),T=targetsOn(k),left=r0(T.kcal)-r0(t.kcal),pl=r0(T.p)-r0(t.p),part=T.kcal?clamp(t.kcal/T.kcal*100,0,100):0;
  const beads=Math.ceil(r0(T.p)/10),full=pl<=0?beads:Math.min(beads,Math.floor(r0(t.p)/10));
  const macro=(name,v,tg)=>{const l=r0(tg)-r0(v);return `<div class="macro"><p class="two"><b>${name}</b><span>${fmt(Math.abs(l))} g ${l<0?'over':'left'}</span></p><div class="meter"><i${l<0?' class="over"':''} style="width:${tg?clamp(v/tg*100,0,100):0}%"></i></div><p>${fmt(v)} of ${fmt(tg)} g eaten</p></div>`};
  let more='';
  if(ui.cf){
    more=macro('Carbs',t.c,T.c)+macro('Fat',t.f,T.f);
    if(S.targets.trainOn||T.trainOn){const on=isTraining(k),b=(v,l,is)=>`<button data-a="dayKind" data-v="${v}" class="${is?'on':''}" aria-pressed="${is}">${l}</button>`;
      more+=`<div class="seg" role="group" aria-label="Kind of day">${b('train','Training day',on)}${b('rest','Rest day',!on)}</div>`}
  }
  return `<div class="card figs" id="ffigs"><span class="fig"><b>${fmt(Math.abs(left))}</b> kcal ${left<0?'over':'left'}</span>
  <div class="mito" aria-hidden="true">${part?`<i${left<0?' class="over"':''} style="width:${part}%"></i>`:''}</div>
  <p>${fmt(t.kcal)} of ${fmt(T.kcal)} kcal eaten${T.trainOn?(isTraining(k)?'. Training day target':'. Rest day target'):''}</p><hr>
  <span class="fig"><b>${fmt(Math.abs(pl))}</b> g protein ${pl<0?'over':'left'}</span>
  <div class="beads" aria-hidden="true">${Array.from({length:beads},(_,i)=>`<i${i<full?'':' class="no"'}></i>`).join('')}</div>
  <p>${fmt(t.p)} of ${fmt(T.p)} g eaten</p>
  <button class="row" data-a="carbsFat" aria-expanded="${ui.cf}"><span class="nm">Carbs and fat</span>${CHEV}</button>${more}</div>`;
}
/* a copy of an entry as Add on a meal logs it once more: the same grams, at the food's numbers of now. An estimate, and
   an ingredient that was deleted, keep the numbers they had */
function again(c){
  const f=food(c.foodId);delete c.copied; // it is being eaten now
  if(f&&f.src!=='est')Object.assign(c,{name:f.name,kcal:f.kcal*c.g/100,p:f.p*c.g/100,c:f.c*c.g/100,f:f.f*c.g/100});
  return c;
}
/* what one tap on Add logs in an empty meal: its usual, a food or a saved meal, as it was the last time it was logged in
   that meal. A usual that was alone there on half or fewer of its days of the last 30 is one part of a meal: then all
   that was in the meal that last time (many, when that is more than one entry). null with no usual, or when nothing it
   would log is saved any more: Add then opens the picker */
function usualAdd(slot){
  const name=usualName(slot);if(!name)return null;
  const named=e=>(e.group||e.name)===name,from=addDays(today(),-30);
  const had=Object.keys(S.log).filter(k=>k>=from).sort().map(k=>entries(k).filter(e=>e.slot===slot)).filter(es=>es.some(named));
  const then=had[had.length-1],last=loggings(then.filter(named)).pop();
  const copy=list=>cloneAll(list.filter(e=>counts(e.g))).map(again);
  if(loggings(then).length>1&&2*had.filter(es=>es.every(named)).length<=had.length){
    const es=copy(then),names=new Set(es.map(e=>inSentence(e.group||e.name)));
    return es.some(e=>food(e.foodId))?{many:es.length>1,name:[...names].join('\u00a0+ '),es}:null;
  }
  const meal=!!last[0].group,saved=meal?S.meals.find(m=>m.name===name):food(last[0].foodId),es=copy(last);
  return saved&&es.length?{meal,name:saved.name,es}:null;
}
const inSentence=n=>/^.[a-z ]/.test(n)?n[0].toLowerCase()+n.slice(1):n;
/* one row for each meal. An eaten one opens to what is in it, an empty one to the log sheet, and next is the one with
   the filled button */
function foodMeals(k){
  const all=entries(k),d=S.log[k]||{},next=d.complete?null:nextMeal(k),icon=ficon('eat','aquat');
  const meal=s=>{
    const es=all.filter(e=>e.slot===s);
    if(es.length){const open=ui.meal===s;
      return `<button class="row meal" data-a="mealOpen" data-slot="${s}" aria-expanded="${open}">${icon}<span class="nm">${s}<small>${esc(slotLabel(es))}</small></span><span class="k">${fmt(sum(es).kcal)} <span class="u">kcal</span></span>${CHEV}</button>${open?`<div class="mealin">${slotRows(k,s,es)}<button class="row rm" data-a="addMeal" data-slot="${s}">Add to ${s}</button></div>`:''}`}
    const skipped=(d.skip||[]).includes(s),one=skipped?null:usualAdd(s),usual=skipped?'':one?one.name:usualName(s);
    // the row says what Add will log, before the tap. More than one food is named as of its last time, not as usual
    const amount=one?`${one.meal?'':`, ${fmt(one.es.reduce((g,e)=>g+e.g,0))}\u00a0g`} · ${fmt(sum(one.es).kcal)}\u00a0kcal`:'';
    const sub=skipped?'Skipped':usual?(one&&one.many?'Last time: ':'Usually ')+esc(inSentence(usual))+amount:'';
    return `<div class="row meal split"><button class="main" data-a="addMeal" data-slot="${s}">${icon}<span class="nm">${s}${sub?`<small>${sub}</small>`:''}</span></button><button class="btn${s===next?' pri':''}" data-a="${one?'addUsual':'addMeal'}" data-slot="${s}" aria-label="${one?`Add ${esc(one.name)} to ${s}`:`Add to ${s}`}">Add</button></div>`;
  };
  return `<div class="fmid"><h2>${k===today()?'Today’s meals':'Meals'}</h2><div class="card" id="fmeals">${BY_TIME.map(meal).join('')}</div></div>`;
}
/* the recent foods and saved meals that fit what is left today: one row on Foods, and the list in a sheet */
function fitsRow(k){
  const d=S.log[k]||{};if(k!==today()||d.complete||!entries(k).length)return '';
  const r=fits(k),n=r.out.length;if(r.L<50)return '';
  return linkRow(ficon('eat','aquat'),'Fits what is left','id="ffits" data-a="fitsOpen"',n===1?'1 food or meal':n?n+' foods and meals':'Nothing fits');
}
function openFits(){
  const r=fits(today()),slot=addSlot();
  const row=(o,i)=>{
    const nm=esc(o.m?o.m.name:o.f.name),key=(o.m?`data-m="${esc(o.m.id)}" data-s="${o.scale}"`:`data-f="${esc(o.f.id)}" data-g="${o.g}"`)+` data-slot="${slot}"`;
    return `<div class="row split"><button class="main" data-a="fitOpen" ${key}><span class="nm">${nm}<small>${o.m&&o.scale!==1?'Half: ':''}${fmt(o.kcal)} kcal, ${r0(o.p)} g protein</small></span></button><button class="btn${i?'':' pri'}" data-a="fitAdd" ${key} aria-label="Add ${nm} to ${slot}">Add</button></div>`;
  };
  sheet('Fits what is left',`<div class="reads"><div class="card">${r.out.length?r.out.map(row).join(''):'<div class="empty">Nothing in your recent foods or meals fits.</div>'}</div>
  ${r.P*4>r.L?`<p class="note warn">The protein gap alone is ${fmt(r.P*4)} kcal, more than the ${fmt(r.L)} kcal left.</p>`:''}</div>`,'Add to '+slot);
  ui.redate=openFits;
}
/* the plus sheet adds to today, and has Paste a meal and Copy last day. A day before has them here */
function foodDay(k){
  const d=S.log[k]||{};
  return `<div class="reads fday"><div class="fleft"><h2 class="wideonly">Left ${k===today()?'today':'that day'}</h2>${foodFigs(k)}</div>${foodMeals(k)}
  <div class="card" id="fquick">${fitsRow(k)}${k===today()?'':linkRow(ficon('paste','aquat'),'Paste a meal','data-a="paste"')+linkRow(ficon('copy','aquat'),'Copy last day','data-a="copyPrev"')}${linkRow(ficon('week','vtint'),'Usual days','data-a="days"')}${d.complete||entries(k).length?linkRow(ficon('done',d.complete?'limeg':'vtint'),d.complete?'Day is complete. Tap to reopen':'Mark day complete',`data-a="complete" aria-pressed="${!!d.complete}"`):''}</div></div>`;
}
function savedFoods(){
  const ng=S.foods.filter(isEst).length;if(!ng)ui.gen=false;
  const isF=ui.seg==='foods';
  const top=ui.gen&&isF?lead(plural(ng,'ingredient')+' with generic or estimated macros, most eaten first. Tap one to enter your label.',['Show all ingredients','data-a="gen"'],['Add','data-a="addSaved"'])
    :isF&&ng?lead(`${ng} of ${plural(S.foods.length,'ingredient')} ${ng>1?'use':'uses'} generic or estimated macros.`,['Check them','data-a="gen"'],['Add','data-a="addSaved"'])
    :isF?lead(plural(S.foods.length,'ingredient')+' saved.',['Add','data-a="addSaved"'])
    :lead(plural(S.meals.length,'meal')+' saved.',['Add meal','data-a="newMeal"']);
  return `${top}
  <div class="stack"><div class="seg"><button data-a="seg" data-s="foods" class="${ui.seg==='foods'?'on':''}" aria-pressed="${ui.seg==='foods'}">Ingredients · ${S.foods.length}</button><button data-a="seg" data-s="meals" class="${ui.seg==='meals'?'on':''}" aria-pressed="${ui.seg==='meals'}">Meals · ${S.meals.length}</button></div>
  <label class="field"><span class="micro">Search ${isF?'ingredients':'meals'}</span><input class="inp txt" id="fq" value="${esc(ui.q)}"${isF?' placeholder="Try: rice"':''} autocomplete="off"></label>
  <div class="card list inset" id="flist">${foodsList()}</div><p class="note">The molecule shows the mix: protein top left, carbs right, fat below.</p></div>`;
}

/* ---------- sheets ---------- */
/* the plus sheet: search, then what can be added */
function addRows(){
  const k=ui.date,t=sum(entries(k)),T=targetsOn(k),kcal=r0(T.kcal)-r0(t.kcal),p=r0(T.p)-r0(t.p),w=latestWeight();
  const protein=p>0?`${fmt(p)} g protein left`:'Protein target met';
  const left=kcal<0?`${fmt(-kcal)} kcal over, ${protein}`:p>0?`${fmt(kcal)} kcal and ${protein}`:`${fmt(kcal)} kcal left. ${protein}`;
  const ago=w?dayDiff(w.k,today()):0;
  return linkRow(ficon('eat','aquat'),'Food for '+ctx.add.slot.toLowerCase(),'data-a="addFood"',left)
    +linkRow(ficon('paste','aquat'),'Paste a meal','data-a="paste"')
    +linkRow(ficon('copy','aquat'),'Copy last day','data-a="copyPrev"')
    +linkRow(ficon('weight','pinkt'),'Weight',`data-a="weigh" data-k="${k}"`,w?`Last: ${r1(toDisp(w.kg))} ${wUnit()}, ${ago===0?'today':ago===1?'yesterday':shortDate(w.k)}`:'');
}
/* what can be added to the saved ingredients */
function openAddSaved(){
  ctx.pick=null;
  sheet('Add to your foods',`<div class="reads"><div class="card">${linkRow('','Ingredient','data-a="newFood"')}${linkRow('','Recipe','data-a="newRecipe"')}${linkRow('','Search USDA','data-a="usdaLib"')}</div></div>`,'',true);
}
function openAdd(){
  ctx.pick=null;ctx.add={slot:addSlot()};
  sheet('Add',`<div class="stack"><label class="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg><input id="aq" placeholder="Search your foods" aria-label="Search your foods" autocomplete="off" enterkeyhint="search"></label>
  <div class="reads"><div class="card" id="arows">${addRows()}</div></div><div class="reads" id="afound"></div></div>`,'',true);
  ui.redate=()=>{$('#arows').innerHTML=addRows()};
}
/* what is typed swaps the four rows for what it finds, listed as the log sheet lists it. The field stays */
function addSearch(q){
  const found=$('#afound'),rows=$('#arows');
  rows.hidden=!!q.trim();
  if(!rows.hidden){ctx.pick=null;found.innerHTML='';return}
  const slot=ctx.add.slot,t=usage(slot).length?'recent':'foods';
  ctx.pick={mode:'log',slot,tab:t,first:t,q,usda:[],msg:'',repeat:true};
  const l=pickerList();
  found.innerHTML=`<h2>Add to ${slot}</h2><div class="card list" id="plist">${l}</div><div id="pfoot">${pickerFoot(l)}</div>`;
}
/* the log sheet for one meal, from Foods or the plus sheet. It offers to repeat the last one while the meal is empty */
function openMealPicker(slot){openPicker('log',slot);ctx.pick.repeat=true;drawPicker()}
function repeatRow(){
  const p=ctx.pick,k=ui.date,rp=p.repeat&&!entries(k).some(e=>e.slot===p.slot)?lastSlot(p.slot,k):null;
  if(!rp)return '';
  const when=dayDiff(rp.k,k)===1?(k===today()?'yesterday':'previous day'):shortDate(rp.k);
  return `<div class="reads"><div class="card"><div class="row"><span class="nm">Repeat ${when}<small>${esc(rp.label)}, ${fmt(rp.kcal)} kcal</small></span><button class="btn" data-a="copySlot" data-slot="${p.slot}" data-k="${rp.k}" aria-label="Repeat ${when}">Add</button></div></div></div>`;
}

/* picker: mode 'log' (slot) | 'meal' (ingredient for meal draft) | 'lib' (USDA into library) */
function openPicker(mode,slot,tab){
  const t=tab||(mode==='log'&&usage(slot).length?'recent':'foods');
  ctx.pick={mode,slot,tab:t,first:t,q:'',usda:[],msg:''};drawPicker();
}
/* what is left to eat on day k, as the line at the top of the log sheet says it */
function leftLine(k){
  const t=sum(entries(k)),T=targetsOn(k),kcal=r0(T.kcal)-r0(t.kcal),p=r0(T.p)-r0(t.p),on=k===today()?'today':'on '+shortDate(k);
  if(kcal>=0)return p>0?`You have ${fmt(kcal)} kcal and ${fmt(p)} g protein left ${on}.`:`You have ${fmt(kcal)} kcal left ${on}. Protein target met.`;
  return `You are ${fmt(-kcal)} kcal over ${on}`+(p>0?`, with ${fmt(p)} g protein left.`:'. Protein target met.');
}
/* the label over the list: what the sheet opens on is what fits, and another tab says what it holds */
const listLabel=p=>p.tab===p.first?'What fits':{recent:'Recent',foods:'All foods',meals:'Saved meals',usda:'From USDA'}[p.tab];
function drawPicker(){
  const p=ctx.pick,log=p.mode==='log',tabs=p.mode==='lib'?[]:[['recent','Recent'],['foods','Foods']].concat(log?[['meals','Meals']]:[],[['usda','USDA']]);
  const what=ctx.meal&&ctx.meal.kind==='recipe'?'recipe':'meal',list=pickerList();
  const line=()=>leftLine(ui.date),micro=()=>'Add to '+(ui.date===today()?'today':niceDate(ui.date));
  const searches=p.tab==='usda'?'Search USDA, e.g. salmon':!log?'Search':p.tab===p.first||p.tab==='recent'?'Search foods and meals':p.tab==='foods'?'Search foods':'Search meals';
  const intro=log?`<p class="leftline" id="pans">${line()}</p>`:`<p class="ans" id="pans">${p.mode==='meal'?`Tap a food to add it to this ${what}.`:'Search USDA, then tap a food to save it.'}</p>`;
  const slots=log?`<div class="seg" role="group" aria-label="Meal">${SLOTS.map(s=>`<button data-a="pslot" data-s="${s}" class="${p.slot===s?'on':''}" aria-pressed="${p.slot===s}">${s}</button>`).join('')}</div>`:'';
  const sources=tabs.length?`<div class="seg">${tabs.map(([t,l])=>`<button data-a="ptab" data-t="${t}" class="${p.tab===t?'on':''}" aria-pressed="${p.tab===t}">${l}</button>`).join('')}</div>`:'';
  const search=`<div class="inline"><label class="field"><span class="micro">${searches}</span><input class="inp txt" id="pq" value="${esc(p.q)}" autocomplete="off" enterkeyhint="search"></label>${p.tab==='usda'?'<button class="btn pri" data-a="usdaGo">Search</button>':''}</div>`;
  const rows=`<div class="card list" id="plist">${list}</div>`;
  sheet(log?'Log a meal':p.mode==='meal'?'Add ingredient':'USDA search',
    `<div class="stack">${intro}${log?repeatRow()+search+slots+sources+`<div><div class="micro listlab">${listLabel(p)}</div>${rows}</div>`:sources+search+rows}
    <div id="pfoot">${pickerFoot(list)}</div></div>`,
    log?micro():p.mode==='meal'?(ctx.meal&&ctx.meal.kind==='recipe'?'Recipe builder':'Meal builder'):'Add to library');
  if(log)ui.redate=()=>{$('#pans').textContent=line();$('#shmicro').textContent=micro()}; // in place: the search box keeps its focus
}
/* the picker's filled button is the first quick add; with none on screen it is the button under the list */
function pickerFoot(list){
  const p=ctx.pick;if(p.tab==='usda')return '';
  const quick=list.includes(' q pri"');
  if(p.tab==='meals')return quick?'':'<button class="btn pri full" data-a="newMeal">New meal</button>';
  return `<button class="btn${quick?'':' pri'} full" data-a="newFood">New ingredient</button>`;
}
const byName=(a,b)=>a.name.localeCompare(b.name);
function pickerList(){
  const p=ctx.pick,log=p.mode==='log',self=f=>p.mode==='meal'&&ctx.meal&&ctx.meal.id===f.id; // a recipe cannot contain itself
  if(p.tab==='usda'){
    if(p.msg)return p.state?`<div class="pstate">${p.state==='wait'?waitRow(esc(p.msg)):failBox(esc(p.msg),tryAgain('usdaGo'))}</div>`:`<div class="empty">${esc(p.msg)}</div>`;
    return p.usda.length?p.usda.map((f,i)=>`<button class="row" data-a="pickUsda" data-i="${i}">${molecule(f)}<span class="nm">${esc(f.name)}<small>per 100 g · ${pcf1(f)}</small></span><span class="k">${fmt(f.kcal)}<small>kcal</small></span></button>`).join(''):'<div class="empty">Type a food and tap Search.</div>';
  }
  const hit=x=>match(x.name,p.q),none=text=>`<div class="empty">${log&&p.q.trim()?'Nothing matches. Clear the search to see what fits.':text}</div>`;
  if(p.tab==='meals'){const ms=S.meals.filter(hit);return ms.length?ms.map((m,i)=>quickMealRow(m,!i)).join(''):none('No meals yet.')}
  if(p.tab==='recent'){
    let fs=usage(p.slot).filter(f=>hit(f)&&!self(f)),ms=log?usualMeals(p.slot).filter(hit):[];
    if(log&&p.q.trim()){ // a search looks through every saved meal and food, the ones logged lately first
      ms=ms.concat(S.meals.filter(m=>hit(m)&&!ms.includes(m)).sort(byName));
      fs=fs.concat(S.foods.filter(f=>hit(f)&&!fs.includes(f)).sort(byName));
    }
    if(!fs.length&&!ms.length)return none('Nothing logged yet.');
    return ms.map((m,i)=>quickMealRow(m,!i)).join('')+fs.map((f,i)=>log?quickRow(f,!i&&!ms.length):foodRow(f,'pickFood')).join('');
  }
  const fs=S.foods.slice().sort(byName).filter(f=>hit(f)&&!self(f));
  // with nothing logged yet the sheet opens here, so a search here finds saved meals too
  const ms=log&&p.tab===p.first&&p.q.trim()?S.meals.filter(hit).sort(byName):[];
  if(!fs.length&&!ms.length)return none('No foods match.');
  return ms.map((m,i)=>quickMealRow(m,!i)).join('')+fs.map((f,i)=>log?quickRow(f,!i&&!ms.length):foodRow(f,'pickFood')).join('');
}
/* a meal row with its Add button. Tap the row for the amounts, tap Add to log what the row shows */
function addRow({open,add,name,amount,t,label,pri}){
  return `<div class="row split"><button class="main" ${open}>${molecule(t)}<span class="nm">${name}<small>${amount} · ${pcf(t)}</small></span><span class="k">${fmt(t.kcal)}<small>kcal</small></span></button><button class="btn sm q${pri?' pri':''}" ${add} aria-label="${label}">Add</button></div>`;
}
/* what Add logs for a food: the last amount, and for one never logged the amount the amount sheet starts on */
function quickEntry(f,slot){
  const last=lastGrams(f.id),e=fromLast(f,last||(f.serving?r1(f.serving.g):100),slot);
  if(!last&&f.serving)e.amt='1 '+f.serving.label;
  return e;
}
function quickRow(f,pri){
  const e=quickEntry(f),id=`data-id="${esc(f.id)}"`;
  return addRow({open:`data-a="pickFood" ${id}`,add:`data-a="quickFood" ${id}`,name:esc(f.name)+estChip(f),amount:r0(e.g)+'\u00a0g',t:e,label:`Add ${r0(e.g)} g of ${esc(f.name)}`,pri});
}
function quickMealRow(m,pri){
  const id=`data-id="${esc(m.id)}"`;
  return addRow({open:`data-a="pickMeal" ${id}`,add:`data-a="quickMeal" ${id}`,name:esc(m.name),amount:plural(mealItems(m).length,'item'),t:mealSum(m),label:`Add ${esc(m.name)}`,pri});
}
function openDays(){
  const es=entries(ui.date),on=shortDate(ui.date),first=S.days[0],tap=k=>`Tap a saved day to add all of it to ${shortDate(k)}.`;
  ctx.daysFrom=ui.date; // "Save as" keeps the day it names, also after midnight
  sheet('Usual days',`<div class="stack"><p class="ans" id="dans">${S.days.length?tap(ui.date):es.length?`Save ${on} to add it again in one tap.`:'No usual days yet. Log a full day, then save it here.'}</p>
  <div class="card list">${S.days.length?S.days.map(d=>{const t=sum(d.entries.map(e=>cloneEntry(e)));return `<div class="row split"><button class="main" data-a="dayLog" data-id="${esc(d.id)}">${molecule(t)}<span class="nm">${esc(d.name)}<small>${plural(d.entries.length,'item')} · ${pcf(t)}</small></span><span class="k">${fmt(t.kcal)}<small>kcal</small></span></button><button class="btn round q" data-a="dayDel" data-id="${esc(d.id)}" aria-label="Delete ${esc(d.name)}">✕</button></div>`}).join(''):'<div class="empty">No usual days saved yet.</div>'}</div>
  ${es.length?`<div class="inline"><label class="field"><span class="micro">Save ${niceDate(ctx.daysFrom)} as</span><input class="txt" id="dn" placeholder="e.g. Training day" autocapitalize="sentences"></label><button class="btn pri" data-a="daySave">Save</button></div>`
    :first?`<button class="btn pri full" data-a="dayLog" data-id="${esc(first.id)}">Add ${esc(first.name)}</button>`:`<button class="btn pri full" data-a="add" data-slot="${slotNow()}">Log food</button>`}
  </div>`,'Whole day in one tap');
  ui.redate=()=>{if(S.days.length)$('#dans').textContent=tap(ui.date)};
}
async function usdaSearch(){
  const p=ctx.pick,q=p.q.trim();if(!q)return;
  const n=p.search=(p.search||0)+1; // only the newest search is shown, however late an older one answers
  p.msg='Searching…';p.state='wait';p.usda=[];$('#plist').innerHTML=pickerList();
  const types=['Foundation','SR Legacy'].concat(S.settings.branded?['Branded']:[]);
  const url='https://api.nal.usda.gov/fdc/v1/foods/search?api_key='+encodeURIComponent(S.settings.usdaKey.trim()||'DEMO_KEY')+'&pageSize=30&query='+encodeURIComponent(q)+'&dataType='+encodeURIComponent(types.join(','));
  const stop=new AbortController(),limit=setTimeout(()=>stop.abort(),15000);
  let found=[],none=false,msg='Could not reach USDA. Check your connection.'; // whatever each browser calls a failed connection
  try{
    const r=await fetch(url,{signal:stop.signal});
    if(r.status===429)msg='Rate limit reached. Add your own key in Settings.';
    else if(r.status===403)msg='USDA rejected the API key. Check it in Settings.';
    else if(!r.ok)msg='USDA search failed ('+r.status+'). Try again in a minute.';
    else{const j=await r.json();found=(j.foods||[]).map(parseUsda).filter(f=>f&&(f.kcal>0||f.p+f.c+f.f>0));none=!found.length;msg=none?'No results. Try a shorter name.':''}
  }catch(e){}
  clearTimeout(limit);
  if(p.search!==n)return;
  p.usda=found;p.msg=msg;p.state=msg&&!none?'fail':''; // no results is no failure
  if(ctx.pick===p&&$('#plist'))$('#plist').innerHTML=pickerList();
}
function parseUsda(f){ // null: a food whose calories cannot be worked out
  const n={};for(const x of f.foodNutrients||[])if(x.nutrientId!=null&&n[x.nutrientId]==null)n[x.nutrientId]=x.value;
  const p=n[1003],c=n[1005],fat=n[1004]??n[1085]; // the newer oils carry their fat as 1085
  let kcal=n[1008]??n[2047]??n[2048];
  if(kcal==null){
    // a missing number is not a zero. An oil sends its fat alone, and at 90 g in 100 little else can fit
    if((p==null||c==null||fat==null)&&!(fat>=90))return null;
    kcal=4*(p||0)+4*(c||0)+9*fat;
  }
  const title=s=>s.charAt(0)+s.slice(1).toLowerCase();
  let name=f.description||'Food';if(name===name.toUpperCase())name=title(name);
  if(f.brandName||f.brandOwner)name+=' ('+(f.brandName||f.brandOwner)+')';
  const u=String(f.servingSizeUnit||'').toLowerCase();
  const serving=f.servingSize&&(u==='g'||u==='grm')?{label:'serving',g:f.servingSize}:null;
  return {name,kcal:r1(kcal),p:r1(p||0),c:r1(c||0),f:r1(fat||0),serving,src:'usda',fdcId:f.fdcId};
}
function saveUsda(u){
  let f=S.foods.find(x=>x.fdcId&&x.fdcId===u.fdcId);
  if(!f){f=Object.assign({id:uid()},u);S.foods.push(f);save()}
  return f;
}
/* amount */
function openAmount(f,g){
  const last=g||lastGrams(f.id);
  const a=ctx.amt={food:f,unit:(!last&&f.serving)?'srv':'g',val:(!last&&f.serving)?1:(last||100)};
  const p=ctx.pick;
  sheet(f.name,`<div class="stack"><div id="aout">${amtOut()}</div>
  <div class="seg" id="aunits">${unitBtns()}</div>
  <label class="field"><span class="micro" id="alab">${amtLabel()}</span><input id="amt" inputmode="decimal" value="${a.val}"></label>
  <p class="note">Per 100 g: ${fmt(f.kcal)} kcal · ${pcf1(f)}</p>
  <button class="btn full" data-a="backPick">Back</button>
  <button class="btn pri full" data-a="amtOk">${p.mode==='meal'?(ctx.meal&&ctx.meal.kind==='recipe'?'Add to recipe':'Add to meal'):'Add to '+esc(p.slot)}</button></div>`,p.mode==='meal'?'Ingredient':'Amount');
  ui.redate=()=>{$('#aout').innerHTML=amtOut()};
  setTimeout(()=>{const i=$('#amt');if(i){i.focus();i.select()}},50);
}
function unitBtns(){const a=ctx.amt;return [['g','Grams'],['oz','Ounces']].concat(a.food.serving?[['srv',a.food.serving.label]]:[]).map(([u,l])=>`<button data-a="aunit" data-u="${u}" class="${a.unit===u?'on':''}" aria-pressed="${a.unit===u}">${esc(l)}</button>`).join('')}
function amtGrams(){const a=ctx.amt,v=num(a.val);return a.unit==='g'?v:a.unit==='oz'?v*OZ:v*a.food.serving.g}
function amtLabel(){const a=ctx.amt;return 'Amount ('+(a.unit==='g'?'g':a.unit==='oz'?'oz':esc(a.food.serving.label))+')'}
const macroKv=(p,c,f)=>`<div class="card">${kv('Protein · Carbs · Fat',p+' g · '+c+' g · '+f+' g')}</div>`;
function amtOut(){const g=amtGrams(),e=fromLast(ctx.amt.food,g),p=ctx.pick;return `<p class="ans" style="margin-bottom:12px">${r0(g)} g ${p.mode==='meal'?'has '+fmt(e.kcal)+' kcal.':`adds ${fmt(e.kcal)} kcal to ${p.slot} on ${shortDate(ui.date)}.`}</p>`+macroKv(r1(e.p),r1(e.c),r1(e.f))}
/* meal logging */
function openMealLog(m,sc){
  ctx.ml={meal:m,items:mealItems(m).map(i=>({foodId:i.foodId,g:r1(i.g*(sc||1)),base:i.g}))};drawMealLog();
}
function drawMealLog(){
  const l=ctx.ml;
  sheet(l.meal.name,`<div class="stack"><div id="mlout">${mlOut()}</div>
  <div class="seg">${[[.5,'½'],[1,'1×'],[1.5,'1½'],[2,'2×']].map(([n,t])=>`<button data-a="mlScale" data-n="${n}">${t}</button>`).join('')}</div>
  <div class="card ings">${l.items.map((i,ix)=>itemRow(i,`data-ml="${ix}"`)).join('')}</div>
  <button class="btn full" data-a="backPick">Back</button><button class="btn pri full" data-a="mlOk">Add to ${esc(ctx.pick.slot)}</button></div>`,'Log meal');
  ui.redate=()=>{$('#mlout').innerHTML=mlOut()};
}
function mlOut(){const t=sum(ctx.ml.items.map(i=>mkEntry(food(i.foodId),i.g)));return `<p class="ans" style="margin-bottom:12px">Adds ${fmt(t.kcal)} kcal to ${ctx.pick.slot} on ${shortDate(ui.date)}.</p>`+macroKv(r0(t.p),r0(t.c),r0(t.f))}
const itemRow=(i,attr,rm)=>{
  const f=food(i.foodId),e=mkEntry(f,i.g),name=esc(f.name);
  return `<div class="ing">${molecule(e)}<span class="nm">${name}<small><span class="ik">${fmt(e.kcal)}</span> kcal</small></span><span class="iq"><input class="inp" inputmode="decimal" ${attr} value="${r1(i.g)}" aria-label="${name} (g)"><span class="u" aria-hidden="true">g</span>${rm!=null?`<button class="btn round" data-a="mealRm" data-i="${rm}" aria-label="Remove ${name}">✕</button>`:''}</span></div>`;
};
/* a typed amount changes its row's kcal and molecule in place: a redraw would swallow the tap on Save */
function paintItem(input,i){
  const row=input.closest('.ing'),e=mkEntry(food(i.foodId),i.g);
  row.querySelector('.ik').textContent=fmt(e.kcal);row.querySelector('.mol').outerHTML=molecule(e);
}
/* the items of a meal or a recipe being built, on one card with the way to add another */
const itemsCard=items=>`<div class="card ings">${items.length?items.map((i,ix)=>itemRow(i,`data-mi="${ix}"`,ix)).join(''):'<div class="empty">No ingredients yet.</div>'}<div class="addline"><button class="btn sm" data-a="mealAdd">Add ingredient</button></div></div>`;
/* entry edit */
function openEntry(id){
  const e=entries(ui.date).find(x=>x.id===id);if(!e)return;ctx.entry=e;ctx.entryDay=ui.date; // an edit stays on its own day
  sheet(e.name,`<div class="stack"><p class="ans">${fmt(e.kcal)} kcal in ${e.slot} on ${shortDate(ui.date)}.</p><label class="field"><span class="micro">Amount eaten</span><input class="txt" id="ea" value="${esc(e.amt||'')}" placeholder="e.g. 8 oz chicken, 1 cup rice" autocapitalize="off"></label>
  <label class="field"><span class="micro">Grams (sets the macros)</span><input id="eg" inputmode="decimal" value="${r1(e.g)}"></label>
  <label class="field"><span class="micro">Meal</span><select id="es">${SLOTS.map(s=>`<option ${s===e.slot?'selected':''}>${s}</option>`).join('')}</select></label>
  <button class="btn full" data-a="entryDel">Delete</button><button class="btn pri full" data-a="entryOk">Save</button></div>`,'Logged food');
}
/* what the typed protein, carbs and fat come to, beside the kcal typed. Close is within 10% */
function macroCheck(kcal,p,c,f){
  const k=num(kcal),m=r0(4*num(p)+4*num(c)+9*num(f));
  if(!(k>0)||!m)return '';
  return `Protein, carbs and fat add up to ${fmt(m)} kcal. The label says ${fmt(k)}.`+(Math.abs(m-k)<=k*0.1?' That is close enough.':'');
}
/* food editor */
function openFood(f,ret){
  ctx.food={id:f&&f.id,ret};const v=f||{name:ctx.pick&&ctx.pick.q||'',kcal:'',p:'',c:'',f:'',serving:null};
  const fld=(l,id,val,txt)=>`<label class="field"><span class="micro">${l}</span><input id="${id}" ${txt?'class="txt" autocapitalize="sentences"':'inputmode="decimal"'} value="${esc(val)}"></label>`;
  sheet(f?'Edit ingredient':'New ingredient',`<div class="stack"><p class="ans">Type the values from the label, then tap Save.</p>${fld('Name','fn',v.name,1)}
  <label class="field"><span class="micro">Values below are per (g)</span><input id="fper" inputmode="decimal" value="100"></label>
  <p class="note">Copying a package label? Type its serving size here, then its numbers.</p><div class="grid2">${fld('Kcal','fk',v.kcal)}${fld('Protein g','fp',v.p)}</div><div class="grid2">${fld('Carbs g','fc',v.c)}${fld('Fat g','ff',v.f)}</div><p class="note" id="fcheck">${macroCheck(v.kcal,v.p,v.c,v.f)}</p>
  <div class="micro">Optional serving</div><div class="grid2">${fld('Name, e.g. egg','fsl',v.serving?v.serving.label:'',1)}${fld('Grams each','fsg',v.serving?v.serving.g:'')}</div>
  ${f?'<label class="field"><span class="micro">Past logs</span><select id="fpast"><option value="1">Update past entries too</option><option value="0">Future entries only</option></select></label>':''}
  ${f&&(f.src==='seed'||f.src==='est')?`<p class="note">${f.src==='seed'?'These are generic values.':'Claude estimated these values.'}</p>`:''}
  ${f?'<button class="btn full" data-a="foodDel">Delete</button>':''}<button class="btn pri full" data-a="foodOk">Save</button></div>`,f&&f.src==='seed'?'Library · generic':f&&f.src==='est'?'Library · estimate':'Library');
}
/* meal editor */
function openMeal(m){ctx.meal=m?{id:m.id,name:m.name,items:mealItems(m).map(i=>({...i}))}:{name:'',items:[]};drawMeal()}
function drawMeal(){
  const m=ctx.meal;if(m.kind==='recipe')return drawRecipe();
  sheet(m.id?'Edit meal':'New meal',`<div class="stack"><p class="ans">Name it, set the grams, then tap Save meal.</p><label class="field"><span class="micro">Name</span><input class="txt" id="mn" value="${esc(m.name)}" autocapitalize="sentences"></label>
  ${itemsCard(m.items)}
  <div class="blob whole" id="mout">${mealOut()}</div>
  ${m.id?'<button class="btn full" data-a="mealDel">Delete</button>':''}<button class="btn pri full" data-a="mealOk">Save meal</button></div>`,'Library');
}
function syncMeal(){
  const m=ctx.meal;if(!m)return;const n=$('#mn');if(n)m.name=n.value;
  document.querySelectorAll('[data-mi]').forEach(i=>{m.items[+i.dataset.mi].g=num(i.value)});
  const y=$('#ry'),pp=$('#rp');if(y)m.yield=num(y.value)||'';if(pp)m.portions=num(pp.value)||'';
}
function mealOut(){
  const m=ctx.meal;
  if(m.kind==='recipe'){
    const r=recipeCalc(m),pg=m.portions>0?r.y/m.portions:0;
    return kv('Batch total',fmt(r.t.kcal)+' kcal · raw '+fmt(r.raw)+' g')+kv('Per 100 g cooked',fmt(r.per.kcal)+' kcal')+kv('Protein · Carbs · Fat',r1(r.per.p)+' g · '+r1(r.per.c)+' g · '+r1(r.per.f)+' g')+(pg?kv('Per portion · '+r0(pg)+' g',fmt(r.per.kcal*pg/100)+' kcal · P '+r0(r.per.p*pg/100)+' g'):'');
  }
  const t=sum(m.items.map(i=>mkEntry(food(i.foodId),i.g)));
  return `${molecule(t,64)}<div><p>The whole meal</p><b>${fmt(t.kcal)} kcal</b><p>${[g_('P',r0(t.p)),g_('C',r0(t.c)),g_('F',r0(t.f))].join(', ')}</p></div>`;
}
/* recipe editor: shares the meal draft (ctx.meal) so the ingredient picker works for both */
function openRecipe(f){
  ctx.meal=f?{kind:'recipe',id:f.id,name:f.name,items:f.recipe.items.filter(i=>food(i.foodId)).map(i=>({...i})),yield:f.recipe.yield||'',portions:f.recipe.portions||''}:{kind:'recipe',name:'',items:[],yield:'',portions:''};
  drawRecipe();
}
function drawRecipe(){
  const m=ctx.meal;
  sheet(m.id?'Edit recipe':'New recipe',`<div class="stack"><p class="ans">Add raw ingredients and the cooked weight, then tap Save recipe.</p><label class="field"><span class="micro">Name</span><input class="txt" id="mn" value="${esc(m.name)}" placeholder="e.g. Turkey chili" autocapitalize="sentences"></label>
  <div class="micro">Raw ingredients</div>
  ${itemsCard(m.items)}
  <div class="grid2"><label class="field"><span class="micro">Cooked weight (g)</span><input id="ry" inputmode="decimal" value="${m.yield||''}" placeholder="same as raw"></label><label class="field"><span class="micro">Portions (optional)</span><input id="rp" inputmode="decimal" value="${m.portions||''}"></label></div>
  <div class="card" id="mout">${mealOut()}</div>
  <p class="note">Weigh the batch without the pot. You then log it by cooked grams.${m.id?' For a new batch, change the cooked weight. Past entries keep their macros.':''}</p>
  ${m.id?'<button class="btn full" data-a="recipeDel">Delete</button>':''}<button class="btn pri full" data-a="recipeOk">Save recipe</button></div>`,'Library · recipe');
}
/* a box of typed or pasted text remembers the day it arrived, so a sheet left open over midnight reads
   "yesterday" and undated Health lines as they were meant. A new text, in an empty box or pasted over the old one, starts again */
function textDay(box,value,ev){if(!box.text.trim()||(ev.inputType==='insertFromPaste'&&!value.includes(box.text.trim())))box.day=today();box.text=value}
/* takes the weigh-in of day k away, so that no read or watch entry brings it back */
function dropWeigh(k){delete S.weights[k];delete S.body[k];markWeighed(k);weighedBy(k,'deleted');typedWeight(k)}
/* the weigh-in before day k, under the dish */
function lastWeighed(k){
  const d=Object.keys(S.weights).filter(x=>x<k).sort().pop();if(!d)return '';
  const when=dayDiff(d,k)<7?parseD(d).toLocaleDateString('en-US',{weekday:'long'}):shortDate(d);
  return `<p class="last"><span class="chip pink">Last</span>${r1(toDisp(S.weights[d]))} ${wUnit()} on ${when}</p>`;
}
function openWeigh(k){
  k=k||today();const w=S.weights[k],bf=bodyFat(k),ex=w!=null;
  sheet(ex?'Edit weigh-in':'Log weight',`<div class="stack"><p class="ans">${ex?`You weighed ${r1(toDisp(w))} ${wUnit()} on ${shortDate(k)}.`:'Enter your weight, then tap Save.'}</p><div><div id="wdish">${petri(ex?r1(toDisp(w)):'')}</div><div id="wlast">${lastWeighed(k)}</div></div><div class="grid2"><label class="field"><span class="micro">Date</span><input type="date" id="wd" value="${k}" max="${today()}"></label><label class="field"><span class="micro">Weight (${wUnit()})</span><input id="wv" inputmode="decimal" value="${ex?r1(toDisp(w)):''}"></label></div>
  <label class="field"><span class="micro">Body fat %, optional</span><input id="wf" inputmode="decimal" value="${bf!=null?r1(bf):''}"></label>
  ${ex?`<button class="btn full" data-a="delW" data-k="${k}">Delete</button>`:''}<button class="btn full" data-a="${inApp()?'healthRead">Read Apple Health':'paste">Paste from Health instead'}</button>
  <button class="btn pri full" data-a="saveW" data-src="wv" data-date="wd" data-fat="wf"${ex?` data-was="${k}"`:''}>Save</button></div>`,ex?niceDate(k):'Weight');
  if(!ex){
    setTimeout(()=>{const i=$('#wv');if(i)i.focus()},50);
    // a new weigh-in still dated the day that just ended moves on; an edit, or a date picked by hand, stays
    ui.redate=was=>{const d=$('#wd'),f=$('#wf');d.max=today();if(d.value!==was)return;d.value=today();$('#wlast').innerHTML=lastWeighed(d.value);if(bf!=null&&f.value===String(r1(bf)))f.value=''};
  }
}
/* paste log */
function openPaste(text){
  ctx.paste={text:text||'',day:today()};
  const read=pasteOut();
  sheet('Paste',`<div class="stack"><p class="ans">Paste food or Health lines, check them, then add.</p><label class="field"><span class="micro">One food on each line, as in the example</span><textarea id="pl" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="lunch | chicken breast | 180 g&#10;dinner | salmon, baked | 170 g | kcal=350 p=37 c=0 f=21&#10;2026-10-11 active=612 resting=1890">${esc(ctx.paste.text)}</textarea></label>
  <div id="plout">${read.lines}</div>
  <div class="btns"><button class="btn sm" data-a="copyPrompt">Copy Shortcut prompt</button><button class="btn sm" data-a="healthManual">Enter burn</button></div>
  <p class="note">Pasted macros are used as given. Saved foods and meals without macros use yours. Other foods are saved as new estimates. Health lines update burn and weight.</p><div id="plfoot">${read.button}</div></div>`,'Add to '+niceDate(ui.date));
  ui.redate=()=>{$('#shmicro').textContent='Add to '+niceDate(ui.date);drawPaste()};
}
function drawPaste(){const read=pasteOut();$('#plout').innerHTML=read.lines;$('#plfoot').innerHTML=read.button}
/* what the lines read as, under the box, and the button that adds them, which is last on the sheet (docs/look.md) */
function pasteOut(){
  const txt=ctx.paste.text,items=parseLog(txt,ui.date,ctx.paste.day),ok=items.filter(i=>i.kind!=='err'),hs=readHealth(txt,ctx.paste.day);
  if(!items.length&&!hs.length)return {lines:txt.trim()?'<div class="empty">No lines read. Food: slot | name | amount. Health: 2026-10-11 active=612 resting=1890</div>':'',button:'<button class="btn pri full" data-a="plOk" disabled>Nothing to add yet</button>'};
  const tag={meal:'saved meal',food:'saved ingredient',new:'new · <span class="chip sun">estimate</span>'},t=sum(ok),u=wUnit();
  const hrow=o=>`<div class="row"><span class="nm">Apple Health<small>${shortDate(o.k)}${o.active!=null||o.resting!=null?(o.active!=null?' · active '+fmt(o.active)+' kcal':'')+(o.resting!=null?' · resting '+fmt(o.resting)+' kcal':''):''}${o.kg!=null&&(o.active!=null||o.resting!=null)?' · weight '+r1(toDisp(o.kg))+' '+u:''}</small></span><span class="k">${o.active!=null||o.resting!=null?fmt((o.active||0)+(o.resting||0))+'<small>kcal '+(o.active!=null&&o.resting!=null?'burn':o.active!=null?'active':'resting')+'</small>':o.kg!=null?r1(toDisp(o.kg))+'<small>'+u+' weigh-in</small>':'<small>body</small>'}</span></div>`;
  const label=ok.length?'Add '+ok.length+' item'+(ok.length>1?'s':'')+' · '+fmt(t.kcal)+' kcal'+(hs.length?' + Health':''):hs.length?'Import Health data':'Nothing to add';
  return {lines:`<div class="card list">${items.map(i=>`<div class="row${i.kind==='err'?' err':''}">${i.kind==='err'?'':molecule(i)}<span class="nm">${esc(i.name)}<small>${i.kind==='err'?esc(i.msg):esc(i.slot)+(i.k!==ui.date?' · '+shortDate(i.k):'')+' · '+(i.kind==='meal'?i.scale+'×':(i.amt?esc(i.amt)+' · ':'')+r0(i.g)+' g')+' · '+pcf(i)+' · '+(i.own?'saved · pasted macros':tag[i.kind])}</small></span><span class="k">${i.kind==='err'?'<small>skipped</small>':fmt(i.kcal)+'<small>kcal</small>'}</span></div>`).join('')}${hs.map(hrow).join('')}</div>`,button:`<button class="btn pri full" data-a="plOk" ${ok.length||hs.length?'':'disabled'}>${label}</button>`};
}
/* Add on a row of the log sheet: log it, close the sheet and offer Undo */
function addNow(name,es){const msg=savedMsg(ui.date,name+' added');closeSheet();undoable(msg,()=>day(ui.date).entries.push(...es))}

/* ---------- actions ---------- */
Object.assign(A,{
  day(d){const k=addDays(ui.date,+d.n);if(k>today())return;ui.date=k;render()},
  goDay(d){ui.tab='foods';ui.fv='today';ui.meal=null;ui.cf=false;ui.date=d.k;window.scrollTo(0,0);render()},
  gen(){ui.gen=!ui.gen;ui.q='';render()},
  genAll(){ui.tab='foods';ui.fv='saved';ui.seg='foods';ui.gen=true;ui.q='';window.scrollTo(0,0);render()},
  addUsual(d){
    const one=usualAdd(d.slot);if(!one)return openMealPicker(d.slot);
    undoable(savedMsg(ui.date,(one.many?one.es.length+' foods':one.name)+' added to '+d.slot),()=>day(ui.date).entries.push(...one.es));
  },
  quickFood(d){const f=food(d.id);addNow(f.name,[quickEntry(f,ctx.pick.slot)])},
  quickMeal(d){const m=S.meals.find(x=>x.id===d.id),es=mealItems(m).filter(i=>counts(i.g)).map(i=>mkEntry(food(i.foodId),i.g,ctx.pick.slot,m.name));if(es.length)addNow(m.name,es)},
  copySlot(d){const es=entries(d.k).filter(e=>e.slot===d.slot);if(!es.length)return;const msg=savedMsg(ui.date,d.slot+' copied from '+shortDate(d.k));if(sheetOpen())closeSheet();
    const copies=cloneAll(es);for(const c of copies)if(nightSnack(ui.date,{...c,copied:false}))delete c.copied; // a snack repeated in the night is one being eaten now
    undoable(msg,()=>day(ui.date).entries.push(...copies))},
  days(){openDays()},
  daySave(){const es=entries(ctx.daysFrom);if(!es.length)return;const name=$('#dn').value.trim()||'Usual day '+(S.days.length+1);S.days.push({id:uid(),name,entries:es.map(e=>({slot:e.slot,foodId:e.foodId,name:e.name,g:e.g,kcal:e.kcal,p:e.p,c:e.c,f:e.f,group:e.group||'',...(e.amt?{amt:e.amt}:{}),...(e.at?{at:e.at}:{})}))});save();openDays();done('Saved '+name)},
  dayLog(d){const t=S.days.find(x=>x.id===d.id);if(!t)return;const msg=savedMsg(ui.date,t.name+' added');closeSheet();undoable(msg,()=>day(ui.date).entries.push(...cloneAll(t.entries)))},
  dayDel(d){const back=keep(),t=S.days.find(x=>x.id===d.id);S.days=S.days.filter(x=>x.id!==d.id);save();openDays();done(t.name+' deleted',()=>{back();openDays()})},
  add(d){openPicker('log',d.slot)},
  ptab(d){ctx.pick.tab=d.t;drawPicker()},
  backPick(){(ctx.pick.back||drawPicker)()},
  fitsOpen(){openFits()},
  usdaGo(){usdaSearch()},
  addSaved(){openAddSaved()},
  usdaLib(){openPicker('lib',null,'usda')},
  pickFood(d){openAmount(food(d.id))},
  pickUsda(d){const f=saveUsda(ctx.pick.usda[+d.i]);if(ctx.pick.mode==='lib'){done('Saved to ingredients');closeSheet();render()}else openAmount(f)},
  pickMeal(d){openMealLog(S.meals.find(m=>m.id===d.id))},
  aunit(d){const a=ctx.amt;a.unit=d.u;a.val=d.u==='srv'?1:d.u==='oz'?4:100;$('#amt').value=a.val;document.querySelectorAll('#aunits button').forEach(b=>{const on=b.dataset.u===a.unit;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});$('#alab').innerHTML=amtLabel();$('#aout').innerHTML=amtOut()},
  amtOk(){
    const g=amtGrams();if(!counts(g))return toast('Enter at least 0.1 g.');const p=ctx.pick,f=ctx.amt.food;
    if(p.mode==='meal'){ctx.meal.items.push({foodId:f.id,g:r1(g)});drawMeal();return}
    const a=ctx.amt,e=fromLast(f,r1(g),p.slot),v=num(a.val);
    if(a.unit==='oz')e.amt=r1(v)+' oz';else if(a.unit==='srv')e.amt=r1(v)+' '+f.serving.label+(v===1||/s$/.test(f.serving.label)?'':'s');
    const msg=savedMsg(ui.date,'Added to '+p.slot);closeSheet();undoable(msg,()=>day(ui.date).entries.push(e));
  },
  mlScale(d){ctx.ml.items.forEach(i=>i.g=r1(i.base*+d.n));drawMealLog()},
  mlOk(){const l=ctx.ml,es=l.items.filter(i=>counts(i.g)).map(i=>mkEntry(food(i.foodId),i.g,ctx.pick.slot,l.meal.name));if(!es.length)return toast('Enter grams above 0 for one food.');const msg=savedMsg(ui.date,l.meal.name+' added');closeSheet();undoable(msg,()=>day(ui.date).entries.push(...es))},
  editEntry(d){openEntry(d.id)},
  entryOk(){const e=entries(ctx.entryDay).find(x=>x.id===ctx.entry.id),g=num($('#eg').value); // looked up again: an Undo on the watch, or another window, can have taken it
    if(!e){closeSheet();render();return toast('This food was removed, so nothing changed. Log it again.')}
    if(!counts(g))return toast('Enter at least 0.1 g.');
    const own=e.g>0?null:food(e.foodId);if(!(e.g>0)&&!own)return toast('This food was deleted. Delete this row and log it again.'); // a row of 0 g has nothing to scale
    const back=keep();delete e.from;for(const x of ['kcal','p','c','f'])e[x]=own?own[x]*g/100:e[x]*(g/e.g);e.g=g;e.slot=$('#es').value;const a=$('#ea').value.trim().slice(0,300);if(a)e.amt=a;else delete e.amt;save();closeSheet();render();done('Entry saved',back)},
  entryDel(){const back=keep(),d=day(ctx.entryDay),e=ctx.entry;d.entries=d.entries.filter(x=>x.id!==e.id);save();closeSheet();render();done(e.name+' deleted',back)},
  complete(){const d=day(ui.date);if(!d.complete&&!d.entries.length)return toast('Log a food first, then mark the day complete.');d.complete=!d.complete;save();render();done(d.complete?'Day complete. It now counts in your averages and daily burn.':'Day reopened')},
  copyPrev(){
    const ks=Object.keys(S.log).filter(k=>k<ui.date&&entries(k).length).sort();if(!ks.length)return toast('No earlier day to copy. Log a food first.');
    const src=ks[ks.length-1],msg=savedMsg(ui.date,'Copied '+niceDate(src));if(sheetOpen())closeSheet();undoable(msg,()=>day(ui.date).entries.push(...cloneAll(entries(src))));
  },
  saveW(d){
    const v=num($('#'+d.src).value),k=d.date?$('#'+d.date).value:ui.date;
    if(!k)return toast('Pick a date, then tap Save.');
    if(!v)return toast('Enter a weight, then tap Save.');
    if(k>today())return toast('Pick today or an earlier day.');
    const kg=fromDisp(v);if(kg<25||kg>320)return toast(weightRange());
    // a weight saved as it was shown, such as to add body fat, is the same weigh-in, from wherever it came
    const was=d.was!==k&&d.was,before=S.weights[was||k]; // was: Edit weigh-in given another date, so it moves
    const shown=before!=null&&v===r1(toDisp(before));
    const back=keep();
    if(was){const body=S.body[was];dropWeigh(was);if(body)S.body[k]=body}
    if(was||!shown){S.weights[k]=shown?before:Math.round(kg*1000)/1000;typedWeight(k,true)}markWeighed(k);weighedBy(k);
    let bf=d.fat?num($('#'+d.fat).value):0;if(bf>0&&bf<1)bf*=100;
    const same=bf&&bodyFat(k)!=null&&r1(bodyFat(k))===r1(bf); // untouched prefilled value: keep the imported lean mass
    if(bf&&!same){if(bf<2||bf>70){const msg=savedMsg(k,'Weight saved');save();closeSheet();render();return done(msg+'. Body fat was not: enter 2 to 70%.',back)}S.body[k]={...(S.body[k]||{}),fat:Math.round(bf*10)/10};delete S.body[k].lean}
    const msg=savedMsg(k,bf&&!same?'Weight and body fat saved':'Weight saved');save();closeSheet();render();done(msg,back);
  },
  delW(d){const back=keep();dropWeigh(d.k);save();closeSheet();render();done('Weigh-in deleted',back)},
  dayKind(d){const train=d.v==='train';if((S.log[ui.date]||{}).train===train)return;
    undoable(train?'Marked as a training day':'Marked as a rest day',()=>day(ui.date).train=train)},
  seg(d){ui.seg=d.s;ui.q='';render()},
  newFood(){openFood(null,document.body.classList.contains('sheet')&&ctx.pick?'pick':null)},
  editFood(d){ctx.pick=null;const f=food(d.id);if(f.recipe)openRecipe(f);else openFood(f,null)},
  foodOk(){
    const name=$('#fn').value.trim();if(!name)return toast('Type a name, then tap Save.');
    const per=num($('#fper').value);if(per<=0)return toast('Enter how many grams the values are for, like 100.');
    const sc=id=>Math.round(num($(id).value)*1000/per)/10;
    const v={name,kcal:sc('#fk'),p:sc('#fp'),c:sc('#fc'),f:sc('#ff')};
    let f=ctx.food.id&&food(ctx.food.id);
    const newNums=f&&['kcal','p','c','f'].some(x=>Math.round(f[x]*1000/100)/10!==v[x]); // against what the sheet showed, rounded as sc rounds it
    if(!v.kcal&&(v.p||v.c||v.f))v.kcal=r0(4*v.p+4*v.c+9*v.f);
    const sl=$('#fsl').value.trim(),sg=num($('#fsg').value);v.serving=sl&&counts(sg)?{label:sl,g:sg}:null;
    const back=f?keep():null;let fixed=0;
    if(f){const renamed=f.name!==name,past=$('#fpast').value==='1';Object.assign(f,newNums?v:{name,serving:v.serving});if(isEst(f))f.src='label';if((renamed||newNums)&&past)fixed=relog(f,!newNums);if(newNums)recalcRecipes(f.id)}
    else{f=Object.assign({id:uid(),src:'manual'},v);S.foods.push(f)}
    save();if(ctx.food.ret==='pick')openAmount(f);else{closeSheet();render();if(back)done('Ingredient saved'+(fixed?' · updated '+fixed+' past entr'+(fixed>1?'ies':'y'):''),back)}
  },
  foodDel(){const f=food(ctx.food.id);closeSheet();undoable(f.name+' deleted',()=>S.foods=S.foods.filter(x=>x!==f))},
  newMeal(){openMeal(null)},
  newRecipe(){ctx.pick=null;openRecipe(null)},
  recipeOk(){
    syncMeal();const m=ctx.meal;m.name=m.name.trim();if(!m.name)return toast('Type a recipe name, then tap Save recipe.');
    m.items=m.items.filter(i=>counts(i.g));if(!m.items.length)return toast('Add an ingredient with grams, then save.');
    const r=recipeCalc(m);if(r.per.kcal>900||r.per.p+r.per.c+r.per.f>102)return toast('Cooked weight is too low. Weigh the batch again and enter grams.');
    const v={name:m.name,kcal:r1(r.per.kcal),p:r1(r.per.p),c:r1(r.per.c),f:r1(r.per.f),serving:m.portions>0?{label:'portion',g:r1(r.y/m.portions)}:null,src:'recipe',
      recipe:{items:m.items.map(i=>({foodId:i.foodId,g:i.g})),yield:m.yield>0?m.yield:0,portions:m.portions>0?m.portions:0}};
    const back=keep(),f=m.id&&food(m.id);
    // one that lost a deleted food in this save keeps that to itself: what a delete does to other recipes is not decided
    const lost=f&&f.recipe&&!f.recipe.items.every(i=>food(i.foodId));
    if(f){Object.assign(f,v);if(!lost)recalcRecipes(f.id)}else S.foods.push(Object.assign({id:uid()},v));
    save();ctx.meal=null;closeSheet();ui.seg='foods';render();done('Recipe saved · '+fmt(v.kcal)+' kcal per 100 g',back);
  },
  recipeDel(){const id=ctx.meal.id,n=ctx.meal.name;ctx.meal=null;closeSheet();undoable(n+' deleted',()=>S.foods=S.foods.filter(f=>f.id!==id))},
  fitAdd(d){
    const slot=d.slot||slotNow(),m=d.m&&S.meals.find(x=>x.id===d.m),f=!m&&food(d.f);
    const es=m?mealItems(m).map(i=>mkEntry(food(i.foodId),r1(i.g*+d.s),slot,m.name)).filter(e=>e.g>0):[fromLast(f,+d.g,slot)];
    const msg=savedMsg(ui.date,(m||f).name+' added to '+slot);if(sheetOpen())closeSheet();
    undoable(msg,()=>day(ui.date).entries.push(...es));
  },
  fitOpen(d){
    ctx.pick={mode:'log',slot:d.slot||slotNow(),tab:'recent',first:'recent',q:'',usda:[],msg:'',back:openFits};
    if(d.m)openMealLog(S.meals.find(x=>x.id===d.m),+d.s);else openAmount(food(d.f),+d.g);
  },
  editMeal(d){openMeal(S.meals.find(m=>m.id===d.id))},
  mealAdd(){syncMeal();openPicker('meal',null,'foods')},
  mealRm(d){syncMeal();const m=ctx.meal,[gone]=m.items.splice(+d.i,1);drawMeal();toast(food(gone.foodId).name+' removed',()=>{syncMeal();m.items.splice(+d.i,0,gone);drawMeal()})},
  mealOk(){
    syncMeal();const m=ctx.meal;m.name=m.name.trim();if(!m.name)return toast('Type a meal name, then tap Save meal.');
    m.items=m.items.filter(i=>counts(i.g));if(!m.items.length)return toast('Add an ingredient with grams, then save.');
    const back=keep();if(m.id)Object.assign(S.meals.find(x=>x.id===m.id),m);else S.meals.push({...m,id:uid()});
    save();ctx.meal=null;closeSheet();ui.seg='meals';render();done('Meal saved',back);
  },
  mealDel(){const id=ctx.meal.id,n=ctx.meal.name;ctx.meal=null;closeSheet();undoable(n+' deleted',()=>S.meals=S.meals.filter(x=>x.id!==id))},
  async paste(){ // one button: Health lines import straight away, log lines open the preview
    let t='';try{t=await navigator.clipboard.readText()}catch(e){}
    const hs=t?readHealth(t):[],ls=t?parseLog(t,ui.date):[];
    if(hs.length&&!ls.length){const back=keep(),r=applyHealth(hs);closeSheet();render();return done(healthMsg(r),back)}
    openPaste(ls.length?t:'');
    if(!ls.length)toast(t?'No food or Health lines on the clipboard. Copy them, then tap Paste.':'Clipboard is empty. Type or paste in the box.');
  },
  plOk(){
    const {text:txt,day:from}=ctx.paste,items=parseLog(txt,ui.date,from).filter(i=>i.kind!=='err'),hs=readHealth(txt,from);if(!items.length&&!hs.length)return toast('Nothing to add. Paste a food or Health line first.');
    const back=keep(),hr=applyHealth(hs),r=commitLog(items),ks=[...new Set(items.map(i=>i.k))];if(ks.length===1)ui.date=ks[0];
    const now=today(),msg=ks.includes(now)||hs.some(o=>o.k===now)?savedMsg(now,''):'';
    closeSheet();render();done(msg||[r.n?'Added '+r.n+' item'+(r.n>1?'s':'')+(r.nf?' · '+r.nf+' new ingredient'+(r.nf>1?'s':''):''):'',hr.n||hr.w||hr.b?healthMsg(hr):''].filter(Boolean).join(' · '),back);
  },
  async copyPrompt(){
    const p=logPrompt();
    try{await navigator.clipboard.writeText(p);toast('Prompt copied')}
    catch(e){if(!$('#pl'))openPaste('');const a=$('#pl');a.value=p;a.focus();a.select();toast('Copy the selected text')}
  },
  navAdd(){ui.date=today();render();openAdd()}, // adds to today, over whatever screen is open
  logNow(){ui.date=today();render();openPicker('log',slotNow())},
  addFood(){openMealPicker(ctx.add.slot)},
  addMeal(d){openMealPicker(d.slot)},
  foodsView(d){ui.fv=d.v;ui.q='';window.scrollTo(0,0);render()},
  carbsFat(){ui.cf=!ui.cf;render()},
  mealOpen(d){ui.meal=ui.meal===d.slot?null:d.slot;render()},
  pslot(d){ctx.pick.slot=d.s;drawPicker()},
  grp(d){ui.open=ui.open===d.key?null:d.key;render()},
  grpDel(d){const back=keep(),dd=day(ui.date),gone=loggings(dd.entries).find(l=>l.some(e=>e.id===d.id));dd.entries=dd.entries.filter(e=>!gone.includes(e));save();render();done(gone[0].group+' removed',back)},
  weigh(d){openWeigh(d.k)},
  wAll(){ui.wAll=!ui.wAll;render()},
});
