"use strict";
/* Dormant source-to-review boundary. No API, credential, writer or gameplay
 * access. Only a future coordinator-owned reader can authenticate sources.
 * No production reader is installed. A caller's source label is not proof. */
const tornTrainingEvidence=(()=>{
  const MAX_AGE=120000,REVIEW_AGE=5000;
  const exact=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const text=(v,max=160)=>typeof v==="string"&&v.length>0&&v.length<=max;
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  const owner=v=>typeof v==="string"&&/^[1-9][0-9]{0,14}$/.test(v);
  const policyKeys=["profile","travel","races","factionWars","gym","education","icons"];
  const sampleKeys=["bars","cooldowns","battleStats","refill"];
  const paid=["xanax","ecstasy","candy","dvd","refill"];
  const drug=k=>k==="xanax"||k==="ecstasy",boost=k=>k==="candy"||k==="dvd";
  const readValue=(record,key)=>{
    const rows=record.bundle.records.filter(r=>r.section===key);
    if(rows.length>1||record.bundle.markers.includes(key))throw Error("Ambiguous or deleted retained section");
    return rows[0]?.value??null;
  };
  const source=(sources,k,id,now,watermark)=>{
    const s=sources[k];
    if(!exact(s,["playerId","at","origin","cached","error","failure","coverage","data"])||
      s.playerId!==id||s.origin!=="API"||s.cached!==false||s.error!==false||s.failure!==false||
      s.coverage!=="complete"||!integer(s.at,1,now)||now-s.at>MAX_AGE||s.at<=watermark)
      throw Error("Fresh complete own-account source required: "+k);
    return s;
  };
  // This factory is a contract for a trusted host, not a production
  // enrollment API. A reader passed by arbitrary code proves nothing.
  function create({read,guard,now=Date.now}){
    if(typeof read!=="function"||typeof guard!=="function"||typeof now!=="function")throw Error("Coordinator reader and epoch guard required");
    function capture(id){
      if(guard()!==true)throw Error("Verified account epoch changed");
      const raw=read();
      if(!exact(raw,["playerId","record","journalPending","sources","reservations"])||raw.playerId!==id||raw.journalPending!==false)
        throw Error("Foreign account or recovery hold");
      const c=copy(raw);
      if(!exact(c.record,["version","playerId","generation","bundle","trainingState"])||c.record.version!==1||
        c.record.playerId!==id||!integer(c.record.generation,1)||!exact(c.record.trainingState,["kind","stageRaw"])||
        c.record.trainingState.kind!=="active"||c.record.trainingState.stageRaw!==null||
        !Array.isArray(c.record.bundle?.records)||!Array.isArray(c.record.bundle?.markers)||
        !c.sources||typeof c.sources!=="object"||Array.isArray(c.sources))
        throw Error("Exact active transactional account required");
      if(guard()!==true)throw Error("Verified account epoch changed");
      return c;
    }
    function normalize(c,intent,at){
      const id=c.playerId,record=c.record,s=JSON.parse(readValue(record,"training-session-review"));
      if(!tornTrainingRecovery.validSession(s,at,id)||!Object.hasOwn(s,"manualConfirmations")||s.observationBaseline||s.unresolvedResources||
        s.index>=s.actions.length||intent.started!==s.started||intent.index!==s.index)throw Error("Exact unresolved-free training index required");
      const watermark=Math.max(s.lastConfirmed??s.started-1,tornTrainingRecovery.reviewWatermark(s));
      const k=intent.remaining[0]?.type,resourceKeys=k==="refill"?["money"]:paid.includes(k)?["inventory","itemCatalog","perks"]:[];
      if(k!=="train"&&!paid.includes(k))throw Error("Unsupported current training action");
      const keys=[...sampleKeys,...policyKeys,...resourceKeys],observations=Object.fromEntries(keys.map(key=>[key,source(c.sources,key,id,at,watermark)]));
      const data=key=>observations[key].data,stamp=key=>observations[key].at;
      // Each channel is independently normalized by the coordinator; no
      // projected bars, UI defaults, or cached timestamps are accepted.
      const b=data("bars"),cd=data("cooldowns"),stats=data("battleStats"),refill=data("refill");
      if(!exact(b,["energy","cap","happy","maxHappy"])||!exact(cd,["drug","booster"])||
        !exact(stats,["statKey","stat"])||stats.statKey!==s.statKey||!exact(refill,["used"])||typeof refill.used!=="boolean")
        throw Error("Incomplete exact training observation");
      const sample={playerId:id,source:"API",statKey:s.statKey,sample:{at:Math.min(stamp("bars"),stamp("cooldowns")),
        barAt:stamp("bars"),cdAt:stamp("cooldowns"),statAt:stamp("battleStats"),refillAt:stamp("refill"),
        ...b,...cd,stat:stats.stat,refillUsed:refill.used}};
      if(!tornTrainingRecovery.observation(sample,id,s.statKey,at))throw Error("Incoherent training observation");
      const profile=data("profile"),travel=data("travel"),races=data("races"),wars=data("factionWars"),gym=data("gym"),
        education=data("education"),icons=data("icons");
      if(!exact(profile,["status"])||!["okay","ok"].includes(profile.status)||!exact(travel,["home"])||travel.home!==true||
        !exact(races,["idle"])||races.idle!==true||!exact(wars,["ranked"])||
        !exact(gym,["name","energy"])||!text(gym.name,120)||gym.name.trim()!==gym.name||!integer(gym.energy,1)||gym.energy>1000||
        intent.reconcile!=="gym"&&(gym.name!==s.gym.name||gym.energy!==s.gym.energy)||
        !exact(education,["drugAllowed"])||typeof education.drugAllowed!=="boolean"||
        !exact(icons,["drugAllowed","penalty"])||typeof icons.drugAllowed!=="boolean"||
        !(icons.penalty===null||typeof icons.penalty==="number"&&Number.isFinite(icons.penalty)&&icons.penalty>=0&&icons.penalty<=100)||
        icons.drugAllowed!==(icons.penalty!==null&&icons.penalty<5))
        throw Error("Current profile, activity, gym or drug policy unresolved");
      // Retained account policy must explicitly allow drug planning.
      const focus=JSON.parse(readValue(record,"focus")),settings=JSON.parse(readValue(record,"calendar-settings"));
      const localDrugAllowed=["medium","high"].includes(focus?.odRisk)&&typeof settings?.restrict==="number"&&
        Number.isFinite(settings.restrict)&&settings.restrict>=3&&settings.restrict<=9&&icons.penalty!==null&&icons.penalty<settings.restrict;
      const r=c.reservations;
      if(!exact(r,["playerId","generation","complete","intervals","items","points"])||r.playerId!==id||
        r.generation!==record.generation||r.complete!==true||!Array.isArray(r.intervals)||!Array.isArray(r.items)||r.items.length>200||
        !integer(r.points)||!r.items.every(x=>exact(x,["id","purpose","quantity"])&&integer(x.id,1)&&text(x.purpose)&&integer(x.quantity,1))||
        new Set(r.items.map(x=>JSON.stringify([x.id,x.purpose]))).size!==r.items.length)
        throw Error("Complete generation-bound activity and resource reserves required");
      const policy={playerId:id,source:"API",sources:Object.fromEntries(policyKeys.map(key=>[key,stamp(key)])),
        homeReady:true,racingIdle:true,war:wars.ranked,reservations:r.intervals};
      let resources;
      if(k==="refill"){
        const money=data("money");
        if(!exact(money,["points"])||!integer(money.points)||money.points-r.points<30||intent.itemId!==null)
          throw Error("Insufficient unreserved verified points");
        resources={playerId:id,source:"API",kind:k,sources:{money:stamp("money")},item:null,points:money.points-r.points,rawBalance:{observed:money.points,reserved:r.points},
          drugAllowed:null,reserveXanax:null,boosterCap:null,unitSeconds:null};
      }else if(paid.includes(k)){
        const inventory=data("inventory"),catalog=data("itemCatalog"),perks=data("perks");
        if(!integer(intent.itemId,1)||!exact(inventory,["category","rows"])||!Array.isArray(inventory.rows)||inventory.rows.length>5000||
          !exact(catalog,["rows"])||!Array.isArray(catalog.rows)||catalog.rows.length>10000||
          !exact(perks,["drugAllowed","boosterCap","candySeconds","dvdSeconds","effects"])||typeof perks.drugAllowed!=="boolean"||
          !integer(perks.boosterCap,1)||!integer(perks.candySeconds,1)||!integer(perks.dvdSeconds,1)||
          !Array.isArray(perks.effects)||perks.effects.length>200||
          !perks.effects.every(x=>exact(x,["id","happyGain"])&&integer(x.id,1)&&integer(x.happyGain,1))||
          new Set(perks.effects.map(x=>x.id)).size!==perks.effects.length)throw Error("Exact inventory, catalog and perk evidence required");
        const cat=drug(k)?"Drug":k==="candy"?"Candy":"Booster";
        const items=tornInventoryPlanner.catalog(catalog.rows),item=items.find(x=>x.id===intent.itemId);
        if(!item||item.category!==cat||inventory.category!==cat||
          items.filter(x=>x.name.trim().toLowerCase()===item.name.trim().toLowerCase()).length!==1)
          throw Error("Exact unique catalog identity required");
        const observed=tornInventoryPlanner.observation(item,{[cat]:inventory.rows},
          {[cat]:{at:stamp("inventory"),cached:false,error:false,failure:false,coverage:"page-end"}},at,MAX_AGE+1);
        const reserved=r.items.filter(x=>x.id===item.id).reduce((n,x)=>n+x.quantity,0);
        if(!integer(reserved)||!integer(observed.quantity,1)||observed.quantity<=reserved)
          throw Error("No verified unreserved owned stack");
        const effect=boost(k)?perks.effects.find(x=>x.id===item.id):null;
        if(boost(k)&&!effect)throw Error("Verified item effect required");
        // Xanax preserves the raw count and explicit reserve in the
        // existing validator; other kinds use only unreserved quantity.
        resources={playerId:id,source:"API",kind:k,sources:Object.fromEntries(resourceKeys.map(key=>[key,stamp(key)])),
          item:{id:item.id,name:item.name,category:item.category,owned:k==="xanax"?observed.quantity:observed.quantity-reserved,happyGain:effect?.happyGain??null},
          points:null,rawBalance:{observed:observed.quantity,reserved},drugAllowed:drug(k)?education.drugAllowed&&icons.drugAllowed&&perks.drugAllowed&&localDrugAllowed:null,
          reserveXanax:k==="xanax"?reserved:null,boosterCap:boost(k)?perks.boosterCap:null,
          unitSeconds:k==="candy"?perks.candySeconds:k==="dvd"?perks.dvdSeconds:null};
      }else if(intent.itemId!==null)throw Error("Unexpected resource for gym review");
      // Explicit reconciliation derives current timing from the selected
      // owned item's normalized evidence; caller cannot supply timing.
      let reconciliation;
      if(Object.hasOwn(intent,"reconcile")){
        if(intent.reconcile==="gym"&&k==="train"&&!Object.hasOwn(intent,"advisory")){
          reconciliation={kind:"gym-identity",retainedGym:{name:s.gym.name,energy:s.gym.energy},
            observedGym:{name:gym.name,energy:gym.energy}};
          policy.gym={...reconciliation.observedGym};
        }else if(intent.reconcile==="booster"&&boost(k)&&!Object.hasOwn(intent,"advisory")){
          reconciliation={kind:"booster-state",retainedCap:s.timing.boosterCap,
            retainedUnit:k==="candy"?s.timing.candyCD:s.timing.dvdCD,
            observedCap:resources.boosterCap,observedUnit:resources.unitSeconds};
        }else{
          if(intent.reconcile!==true||k!=="train"||Object.hasOwn(intent,"advisory"))
            throw Error("Explicit changed gym-only state review required");
          reconciliation={kind:"gym-state",retainedCap:s.maxEnergy,observedCap:b.cap,
            refillUsedOutsideSession:refill.used&&s.refillDay!==Math.floor(tornTrainingRecovery.observationLow(sample)/86400000)};
        }
      }
      const e={sample,policy,calendarRaw:readValue(record,"calendar-events"),warSettingsRaw:readValue(record,"war-settings"),manualWarRaw:readValue(record,"manual-war"),
        ...(resources?{resources,savedBounds:{drugUntil:s.drugUntil??0,boosterUntil:s.boosterUntil??0}}:{}),
        ...(Object.hasOwn(intent,"advisory")?{advisory:intent.advisory}:{}),...(reconciliation?{reconciliation}:{})};
      const prior=s.deadline??null;
      if(Object.hasOwn(intent,"releaseDeadline")){
        const q=intent.releaseDeadline;
        if(!exact(q,["eventId","attestedEnded"])||q.attestedEnded!==true||!text(q.eventId,160)||
          k!=="train"||Object.hasOwn(intent,"reconcile")||Object.hasOwn(intent,"advisory"))
          throw Error("Explicit elapsed calendar commitment review required");
        reconciliation=tornTrainingRecovery.deadlineRelease(e,s,at,id,at,prior,q.eventId).reconciliation;
        e.reconciliation=reconciliation;
      }
      const deadline=tornTrainingRecovery.schedulerDeadline(e,s,at,id,at,prior);
      const notBefore=Math.max(s.notBefore,at+1,Math.ceil(s.started+intent.remaining[0].at*1000));
      tornTrainingRecovery.schedulerPlan(e,s,at,id,at,intent.remaining,notBefore,deadline,prior);
      const {itemId,reconcile,releaseDeadline,...decision}=intent;
      return {decision:{...decision,kind:"schedule",at,sample,policy,...(resources?{resources}:{}),...(reconciliation?{reconciliation}:{})},expiry:tornTrainingRecovery.schedulerExpiry(e)};
    }
    function prepare(id,reviewed,intent,approved){
      if(!owner(id)||approved!==true||!exact(intent,["started","index","reason","attestedNoAdditionalActions","remaining","cycleSpend","itemId",...(Object.hasOwn(intent??{},"advisory")?["advisory"]:[]),...(Object.hasOwn(intent??{},"reconcile")?["reconcile"]:[]),...(Object.hasOwn(intent??{},"releaseDeadline")?["releaseDeadline"]:[])])||
        intent.attestedNoAdditionalActions!==true||!text(intent.reason,300)||!intent.reason.trim()||!Array.isArray(intent.remaining)||!intent.remaining.length)
        throw Error("Explicit exact training intent required");
      const at=now();
      if(!integer(at,1))throw Error("Invalid review time");
      const c=capture(id),input=copy(intent);
      if(!same(c,reviewed))throw Error("Training source context changed; review again");
      const normalized=normalize(c,input,at);
      const assertCurrent=()=>{
        const time=now();
        if(!integer(time,at)||time-at>REVIEW_AGE||time>normalized.expiry)throw Error("Training evidence review expired");
        if(!same(capture(id),c))throw Error("Training source context changed; review again");
        return true;
      };
      assertCurrent();
      return Object.freeze({context:freeze({playerId:id,record:copy(c.record),journalPending:false,decision:normalized.decision}),
        expiresAt:Math.min(at+REVIEW_AGE,normalized.expiry),assertCurrent});
    }
    return Object.freeze({prepare});
  }
  // No real coordinator binding has been verified. Fail closed until a
  // separately approved integration connects the normalized reader.
  function forProduction(){throw Error("Training evidence producer not installed");}
  return Object.freeze({create,forProduction});
})();
if(typeof module!=="undefined")module.exports=tornTrainingEvidence;
