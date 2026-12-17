"use strict";
/* Isolated, reviewed retirement only. Estimates are budget reservations,
 * never actual purchases/refunds. No gameplay, localStorage or activation.
 * The account store owns the generation CAS and the transaction lifecycle. */
const tornTrainingRetirement=(()=>{
  const sessionSection="training-session-review",historySection="training-cycle-history",spendSection="training-spend-estimates";
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),copy=x=>JSON.parse(JSON.stringify(x));
  const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  const value=(b,section)=>b.records.find(r=>r.section===section)?.value;
  function context(id,read,guard,uncertain=false){
    if(typeof guard!=="function"||guard()!==true)throw Error("Verified account epoch changed");
    const c=read();
    if(!exact(c,["playerId","record","journalPending",...(uncertain?["decision"]:[])])||c.playerId!==id||c.record?.playerId!==id)throw Error("Invalid retirement owner or context");
    if(c.journalPending!==false)throw Error("Recovery journal hold blocks retirement");
    if(!c.record.trainingState)throw Error("Exact active or held training required");
    return copy(c);
  }
  const day=t=>Math.floor(t/86400000);
  function overlap(row,start,end){
    // A legacy zero-duration receipt still occupies its point in time.
    return row.started===row.at?row.started>=start&&row.started<=end:row.started<end&&start<row.at;
  }
  function conflictsRefill(row,session,end){
    const first=day(row.started),last=day(row.at);
    return session.actions.slice(0,session.index).some((a,i)=>{
      if(a.type!=="refill")return false;
      const at=session.completed[i];
      // For recovered confirmations with unknown time, do not invent a day.
      const observation=session.observedConfirmations?.[i];
      const lo=observation?day(tornTrainingRecovery.observationLow(observation.baseline)):at===null?day(session.started):day(at),
        hi=observation?day(tornTrainingRecovery.observationHigh(observation.after)):at===null?day(end):day(at);
      // A whole-cycle row has no action attribution; fail closed on a
      // potentially same-day refill, even if its interval does not overlap.
      return row.action==="refill"?day(row.at)>=lo&&day(row.at)<=hi:!row.action&&first<=hi&&lo<=last;
    });
  }
  async function prepare(playerId,reviewed,approved,read,guard,options={},uncertain=false){
    const id=tornAccountStorage.owner(playerId);
    if(approved!==true||typeof read!=="function")throw Error("Explicit retirement review required");
    const c=context(id,read,guard,uncertain);
    if(!same(c,reviewed))throw Error("Retirement context changed; review again");
    const before=c.record,b=before.bundle,prior=await tornAccountTransactionStore.verifyTrainingRecord(before,id,options);
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    const proof={playerId:id,kind:before.trainingState.kind,sessionRaw:value(b,sessionSection),stageRaw:before.trainingState.stageRaw,...(uncertain?{disposition:c.decision}:{})};
    const now=Date.now(),session=tornTrainingRecovery.retirementSession(proof,id,now);
    if(uncertain&&(now-c.decision.at>120000))throw Error("Fresh uncertain retirement review required");
    if(Math.max(session.lastConfirmed??session.started,tornTrainingRecovery.reviewWatermark(session),session.observationBaseline?tornTrainingRecovery.observationHigh(session.observationBaseline):0)>now||!session.index&&session.confirmedSpend!==0)throw Error("Incomplete or inconsistent confirmed training evidence");
    for(const section of [historySection,spendSection]){
      if(b.markers.includes(section)||prior.entries.some(e=>e.section===section&&e.digest===null))throw Error("Deleted training history requires review");
    }
    const history=JSON.parse(value(b,historySection)??"[]"),ledger=JSON.parse(value(b,spendSection)??"[]");
    const archive={started:session.started,ended:now,reason:"Energy review",label:session.label,
      ...tornTrainingRecovery.retirementProjection(session,proof),retirement:proof};
    const existing=history.find(e=>e.started===session.started);
    if(existing){
      // Only enrich an exact interrupted legacy Energy-review archive.
      // Preserve its original end time and all prior fields. A fully
      // archived session coexisting with a runnable/held record is conflict.
      const {ended,retirement,...rest}=existing,{ended:ignored,retirement:proofOnly,...expected}=archive;
      if(uncertain||retirement!==undefined||!Object.keys(expected).every(k=>same(rest[k],expected[k])))throw Error("Conflicting existing training archive");
      archive.ended=ended;
    }
    const nextHistory=existing?history.map(e=>e===existing?{...existing,retirement:proof}:e):[...history,archive];
    if(!tornTrainingRecovery.validHistory(nextHistory,now,id))throw Error("Training archive full or evidence incompatible");
    const expectedCost=Math.max(session.cycleSpend??0,session.confirmedSpend),reserve=session.index?expectedCost:0;
    const previousReceipt=ledger.find(e=>e.started===session.started);
    if(previousReceipt&&(previousReceipt.action||previousReceipt.cost!==expectedCost||previousReceipt.at>now))throw Error("Conflicting previous training estimate");
    const end=Math.max(archive.ended,previousReceipt?.at??0);
    if((reserve>0||previousReceipt)&&ledger.some(e=>e!==previousReceipt&&(overlap(e,session.started,end)||conflictsRefill(e,session,end))))
      throw Error("Overlapping training estimate requires review");
    const estimateAdded=reserve>0&&!previousReceipt;
    const nextLedger=estimateAdded?[...ledger,{started:session.started,at:archive.ended,cost:reserve}]:ledger;
    const changed=new Set([sessionSection,historySection,...(estimateAdded?[spendSection]:[])]);
    const records=b.records.filter(r=>!changed.has(r.section));
    records.push({section:historySection,value:JSON.stringify(nextHistory)});
    if(estimateAdded)records.push({section:spendSection,value:JSON.stringify(nextLedger)});
    records.sort((a,b)=>a.section.localeCompare(b.section));
    const markers=[...new Set([...b.markers,sessionSection])].sort();
    // Registry limits, digests, deletion lineage and unrelated exact bytes.
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:markers},id,options);
    for(const e of prior.entries)if(!changed.has(e.section)&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    for(const section of changed){
      const old=prior.entries.find(e=>e.section===section),next=manifest.entries.find(e=>e.section===section);
      if(!next||next.revision===old?.revision||!same(next.ancestors,old?[old.revision,...old.ancestors].slice(0,32):[])||
        (section===sessionSection)!==(next.digest===null))throw Error("Invalid retirement revision lineage");
    }
    const bundle={...b,records,markers,manifestRaw:JSON.stringify(manifest)};
    await tornAccountTransactionStore.verify(bundle,id,options);
    const assertCurrent=()=>{
      if(!same(context(id,read,guard,uncertain),c))throw Error("Retirement context changed; review again");
      if(uncertain&&(Date.now()<c.decision.at||Date.now()-c.decision.at>120000))throw Error("Fresh uncertain retirement review required");
    };
    assertCurrent();
    const {trainingState,...rest}=before;
    return {before,after:{...rest,generation:before.generation+1,bundle},assertCurrent,started:session.started,estimateAdded};
  }
  return Object.freeze({prepare});
})();
