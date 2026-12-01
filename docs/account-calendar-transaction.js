"use strict";
/* Isolated V4/V5-style local calendar transitions for the authoritative
 * IndexedDB account record. NOT loaded by index.html. No backup merge,
 * rehab, financial, gameplay, migration or live writer authority.
 */
const tornCalendarTransaction=(()=>{
  const section="calendar-events";
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const check=g=>{if(typeof g!=="function"||g()!==true)throw Error("Verified account epoch changed");};
  function context(id,read,guard){
    check(guard);
    if(typeof read!=="function")throw Error("Current calendar context required");
    const raw=read();
    if(!exact(raw,["playerId","record","activeTraining","heldTraining","journalPending"])||raw.playerId!==id)throw Error("Invalid or foreign calendar context");
    if(raw.activeTraining!==false||raw.heldTraining!==false||raw.journalPending!==false)throw Error("Training or recovery hold blocks calendar change");
    const c=copy(raw),r=c.record;
    if(!exact(r,["version","playerId","generation","bundle"])||r.version!==1||r.playerId!==id||!Number.isSafeInteger(r.generation)||r.generation<1)throw Error("Verified transactional account review required");
    check(guard);return c;
  }
  async function prepare(playerId,reviewed,change,approved,read,guard,mode,{digest,newRevision}={}){
    const id=tornAccountStorage.owner(playerId);
    if(approved!==true)throw Error("Explicit calendar approval required");
    if(!["ordinary","operational"].includes(mode))throw Error("Explicit calendar mutation mode required");
    const c=context(id,read,guard),action=copy(change);
    if(!same(c,reviewed))throw Error("Calendar context changed; review again");
    if(!exact(action,["id","kind","before","after"])||typeof action.id!=="string"||!action.id||!["add","edit","remove"].includes(action.kind))throw Error("Invalid explicit calendar mutation");
    const options={...(digest?{digest}:{}),...(newRevision?{newRevision}:{})};
    const b=c.record.bundle,prior=await tornAccountTransactionStore.verify(b,id,options);
    const value=b.records.find(x=>x.section===section).value,rows=JSON.parse(value),old=rows.find(e=>e.id===action.id)??null;
    if(!same(old,action.before)||
       (action.kind==="add"&&(old!==null||action.after?.id!==action.id))||
       (action.kind==="edit"&&(old===null||action.after?.id!==action.id))||
       (action.kind==="remove"&&(old===null||action.after!==null)))throw Error("Calendar mutation changed; review again");
    const nextRows=action.kind==="remove"?rows.filter(e=>e.id!==action.id):
      action.kind==="add"?[...rows,action.after]:rows.map(e=>e.id===action.id?action.after:e);
    const afterValue=JSON.stringify(nextRows);
    const records=b.records.map(x=>x.section===section?{section,value:afterValue}:x);
    tornAccountStorage.validRecords(records,id);
    // Reuse the exact single-record V4/V5 domain policy. It rejects
    // protected kinds in V4, rehab in V5, kind conversion and no-ops.
    const removed=tornCalendarJournal.validateMutation(value,afterValue,{id:action.id,kind:action.kind},mode==="operational");
    if(c.record.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id,options);
    const beforeRevision=prior.entries.find(e=>e.section===section),nextRevision=manifest.entries.find(e=>e.section===section);
    if(!nextRevision||nextRevision.revision===beforeRevision.revision||!same(nextRevision.ancestors,[beforeRevision.revision,...beforeRevision.ancestors].slice(0,32)))throw Error("Calendar revision must be an immediate descendant");
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    if(manifest.entries.length!==prior.entries.length)throw Error("Unexpected revision set change");
    const lineage=await tornCalendarLineage.advance(JSON.parse(b.lineageRaw),{records:b.records,omitted:[],manifest:prior},{records,omitted:[],manifest},id,removed,options);
    const bundle={records,omitted:[],markers:b.markers,manifestRaw:JSON.stringify(manifest),lineageRaw:JSON.stringify(lineage)};
    await tornAccountTransactionStore.verify(bundle,id,options);
    const assertCurrent=()=>{
      if(!same(context(id,read,guard),c))throw Error("Calendar context changed; review again");
      check(guard);return true;
    };
    assertCurrent();
    return {status:"candidate",before:copy(c.record),after:{version:1,playerId:id,generation:c.record.generation+1,bundle:copy(bundle)},eventId:action.id,assertCurrent};
  }
  return Object.freeze({prepare});
})();
