"use strict";
// TORN shared, read-only activity scheduling. All persisted dates are UTC ms.
const tornActivityScheduler=(()=>{
  const H=3600000,D=24*H, W=7*D;
  const defaults={preferred:3,recommended:4,restrict:5,prewar:3,travel:"standard",rehabMinutes:30,rehabSessions:1,sharedBudget:false,warReserve:0,rehabReserve:0,view:"agenda",activityPriority:"balanced",minimumTripValue:0,minimumTripChance:0,xanaxDelayMinutes:5};
  // No-book one-way durations in minutes: official Travel table,
  // https://wiki.torn.com/wiki/Traveling (reviewed 2026-11-30).
  const routeRows=[
    ["Mexico",24,17,12,7,6500],["Cayman Islands",33,23,17,10,10000],["Canada",39,27,19,12,9000],
    ["Hawaii",127,89,63,38,11000],["United Kingdom",151,106,75,45,18000],["Argentina",158,111,79,47,21000],
    ["Switzerland",166,116,83,50,27000],["Japan",213,149,107,64,32000],["China",229,160,114,69,35000],
    ["United Arab Emirates",257,180,128,77,32000],["South Africa",282,197,141,85,40000]
  ];
  const travelModes=["standard","airstrip","wlt","business"];
  const travelTimes={standard:166,airstrip:116,wlt:83,business:50};
  function travelRoute(destination,mode){
    if(typeof destination!=="string"||!travelModes.includes(mode))return null;
    const name=destination.trim().toLowerCase(),aliases={uk:"united kingdom","great britain":"united kingdom",uae:"united arab emirates"};
    const row=routeRows.find(r=>r[0].toLowerCase()===(Object.hasOwn(aliases,name)?aliases[name]:name));
    if(!row)return null;
    const minutes=row[1+travelModes.indexOf(mode)];
    return {destination:row[0],minutes,standardFare:row[5],mode,estimated:true};
  }
  // A fit is timing-only, never proof of travel eligibility or profit.
  // 3% flight allowance, two display minutes, existing scheduling margin.
  function travelOpportunities(now,deadline,s=settings()){
    if(!Number.isFinite(now)||!Number.isFinite(deadline)||deadline<=now||!Number.isFinite(s.rehabMinutes)||s.rehabMinutes<15||s.rehabMinutes>180)return [];
    return routeRows.map(row=>{
      const route=travelRoute(row[0],s.travel);if(!route)return null;
      const duration=(Math.ceil(2*route.minutes*1.03)+s.rehabMinutes)*60000;
      return {...route,duration,returnBy:now+duration,slack:deadline-now-duration};
    }).filter(x=>x&&x.slack>=0).sort((a,b)=>a.duration-b.duration);
  }
  // Ordinary shopping uses a two-minute stop instead of the rehab allowance.
  // Timing only; no claim of eligibility, capacity, fare or arrival stock.
  function merchandiseOpportunities(now,deadline,s=settings()){
    if(!Number.isFinite(now)||!(deadline>now))return [];
    return routeRows.map(row=>{
      const route=travelRoute(row[0],s.travel);if(!route)return null;
      const duration=(Math.ceil(2*route.minutes*1.03)+2)*60000;
      return {...route,duration,returnBy:now+duration,slack:deadline-now-duration};
    }).filter(x=>x&&x.slack>=0).sort((a,b)=>a.duration-b.duration);
  }
  const kinds={training:"Training",rehab:"Rehab",travel:"Travel",war:"War",chain:"Chain",oc:"Organized crime",racing:"Racing",education:"Education",event:"Event",personal:"Personal",health:"Health",collection:"Collection"};
  const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const owner=()=>String(tornGuideApi.state.identity?.id??"guest");
  const key=(name)=>"torn-city-guide:activity-"+name+":"+owner();
  const read=(name,fallback)=>{try{return JSON.parse(localStorage.getItem(key(name)))??fallback;}catch{return fallback;}};
  const journalHeld=()=>typeof tornTrainingRecovery!=="undefined"&&tornTrainingRecovery.journalHeld(localStorage,owner());
  const write=(name,value)=>{if(journalHeld())return false;try{if(typeof tornAccountStorage!=="undefined")tornAccountStorage.trackedWrite(localStorage,owner(),key(name),JSON.stringify(value));else localStorage.setItem(key(name),JSON.stringify(value));return true;}catch{return false;}};
  const bounded=(n,lo,hi,fallback)=>n!=null&&Number.isFinite(Number(n))?Math.max(lo,Math.min(hi,Number(n))):fallback;
  function settings(){
    const s=read("settings",{}),p=3,r=bounded(s.recommended,p,9,Math.max(p,defaults.recommended));
    return {...defaults,preferred:p,recommended:r,restrict:bounded(s.restrict,r,9,Math.max(r,defaults.restrict)),prewar:bounded(s.prewar,0,9,defaults.prewar),
      travel:Object.hasOwn(travelTimes,s.travel)?s.travel:defaults.travel,rehabMinutes:bounded(s.rehabMinutes,15,180,30),rehabSessions:Math.round(bounded(s.rehabSessions,1,100,1)),
      sharedBudget:s.sharedBudget===true,warReserve:bounded(s.warReserve,0,1e12,0),rehabReserve:bounded(s.rehabReserve,0,1e12,0),view:["agenda","timeline","week","month"].includes(s.view)?s.view:"agenda",
      activityPriority:["balanced","travel","racing"].includes(s.activityPriority)?s.activityPriority:defaults.activityPriority,
      minimumTripValue:Math.round(bounded(s.minimumTripValue,0,1e12,0)),minimumTripChance:Math.round(bounded(s.minimumTripChance,0,100,0)),
      xanaxDelayMinutes:Math.round(bounded(s.xanaxDelayMinutes,0,15,defaults.xanaxDelayMinutes))};
  }
  function events(){
    const list=read("events",[]);
    return Array.isArray(list)?list.filter(e=>typeof e.id==="string"&&Object.hasOwn(kinds,e.kind)&&typeof e.title==="string"&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>e.start).slice(0,300):[];
  }
  // Budget/display filters are never a safe basis for replacing a stored list.
  function listForWrite(name,section){
    try{
      const value=localStorage.getItem(key(name))??"[]";
      if(typeof tornAccountStorage!=="undefined")tornAccountStorage.validRecords([{section,value}],owner());
      const list=JSON.parse(value);
      return Array.isArray(list)?list:null;
    }catch{return null;}
  }
  function saveEvent(e){
    const saved=listForWrite("events","calendar-events");
    if(!saved)return false;
    const list=saved.filter(x=>x.id!==e.id);
    if(!Object.hasOwn(kinds,e.kind)||!e.title.trim()||!Number.isFinite(e.start)||!Number.isFinite(e.end)||e.end<=e.start||list.length>=300)return false;
    list.push({...e,title:e.title.trim().slice(0,100),blocking:e.blocking===true,source:"manual"});
    return write("events",list);
  }
  function removeEvent(id){
    const list=listForWrite("events","calendar-events");
    return !!list&&write("events",list.filter(e=>e.id!==id));
  }
  const time=at=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(at,false,true);
  const shortTime=at=>new Date(at).toISOString().slice(11,16);
  function warWindow(war,warSettings,now=Date.now()){
    if(!war||!Number.isFinite(war.start)||war.start<=0||war.end>0&&war.end<=now||warSettings.mode==="off")return null;
    const cd=(420+bounded(warSettings.adjustment,-120,120,60))*60000;
    const buffer=bounded(warSettings.lead,0,120,120)*60000,clear=war.start-buffer,cutoff=clear-4*cd;
    return {...war,cd,buffer,clear,cutoff,phase:now>=war.start?"active":now>=cutoff?"stacking":"upcoming"};
  }
  // Reserve the daily energy refill on TCT dates touched by combat,
  // not merely on the earlier stacking date. Unknown end is conservative.
  function warRefillReserved(war,at){
    if(!war||!Number.isFinite(war.start)||!Number.isFinite(at))return false;
    const day=Math.floor(at/D)*D;
    return day+D>war.start&&(!Number.isFinite(war.end)||war.end<=war.start||day<war.end);
  }
  // A shared, pure projection for Energy and Calendar. Held Energy is not
  // evidence of how many Xanax were taken. Only future doses are forecast.
  function warPreparation(war,live,held,avoidDrugs=false,now=Date.now()){
    if(!war)return null;
    const first=war.cutoff,interval=war.cd,desiredClear=war.clear;
    const base={first,due:null,doses:[],clearAt:null,energy:null,remaining:null,projectedEnergy:null,phase:war.phase,bufferReduced:false};
    if(now>=war.start)return {...base,phase:"active",label:"War active · reserve Energy for faction combat"};
    if(now<first)return {...base,due:first,remaining:4,projectedEnergy:1000,clearAt:desiredClear,label:"Training until stacking deadline",tentative:true,doses:Array.from({length:4},(_,i)=>({at:first+i*interval,energy:null,stage:i+1,totalStages:4}))};
    if(!live||!Number.isFinite(live.energy)||live.energy<0||!Number.isFinite(live.drug)||live.drug<0)
      return {...base,phase:"stacking",label:"Refresh to verify Energy and drug cooldown"};
    const energy=Math.min(1000,live.energy),remaining=Math.ceil((1000-energy)/250),ready=now+live.drug*1000;
    const known={...base,phase:"stacking",energy,remaining,completedStages:4-remaining,totalStages:4,projectedEnergy:energy,clearAt:ready};
    if(!remaining)return {...known,due:live.drug>0?ready:war.start,label:ready>war.start?"Hold 1,000 E · cooldown may extend into war":live.drug>0?"Hold 1,000 E · drug cooldown":"Hold 1,000 E for war",bufferReduced:ready>desiredClear};
    if(avoidDrugs)return {...known,due:war.start,label:"Preserve Energy · drug use excluded by Focus or addiction restrictions"};
    if(!Number.isFinite(held)||held<0)return {...known,label:"Refresh to verify Xanax inventory"};
    const fit=Math.max(0,Math.floor((war.start-ready)/interval)),count=Math.min(remaining,Math.floor(held),fit);
    if(!count)return {...known,due:war.start,label:held===0?"No Xanax on hand · preserve Energy for war":"Preserve Energy · another dose cannot clear before war"};
    // During stacking, prioritize the earliest safe cooldown slot, not the latest feasible slot.
    const due=ready,clearAt=due+count*interval,projectedEnergy=Math.min(1000,energy+count*250),bufferReduced=clearAt>desiredClear;
    return {...known,due,clearAt,projectedEnergy,bufferReduced,doses:Array.from({length:count},(_,i)=>({at:due+i*interval,energy:Math.min(1000,energy+(i+1)*250),stage:4-remaining+i+1,totalStages:4})),
      label:(due>now+1000?"Wait, then ":"")+"Take Xanax · "+(5-remaining)+" of 4"+(count<remaining?" · "+count+" of "+remaining+" remaining doses fit":"")+(bufferReduced?" · clearance buffer reduced":"")};
  }
  function addictionSnapshot(now=Date.now(),s=settings(),war=null){
    const st=tornGuideApi.state,icons=st.data?.icons?.icons;
    const fresh=!!icons&&activityFresh("icons",now,15*60000);
    const texts=fresh?Object.values(icons).map(x=>typeof x==="string"?x:[x?.title,x?.name,x?.description,x?.text].filter(Boolean).join(" ")):[];
    return {...addiction(fresh,texts,s,war),fresh};
  }
  function addiction(iconFresh,iconTexts,s=settings(),war=null){
    const relevant=iconTexts.filter(x=>/addict/i.test(x));
    const values=relevant.map(x=>x.match(/(?:reduced by|reduction of|[-−])\s*(\d+(?:\.\d+)?)\s*%/i)?.[1]).filter(x=>x!=null).map(Number);
    const penalty=!iconFresh||relevant.length&&!values.length?null:values.length?Math.max(...values):0;
    const prewar=war&&war.phase!=="active"&&penalty!=null&&penalty>=3&&penalty>s.prewar;
    const level=penalty==null?"unknown":penalty>=s.restrict?"restricted":penalty>=Math.max(3,s.recommended)||prewar?"recommended":penalty>=3?"preferred":"normal";
    return {penalty,level,prewar:!!prewar,blockDrugs:level==="restricted"};
  }
  function budget(remaining,s,war,health){
    const warReserve=s.sharedBudget&&war?s.warReserve:0,rehabReserve=s.sharedBudget&&health&&health.penalty>=3&&["preferred","recommended","restricted"].includes(health.level)?Math.max(s.rehabReserve,rehabEstimate(s,health)):0;
    return {remaining,warReserve,rehabReserve,training:remaining==null?null:Math.max(0,remaining-warReserve-rehabReserve),shortfall:remaining!=null&&warReserve+rehabReserve>remaining};
  }
  // Historical payment amounts are estimates, not measured current AP.
  // Keep payment sources separate; never sum potentially duplicate logs
  // or book a forecast as spending. Settings remain the minimum session
  // assumption. Use the same estimate for reserve and proposed trip.
  function rehabCostEstimate(s,health=null,now=Date.now()){
    const fare=s.travel==="standard"?54000:0,minimum=s.rehabSessions;
    const logs=typeof tornLogGuide!=="undefined"?tornLogGuide.rehabHistory(now):[];
    const snapshot=rehabSnapshot(now);
    const confirmed=spendLedger(now).filter(e=>e.kind==="rehab"&&e.source==="API counter delta"&&e.cost>0).sort((a,b)=>b.at-a.at).slice(0,5);
    const median=values=>{const a=[...values].sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:null;};
    const average=snapshot?.count>0&&snapshot.cost>0?snapshot.cost/snapshot.count:null;
    let count=minimum,fee=250000,rehabCost,source="Configured sessions × standard fee",samples=0,last=null;
    if(logs.length){
      // Recent payment sizes are a proxy for a visit, not a full visit
      // reconstruction. Avoid claiming a relation between reduction % and
      // the current battle-stat penalty.
      count=Math.max(minimum,median(logs.map(e=>e.count)));
      fee=median(logs.map(e=>e.cost/e.count));
      samples=logs.length;last=logs[0];source="Recent rehab log payments";
    }else if(average!==null&&average>=200000&&average<=250000){
      fee=average;source="API lifetime average fee × configured sessions";
    }
    rehabCost=Math.ceil(count*fee);
    if(!logs.length&&confirmed.length){
      rehabCost=Math.max(rehabCost,median(confirmed.map(e=>e.cost)));
      samples=confirmed.length;source="Recent confirmed API rehab costs (at least configured estimate)";
    }
    return {cost:rehabCost+fare,rehabCost,fare,count:logs.length?count:confirmed.length?null:count,source,samples,last,penalty:Number.isFinite(health?.penalty)?health.penalty:null,lifetimeCount:snapshot?.count??null};
  }
  function rehabEstimate(s,health=null,now=Date.now()){return rehabCostEstimate(s,health,now).cost;}
  function rehabDuration(s){return (Math.ceil(2*travelTimes[s.travel]*1.03)+s.rehabMinutes)*60000;}
  function limits({war,manual=events(),now=Date.now(),extra=[]}={}){
    const reservations=[...manual,...extra].filter(e=>e.blocking&&e.end>now).map(e=>({...e}));
    if(war)reservations.push({id:"war-reservation",title:"War preparation / active war",kind:"war",start:war.cutoff,end:war.end>now?war.end:Infinity,blocking:true});
    const next=reservations.sort((a,b)=>a.start-b.start).find(e=>e.end>now&&e.start<now+W);
    return {deadline:next?Math.max(now,next.start):null,blocked:!!next&&next.start<=now,reason:next?.title??null,reservations};
  }
  function conflicts(rows,deadline,now=Date.now(),drugClear=true,xanaxMs=8*H){
    if(deadline==null)return false;
    return rows.some(({step,done,due})=>!done&&(!Number.isFinite(due)||due>=deadline||
      drugClear&&["xanax","ecstasy"].includes(step.type)&&Math.max(due,now)+(step.type==="xanax"?xanaxMs:Math.max(4*H,(step.after?.drug??0)*1000))>deadline));
  }
  function rehabWindow({now=Date.now(),health,war,manual=events(),actions=[],drugReady=null,s=settings(),travelAvailable=false}={}){
    if(!health||!Number.isFinite(health.penalty)||health.penalty<3||!["preferred","recommended","restricted"].includes(health.level)||!travelAvailable||war&&war.phase!=="upcoming")return null;
    const duration=rehabDuration(s),end=Math.min(now+W,war?.cutoff??Infinity),estimate=rehabCostEstimate(s,health,now);
    const busy=manual.filter(x=>x.blocking&&x.end>now);
    const fits=(start,finish)=>finish<=end&&!busy.some(x=>start<x.end&&finish>x.start);
    const times=[now,...new Set(actions.filter(x=>Number.isFinite(x)&&x>=now&&x<end))].sort((a,b)=>a-b);
    if(Number.isFinite(drugReady)&&drugReady>now)times.push(drugReady);
    times.sort((a,b)=>a-b);
    const unique=[...new Set(times)];
    for(let i=0;i<unique.length;i++){
      const start=unique[i]+(actions.some(at=>Math.abs(at-unique[i])<1000)?60000:0),finish=start+duration,next=unique[i+1]??end;
      if(finish<=next&&fits(start,finish))return {start,end:finish,duration,cost:estimate.cost,estimate,type:s.travel,source:"proposal",overlapsCooldown:Number.isFinite(drugReady)&&finish<=drugReady};
    }
    // Critical rehab may require pausing training rather than fitting a gap.
    if(health.level==="restricted"&&fits(now,now+duration))return {start:now,end:now+duration,duration,cost:estimate.cost,estimate,type:s.travel,source:"proposal",requiresPause:true};
    return null;
  }
  // Rehab confirmation uses fresh cumulative counters, never a happiness
  // change or natural addiction decay. All expenses are locally scoped.
  function activityFresh(key,now,age){const at=Number(tornGuideApi.state.fetchedAt?.[key]||0);return at>0&&at<=now+1000&&now-at<=age&&!tornGuideApi.state.errors?.[key];}
  function rehabSnapshot(now=Date.now()){
    if(!activityFresh("rehabStats",now,30*60000))return null;
    const root=tornGuideApi.state.data?.rehabStats?.personalstats;
    let count=null,cost=null;
    const num=x=>x!=null&&Number.isFinite(Number(x))&&Number(x)>=0?Number(x):null;
    const visit=(x,depth=0)=>{
      if(!x||typeof x!=="object"||depth>7)return;
      if(x.name==="rehabs")count=num(x.value);
      if(x.name==="rehabcost")cost=num(x.value);
      if(Object.hasOwn(x,"rehabs"))count=num(x.rehabs);
      if(Object.hasOwn(x,"rehabcost"))cost=num(x.rehabcost);
      const rehab=x.rehabilitations??x.rehabilitation;
      if(rehab&&typeof rehab==="object"){
        count=num(rehab.amount??rehab.count)??count;
        cost=num(rehab.fees??rehab.cost)??cost;
      }
      for(const y of Object.values(x))if(typeof y==="object")visit(y,depth+1);
    };
    visit(root);
    return count===null?null:{count,cost,at:Number(tornGuideApi.state.fetchedAt.rehabStats)};
  }
  function spendLedger(now=Date.now()){
    const list=read("spend-ledger",[]);
    return Array.isArray(list)?list.filter(e=>typeof e.id==="string"&&["war","rehab"].includes(e.kind)&&Number.isFinite(e.at)&&e.at<=now+1000&&e.at>now-90*D&&Number.isFinite(e.cost)&&e.cost>=0):[];
  }
  function recordSpend(e){
    if(!["war","rehab"].includes(e.kind)||!Number.isFinite(e.at)||e.at>Date.now()+1000||!Number.isFinite(e.cost)||e.cost<0)return false;
    const list=listForWrite("spend-ledger","activity-spend");
    if(!list||journalHeld())return false;
    const prior=list.find(x=>x.id===e.id);
    if(prior)return prior.kind===e.kind&&prior.cost===e.cost&&prior.source===e.source&&prior.at===e.at;
    if(list.length>=500)return false;
    const next=[...list,e];
    try{
      if(typeof tornAccountStorage!=="undefined")tornAccountStorage.validRecords([{section:"activity-spend",value:JSON.stringify(next)}],owner());
    }catch{return false;}
    return write("spend-ledger",next);
  }
  function weeklySpend(now=Date.now()){return spendLedger(now).filter(e=>e.at>now-W).reduce((a,e)=>a+e.cost,0);}
  function reconcileRehab(now=Date.now()){
    if(journalHeld()||typeof tornTrainingRecovery!=="undefined"&&tornTrainingRecovery.held(localStorage,owner()))return null;
    const st=tornGuideApi.state,cur=rehabSnapshot(now),profileAt=Number(st.fetchedAt?.profile||0);
    if(!cur||!activityFresh("profile",now,15*60000)||st.cachedSources?.rehabStats||st.cachedSources?.profile||cur.at>now||profileAt>now)return null;
    const raw=st.data?.profile,status=String((raw?.profile??raw)?.status?.state??"").toLowerCase();
    if(!["okay","ok"].includes(status))return null;
    const list=listForWrite("events","calendar-events");
    if(!list)return null;
    // Early rehabilitation is possible; require newer counter AND home
    // evidence, never release a reservation solely because time has passed.
    const eligible=list.filter(e=>e.kind==="rehab"&&!e.completedAt&&!e.recoveryReview&&e.rehabBaseline&&
      cur.at>e.rehabBaseline.at&&cur.count>e.rehabBaseline.count&&
      (e.start<=now&&cur.at>=e.start&&profileAt>=e.start||
       cur.at<e.start&&profileAt>=cur.at-60000&&profileAt>e.rehabBaseline.at&&now<e.end));
    if(eligible.length!==1)return null;
    const e=eligible[0],base=e.rehabBaseline,early=cur.at<e.start;
    // Reject overlapping counter intervals, including held recovery rows.
    if(early&&(railLiveTravel(st,now)?.rows.length||list.some(x=>x!==e&&x.kind==="rehab"&&x.rehabBaseline&&x.rehabBaseline.at<cur.at&&
      (x.completedAt?x.completedAt>=base.at:x.rehabBaseline.count<cur.count))||
      !Number.isSafeInteger(base.at)||base.at<=0||base.at>now||!Number.isSafeInteger(base.count)||!Number.isSafeInteger(cur.count)||
      base.cost!=null&&cur.cost!=null&&cur.cost<base.cost))return null;
    const cost=cur.cost!=null&&base.cost!=null&&cur.cost>=base.cost?cur.cost-base.cost:null;
    if(cost!=null&&!recordSpend({id:"rehab-"+e.id,kind:"rehab",at:Math.min(now,cur.at),cost,source:"API counter delta"}))return null;
    if(early)e.start=cur.at; // observed completion marker, not inferred flight start
    e.completedAt=now;e.blocking=false;e.end=Math.max(e.start+1,now);e.rehabCost=cost;
    if(!write("events",list))return null;
    return {event:e,cost,count:cur.count-base.count};
  }
  // Verified v2 schemas: https://www.torn.com/swagger/openapi.json
  const absolute=v=>{if(v==null)return null;const n=Number(v);return Number.isFinite(n)&&n>=1e9?(n>=1e12?n:n*1000):null;};
  function externalEvents(now=Date.now()){
    const st=tornGuideApi.state,rows=[];
    const chainKey=activityFresh("factionChain",now,5*60000)?"factionChain":activityFresh("bars",now,5*60000)?"bars":null;
    if(chainKey){
      const chain=chainKey==="bars"?st.data?.bars?.bars?.chain:st.data?.factionChain?.chain;
      const stamp=Number(st.fetchedAt[chainKey]),deadline=stamp+Number(chain?.timeout)*1000;
      const cooldown=chain?.cooldown,timeout=chain?.timeout;
      // The next-hit timeout is NOT a cooldown. Never infer cooldown
      // duration from hit count, or treat contradictory active data as CD.
      if(Number.isSafeInteger(cooldown)&&cooldown>0&&(timeout===0||timeout==null)&&Number.isSafeInteger(stamp+cooldown*1000)&&stamp+cooldown*1000>now)
        rows.push({id:"chain-cooldown",kind:"chain",title:"Chain cooldown",start:now,end:stamp+cooldown*1000,source:"API · chain cooldown",detail:"Remaining cooldown from snapshot; original start unknown",blocking:false,railBar:true,railColor:"chain"});
      else if(Number(chain?.current)>0&&Number(chain?.timeout)>0&&deadline>now)
        rows.push({id:"chain-"+(chain.id??"current"),kind:"chain",title:"Active chain · "+chain.current+"/"+chain.max+" hits",start:now,end:deadline,source:"API · next-hit deadline",detail:"Not a predicted chain end",blocking:false,railAgendaOnly:true});
    }
    if(activityFresh("races",now,30*60000)){
      const races=st.data?.races?.races;
      if(Array.isArray(races))for(const race of races){
        const start=absolute(race.schedule?.start),end=absolute(race.schedule?.end);
        if(start===null||!["open","in_progress"].includes(race.status)||race.status==="open"&&start<now||end!=null&&end<now)continue;
        rows.push({id:"race-"+race.id,kind:"racing",title:race.title||"Race "+race.id,start,end:end>start?end:Math.max(start,now),source:"API · "+race.status,detail:end?"":"End not supplied",blocking:false});
      }
    }
    if(activityFresh("calendarCatalog",now,24*H)){
      const calendar=st.data?.calendarCatalog?.calendar,slot=activityFresh("calendar",now,24*H)?st.data?.calendar?.calendar?.start_time:null;
      const clock=typeof slot==="string"&&slot.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*TCT)?$/i);
      const minutes=clock?Number(clock[1])*60+Number(clock[2]):null;
      const entries=[...(Array.isArray(calendar?.events)?calendar.events:[]),...(Array.isArray(calendar?.competitions)?calendar.competitions:[])];
      for(const [i,e] of entries.entries()){
        let start=absolute(e.start),end=absolute(e.end),personal=false;
        if(start===null||end===null||end<=start||typeof e.title!=="string")continue;
        const earliest=absolute(e.earliest_start),latest=absolute(e.latest_end);
        if(e.fixed_start_time===false&&minutes!==null&&minutes>=0&&minutes<1440&&earliest!==null&&latest!==null){
          const adjusted=Math.floor(earliest/D)*D+minutes*60000,finish=adjusted+(end-start);
          if(adjusted>=earliest&&finish<=latest){start=adjusted;end=finish;personal=true;}
        }
        if(end<now)continue;
        rows.push({id:"season-"+i+"-"+start,kind:"event",title:e.title,start,end,source:e.fixed_start_time===true?"Torn Calendar API":personal?"Torn Calendar · personal TCT slot":"Torn Calendar · verify personal slot",detail:e.fixed_start_time===true||personal?"":slot?"Personal slot: "+slot:"Personal slot unavailable",blocking:false});
      }
    }
    return rows;
  }
  function warAttackSummary(war,now=Date.now()){
    if(!war||war.phase!=="active"||!activityFresh("warAttacks",now,10*60000))return null;
    const attacks=tornGuideApi.state.data?.warAttacks?.attacks,ownerId=Number(tornGuideApi.state.identity?.id);
    if(!Array.isArray(attacks)||!ownerId)return null;
    const own=attacks.filter(a=>Number(a.attacker?.id)===ownerId&&absolute(a.started)>=war.start&&a.is_ranked_war===true);
    return {attacks:own.length,respect:own.reduce((n,a)=>n+(Number(a.respect_gain)||0),0),at:Number(tornGuideApi.state.fetchedAt.warAttacks),limited:attacks.length>=100||!!tornGuideApi.state.data.warAttacks?._metadata?.links?.next};
  }
  function apiEvents(now=Date.now()){
    if(typeof tornTctClock==="undefined")return [];
    const map={point:"collection",addiction:"health",company:"collection",companyStar:"collection",bank:"collection",flight:"travel",education:"education",virus:"event",oc:"oc",raid:"war",drug:"health",booster:"health",medical:"health"};
    return tornTctClock.entries().filter(x=>map[x.id]&&Number.isFinite(x.at)&&x.at>=now).map(x=>({id:"api-"+x.id,kind:map[x.id],title:x.id==="raid"&&x.fighting?"Raid war ends":x.title,start:x.at,end:x.at,source:x.note?.includes("API")||x.note?.includes("cached")?"API":"Timer estimate",detail:x.note?.replace("From cached user/","From user/").replace("Last API snapshot; timer counts down locally","Timer counts down locally"),blocking:false}));
  }
  function schedule({now=Date.now(),war=null,preparation=null,health=null,rehab=null,training=[],manual=events(),limit=null}={}){
    const list=[...manual.filter(x=>x.end>=now).map(x=>x.recoveryReview?{...x,detail:"Restored reservation · review manually; remove and recreate if still needed"}:x),...apiEvents(now),...externalEvents(now)];
    if(war){
      if(war.phase!=="active"){
        if(war.cutoff>=now)list.push({id:"war-cutoff",kind:"war",title:"Training cutoff / stack begins",start:war.cutoff,end:war.cutoff,stale:!!war.stale,source:war.stale?"Last known calculated deadline · refresh to verify":"Calculated deadline"});
        const prep=preparation??warPreparation(war,null,null,false,now);
        for(const [i,dose] of (prep?.doses??[]).entries()){
          if(dose.at>=now)list.push({id:"war-dose-"+((dose.stage??(Number.isInteger(prep.remaining)?4-prep.remaining+i+1:i+1))-1),kind:"war",title:"War stack · Xanax "+(dose.stage??(Number.isInteger(prep.remaining)?4-prep.remaining+i+1:i+1))+" of "+(dose.totalStages??4),start:dose.at,end:dose.at,stale:!!war.stale||!!prep.unverified,drugCooldownSeconds:!war.stale&&!prep.unverified&&Number.isFinite(war.cd)&&war.cd>0?war.cd/1000:null,source:prep.unverified?"Tentative · refresh to verify":prep.tentative?"Tentative":"Projected from account state",detail:dose.energy==null?"":dose.energy+" E projected"});
        }
        if(prep?.clearAt!=null&&prep.clearAt>=now&&prep.clearAt<=war.start)
          list.push({id:"war-clear",kind:"war",title:"Projected drug cooldown clear",start:prep.clearAt,end:prep.clearAt,stale:!!war.stale||!!prep.unverified,source:prep.unverified?"Tentative target · refresh to verify":prep.tentative?"Target":prep.bufferReduced?"Estimated · clearance buffer reduced":"Estimated"});
        if(!prep?.tentative&&!prep?.doses?.length&&prep?.label)list.push({id:"war-status",kind:"war",title:prep.label,start:now,end:now,source:"Current preparation status"});
      }
      if(war.source!=="Manual Calendar war")list.push({id:"war-start",kind:"war",title:war.phase==="active"?"Ranked war active":"Ranked war begins",stale:!!war.stale,start:war.start,end:war.end>now?war.end:war.start,source:war.source??"Faction API"});
    }
    if(rehab){
      const flightMinutes=travelTimes[rehab.type],roundTrip=Number.isFinite(flightMinutes)?Math.ceil(2*flightMinutes*1.03):null;
      // Two minutes on the displayed itinerary, not advice to wait abroad.
      // Preserve the full configured scheduling reservation and flight
      // allowance; any unused visit allowance is a margin after return.
      const arrival=roundTrip!==null?rehab.start+Math.ceil(roundTrip/2)*60000:null;
      const inbound=roundTrip!==null?Math.floor(roundTrip/2)*60000:null;
      const returnStart=arrival!==null?Math.min(arrival+120000,rehab.end-inbound):null;
      const tripEnd=returnStart!==null?returnStart+inbound:null;
      const itinerary=arrival!==null&&arrival<returnStart&&returnStart<tripEnd&&tripEnd<=rehab.end;
      list.push({id:"rehab-proposal",kind:"rehab",title:"Switzerland rehab",start:rehab.start,end:rehab.end,
        arrival:itinerary?arrival:null,returnStart:itinerary?returnStart:null,tripEnd:itinerary?tripEnd:null,
        estimate:rehab.estimate,source:"Proposal · not booked",detail:"Estimated $"+rehab.cost.toLocaleString("en-US")+
        (itinerary&&tripEnd<rehab.end?" · estimated return "+time(tripEnd)+" · reserved until "+time(rehab.end):"")});
    }
    for(const x of training)if(x.start>=now-60000&&(limit==null||x.start<limit))list.push(x);
    return list.sort((a,b)=>a.start-b.start||(a.kind==="training"&&b.kind==="training"&&Number.isInteger(a.sequence)&&Number.isInteger(b.sequence)?a.sequence-b.sequence:0));
  }
  const dateLabel=at=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).day(at);
  function renderAgenda(list){
    let day="";
    return '<div class="activity-agenda">'+list.map(e=>{
      const date=dateLabel(e.start),heading=date===day?"":'<h4>'+esc(date)+' · TCT</h4>';day=date;
      return heading+'<div class="activity-event activity-'+esc(e.kind)+'"><time>'+shortTime(e.start)+(e.end>e.start?'–'+shortTime(e.end):"")+'</time><div><strong>'+esc(e.title)+'</strong><small>'+esc(e.source??"Manual")+(e.detail?" · "+esc(e.detail):"")+'</small></div>'+(e.source==="manual"?'<button type="button" data-activity-remove="'+esc(e.id)+'" aria-label="Remove '+esc(e.title)+'">×</button>':"")+'</div>';
    }).join("")+'</div>';
  }
  // A unified timeline: actual intervals share a ruler, not separate category lanes.
  const timelineIcons={training:"⚡",rehab:"✚",travel:"✈",war:"⚔",chain:"↔",oc:"◆",racing:"⚑",education:"▤",event:"▣",personal:"◉",health:"✚",collection:"◷"};
  function timelineStatus(e){
    if(e.recoveryReview)return "Review required";
    if(e.blocking===true)return "Training reservation";
    if(/proposal|tentative|forecast|projected|estimated|target|calculated/i.test(e.source??""))return "Tentative / calculated";
    return "Scheduled / informational";
  }
  // Display-only intervals: a planned action is not proof of consumption.
  function timelineDrugCooldowns(rows,now,liveDrugSeconds){
    const intervals=[];
    if(Number.isFinite(liveDrugSeconds)&&liveDrugSeconds>0)
      intervals.push({id:"timeline-drug-current",kind:"health",title:"Drug cooldown · remaining",start:now,end:now+liveDrugSeconds*1000,source:"Recent API snapshot",detail:"Remaining cooldown from the current view time; original dose time is unknown.",cooldown:true,blocking:false});
    for(const e of rows){
      const seconds=e.drugCooldownSeconds;
      if(e.start!==e.end||e.start<now||!Number.isFinite(seconds)||seconds<=0||e.stale||e.recoveryReview)continue;
      intervals.push({id:"timeline-drug-"+e.id,kind:"health",title:"Drug cooldown · "+e.title,start:e.start,end:e.start+seconds*1000,source:"Projected cooldown · "+(e.source??"Training plan"),detail:"Estimated duration after this planned action, not a confirmed dose. Actual cooldown may vary; gym training is not inherently blocked.",cooldown:true,blocking:false});
    }
    return intervals;
  }
  // View time and source snapshot time are separate: moving the ruler
  // must not move planned events or extend a remaining cooldown.
  const timelineHours=[12,24,36,48],timelineDefaults={hours:12,scroll:true};
  function timelineControlSettings(){
    const saved=read("timeline-controls",null);
    return {hours:timelineHours.includes(saved?.hours)?saved.hours:timelineDefaults.hours,scroll:typeof saved?.scroll==="boolean"?saved.scroll:timelineDefaults.scroll};
  }
  function saveTimelineControls(value){
    if(!timelineHours.includes(value?.hours)||typeof value?.scroll!=="boolean")return false;
    return write("timeline-controls",{hours:value.hours,scroll:value.scroll});
  }
  function timelineWindow(at,hours=timelineDefaults.hours,scroll=timelineDefaults.scroll){
    const minute=Math.floor(at/60000)*60000,day=Math.floor(minute/D)*D;
    const duration=timelineHours.includes(hours)?hours:timelineDefaults.hours,rolling=scroll===true;
    // A fixed 12h window needs a noon boundary as well as midnight to
    // keep NOW in range. All longer fixed ranges start at TCT midnight.
    const start=rolling?minute:duration===12?day+Math.floor((minute-day)/(12*H))*12*H:day;
    return {hours:duration,scroll:rolling,at:minute,start,end:start+duration*H,width:duration*30,days:duration/24};
  }
  function timelineLayout(list,now,days=7,war=null,liveDrugSeconds=null,window=null){
    const start=window?.start??now,end=window?.end??now+days*D,width=window?.width??days*240,bin=48,maxLanes=3;
    const x=at=>Math.max(0,Math.min(width,(at-start)/(end-start)*width));
    const valid=at=>Number.isFinite(at)&&Math.abs(at)<=8640000000000000;
    const redundant=new Set(["api-drug","api-booster","api-medical","war-clear","war-status"]);
    const rows=list.filter(e=>e&&!redundant.has(e.id)&&Object.hasOwn(kinds,e.kind)&&typeof e.title==="string"&&valid(e.start)&&valid(e.end)&&e.end>=e.start).map(e=>({...e}));
    if(war&&valid(war.cutoff)&&valid(war.start)&&war.cutoff<war.start&&war.start>start&&war.cutoff<end)
      rows.push({id:"timeline-war-prep",kind:"war",title:"War preparation",start:war.cutoff,end:war.start,blocking:true,stale:!!war.stale,source:"Calculated training reservation",detail:"Training cutoff to ranked war start; not a confirmed dose schedule"});
    if(war&&valid(war.start)){
      const row=rows.find(e=>e.id==="war-start");
      if(row){row.blocking=true;row.stale=!!war.stale;
        if(!(valid(war.end)&&war.end>war.start)){
          row.originalStart=war.start;row.start=row.end=Math.max(now,war.start);
          row.detail=[row.detail,"War end not supplied"].filter(Boolean).join(" · ");
          if(war.start<=now)row.title="Ranked war active · end unknown";
        }
      }
    }
    for(const e of rows)if(e.kind==="racing"&&e.detail==="End not supplied"){e.originalStart=e.start;e.start=e.end=Math.max(now,e.start);}
    rows.push(...timelineDrugCooldowns(rows,now,liveDrugSeconds));
    const visible=rows.filter(e=>valid(e.start)&&valid(e.end)&&e.start<end&&e.end>=start&&!(e.end===start&&e.start<start));
    const spans=[],pins=[],lanes=Array.from({length:maxLanes},()=>[]);
    for(const e of visible.slice().sort((a,b)=>Number(b.blocking===true)-Number(a.blocking===true)||Number(b.cooldown===true)-Number(a.cooldown===true)||a.start-b.start||b.end-a.end||String(a.id).localeCompare(String(b.id)))){
      const left=x(e.start),right=x(e.end),range=e.end>e.start;
      const minWidth=e.cooldown?0:30;
      let lane=range&&right-left>=minWidth?lanes.findIndex(items=>items.every(i=>right+2<=i.left||left>=i.right+2)):-1;
      // Cooldowns remain intervals even at sub-label width. Reserve an extra
      // band for overlapping cooldowns rather than creating a second flag.
      if(e.cooldown&&range&&lane<0){if(lanes.length===maxLanes)lanes.push([]);lane=maxLanes;}
      if(lane>=0){const item={event:e,left,right,lane,clippedStart:e.start<start,clippedEnd:e.end>end};spans.push(item);lanes[lane].push(item);}
      else pins.push({event:e,x:left,range,overflow:range&&right-left>=minWidth});
    }
    // Nearby marker clusters retain separate exact anchors and full event detail.
    const groups=new Map();
    for(const p of pins.sort((a,b)=>a.x-b.x||String(a.event.id).localeCompare(String(b.event.id)))){
      const i=Math.min(Math.ceil(width/bin)-1,Math.floor(p.x/bin));
      if(!groups.has(i))groups.set(i,[]);groups.get(i).push(p);
    }
    // The post, not the label center, is the timestamp. Cluster flags use the
    // first (left post) or last (right post) event anchor; all times remain listed.
    const geometry=(a,w)=>{
      const first=a.items[0].x,last=a.items.at(-1).x;
      const post=first+w<=width?"left":"right",x=post==="left"?first:last;
      return {post,x,labelWidth:w,left:post==="left"?x:x-w,right:post==="left"?x+w:x};
    };
    const annotations=[...groups].map(([i,items])=>({items,side:i%2?"bottom":"top",label:false,...geometry({items},24)}));
    // Reserve all compact flags before growing labels. This preserves exact posts
    // and prevents labels on either edge from hiding a neighboring marker.
    for(const a of annotations){
      const g=geometry(a,112);
      if(g.left<0||g.right>width||annotations.some(b=>b!==a&&b.side===a.side&&g.left<b.right+4&&g.right>b.left-4))continue;
      Object.assign(a,g,{label:true});
    }
    return {now,start,end,width,spans,annotations,laneCount:Math.max(1,...spans.map(i=>i.lane+1)),count:visible.length};
  }
  function timelineDetail(e){
    const timing=e.originalStart!=null?"Start "+time(e.originalStart)+" · end unknown":e.end>e.start?time(e.start)+" → "+time(e.end):time(e.start);
    return '<div class="activity-timeline-detail-row activity-'+e.kind+'"><strong>'+esc(timelineIcons[e.kind]+" "+e.title)+'</strong><span>'+esc(timing)+'</span><small>'+esc(kinds[e.kind]+" · "+timelineStatus(e)+" · "+(e.source??"Not supplied"))+'</small>'+(e.detail?'<small>'+esc(e.detail)+'</small>':"")+'</div>';
  }
  function renderTimeline(list,now,days=7,war=null,liveDrugSeconds=null,showAgenda=true,window=null){
    const layout=timelineLayout(list,now,days,war,liveDrugSeconds,window),{width,start,end}=layout,pct=v=>(v/width*100).toFixed(5)+"%";
    const ticks=[],step=(window?(window.hours===12?2:3):6)*H;
    const position=at=>Math.max(0,Math.min(100,(at-start)/(end-start)*100));
    const nowX=position(window?.at??now);
    for(let at=Math.ceil(start/step)*step;at<end;at+=step){
      const major=at%D===0;
      ticks.push('<span class="activity-time-tick'+(major?' is-day':'')+'" style="--x:'+pct((at-start)/(end-start)*width)+'" aria-hidden="true"><span>'+(major?'<b>'+esc(dateLabel(at))+'</b>':"")+esc(shortTime(at))+'</span></span>');
    }
    let seq=0;const templates=[];
    const button=(events,body,cls,style)=>{
      const id=String(seq++),e=events[0],label=events.length===1?e.title+" · "+timelineStatus(e)+" · "+time(e.originalStart??e.start)+(e.end>e.start?" to "+time(e.end):"")+(e.originalStart!=null?" · end unknown":""):events.length+" nearby events; activate to review each time";
      templates.push('<template data-activity-timeline-content="'+id+'">'+events.map(timelineDetail).join("")+'</template>');
      const eventKey=JSON.stringify(events.map(x=>[x.id,x.start,x.end]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))||a[1]-b[1]||a[2]-b[2]));
      return '<button type="button" class="'+cls+'" style="'+style+'" data-activity-timeline-item="'+id+'" data-activity-event-key="'+esc(eventKey)+'" aria-haspopup="dialog" aria-pressed="false" aria-label="'+esc(label)+'">'+body+'</button>';
    };
    const spans=layout.spans.slice().sort((a,b)=>a.event.start-b.event.start||a.lane-b.lane).map(i=>{
      const e=i.event,cls="activity-time-span activity-"+e.kind+(e.blocking?" is-blocking":" is-advisory")+(e.cooldown?" is-cooldown":"")+(e.recoveryReview?" is-review":"")+(i.clippedStart?" continues-left":"")+(i.clippedEnd?" continues-right":"");
      return button([e],'<span aria-hidden="true">'+timelineIcons[e.kind]+'</span><span class="activity-time-span-title">'+esc(e.cooldown?"Drug CD":e.title)+'</span>',cls,"--x:"+pct(i.left)+";--w:"+pct(i.right-i.left)+";--lane:"+i.lane);
    }).join("");
    const markers=layout.annotations.map(a=>{
      const events=a.items.map(i=>i.event),e=events[0],cluster=events.length>1,label=cluster?events.length+" events":e.title;
      const cls="activity-time-pin activity-"+(cluster?"event":e.kind)+" is-"+a.side+" post-"+a.post+(a.label?" has-label":"")+(cluster?" is-cluster":"")+(a.items.some(i=>i.range)?" is-range-flag":"")+(events.some(x=>x.recoveryReview)?" is-review":"")+(events.some(x=>x.blocking===true)?" is-reserved":"");
      const anchors=cluster?a.items.filter(i=>i.x!==a.x).map(i=>'<i class="activity-pin-anchor is-'+a.side+' activity-'+i.event.kind+'" style="--x:'+pct(i.x)+'" aria-hidden="true"></i>').join(""):"";
      const body='<span class="activity-time-pin-icon" aria-hidden="true">'+(cluster?String(events.length):a.items[0].range?"↔":timelineIcons[e.kind])+'</span>'+(a.label?'<span class="activity-time-pin-label">'+esc(label)+'</span>':"");
      return anchors+button(events,body,cls,"--x:"+pct(a.x)+";--flag-width:"+a.labelWidth+"px");
    }).join("");
    return '<div class="activity-unified-timeline" data-activity-timeline>'+
      '<div class="activity-timeline-scroll" tabindex="0" role="region" aria-label="Scrollable '+(window?window.hours+' hour':days+' day')+' activity timeline"><div class="activity-time-canvas" style="--canvas-width:'+width+'px;--lanes:'+layout.laneCount+'"><div class="activity-time-ruler">'+ticks.join("")+'</div><div class="activity-time-track"><div class="activity-time-grid" aria-hidden="true">'+ticks.join("")+'</div><div class="activity-time-now'+(nowX>90?' is-near-end':'')+'" style="--now-x:'+nowX+'%" aria-hidden="true"><span>NOW</span></div><div class="activity-time-spans">'+spans+'</div>'+markers+'</div></div></div>'+
      (!layout.count?'<small class="activity-timeline-empty">No scheduled activities in this window.</small>':"")+
      '<div class="activity-timeline-tooltip activity-event-popup" data-activity-timeline-popup role="dialog" aria-label="Activity details" hidden></div>'+templates.join("")+'</div>'+
      (showAgenda?'<details class="activity-timeline-agenda" data-collapse-key="calendar-agenda"><summary>Agenda · all scheduled activities</summary>'+renderAgenda(list.filter(e=>e.start<end&&(e.end>e.start?e.end>start:e.start>=start)))+'</details>':"");
  }
  // Display preferences are account-scoped; only the two schedule snapshots
  // remain in memory. Account changes invalidate every cached view.
  let modeOwner=null,selectedTimelineHours=timelineDefaults.hours,timelineScroll=timelineDefaults.scroll,lastModeTick=null;
  const timelineSnapshots=new Map();
  function ensureTimelineOwner(){
    const id=owner();
    if(id!==modeOwner){modeOwner=id;loadTimelineControls();timelineSnapshots.clear();lastModeTick=null;}
  }
  function loadTimelineControls(){
    const saved=timelineControlSettings();selectedTimelineHours=saved.hours;timelineScroll=saved.scroll;
  }
  const modeButtons=()=>'<div class="activity-timeline-controls"><div class="activity-timeline-modes" role="group" aria-label="Timeline duration">'+timelineHours.map(hours=>'<button type="button" data-activity-timeline-hours="'+hours+'" aria-pressed="'+(hours===selectedTimelineHours)+'">'+hours+'h</button>').join("")+'</div><button type="button" class="activity-scroll-toggle" data-activity-timeline-scroll aria-pressed="'+timelineScroll+'" title="Scroll on: NOW at left edge. Scroll off: fixed TCT window."><svg viewBox="0 0 20 16" width="16" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3v10M17 8H5m4-4L5 8l4 4"/></svg>Scroll</button></div>';
  function modeContent(snapshot,window){
    return renderTimeline(snapshot.list,snapshot.now,window.days,snapshot.war,snapshot.liveDrugSeconds,snapshot.showAgenda,window);
  }
  function renderModeTimeline(list,now,war=null,liveDrugSeconds=null,scope="home",clock=Date.now(),header=null){
    ensureTimelineOwner();
    loadTimelineControls(); // Re-read on render, including after account recovery.
    if(!["home","calendar"].includes(scope))scope="home";
    const window=timelineWindow(clock,selectedTimelineHours,timelineScroll);
    const snapshot={list,now,war,liveDrugSeconds,showAgenda:scope==="calendar",window};
    timelineSnapshots.set(scope,snapshot);
    const body='<div data-activity-mode-content>'+modeContent(snapshot,window)+'</div>';
    if(scope==="home"&&header)return '<details class="rec-tile home-activity-timeline activity-mode-timeline" data-rec-group="timeline" data-activity-mode-timeline="home" '+(header.open?"open":"")+'><summary class="rec-tile-heading activity-mode-titlebar"><span class="activity-mode-title">Timeline</span>'+modeButtons()+'<span class="rec-header-actions">'+header.actions+'</span></summary><div class="rec-tile-body">'+body+'</div></details>';
    return '<div class="activity-mode-timeline" data-activity-mode-timeline="'+scope+'"><div class="activity-mode-titlebar"><span class="activity-mode-title">Timeline</span>'+modeButtons()+'<span></span></div>'+body+'</div>';
  }
  function redrawMode(root,snapshot,window,resetScroll=false){
    const content=root.querySelector("[data-activity-mode-content]");if(!content)return;
    const oldScroll=content.querySelector(".activity-timeline-scroll"),scroll=oldScroll?.scrollLeft??0;
    const open=content.querySelector(".activity-timeline-agenda")?.open;
    const active=document.activeElement,focusInside=content.contains(active);
    const focusKey=focusInside?active?.dataset?.activityEventKey:null;
    const selectedKey=content.querySelector('[data-activity-event-key][aria-pressed="true"]')?.dataset.activityEventKey;
    content.innerHTML=modeContent(snapshot,window);
    const nextScroll=content.querySelector(".activity-timeline-scroll");
    if(nextScroll)nextScroll.scrollLeft=resetScroll||window.scroll?0:scroll;
    const agenda=content.querySelector(".activity-timeline-agenda");if(agenda&&open)agenda.open=true;
    const controls=[...content.querySelectorAll("[data-activity-event-key]")];
    const selected=selectedKey&&controls.find(b=>b.dataset.activityEventKey===selectedKey);
    if(selected&&!resetScroll)showEventPopup(selected);
    if(focusInside){
      const focused=focusKey&&controls.find(b=>b.dataset.activityEventKey===focusKey);
      (focused??nextScroll)?.focus({preventScroll:true});
    }
    snapshot.window=window;
    for(const b of root.querySelectorAll("[data-activity-timeline-hours]"))b.setAttribute("aria-pressed",String(Number(b.dataset.activityTimelineHours)===window.hours));
    for(const b of root.querySelectorAll("[data-activity-timeline-scroll]"))b.setAttribute("aria-pressed",String(window.scroll));
  }
  // Existing local UI tick: no API, planner or recurring storage writes.
  function tickTimeline(at=Date.now()){
    ensureTimelineOwner();
    if(typeof document==="undefined"||document.visibilityState==="hidden")return;
    const minute=Math.floor(at/60000);
    if(minute===lastModeTick)return;
    lastModeTick=minute;
    for(const root of document.querySelectorAll("[data-activity-mode-timeline]")){
      const snapshot=timelineSnapshots.get(root.dataset.activityModeTimeline);
      if(!snapshot||root.matches("details:not([open])"))continue;
      const window=timelineWindow(at,selectedTimelineHours,timelineScroll),previous=snapshot.window;
      const changed=window.hours!==previous.hours||window.scroll!==previous.scroll;
      if(changed||window.start!==previous.start){
        redrawMode(root,snapshot,window,changed||!window.scroll);continue;
      }
      // Calendar-day modes keep their geometry; only NOW moves.
      const marker=root.querySelector(".activity-time-now");
      if(marker){
        const x=Math.max(0,Math.min(100,(window.at-window.start)/(window.end-window.start)*100));
        marker.style.setProperty("--now-x",x+"%");marker.classList.toggle("is-near-end",x>90);
      }
      snapshot.window=window;
    }
  }
  function chooseTimelineControl(button){
    ensureTimelineOwner();
    const current=timelineControlSettings(),next={...current};
    if(button.hasAttribute("data-activity-timeline-scroll"))next.scroll=!current.scroll;
    else{
      const hours=Number(button.dataset.activityTimelineHours);
      if(!timelineHours.includes(hours))return;
      next.hours=hours;
    }
    const controls=button.closest(".activity-timeline-controls");
    controls?.querySelector("[data-timeline-save-error]")?.remove();
    if(!saveTimelineControls(next)){
      const message=document.createElement("small");message.dataset.timelineSaveError="";message.setAttribute("role","status");message.textContent="Could not save timeline settings.";
      controls?.append(message);return;
    }
    selectedTimelineHours=next.hours;timelineScroll=next.scroll;
    for(const root of document.querySelectorAll("[data-activity-mode-timeline]")){
      const snapshot=timelineSnapshots.get(root.dataset.activityModeTimeline);
      if(snapshot)redrawMode(root,snapshot,timelineWindow(Date.now(),selectedTimelineHours,timelineScroll),true);
    }
  }
  function popupRoot(button){return button?.closest("[data-activity-timeline]");}
  function populateEvent(button,node){
    const template=popupRoot(button)?.querySelector('template[data-activity-timeline-content="'+button.dataset.activityTimelineItem+'"]');
    if(template)node.replaceChildren(template.content.cloneNode(true));
  }
  function positionPopup(button,node){
    const rect=button.getBoundingClientRect(),box=node.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
    node.style.left=Math.max(8,Math.min(vw-box.width-8,rect.left+rect.width/2-box.width/2))+"px";
    const y=rect.bottom+8+box.height<=vh?rect.bottom+8:rect.top-box.height-8;
    node.style.top=Math.max(8,Math.min(vh-box.height-8,y))+"px";
  }
  function closeEventPopups(view,restoreFocus=false){
    for(const popup of view.querySelectorAll("[data-activity-timeline-popup]:not([hidden])")){
      popup.hidden=true;const button=popupRoot(popup)?.querySelector('[data-activity-event-key][aria-pressed="true"]');
      if(button){button.setAttribute("aria-pressed","false");if(restoreFocus)button.focus({preventScroll:true});}
    }
  }
  function showEventPopup(button){
    const popup=popupRoot(button)?.querySelector("[data-activity-timeline-popup]");if(!popup)return;
    populateEvent(button,popup);popup.hidden=false;button.setAttribute("aria-pressed","true");positionPopup(button,popup);
  }
  function timelineInteraction(view){
    const item=e=>e.target?.closest?.("[data-activity-timeline-item]");
    const get=(button,name)=>popupRoot(button)?.querySelector("[data-activity-timeline-"+name+"]");
    const hide=()=>{for(const t of view.querySelectorAll("[data-activity-timeline-tooltip]"))t.hidden=true;};
    function show(button){const tooltip=get(button,"tooltip");if(!tooltip)return;populateEvent(button,tooltip);tooltip.hidden=false;positionPopup(button,tooltip);}
    view.addEventListener("pointerover",e=>{const b=item(e);if(b&&e.pointerType!=="touch"&&!b.contains(e.relatedTarget))show(b);});
    view.addEventListener("pointerout",e=>{const b=item(e);if(b&&!b.contains(e.relatedTarget))hide();});
    view.addEventListener("focusin",e=>{const b=item(e);if(b)show(b);});
    view.addEventListener("focusout",e=>{if(item(e))hide();});
    view.addEventListener("scroll",e=>{hide();if(!e.target?.closest?.("[data-activity-timeline-popup]"))closeEventPopups(view);},true);
    document.addEventListener("pointerdown",e=>{if(!e.target?.closest?.("[data-activity-timeline-popup],[data-activity-event-key]"))closeEventPopups(view);});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"){hide();closeEventPopups(view,true);}});
    view.addEventListener("toggle",e=>{
      if(e.target.matches?.("details[data-activity-mode-timeline]")){
        if(!e.target.open)closeEventPopups(e.target);
        else {const snapshot=timelineSnapshots.get(e.target.dataset.activityModeTimeline);if(snapshot)redrawMode(e.target,snapshot,timelineWindow(Date.now(),selectedTimelineHours,timelineScroll),false);}
      }
    },true);
    view.addEventListener("click",e=>{
      const control=e.target?.closest?.("[data-activity-timeline-hours],[data-activity-timeline-scroll]");
      if(control){e.preventDefault();closeEventPopups(view);chooseTimelineControl(control);return;}
      const b=item(e);if(!b)return;
      if(get(b,"popup")){const wasOpen=b.getAttribute("aria-pressed")==="true";closeEventPopups(view);if(!wasOpen)showEventPopup(b);return;}
      const inspector=get(b,"inspector");if(!inspector)return;
      for(const other of popupRoot(b).querySelectorAll("[data-activity-timeline-item]"))other.setAttribute("aria-pressed",String(other===b));
      populateEvent(b,inspector);hide();
    });
  }
  // Only action starts within the UTC day contribute to planned item use.
  function dailyItemValues(list,at){
    const groups=new Map(),seen=new Set();
    for(const e of list){
      if(!e||!Number.isFinite(e.start)||e.start<at||e.start>=at+D||!Array.isArray(e.items)||seen.has(e.id))continue;
      seen.add(e.id);
      for(const row of e.items){
        if(!row||typeof row.name!=="string"||!row.name.trim()||!Number.isFinite(row.quantity)||row.quantity<=0)continue;
        const price=Number.isFinite(row.price)&&row.price>=0?row.price:null;
        const item=groups.get(row.name)??{name:row.name,quantity:0,known:0,unknownQuantity:0};
        const value=price===null?null:price*row.quantity;
        item.quantity+=row.quantity;
        if(value===null||!Number.isFinite(value))item.unknownQuantity+=row.quantity;
        else item.known+=value;
        groups.set(row.name,item);
      }
    }
    const items=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name));
    const known=items.reduce((n,i)=>n+i.known,0),complete=items.every(i=>i.unknownQuantity===0);
    return {items,known,total:complete?known:null};
  }
  const itemMoney=n=>"$"+Math.round(n).toLocaleString("en-US");
  const packageIcon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7.5 5l9 4"/></svg>';
  function dayItemDetail(summary,at){
    const rows=summary.items.map(i=>'<div class="activity-day-item"><span>'+esc(i.name)+' × '+esc(i.quantity.toLocaleString("en-US"))+'</span><strong>'+esc(i.unknownQuantity?i.known?itemMoney(i.known)+" + unknown":"Unknown":itemMoney(i.known))+'</strong></div>').join("");
    return '<div class="activity-day-value"><strong>'+esc(dateLabel(at))+' · Planned item use</strong>'+(rows||'<small>No item use scheduled.</small>')+'<div class="activity-day-item activity-day-total"><strong>Daily total value</strong><strong>'+esc(summary.total===null?(summary.known?itemMoney(summary.known)+" + unknown":"Unknown"):itemMoney(summary.total))+'</strong></div><small>Projected replacement value, including owned supplies; not actual spending or confirmed use.</small></div>';
  }
  function renderGrid(list,now,days){
    const start=Math.floor(now/D)*D,week=days===7,templates=[];
    const tiles=Array.from({length:days},(_,i)=>{
      const at=start+i*D,id="day-"+i,summary=week?dailyItemValues(list,at):null;
      if(week)templates.push('<template data-activity-timeline-content="'+id+'">'+dayItemDetail(summary,at)+'</template>');
      const control=week?'<button type="button" class="activity-day-package" data-activity-timeline-item="'+id+'" aria-pressed="false" aria-label="'+esc(dateLabel(at)+" planned item value: "+(summary.total===null?"incomplete":itemMoney(summary.total)))+'">'+packageIcon+'</button>':"";
      const entries=list.filter(e=>e.start<at+D&&(e.end>e.start?e.end>at:e.start>=at)).slice(0,8);
      return '<section><div class="activity-day-heading"><strong>'+dateLabel(at)+'</strong>'+control+'</div>'+entries.map(e=>'<small class="activity-'+esc(e.kind)+'">'+esc(shortTime(Math.max(e.start,at))+" "+e.title)+'</small>').join("")+'</section>';
    }).join("");
    const grid='<div class="activity-grid">'+tiles+'</div>';
    return week?'<div class="activity-week" data-activity-timeline>'+grid+'<div class="activity-timeline-inspector activity-week-inspector" data-activity-timeline-inspector aria-live="polite"><small>Hover or select a package icon for the day’s projected item value.</small></div><div class="activity-timeline-tooltip" data-activity-timeline-tooltip hidden aria-hidden="true"></div>'+templates.join("")+'</div>':grid;
  }
  function render(list,{full=false,homeTile=false,now=Date.now(),view=settings().view,war=null,liveDrugSeconds=null,timelineScope=null}={}){
    const modes=full?["agenda","week","month"]:homeTile?["agenda","week"]:["agenda","timeline","week"];
    if(!modes.includes(view))view="agenda";
    const visible=list.filter(e=>e.start<now+(view==="month"?30:7)*D&&e.end>=now);
    return '<div class="activity-calendar"><div class="activity-tabs">'+modes.map(m=>'<button type="button" data-activity-view="'+m+'" aria-pressed="'+(view===m)+'">'+m[0].toUpperCase()+m.slice(1)+'</button>').join("")+'</div>'+
      (view==="timeline"?(timelineScope?renderModeTimeline(list,now,war,liveDrugSeconds,timelineScope):renderTimeline(list,now,7,war,liveDrugSeconds)):view==="week"?renderGrid(visible,now,7):!visible.length?'<p class="fine-print">No scheduled activities in this window.</p>':view==="agenda"?renderAgenda(visible):renderGrid(visible,now,30))+
      '<small>Forecasts are tentative. The Energy tile remains the action and confirmation interface.</small></div>';
  }

  // Read-only compact presentation of the shared scheduler. No new timers,
  // persisted events, game actions, or API requests originate here.
  // Documented base/max caps: medical 6–9h, booster 24–48h.
  // API values in seconds take precedence over account faction perk text.
  // No guessed perk bonus: fallback is explicitly marked as an estimate.
  function railCooldownCaps(state={}){
    const raw=state.data??{},errors=state.errors??{};
    const cd=errors.cooldowns?null:raw.cooldowns?.cooldowns??raw.cooldowns;
    const perks=errors.perks?null:raw.perks?.perks??raw.perks;
    const faction=Object.entries(perks||{}).filter(([k])=>/faction/i.test(k)).flatMap(([,v])=>Array.isArray(v)?v:[]);
    return Object.fromEntries([["medical",6,9],["booster",24,48]].map(([kind,base,max])=>{
      const valid=h=>Number.isFinite(h)&&h>=base&&h<=max;
      for(const value of [cd?.[kind+"_max"],cd?.["max_"+kind],cd?.[kind+"_maximum"],cd?.["max_"+kind+"_cooldown"],cd?.[kind]?.maximum,cd?.[kind]?.max]){
        if(value==null||value==="")continue;
        const hours=Number(value)/3600;
        if(valid(hours))return [kind,{seconds:hours*3600,source:"API maximum",estimated:false}];
      }
      const candidates=[];
      for(const entry of faction){
        const t=typeof entry==="string"?entry:[entry?.name,entry?.effect,entry?.description].filter(Boolean).join(" ");
        if(!new RegExp(kind==="medical"?"\\bmed(?:ical)?\\b":"\\bbooster\\b","i").test(t)||!/cooldown/i.test(t)||!/maximum|max\b|capacity|limit|cap\b/i.test(t))continue;
        const to=t.match(/(?:to|of|:)\s*(\d+(?:\.\d+)?)\s*(?:hours?|h\b)/i);
        const add=t.match(/(?:adds?\s+|increas(?:e|es)\s+by\s+|\+\s*|by\s+)(\d+(?:\.\d+)?)\s*(?:hours?|h\b)/i);
        const min=t.match(/(?:adds?\s+|\+\s*|by\s+)(\d+(?:\.\d+)?)\s*(?:minutes?|mins?\b)/i);
        const percent=t.match(/(?:\+|by\s+)\s*(\d+(?:\.\d+)?)\s*%/i);
        const h=to?Number(to[1]):add?base+Number(add[1]):min?base+Number(min[1])/60:percent?base*(1+Number(percent[1])/100):null;
        if(valid(h))candidates.push(h);
      }
      // Contradictory perk descriptions are not a verified cap.
      const unique=[...new Set(candidates)];
      return [kind,unique.length===1?{seconds:unique[0]*3600,source:"Faction perk",estimated:false}:{seconds:base*3600,source:"Base cap estimate; account maximum not verified",estimated:true}];
    }));
  }
  function railCooldownThreshold(event){
    const cap=event.cooldownCap;
    if(!cap||!Number.isFinite(cap.seconds)||cap.seconds<=0)return null;
    // The cooldown must be strictly below the cap; timers are seconds.
    const at=event.end-cap.seconds*1000+1000;
    return {at,cap,alreadyBelow:at<=event.start};
  }
  function railCooldownFill(bar,now,windowEnd){
    const threshold=railCooldownThreshold(bar.event);
    if(!threshold)return null;
    const start=Math.max(now,bar.event.start),end=Math.min(windowEnd,bar.event.end);
    return end>start?Math.max(0,Math.min(100,(threshold.at-start)/(end-start)*100)):0;
  }
  function railCooldownDetail(e){
    const t=railCooldownThreshold(e);
    if(!t)return "";
    const cap=Number((t.cap.seconds/3600).toFixed(3))+"h";
    return '<div class="rail-cooldown-detail"><strong>Cooldown cap: '+esc(cap)+(t.cap.estimated?" (estimated)":"")+'</strong><small>'+esc(t.alreadyBelow?"Below cap at displayed snapshot":"Below cap at "+time(t.at))+'</small><small>'+esc("Full cooldown ends "+time(e.end))+'</small><small>'+esc(t.cap.source+". Below cap does not guarantee item eligibility.")+'</small></div>';
  }
  // Read-only itinerary from the same owner-scoped travel data as the
  // header. Expiry does not confirm arrival; a newer home profile wins.
  function railLiveTravel(state,now,s=settings()){
    const stamp=Number(state.fetchedAt?.travel||0),raw=state.data?.travel,travel=raw?.travel??raw;
    if(!state.identity?.id||!travel||state.errors?.travel||!Number.isFinite(stamp)||stamp<=0||stamp>now+1000)return null;
    const destination=typeof travel.destination==="string"?travel.destination:travel.destination?.name;
    const country=typeof destination==="string"?destination.trim():"",normalized=country.toLowerCase();
    const remainingRaw=travel.time_left??travel.remaining??travel.remaining_seconds;
    const remaining=remainingRaw==null||remainingRaw===""?null:Number(remainingRaw);
    const arrival=absolute(travel.arrival_at??travel.arrival??travel.until??travel.timestamp??travel.arrives_at)??(Number.isFinite(remaining)&&remaining>=0?stamp+remaining*1000:null);
    const profileStamp=Number(state.fetchedAt?.profile||0),profile=state.data?.profile?.profile??state.data?.profile;
    const profileState=String(profile?.status?.state??"").toLowerCase();
    const profileFresh=profileStamp>0&&profileStamp<=now+1000&&now-profileStamp<=15*60000&&!state.errors?.profile;
    if(profileFresh&&profileStamp>=stamp&&["okay","ok"].includes(profileState))return {suppressProposal:false,suppressFlight:true,rows:[]};
    const reportedFlight=(remaining===null||Number.isFinite(remaining)&&remaining>0)&&Number.isFinite(arrival)&&arrival>stamp;
    const flying=reportedFlight&&arrival>now,awaiting=reportedFlight&&arrival<=now;
    const route=travelRoute(country,s.travel);
    const abroad=remaining===0&&profileFresh&&profileState==="abroad"&&route!==null&&now-stamp<=15*60000;
    if(!flying&&!abroad&&!awaiting)return null;
    const known=normalized==="torn"?"Torn":Object.hasOwn(railFlags,normalized)?country:null;
    const stale=now-stamp>15*60000||state.cachedSources?.travel===true;
    const rows=flying?[{id:"api-flight",kind:"travel",title:known?"Fly to "+known:"Travel arrival",start:now,end:arrival,railBar:true,railColor:"flight",railGuideSide:"left",source:"API · arrival countdown",detail:"Remaining duration only; original start unknown",stale}]:[];
    // Recent last-known positive penalty may support a labeled forecast
    // during a long flight; never present it as current addiction points.
    const iconStamp=Number(state.fetchedAt?.icons||0),icons=state.data?.icons?.icons;
    const iconUsable=icons&&iconStamp>0&&iconStamp<=now+1000&&now-iconStamp<=4*H&&!state.errors?.icons;
    const texts=iconUsable?Object.values(icons).map(x=>typeof x==="string"?x:[x?.title,x?.name,x?.description,x?.text].filter(Boolean).join(" ")):[];
    const penalty=iconUsable?addiction(true,texts,s).penalty:null;
    if(route&&(flying||abroad)){
      const swiss=route.destination==="Switzerland",needsRehab=swiss&&Number.isFinite(penalty)&&penalty>0;
      const land=flying?arrival:now,rehabAt=land+60000,returnStart=land+120000,minutes=route.minutes;
      if(Number.isFinite(minutes)){
        const tripEnd=returnStart+Math.floor(Math.ceil(2*minutes*1.03)/2)*60000;
        const stop={arrival:land,rehabAt,returnStart,tripEnd,reservedUntil:tripEnd,live:true,abroad,destination:route.destination,penalty,needsRehab,stale:stale||(swiss&&(now-iconStamp>15*60000||state.cachedSources?.icons===true))};
        const source="Forecast · manual actions only";
        rows.push({id:needsRehab?"live-switzerland-rehab":swiss?"live-switzerland-shopping":"live-travel-shopping",kind:needsRehab?"rehab":"travel",title:needsRehab?"Rehab & stock up":"Stock up / return",start:rehabAt,end:rehabAt,railBar:false,railRehabStop:stop,source,stale:stop.stale},
          {id:swiss?"live-switzerland-return":"live-travel-return",kind:"travel",title:"Fly to Torn",start:returnStart,end:tripEnd,railBar:true,railColor:"flight",railGuideSide:"left",source,detail:"Return estimate using configured "+s.travel+" travel mode",railReturnMode:s.travel,railReturnForecast:true,stale:stop.stale});
      }
    }
    if(awaiting)rows.push({id:"live-flight-verify",kind:"travel",title:"Verify arrival",start:now,end:now,railBar:false,source:"Arrival countdown ended",stale:true});
    return {suppressProposal:true,suppressFlight:true,rows};
  }
  // A projected return is a planning anchor, never arrival confirmation
  // or permission to act. Unknown outbound journeys have no home ETA.
  function trainingReturnWindow(state,now,war=null,manual=events()){
    if(!state.identity?.id||war?.stale)return null;
    const raw=state.data?.profile,profile=raw?.profile??raw;
    if(/hospital|jail/i.test(String(profile?.status?.state??"")))return null;
    const live=railLiveTravel(state,now),home=live?.rows.find(e=>e.railReturnForecast)??live?.rows.find(e=>e.id==="api-flight"&&e.title==="Fly to Torn");
    if(!home||!Number.isFinite(home.end)||home.end<=now||home.end>now+W)return null;
    const limit=limits({war,manual,now:home.end});
    if(limit.blocked)return null;
    return {at:home.end,deadline:limit.deadline,owner:String(state.identity.id),source:home.source};
  }
  // Project already validated observations without modifying their source
  // ages or granting permission to train. Missing data remains missing.
  function trainingReturnInputs(inputs,at){
    if(!inputs||!Number.isFinite(at)||!Number.isFinite(inputs.now)||at<inputs.now)return null;
    const elapsed=(at-inputs.now)/1000;
    const project=(bar,happy=false)=>{
      if(!bar||!Number.isFinite(bar.current)||!Number.isFinite(bar.maximum)||!Number.isFinite(bar.interval)||bar.interval<=0||!Number.isFinite(bar.step)||bar.step<=0)return null;
      const first=Number.isFinite(bar.until)?Math.max(0,bar.until):bar.interval;
      const ticks=elapsed<first?0:1+Math.floor((elapsed-first)/bar.interval);
      const start=happy&&bar.current>bar.maximum&&Math.floor(at/900000)!==Math.floor(inputs.now/900000)?bar.maximum:bar.current;
      const current=start>=bar.maximum?start:Math.min(bar.maximum,start+ticks*bar.step);
      const until=current>=bar.maximum?0:Math.max(0,first+ticks*bar.interval-elapsed);
      return {...bar,current,until,nextTick:until,estimated:true};
    };
    const cd=value=>Number.isFinite(value)?Math.max(0,value-elapsed):null;
    return {...inputs,now:at,energy:project(inputs.energy),happy:project(inputs.happy,true),drug:cd(inputs.drug),booster:cd(inputs.booster),
      refillUsed:Math.floor(at/D)===Math.floor(inputs.now/D)?inputs.refillUsed:null,
      criticalIssues:(inputs.criticalIssues??[]).filter(x=>x!==inputs.account?.reason),
      forecastOnly:true};
  }
  function railEvents(list,now,timers=[],status=null,war=null,caps=railCooldownCaps()){
    const live=railLiveTravel(tornGuideApi.state,now);
    const ids=new Set(timers.map(t=>"api-"+t.id));
    const returnWindow=list.some(e=>e?.returnForecast)?trainingReturnWindow(tornGuideApi.state,now,war):null;
    const rows=list.filter(e=>e&&(!e.returnForecast||returnWindow&&e.returnForecast.owner===returnWindow.owner&&e.returnForecast.at===returnWindow.at&&e.start>=returnWindow.at&&(returnWindow.deadline===null||e.start<returnWindow.deadline))&&!ids.has(e.id)&&!(live?.suppressProposal&&e.id==="rehab-proposal")&&!(live?.suppressFlight&&e.id==="api-flight")&&Object.hasOwn(kinds,e.kind)&&typeof e.title==="string"&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>=e.start&&e.end>=now).map(e=>({...e}));
    const proposal=rows.findIndex(e=>e.id==="rehab-proposal"&&Number.isFinite(e.arrival)&&Number.isFinite(e.returnStart)&&e.start<e.arrival&&e.arrival<=e.returnStart&&e.returnStart<e.end);
    if(proposal>=0){
      const e=rows[proposal];
      const estimate=e.estimate;
      const tripEnd=Number.isFinite(e.tripEnd)&&e.tripEnd>e.returnStart&&e.tripEnd<=e.end?e.tripEnd:e.end;
      const stop={arrival:e.arrival,rehabAt:Math.min(e.arrival+60000,e.returnStart),returnStart:e.returnStart,tripEnd,reservedUntil:e.end};
      const cash=estimate&&Number.isFinite(estimate.cost)&&estimate.cost>0&&e.start>=now?[
        {id:e.id+"-cash",kind:"collection",title:"$"+estimate.cost.toLocaleString("en-US")+" for rehab",start:Math.max(now,e.start-60000),end:Math.max(now,e.start-60000),railBar:false,source:"Estimate · prepare cash",rehabCash:estimate}
      ]:[];
      rows.splice(proposal,1,...cash,
        {...e,id:e.id+"-out",kind:"travel",title:"Fly to Switzerland",end:e.arrival,railBar:true,railColor:"flight",railGuideSide:"left",detail:"Estimated arrival"},
        {...e,id:e.id+"-rehab",title:"Rehab & stock up",start:stop.rehabAt,end:stop.rehabAt,railBar:false,railRehabStop:stop,detail:"Estimated manual stop"},
        {...e,id:e.id+"-back",kind:"travel",title:"Fly to Torn",start:e.returnStart,end:tripEnd,railBar:true,railColor:"flight",railGuideSide:"left",railReservedUntil:e.end,detail:"Estimated return"});
    }
    if(live)rows.push(...live.rows);
    const liveBars=new Set(["drug","booster","medical","flight"]);
    const long=new Set(["education","collection"]);
    for(const t of timers){
      if(!Number.isFinite(t.at)||t.at<=now||t.id==="flight"&&live?.suppressFlight)continue;
      // The planned war marker and ranked-war countdown can describe the same start.
      // Prefer the richer schedule marker, but never suppress a distinct war end.
      if(t.id==="rw"&&/^(?:Ranked war starts?|Ranked war)$/i.test(String(t.title??""))&&rows.some(e=>e.id==="war-start"&&e.start===t.at))continue;
      const bar=liveBars.has(t.id),kind=t.id==="flight"?"travel":bar?"health":t.id==="education"?"education":t.id==="rw"||t.id==="raid"?"war":t.id==="oc"?"oc":"collection";
      rows.push({id:"api-"+t.id,kind,title:t.id==="raid"&&t.fighting?"Raid war ends":t.title??t.label??t.id,start:bar?now:t.at,end:t.at,railBar:bar,railColor:t.id,cooldownCap:["medical","booster"].includes(t.id)?caps?.[t.id]:undefined,source:t.note??"Timer estimate",detail:bar?"Remaining duration only; original start unknown. "+(t.note??""):t.note});
    }
    if(status&&["hospital","jail"].includes(status.kind)&&Number.isFinite(status.until)&&status.until>now)
      rows.push({id:"rail-"+status.kind,kind:"health",title:status.kind==="hospital"?"Hospital":"Jail",start:now,end:status.until,railBar:true,railColor:status.kind,blocking:true,source:"Profile API snapshot",detail:"Remaining restriction; original start unknown."});
    if(war&&Number.isFinite(war.cutoff)&&Number.isFinite(war.start)&&war.cutoff<war.start&&war.start>now)
      rows.push({id:"rail-war-prep",kind:"war",title:"War preparation",start:war.cutoff,end:war.start,blocking:true,stale:!!war.stale,source:"Calculated training reservation"});
    rows.push(...timelineDrugCooldowns(rows,now,null).map(e=>({...e,railBar:true,railColor:"drug"})));
    return rows.map(e=>{
      // Nonblocking long-duration items are endpoints; manual reservations
      // and short actionable activities retain their true time intervals.
      const duration=e.end>e.start,bar=e.railBar??(duration&&(e.blocking===true||["travel","rehab","war","chain","racing","health"].includes(e.kind)||e.end-e.start<=12*H&&!long.has(e.kind))&&e.detail!=="End not supplied"&&e.detail!=="War end not supplied");
      return {...e,railBar:!!bar,railAt:duration&&!bar?e.end:e.start};
    }).sort((a,b)=>a.railAt-b.railAt||(a.kind==="training"&&b.kind==="training"&&Number.isInteger(a.sequence)&&Number.isInteger(b.sequence)?a.sequence-b.sequence:0));
  }
  function railLayout(rows,now,hours=24){
    const end=now+hours*H,lanes=[],bars=[],pins=[];
    for(const e of rows.filter(e=>!e.railAgendaOnly&&e.railBar&&e.end>now&&e.start<end).sort((a,b)=>a.start-b.start||b.end-a.end||String(a.id).localeCompare(String(b.id)))){
      const start=Math.max(now,e.start),finish=Math.min(end,e.end);
      let lane=lanes.findIndex(at=>at<=start);
      if(lane<0){lane=lanes.length;lanes.push(finish);}else lanes[lane]=finish;
      bars.push({event:e,lane,top:(start-now)/(end-now)*100,height:(finish-start)/(end-now)*100,clipped:e.end>end});
    }
    for(const e of rows.filter(e=>!e.railAgendaOnly&&!e.railBar&&e.railAt>=now&&e.railAt<end))pins.push({event:e,top:(e.railAt-now)/(end-now)*100});
    return {bars,pins,laneCount:Math.max(1,lanes.length),end};
  }
  // Recognize only known Torn destinations, never infer a country from
  // arbitrary event text. Full country names remain in accessible details.
  const railFlags={"switzerland":"🇨🇭","united kingdom":"🇬🇧","uk":"🇬🇧","great britain":"🇬🇧","japan":"🇯🇵","china":"🇨🇳","mexico":"🇲🇽","canada":"🇨🇦","argentina":"🇦🇷","south africa":"🇿🇦","uae":"🇦🇪","united arab emirates":"🇦🇪","cayman islands":"🇰🇾","hawaii":"🇺🇸"};
  const railFlagAssets={"🇨🇭":"ch","🇬🇧":"gb","🇯🇵":"jp","🇨🇳":"cn","🇲🇽":"mx","🇨🇦":"ca","🇦🇷":"ar","🇿🇦":"za","🇦🇪":"ae","🇰🇾":"ky","🇺🇸":"us"};
  function railLabelHtml(label,event,keepFlag=false,vertical=false){
    // Only substitute a known destination's token in a recognized travel
    // label. The full original title remains in the control and popup.
    const travel=railTravelLabel(event);
    if(!travel)return esc(label);
    const token=Object.keys(railFlagAssets).find(flag=>travel.endsWith(flag));
    if(!token||!label.includes(token))return esc(label);
    const code=railFlagAssets[token],country=event.title.replace(/^(Fly to|Arrive in|Travel to) /i,"");
    const flag='<img class="rail-destination-flag" src="assets/flags/'+code+'.svg" alt="'+esc(country)+'" width="14" height="11" draggable="false">';
    if(vertical)return label.split(token).map(part=>part.trim()?'<span class="rail-duration-text">'+esc(part.trim())+'</span>':"").join(flag);
    if(keepFlag&&label===travel)return '<span class="rail-travel-label"><span>'+esc(label.slice(0,-token.length).trimEnd())+'</span>'+flag+'</span>';
    return label.split(token).map(esc).join(flag);
  }
  function railTravelLabel(e){
    if(e.kind!=="travel")return null;
    const match=e.title.match(/^(Fly to|Arrive in|Travel to) (.+)$/i);
    if(!match)return null;
    const flag=railFlags[match[2].trim().toLowerCase()];
    // Torn is fictional; retain its name, not an invented national flag.
    return flag?match[1]+" "+flag:null;
  }
  function railAction(e){
    if(Array.isArray(e.railSteps))return "Training Cycle";
    const travel=railTravelLabel(e);if(travel)return travel;
    const cooldown={drug:"Drug CD",booster:"Booster CD",medical:"Medical CD"};
    if(cooldown[e.railColor])return cooldown[e.railColor];
    const qty=Number.isFinite(e.quantity)&&e.quantity>0?e.quantity:null;
    switch(e.action){
      case "xanax":return "Take Xanax";
      case "ecstasy":return "Take Ecstasy";
      case "candy":return qty!==null?"Use "+qty.toLocaleString("en-US")+" Candy":e.title;
      case "dvd":return qty!==null?"Use "+qty.toLocaleString("en-US")+" Erotic DVD"+(qty===1?"":"s"):e.title;
      case "refill":return "Refill Energy with Points";
      case "train":return Number.isInteger(e.trainCount)&&e.trainCount>0?"Train "+e.trainCount+" time"+(e.trainCount===1?"":"s")+(Number.isFinite(e.energy)?" · "+e.energy+" E":""):Number.isFinite(e.energy)?"Train · "+e.energy+" E":e.title;
      case "externalHappy":return "Coordinate Happiness boost";
      default:return e.title.replace(/^Suggested Switzerland rehabilitation$/i,"Switzerland rehab");
    }
  }
  // Independently pack label rows without moving their time anchors.
  // Presentation only: collapse a verified cycle's simultaneous steps,
  // never unrelated activities, different cycles or future action times.
  function railTrainingPins(pins){
    const groups=new Map(),result=[];
    for(const pin of pins){
      const e=pin.event;
      if(e.kind!=="training"||typeof e.cycleKey!=="string"||!e.cycleKey||typeof e.programLabel!=="string"||!e.programLabel){result.push(pin);continue;}
      const key=JSON.stringify([e.source,e.cycleKey,e.programLabel,e.railAt]);
      let group=groups.get(key);
      if(!group){group={pins:[],index:result.length};groups.set(key,group);result.push(pin);}
      group.pins.push(pin);
    }
    for(const group of groups.values()){
      if(group.pins.length<2)continue;
      const steps=group.pins.map(p=>p.event).sort((a,b)=>(a.sequence??0)-(b.sequence??0));
      const first=steps[0];
      result[group.index]={...group.pins[0],event:{...first,id:"rail-cycle:"+first.cycleKey+":"+first.railAt,title:"Training Cycle",action:null,railSteps:steps}};
    }
    return result;
  }
  function railDescriptorLayout(layout,now,canvasHeight){
    // Narrow independent duration lanes; only actual point events need
    // descriptor-column space. Leave a gap for the central time anchors.
    const lanePosition=lane=>(lane%2===0?-1:1)*(.5+Math.floor(lane/2));
    const laneOffset=lane=>lanePosition(lane)*13;
    const laneSlots=layout.bars.length?2*Math.ceil(layout.laneCount/2):0;
    const centerWidth=laneSlots?laneSlots*13+2:8,entries=[];
    for(const p of railTrainingPins(layout.pins))entries.push({event:p.event,at:p.event.railAt,role:"point"});
    entries.sort((a,b)=>a.at-b.at||(a.event.kind==="training"&&b.event.kind==="training"&&Number.isInteger(a.event.sequence)&&Number.isInteger(b.event.sequence)?a.event.sequence-b.event.sequence:0));
    const rowHeight=18,pitch=10,trees=[],flat=[],lastBySide={};
    const spacing=(a,b)=>a.height>rowHeight||b.height>rowHeight?20:pitch;
    for(const [i,entry] of entries.entries()){
      const anchor=(entry.at-now)/(layout.end-now)*canvasHeight;
      const height=Array.isArray(entry.event.railSteps)||entry.event.rehabCash||entry.event.railRehabStop?28:rowHeight;
      const item={...entry,anchor,height,side:entry.event.railRehabStop?"right":i%2?"right":"left",y:anchor+2};
      const prior=flat.at(-1),sameSide=lastBySide[item.side];
      item.y=Math.max(0,item.y,prior?prior.y+spacing(prior,item):0,sameSide?sameSide.y+sameSide.height:0);
      flat.push(item);lastBySide[item.side]=item;
      const previous=trees.at(-1);
      if(previous&&previous.at===item.at)previous.items.push(item);
      else trees.push({at:item.at,anchor,items:[item]});
    }
    // Never move a label above its own line to fit the window. Dense
    // labels may extend below the plot; the exact time scale stays fixed.
    return {trees,rowHeight,labelHeight:Math.max(canvasHeight,...flat.map(item=>item.y+item.height)),centerWidth,laneOffset,lanePosition,laneSlots};
  }
  // Shared one-pixel guides for points and duration boundaries. Use the
  // side nearest the duration lane; stop at the outside of the reserved
  // duration-column region even if another lane is in front of this bar.
  function railEdgeGuides(layout,packed,now,canvasHeight){
    const groups=new Map();
    function add(at,side,event,role){
      const key=side+":"+at;
      let group=groups.get(key);
      if(!group){group={at,side,anchor:(at-now)/(layout.end-now)*canvasHeight,marks:[]};groups.set(key,group);}
      group.marks.push({event,role});
    }
    for(const tree of packed.trees)for(const item of tree.items)add(tree.at,item.side,item.event,"point");
    for(const bar of layout.bars){
      const e=bar.event,side=e.railGuideSide==="left"?"left":packed.laneOffset(bar.lane)<0?"left":"right";
      const start=Math.max(now,e.start),end=Math.min(layout.end,e.end);
      add(start,side,e,e.start<now?"clipped-start":"start");
      add(end,side,e,e.end>layout.end?"clipped-end":"end");
      const cap=railCooldownThreshold(e);
      if(cap&&cap.at>start&&cap.at<end)add(cap.at,side,e,"threshold");
    }
    return [...groups.values()].sort((a,b)=>a.at-b.at||a.side.localeCompare(b.side));
  }
  function railDurationLabel(bar,canvasHeight){
    const e=bar.event,names={drug:"DRUG",jail:"JAIL",hospital:"HOSPITAL",medical:"MED",booster:"BOOSTER",chain:"CHAIN CD"},full=names[e.railColor]??railAction(e),short={medical:"MED",booster:"BOOST",chain:"CHAIN"};
    if(names[e.railColor]){
      const length=bar.height*canvasHeight/100,compact=short[e.railColor]??full;
      return {text:Array.from(full).length*5.6+6<=length?full:Array.from(compact).length*5.6+6<=length?compact:"",full};
    }
    const flag=railTravelLabel(e)&&Object.keys(railFlagAssets).find(token=>full.endsWith(token));
    const compact=flag?flag:short[e.railColor]??full,length=bar.height*canvasHeight/100;
    const complete=full+" · "+shortTime(e.end)+(bar.clipped?" ↓":"");
    const fit=text=>flag&&text.includes(flag)?Array.from(text.replace(flag,"").trim()).length*5.6+12+6<=length:Array.from(text).length*5.6+6<=length;
    return {text:fit(complete)?complete:fit(full)?full:fit(compact)?compact:"",full};
  }
  function railCashLabel(cost){
    return cost>=1000000?"$"+(Math.ceil(cost/10000)/100)+"M":cost>=1000?"$"+Math.ceil(cost/1000)+"k":"$"+cost;
  }
  function railCompactAction(e){
    if(e.action==="refill")return "Refill Energy";
    const title=railAction(e),shortened={"Daily resets & JP usage":"Daily reset","Natural addiction decay":"Addiction ↓","Company pay, work stats & JP":"Company pay","Education completion":"Education ends","Education completes":"Education ends","Virus processing":"VIRUS","Current virus completes":"VIRUS","Virus completes":"VIRUS"};
    return shortened[title]??title;
  }
  function railClusterLabel(events){
    return events.length===1?railAction(events[0]):events.every(e=>e.kind==="training"&&["Active training cycle","Optimal Budget forecast","Post-travel training forecast"].includes(e.source))?"Training Cycle":events.length+" events";
  }
  function railPopup(events){
    if(events.length===1&&Array.isArray(events[0].railSteps)){
      const e=events[0];
      const steps=e.railSteps.map(step=>'<div class="rail-popup-action activity-training"><time>'+shortTime(step.railAt)+'</time><span>'+esc(railAction(step))+'</span></div>'+(step.detail?'<small>'+esc(step.detail)+'</small>':"")).join("");
      return '<div class="rail-popup-heading">Training Cycle</div><strong class="rail-cycle-program">'+esc(e.programLabel)+'</strong><div class="rail-popup-date">'+esc(dateLabel(e.railAt))+' · TCT</div>'+steps+(e.source==="Active training cycle"?"":'<small>Forecast · not confirmed</small>');
    }
    if(events.length===1){const e=events[0];
      if(e.rehabCash){
        const x=e.rehabCash, money=n=>"$"+n.toLocaleString("en-US");
        return '<div class="rail-popup-heading">'+esc(e.title)+'</div><small>Estimated · '+esc(x.source)+'</small><div class="rail-cooldown-detail"><small>Rehab '+esc(money(x.rehabCost))+(x.fare?' · Flights '+esc(money(x.fare)):"")+'</small>'+(x.count!==null?'<small>Estimated sessions: '+esc(x.count)+'</small>':"")+(x.samples?'<small>Recent payments: '+esc(x.samples)+'</small>':"")+(x.penalty!==null?'<small>Current addiction penalty: '+esc(x.penalty)+'%</small>':"")+(x.last?'<small>Last logged payment: '+esc(money(x.last.cost))+' · '+esc(x.last.count)+' sessions · '+esc(x.last.reduction)+'% addiction removed</small>':"")+'<small>Actual cost may differ; current addiction points are not measured.</small></div>';
      }
      if(e.railRehabStop){
        const s=e.railRehabStop;
        return '<div class="rail-popup-heading">'+(s.needsRehab===false?"Stock up / return":"Rehab &amp; stock up")+'</div><div class="rail-cooldown-detail">'+
          '<small>'+esc(s.abroad?"Already in "+(s.destination??"Switzerland"):time(s.arrival)+" · Arrive in "+(s.destination??"Switzerland"))+'</small>'+
          '<small>'+esc(time(s.rehabAt)+(s.needsRehab===false?" · Review purchases":" · Rehab and purchase items"))+'</small>'+
          '<small>'+esc(time(s.returnStart)+" · Depart for Torn")+'</small>'+
          '<small>'+esc(time(s.tripEnd)+" · Estimated return")+'</small>'+
          (s.reservedUntil>s.tripEnd?'<small>'+esc("Scheduling reservation until "+time(s.reservedUntil))+'</small>':"")+
          (s.live?'<small>'+esc((s.destination==="Switzerland"&&Number.isFinite(s.penalty)?"Addiction penalty: "+s.penalty+"%. ":"")+"Return based on configured travel mode.")+'</small>':"")+
          '<small>Illustrative minute spacing only. Complete manual actions promptly; do not wait for these timestamps.</small></div>';
      }
      if(e.railBar&&e.kind==="travel"){
        const same=dateLabel(e.start)===dateLabel(e.end),timing=same?dateLabel(e.start)+" · "+shortTime(e.start)+"–"+shortTime(e.end)+" TCT":time(e.start)+" → "+time(e.end);
        return '<div class="activity-timeline-detail-row activity-travel"><strong>'+railLabelHtml(railAction(e),e)+'</strong><span>'+esc(timing)+'</span>'+(/proposal|forecast|estimate|calculated/i.test(e.source??"")?'<small>Estimated</small>':"")+(Number.isFinite(e.railReservedUntil)&&e.railReservedUntil>e.end?'<small>'+esc("Scheduling reservation until "+time(e.railReservedUntil))+'</small>':"")+(e.railReturnMode?'<small>'+esc("Configured travel mode: "+e.railReturnMode)+'</small>':"")+'</div>';
      }
      if(e.railBar)return timelineDetail(e)+railCooldownDetail(e);return '<div class="rail-popup-date">'+esc(dateLabel(e.railAt??e.start))+' · TCT</div><div class="rail-popup-action activity-'+esc(e.kind)+'"><time>'+shortTime(e.railAt??e.start)+'</time><span>'+railLabelHtml(railAction(e),e)+'</span></div>'+(e.recoveryReview?'<small>Recovery review required</small>':/forecast|proposal|tentative|projected|estimated/i.test(e.source??"")?'<small>Estimate · not confirmed</small>':"");}
    const ordered=events.map((e,i)=>({e,i})).sort((a,b)=>(a.e.railAt??a.e.start)-(b.e.railAt??b.e.start)||(a.e.kind==="training"&&b.e.kind==="training"&&Number.isInteger(a.e.sequence)&&Number.isInteger(b.e.sequence)?a.e.sequence-b.e.sequence:a.i-b.i)).map(x=>x.e);
    let date="";
    return '<div class="rail-popup-heading">'+esc(railClusterLabel(ordered))+' · TCT</div>'+ordered.map(e=>{
      const at=e.railAt??e.start,day=dateLabel(at),heading=day!==date?'<div class="rail-popup-date">'+esc(day)+'</div>':"";date=day;
      const qualifier=timelineStatus(e)==="Tentative / calculated"?" · estimate":e.recoveryReview?" · recovery review":"";
      return heading+'<div class="rail-popup-action activity-'+esc(e.kind)+'"><time>'+shortTime(at)+'</time><span>'+esc(railAction(e)+qualifier)+'</span></div>';
    }).join("");
  }
  function renderRailSchedule(rows,now,view="timeline",hours=24,agendaDays=null){
    const allowed=[12,24,36,48];if(!allowed.includes(hours))hours=24;
    const canvasHeight=Math.max(480,hours*20);
    let seq=0;const templates=[];
    const button=(events,label,cls,style="",role="")=>{
      const id="rail-"+seq++,e=events[0],key=JSON.stringify([role,events.map(x=>[x.id,x.start,x.end])]);
      templates.push('<template data-activity-timeline-content="'+id+'">'+railPopup(events)+'</template>');
      return '<button type="button" class="'+cls+'" style="'+style+'" data-activity-timeline-item="'+id+'" data-activity-event-key="'+esc(key)+'" aria-haspopup="dialog" aria-pressed="false" title="'+esc(events.map(x=>x.title+(x.railSteps?" · "+x.programLabel:"")+" · "+time(x.railAt??x.start)+(x.railBar&&x.end>x.start?" to "+time(x.end):"")).join("\n"))+'" aria-label="'+esc(events.map(x=>x.title+(x.railSteps?" · "+x.programLabel:"")+" · "+time(x.start)+(x.end>x.start?" to "+time(x.end):"")).join("; "))+'">'+(role==="duration"?'<span class="rail-duration-label'+(railTravelLabel(e)&&Object.keys(railFlagAssets).some(flag=>label.includes(flag))?' is-flagged':'')+'">'+railLabelHtml(label,e,false,true)+'</span>':role==="point"&&Array.isArray(e.railSteps)?'<span class="rail-cycle-line">Training</span><span class="rail-cycle-line">Cycle</span>':role==="point"&&e.rehabCash?'<span class="rail-cycle-line">'+esc(railCashLabel(e.rehabCash.cost))+'</span><span class="rail-cycle-line">for rehab</span>':role==="point"&&e.railRehabStop?(e.railRehabStop.needsRehab===false?'<span class="rail-cycle-line">Stock up</span><span class="rail-cycle-line">/ return</span>':'<span class="rail-cycle-line">Rehab</span><span class="rail-cycle-line">&amp; stock up</span>'):railLabelHtml(label,e,role==="point"))+'</button>';
    };
    let body="";
    if(view==="timeline"){
      const layout=railLayout(rows,now,hours),ticks=[];
      // TCT-aligned quarter-hour ticks, identical on both edge rulers.
      // Keep the first hour tick even when its text would collide with NOW.
      const step=H/4;
      for(let at=Math.ceil(now/step)*step;at<=layout.end;at+=step){
        const top=(at-now)/(layout.end-now)*100,kind=at%H===0?"hour":at%(H/2)===0?"half":"quarter";
        const label=kind==="hour"&&top*canvasHeight/100>=12?'<span>'+esc(shortTime(at))+(at%D===0?'<small>'+esc(dateLabel(at))+'</small>':"")+'</span>':"";
        ticks.push('<div class="rail-time-tick is-'+kind+'" data-tick-at="'+at+'" style="--top:'+top+'%">'+label+'</div>');
      }
      const ruler=side=>'<div class="rail-time-ruler is-'+side+'" aria-hidden="true">'+ticks.join("")+'<div class="rail-time-now">NOW</div></div>';
      const packed=railDescriptorLayout(layout,now,canvasHeight),{trees,rowHeight,labelHeight,centerWidth,laneOffset,lanePosition,laneSlots}=packed;
      const colorClass=e=>"activity-"+e.kind+" rail-color-"+(e.railColor??"event");
      const bars=layout.bars.map(b=>{
        const label=railDurationLabel(b,canvasHeight);
        const fill=railCooldownFill(b,now,layout.end);
        const hard=["drug","jail","hospital","flight"].includes(b.event.railColor)||b.event.kind==="travel";
        return button([b.event],label.text,"rail-time-bar "+colorClass(b.event)+(b.event.recoveryReview?" is-review":"")+(b.clipped?" is-clipped":"")+(label.text?"":" is-short")+(fill!==null?" is-cumulative"+(b.event.cooldownCap.estimated?" is-cap-estimate":""):hard?" is-hard":""),
          "--top:"+b.top+"%;--duration:"+b.height+"%;--lane-offset:"+laneOffset(b.lane)+"px;--lane-position:"+lanePosition(b.lane)+(fill!==null?";--cap-fill:"+fill.toFixed(5)+"%":""),"duration");
      }).join("");
      // All point and duration boundary guides begin at the same outer
      // edge as ruler ticks. Coincident marks share a color-segmented line.
      const guides=railEdgeGuides(layout,packed,now,canvasHeight).map(group=>{
        const clipped=group.marks.every(mark=>mark.role.startsWith("clipped-"));
        const colors=[...new Set(group.marks.map(mark=>colorClass(mark.event)))];
        return '<span class="rail-edge-hash is-'+group.side+'" data-guide-at="'+group.at+'" data-guide-roles="'+group.marks.map(mark=>mark.role).join(" ")+'" data-clipped="'+clipped+'" style="--anchor-y:'+group.anchor+'px" aria-hidden="true">'+colors.map(cls=>'<i class="'+cls+'"></i>').join("")+'</span>';
      }).join("");
      const pins=trees.map(tree=>{
        const sides=["left","right"].map(side=>{
          const items=tree.items.filter(item=>item.side===side);if(!items.length)return "";
          const last=Math.max(...items.map(item=>item.y+2));
          if(last<=tree.anchor+4)return "";
          return '<div class="rail-event-side is-'+side+'"><span class="rail-edge-leader" style="--spine-top:'+tree.anchor+'px;--spine-height:'+(last-tree.anchor)+'px" aria-hidden="true"></span></div>';
        }).join("");
        const branches=tree.items.map(item=>{
          const e=item.event;
          return '<div class="rail-tree-branch is-'+item.side+(Array.isArray(e.railSteps)?" is-cycle":"")+'" data-rail-role="point" style="--row-y:'+item.y+'px;--row-height:'+item.height+'px">'+button([e],railCompactAction(e),"rail-tree-action "+colorClass(e)+(Array.isArray(e.railSteps)||e.rehabCash||e.railRehabStop?" rail-cycle-label":""),"","point")+'</div>';
        }).join("");
        return '<div class="rail-event-tree" data-rail-at="'+tree.at+'">'+sides+branches+'</div>';
      }).join("");
      body='<div class="rail-time-scroll" data-hours="'+hours+'" data-dense="'+(labelHeight>canvasHeight)+'" tabindex="0" role="region" aria-label="Vertical timeline, '+hours+' hours"><div class="rail-time-canvas" style="--height:'+canvasHeight+'px;--label-extra:'+Math.max(0,labelHeight-canvasHeight)+'px;--ideal-center-width:'+centerWidth+'px;--lane-slots:'+Math.max(1,laneSlots)+'" data-duration-lanes="'+laneSlots+'">'+ruler("left")+ruler("right")+'<div class="rail-time-plot"><div class="rail-time-bars">'+bars+'</div><div class="rail-time-markers">'+guides+pins+'</div></div></div></div>';
      if(!layout.bars.length&&!layout.pins.length)body+='<p class="rail-snapshot-note">No scheduled activities in this window.</p>';
    }else{
      const start=Math.floor(now/D)*D,finishRange=now+([1,2,3,7].includes(agendaDays)?agendaDays*D:hours*H);
      const dayCount=Math.ceil((finishRange-start)/D);
      body='<div class="rail-schedule-days">'+Array.from({length:dayCount},(_,i)=>{
        const day=start+i*D,finish=Math.min(day+D,finishRange),from=Math.max(now,day);
        const entries=rows.filter(e=>e.railBar?e.start<finish&&e.end>from:e.railAt>=from&&e.railAt<finish).sort((a,b)=>Math.max(from,a.railAt)-Math.max(from,b.railAt));
        if(!entries.length)return "";
        const lines=entries.map(e=>button([e],(e.railBar?shortTime(Math.max(from,e.start))+"–"+(e.end>=day+D?"24:00":shortTime(Math.min(e.end,finish))):shortTime(e.railAt))+" · "+railAction(e),"rail-schedule-event activity-"+e.kind)).join("");
        return '<section class="rail-schedule-day"><h4>'+esc(dateLabel(day))+' · TCT</h4>'+lines+'</section>';
      }).join("")+'</div>';
      if(!rows.some(e=>e.railBar?e.start<finishRange&&e.end>now:e.railAt>=now&&e.railAt<finishRange))body+='<p class="rail-snapshot-note">No scheduled activities in this window.</p>';
    }
    return '<div data-activity-timeline class="rail-schedule-chart">'+body+'<div class="activity-timeline-tooltip activity-event-popup" data-activity-timeline-popup role="dialog" aria-label="Activity details" hidden></div>'+templates.join("")+'</div>';
  }
  function settingsDialog(onChange,button){
    if(document.querySelector(".activity-settings-dialog[open]"))return;
    const s=settings(),id=owner(),d=document.createElement("dialog");
    d.className="restock-settings-dialog activity-settings-dialog";
    const field=(label,k,min,max)=>'<label>'+label+' <input type="number" name="'+k+'" min="'+min+'" max="'+max+'" value="'+s[k]+'" required></label>';
    d.innerHTML='<form><header><h2>Activity scheduling</h2><button type="button" data-close aria-label="Close">×</button></header><div class="activity-settings-fields">'+
      field("Preventive rehab (%)","preferred",3,3)+field("Rehab recommended (%)","recommended",0,9)+field("Restrict drugs (%)","restrict",0,9)+field("Pre-war penalty target (%)","prewar",0,9)+
      '<label>Switzerland travel <select name="travel">'+Object.keys(travelTimes).map(k=>'<option value="'+k+'" '+(k===s.travel?"selected":"")+'>'+k+' ('+travelTimes[k]+' min each way)</option>').join("")+'</select></label>'+
      field("Rehab scheduling allowance (min)","rehabMinutes",15,180)+field("Estimated rehab sessions","rehabSessions",1,100)+
      '<label><input type="checkbox" name="sharedBudget" '+(s.sharedBudget?"checked":"")+'> Reserve war and rehab expenses from weekly training budget</label>'+
      field("War cash reserve ($)","warReserve",0,1e12)+field("Rehab cash reserve ($)","rehabReserve",0,1e12)+
      '<label>Travel / racing preference <select name="activityPriority">'+[["balanced","Balanced"],["travel","Travel review first"],["racing","Racing first"]].map(([k,label])=>'<option value="'+k+'" '+(k===s.activityPriority?"selected":"")+'>'+label+'</option>').join("")+'</select></label>'+
      field("Minimum expected trip profit ($)","minimumTripValue",0,1e12)+field("Minimum full-load chance (%)","minimumTripChance",0,100)+field("Maximum Xanax delay (min)","xanaxDelayMinutes",0,15)+
      '<small>Full-load chance uses at least the Financial Risk floor (Low 90%, Medium 75%, High 55%). A zero profit threshold still requires positive expected profit. Xanax delay applies only to an independent future dose, never war, events or a locked jump. Travel reviews are not departure instructions.</small>'+
      '<small>Travel mode and rehab session count are user estimates. The itinerary shows a two-minute stop; unused scheduling allowance remains reserved after the estimated return. Rehab does not clear drug cooldown. No trips or game actions are executed automatically.</small></div><footer><small role="status"></small><button type="submit">Save</button></footer></form>';
    document.body.append(d);d.querySelector("[data-close]").onclick=()=>d.close();d.addEventListener("close",()=>{d.remove();button?.focus();},{once:true});
    d.querySelector("form").onsubmit=e=>{e.preventDefault();if(id!==owner()){d.close();return;}const f=new FormData(e.currentTarget),v={...s};for(const k of ["preferred","recommended","restrict","prewar","rehabMinutes","rehabSessions","warReserve","rehabReserve","minimumTripValue","minimumTripChance","xanaxDelayMinutes"])v[k]=Number(f.get(k));v.travel=f.get("travel");v.activityPriority=f.get("activityPriority");v.sharedBudget=f.has("sharedBudget");if(v.preferred>v.recommended||v.recommended>v.restrict){d.querySelector('[role="status"]').textContent="Use ascending thresholds.";return;}if(!write("settings",v)){d.querySelector('[role="status"]').textContent="Could not save.";return;}d.close();onChange();};
    d.showModal();
  }
  function expenseForm(){
    const entries=spendLedger().filter(e=>e.at>Date.now()-W).sort((a,b)=>b.at-a.at);
    return '<form class="activity-manual-form" data-activity-spend><strong>Record actual war / rehab expense</strong><label>Category <select name="kind"><option value="war">War</option><option value="rehab">Rehab</option></select></label><label>Cash spent ($) <input name="cost" type="number" min="0" step="1" required></label><button type="submit">Record expense</button><small>Do not duplicate rehab fees already confirmed by the API.</small><small role="status"></small></form><div class="activity-agenda">'+entries.map(e=>'<div class="activity-event activity-'+esc(e.kind)+'"><time>'+esc(dateLabel(e.at))+'</time><div><strong>$'+e.cost.toLocaleString("en-US")+'</strong><small>'+esc(kinds[e.kind]+" · "+e.source)+'</small></div></div>').join("")+'</div>';
  }
  function manualForm(){
    return '<form class="activity-manual-form" data-activity-form><label>Activity <input name="title" maxlength="100" required placeholder="Faction chain"></label><label>Category <select name="kind">'+Object.entries(kinds).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join("")+'</select></label><label>Start (TCT) <input type="datetime-local" name="start" required></label><label>End (TCT) <input type="datetime-local" name="end" required></label><label><input type="checkbox" name="blocking" checked> Reserve time (pause training)</label><small>Manual War activities also calculate a four-Xanax preparation cutoff when automatic war mode is enabled.</small><button type="submit">Add activity</button><small role="status"></small></form>';
  }
  function wire(view,onChange){
    if(view.dataset.activityBound==="1")return;view.dataset.activityBound="1";timelineInteraction(view);
    view.addEventListener("click",e=>{
      const mode=e.target.closest("[data-activity-view]"),remove=e.target.closest("[data-activity-remove]");
      if(mode){write("settings",{...settings(),view:mode.dataset.activityView});onChange();}
      else if(remove){removeEvent(remove.dataset.activityRemove);onChange();}
    });
    view.addEventListener("submit",e=>{
      if(e.target.matches("[data-activity-spend]")){
        e.preventDefault();const f=new FormData(e.target),cost=Number(f.get("cost"));
        if(recordSpend({id:"manual-"+Date.now(),kind:f.get("kind"),at:Date.now(),cost,source:"Manual confirmation"}))onChange();else e.target.querySelector('[role="status"]').textContent="Unable to save expense.";
        return;
      }
      if(!e.target.matches("[data-activity-form]"))return;e.preventDefault();const f=new FormData(e.target),start=Date.parse(f.get("start")+"Z"),end=Date.parse(f.get("end")+"Z");
      if(saveEvent({id:"manual-"+Date.now(),title:String(f.get("title")),kind:f.get("kind"),start,end,blocking:f.has("blocking")}))onChange();else e.target.querySelector('[role="status"]').textContent="Check the times and storage availability.";
    });
  }
  return {settings,events,saveEvent,removeEvent,warWindow,warRefillReserved,warPreparation,addiction,addictionSnapshot,budget,rehabEstimate,rehabCostEstimate,rehabDuration,limits,conflicts,rehabWindow,rehabSnapshot,reconcileRehab,spendLedger,recordSpend,weeklySpend,activityFresh,externalEvents,warAttackSummary,schedule,timelineControlSettings,saveTimelineControls,timelineWindow,timelineLayout,renderTimeline,renderModeTimeline,tickTimeline,dailyItemValues,railCooldownCaps,railCooldownThreshold,railCooldownFill,railLiveTravel,travelRoute,travelOpportunities,merchandiseOpportunities,trainingReturnWindow,trainingReturnInputs,railEvents,railLayout,railDescriptorLayout,railEdgeGuides,railDurationLabel,renderRailSchedule,timelineInteraction,render,settingsDialog,manualForm,expenseForm,wire,time,kinds};
})();
