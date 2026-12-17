"use strict";
// Isolated append-only decisions. A human can confirm a manual expense or a
// rolling estimate. API rehab deltas still require completeRehab. Observed
// estimates and whole cycles need evidence that this adapter does not have.
const tornExpenseTransaction=(()=>{
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const copy=x=>JSON.parse(JSON.stringify(x));
  function context(id,read,guard){
    if(typeof guard!=="function"||guard()!==true)throw Error("Verified account epoch changed");
    const c=read();
    if(!c||c.playerId!==id||c.record?.playerId!==id||c.record.version!==1||
       !Number.isSafeInteger(c.record.generation)||c.record.generation<1)throw Error("Invalid expense owner or generation");
    if(c.activeTraining!==false||c.heldTraining!==false||c.journalPending!==false)throw Error("Training or recovery hold blocks expense");
    return copy(c);
  }
  function checkEntry(section,entry,rows,id){
    tornAccountStorage.validRecords([{section,value:JSON.stringify([entry])}],id);
    if(section==="activity-spend"){
      if(entry.source!=="Manual confirmation")throw Error("Manual expense required");
      if(rows.some(x=>x.id===entry.id))throw Error("Expense ID already recorded");
    }else{
      if(entry.source!=="Manual action estimate"||entry.started>=entry.at)throw Error("Manual rolling estimate required");
      if(rows.some(x=>x.started===entry.started||x.action===entry.action&&(
        x.started<entry.at&&entry.started<x.at||
        entry.action==="refill"&&Math.floor(x.at/86400000)===Math.floor(entry.at/86400000))))
        throw Error("Duplicate or overlapping training estimate");
    }
  }
  async function prepare(playerId,reviewed,approved,read,guard,section){
    const id=tornAccountStorage.owner(playerId);
    if(approved!==true||typeof read!=="function"||!["activity-spend","training-spend-estimates"].includes(section))
      throw Error("Explicit expense review required");
    const c=context(id,read,guard);
    if(!same(c,reviewed))throw Error("Expense context changed; review again");
    const before=c.record,b=before.bundle,prior=await tornAccountTransactionStore.verify(b,id);
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    const previous=prior.entries.find(x=>x.section===section);
    if(previous?.digest===null||b.markers.includes(section))throw Error("Deleted expense history requires review");
    const rows=JSON.parse(b.records.find(x=>x.section===section)?.value??"[]");
    checkEntry(section,c.entry,rows,id);
    if(section==="training-spend-estimates"){
      const history="training-cycle-history";
      if(b.markers.includes(history)||prior.entries.some(e=>e.section===history&&e.digest===null))throw Error("Deleted training history requires review");
      const archived=JSON.parse(b.records.find(x=>x.section===history)?.value??"[]");
      if(archived.some(row=>tornTrainingRecovery.archivedEstimateConflict(row,c.entry)))
        throw Error("Uncertain archived training estimate requires separate attribution");
    }
    const records=b.records.filter(x=>x.section!==section);
    records.push({section,value:JSON.stringify([...rows,c.entry])});
    records.sort((a,b)=>a.section.localeCompare(b.section));
    // observe validates the complete registry, including both ledger limits.
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id);
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))
      throw Error("Unrelated revision changed");
    const next=manifest.entries.find(x=>x.section===section);
    if(!next||next.revision===previous?.revision||!same(next.ancestors,previous?[previous.revision,...previous.ancestors].slice(0,32):[]))
      throw Error("Expense revision is not an immediate descendant");
    const bundle={...b,records,manifestRaw:JSON.stringify(manifest)};
    await tornAccountTransactionStore.verify(bundle,id);
    const assertCurrent=()=>{
      if(!same(context(id,read,guard),c))throw Error("Expense context changed; review again");
    };
    assertCurrent();
    return {before,after:{...before,generation:before.generation+1,bundle},assertCurrent};
  }
  return Object.freeze({prepare});
})();
