"use strict";
/* Typed validation for the V1 training session and interrupted-cycle archive.
 * This module validates evidence, not the safety or accuracy of executing it.
 * Nothing here writes to the runnable training-session key. */
const tornTrainingRecovery=(()=>{
  const prefix="torn-city-guide:", maxSeconds=7*86400+3600, maxRows=2000;
  const own=(o,k)=>Object.hasOwn(o,k);
  const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const shape=(x,keys,required=keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k))&&required.every(k=>own(x,k));
  const num=(x,lo=0,hi=Number.MAX_SAFE_INTEGER)=>typeof x==="number"&&Number.isFinite(x)&&x>=lo&&x<=hi;
  const int=(x,lo=0,hi=Number.MAX_SAFE_INTEGER)=>num(x,lo,hi)&&Number.isInteger(x);
  const str=(x,max=200)=>typeof x==="string"&&x.length>0&&x.length<=max;
  const opt=(x,fn)=>x===undefined||fn(x);
  const nullable=(x,fn)=>x===null||fn(x);
  const bool=x=>typeof x==="boolean";
  const date=x=>int(x,0,8640000000000000);
  const observed=(x,now)=>date(x)&&x<=now+1000;
  const seconds=x=>num(x,0,maxSeconds);
  const stat=x=>num(x,0,1e24);
  const amount=x=>num(x,0,Number.MAX_SAFE_INTEGER);
  const templates={natural:"Natural training",maxenergy:"Maximum Energy",mini:"Mini jump",low:"Low-stat jump",jump:"Happy jump",maxhappy:"99k Happy jump",custom:"Custom",prewarxanax:"Xanax Training",prewarrefill:"Refill Training",candytrain:"Candy Training"};
  const names={strength:"Strength",defense:"Defense",speed:"Speed",dexterity:"Dexterity"};
  const actionTypes=["xanax","ecstasy","candy","dvd","train","refill","externalHappy"],costTypes=actionTypes.filter(x=>x!=="train");
  const costs=x=>shape(x,costTypes)&&Object.values(x).every(n=>int(n,0,1e7));
  const state=x=>shape(x,["energy","happy","drug","booster","stat"])&&num(x.energy,0,1e6)&&num(x.happy,0,1e6)&&num(x.drug,0,30*86400)&&num(x.booster,0,30*86400)&&stat(x.stat);
  const waits=x=>Array.isArray(x)&&x.length<=maxRows&&x.every(w=>shape(w,["reason","duration","end"],["duration","end"])&&opt(w.reason,v=>nullable(v,y=>str(y,200)))&&seconds(w.end)&&num(w.duration,Number.MIN_VALUE,w.end));
  function action(a){
    if(!shape(a,["type","at","end","quantity","energy","before","after","reason","midnightRefill","waitsBefore"],["type","at","end","quantity","energy","before","after","reason"])||!actionTypes.includes(a.type)||!seconds(a.at)||!num(a.end,a.at,maxSeconds)||!int(a.quantity,1,10000)||!state(a.before)||!state(a.after)||!nullable(a.reason,x=>str(x,200))||!opt(a.midnightRefill,x=>x===true&&a.type==="refill")||!opt(a.waitsBefore,waits))return false;
    if(a.waitsBefore?.some(w=>w.end>a.at+1e-6))return false;
    if(a.type==="train")return num(a.energy,Number.MIN_VALUE,1e6)&&Math.abs(a.before.energy-a.after.energy-a.energy)<1e-6&&a.after.stat>=a.before.stat;
    return a.energy===null;
  }
  function rows(a){
    return Array.isArray(a)&&a.length<=maxRows&&a.every((x,i)=>action(x)&&(!i||x.at>=a[i-1].end-1e-6));
  }
  function mapOf(x,count,check,complete=false){
    if(!obj(x)||Object.keys(x).length>count)return false;
    if(complete&&Object.keys(x).length!==count)return false;
    return Object.entries(x).every(([k,v])=>/^(0|[1-9][0-9]*)$/.test(k)&&int(Number(k),0,count-1)&&check(v,Number(k)));
  }
  function prefixValid(completed,recovered,count,started,now){
    if(!mapOf(completed,count,x=>x===null||observed(x,now)&&x>=started,true)||!opt(recovered,x=>mapOf(x,count,v=>v===true)))return false;
    let previous=started;
    for(let i=0;i<count;i++){
      const t=completed[i];if(t===null){if(recovered?.[i]!==true)return false;continue;}
      if(t<previous)return false;previous=t;
    }
    return true;
  }
  const period=x=>shape(x,["days","gain","value","energy","costs"])&&[1,7,28].includes(x.days)&&nullable(x.gain,stat)&&nullable(x.value,amount)&&nullable(x.energy,n=>num(n,0,1e8))&&nullable(x.costs,costs);
  const sequence=x=>Array.isArray(x)&&x.length>0&&x.length<=maxRows&&x.every((r,i)=>shape(r,["id","start","at","gain","logStart","used","costs","reason","optimized","partial"],["id","start","at","gain"])&&own(templates,r.id)&&seconds(r.start)&&num(r.at,r.start,maxSeconds)&&stat(r.gain)&&(!i||r.start>=x[i-1].at-1e-6)&&opt(r.logStart,n=>int(n,0,100000))&&opt(r.used,n=>num(n,0,1e8))&&opt(r.costs,costs)&&opt(r.reason,n=>["window","blocked"].includes(n))&&opt(r.optimized,bool)&&opt(r.partial,n=>n===true&&i===x.length-1));
  const timing=x=>shape(x,["xanaxCD","ecstasyCD","boosterCap","candyCD","dvdCD"])&&Object.values(x).every(n=>num(n,0,30*86400));
  function watch(x,index,now){
    if(!shape(x,["index","sample","issue"],["index","sample"])||x.index!==index||!opt(x.issue,y=>str(y,300)))return false;
    const s=x.sample;
    if(s===null)return true;
    return shape(s,["at","barAt","cdAt","statAt","refillAt","energy","cap","happy","maxHappy","drug","booster","stat","refillUsed"])&&["at","barAt","cdAt","statAt","refillAt"].every(k=>observed(s[k],now))&&s.at===Math.min(s.barAt,s.cdAt)&&num(s.energy,0,1e6)&&num(s.cap,1,1e6)&&num(s.happy,0,1e6)&&num(s.maxHappy,0,1e6)&&num(s.drug,0,30*86400)&&num(s.booster,0,30*86400)&&nullable(s.stat,stat)&&nullable(s.refillUsed,bool);
  }
  // Review envelopes are supplied by a future verified API adapter. These
  // validators cannot authenticate API origin on their own. Require all
  // channels coherent, uncached, owner/stat bound and mutually disjoint.
  const sampleKeys=["barAt","cdAt","statAt","refillAt"];
  const low=e=>Math.min(...sampleKeys.map(k=>e.sample[k]));
  const high=e=>Math.max(...sampleKeys.map(k=>e.sample[k]));
  function observation(e,id,statKey,now){
    if(!shape(e,["playerId","source","statKey","sample"])||!str(e.playerId,15)||!/^[1-9][0-9]{0,14}$/.test(e.playerId)||
      (id!==null&&e.playerId!==id)||e.source!=="API"||e.statKey!==statKey||!e.sample||
      !watch({index:0,sample:e.sample},0,now))return false;
    const s=e.sample;
    return sampleKeys.every(k=>s[k]>0&&s[k]<=now)&&high(e)-low(e)<=5000&&s.stat!==null&&typeof s.refillUsed==="boolean"&&
      sampleKeys.every(k=>Math.floor(s[k]/86400000)===Math.floor(low(e)/86400000));
  }
  // Narrow subset of the existing detectWatchedAction policy, with
  // additional quantity, coherence and unrelated-change checks. A match
  // is evidence consistent with one action, not proof of a game event.
  function observedMatch(step,b,a,timing,gymCost){
    if(!step||low(a)<=high(b)||high(a)-low(b)>180000)return false;
    const before=b.sample,after=a.sample,elapsed=(after.at-before.at)/1000;
    if(before.cap!==after.cap||before.maxHappy!==after.maxHappy)return false;
    const regen=Math.ceil(elapsed/300)*5+5,energy=after.energy-before.energy,happy=after.happy-before.happy;
    const drug=after.drug-Math.max(0,before.drug-(after.cdAt-before.cdAt)/1000);
    const boost=after.booster-Math.max(0,before.booster-(after.cdAt-before.cdAt)/1000);
    const quietDrug=Math.abs(drug)<=10,quietBoost=Math.abs(boost)<=10;
    const quietStat=before.stat===after.stat,quietRefill=before.refillUsed===after.refillUsed;
    const sameDay=Math.floor(low(b)/86400000)===Math.floor(high(a)/86400000);
    if(!sameDay)return false; // no midnight reset ambiguity for any pair
    if(step.type==="xanax"||step.type==="ecstasy"){
      if(step.quantity!==1||before.drug!==0||!quietBoost||!quietStat||!quietRefill||drug<=1800)return false;
      if(step.type==="xanax"){
        const expected=Math.min(250,Math.max(0,1000-before.energy));
        return expected>0&&energy>=expected-5&&energy<=expected+regen&&Math.abs(happy)<=25&&Math.abs(drug-timing.xanaxCD)<=5400+elapsed;
      }
      const expected=Math.min(99999,before.happy*2)-before.happy;
      return expected>0&&happy>=Math.max(1,expected-25)&&happy<=expected+25&&Math.abs(energy)<=regen&&Math.abs(drug-timing.ecstasyCD)<=3600+elapsed;
    }
    if(step.type==="candy"||step.type==="dvd"){
      const unit=step.type==="candy"?timing.candyCD:timing.dvdCD,tolerance=60+elapsed;
      const expected=step.after.happy-step.before.happy;
      // Refuse indistinguishable adjacent quantities and unverified Max
      // Candy. Only a fixed batch compatible with both signals qualifies.
      return step.reason!=="Manual Max Candy; quantity unverified"&&unit>2*tolerance&&expected>0&&quietDrug&&quietStat&&quietRefill&&
        Math.abs(energy)<=regen&&Math.abs(boost-step.quantity*unit)<=tolerance&&happy>=Math.max(1,expected-25)&&happy<=expected+25;
    }
    if(step.type==="refill")return step.quantity===1&&quietDrug&&quietBoost&&quietStat&&Math.abs(happy)<=25&&
      before.refillUsed===false&&after.refillUsed===true&&before.energy<before.cap&&after.energy===after.cap;
    if(step.type==="train")return quietDrug&&quietBoost&&quietRefill&&after.stat>before.stat&&step.energy>=gymCost&&
      Number.isInteger(step.energy/gymCost)&&-energy===step.energy&&happy<=25;
    return false;
  }
  function validSession(x,now=Date.now(),playerId=null){
    const required=["version","label","source","stat","statKey","budget","excludeOwned","confirmedSpend","periods","drugRisk","started","index","actions","cycleSpend","notBefore","completed","timing","gym","maxEnergy"];
    const keys=[...required,"sequence","deadline","recovered","lastConfirmed","drugUntil","boosterUntil","refillDay","statCheckpoint","watch","manualConfirmations","observedConfirmations","observationBaseline"];
    if(!shape(x,keys,required)||x.version!==1||!Object.values(templates).includes(x.label)||!["natural","optimal-budget"].includes(x.source)||!own(names,x.statKey)||names[x.statKey]!==x.stat||!nullable(x.budget,amount)||!bool(x.excludeOwned)||!amount(x.confirmedSpend)||!bool(x.drugRisk)||!observed(x.started,now)||!rows(x.actions)||!x.actions.length||!int(x.index,0,x.actions.length)||!nullable(x.cycleSpend,amount)||!date(x.notBefore)||!timing(x.timing)||!shape(x.gym,["name","energy","estimated"],["name","energy"])||!str(x.gym.name,120)||!int(x.gym.energy,1,1000)||!opt(x.gym.estimated,bool)||!int(x.maxEnergy,1,10000))return false;
    if(!Array.isArray(x.periods)||x.periods.length!==3||!x.periods.every(period)||new Set(x.periods.map(p=>p.days)).size!==3||!opt(x.sequence,sequence)||!opt(x.deadline,v=>nullable(v,date)))return false;
    if(x.sequence&&templates[x.sequence[0].id]!==x.label)return false;
    if(x.source==="natural"&&x.label!==templates.natural)return false;
    if(x.actions.some(a=>a.type==="dvd"&&x.label!==templates.jump||a.type==="externalHappy"&&x.label!==templates.maxhappy)||x.drugRisk!==x.actions.some(a=>["xanax","ecstasy"].includes(a.type)))return false;
    if(!prefixValid(x.completed,x.recovered,x.index,x.started,now))return false;
    if(!opt(x.lastConfirmed,v=>observed(v,now)&&v>=x.started)||!opt(x.drugUntil,date)||!opt(x.boosterUntil,date)||!opt(x.refillDay,v=>int(v,0,Math.floor(now/86400000)))||!opt(x.statCheckpoint,v=>shape(v,["actual","projected"])&&stat(v.actual)&&stat(v.projected))||!opt(x.watch,v=>watch(v,x.index,now)))return false;
    if(Object.values(x.completed).some(t=>t!==null&&(x.lastConfirmed===undefined||t>x.lastConfirmed)))return false;
    // Exact partition: legacy sessions remain readable, but transactional
    // sessions cannot mix unattributed recovered prefixes with evidence.
    if(own(x,"observedConfirmations")||own(x,"observationBaseline")){
      if(!own(x,"manualConfirmations"))return false;
    }
    if(own(x,"manualConfirmations")){
      const m=x.manualConfirmations,o=own(x,"observedConfirmations")?x.observedConfirmations:{},r=own(x,"recovered")?x.recovered:{};
      const cost=(v,i)=>nullable(v,n=>int(n))&&(x.actions[i].type!=="train"||v===0||v===null);
      if(!mapOf(m,x.index,(v,i)=>shape(v,["at","estimatedCost","baseline"],["at","estimatedCost"])&&v.at===x.completed[i]&&
        observed(v.at,now)&&v.at!==null&&cost(v.estimatedCost,i)&&(!own(v,"baseline")||observation(v.baseline,playerId,x.statKey,now)))||
        !mapOf(o,x.index,(v,i)=>shape(v,["baseline","after","estimatedCost"])&&cost(v.estimatedCost,i)&&
          observation(v.baseline,playerId,x.statKey,now)&&observation(v.after,v.baseline.playerId,x.statKey,now)&&
          observedMatch(x.actions[i],v.baseline,v.after,x.timing,x.gym.energy))||
        !mapOf(r,x.index,v=>v===true)||Object.keys(r).length!==Object.keys(o).length||
        (own(x,"recovered")&&!Object.keys(o).length)||own(x,"watch"))return false;
      let total=0,previous=x.started-1,refillDay=null,boundOwner=playerId;
      for(let i=0;i<x.index;i++){
        const manual=own(m,i),obs=own(o,i);
        if(manual===obs||obs!==own(r,i))return false;
        const v=manual?m[i]:o[i];
        if(manual){
          if(v.at<=previous)return false;
          if(own(v,"baseline")){
            if(low(v.baseline)<=previous||high(v.baseline)>=v.at||boundOwner!==null&&v.baseline.playerId!==boundOwner)return false;
            boundOwner=v.baseline.playerId;
          }
          previous=v.at;
        }else{
          if(x.completed[i]!==null||low(v.baseline)<=previous||boundOwner!==null&&v.baseline.playerId!==boundOwner)return false;
          boundOwner=v.baseline.playerId;previous=high(v.after);
        }
        total+=v.estimatedCost??0;
        if(!Number.isSafeInteger(total))return false;
        if(x.actions[i].type==="refill"){
          const day=Math.floor(previous/86400000);
          if(day===refillDay)return false;
          refillDay=day;
        }
      }
      if(total!==x.confirmedSpend||(x.index?x.lastConfirmed!==previous:own(x,"lastConfirmed"))||
         (refillDay===null?own(x,"refillDay"):x.refillDay!==refillDay))return false;
      if(own(x,"observationBaseline")){
        const b=x.observationBaseline;
        if(x.index>=x.actions.length||!observation(b,boundOwner,x.statKey,now)||low(b)<=previous||
          low(b)<x.notBefore||x.deadline!=null&&high(b)>=x.deadline)return false;
      }
    }
    return true;
  }
  // Exact retirement proof is dormant until transactional session writers
  // and compatible portable recovery are approved. Retain the original
  // session bytes and, for a hold, its complete original stage envelope.
  function retirementSession(proof,playerId,now=Date.now()){
    const id=String(playerId);
    reviewKey(id);
    if(!shape(proof,["playerId","kind","sessionRaw","stageRaw"])||proof.playerId!==id||
      !["active","held"].includes(proof.kind)||!str(proof.sessionRaw,500000))throw Error("Invalid retirement evidence or owner");
    const session=JSON.parse(proof.sessionRaw);
    if(!validSession(session,now,id))throw Error("Invalid retirement session");
    if(proof.kind==="active"){
      if(proof.stageRaw!==null)throw Error("Active session has recovery evidence");
    }else{
      if(!str(proof.stageRaw,500000))throw Error("Missing held recovery evidence");
      const stage=parseStage(proof.stageRaw,id,now);
      if(JSON.stringify(stage.session)!==proof.sessionRaw)throw Error("Held session bytes differ");
    }
    return session;
  }
  function matchesRetirement(e,now,playerId){
    try{
      const s=retirementSession(e.retirement,playerId??e.retirement.playerId,now);
      const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      return e.reason==="Energy review"&&e.started===s.started&&e.label===s.label&&
        same(e.confirmed,s.actions.slice(0,s.index))&&same(e.completed,s.completed)&&
        e.confirmedSpend===s.confirmedSpend&&e.reservedSpend===s.cycleSpend&&
        (s.lastConfirmed??s.started)<=e.ended&&(!s.index?s.confirmedSpend===0:true)&&
        (e.retirement.kind!=="held"||parseStage(e.retirement.stageRaw,e.retirement.playerId,now).restoredAt<=e.ended);
    }catch{return false;}
  }
  function validHistory(x,now=Date.now(),playerId=null){
    return Array.isArray(x)&&x.length<=30&&new Set(x.map(e=>e?.started)).size===x.length&&x.every(e=>{
      const keys=["started","ended","reason","label","confirmed","completed","reservedSpend",...(e?.reason==="Energy review"?["confirmedSpend"]:[])];
      return shape(e,[...keys,...(e?.reason==="Energy review"?["retirement"]:[])],keys)&&observed(e.started,now)&&observed(e.ended,now)&&e.ended>=e.started&&(e.reason==="activity deadline"||e.reason==="Energy review"&&amount(e.confirmedSpend))&&Object.values(templates).includes(e.label)&&rows(e.confirmed)&&mapOf(e.completed,e.confirmed.length,t=>t===null||date(t)&&t>=e.started&&t<=e.ended,true)&&nullable(e.reservedSpend,amount)&&(!own(e,"retirement")||matchesRetirement(e,now,playerId));
    });
  }
  // The review namespace cannot be consumed by loadTrainingSession. A
  // verified account guard must be supplied by the caller before staging.
  function reviewKey(playerId){
    const id=String(playerId??"");if(!/^[1-9][0-9]{0,14}$/.test(id)||!Number.isSafeInteger(Number(id)))throw Error("Verified player ID required");
    return prefix+"training-session-review:v1:"+id;
  }
  function prepareReview(playerId,session,now=Date.now()){
    const key=reviewKey(playerId);
    if(!validSession(session,now,String(playerId)))throw Error("Invalid saved training session; preserve original for review");
    return {key,value:JSON.stringify(session),summary:{label:session.label,stat:session.stat,started:session.started,confirmed:session.index,total:session.actions.length,estimatedCycleSpend:session.cycleSpend,lastConfirmed:session.lastConfirmed??null}};
  }
  function stageValue(playerId,session,createdAt,now=Date.now()){
    prepareReview(playerId,session,now);
    if(!observed(createdAt,now))throw Error("Invalid backup creation time");
    return JSON.stringify({version:1,playerId:String(playerId),backupCreatedAt:createdAt,restoredAt:now,session});
  }
  function parseStage(raw,playerId,now=Date.now()){
    const v=JSON.parse(raw);
    if(!shape(v,["version","playerId","backupCreatedAt","restoredAt","session"])||v.version!==1||v.playerId!==String(playerId)||!observed(v.backupCreatedAt,now)||!observed(v.restoredAt,now)||v.backupCreatedAt>v.restoredAt+1000||!validSession(v.session,now,String(playerId)))throw Error("Invalid recovered training record");
    return v;
  }
  function readStage(store,playerId){
    if(!/^[1-9][0-9]{0,14}$/.test(String(playerId??"")))return null;
    try{const raw=store.getItem(reviewKey(playerId));if(raw===null)return null;try{return {...parseStage(raw,playerId),raw};}catch{return {raw,error:"Recovered training record is invalid. Preserve the backup; do not resume."};}}catch{return {error:"Recovery storage unavailable. Check browser storage before training."};}
  }
  function journalHeld(store,playerId){
    if(!/^[1-9][0-9]{0,14}$/.test(String(playerId??"")))return false;
    try{return store.getItem(prefix+"restore-journal:v1:"+playerId)!==null;}catch{return true;}
  }
  function held(store,playerId){
    if(!/^[1-9][0-9]{0,14}$/.test(String(playerId??"")))return false;
    try{return store.getItem(reviewKey(playerId))!==null||store.getItem(prefix+"restore-journal:v1:"+playerId)!==null;}catch{return true;}
  }
  function discardStage(store,playerId,raw,isCurrent){
    if(typeof raw!=="string"||!isCurrent())throw Error("Account changed before review");
    const key=reviewKey(playerId);
    if(store.getItem(key)!==raw||store.getItem(prefix+"training-session:"+playerId)!==null)throw Error("Recovery record changed or a local session exists; preserve both for review");
    if(typeof tornAccountStorage!=="undefined")tornAccountStorage.trackedWrite(store,playerId,key,null);else store.removeItem(key);
    if(store.getItem(key)!==null)throw Error("Could not release recovery hold");
  }
  // Pure evidence report, deliberately not a proof of completed actions.
  // Refresh must originate from the API, not restored cache or DOM bridge.
  function evidenceReport(stage,live,state,requested,now=Date.now()){
    if(!stage?.session||String(state.identity?.id)!==stage.playerId||String(live?.owner)!==stage.playerId)throw Error("Account changed");
    const required=["bars","cooldowns","battlestats","profile","gym","perks","icons","refills"];
    if(!observed(requested,now)||required.some(k=>!observed(state.fetchedAt?.[k],now)||state.fetchedAt[k]<requested||state.errors?.[k]||state.cachedSources?.[k])||live.criticalIssues?.length||!live.energy||!live.happy||live.energy.source!=="API"||live.happy.source!=="API"||!num(live.drug)||!num(live.booster)||live.account?.blocked||typeof live.refillUsed!=="boolean")throw Error("Fresh account evidence incomplete; recovery remains held");
    const profile=state.data?.profile?.profile??state.data?.profile;
    const factionId=Number(profile?.faction_id??profile?.faction?.id??0);
    const warVerified=factionId>0?live.sources?.factionWars?.ready===true&&state.fetchedAt?.factionWars>=requested&&!state.cachedSources?.factionWars&&!state.errors?.factionWars:null;
    const raw=(state.data?.battlestats?.battlestats??state.data?.battlestats)?.[stage.session.statKey],actual=typeof raw==="object"?raw?.value:raw;
    if(actual==null||!num(Number(actual)))throw Error("Battle stat unavailable");
    const next=stage.session.actions[stage.session.index],anchor=stage.session.statCheckpoint;
    return {observedAt:Math.min(...required.map(k=>state.fetchedAt[k])),energy:live.energy.current,happy:live.happy.current,drug:live.drug,booster:live.booster,refillUsed:live.refillUsed,stat:Number(actual),savedCheckpoint:anchor?.actual??null,modeledNextStat:next?.before?.stat??null,confirmed:stage.session.index,total:stage.session.actions.length,warVerified};
  }
  // A review is a temporary, explicitly attested prefix choice. It is
  // not persisted, and no timestamps or recovered evidence are fabricated.
  function reviewPrefix(stage,confirmed,attested){
    if(!stage?.session||!validSession(stage.session)||!int(confirmed,stage.session.index,stage.session.actions.length)||attested!==true)throw Error("Review the consecutive completed actions before previewing");
    const original=stage.session;
    return {session:{...original,index:confirmed},savedConfirmed:original.index,reviewedConfirmed:confirmed,additional:original.actions.slice(original.index,confirmed),remaining:original.actions.slice(confirmed)};
  }
  function validatePreview(review,result,{now=Date.now(),deadline=null,requireDrugClear=false,warXanaxSeconds=28800}={}){
    if(result?.error)throw Error(result.error);
    if(!result||!Array.isArray(result.actions)||!observed(result.generatedAt,now)||now-result.generatedAt>300000)throw Error("Remaining-action preview unavailable or stale");
    const expected=review.remaining;
    if(result.actions.length!==expected.length)throw Error("Remaining actions changed; review the original plan instead of resuming");
    let last=0;
    for(let i=0;i<expected.length;i++){
      const a=expected[i],b=result.actions[i];
      if(a.type!==b.type||a.quantity!==b.quantity||a.energy!==b.energy||!seconds(b.at)||b.at<last)throw Error("Remaining action quantity, Energy or order changed; review required");
      last=b.at;
      const due=result.generatedAt+b.at*1000;
      if(deadline!=null&&(due>=deadline||requireDrugClear&&["xanax","ecstasy"].includes(b.type)&&due+(b.type==="xanax"?Math.max(28800,warXanaxSeconds):14400)*1000>deadline))throw Error("Remaining plan conflicts with an activity or war deadline");
    }
    if(!num(result.gain)||!num(result.used))throw Error("Invalid remaining projection");
    return {savedConfirmed:review.savedConfirmed,reviewedConfirmed:review.reviewedConfirmed,remaining:result.actions,generatedAt:result.generatedAt,gain:result.gain,used:result.used,complete:expected.length===0};
  }
  return {validSession,validHistory,retirementSession,prepareReview,reviewKey,stageValue,parseStage,readStage,held,journalHeld,discardStage,evidenceReport,reviewPrefix,validatePreview,observation,observedMatch,observationLow:low,observationHigh:high};
})();
