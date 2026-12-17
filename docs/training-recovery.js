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
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  // A checkpoint is heuristic support for a reviewed gym-only prefix,
  // never verification of an individual action or actual quantity/cost.
  function checkpointMatch(actions,from,b,a,gymCost){
    if(low(a)<=high(b)||high(a)-low(b)>21600000||
       Math.floor(low(b)/86400000)!==Math.floor(high(a)/86400000))return null;
    const before=b.sample,after=a.sample,elapsed=(after.cdAt-before.cdAt)/1000;
    if(before.cap!==after.cap||before.maxHappy!==after.maxHappy||before.refillUsed!==after.refillUsed||
       Math.abs(after.drug-Math.max(0,before.drug-elapsed))>10||
       Math.abs(after.booster-Math.max(0,before.booster-elapsed))>10||
       after.happy>before.happy+25||after.stat<=before.stat)return null;
    const gain=after.stat-before.stat,regen=Math.ceil((high(a)-low(b))/300000)*5+5;
    let plannedGain=0,energy=0;const matches=[];
    for(let i=from;i<Math.min(actions.length,from+20);i++){
      const step=actions[i],delta=step.after.stat-step.before.stat;
      if(step.type!=="train"||delta<=0||step.energy<gymCost||!Number.isInteger(step.energy/gymCost))break;
      plannedGain+=delta;energy+=step.energy;
      const net=before.energy-after.energy;
      if(Math.abs(gain-plannedGain)<=Math.max(1,plannedGain*.2)&&net<=energy&&net>=energy-regen)
        matches.push(i+1);
    }
    if(actions.slice(from,from+21).length===21&&actions.slice(from,from+21).every(a=>a.type==="train"))return null;
    return matches.length===1?matches[0]:null;
  }
  const unknownPeriods=()=>[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null}));
  const replanWatermark=s=>s.planChanges?.at(-1)?.at??s.started-1;
  const reviewWatermark=s=>Math.max(replanWatermark(s),s.heldRecovery?.at??s.started-1,s.unresolvedResources?.at(-1)?.at??0);
  const checkpointAt=(s,i)=>s.checkpointConfirmations?.find(g=>g.from<=i&&i<g.through);
  const evidenceEnd=(s,i)=>i<0?s.started-1:s.manualConfirmations[i]?.at??checkpointAt(s,i)?.at??s.observedConfirmations[i].historical?.at??high(s.observedConfirmations[i].after);
  const evidenceStart=(s,i)=>s.manualConfirmations[i]?(s.manualConfirmations[i].baseline?low(s.manualConfirmations[i].baseline):s.manualConfirmations[i].at):
    checkpointAt(s,i)?low(checkpointAt(s,i).baseline):s.observedConfirmations[i].historical?.earliest??low(s.observedConfirmations[i].baseline);
  function checkpointGroups(s,now,owner){
    if(!own(s,"checkpointConfirmations"))return new Map();
    const groups=s.checkpointConfirmations;
    if(!Array.isArray(groups)||!groups.length||groups.length>12)throw Error("Invalid checkpoint groups");
    const byIndex=new Map();let previous=-1;
    for(const g of groups){
      if(!shape(g,["from","through","at","reason","attestedPrefix","attestedNoOtherActions","baseline","after","estimatedCost","actualQuantities"])||
        !int(g.from,0,s.index-1)||!int(g.through,g.from+1,Math.min(s.index,g.from+20))||g.from<previous||
        !observed(g.at,now)||g.at>now||!str(g.reason,300)||g.attestedPrefix!==true||g.attestedNoOtherActions!==true||
        g.estimatedCost!==null||g.actualQuantities!==null||
        !observation(g.baseline,owner,s.statKey,now)||!observation(g.after,g.baseline.playerId,s.statKey,now)||
        g.at<high(g.after)||g.at-low(g.after)>120000)throw Error("Invalid historical checkpoint");
      // Reconstruct the remaining plan as it stood when the group was
      // reviewed; later suffix changes cannot alter match alternatives.
      let reviewedActions=s.actions;
      if(s.planChanges!==undefined){
        if(!Array.isArray(s.planChanges)||s.planChanges.length>12)throw Error("Invalid checkpoint plan history");
        for(const c of [...s.planChanges].reverse())if(c.at>g.at){
          if(c.index<g.through)throw Error("Checkpoint overlaps plan change");
          reviewedActions=[...reviewedActions.slice(0,c.index),...c.before.remaining];
        }
      }
      if(checkpointMatch(reviewedActions,g.from,g.baseline,g.after,s.gym.energy)!==g.through)
        throw Error("Historical checkpoint no longer matches reviewed plan");
      previous=g.through;
      for(let i=g.from;i<g.through;i++)byIndex.set(i,g);
    }
    return byIndex;
  }
  // Dormant scheduler review. The adapter must authenticate all live
  // sources and establish complete blocking reservations; these typed
  // envelopes alone cannot establish API authenticity or completeness.
  const schedulerSources=["profile","travel","races","factionWars","gym","education","icons"];
  const schedulerExpiry=e=>Math.min(Math.min(low(e.sample),...schedulerSources.map(k=>e.policy.sources[k]),...Object.values(e.resources?.sources??{}))+120000,
    (Math.floor(low(e.sample)/86400000)+1)*86400000-1);
  const schedulerBound=s=>(s.planChanges??[]).some(c=>own(c,"scheduler"));
  const latestScheduler=s=>s.planChanges?.at(-1);
  // A previously observed used refill is a same-day prohibition, not
  // evidence that this training session executed or paid for a refill.
  function observedRefillConflict(s,at){
    const day=Math.floor(at/86400000);
    return (s.planChanges??[]).some(c=>c.at<at&&c.scheduler?.sample?.sample?.refillUsed===true&&
      Math.floor(low(c.scheduler.sample)/86400000)===day);
  }
  function schedulerLimit(e,s,at,id,now){
    if(!shape(e,["sample","policy","calendarRaw","warSettingsRaw","manualWarRaw","resources","savedBounds","advisory","reconciliation"],["sample","policy","calendarRaw","warSettingsRaw","manualWarRaw"])||
       !observation(e.sample,id,s.statKey,now)||high(e.sample)>at||at-low(e.sample)>120000)
      throw Error("Fresh scheduler observation required");
    const p=e.policy;
    if(!shape(p,["playerId","source","sources","homeReady","racingIdle","war","reservations","gym"],["playerId","source","sources","homeReady","racingIdle","war","reservations"])||
       own(p,"gym")!==(e.reconciliation?.kind==="gym-identity")||
       own(p,"gym")&&(!shape(p.gym,["name","energy"])||!str(p.gym.name,120)||p.gym.name.trim()!==p.gym.name||!int(p.gym.energy,1,1000))||
       p.playerId!==id||p.source!=="API"||p.homeReady!==true||p.racingIdle!==true||
       !shape(p.sources,schedulerSources)||schedulerSources.some(k=>!int(p.sources[k],1,at)||at-p.sources[k]>120000)||
       !Array.isArray(p.reservations)||p.reservations.length>100)
      throw Error("Fresh complete scheduler policy required");
    const kinds=["training","rehab","travel","war","chain","oc","racing","education","event","personal","health","collection"];
    const interval=v=>shape(v,["id","kind","start","end"])&&str(v.id,160)&&kinds.includes(v.kind)&&date(v.start)&&int(v.end,v.start+1,8640000000000000);
    if(!p.reservations.every(interval)||new Set(p.reservations.map(v=>v.id)).size!==p.reservations.length)
      throw Error("Invalid external blocking reservations");
    const parse=(raw,fallback)=>raw===null?fallback:typeof raw==="string"&&raw.length<=500000?JSON.parse(raw):(()=>{throw Error("Invalid retained scheduler section")})();
    const calendar=parse(e.calendarRaw,[]),settings=parse(e.warSettingsRaw,{mode:"scheduled",adjustment:60,lead:120});
    if(!Array.isArray(calendar)||calendar.length>300||!calendar.every(v=>obj(v)&&str(v.id,160)&&kinds.includes(v.kind)&&
      date(v.start)&&int(v.end,v.start+1,8640000000000000)&&bool(v.blocking)&&v.source==="manual")||
      new Set(calendar.map(v=>v.id)).size!==calendar.length||
      !shape(settings,["mode","adjustment","lead","version"],["mode","adjustment","lead"])||
      !["off","scheduled","faction"].includes(settings.mode)||!int(settings.adjustment,-120,120)||!int(settings.lead,0,120)||
      !opt(settings.version,v=>int(v,1,2)))throw Error("Invalid retained calendar or war policy");
    const bounds=[...calendar.filter(v=>v.blocking&&v.end>at).map(v=>v.start),...p.reservations.filter(v=>v.end>at).map(v=>v.start)];
    // Apply known war constraints even when display preferences hide war
    // advice. Same four-dose cutoff formula as warWindow, conservative
    // legacy two-hour lead migration, no seven-day horizon truncation.
    const lead=settings.lead===2&&!settings.version?120:settings.lead;
    const warBound=(start,end)=>{
      if(!int(start,1,8640000000000000)||end!==null&&!int(end,start+1,8640000000000000))
        throw Error("Invalid scheduler war window");
      if(end===null||end>at)bounds.push(start-(lead+4*(420+settings.adjustment))*60000);
    };
    if(p.war!==null){
      if(!shape(p.war,["start","end"]))throw Error("Invalid scheduler war evidence");
      warBound(p.war.start,p.war.end);
    }
    for(const v of calendar.filter(v=>v.kind==="war"&&v.end>at))warBound(v.start,v.end);
    if(e.manualWarRaw!==null){
      if(typeof e.manualWarRaw!=="string"||!/^\d{1,16}$/.test(e.manualWarRaw)||!date(Number(e.manualWarRaw)))throw Error("Invalid retained manual war");
      const start=Number(e.manualWarRaw);
      // Unattributed legacy dates lack an end; a past date is not
      // evidence of a completed war. Separate policy review is needed.
      if(start>0&&!calendar.some(v=>v.kind==="war"&&v.start===start&&v.end<=at))warBound(start,null);
    }
    if(bounds.some(v=>v<=at))throw Error("Current activity blocks training");
    return bounds.length?Math.min(...bounds):null;
  }
  // One owned consumable/refill at the head, followed only by projected
  // gym rows. No purchases, future inventory, or authorization of tail.
  const paidKinds=["xanax","ecstasy","candy","dvd","refill"];
  const drugKind=k=>k==="xanax"||k==="ecstasy";
  const boosterKind=k=>k==="candy"||k==="dvd";
  const clearance=(s,k,e)=>k==="xanax"?Math.max(28800,s.timing.xanaxCD,
    e&&schedulerWars(e,low(e.sample)).length?(420+JSON.parse(e.warSettingsRaw??'{"adjustment":60}').adjustment)*60:0):
    Math.max(14400,s.timing.ecstasyCD);
  // Fixed, known candy tiers only; boosted effects and ambiguous batches
  // need a separate normalized catalog/perk review.
  const candyTiers={"25":["Bag of Bon Bons","Bag of Chocolate Kisses","Box of Bon Bons","Box of Extra Strong Mints","Box of Sweet Hearts","Lollipop","Box of Chocolate Bars"],"35":["Big Box of Chocolate Bars"],"50":["Bag of Candy Kisses","Chocolate Egg"],"75":["Bag of Bloody Eyeballs","Bag of Tootsie Rolls"],"100":["Bag of Chocolate Truffles","Bag of Reindeer Droppings"],"150":["Bag of Humbugs","Bag of Sherbet","Jawbreaker","Pixie Sticks"],"250":["Birthday Cupcake"]};
  const boosterUnit=(s,k)=>k==="candy"?Math.max(1800,s.timing.candyCD):Math.max(21600,s.timing.dvdCD);
  // Exact per-review timing, never a rewrite of the original session.
  // Only the existing narrow normalized perk vocabulary is admitted.
  function reviewedBoosterTiming(s,k,e){
    const retainedUnit=k==="candy"?s.timing.candyCD:s.timing.dvdCD;
    const q=e?.reconciliation;
    if(q?.kind!=="booster-state")return {cap:s.timing.boosterCap,unit:retainedUnit,floor:boosterUnit(s,k)};
    const r=e.resources,units=k==="candy"?[1800,1620,1350,900,810,675]:[21600,10800];
    if(!boosterKind(k)||!shape(q,["kind","retainedCap","retainedUnit","observedCap","observedUnit"])||
      !r||r.kind!==k||q.retainedCap!==s.timing.boosterCap||q.retainedUnit!==retainedUnit||
      !int(q.observedCap,86400,172800)||!units.includes(q.observedUnit)||
      r.boosterCap!==q.observedCap||r.unitSeconds!==q.observedUnit||
      q.observedCap===q.retainedCap&&q.observedUnit===q.retainedUnit||own(e,"advisory"))
      throw Error("Exact changed booster capacity or timing review required");
    // Keep the base-duration eligibility floor and absolute saved bounds.
    return {cap:q.observedCap,unit:q.observedUnit,floor:Math.max(k==="candy"?1800:21600,q.observedUnit)};
  }
  function schedulerWars(e,at){
    const calendar=JSON.parse(e.calendarRaw??"[]"),wars=calendar.filter(v=>v.kind==="war"&&v.end>at);
    if(e.policy.war&&(e.policy.war.end===null||e.policy.war.end>at))wars.push(e.policy.war);
    const start=Number(e.manualWarRaw??0);
    if(start>0&&!calendar.some(v=>v.kind==="war"&&v.start===start&&v.end<=at))wars.push({start,end:null});
    return wars;
  }
  function paidPlan(e,s,at,id,remaining,notBefore,deadline){
    const a=remaining[0],k=a.type,v=e.sample.sample,r=e.resources,b=e.savedBounds;
    if(!paidKinds.includes(k)||remaining.slice(1).some(x=>x.type!=="train")||
      a.quantity!==1||a.reason==="Manual Max Candy; quantity unverified"||a.midnightRefill)
      throw Error("Single reviewed consumable head required");
    const sourceKeys=k==="refill"?["money"]:["inventory","itemCatalog","perks"];
    const required=["playerId","source","kind","sources","item","points","drugAllowed","reserveXanax","boosterCap","unitSeconds"];
    if(!shape(r,[...required,"rawBalance"],required)||
      r.playerId!==id||r.source!=="API"||r.kind!==k||!shape(r.sources,sourceKeys)||
      sourceKeys.some(key=>!int(r.sources[key],1,at)||at-r.sources[key]>120000)||
      !shape(b,["drugUntil","boosterUntil"])||!date(b.drugUntil)||!date(b.boosterUntil))
      throw Error("Fresh exact resource evidence required");
    // Old dormant reviews use their original raw convention. New
    // normalized reviews persist raw and reserved values independently.
    if(own(r,"rawBalance")){
      const q=r.rawBalance,eligible=k==="refill"?r.points:r.item?.owned;
      if(!shape(q,["observed","reserved"])||!int(q.observed)||!int(q.reserved,0,q.observed)||
        !int(eligible)||q.observed-q.reserved<(k==="refill"?30:1)||
        (k==="xanax"?(eligible!==q.observed||r.reserveXanax!==q.reserved):eligible!==q.observed-q.reserved))
        throw Error("Raw resource balance and reservation mismatch");
    }
    const after={...a.before},wars=schedulerWars(e,at);
    if(k==="refill"){
      const dayStart=Math.floor(low(e.sample)/86400000)*86400000,dayEnd=dayStart+86400000;
      if(r.item!==null||!int(r.points,30)||r.drugAllowed!==null||r.reserveXanax!==null||r.boosterCap!==null||r.unitSeconds!==null||
        v.refillUsed||v.energy>=v.cap||wars.some(w=>w.start<dayEnd&&(w.end===null||w.end>dayStart)))
        throw Error("Refill points, Energy, UTC use or war reserve conflict");
      after.energy=v.cap;
    }else{
      const item=r.item,category=drugKind(k)?"Drug":k==="candy"?"Candy":"Booster";
      if(r.points!==null||!shape(item,["id","name","category","owned","happyGain"])||
        !int(item.id,1)||!str(item.name,160)||item.category!==category||!int(item.owned,1))
        throw Error("Exact owned item evidence required");
      if(drugKind(k)){
        if(item.name!==(k==="xanax"?"Xanax":"Ecstasy")||item.happyGain!==null||
          r.drugAllowed!==true||r.boosterCap!==null||r.unitSeconds!==null||v.drug!==0||b.drugUntil>notBefore||
          (k==="xanax"?(!int(r.reserveXanax)||item.owned<=Math.max(r.reserveXanax,wars.length?4:0)):r.reserveXanax!==null))
          throw Error("Drug policy, cooldown, inventory or war reserve conflict");
        if(deadline!==null&&notBefore+clearance(s,k,e)*1000>deadline)throw Error("Drug clearance crosses scheduler deadline");
        if(k==="xanax"){
          if(v.energy>=1000)throw Error("Xanax Energy already stacked");
          after.energy=Math.min(1000,v.energy+250);after.happy=Math.min(99999,v.happy+75);
        }else{
          if(v.happy<=0||v.happy>=99999)throw Error("Ecstasy Happiness incompatible");
          after.happy=Math.min(99999,v.happy*2);
        }
        after.drug=k==="xanax"?s.timing.xanaxCD:s.timing.ecstasyCD;
        if(after.drug<=0)throw Error("Drug timing requires review");
      }else{
        const effective=reviewedBoosterTiming(s,k,e),unit=effective.unit;
        // Conservative full-unit fit, unlike the legacy cap+one allowance.
        // Exact normalized item effect and timing require trusted adapter.
        if(r.drugAllowed!==null||r.reserveXanax!==null||!int(r.boosterCap,1)||r.boosterCap!==effective.cap||
          !int(r.unitSeconds,1)||r.unitSeconds!==unit||
          Math.max(v.booster,Math.max(0,(b.boosterUntil-notBefore)/1000))+effective.floor>r.boosterCap||
          (k==="dvd"?(item.name!=="Erotic DVD"||![2500,5000].includes(item.happyGain)):(!int(item.happyGain,1,250)||!own(candyTiers,String(item.happyGain))||!candyTiers[item.happyGain].includes(item.name)))||v.happy>=99999)
          throw Error("Booster identity, effect or cooldown capacity conflict");
        after.happy=Math.min(99999,v.happy+item.happyGain);after.booster=v.booster+unit;
      }
    }
    if(!Object.keys(after).every(key=>a.after[key]===after[key]))throw Error("Consumable projection inconsistent with reviewed resources");
    return after;
  }
  // Historical accounting only: a persisted resource-backed review plus
  // a fresh post-action pair. No proof of execution time or permission
  // to act after the scheduler lease expired.
  function historicalResourceMatch(s,c,v,id,now){
    try{return matchHistoricalResource(s,c,v,id,now);}catch{return false;}
  }
  function matchHistoricalResource(s,c,v,id,now){
    const h=v.historical,e=c?.scheduler,r=e?.resources;
    if(!r||!shape(h,["at","earliest","reason","attestedExactAction","attestedNoOtherActions","post","actualQuantities"])||
      h.attestedExactAction!==true||h.attestedNoOtherActions!==true||h.actualQuantities!==null||
      !str(h.reason,300)||!h.reason.trim()||v.estimatedCost!==null||!same(v.baseline,e.sample)||
      !observation(v.baseline,id,s.statKey,now)||!observation(v.after,id,s.statKey,now)||
      h.earliest!==c.after.notBefore||!date(h.at)||h.at>now||h.at<high(v.after)||h.at-low(v.after)>120000||
      low(v.after)<=Math.max(high(v.baseline),h.earliest,c.at,...Object.values(r.sources))||
      high(v.after)-low(v.baseline)>1800000||Math.floor(low(v.baseline)/86400000)!==Math.floor(h.at/86400000))
      return false;
    const step=c.after.remaining[0],k=step.type,b=v.baseline.sample,a=v.after.sample,p=h.post;
    if(!paidKinds.includes(k)||r.kind!==k||step.quantity!==1||
      !shape(p,["playerId","source","kind","at","item","points"])||p.playerId!==id||p.source!=="API"||p.kind!==k||
      !date(p.at)||p.at>h.at||p.at<=Math.max(c.at,h.earliest,...Object.values(r.sources))||
      Math.max(p.at,high(v.after))-Math.min(p.at,low(v.after))>5000)return false;
    const end=Math.max(p.at,high(v.after)),deadline=c.after.deadline;
    if(h.at-p.at>120000||end-low(v.baseline)>1800000||
      deadline!==null&&(end>=deadline||drugKind(k)&&end+clearance(s,k,e)*1000>deadline))return false;
    if(b.cap!==a.cap||b.maxHappy!==a.maxHappy||a.stat!==b.stat||
      a.energy!==step.after.energy||a.happy!==step.after.happy||
      a.refillUsed!==(k==="refill"?true:b.refillUsed))return false;
    if(k==="refill"){
      if(p.item!==null||!int(p.points)||p.points!==(r.rawBalance?.observed??r.points)-30||b.refillUsed)return false;
    }else{
      if(p.points!==null||!shape(p.item,["id","name","category","owned"])||
        p.item.id!==r.item.id||p.item.name!==r.item.name||p.item.category!==r.item.category||
        !int(p.item.owned)||p.item.owned!==(r.rawBalance?.observed??r.item.owned)-1)return false;
    }
    const elapsed=(a.cdAt-b.cdAt)/1000,span=(end-h.earliest)/1000;
    const quiet=(key)=>Math.abs(a[key]-Math.max(0,b[key]-elapsed))<=10;
    if(drugKind(k))return quiet("booster")&&b.drug===0&&a.drug>1800&&
      a.drug>=Math.max(0,step.after.drug-span-(k==="xanax"?5400:3600))&&a.drug<=clearance(s,k,e)+10;
    if(boosterKind(k)){
      const unit=r.unitSeconds,priorEnd=b.cdAt+b.booster*1000,actualEnd=a.cdAt+a.booster*1000;
      return quiet("drug")&&a.booster>0&&actualEnd>=Math.max(priorEnd,h.earliest)+unit*1000-10000&&
        actualEnd<=Math.max(priorEnd,end)+unit*1000+10000;
    }
    return quiet("drug")&&quiet("booster");
  }
  // Preserve ambiguity without interpreting a resource delta as an action.
  // Only the exact current resource-backed plan can acquire this hold.
  function validUnresolvedResources(s,now,owner){
    const c=latestScheduler(s),r=c?.scheduler?.resources,entries=s.unresolvedResources;
    if(!r||c.index!==s.index||s.index>=s.actions.length||s.observationBaseline||
      !own(s,"manualConfirmations")||!Array.isArray(entries)||!entries.length||entries.length>4)return false;
    const id=owner??c.scheduler.sample.playerId;
    let previous=Math.max(c.at,c.after.notBefore,high(c.scheduler.sample),...Object.values(r.sources));
    for(const v of entries){
      if(!shape(v,["index","reviewAt","at","reason","category","sample","post","actualQuantities","estimatedCost"])||
        v.index!==s.index||v.reviewAt!==c.at||!date(v.at)||v.at>now||
        !str(v.reason,300)||!v.reason.trim()||
        !["uncertain-actions","resource-mismatch","state-mismatch","timing-gap","missing-resource"].includes(v.category)||
        v.actualQuantities!==null||v.estimatedCost!==null||
        !observation(v.sample,id,s.statKey,now)||low(v.sample)<=previous||high(v.sample)>v.at||v.at-low(v.sample)>120000)return false;
      const p=v.post;
      if(p!==null){
        if(!shape(p,["playerId","source","kind","at","item","points"])||p.playerId!==id||p.source!=="API"||p.kind!==r.kind||
          !date(p.at)||p.at<=previous||p.at>v.at||v.at-p.at>120000||
          Math.max(p.at,high(v.sample))-Math.min(p.at,low(v.sample))>5000)return false;
        if(r.kind==="refill"){
          if(p.item!==null||!int(p.points))return false;
        }else if(p.points!==null||!shape(p.item,["id","name","category","owned"])||
          p.item.id!==r.item.id||p.item.name!==r.item.name||p.item.category!==r.item.category||!int(p.item.owned))return false;
      }
      if(v.category==="missing-resource"&&p!==null)return false;
      previous=v.at;
    }
    return true;
  }
  function unresolvedRefillConflict(session,at){
    const entries=session.unresolvedResources;
    if(!entries?.length)return false;
    const first=latestScheduler(session).scheduler.sample;
    // Other actions are not attested absent. Conservatively reserve the
    // entire ambiguous interval, including any crossed UTC day.
    const day=Math.floor(at/86400000);
    return Math.floor(low(first)/86400000)<=day&&day<=Math.floor(entries.at(-1).at/86400000);
  }
  function scheduledPaidConfirmation(s,at,now,cost){
    const c=latestScheduler(s),k=c?.after.remaining[0]?.type;
    if(!paidKinds.includes(k))return;
    if(cost!==null)throw Error("Owned-resource confirmation cost must remain unknown");
    if(drugKind(k)&&c.after.deadline!==null&&Math.max(at,now)+clearance(s,k,c.scheduler)*1000>c.after.deadline)
      throw Error("Drug clearance crosses scheduler deadline");
  }
  function paidBounds(s,k,at,e){
    if(drugKind(k))return {drugUntil:Math.max(s.drugUntil??0,Math.ceil(at+clearance(s,k,e)*1000))};
    if(boosterKind(k)){const t=reviewedBoosterTiming(s,k,e);return {boosterUntil:Math.max(s.boosterUntil??0,Math.ceil(at+(t.cap+t.floor)*1000))};}
    return {};
  }
  // Advisory intent only: these rows never enter the executable suffix,
  // credit inventory, points, Energy, Happiness, spend or completion.
  // Every future action needs a separate fresh scheduler review.
  function advisoryPlan(e,s,at,remaining,notBefore,deadline){
    if(!own(e,"advisory"))return;
    const a=e.advisory;
    if(!own(e,"resources")||!Array.isArray(a)||a.length<1||a.length>8)
      throw Error("Bounded resource-head advisory suffix required");
    const v=e.sample.sample,head=remaining[0].type,expiry=schedulerExpiry(e);
    const headBounds=paidBounds({timing:s.timing,...e.savedBounds},head,expiry,e);
    let drug=Math.max(e.savedBounds.drugUntil,Math.ceil(v.cdAt+v.drug*1000),headBounds.drugUntil??0);
    let booster=Math.max(e.savedBounds.boosterUntil,Math.ceil(v.cdAt+v.booster*1000),headBounds.boosterUntil??0);
    let previous=Math.max(expiry,notBefore)+(remaining.at(-1).end-remaining[0].at)*1000;
    const day=Math.floor(low(e.sample)/86400000);
    const refills=new Set(v.refillUsed||head==="refill"?[day]:[]);
    const wars=schedulerWars(e,at);
    for(const row of a){
      if(!shape(row,["type","at","quantity"])||!paidKinds.includes(row.type)||row.quantity!==1||
        !date(row.at)||row.at<=previous||row.at>at+86400000||deadline!==null&&row.at>=deadline)
        throw Error("Invalid bounded advisory action or deadline");
      const k=row.type;
      if(drugKind(k)){
        if(row.at<drug||deadline!==null&&row.at+clearance(s,k,e)*1000>deadline)
          throw Error("Advisory drug clearance conflicts with retained bounds");
        drug=row.at+clearance(s,k,e)*1000;
      }else if(boosterKind(k)){
        if(row.at<booster||boosterUnit(s,k)>s.timing.boosterCap)
          throw Error("Advisory booster capacity requires later review");
        booster=row.at+(s.timing.boosterCap+boosterUnit(s,k))*1000;
      }else{
        const d=Math.floor(row.at/86400000),start=d*86400000,end=start+86400000;
        if(refills.has(d)||wars.some(w=>w.start<end&&(w.end===null||w.end>start)))
          throw Error("Advisory refill conflicts with daily or war reserve");
        refills.add(d);
      }
      previous=row.at;
    }
  }
  // Narrow positive release of a retained manual calendar window.
  // Replay uses only earlier reviews; absent/edited rows and ties hold.
  function deadlineRelease(e,s,at,id,now,priorDeadline,eventId){
    const fail=()=>{throw Error("Exact elapsed calendar deadline release authority required");};
    if(!date(priorDeadline)||!str(eventId,160)||e.calendarRaw===null)fail();
    const history=(s.planChanges??[]).filter(c=>c.at<at);
    if(!history.length||history.at(-1).after.deadline!==priorDeadline||
      history.some(c=>c.scheduler?.reconciliation?.kind==="deadline-release"))fail();
    const current=JSON.parse(e.calendarRaw).find(v=>v.id===eventId);
    if(!current||!["travel","racing","personal"].includes(current.kind)||current.source!=="manual"||
      current.blocking!==true||current.start!==priorDeadline||current.end>=low(e.sample)||
      ["profile","travel","races"].some(k=>e.policy.sources[k]<=current.end))fail();
    let i=history.length-1;
    while(i>=0&&history[i].before.deadline===priorDeadline)i--;
    const origin=history[i];
    if(!origin?.scheduler||origin.after.deadline!==priorDeadline||
      origin.before.deadline!==null&&origin.before.deadline<=priorDeadline)fail();
    let ceiling=origin.before.deadline;
    const combine=(a,b)=>a===null?b:b===null?a:Math.min(a,b);
    for(const c of history.slice(i)){
      if(!c.scheduler||c.after.deadline!==priorDeadline||c.scheduler.calendarRaw===null)fail();
      const old=JSON.parse(c.scheduler.calendarRaw),row=old.find(v=>v.id===eventId);
      if(!row||!same(row,current)||row.end<=c.at)fail();
      if(schedulerLimit(c.scheduler,s,c.at,id,now)!==priorDeadline)fail();
      const without={...c.scheduler,calendarRaw:JSON.stringify(old.filter(v=>v.id!==eventId))};
      const other=schedulerLimit(without,s,c.at,id,now);
      if(other!==null&&other<=priorDeadline)fail();
      // Preserve all other historical ceilings, even if not displayed now.
      ceiling=combine(ceiling,other);
    }
    const limit=schedulerLimit(e,s,at,id,now),deadline=combine(ceiling,limit);
    if(deadline!==null&&(deadline<=at||deadline<=priorDeadline))fail();
    return {reconciliation:{kind:"deadline-release",eventId,priorDeadline,originAt:origin.at,
      retainedCeiling:ceiling,attestedEnded:true},deadline};
  }
  function schedulerDeadline(e,s,at,id,now,priorDeadline){
    if(e.reconciliation?.kind==="deadline-release"){
      const expected=deadlineRelease(e,s,at,id,now,priorDeadline,e.reconciliation.eventId);
      if(!same(e.reconciliation,expected.reconciliation))throw Error("Exact elapsed calendar deadline release authority required");
      return expected.deadline;
    }
    const limit=schedulerLimit(e,s,at,id,now);
    return priorDeadline===null?limit:limit===null?priorDeadline:Math.min(priorDeadline,limit);
  }
  function schedulerPlan(e,s,at,id,now,remaining,notBefore,deadline,priorDeadline){
    const expected=schedulerDeadline(e,s,at,id,now,priorDeadline);
    if(deadline!==expected||!rows(remaining)||!remaining.length||(!own(e,"resources")&&remaining.some(a=>a.type!=="train"))||
      !date(notBefore)||at>=schedulerExpiry(e)||notBefore>schedulerExpiry(e)||deadline!==null&&notBefore>=deadline)
      throw Error("Reviewed scheduler deadline or resource-backed plan required");
    const v=e.sample.sample,first=remaining[0],day=Math.floor(low(e.sample)/86400000);
    const retainedRefill=s.refillDay===day,externalRefill=v.refillUsed&&!retainedRefill;
    if(!v.refillUsed&&(retainedRefill||observedRefillConflict(s,at)))
      throw Error("Refill observation contradicts retained same-day evidence");
    let gymCost=s.gym.energy;
    if(e.reconciliation?.kind==="deadline-release"){
      if(v.cap!==s.maxEnergy||v.refillUsed!==retainedRefill||
        own(e,"resources")||own(e,"savedBounds")||own(e,"advisory")||remaining.some(a=>a.type!=="train"))
        throw Error("Deadline release requires compatible gym-only state");
    }else if(e.reconciliation?.kind==="gym-identity"){
      const q=e.reconciliation,g=e.policy.gym;
      if(!shape(q,["kind","retainedGym","observedGym"])||
        !shape(q.retainedGym,["name","energy"])||!same(q.retainedGym,{name:s.gym.name,energy:s.gym.energy})||
        !shape(q.observedGym,["name","energy"])||!same(q.observedGym,g)||same(q.retainedGym,q.observedGym)||
        v.cap!==s.maxEnergy||v.refillUsed!==retainedRefill||
        own(e,"resources")||own(e,"savedBounds")||own(e,"advisory")||remaining.some(a=>a.type!=="train"))
        throw Error("Exact changed gym identity and cost review required");
      gymCost=g.energy;
    }else if(e.reconciliation?.kind==="booster-state"){
      if(v.cap!==s.maxEnergy||v.refillUsed!==retainedRefill||!own(e,"resources")||!boosterKind(first.type)||
        remaining.slice(1).some(a=>a.type!=="train"))throw Error("Changed booster review requires compatible Energy and refill state");
      reviewedBoosterTiming(s,first.type,e);
    }else if(own(e,"reconciliation")){
      const q=e.reconciliation;
      if(!shape(q,["kind","retainedCap","observedCap","refillUsedOutsideSession"])||
        q.kind!=="gym-state"||q.retainedCap!==s.maxEnergy||q.observedCap!==v.cap||
        q.refillUsedOutsideSession!==externalRefill||v.cap===s.maxEnergy&&!externalRefill||
        own(e,"resources")||own(e,"advisory")||remaining.some(a=>a.type!=="train"))
        throw Error("Exact changed gym-only state review required");
    }else if(v.cap!==s.maxEnergy||v.refillUsed!==retainedRefill)
      throw Error("Remaining plan does not match fresh account state");
    if(v.energy!==first.before.energy||v.happy!==first.before.happy||
       v.stat!==first.before.stat||v.drug!==first.before.drug||v.booster!==first.before.booster)
      throw Error("Remaining plan does not match fresh account state");
    let energy=v.energy,stat=v.stat,tail=remaining;
    if(own(e,"resources")){
      const projected=paidPlan(e,s,at,id,remaining,notBefore,deadline);
      energy=projected.energy;stat=projected.stat;tail=remaining.slice(1);
      if(deadline!==null&&notBefore+(first.end-first.at)*1000>=deadline)throw Error("Consumable crosses scheduler deadline");
    }else if(own(e,"savedBounds"))throw Error("Unexpected resource bounds");
    for(const a of tail){
      if(a.before.energy!==energy||a.before.stat!==stat||!Number.isInteger(a.energy/gymCost)||a.energy>energy)
        throw Error("Remaining gym Energy is not funded by current observation");
      energy=a.after.energy;stat=a.after.stat;
      if(deadline!==null&&notBefore+(a.end-first.at)*1000>=deadline)throw Error("Remaining plan crosses scheduler deadline");
    }
    advisoryPlan(e,s,at,remaining,notBefore,deadline);
    return true;
  }
  function scheduledConfirmation(s,at,now){
    const c=latestScheduler(s);
    if(!c?.scheduler||c.index!==s.index||at<=c.at||at>schedulerExpiry(c.scheduler)||now>schedulerExpiry(c.scheduler)||
      s.deadline!==null&&s.deadline!==undefined&&(at>=s.deadline||now>=s.deadline))
      throw Error("Fresh scheduler review required for next action");
  }
  const planPeriods=p=>Array.isArray(p)&&p.length===3&&p.every(period)&&new Set(p.map(v=>v.days)).size===3;
  const deadlineOK=(before,after)=>nullable(after,date)&&(before===null||after!==null&&after<=before);
  const reserveOK=(before,after)=>nullable(after,amount)&&(before===null||after!==null&&after>=before);
  function planActions(actions,x){
    return rows(actions)&&actions.length>0&&!actions.some(a=>a.type==="dvd"&&x.label!==templates.jump||a.type==="externalHappy"&&x.label!==templates.maxhappy);
  }
  // Reverse the suffix replacement chain. Prior plans are retained without
  // recursive copies of whole sessions. A change never alters a confirmed
  // action or its evidence, or counts a removed action as executed.
  function validPlanChanges(x,now,playerId){
    const changes=x.planChanges;
    if(!Array.isArray(changes)||!changes.length||changes.length>12||!own(x,"manualConfirmations")||
      own(x,"sequence")||!same(x.periods,unknownPeriods()))return false;
    let actions=x.actions,deadline=x.deadline??null,reserve=x.cycleSpend,periods=x.periods,seq=null;
    const confirmedAt=i=>evidenceEnd(x,i);
    const startsAt=i=>evidenceStart(x,i);
    for(let j=changes.length-1;j>=0;j--){
      const c=changes[j];
      if(!shape(c,["index","at","reason","attestedNoAdditionalActions","before","after","baseline","scheduler"],["index","at","reason","attestedNoAdditionalActions","before","after","baseline"])||
        !int(c.index,0,x.index)||!observed(c.at,now)||c.at>now||c.at<=confirmedAt(c.index-1)||
        c.index<x.index&&c.at>=startsAt(c.index)||!str(c.reason,300)||c.attestedNoAdditionalActions!==true||
        (j>0&&(c.index<changes[j-1].index||c.at<=changes[j-1].at))||
        !shape(c.before,["remaining","deadline","cycleSpend","periods","sequence","notBefore"])||
        !shape(c.after,["remaining","deadline","cycleSpend","notBefore"])||
        !Array.isArray(c.before.remaining)||!c.before.remaining.length||!Array.isArray(c.after.remaining)||!c.after.remaining.length||
        !nullable(c.before.deadline,date)||!nullable(c.before.cycleSpend,amount)||!planPeriods(c.before.periods)||
        !nullable(c.before.sequence,sequence)||c.before.sequence&&templates[c.before.sequence[0].id]!==x.label||
        (!deadlineOK(c.before.deadline,c.after.deadline)&&c.scheduler?.reconciliation?.kind!=="deadline-release")||
        !reserveOK(c.before.cycleSpend,c.after.cycleSpend)||
        !date(c.before.notBefore)||!date(c.after.notBefore)||c.after.notBefore<Math.max(c.before.notBefore,c.at+1,
          Math.ceil(x.started+c.after.remaining[0].at*1000))||
        c.after.deadline!==null&&(c.after.notBefore>=c.after.deadline||
          c.after.remaining.some(a=>c.after.notBefore+(a.end-c.after.remaining[0].at)*1000>=c.after.deadline))||
        (j>0&&c.index===changes[j-1].index&&c.before.notBefore!==changes[j-1].after.notBefore)||
        !same(actions.slice(c.index),c.after.remaining)||deadline!==c.after.deadline||reserve!==c.after.cycleSpend||
        !same(periods,unknownPeriods())||seq!==null)return false;
      if(c.baseline===null&&!own(c,"scheduler")&&same(c.before.remaining,c.after.remaining)&&c.before.deadline===c.after.deadline&&
        c.before.cycleSpend===c.after.cycleSpend)return false;
      if(own(c,"scheduler")){
        // Reconstruct the refill attribution at this review index rather
        // than reading a later day's completed action.
        const beforeRefill=x.actions.slice(0,c.index).map((a,i)=>a.type==="refill"?evidenceEnd(x,i):null).filter(v=>v!==null).at(-1);
        const view={...x,refillDay:beforeRefill===undefined?undefined:Math.floor(beforeRefill/86400000)};
        if(c.baseline!==null||low(c.scheduler.sample)<=Math.max(confirmedAt(c.index-1),j?changes[j-1].at:0,
          x.heldRecovery&&x.heldRecovery.at<c.at?x.heldRecovery.at:0)||
          !schedulerPlan(c.scheduler,view,c.at,playerId??c.scheduler.sample.playerId,now,c.after.remaining,c.after.notBefore,c.after.deadline,c.before.deadline))return false;
      }
      if(c.baseline!==null){
        if(!observation(c.baseline,playerId,x.statKey,now)||low(c.baseline)<=Math.max(confirmedAt(c.index-1),j?changes[j-1].at:0)||
           high(c.baseline)>=c.at||low(c.baseline)<c.before.notBefore||
           c.before.deadline!==null&&high(c.baseline)>=c.before.deadline)return false;
      }
      actions=[...actions.slice(0,c.index),...c.before.remaining];
      if(!planActions(actions,x))return false;
      deadline=c.before.deadline;reserve=c.before.cycleSpend;periods=c.before.periods;seq=c.before.sequence;
    }
    const firstScheduled=changes.findIndex(c=>own(c,"scheduler"));
    if(firstScheduled>=0){
      const scheduled=changes.slice(firstScheduled);
      if(scheduled.some(c=>!own(c,"scheduler"))||x.observationBaseline)return false;
      let drugFloor=0,boosterFloor=0;
      for(const c of scheduled){
        if(own(c.scheduler,"resources")){
          const b=c.scheduler.savedBounds;
          if(b.drugUntil<drugFloor||b.boosterUntil<boosterFloor)return false;
          drugFloor=b.drugUntil;boosterFloor=b.boosterUntil;
        }
        const selected=scheduled.filter(v=>v.index===c.index).at(-1)===c;
        if(selected&&c.index<x.index&&own(c.scheduler,"resources")){
          const m=x.manualConfirmations[c.index],o=x.observedConfirmations?.[c.index],k=c.after.remaining[0].type;
          if(o?.historical){
            if(!historicalResourceMatch(x,c,o,playerId??c.scheduler.sample.playerId,now))return false;
          }else if(!m||m.estimatedCost!==null||drugKind(k)&&c.after.deadline!==null&&m.at+clearance(x,k,c.scheduler)*1000>c.after.deadline)return false;
          const bounds=paidBounds({timing:x.timing,drugUntil:drugFloor,boosterUntil:boosterFloor},k,o?.historical?.at??m.at,c.scheduler);
          if(o?.historical){
            drugFloor=Math.max(drugFloor,Math.ceil(o.after.sample.cdAt+o.after.sample.drug*1000));
            boosterFloor=Math.max(boosterFloor,Math.ceil(o.after.sample.cdAt+o.after.sample.booster*1000));
          }
          drugFloor=Math.max(drugFloor,bounds.drugUntil??0);boosterFloor=Math.max(boosterFloor,bounds.boosterUntil??0);
        }
      }
      if((x.drugUntil??0)<drugFloor||(x.boosterUntil??0)<boosterFloor)return false;
      for(let i=scheduled[0].index;i<x.index;i++){
        const c=scheduled.filter(c=>c.index===i).at(-1),m=x.manualConfirmations[i];
        if(!c)return false;
        const o=x.observedConfirmations?.[i];
        if(o?.historical){
          if(!historicalResourceMatch(x,c,o,playerId??c.scheduler.sample.playerId,now))return false;
        }else if(!m||m.baseline||m.at<=c.at||m.at<c.after.notBefore||m.at>schedulerExpiry(c.scheduler)||
          c.after.deadline!==null&&m.at>=c.after.deadline)return false;
      }
    }
    const last=changes.at(-1);
    if(last.index===x.index&&(x.notBefore!==last.after.notBefore||
      x.observationBaseline&&low(x.observationBaseline)<=last.at))return false;
    return true;
  }
  // A single reviewed release preserves the exact stage envelope. Do
  // not recursively embed restored copies or relabel legacy progress.
  function heldOrigin(raw,id,now){
    if(!str(raw,250000))throw Error("Held recovery envelope capacity requires review");
    const candidate=JSON.parse(raw);
    if(!obj(candidate?.session)||own(candidate.session,"heldRecovery"))throw Error("Previously released held session requires separate review");
    const stage=parseStage(raw,id,now),s=stage.session;
    if(s.index>=s.actions.length||s.observationBaseline||s.unresolvedResources||s.statCheckpoint||
      s.watch&&(s.watch.sample!==null||own(s.watch,"issue")))
      throw Error("Unresolved held evidence or completed session requires separate review");
    if(!own(s,"manualConfirmations")&&(s.index!==0||s.confirmedSpend!==0||
      ["recovered","lastConfirmed","drugUntil","boosterUntil","refillDay"].some(k=>own(s,k))))
      throw Error("Legacy confirmed progress requires separate review");
    if(stage.backupCreatedAt<Math.max(s.started,s.lastConfirmed??0,replanWatermark(s))||
      stage.backupCreatedAt>stage.restoredAt||stage.restoredAt>now)
      throw Error("Held envelope chronology requires review");
    return stage;
  }
  function heldChronology(stage,review,id,now){
    const s=stage.session,b=review.sample;
    return observation(b,id,s.statKey,now)&&int(review.at)&&review.at<=now&&
      low(b)>stage.restoredAt&&high(b)<=review.at&&review.at-low(b)<=120000&&
      (s.deadline==null||review.at<s.deadline);
  }
  function heldEvidence(stage,review,id,now){
    const s=stage.session,b=review.sample,step=s.actions[s.index];
    if(!heldChronology(stage,review,id,now)||
      low(b)<Math.max(s.notBefore,Math.ceil(s.started+step.at*1000))||
      s.deadline!=null&&s.actions.slice(s.index).some(a=>review.at+1+(a.end-step.at)*1000>=s.deadline))
      return false;
    // Intentionally exact remaining-state compatibility, not a replan
    // or game eligibility proof. Changes require separate reconciliation.
    const v=b.sample,day=Math.floor(low(b)/86400000);
    return v.cap===s.maxEnergy&&v.energy===step.before.energy&&v.happy===step.before.happy&&v.stat===step.before.stat&&
      v.drug===step.before.drug&&v.booster===step.before.booster&&
      v.refillUsed===(s.refillDay===day);
  }
  function heldBounds(s,e){
    const v=e.sample.sample;
    return {drugUntil:Math.max(s.drugUntil??0,Math.ceil(v.cdAt+v.drug*1000)),
      boosterUntil:Math.max(s.boosterUntil??0,Math.ceil(v.cdAt+v.booster*1000))};
  }
  // Resource reviews after release must start from the exact recovered
  // cooldown floors, not from caller-provided zeroes or today's sample.
  // A reviewed gym-only release is still separate from a paid review.
  function heldResourceBounds(x,s,h,added,id,now){
    let bounds=heldBounds(s,h);
    if(!added.length||added[0].index!==s.index||added.some(c=>!c.scheduler))return null;
    for(let j=0;j<added.length;j++){
      const c=added[j],e=c.scheduler;
      if(!own(e,"resources"))continue;
      const previous=Math.max(h.at,j?added[j-1].at:0,evidenceEnd(x,c.index-1));
      if(c.at<=h.at||!same(e.savedBounds,bounds)||
        Object.values(e.resources.sources).some(at=>at<=previous))return null;
      if(c.index>=x.index||added[j+1]?.index===c.index)continue;
      const k=c.after.remaining[0].type,m=x.manualConfirmations[c.index],o=x.observedConfirmations?.[c.index];
      if(o?.historical){
        if(!historicalResourceMatch(x,c,o,id,now))return null;
        const next=paidBounds({...bounds,timing:s.timing},k,o.historical.at,e);
        bounds={drugUntil:Math.max(bounds.drugUntil,next.drugUntil??0,Math.ceil(o.after.sample.cdAt+o.after.sample.drug*1000)),
          boosterUntil:Math.max(bounds.boosterUntil,next.boosterUntil??0,Math.ceil(o.after.sample.cdAt+o.after.sample.booster*1000))};
      }else{
        if(!m||m.estimatedCost!==null)return null;
        bounds={...bounds,...paidBounds({...bounds,timing:s.timing},k,m.at,e)};
      }
    }
    return bounds;
  }
  function validHeldRecovery(x,now,playerId){
    const h=x.heldRecovery;
    if(!shape(h,["stageRaw","at","reason","attestedNoAdditionalActions","sample","mode"],["stageRaw","at","reason","attestedNoAdditionalActions","sample"])||
      !opt(h.mode,v=>v==="scheduler")||
      !str(h.reason,300)||!h.reason.trim()||h.attestedNoAdditionalActions!==true||!own(x,"manualConfirmations"))return false;
    const id=playerId??h.sample?.playerId;
    const stage=heldOrigin(h.stageRaw,id,now),s=stage.session;
    const reconciled=h.mode==="scheduler";
    if(!(reconciled?heldChronology(stage,h,id,now):heldEvidence(stage,h,id,now))||x.index<s.index)return false;
    for(const key of ["version","label","source","stat","statKey","budget","excludeOwned","started","timing","gym","maxEnergy"])
      if(!same(x[key],s[key]))return false;
    const prefix=m=>Object.fromEntries(Object.entries(m??{}).filter(([k])=>Number(k)<s.index));
    for(const key of ["completed","manualConfirmations","observedConfirmations","recovered"])
      if(!same(prefix(x[key]),s[key]??{}))return false;
    if(!same((x.checkpointConfirmations??[]).filter(g=>g.from<s.index),s.checkpointConfirmations??[]))return false;
    const changes=x.planChanges??[],prior=s.planChanges??[];
    const added=changes.slice(prior.length);
    if(!same(changes.slice(0,prior.length),prior))return false;
    if(reconciled){
      const c=added[0];
      // One atomic release and suffix review, not two independently
      // reusable reviews. Both retained copies must agree exactly.
      if(!c?.scheduler||own(c.scheduler,"resources")||c.index!==s.index||c.at!==h.at||c.reason!==h.reason||
        c.attestedNoAdditionalActions!==h.attestedNoAdditionalActions||!same(c.scheduler.sample,h.sample)||
        c.before.notBefore!==s.notBefore||added.slice(1).some(v=>v.at<=h.at||v.index<s.index))return false;
    }else if(added.some(c=>c.at<=h.at||c.index<s.index))return false;
    const paid=added.some(c=>c.scheduler&&own(c.scheduler,"resources"));
    const bounds=paid?heldResourceBounds(x,s,h,added,id,now):heldBounds(s,h);
    if(!bounds||((reconciled||paid)&&(x.drugUntil!==bounds.drugUntil||x.boosterUntil!==bounds.boosterUntil)))return false;
    let actions=x.actions,deadline=x.deadline??null,reserve=x.cycleSpend,periods=x.periods,seq=x.sequence??null;
    for(const c of changes.slice(prior.length).reverse()){
      actions=[...actions.slice(0,c.index),...c.before.remaining];
      deadline=c.before.deadline;reserve=c.before.cycleSpend;periods=c.before.periods;seq=c.before.sequence;
    }
    if(!same(actions,s.actions)||deadline!==(s.deadline??null)||reserve!==s.cycleSpend||
      !same(periods,s.periods)||!same(seq,s.sequence??null))return false;
    if(x.index>s.index&&evidenceStart(x,s.index)<=h.at)return false;
    if(x.index===s.index){
      if(x.lastConfirmed!==s.lastConfirmed||x.confirmedSpend!==s.confirmedSpend||x.refillDay!==s.refillDay||
        x.drugUntil!==bounds.drugUntil||x.boosterUntil!==bounds.boosterUntil||
        x.notBefore!==(changes.length>prior.length?changes.at(-1).after.notBefore:s.notBefore)||
        x.observationBaseline&&low(x.observationBaseline)<=h.at)return false;
    }
    return true;
  }
  function validSession(x,now=Date.now(),playerId=null){
    const required=["version","label","source","stat","statKey","budget","excludeOwned","confirmedSpend","periods","drugRisk","started","index","actions","cycleSpend","notBefore","completed","timing","gym","maxEnergy"];
    const keys=[...required,"sequence","deadline","recovered","lastConfirmed","drugUntil","boosterUntil","refillDay","statCheckpoint","watch","manualConfirmations","observedConfirmations","observationBaseline","planChanges","checkpointConfirmations","heldRecovery","unresolvedResources"];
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
    if(own(x,"observedConfirmations")||own(x,"observationBaseline")||own(x,"checkpointConfirmations")){
      if(!own(x,"manualConfirmations"))return false;
    }
    if(own(x,"manualConfirmations")){
      const m=x.manualConfirmations,o=own(x,"observedConfirmations")?x.observedConfirmations:{},r=own(x,"recovered")?x.recovered:{};
      let groups;
      try{groups=checkpointGroups(x,now,playerId);}catch{return false;}
      const cost=(v,i)=>nullable(v,n=>int(n))&&(x.actions[i].type!=="train"||v===0||v===null);
      if(!mapOf(m,x.index,(v,i)=>shape(v,["at","estimatedCost","baseline"],["at","estimatedCost"])&&v.at===x.completed[i]&&
        observed(v.at,now)&&v.at!==null&&cost(v.estimatedCost,i)&&(!own(v,"baseline")||observation(v.baseline,playerId,x.statKey,now)))||
        !mapOf(o,x.index,(v,i)=>shape(v,["baseline","after","estimatedCost","historical"],["baseline","after","estimatedCost"])&&cost(v.estimatedCost,i)&&
          observation(v.baseline,playerId,x.statKey,now)&&observation(v.after,v.baseline.playerId,x.statKey,now)&&
          (own(v,"historical")?Array.isArray(x.planChanges)&&historicalResourceMatch(x,x.planChanges.filter(c=>c.index===i).at(-1),v,playerId??v.baseline.playerId,now):
            observedMatch(x.actions[i],v.baseline,v.after,x.timing,x.gym.energy)))||
        !mapOf(r,x.index,v=>v===true)||Object.keys(r).length!==Object.keys(o).length+groups.size||
        (own(x,"recovered")&&!Object.keys(r).length)||own(x,"watch"))return false;
      let total=0,previous=x.started-1,refillDay=null,boundOwner=playerId;
      for(let i=0;i<x.index;i++){
        const manual=own(m,i),obs=own(o,i),group=groups.get(i);
        if(Number(manual)+Number(obs)+Number(Boolean(group))!==1||(obs||Boolean(group))!==own(r,i))return false;
        if(group){
          if(x.completed[i]!==null)return false;
          if(i===group.from){
            if(low(group.baseline)<=previous||boundOwner!==null&&group.baseline.playerId!==boundOwner)return false;
            boundOwner=group.baseline.playerId;previous=group.at;
          }
          continue;
        }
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
          boundOwner=v.baseline.playerId;previous=v.historical?.at??high(v.after);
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
    if(own(x,"planChanges")){
      try{if(!validPlanChanges(x,now,playerId))return false;}catch{return false;}
    }
    if(own(x,"heldRecovery")){
      try{if(!validHeldRecovery(x,now,playerId))return false;}catch{return false;}
    }
    if(own(x,"unresolvedResources")){
      try{if(!validUnresolvedResources(x,now,playerId))return false;}catch{return false;}
    }
    return true;
  }
  // Exact retirement proof is dormant until transactional session writers
  // and compatible portable recovery are approved. Retain the original
  // session bytes and, for a hold, its complete original stage envelope.
  // Explicit archival disposition, never a new confirmation. Legacy
  // saved indexes are claims, not typed action attribution.
  function dispositionCategory(s){
    if(!own(s,"manualConfirmations")){
      return s.index>0||s.statCheckpoint||s.watch?.sample||s.watch?.issue?"legacy-unattributed":null;
    }
    if(s.unresolvedResources)return "unresolved-resource";
    if(s.observationBaseline)return "unresolved-baseline";
    const remaining=s.actions.slice(s.index);
    return remaining.length>1&&remaining.some(a=>a.type!=="train")?"mixed-prefix":null;
  }
  function validDisposition(d,s,now){
    const category=dispositionCategory(s);
    return category!==null&&shape(d,["kind","started","index","at","reason","category","attestedUnresolved"])&&
      d.kind==="archiveUncertain"&&d.started===s.started&&d.index===s.index&&d.category===category&&
      d.attestedUnresolved===true&&str(d.reason,300)&&!!d.reason.trim()&&date(d.at)&&d.at<=now&&
      d.at>=Math.max(s.started,s.lastConfirmed??0,reviewWatermark(s),s.observationBaseline?high(s.observationBaseline):0,
        s.watch?.sample?Math.max(s.watch.sample.at??0,s.watch.sample.barAt??0,s.watch.sample.cdAt??0,s.watch.sample.statAt??0,s.watch.sample.refillAt??0):0);
  }
  function retirementProjection(s,proof){
    const legacy=proof.disposition?.category==="legacy-unattributed";
    return {confirmed:legacy?[]:s.actions.slice(0,s.index),completed:legacy?{}:s.completed,
      confirmedSpend:legacy?0:s.confirmedSpend,reservedSpend:s.cycleSpend};
  }
  function archivedEstimateConflict(row,entry){
    const proof=row.retirement;
    if(!proof)return false;
    const s=JSON.parse(proof.sessionRaw);
    if(!proof.disposition&&!s.unresolvedResources)return false;
    // The ambiguous record is not a financial receipt. An overlapping
    // manual rolling estimate needs separate attribution, not appending.
    return entry.started<=row.ended&&row.started<=entry.at||
      entry.action==="refill"&&archivedRefillConflict(row,entry.at);
  }
  function archivedRefillConflict(row,at){
    const proof=row.retirement;
    if(!proof)return false;
    if(proof.disposition){
      const day=Math.floor(at/86400000);
      return Math.floor(row.started/86400000)<=day&&day<=Math.floor(row.ended/86400000);
    }
    const session=JSON.parse(proof.sessionRaw);
    return unresolvedRefillConflict(session,at)||observedRefillConflict(session,at);
  }
  function retirementSession(proof,playerId,now=Date.now()){
    const id=String(playerId);
    reviewKey(id);
    if(!shape(proof,["playerId","kind","sessionRaw","stageRaw","disposition"],["playerId","kind","sessionRaw","stageRaw"])||proof.playerId!==id||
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
    if(own(proof,"disposition")&&!validDisposition(proof.disposition,session,now))throw Error("Invalid uncertain historical disposition");
    if(proof.disposition&&proof.kind==="held"&&parseStage(proof.stageRaw,id,now).restoredAt>proof.disposition.at)throw Error("Disposition predates held restoration");
    return session;
  }
  function matchesRetirement(e,now,playerId){
    try{
      const s=retirementSession(e.retirement,playerId??e.retirement.playerId,now);
      const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),p=retirementProjection(s,e.retirement);
      return e.reason==="Energy review"&&e.started===s.started&&e.label===s.label&&
        same(e.confirmed,p.confirmed)&&same(e.completed,p.completed)&&
        e.confirmedSpend===p.confirmedSpend&&e.reservedSpend===p.reservedSpend&&
        (!e.retirement.disposition||e.retirement.disposition.at<=e.ended)&&
        Math.max(s.lastConfirmed??s.started,reviewWatermark(s),s.observationBaseline?high(s.observationBaseline):0)<=e.ended&&(!s.index?s.confirmedSpend===0:true)&&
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
  return {validSession,validHistory,retirementSession,prepareReview,reviewKey,stageValue,parseStage,readStage,held,journalHeld,discardStage,evidenceReport,reviewPrefix,validatePreview,observation,observedMatch,observationLow:low,observationHigh:high,replanWatermark,unknownPeriods,checkpointMatch,reviewWatermark,heldOrigin,heldEvidence,heldBounds,schedulerLimit,schedulerDeadline,deadlineRelease,schedulerPlan,schedulerBound,scheduledConfirmation,schedulerExpiry,heldChronology,scheduledPaidConfirmation,paidBounds,reviewedBoosterTiming,historicalResourceMatch,validUnresolvedResources,unresolvedRefillConflict,observedRefillConflict,dispositionCategory,retirementProjection,archivedRefillConflict,archivedEstimateConflict};
})();
