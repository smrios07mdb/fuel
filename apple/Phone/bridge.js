'use strict';
/* Runs before the page, only inside the iPhone app. The page finds window.fuelFiles and keeps its data through it,
   with the same three calls as browser storage. Each call waits for the phone's answer, so a failed write is known
   at once: window.prompt is the one call into the app that a page can wait on. */
(()=>{
  const ask=(op,more)=>window.prompt(JSON.stringify({fuel:op,...more}));
  const file=(op,key,more)=>{
    const reply=JSON.parse(ask(op,{key,...more})); // no answer at all reads as null
    if(!reply||!reply.ok)throw new Error('the phone could not '+op+' '+key);
    return reply;
  };
  // the page's own test for data it can open. Only such a file is worth keeping as the previous one
  const readable=text=>{try{return Array.isArray(JSON.parse(text).foods)}catch(e){return false}};
  let good=false;
  window.fuelFiles={
    getItem(key){const {value=null}=file('get',key);if(key==='fuel.v1')good=readable(value);return value},
    setItem(key,value){const data=key==='fuel.v1';file('set',key,{value:String(value),keepPrevious:data&&good});if(data)good=true},
    removeItem(key){file('remove',key)},
  };
  /* the watch (docs/watch-sync.md): the entries that wait in the phone's inbox file, the ids the page has saved, and
     the pack for the watch */
  const sync=(op,more)=>{
    const reply=JSON.parse(ask(op,more));
    if(!reply||!reply.ok)throw new Error('the phone could not do '+op);
    return reply;
  };
  window.fuelWatch={
    waiting:()=>sync('waiting').entries,
    added(ids){sync('added',{ids})},
    // the app adds Sleep, Ready and Load to it. scores: false while Apple Health is not connected, and then it leaves them out
    pack(text,scores){sync('pack',{pack:text,scores:!!scores})},
    // he erased all data: the app also clears its own records of why ATP was what it was, which the page cannot reach
    erased(){sync('erased')},
  };
  /* Apple Health (apple/Phone/Health). A read or a write takes a while, so these only start it: the app answers later
     by calling window.fuelHealthRead or window.fuelHealthWritten. The scores come the same way, to window.fuelScores,
     and window.fuelScoresChanged says that there are newer readings to work them out from. One day of Today
     comes to window.fuelBody, its week view ('week', 'month' or 'half') to window.fuelBodyWeek, one health
     reading of a day (the id of its tile) to window.fuelBodyReading, what moved it (also of Sleep, whose id
     is "sleep") to window.fuelBodyMoved, a day's Load page to window.fuelBodyLoad, one
     workout of a day (when it began, in milliseconds, and its name in Health) to window.fuelBodyWorkout, and a day's
     Sleep page to window.fuelBodySleep */
  window.fuelHealth={
    read(since){sync('health',{since})},
    kinds(since){sync('healthKinds',{since})},
    write(what){sync('healthWrite',{write:what})},
    // {at, reached, updating, nothing}: when the body readings were last read, also in the background, the day a first read
    // has come to, and true while they are read again after an update, with nothing when Health gave none. null before the first one
    last:()=>sync('healthLast').read||null,
    scores(){sync('scores')},
    body(day){sync('body',{day})},
    bodyWeek(span){sync('bodyWeek',{span})},
    bodyReading(id,day){sync('bodyReading',{id,day})},
    bodyMoved(id,day){sync('bodyMoved',{id,day})},
    bodyLoad(day){sync('bodyLoad',{day})},
    bodyWorkout(day,start,name){sync('bodyWorkout',{day,start,name})},
    bodySleep(day){sync('bodySleep',{day})},
    // body age of this week comes to window.fuelBodyAge. bodyAgeLevel sets its level from a Whoop Age and a day of its
    // week, and the app then calls window.fuelBodyAgeLevel, where the page saves it (docs/body.md, "Body age")
    bodyAge(){sync('bodyAge')},
    // asks Apple Health for the birth date, and answers at window.fuelBodyAge
    bodyBirth(){sync('bodyBirth')},
    bodyAgeLevel(age,day){sync('bodyAgeLevel',{age,day})},
    // Apple's scores, typed on the watch: {count, compared, off, first, last}. The app keeps them, not the page.
    // shareApple opens the share sheet with the file, and the app then calls window.fuelAppleShared
    apple:()=>sync('appleScores').saved,
    shareApple(){sync('appleShare')},
  };
  /* the daily copy of the backup file in iCloud Drive (apple/Phone/CloudDrive.swift). check and copy only start: the
     app answers by calling window.fuelCloudStatus with {day, uploaded, waiting, problem, fewer, kept}. As mTOR leaves
     the screen, the app calls window.fuelClosing, and the page sends the copy if it may have changed */
  window.fuelCloud={
    // the day of the newest uploaded copy, as last seen. null before the first one
    last:()=>sync('cloudLast').uploaded||null,
    check(){sync('cloudCheck')},
    copy(day,text){sync('cloudCopy',{day,text})},
  };
  /* the web view refuses the page's screen lock, so the app keeps the screen on for it. Same calls as the browser's */
  Object.defineProperty(navigator,'wakeLock',{value:{async request(){
    ask('awake',{on:true});
    return {addEventListener(){},async release(){ask('awake',{on:false})}};
  }}});
})();
