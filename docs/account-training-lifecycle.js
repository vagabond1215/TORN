"use strict";
/* Dormant reviewed session creation and exact manual confirmation.
 * This records a human's attestation, not verified in-game execution.
 * No API, localStorage, observed action or gameplay authority. */
const tornTrainingLifecycle=(()=>{
  const section="training-session-review",history="training-cycle-history",spend="training-spend-estimates";
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
  const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  const value=(b,s)=>b.records.find(r=>r.section===s)?.value;
  const day=t=>Math.floor(t/86400000),fresh=(t,now)=>Number.isSafeInteger(t)&&t>0&&t<=now&&now-t<=300000;
  function context(id,read,guard){
    if(typeof guard!=="function"||guard()!==true)throw Error("Verified account epoch changed");
    const c=read();
    if(!exact(c,["playerId","record","journalPending","decision"])||c.playerId!==id||c.record?.playerId!==id||
       c.record.version!==1||!Number.isSafeInteger(c.record.generation)||c.record.generation<1)throw Error("Invalid training owner or generation");
    if(c.journalPending!==false)throw Error("Recovery journal hold blocks training");
    return copy(c);
  }
  function ledgerRows(b,prior){
    for(const s of [history,spend]){
      if(b.markers.includes(s)||prior.entries.some(e=>e.section===s&&e.digest===null))throw Error("Deleted training history requires review");
    }
    return {historyRows:JSON.parse(value(b,history)??"[]"),receipts:JSON.parse(value(b,spend)??"[]")};
  }
  function availableStart(s,historyRows,receipts){
    // 'started' is the existing cycle identity. Require chronological
    // separation from retained cycles/receipts, not just an unused ID.
    if(historyRows.some(e=>e.ended>=s.started)||receipts.some(e=>e.at>=s.started))throw Error("Training start overlaps retained history or receipt");
  }
  function create(d,historyRows,receipts,now){
    if(!exact(d,["kind","session"])||d.kind!=="create")throw Error("Exact creation decision required");
    const s=d.session;
    if(!tornTrainingRecovery.validSession(s,now)||!fresh(s.started,now)||s.index!==0||s.confirmedSpend!==0||s.notBefore!==0||
       ["recovered","lastConfirmed","drugUntil","boosterUntil","refillDay","statCheckpoint","manualConfirmations"].some(k=>Object.hasOwn(s,k))||
       (s.watch&&(s.watch.sample!==null||Object.hasOwn(s.watch,"issue"))))throw Error("Fresh unstarted training plan required");
    if(s.deadline!=null&&s.deadline<=now)throw Error("Reviewed training deadline expired");
    availableStart(s,historyRows,receipts);
    if(historyRows.length>=30)throw Error("Training archive full");
    // Full exact session bytes plus the confirmed prefix will eventually
    // share the bounded history section. Refuse an obviously unarchivable
    // plan now; later confirmation/retirement still check exact byte limits.
    const minimumArchiveSize=JSON.stringify(historyRows).length+JSON.stringify(JSON.stringify(s)).length;
    if(minimumArchiveSize>=500000)throw Error("Training archive byte capacity requires review");
    if(receipts.length>=2000&&(s.cycleSpend!==0||s.actions.some(a=>a.type!=="train")))throw Error("Training estimate ledger full");
    // An empty manual map is created internally; callers cannot insert
    // a prior confirmation or pre-populate an attested estimate.
    const next={...s,manualConfirmations:{}};
    delete next.watch;
    next.notBefore=Math.ceil(s.started+s.actions[0].at*1000);
    return next;
  }
  function checkRefill(s,at,historyRows,receipts){
    const today=day(at);
    if(s.refillDay===today||s.actions.slice(0,s.index).some((a,i)=>a.type==="refill"&&day(s.completed[i])===today))throw Error("Refill already confirmed for UTC day");
    if(historyRows.some(e=>e.confirmed.some((a,i)=>a.type==="refill"&&(e.completed[i]===null?
      day(e.started)<=today&&today<=day(e.ended):day(e.completed[i])===today)))||
       receipts.some(e=>e.action==="refill"?day(e.at)===today:!e.action&&day(e.started)<=today&&today<=day(e.at)))
      throw Error("Prior refill attribution requires review");
  }
  function confirm(d,s,historyRows,receipts,now){
    if(!Object.hasOwn(s,"manualConfirmations"))throw Error("Existing session needs separate progression review");
    if(!exact(d,["kind","started","index","action","at","estimatedCost"])||d.kind!=="confirm"||
       d.started!==s.started||d.index!==s.index||s.index>=s.actions.length||!same(d.action,s.actions[s.index]))throw Error("Exact next training action required");
    if(!fresh(d.at,now)||d.at<s.started||d.at<=(s.lastConfirmed??s.started-1)||d.at<s.notBefore||
       (s.deadline!=null&&d.at>=s.deadline))throw Error("Confirmation time conflicts with reviewed training schedule");
    if(d.estimatedCost!==null&&(!Number.isSafeInteger(d.estimatedCost)||d.estimatedCost<0)||
       d.action.type==="train"&&d.estimatedCost!==null&&d.estimatedCost!==0)throw Error("Invalid manual expenditure estimate");
    const total=s.confirmedSpend+(d.estimatedCost??0);
    if(!Number.isSafeInteger(total))throw Error("Confirmed estimate overflow");
    availableStart(s,historyRows,receipts);
    if(total>0&&receipts.length>=2000)throw Error("Training estimate ledger full");
    const step=s.actions[s.index],next=s.actions[s.index+1],timing=s.timing,at=d.at;
    if(["xanax","ecstasy"].includes(step.type)&&at<(s.drugUntil??0))throw Error("Drug cooldown requires review");
    if(["candy","dvd"].includes(step.type)&&at+(timing.boosterCap*1000)<(s.boosterUntil??0))throw Error("Booster cooldown requires review");
    if(step.type==="refill")checkRefill(s,at,historyRows,receipts);
    const out={...s,index:s.index+1,completed:{...s.completed,[s.index]:at},
      manualConfirmations:{...s.manualConfirmations,[s.index]:{at,estimatedCost:d.estimatedCost}},lastConfirmed:at,confirmedSpend:total};
    // Keep the reviewed plan, its action quantities and all prior evidence
    // unchanged. No watcher or stale stat checkpoint is carried forward.
    delete out.watch;delete out.statCheckpoint;
    if(step.type==="xanax"||step.type==="ecstasy")out.drugUntil=Math.ceil(at+(step.type==="xanax"?timing.xanaxCD:timing.ecstasyCD)*1000);
    if(step.type==="candy"||step.type==="dvd"){
      const unit=step.type==="candy"?timing.candyCD:timing.dvdCD;
      // Manual attestation is not observed remaining cooldown. Preserve a
      // conservative upper bound (cap plus one unit, as in legacy candy).
      out.boosterUntil=Math.ceil(Math.max(s.boosterUntil??0,at+(timing.boosterCap+unit)*1000));
    }
    if(step.type==="refill")out.refillDay=day(at);
    out.notBefore=next?Math.ceil(at+Math.max(0,next.at-step.at)*1000):0;
    if(next?.midnightRefill)out.notBefore=Math.max(out.notBefore,(day(at)+1)*86400000);
    return out;
  }
  async function prepare(playerId,reviewed,approved,read,guard,mode,options={}){
    const id=tornAccountStorage.owner(playerId);
    if(approved!==true||typeof read!=="function"||!["create","confirm"].includes(mode))throw Error("Explicit training review required");
    const c=context(id,read,guard);
    if(!same(c,reviewed))throw Error("Training context changed; review again");
    const before=c.record,b=before.bundle;
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    let prior,s;
    if(mode==="create"){
      if(!exact(before,["version","playerId","generation","bundle"]))throw Error("Active or held training requires separate review");
      prior=await tornAccountTransactionStore.verify(b,id,options);
    }else{
      prior=await tornAccountTransactionStore.verifyTrainingRecord(before,id,options);
      if(before.trainingState.kind!=="active")throw Error("Held training cannot be confirmed");
      s=JSON.parse(value(b,section));
    }
    const {historyRows,receipts}=ledgerRows(b,prior),now=Date.now();
    const session=mode==="create"?create(c.decision,historyRows,receipts,now):confirm(c.decision,s,historyRows,receipts,now);
    if(!tornTrainingRecovery.validSession(session,now))throw Error("Invalid resulting training session");
    const records=b.records.filter(r=>r.section!==section);
    records.push({section,value:JSON.stringify(session)});
    records.sort((a,b)=>a.section.localeCompare(b.section));
    // Preserve old deletion markers across legitimate recreation.
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id,options);
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    const old=prior.entries.find(e=>e.section===section),next=manifest.entries.find(e=>e.section===section);
    if(!next||next.digest===null||next.revision===old?.revision||!same(next.ancestors,old?[old.revision,...old.ancestors].slice(0,32):[]))
      throw Error("Invalid session revision lineage");
    const after={...before,generation:before.generation+1,bundle:{...b,records,manifestRaw:JSON.stringify(manifest)},trainingState:{kind:"active",stageRaw:null}};
    await tornAccountTransactionStore.verifyTrainingRecord(after,id,options);
    const assertCurrent=()=>{
      if(!same(context(id,read,guard),c))throw Error("Training context changed; review again");
      const now=Date.now(),stamp=mode==="create"?c.decision.session.started:c.decision.at;
      if(!fresh(stamp,now)||(mode==="create"&&session.deadline!=null&&session.deadline<=now))throw Error("Training review expired");
    };
    assertCurrent();
    return {before,after,assertCurrent,started:session.started,index:session.index};
  }
  return Object.freeze({prepare});
})();
